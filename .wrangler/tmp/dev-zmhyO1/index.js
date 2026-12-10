var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker/index.js
var BUCKET = "orders";
var MEDIA = ["voice", "voice2", "voiceDesk", "video"];
var MAX_CARDS = 10;
var worker_default = {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith("/g/")) {
        const r = await env.ASSETS.fetch(new Request(new URL("/g", url), { headers: req.headers }));
        return new Response(r.body, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
      }
      if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
      const route = url.pathname.slice(5).replace(/\/+$/, "");
      if (req.method === "OPTIONS") return new Response(null, { status: 204 });
      const h = ROUTES[req.method + " " + route];
      if (!h) return json({ error: "not_found" }, 404);
      return await h(req, env, url, ctx);
    } catch (e) {
      console.error(e && e.stack || e);
      return json({ error: "server", detail: String(e && e.message || e) }, 500);
    }
  },
  // daily: delete expired orders; on 31 December: send the letters to the future self
  async scheduled(event, env, ctx) {
    const d = new Date(event.scheduledTime || Date.now());
    ctx.waitUntil(remind(env).catch((e) => console.error("remind", e)));
    if (d.getUTCHours() === 9) {
      ctx.waitUntil(cleanup(env).catch((e) => console.error("cleanup", e)));
      if (d.getUTCMonth() === 11 && d.getUTCDate() === 31) ctx.waitUntil(sendFutureLetters(env));
    }
  }
};
var ROUTES = {
  /* ---------- buyer ---------- */
  // start (or continue) an order: returns its id and a private edit key
  "POST order/start": /* @__PURE__ */ __name(async (req, env) => {
    const b = await body(req);
    if (b.id && b.edit) {
      const o = await getOrder(env, b.id);
      if (o && o.edit_token === b.edit && o.status !== "paid") return json({ id: o.id, edit: o.edit_token });
    }
    const edit = token(32);
    const rows = await db(env, "POST", "orders", [{ status: "draft", edit_token: edit }], "return=representation");
    return json({ id: rows[0].id, edit });
  }, "POST order/start"),
  // one signed upload address per file of this order
  "POST order/upload-url": /* @__PURE__ */ __name(async (req, env) => {
    const b = await body(req);
    const o = await ownOrder(env, b);
    if (!o) return json({ error: "order" }, 403);
    if (o.status === "paid") return json({ error: "paid" }, 409);
    const name = String(b.name || "");
    if (name !== "order.json" && !MEDIA.includes(name)) return json({ error: "name" }, 400);
    const r = await storage(env, "POST", `object/upload/sign/${BUCKET}/${o.id}/${name}`, {}, { "x-upsert": "true" });
    return json({ url: env.SUPABASE_URL + "/storage/v1" + r.url });
  }, "POST order/upload-url"),
  // everything uploaded: check it, mark pending, hand back the checkout address
  "POST order/submit": /* @__PURE__ */ __name(async (req, env) => {
    const b = await body(req);
    const o = await ownOrder(env, b);
    if (!o) return json({ error: "order" }, 403);
    const data = await readJson(env, `${o.id}/order.json`);
    if (!data) return json({ error: "missing_order" }, 400);
    const lack = missing(data);
    if (lack.length) return json({ error: "incomplete", lack }, 400);
    for (const k of MEDIA) if (data[k] && !await exists(env, `${o.id}/${k}`)) return json({ error: "missing_file", file: k }, 400);
    if (o.status !== "paid") await db(env, "PATCH", `orders?id=eq.${o.id}`, { status: "pending", lang: data.lang || "en", guest_name: data.guest, from_name: data.from, files: MEDIA.filter((k) => data[k]) });
    if (!env.GUMROAD_URL) return json({ error: "no_checkout" }, 503);
    const u = new URL(env.GUMROAD_URL);
    u.searchParams.set("order_id", o.id);
    u.searchParams.set("wanted", "true");
    return json({ checkout: u.href });
  }, "POST order/submit"),
  // has it been paid yet? (the order page asks after the buyer comes back)
  "POST order/status": /* @__PURE__ */ __name(async (req, env) => {
    const b = await body(req);
    const o = await ownOrder(env, b);
    if (!o) return json({ error: "order" }, 403);
    return json({ status: o.status, guestUrl: o.status === "paid" && o.guest_token ? guestUrl(env, o.guest_token) : null });
  }, "POST order/status"),
  /* ---------- Gumroad Ping: https://<site>/api/gumroad?key=<PING_KEY> ---------- */
  "POST gumroad": /* @__PURE__ */ __name(async (req, env, url) => {
    if (!env.PING_KEY || url.searchParams.get("key") !== env.PING_KEY) return json({ error: "key" }, 403);
    const f = await formOrJson(req);
    const oid = f["url_params[order_id]"] || f.url_params && f.url_params.order_id || f.order_id;
    if (!oid || !/^[0-9a-f-]{36}$/i.test(oid)) return json({ ok: true, note: "no order id" });
    if (String(f.refunded) === "true" || String(f.disputed) === "true") return json({ ok: true, note: "ignored" });
    const o = await getOrder(env, oid);
    if (!o) return json({ ok: true, note: "unknown order" });
    if (o.status === "paid") return json({ ok: true, note: "already paid" });
    const g = token(16);
    await db(env, "PATCH", `orders?id=eq.${o.id}`, { status: "paid", paid_at: (/* @__PURE__ */ new Date()).toISOString(), guest_token: g, sale_id: f.sale_id || null, buyer_email: f.email || null });
    if (f.email) await mailBuyer(env, f.email, { ...o, guest_token: g }).catch((e) => console.error("mail", e));
    return json({ ok: true });
  }, "POST gumroad"),
  /* ---------- guest ---------- */
  // home-screen app: the icon opens this guest's own link (iPhone keeps home-screen apps' storage apart from Safari)
  "GET manifest": /* @__PURE__ */ __name(async (req, env, url) => {
    const t = url.searchParams.get("t") || "";
    const ok = /^[A-Za-z0-9_-]{10,64}$/.test(t);
    const m = {
      name: "The December Hotel",
      short_name: "December Hotel",
      start_url: ok ? "/g/" + t : "/hotel/",
      id: ok ? "/g/" + t : "/hotel/",
      scope: "/",
      display: "standalone",
      orientation: "portrait",
      background_color: "#07060d",
      theme_color: "#07060d",
      icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }]
    };
    return new Response(JSON.stringify(m), { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-store" } });
  }, "GET manifest"),
  // the guest link loads this: signed addresses for the gift, and when the first evening opened
  "GET guest": /* @__PURE__ */ __name(async (req, env, url) => {
    const t = url.searchParams.get("t") || "";
    if (!/^[A-Za-z0-9_-]{10,}$/.test(t)) return json({ error: "token" }, 400);
    const rows = await db(env, "GET", `orders?guest_token=eq.${t}&status=eq.paid&select=*`);
    const o = rows && rows[0];
    if (!o) return json({ error: "not_found" }, 404);
    let opened = o.opened_at;
    if (!opened) {
      opened = (/* @__PURE__ */ new Date()).toISOString();
      const tz = (url.searchParams.get("tz") || "").slice(0, 64);
      await db(env, "PATCH", `orders?id=eq.${o.id}`, { opened_at: opened, guest_tz: tz || null });
    }
    const sign = /* @__PURE__ */ __name((p) => storage(env, "POST", `object/sign/${BUCKET}/${o.id}/${p}`, { expiresIn: 3600 }).then((r) => env.SUPABASE_URL + "/storage/v1" + r.signedURL), "sign");
    const media = {};
    for (const k of o.files || []) media[k] = await sign(k);
    return json({ order: await sign("order.json"), media, openedAt: opened, tz: o.guest_tz || null, lang: o.lang || "en" });
  }, "GET guest"),
  // evening reminders: the public key for the browser, then the guest's subscription
  "GET vapid": /* @__PURE__ */ __name(async (req, env) => json({ key: (await vapid(env)).pub }), "GET vapid"),
  "POST push-sub": /* @__PURE__ */ __name(async (req, env) => {
    const b = await body(req);
    const o = await guestOrder(env, b.token);
    if (!o) return json({ error: "token" }, 403);
    const sub = b.sub || {};
    if (!/^https:\/\//.test(sub.endpoint || "")) return json({ error: "sub" }, 400);
    const list = (Array.isArray(o.push) ? o.push : []).filter((x) => x.endpoint !== sub.endpoint).slice(-4);
    list.push({ endpoint: sub.endpoint, lang: b.lang === "ka" ? "ka" : "en" });
    await db(env, "PATCH", `orders?id=eq.${o.id}`, { push: list });
    return json({ ok: true });
  }, "POST push-sub"),
  // evening 4: the guest's postcard, sent by email to whoever they choose
  "POST send-card": /* @__PURE__ */ __name(async (req, env) => {
    const b = await body(req, 6e6);
    const to = String(b.to || "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return json({ error: "email" }, 400);
    const o = await guestOrder(env, b.token);
    if (!o) return json({ error: "token" }, 403);
    if ((o.cards_sent || 0) >= MAX_CARDS) return json({ error: "limit" }, 429);
    const att = [["front", b.front], ["back", b.back]].filter((x) => typeof x[1] === "string" && x[1].startsWith("data:image/jpeg;base64,")).map(([n, d]) => ({ filename: `The-December-Hotel-card-${n}.jpg`, content: d.split(",")[1] }));
    if (!att.length) return json({ error: "card" }, 400);
    const ka = b.lang === "ka", who = esc(b.from || o.guest_name || "");
    await mail(env, {
      to,
      subject: ka ? "\u10D1\u10D0\u10E0\u10D0\u10D7\u10D8 The December Hotel-\u10D8\u10D3\u10D0\u10DC \u2726" : "A card from The December Hotel \u2726",
      html: letterHtml(ka ? `${who ? who + " " : ""}\u10D4\u10E1 \u10D1\u10D0\u10E0\u10D0\u10D7\u10D8 \u10E8\u10D4\u10DC\u10D7\u10D5\u10D8\u10E1 The December Hotel-\u10E8\u10D8 \u10E8\u10D4\u10E5\u10DB\u10DC\u10D0 \u2726` : `${who ? who + " made" : "Someone made"} this card for you at The December Hotel \u2726`, ka ? "\u10D1\u10D0\u10E0\u10D0\u10D7\u10D8 \u10DB\u10D8\u10DB\u10D0\u10D2\u10E0\u10D4\u10D1\u10E3\u10DA\u10D8\u10D0." : "The card is attached."),
      attachments: att
    });
    await db(env, "PATCH", `orders?id=eq.${o.id}`, { cards_sent: (o.cards_sent || 0) + 1 });
    return json({ ok: true });
  }, "POST send-card"),
  // evening 4: a letter to the guest's future self, sent on 31 December 2027
  "POST future-letter": /* @__PURE__ */ __name(async (req, env) => {
    const b = await body(req);
    const email = String(b.email || "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "email" }, 400);
    const text = String(b.text || "").trim().slice(0, 4e3);
    if (!text) return json({ error: "text" }, 400);
    const o = await guestOrder(env, b.token);
    if (!o) return json({ error: "token" }, 403);
    const n = await db(env, "GET", `future_letters?order_id=eq.${o.id}&select=id`);
    if ((n || []).length >= 3) return json({ error: "limit" }, 429);
    await db(env, "POST", "future_letters", [{ order_id: o.id, email, body: text, lang: b.lang === "ka" ? "ka" : "en" }]);
    return json({ ok: true });
  }, "POST future-letter")
};
function missing(d) {
  const t = /* @__PURE__ */ __name((s) => String(s || "").trim(), "t"), m = [];
  if (!t(d.guest)) m.push("guest");
  if (!t(d.from)) m.push("from");
  if (!d.voice) m.push("voice");
  if (!d.voiceDesk) m.push("voiceDesk");
  if (!d.voice2) m.push("voice2");
  if (!t(d.chocNote)) m.push("chocNote");
  if (!t(d.windowMsg)) m.push("windowMsg");
  if (!(d.facts || []).length) m.push("facts");
  if (!(d.photos || []).length) m.push("photos");
  if (!d.icePhoto) m.push("icePhoto");
  if (!t(d.iceMsg)) m.push("iceMsg");
  if (!t(d.letter)) m.push("letter");
  return m;
}
__name(missing, "missing");
function sbHeaders(env, extra) {
  const k = env.SUPABASE_SECRET_KEY, h = { apikey: k, ...extra };
  if (!String(k).startsWith("sb_")) h.Authorization = "Bearer " + k;
  return h;
}
__name(sbHeaders, "sbHeaders");
async function db(env, method, path, payload, prefer) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, { method, headers: sbHeaders(env, { "Content-Type": "application/json", ...prefer ? { Prefer: prefer } : method === "GET" ? {} : { Prefer: "return=minimal" } }), body: payload ? JSON.stringify(payload) : void 0 });
  if (!r.ok) throw new Error(`db ${method} ${path.split("?")[0]}: ${r.status} ${await r.text()}`);
  const s = await r.text();
  return s ? JSON.parse(s) : null;
}
__name(db, "db");
async function storage(env, method, path, payload, extra) {
  const r = await fetch(`${env.SUPABASE_URL}/storage/v1/${path}`, { method, headers: sbHeaders(env, { "Content-Type": "application/json", ...extra || {} }), body: payload ? JSON.stringify(payload) : void 0 });
  if (!r.ok) throw new Error(`storage ${path.split("/").slice(0, 3).join("/")}: ${r.status} ${await r.text()}`);
  return r.json();
}
__name(storage, "storage");
async function readJson(env, p) {
  const r = await fetch(`${env.SUPABASE_URL}/storage/v1/object/${BUCKET}/${p}`, { headers: sbHeaders(env) });
  if (!r.ok) return null;
  try {
    return await r.json();
  } catch (e) {
    return null;
  }
}
__name(readJson, "readJson");
async function exists(env, p) {
  const r = await fetch(`${env.SUPABASE_URL}/storage/v1/object/info/${BUCKET}/${p}`, { headers: sbHeaders(env) });
  return r.ok;
}
__name(exists, "exists");
async function getOrder(env, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ""))) return null;
  const rows = await db(env, "GET", `orders?id=eq.${id}&select=*`);
  return rows && rows[0] || null;
}
__name(getOrder, "getOrder");
async function ownOrder(env, b) {
  const o = await getOrder(env, b.id);
  return o && b.edit && o.edit_token === b.edit ? o : null;
}
__name(ownOrder, "ownOrder");
async function guestOrder(env, t) {
  if (!/^[A-Za-z0-9_-]{10,}$/.test(String(t || ""))) return null;
  const rows = await db(env, "GET", `orders?guest_token=eq.${t}&status=eq.paid&select=*`);
  return rows && rows[0] || null;
}
__name(guestOrder, "guestOrder");
async function mail(env, { to, subject, html, attachments }) {
  if (!env.RESEND_API_KEY) throw new Error("mail is not set up");
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, html, attachments }) });
  if (!r.ok) throw new Error("mail " + r.status + " " + await r.text());
}
__name(mail, "mail");
function guestUrl(env, t) {
  return (env.SITE_URL || "").replace(/\/$/, "") + "/g/" + t;
}
__name(guestUrl, "guestUrl");
async function mailBuyer(env, to, o) {
  const ka = o.lang === "ka", link = guestUrl(env, o.guest_token), g = esc(o.guest_name || "");
  await mail(env, {
    to,
    subject: ka ? "\u10E8\u10D4\u10DC\u10D8 \u10E1\u10D0\u10E9\u10E3\u10E5\u10D0\u10E0\u10D8 \u10DB\u10D6\u10D0\u10D3\u10D0\u10D0 \u2726 The December Hotel" : "Your gift is ready \u2726 The December Hotel",
    html: letterHtml(
      ka ? `\u10DB\u10D0\u10D3\u10DA\u10DD\u10D1\u10D0! ${g ? g + "-\u10D8\u10E1" : "\u10E1\u10E2\u10E3\u10DB\u10E0\u10D8\u10E1"} \u10E1\u10D0\u10E1\u10E2\u10E3\u10DB\u10E0\u10DD \u10DB\u10D6\u10D0\u10D3\u10D0\u10D0.` : `Thank you! ${g ? g + "'s" : "Your guest's"} hotel is ready.`,
      (ka ? "\u10D4\u10E1 \u10D0\u10E0\u10D8\u10E1 \u10E1\u10E2\u10E3\u10DB\u10E0\u10D8\u10E1 \u10DE\u10D8\u10E0\u10D0\u10D3\u10D8 \u10D1\u10DB\u10E3\u10DA\u10D8. \u10D2\u10D0\u10E3\u10D2\u10D6\u10D0\u10D5\u10DC\u10D4, \u10E0\u10DD\u10EA\u10D0 \u10D2\u10D8\u10DC\u10D3\u10D0: \u10E7\u10DD\u10D5\u10D4\u10DA \u10D3\u10E6\u10D4 \u10D0\u10EE\u10D0\u10DA\u10D8 \u10E1\u10D0\u10E6\u10D0\u10DB\u10DD \u10D2\u10D0\u10D8\u10EE\u10E1\u10DC\u10D4\u10D1\u10D0, \u10E8\u10D5\u10D8\u10D3\u10D8 \u10D3\u10E6\u10D8\u10E1 \u10D2\u10D0\u10DC\u10DB\u10D0\u10D5\u10DA\u10DD\u10D1\u10D0\u10E8\u10D8." : "This is your guest's private link. Send it whenever you like: a new evening opens every day, for seven days.") + `<p style="margin:22px 0"><a href="${link}" style="display:inline-block;padding:14px 22px;border-radius:12px;background:#e2c48a;color:#2a1018;text-decoration:none;font-weight:600">${link}</a></p>` + (ka ? "\u10D1\u10DB\u10E3\u10DA\u10D8 \u10E1\u10D0\u10D8\u10D3\u10E3\u10DB\u10DA\u10DD\u10D3 \u10E8\u10D4\u10D8\u10DC\u10D0\u10EE\u10D4: \u10D5\u10D8\u10E1\u10D0\u10EA \u10D4\u10E5\u10DC\u10D4\u10D1\u10D0, \u10D8\u10E1 \u10E8\u10D4\u10D5\u10D0 \u10E1\u10D0\u10E1\u10E2\u10E3\u10DB\u10E0\u10DD\u10E8\u10D8." : "Keep the link private: whoever has it can walk into the hotel.")
    )
  });
}
__name(mailBuyer, "mailBuyer");
function letterHtml(title, text) {
  return `<div style="background:#1b0a10;padding:32px 18px;font-family:Georgia,serif;color:#f6efe2"><div style="max-width:520px;margin:0 auto;background:#2a0f18;border:1px solid #e2c48a;border-radius:18px;padding:28px 24px">
<div style="font:italic 600 26px Georgia,serif;color:#f3d79a">The December Hotel</div><h2 style="font:600 19px Georgia,serif;color:#f3d79a;margin:18px 0 10px">${title}</h2>
<div style="font:15px/1.6 Arial,sans-serif;color:#e6d6cc">${text}</div></div></div>`;
}
__name(letterHtml, "letterHtml");
async function sendFutureLetters(env) {
  if ((/* @__PURE__ */ new Date()).getUTCFullYear() < 2027) return;
  const rows = await db(env, "GET", "future_letters?sent_at=is.null&select=*&limit=200");
  for (const l of rows || []) {
    try {
      const ka = l.lang === "ka";
      await mail(env, { to: l.email, subject: ka ? "\u10EC\u10D4\u10E0\u10D8\u10DA\u10D8 \u10E8\u10D4\u10DC\u10D2\u10D0\u10DC, The December Hotel-\u10D8\u10D3\u10D0\u10DC \u2726" : "A letter from you, from The December Hotel \u2726", html: letterHtml(ka ? "\u10D4\u10E0\u10D7\u10D8 \u10EC\u10DA\u10D8\u10E1 \u10EC\u10D8\u10DC \u10E8\u10D4\u10DC \u10D4\u10E1 \u10D3\u10D0\u10EC\u10D4\u10E0\u10D4:" : "A year ago, you wrote this:", esc(l.body).replace(/\n/g, "<br>")) });
      await db(env, "PATCH", `future_letters?id=eq.${l.id}`, { sent_at: (/* @__PURE__ */ new Date()).toISOString() });
    } catch (e) {
      console.error("future letter", l.id, e);
    }
  }
}
__name(sendFutureLetters, "sendFutureLetters");
var REMIND_HOUR = 18;
var b64u = /* @__PURE__ */ __name((buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), "b64u");
var VAPID = null;
async function vapid(env) {
  if (VAPID) return VAPID;
  let k = await readJson(env, "_keys/vapid.json");
  if (!k) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    k = { jwk: await crypto.subtle.exportKey("jwk", kp.privateKey), pub: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)) };
    const r = await fetch(`${env.SUPABASE_URL}/storage/v1/object/${BUCKET}/_keys/vapid.json`, { method: "POST", headers: sbHeaders(env, { "Content-Type": "application/json", "x-upsert": "false" }), body: JSON.stringify(k) });
    if (!r.ok) {
      const again = await readJson(env, "_keys/vapid.json");
      if (again) k = again;
    }
  }
  VAPID = { pub: k.pub, key: await crypto.subtle.importKey("jwk", k.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]) };
  return VAPID;
}
__name(vapid, "vapid");
async function pushTo(env, endpoint) {
  const v = await vapid(env), aud = new URL(endpoint).origin, enc = new TextEncoder();
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1e3) + 12 * 3600, sub: "mailto:hello@giftspell.shop" })));
  const sig = b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, v.key, enc.encode(head + "." + claims)));
  const r = await fetch(endpoint, { method: "POST", headers: { TTL: "43200", Urgency: "normal", Authorization: `vapid t=${head}.${claims}.${sig}, k=${v.pub}`, "Content-Length": "0" } });
  return r.status;
}
__name(pushTo, "pushTo");
function localParts(tz, date) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz || "UTC", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(date).map((x) => [x.type, x.value]));
    return { day: Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5, hour: +p.hour };
  } catch (e) {
    return localParts("UTC", date);
  }
}
__name(localParts, "localParts");
async function remind(env) {
  const rows = await db(env, "GET", "orders?status=eq.paid&push=not.is.null&opened_at=not.is.null&push_sent=lt.7&select=id,push,push_sent,opened_at,guest_tz&limit=500");
  const now = /* @__PURE__ */ new Date();
  for (const o of rows || []) {
    const a = localParts(o.guest_tz, new Date(o.opened_at)), n = localParts(o.guest_tz, now);
    const evening = Math.min(7, n.day - a.day + 1);
    if (evening <= (o.push_sent || 1) || n.hour < REMIND_HOUR) continue;
    const keep = [];
    for (const s of o.push || []) {
      const st = await pushTo(env, s.endpoint).catch(() => 0);
      if (st !== 404 && st !== 410) keep.push(s);
    }
    await db(env, "PATCH", `orders?id=eq.${o.id}`, { push_sent: evening, push: keep.length ? keep : null });
  }
}
__name(remind, "remind");
async function cleanup(env) {
  const now = Date.now(), iso = /* @__PURE__ */ __name((days) => new Date(now - days * 864e5).toISOString(), "iso");
  const old = [
    ...await db(env, "GET", `orders?status=eq.paid&paid_at=lt.${iso(183)}&select=id,files&limit=100`) || [],
    ...await db(env, "GET", `orders?status=neq.paid&created_at=lt.${iso(30)}&select=id,files&limit=100`) || []
  ];
  for (const o of old) {
    const paths = ["order.json", ...MEDIA].map((k) => `${o.id}/${k}`);
    await fetch(`${env.SUPABASE_URL}/storage/v1/object/${BUCKET}`, { method: "DELETE", headers: sbHeaders(env, { "Content-Type": "application/json" }), body: JSON.stringify({ prefixes: paths }) });
    await db(env, "PATCH", `future_letters?order_id=eq.${o.id}`, { order_id: null });
    await db(env, "DELETE", `orders?id=eq.${o.id}`);
  }
  await db(env, "PATCH", "future_letters?sent_at=not.is.null&body=neq.", { body: "", email: "" });
  if (old.length) console.log("cleanup: removed", old.length, "orders");
}
__name(cleanup, "cleanup");
function json(o, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
__name(json, "json");
async function body(req, max = 2e5) {
  const t = await req.text();
  if (t.length > max) throw new Error("too large");
  try {
    return JSON.parse(t || "{}");
  } catch (e) {
    return {};
  }
}
__name(body, "body");
async function formOrJson(req) {
  const ct = req.headers.get("content-type") || "";
  if (ct.includes("json")) return req.json();
  const f = await req.formData(), o = {};
  for (const [k, v] of f.entries()) o[k] = v;
  return o;
}
__name(formOrJson, "formOrJson");
function token(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "").slice(0, Math.ceil(n * 4 / 3));
}
__name(token, "token");
function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
__name(esc, "esc");

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-scheduled.ts
var scheduled = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  const url = new URL(request.url);
  if (url.pathname === "/__scheduled") {
    const cron = url.searchParams.get("cron") ?? "";
    await middlewareCtx.dispatch("scheduled", { cron });
    return new Response("Ran scheduled event");
  }
  const resp = await middlewareCtx.next(request, env);
  if (request.headers.get("referer")?.endsWith("/__scheduled") && url.pathname === "/favicon.ico" && resp.status === 500) {
    return new Response(null, { status: 404 });
  }
  return resp;
}, "scheduled");
var middleware_scheduled_default = scheduled;

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body2 = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body2);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body2, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-8MnreL/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_scheduled_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-8MnreL/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
