/* The December Hotel · server (Cloudflare Worker)
 *
 * Static pages come from ./site (assets). This worker only answers /api/* and /g/*.
 *
 * Settings (wrangler.jsonc "vars"):   SUPABASE_URL, SITE_URL, GUMROAD_URL, MAIL_FROM
 * Secrets (Cloudflare dashboard):     SUPABASE_SECRET_KEY, RESEND_API_KEY, PING_KEY
 *
 * Every order lives in its own storage folder  orders/<order id>/…  and is reached only
 * through its own random edit key (buyer) or guest token (guest), so uploads never mix.
 */

const BUCKET = 'orders';
const MEDIA = ['voice', 'voice2', 'voiceDesk', 'video'];          // files beside order.json
const MAX_CARDS = 10;                                             // postcards one guest may email

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith('/g/')) { const r = await env.ASSETS.fetch(new Request(new URL('/g', url), { headers: req.headers })); return new Response(r.body, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } }); }
      if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
      const route = url.pathname.slice(5).replace(/\/+$/, '');
      if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
      const h = ROUTES[req.method + ' ' + route];
      if (!h) return json({ error: 'not_found' }, 404);
      return await h(req, env, url, ctx);
    } catch (e) {
      console.error(e && e.stack || e);
      return json({ error: 'server', detail: String(e && e.message || e) }, 500);
    }
  },
  // daily: delete expired orders; on 31 December: send the letters to the future self
  async scheduled(event, env, ctx) {
    const d = new Date(event.scheduledTime || Date.now());
    ctx.waitUntil(remind(env).catch((e) => console.error('remind', e)));           // every hour
    if (d.getUTCHours() === 8) ctx.waitUntil(usageCheck(env, d.getUTCDay() === 1).catch((e) => console.error('usage', e)));  // daily; Mondays also when all is well
    if (d.getUTCHours() === 9) {
      ctx.waitUntil(cleanup(env).catch((e) => console.error('cleanup', e)));
      if (d.getUTCMonth() === 11 && d.getUTCDate() === 31) ctx.waitUntil(sendFutureLetters(env));
    }
  },
};

const ROUTES = {
  /* ---------- buyer ---------- */
  // start (or continue) an order: returns its id and a private edit key
  'POST order/start': async (req, env) => {
    const b = await body(req);
    if (b.id && b.edit) { const o = await getOrder(env, b.id); if (o && o.edit_token === b.edit && o.status !== 'paid') return json({ id: o.id, edit: o.edit_token }); }
    const edit = token(32);
    const rows = await db(env, 'POST', 'orders', [{ status: 'draft', edit_token: edit }], 'return=representation');
    return json({ id: rows[0].id, edit });
  },
  // one signed upload address per file of this order
  'POST order/upload-url': async (req, env) => {
    const b = await body(req); const o = await ownOrder(env, b); if (!o) return json({ error: 'order' }, 403);
    if (o.status === 'paid') return json({ error: 'paid' }, 409);
    const name = String(b.name || ''); if (name !== 'order.json' && !MEDIA.includes(name)) return json({ error: 'name' }, 400);
    const r = await storage(env, 'POST', `object/upload/sign/${BUCKET}/${o.id}/${name}`, {}, { 'x-upsert': 'true' });
    return json({ url: env.SUPABASE_URL + '/storage/v1' + r.url });
  },
  // everything uploaded: check it, mark pending, hand back the checkout address
  'POST order/submit': async (req, env) => {
    const b = await body(req); const o = await ownOrder(env, b); if (!o) return json({ error: 'order' }, 403);
    const data = await readJson(env, `${o.id}/order.json`); if (!data) return json({ error: 'missing_order' }, 400);
    const lack = missing(data); if (lack.length) return json({ error: 'incomplete', lack }, 400);
    for (const k of MEDIA) if (data[k] && !(await exists(env, `${o.id}/${k}`))) return json({ error: 'missing_file', file: k }, 400);
    if (o.status !== 'paid') await db(env, 'PATCH', `orders?id=eq.${o.id}`, { status: 'pending', lang: data.lang || 'en', guest_name: data.guest, from_name: data.from, files: MEDIA.filter((k) => data[k]) });
    if (!env.GUMROAD_URL) return json({ error: 'no_checkout' }, 503);
    const u = new URL(env.GUMROAD_URL); u.searchParams.set('order_id', o.id); u.searchParams.set('wanted', 'true');
    // a friend's discount link (giftspell.shop/?code=XYZ) reaches Gumroad as /l/<product>/XYZ, which applies the code by itself
    const code = String(b.code || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    if (code) u.pathname = u.pathname.replace(/\/$/, '') + '/' + code;
    return json({ checkout: u.href });
  },
  // has it been paid yet? (the order page asks after the buyer comes back)
  'POST order/status': async (req, env) => {
    const b = await body(req); const o = await ownOrder(env, b); if (!o) return json({ error: 'order' }, 403);
    return json({ status: o.status, guestUrl: o.status === 'paid' && o.guest_token ? guestUrl(env, o.guest_token) : null });
  },

  /* ---------- Gumroad Ping: https://<site>/api/gumroad?key=<PING_KEY> ---------- */
  'POST gumroad': async (req, env, url) => {
    if (!env.PING_KEY || url.searchParams.get('key') !== env.PING_KEY) return json({ error: 'key' }, 403);
    const f = await formOrJson(req);
    const oid = f['url_params[order_id]'] || (f.url_params && f.url_params.order_id) || f.order_id;
    if (!oid || !/^[0-9a-f-]{36}$/i.test(oid)) return json({ ok: true, note: 'no order id' });
    if (String(f.refunded) === 'true' || String(f.disputed) === 'true') return json({ ok: true, note: 'ignored' });
    const o = await getOrder(env, oid); if (!o) return json({ ok: true, note: 'unknown order' });
    if (o.status === 'paid') return json({ ok: true, note: 'already paid' });
    const g = token(16);
    // if the buyer ticked Gumroad's own "Give as a gift", the sale's email is the recipient's: our link goes to whoever paid
    const buyer = f.gifter_email || f.email || null;
    await db(env, 'PATCH', `orders?id=eq.${o.id}`, { status: 'paid', paid_at: new Date().toISOString(), guest_token: g, sale_id: f.sale_id || null, buyer_email: buyer });
    if (buyer) await mailBuyer(env, buyer, { ...o, guest_token: g }).catch((e) => console.error('mail', e));
    return json({ ok: true });
  },

  /* ---------- guest ---------- */
  // home-screen app: the icon opens this guest's own link (iPhone keeps home-screen apps' storage apart from Safari)
  'GET manifest': async (req, env, url) => {
    const t = url.searchParams.get('t') || ''; const ok = /^[A-Za-z0-9_-]{10,64}$/.test(t);
    const m = { name: 'The December Hotel', short_name: 'December Hotel', start_url: ok ? '/g/' + t : '/hotel/', id: ok ? '/g/' + t : '/hotel/', scope: '/', display: 'standalone', orientation: 'portrait', background_color: '#07060d', theme_color: '#07060d',
      icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] };
    return new Response(JSON.stringify(m), { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-store' } });
  },
  // the guest link loads this: signed addresses for the gift, and when the first evening opened
  'GET guest': async (req, env, url) => {
    const t = url.searchParams.get('t') || ''; if (!/^[A-Za-z0-9_-]{10,}$/.test(t)) return json({ error: 'token' }, 400);
    const rows = await db(env, 'GET', `orders?guest_token=eq.${t}&status=eq.paid&select=*`);
    const o = rows && rows[0]; if (!o) return json({ error: 'not_found' }, 404);
    let opened = o.opened_at;
    if (!opened) { opened = new Date().toISOString(); const tz = (url.searchParams.get('tz') || '').slice(0, 64); await db(env, 'PATCH', `orders?id=eq.${o.id}`, { opened_at: opened, guest_tz: tz || null }); }
    const sign = (p) => storage(env, 'POST', `object/sign/${BUCKET}/${o.id}/${p}`, { expiresIn: 3600 }).then((r) => env.SUPABASE_URL + '/storage/v1' + r.signedURL);
    const media = {}; for (const k of (o.files || [])) media[k] = await sign(k);
    // the guest's browser downloads the whole folder now: add its size to this month's download total
    try { const ls = await storage(env, 'POST', `object/list/${BUCKET}`, { prefix: o.id + '/', limit: 100 }); await bump(env, 0, (ls || []).reduce((a, x) => a + (+((x.metadata || {}).size) || 0), 0)); } catch (e) { console.error('usage', e); }
    return json({ order: await sign('order.json'), media, openedAt: opened, tz: o.guest_tz || null, lang: o.lang || 'en' });
  },
  // evening reminders: the public key for the browser, then the guest's subscription
  'GET vapid': async (req, env) => json({ key: (await vapid(env)).pub }),
  // free-plan usage, for the owner: /api/usage?key=<PING_KEY>
  'GET usage': async (req, env, url) => {
    if (!env.PING_KEY || url.searchParams.get('key') !== env.PING_KEY) return json({ error: 'key' }, 403);
    return json(await usage(env));
  },
  'POST push-sub': async (req, env) => {
    const b = await body(req); const o = await guestOrder(env, b.token); if (!o) return json({ error: 'token' }, 403);
    const sub = b.sub || {}; if (!/^https:\/\//.test(sub.endpoint || '')) return json({ error: 'sub' }, 400);
    const list = (Array.isArray(o.push) ? o.push : []).filter((x) => x.endpoint !== sub.endpoint).slice(-4);
    list.push({ endpoint: sub.endpoint, lang: b.lang === 'ka' ? 'ka' : 'en' });
    await db(env, 'PATCH', `orders?id=eq.${o.id}`, { push: list });
    return json({ ok: true });
  },
  // evening 4: the guest's postcard, sent by email to whoever they choose
  'POST send-card': async (req, env) => {
    const b = await body(req, 6e6);
    const to = String(b.to || '').trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return json({ error: 'email' }, 400);
    const o = await guestOrder(env, b.token); if (!o) return json({ error: 'token' }, 403);
    if ((o.cards_sent || 0) >= MAX_CARDS) return json({ error: 'limit' }, 429);
    const att = [['front', b.front], ['back', b.back]].filter((x) => typeof x[1] === 'string' && x[1].startsWith('data:image/jpeg;base64,'))
      .map(([n, d]) => ({ filename: `The-December-Hotel-card-${n}.jpg`, content: d.split(',')[1] }));
    if (!att.length) return json({ error: 'card' }, 400);
    const ka = b.lang === 'ka', who = esc(b.from || o.guest_name || '');
    await mail(env, {
      to, subject: ka ? 'ბარათი The December Hotel-იდან' : 'A card from The December Hotel',
      html: letterHtml(ka ? `${who ? who + ' ' : ''}ეს ბარათი შენთვის The December Hotel-ში შექმნა ✦` : `${who ? who + ' made' : 'Someone made'} this card for you at The December Hotel ✦`, ka ? 'ბარათი მიმაგრებულია.' : 'The card is attached.'),
      attachments: att,
    });
    await db(env, 'PATCH', `orders?id=eq.${o.id}`, { cards_sent: (o.cards_sent || 0) + 1 });
    return json({ ok: true });
  },
  // evening 4: a letter to the guest's future self, sent on 31 December 2027
  'POST future-letter': async (req, env) => {
    const b = await body(req);
    const email = String(b.email || '').trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'email' }, 400);
    const text = String(b.text || '').trim().slice(0, 4000); if (!text) return json({ error: 'text' }, 400);
    const o = await guestOrder(env, b.token); if (!o) return json({ error: 'token' }, 403);
    const n = await db(env, 'GET', `future_letters?order_id=eq.${o.id}&select=id`); if ((n || []).length >= 3) return json({ error: 'limit' }, 429);
    await db(env, 'POST', 'future_letters', [{ order_id: o.id, email, body: text, lang: b.lang === 'ka' ? 'ka' : 'en' }]);
    return json({ ok: true });
  },
};

/* ---------- checks ---------- */
function missing(d) {
  const t = (s) => String(s || '').trim(), m = [];
  if (!t(d.guest)) m.push('guest'); if (!t(d.from)) m.push('from');
  if (!d.voice) m.push('voice'); if (!d.voiceDesk) m.push('voiceDesk'); if (!d.voice2) m.push('voice2');
  if (!t(d.chocNote)) m.push('chocNote'); if (!t(d.windowMsg)) m.push('windowMsg');
  if (!(d.facts || []).length) m.push('facts');
  if (!(d.photos || []).length) m.push('photos'); if (!d.icePhoto) m.push('icePhoto'); if (!t(d.iceMsg)) m.push('iceMsg'); if (!t(d.letter)) m.push('letter');
  return m;
}

/* ---------- Supabase ---------- */
function sbHeaders(env, extra) {
  const k = env.SUPABASE_SECRET_KEY, h = { apikey: k, ...extra };
  if (!String(k).startsWith('sb_')) h.Authorization = 'Bearer ' + k;   // legacy service_role key is a JWT
  return h;
}
async function db(env, method, path, payload, prefer) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, { method, headers: sbHeaders(env, { 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : method === 'GET' ? {} : { Prefer: 'return=minimal' }) }), body: payload ? JSON.stringify(payload) : undefined });
  if (!r.ok) throw new Error(`db ${method} ${path.split('?')[0]}: ${r.status} ${await r.text()}`);
  const s = await r.text(); return s ? JSON.parse(s) : null;
}
async function storage(env, method, path, payload, extra) {
  const r = await fetch(`${env.SUPABASE_URL}/storage/v1/${path}`, { method, headers: sbHeaders(env, { 'Content-Type': 'application/json', ...(extra || {}) }), body: payload ? JSON.stringify(payload) : undefined });
  if (!r.ok) throw new Error(`storage ${path.split('/').slice(0, 3).join('/')}: ${r.status} ${await r.text()}`);
  return r.json();
}
async function readJson(env, p) {
  const r = await fetch(`${env.SUPABASE_URL}/storage/v1/object/${BUCKET}/${p}`, { headers: sbHeaders(env) });
  if (!r.ok) return null; try { return await r.json(); } catch (e) { return null; }
}
async function exists(env, p) {
  const r = await fetch(`${env.SUPABASE_URL}/storage/v1/object/info/${BUCKET}/${p}`, { headers: sbHeaders(env) });
  return r.ok;
}
async function getOrder(env, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) return null;
  const rows = await db(env, 'GET', `orders?id=eq.${id}&select=*`); return rows && rows[0] || null;
}
async function ownOrder(env, b) { const o = await getOrder(env, b.id); return o && b.edit && o.edit_token === b.edit ? o : null; }
async function guestOrder(env, t) {
  if (!/^[A-Za-z0-9_-]{10,}$/.test(String(t || ''))) return null;
  const rows = await db(env, 'GET', `orders?guest_token=eq.${t}&status=eq.paid&select=*`); return rows && rows[0] || null;
}

/* ---------- email (Resend) ---------- */
// a plain-text twin of the HTML: mail filters trust messages that carry both
function htmlText(h) {
  return String(h || '').replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (m, u, t) => { t = t.replace(/<[^>]+>/g, '').trim(); return t && t !== u && 'https://' + t !== u ? t + ': ' + u : u; })
    .replace(/<(br|p|\/p|div|\/div|h\d|\/h\d|\/tr)(\s[^>]*)?\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
async function mail(env, { to, subject, html, attachments }) {
  if (!env.RESEND_API_KEY) throw new Error('mail is not set up');
  const body = { from: env.MAIL_FROM, to: [to], reply_to: env.REPLY_TO || 'hello@giftspell.shop', subject, html, text: htmlText(html), attachments };
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('mail ' + r.status + ' ' + await r.text());
  await bump(env, 1, 0);
}
function guestUrl(env, t) { return (env.SITE_URL || '').replace(/\/$/, '') + '/g/' + t; }
async function mailBuyer(env, to, o) {
  const ka = o.lang === 'ka', link = guestUrl(env, o.guest_token), g = esc(o.guest_name || '');
  await mail(env, {
    to, subject: ka ? 'შენი საჩუქრის ბმული: The December Hotel' : 'Your gift link: The December Hotel',
    html: letterHtml(
      ka ? `მადლობა! ${g ? g + '-ის' : 'სტუმრის'} სასტუმრო მზადაა.` : `Thank you! ${g ? g + "'s" : 'Your guest\'s'} hotel is ready.`,
      (ka ? 'ეს არის სტუმრის პირადი ბმული. გაუგზავნე, როცა გინდა: ყოველ დღე ახალი საღამო გაიხსნება, შვიდი დღის განმავლობაში.' : 'This is your guest\'s private link. Send it whenever you like: a new evening opens every day, for seven days.')
      + `<p style="margin:22px 0"><a href="${link}" style="display:inline-block;padding:14px 22px;border-radius:12px;background:#e2c48a;color:#2a1018;text-decoration:none;font-weight:600">${link}</a></p>`
      + (ka ? 'ბმული საიდუმლოდ შეინახე: ვისაც ექნება, ის შევა სასტუმროში. თავად ნუ გახსნი: პირველი საღამო იმ დღეს იწყება, როცა ბმული პირველად გაიხსნება. საჩუქრის სანახავად გახსენი giftspell.shop/hotel/ იმ ტელეფონზე, სადაც შეკვეთა შეავსე.' : 'Keep the link private: whoever has it can walk into the hotel. Don\'t open it yourself: the first evening starts on the day the link is first opened. To look at the gift, open giftspell.shop/hotel/ on the phone where you filled in the order.')),
  });
}
function letterHtml(title, text) {
  return `<div style="background:#1b0a10;padding:32px 18px;font-family:Georgia,serif;color:#f6efe2"><div style="max-width:520px;margin:0 auto;background:#2a0f18;border:1px solid #e2c48a;border-radius:18px;padding:28px 24px">
<div style="font:italic 600 26px Georgia,serif;color:#f3d79a">The December Hotel</div><h2 style="font:600 19px Georgia,serif;color:#f3d79a;margin:18px 0 10px">${title}</h2>
<div style="font:15px/1.6 Arial,sans-serif;color:#e6d6cc">${text}</div></div>
<div style="max-width:520px;margin:14px auto 0;font:12px/1.5 Arial,sans-serif;color:#a8949a;text-align:center">Giftspell · <a href="https://giftspell.shop" style="color:#a8949a">giftspell.shop</a> · hello@giftspell.shop</div></div>`;
}
async function sendFutureLetters(env) {
  if (new Date().getUTCFullYear() < 2027) return;
  const rows = await db(env, 'GET', 'future_letters?sent_at=is.null&select=*&limit=200');
  for (const l of rows || []) {
    try {
      const ka = l.lang === 'ka';
      await mail(env, { to: l.email, subject: ka ? 'წერილი შენგან, The December Hotel-იდან' : 'A letter from you, from The December Hotel', html: letterHtml(ka ? 'ერთი წლის წინ შენ ეს დაწერე:' : 'A year ago, you wrote this:', esc(l.body).replace(/\n/g, '<br>')) });
      await db(env, 'PATCH', `future_letters?id=eq.${l.id}`, { sent_at: new Date().toISOString() });
    } catch (e) { console.error('future letter', l.id, e); }
  }
}

/* ---------- evening reminders (Web Push without payload: the phone's service worker writes the text) ---------- */
const REMIND_HOUR = 18;   // guest's local time
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
let VAPID = null;
async function vapid(env) {
  if (VAPID) return VAPID;
  let k = await readJson(env, '_keys/vapid.json');
  if (!k) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    k = { jwk: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)) };
    const r = await fetch(`${env.SUPABASE_URL}/storage/v1/object/${BUCKET}/_keys/vapid.json`, { method: 'POST', headers: sbHeaders(env, { 'Content-Type': 'application/json', 'x-upsert': 'false' }), body: JSON.stringify(k) });
    if (!r.ok) { const again = await readJson(env, '_keys/vapid.json'); if (again) k = again; }   // another request made them first
  }
  VAPID = { pub: k.pub, key: await crypto.subtle.importKey('jwk', k.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
  return VAPID;
}
async function pushTo(env, endpoint) {
  const v = await vapid(env), aud = new URL(endpoint).origin, enc = new TextEncoder();
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:hello@giftspell.shop' })));
  const sig = b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, enc.encode(head + '.' + claims)));
  const r = await fetch(endpoint, { method: 'POST', headers: { TTL: '43200', Urgency: 'normal', Authorization: `vapid t=${head}.${claims}.${sig}, k=${v.pub}`, 'Content-Length': '0' } });
  return r.status;
}
function localParts(tz, date) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(date).map((x) => [x.type, x.value]));
    return { day: Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5, hour: +p.hour };
  } catch (e) { return localParts('UTC', date); }
}
async function remind(env) {
  const rows = await db(env, 'GET', 'orders?status=eq.paid&push=not.is.null&opened_at=not.is.null&push_sent=lt.7&select=id,push,push_sent,opened_at,guest_tz&limit=500');
  const now = new Date();
  for (const o of rows || []) {
    const a = localParts(o.guest_tz, new Date(o.opened_at)), n = localParts(o.guest_tz, now);
    const evening = Math.min(7, n.day - a.day + 1);
    if (evening <= (o.push_sent || 1) || n.hour < REMIND_HOUR) continue;
    const keep = [];
    for (const s of o.push || []) { const st = await pushTo(env, s.endpoint).catch(() => 0); if (st !== 404 && st !== 410) keep.push(s); }
    await db(env, 'PATCH', `orders?id=eq.${o.id}`, { push_sent: evening, push: keep.length ? keep : null });
  }
}

/* ---------- data retention (see /privacy): paid gifts 6 months, unpaid forms 30 days ---------- */
async function cleanup(env) {
  const now = Date.now(), iso = (days) => new Date(now - days * 864e5).toISOString();
  const old = [
    ...((await db(env, 'GET', `orders?status=eq.paid&paid_at=lt.${iso(183)}&select=id,files&limit=100`)) || []),
    ...((await db(env, 'GET', `orders?status=neq.paid&created_at=lt.${iso(30)}&select=id,files&limit=100`)) || []),
  ];
  for (const o of old) {
    const paths = ['order.json', ...MEDIA].map((k) => `${o.id}/${k}`);
    await fetch(`${env.SUPABASE_URL}/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers: sbHeaders(env, { 'Content-Type': 'application/json' }), body: JSON.stringify({ prefixes: paths }) });
    await db(env, 'PATCH', `future_letters?order_id=eq.${o.id}`, { order_id: null });
    await db(env, 'DELETE', `orders?id=eq.${o.id}`);
  }
  // letters already sent: keep no text
  await db(env, 'PATCH', 'future_letters?sent_at=not.is.null&body=neq.', { body: '', email: '' });
  if (old.length) console.log('cleanup: removed', old.length, 'orders');
}

/* ---------- helpers ---------- */
function json(o, status = 200) { return new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }); }
async function body(req, max = 2e5) {
  const t = await req.text(); if (t.length > max) throw new Error('too large');
  try { return JSON.parse(t || '{}'); } catch (e) { return {}; }
}
async function formOrJson(req) {
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('json')) return req.json();
  const f = await req.formData(), o = {}; for (const [k, v] of f.entries()) o[k] = v; return o;
}
function token(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, Math.ceil(n * 4 / 3)); }
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

/* ---------- free-plan limits: counted here, checked once a day ---------- */
const LIMITS = { storage: 1024 ** 3, egress: 5 * 1024 ** 3, db: 500 * 1024 ** 2, emailsDay: 100, emailsMonth: 3000 };
async function bump(env, emails, egress) {
  try { await db(env, 'POST', 'rpc/bump_usage', { p_emails: emails, p_egress: Math.round(egress) }); } catch (e) { console.error('bump', e); }
}
async function usage(env) {
  const u = await db(env, 'POST', 'rpc/usage_stats', {}, 'return=representation');
  const pct = (a, b) => Math.round((+a || 0) / b * 100);
  const rows = [
    ['ფაილების საცავი (Supabase)', u.storage, LIMITS.storage, 'Supabase Pro'],
    ['გადმოწერა ამ თვეში (Supabase egress, ჩვენი შეფასება)', u.egress_month, LIMITS.egress, 'Supabase Pro'],
    ['მონაცემთა ბაზა (Supabase)', u.db, LIMITS.db, 'Supabase Pro'],
    ['წერილები ბოლო 24 საათში (Resend)', Math.max(+u.emails_today || 0, +u.emails_yesterday || 0), LIMITS.emailsDay, 'Resend Pro'],
    ['წერილები ამ თვეში (Resend)', u.emails_month, LIMITS.emailsMonth, 'Resend Pro'],
  ].map(([name, used, limit, fix]) => ({ name, used: +used || 0, limit, pct: pct(used, limit), fix }));
  return { at: new Date().toISOString(), rows, paidToday: u.paid_today, paidMonth: u.paid_month };
}
async function usageCheck(env, weekly) {
  const u = await usage(env), hot = u.rows.filter((r) => r.pct >= 70);
  if (!hot.length && !weekly) return;
  const size = (r) => /წერილ/.test(r.name) ? r.used + ' / ' + r.limit : (r.used / 1024 ** 2).toFixed(0) + ' MB / ' + (r.limit / 1024 ** 2).toFixed(0) + ' MB';
  const line = (r) => `<tr><td style="padding:6px 10px">${r.name}</td><td style="padding:6px 10px">${size(r)}</td><td style="padding:6px 10px;font-weight:700;color:${r.pct >= 90 ? '#b3132a' : r.pct >= 70 ? '#b86e00' : '#1d7a49'}">${r.pct}%</td></tr>`;
  const head = hot.length ? `დროა იყიდო: ${[...new Set(hot.map((r) => r.fix))].join(' და ')}` : 'ამ კვირას ყველა უფასო ლიმიტი რიგზეა';
  const html = `<div style="font:15px/1.5 system-ui,sans-serif;color:#222"><h2 style="margin:0 0 6px">${head}</h2>`
    + `<p style="margin:0 0 12px">გაყიდვები დღეს: ${u.paidToday || 0} · ამ თვეში: ${u.paidMonth || 0}</p>`
    + `<table style="border-collapse:collapse;border:1px solid #ddd">${u.rows.map(line).join('')}</table>`
    + (hot.length ? `<p>70% ან მეტი ნიშნავს, რომ უფასო ლიმიტს უახლოვდება. იყიდე 100%-მდე, თორემ ახალი საჩუქრები შეიძლება ვეღარ აიტვირთოს, ვეღარ გაიხსნას ან წერილი ვეღარ გაიგზავნოს.</p>` : '')
    + `<p style="color:#777;font-size:13px">The December Hotel · ყოველდღიური შემოწმება, 09:00 მადრიდის დროით</p></div>`;
  await mail(env, { to: env.ALERT_TO || 'hello@giftspell.shop', subject: (hot.length ? '⚠ ' : '✓ ') + head, html });
}
