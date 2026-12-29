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
const SANTA_PUBLIC = false;                                        // true = Secret Santa is live for everyone
const SANTA_KEY_HASH = '4a9664c2c0dcf7e9513d1959a31dddeb36ff88662d82ece0a89070dfabb4b6bd';
// small videos: answer "Range: bytes=a-b" with 206 Partial Content (static assets alone may not)
async function byteRange(req, env) {
  const r = await env.ASSETS.fetch(new Request(req.url, { method: 'GET' }));
  if (!r.ok) return r;
  const buf = await r.arrayBuffer(), size = buf.byteLength;
  const hd = new Headers({ 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400', 'X-Robots-Tag': 'noindex' });
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('Range') || '');
  if (!m || (m[1] === '' && m[2] === '')) { hd.set('Content-Length', String(size)); return new Response(req.method === 'HEAD' ? null : buf, { status: 200, headers: hd }); }
  let a, b;
  if (m[1] === '') { a = Math.max(0, size - Number(m[2])); b = size - 1; } else { a = Number(m[1]); b = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (a >= size || a > b) { hd.set('Content-Range', `bytes */${size}`); return new Response(null, { status: 416, headers: hd }); }
  hd.set('Content-Range', `bytes ${a}-${b}/${size}`); hd.set('Content-Length', String(b - a + 1));
  return new Response(req.method === 'HEAD' ? null : buf.slice(a, b + 1), { status: 206, headers: hd });
}
async function sha256(t) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
const MEDIA = ['voice', 'voice2', 'voiceDesk', 'video'];          // files beside order.json
// Secret Santa: the message in seven disguised voices, the real voice and a video for the reveal,
// the Santa's day-3 voice answer, and what the recipient sends back
const SANTA_VOICES = ['elf', 'robot', 'opera', 'cave'];
const SANTA_MEDIA = [...SANTA_VOICES.map((v) => 'v_' + v), 'hotline', 'voiceReal', 'video'];
const SANTA_LATER = ['answer3', 'back_voice'];
// Love Post: the call in disguised voices + its real last line, the heartbeat note, the letter read aloud
const LOVE_PUBLIC = false;                                         // true = Love Post is live for everyone
const ACADEMY_DEMO_HASH = '87fadc356ca2999c8264aefad6c1389580fa0547f9e1ebd5fc99c835355271cb';  // sha256 of the shareable academy demo key (opens /academy only)
const ACADEMY_PUBLIC = false;                                      // true = The Forgotten Spell (Moonhollow) is live
const LOVE_MEDIA = [...SANTA_VOICES.map((v) => 'v_' + v), 'callReal', 'heartVoice', 'letterVoice'];
const mediaOf = (o) => (o && o.product === 'santa' ? SANTA_MEDIA : o && o.product === 'love' ? LOVE_MEDIA : MEDIA);
const hidden = (p) => (!SANTA_PUBLIC && (p === '/santa' || p.startsWith('/santa/') || p.startsWith('/s/'))) || (!LOVE_PUBLIC && (p === '/love' || p.startsWith('/love/') || p.startsWith('/l/'))) || (!ACADEMY_PUBLIC && (p === '/academy' || p.startsWith('/academy/')));
const MAX_CARDS = 10;                                             // postcards one guest may email

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    try {
      // Moonhollow demo: the page needs the preview key or the academy-only demo key (?demo=…); its images and videos are open,
      // so the demo works even in in-app browsers that drop cookies
      if (!ACADEMY_PUBLIC && (url.pathname === '/academy' || url.pathname.startsWith('/academy/'))) {
        if (url.pathname === '/academy' || url.pathname === '/academy/' || url.pathname.endsWith('.html')) {
          const cookie = req.headers.get('Cookie') || '';
          const cands = [url.searchParams.get('demo'), url.searchParams.get('pv'), (/(?:^|;\s*)gs_demo=([A-Za-z0-9]+)/.exec(cookie) || [])[1], (/(?:^|;\s*)gs_pv=([A-Za-z0-9]+)/.exec(cookie) || [])[1]];
          let ok = null;
          for (const k of cands) { if (k && /^[A-Za-z0-9]{6,40}$/.test(k)) { const h = await sha256(k); if (h === SANTA_KEY_HASH || h === ACADEMY_DEMO_HASH) { ok = k; break; } } }
          if (!ok) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
          const r = await env.ASSETS.fetch(new Request(new URL('/academy/', url), { method: 'GET' }));
          const hd = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
          if (url.searchParams.get('demo') === ok || url.searchParams.get('pv') === ok) hd.append('Set-Cookie', `gs_demo=${ok}; Path=/academy; Max-Age=2592000; Secure; SameSite=Lax`);
          return new Response(r.body, { status: 200, headers: hd });
        }
        if (url.pathname.endsWith('.mp4')) return await byteRange(req, env);
        return env.ASSETS.fetch(req);
      }
      // Secret Santa stays hidden until launch: only a browser that opened a Santa page once with ?pv=<preview key> gets in
      if (hidden(url.pathname)) {
        const pv = url.searchParams.get('pv');
        if (pv && (await sha256(pv)) === SANTA_KEY_HASH) {
          url.searchParams.delete('pv');
          return new Response(null, { status: 302, headers: { Location: url.pathname + url.search + url.hash, 'Set-Cookie': `gs_pv=${pv}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store' } });
        }
        const ck = /(?:^|;\s*)gs_pv=([A-Za-z0-9]+)/.exec(req.headers.get('Cookie') || '');
        if (!ck || (await sha256(ck[1])) !== SANTA_KEY_HASH) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
        if (/^\/(santa|love)(\/|$)/.test(url.pathname)) { const r = await env.ASSETS.fetch(req); const hd = new Headers(r.headers); hd.set('Cache-Control', 'no-store'); hd.set('X-Robots-Tag', 'noindex'); return new Response(r.body, { status: r.status, headers: hd }); }
      }
      if (url.pathname.startsWith('/s/')) { const r = await env.ASSETS.fetch(new Request(new URL('/santa/guest', url), { headers: req.headers })); return new Response(r.body, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }); }
      if (url.pathname.startsWith('/l/')) { const r = await env.ASSETS.fetch(new Request(new URL('/love/guest', url), { headers: req.headers })); return new Response(r.body, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } }); }
      if (url.pathname.startsWith('/g/')) { const r = await env.ASSETS.fetch(new Request(new URL('/g', url), { headers: req.headers })); return new Response(r.body, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } }); }
      if (url.pathname.endsWith('.mp4')) return await byteRange(req, env);   // iPhones play video only with Range support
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
    ctx.waitUntil(sendDueSantas(env).catch((e) => console.error('santa send', e))); // every hour: Secret Santa links scheduled for later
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
    if ((b.product === 'santa' && !SANTA_PUBLIC) || (b.product === 'love' && !LOVE_PUBLIC)) { const ck = /(?:^|;\s*)gs_pv=([A-Za-z0-9]+)/.exec(req.headers.get('Cookie') || ''); if (!ck || (await sha256(ck[1])) !== SANTA_KEY_HASH) return json({ error: 'not_found' }, 404); }
    if (b.id && b.edit) { const o = await getOrder(env, b.id); if (o && o.edit_token === b.edit && o.status !== 'paid') return json({ id: o.id, edit: o.edit_token }); }
    const edit = token(32);
    const row = { status: 'draft', edit_token: edit }; if (b.product === 'santa' || b.product === 'love') row.product = b.product;
    const rows = await db(env, 'POST', 'orders', [row], 'return=representation');
    return json({ id: rows[0].id, edit });
  },
  // one signed upload address per file of this order
  'POST order/upload-url': async (req, env) => {
    const b = await body(req); const o = await ownOrder(env, b); if (!o) return json({ error: 'order' }, 403);
    if (o.status === 'paid') return json({ error: 'paid' }, 409);
    const name = String(b.name || ''); if (name !== 'order.json' && !mediaOf(o).includes(name)) return json({ error: 'name' }, 400);
    const r = await storage(env, 'POST', `object/upload/sign/${BUCKET}/${o.id}/${name}`, {}, { 'x-upsert': 'true' });
    return json({ url: env.SUPABASE_URL + '/storage/v1' + r.url });
  },
  // everything uploaded: check it, mark pending, hand back the checkout address
  'POST order/submit': async (req, env) => {
    const b = await body(req); const o = await ownOrder(env, b); if (!o) return json({ error: 'order' }, 403);
    const data = await readJson(env, `${o.id}/order.json`); if (!data) return json({ error: 'missing_order' }, 400);
    const santa = o.product === 'santa', M = mediaOf(o);
    const lack = santa ? missingSanta(data) : o.product === 'love' ? missingLove(data) : missing(data); if (lack.length) return json({ error: 'incomplete', lack }, 400);
    for (const k of M) if (data[k] && !(await exists(env, `${o.id}/${k}`))) return json({ error: 'missing_file', file: k }, 400);
    if (o.status !== 'paid') await db(env, 'PATCH', `orders?id=eq.${o.id}`, { status: 'pending', lang: data.lang || 'en', guest_name: data.guest, from_name: data.from, files: M.filter((k) => data[k]) });
    const shop = santa ? env.GUMROAD_SANTA_URL : o.product === 'love' ? env.GUMROAD_LOVE_URL : env.GUMROAD_URL;
    if (!shop) return json({ error: 'no_checkout' }, 503);
    const u = new URL(shop); u.searchParams.set('order_id', o.id); u.searchParams.set('wanted', 'true');
    // a friend's discount link (giftspell.shop/?code=XYZ) reaches Gumroad as /l/<product>/XYZ, which applies the code by itself
    const code = String(b.code || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    if (code) u.pathname = u.pathname.replace(/\/$/, '') + '/' + code;
    return json({ checkout: u.href });
  },
  // has it been paid yet? (the order page asks after the buyer comes back)
  'POST order/status': async (req, env) => {
    const b = await body(req); const o = await ownOrder(env, b); if (!o) return json({ error: 'order' }, 403);
    if (o.product === 'santa' || (o.send && o.send.email)) return json({ status: o.status, sent: sentInfo(o) });
    return json({ status: o.status, guestUrl: o.status === 'paid' && o.guest_token ? guestUrl(env, o.guest_token, o.product) : null });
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
    if (o.product === 'santa') {
      const p = { ...o, status: 'paid', guest_token: g, buyer_email: buyer }, d = await readJson(env, `${o.id}/order.json`) || {};
      const sx = { ...(o.santa || {}), email: cleanEmail(d.guestEmail), sendAt: d.sendAt && Date.parse(d.sendAt) > Date.now() ? new Date(d.sendAt).toISOString() : null };
      await db(env, 'PATCH', `orders?id=eq.${o.id}`, { santa: sx }); p.santa = sx;
      if (!sx.sendAt) await sendToRecipient(env, p).catch((e) => console.error('mail', e));
      if (buyer) await mailSanta(env, buyer, p).catch((e) => console.error('mail', e));
    } else {
      const p = { ...o, status: 'paid', guest_token: g, buyer_email: buyer }, d = await readJson(env, `${o.id}/order.json`) || {}, to = cleanEmail(d.sendTo);
      if (to) {
        // the guest gets the link from us: the buyer's email is never shown, only the name they chose for the gift
        let sx = { email: to, from: String(d.from || '').trim().slice(0, 40), sendAt: d.sendAt && Date.parse(d.sendAt) > Date.now() ? new Date(d.sendAt).toISOString() : null };
        const stored = await db(env, 'PATCH', `orders?id=eq.${o.id}`, { send: sx }).then(() => true, (e) => { console.error('send column', e); return false; });
        if (!stored) sx.sendAt = null; // no place to keep a schedule: send right away
        p.send = sx;
        if (!sx.sendAt) await sendToRecipient(env, p).catch((e) => console.error('mail', e));
        if (buyer) await (o.product === 'love' ? mailLoveBuyer : mailBuyerSent)(env, buyer, p).catch((e) => console.error('mail', e));
      } else if (buyer) await (o.product === 'love' ? mailLoveBuyer : mailBuyer)(env, buyer, p).catch((e) => console.error('mail', e));
    }
    return json({ ok: true });
  },

  /* ---------- Secret Santa: the recipient's one question, their guesses, and the Santa's desk ---------- */
  'POST santa/ask': async (req, env) => {
    const b = await body(req), o = await santaByToken(env, b.t); if (!o) return json({ error: 'not_found' }, 404);
    const day = Math.max(1, Math.min(3, +b.day || 1)), sx = o.santa || {}, qs = sx.qs || {};
    if (qs[day] && qs[day].q) return json({ error: 'asked', santa: santaPublic(o) }, 409);
    const q = String(b.q || '').trim().slice(0, 160); if (!q) return json({ error: 'empty' }, 400);
    qs[day] = { q, at: new Date().toISOString() }; sx.qs = qs; await db(env, 'PATCH', `orders?id=eq.${o.id}`, { santa: sx });
    if (o.buyer_email) await mailSantaQuestion(env, o.buyer_email, o, q, day).catch((e) => console.error('mail', e));
    return json({ ok: true, santa: santaPublic({ ...o, santa: sx }) });
  },
  'POST santa/guess': async (req, env) => {
    const b = await body(req), o = await santaByToken(env, b.t); if (!o) return json({ error: 'not_found' }, 404);
    const sx = o.santa || {}, g = (sx.guesses || []).slice(0, 60), name = String(b.name || '').trim().slice(0, 60);
    if (name) g.push({ n: name, d: Math.max(1, Math.min(3, +b.day || 1)), f: !!b.final, p: Math.max(0, Math.min(100, +b.p || 0)), at: new Date().toISOString() });
    sx.guesses = g; await db(env, 'PATCH', `orders?id=eq.${o.id}`, { santa: sx });
    return json({ ok: true });
  },
  // Message Back: the recipient picks one of the Santa's preset answers
  'POST santa/reply': async (req, env) => {
    const b = await body(req), o = await santaByToken(env, b.t); if (!o) return json({ error: 'not_found' }, 404);
    const sx = o.santa || {}; if (sx.reply) return json({ error: 'sent', santa: santaPublic(o) }, 409);
    sx.reply = { q: String(b.q || '').trim().slice(0, 160), a: String(b.a || '').trim().slice(0, 80), at: new Date().toISOString() };
    if (!sx.reply.a) return json({ error: 'empty' }, 400);
    await db(env, 'PATCH', `orders?id=eq.${o.id}`, { santa: sx });
    return json({ ok: true, santa: santaPublic({ ...o, santa: sx }) });
  },
  // the recipient's surprise for the Santa: a note, a selfie and/or a voice message
  'POST santa/back-url': async (req, env) => {
    const b = await body(req), o = await santaByToken(env, b.t); if (!o) return json({ error: 'not_found' }, 404);
    const r = await storage(env, 'POST', `object/upload/sign/${BUCKET}/${o.id}/back_voice`, {}, { 'x-upsert': 'true' });
    return json({ url: env.SUPABASE_URL + '/storage/v1' + r.url });
  },
  'POST santa/back': async (req, env) => {
    const b = await body(req), o = await santaByToken(env, b.t); if (!o) return json({ error: 'not_found' }, 404);
    const sx = o.santa || {}; if (sx.back) return json({ error: 'sent' }, 409);
    const selfie = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(String(b.selfie || '')) && b.selfie.length < 400000 ? b.selfie : null;
    const voice = !!b.voice && (await exists(env, `${o.id}/back_voice`));
    sx.back = { text: String(b.text || '').trim().slice(0, 600), selfie, voice, at: new Date().toISOString() };
    const files = voice ? [...new Set([...(o.files || []), 'back_voice'])] : o.files;
    await db(env, 'PATCH', `orders?id=eq.${o.id}`, { santa: sx, files });
    if (o.buyer_email) await mailSantaBack(env, o.buyer_email, o).catch((e) => console.error('mail', e));
    return json({ ok: true });
  },
  // the Santa's own page: the recipient's questions, guesses and surprise, and the answers
  'POST santa/desk': async (req, env) => {
    const b = await body(req), o = await ownOrder(env, b); if (!o || o.product !== 'santa') return json({ error: 'order' }, 403);
    const sx = o.santa || {}, sign = (p) => storage(env, 'POST', `object/sign/${BUCKET}/${o.id}/${p}`, { expiresIn: 3600 }).then((r) => env.SUPABASE_URL + '/storage/v1' + r.signedURL);
    const media = {}; for (const k of SANTA_LATER) if ((o.files || []).includes(k)) media[k] = await sign(k);
    const { email, ...pub } = sx; return json({ status: o.status, guest: o.guest_name, lang: o.lang, openedAt: o.opened_at, sent: sentInfo(o), santa: pub, media });
  },
  // send the recipient's link again, or to a corrected address (only before it was opened)
  /* ---------- Love Post: what the recipient does reaches the sender ---------- */
  'POST love/redeem': async (req, env) => {
    const b = await body(req), o = await byToken(env, b.t, 'love'); if (!o) return json({ error: 'not_found' }, 404);
    const ix = o.santa || {}, i = Math.floor(+b.i); if (!(i >= 0 && i < 12)) return json({ error: 'i' }, 400);
    ix.redeemed = ix.redeemed || {}; if (ix.redeemed[i]) return json({ ok: true, love: lovePublic(o) });
    const what = String(b.text || '').trim().slice(0, 80); ix.redeemed[i] = { text: what, at: new Date().toISOString() };
    await db(env, 'PATCH', `orders?id=eq.${o.id}`, { santa: ix });
    if (o.buyer_email) await mailLoveNote(env, o.buyer_email, o, o.lang === 'ka' ? `${o.guest_name ? o.guest_name + (/[აეიოუ]$/.test(o.guest_name) ? 'მ' : 'მა') : 'შენმა ადრესატმა'} კუპონი გამოიყენა 🎫` : `${o.guest_name || 'Your Valentine'} used a coupon 🎫`, `<p style="font-size:20px;color:#fff;margin:0">„${esc(what)}“</p><p>${o.lang === 'ka' ? 'დანაპირები დანაპირებია 💌' : 'A promise is a promise 💌'}</p>`).catch((e) => console.error('mail', e));
    return json({ ok: true, love: lovePublic({ ...o, santa: ix }) });
  },
  'POST love/tickets': async (req, env) => {
    const b = await body(req), o = await byToken(env, b.t, 'love'); if (!o) return json({ error: 'not_found' }, 404);
    const ix = o.santa || {}; if (ix.tickets) return json({ ok: true, love: lovePublic(o) });
    const picks = (Array.isArray(b.picks) ? b.picks : []).map((x) => String(x || '').trim().slice(0, 60)).filter(Boolean).slice(0, 8);
    ix.tickets = { picks, at: new Date().toISOString() }; await db(env, 'PATCH', `orders?id=eq.${o.id}`, { santa: ix });
    if (o.buyer_email) await mailLoveNote(env, o.buyer_email, o, o.lang === 'ka' ? 'თქვენი საერთო მომავალი ✈️' : 'Your future, together ✈️', (o.lang === 'ka' ? `${esc(o.guest_name ? o.guest_name + (/[აეიოუ]$/.test(o.guest_name) ? 'მ' : 'მა') : 'შენმა ადრესატმა')} აირჩია, რაც ერთად უნდა:` : `${esc(o.guest_name || 'Your Valentine')} picked what they want with you:`) + `<ul style="font-size:17px;color:#fff">${picks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).catch((e) => console.error('mail', e));
    return json({ ok: true, love: lovePublic({ ...o, santa: ix }) });
  },
  'POST love/yes': async (req, env) => {
    const b = await body(req), o = await byToken(env, b.t, 'love'); if (!o) return json({ error: 'not_found' }, 404);
    const ix = o.santa || {}; if (ix.yes) return json({ ok: true, love: lovePublic(o) });
    ix.yes = { at: new Date().toISOString(), noTries: Math.max(0, Math.min(99, Math.floor(+b.no || 0))) }; await db(env, 'PATCH', `orders?id=eq.${o.id}`, { santa: ix });
    if (o.buyer_email) await mailLoveNote(env, o.buyer_email, o, o.lang === 'ka' ? `${o.guest_name ? o.guest_name + (/[აეიოუ]$/.test(o.guest_name) ? 'მ' : 'მა') : 'მან'} თქვა კი! 💖` : `${o.guest_name || 'They'} said yes! 💖`, (o.lang === 'ka' ? 'შენს კითხვაზე პასუხი „კი“ იყო.' : 'The answer to your question was “yes”.') + (ix.yes.noTries ? (o.lang === 'ka' ? ` (მანამდე „არა“-ს ${ix.yes.noTries}-ჯერ დაედევნა 😄)` : ` (after chasing the “no” button ${ix.yes.noTries} times 😄)`) : '')).catch((e) => console.error('mail', e));
    return json({ ok: true, love: lovePublic({ ...o, santa: ix }) });
  },
  // "our heart": the recipient adds their fingerprint to the sender's; the finished picture goes to the sender
  'POST love/print': async (req, env) => {
    const b = await body(req), o = await byToken(env, b.t, 'love'); if (!o) return json({ error: 'not_found' }, 404);
    const ix = o.santa || {}; if (ix.print) return json({ ok: true, love: lovePublic(o) });
    ix.print = { at: new Date().toISOString() }; await db(env, 'PATCH', `orders?id=eq.${o.id}`, { santa: ix });
    const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.img || ''));
    if (o.buyer_email) await mail(env, { to: o.buyer_email, subject: o.lang === 'ka' ? `${o.guest_name ? o.guest_name + (/[აეიოუ]$/.test(o.guest_name) ? 'მ' : 'მა') : 'მან'} თავისი ნახევარი დაამატა 💗` : `${o.guest_name || 'They'} added their half 💗`,
      html: loveLetter(o.lang === 'ka' ? 'თქვენი გული მზადაა 💗' : 'Your heart is complete 💗', o.lang === 'ka' ? 'შენს თითის ანაბეჭდს მისიც დაემატა. სურათი წერილს ერთვის.' : 'Their fingerprint has joined yours. The picture is attached.'),
      attachments: m && m[2].length < 900000 ? [{ filename: 'our-heart.' + (m[1] === 'png' ? 'png' : 'jpg'), content: m[2] }] : undefined }).catch((e) => console.error('mail', e));
    return json({ ok: true, love: lovePublic({ ...o, santa: ix }) });
  },
  'POST love/back-url': async (req, env) => {
    const b = await body(req), o = await byToken(env, b.t, 'love'); if (!o) return json({ error: 'not_found' }, 404);
    const r = await storage(env, 'POST', `object/upload/sign/${BUCKET}/${o.id}/back_voice`, {}, { 'x-upsert': 'true' });
    return json({ url: env.SUPABASE_URL + '/storage/v1' + r.url });
  },
  'POST love/back': async (req, env) => {
    const b = await body(req), o = await byToken(env, b.t, 'love'); if (!o) return json({ error: 'not_found' }, 404);
    const ix = o.santa || {}; if (ix.back) return json({ error: 'sent' }, 409);
    const selfie = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(String(b.selfie || '')) && b.selfie.length < 400000 ? b.selfie : null;
    const voice = !!b.voice && (await exists(env, `${o.id}/back_voice`));
    ix.back = { text: String(b.text || '').trim().slice(0, 800), at: new Date().toISOString(), voice, selfie: !!selfie };
    await db(env, 'PATCH', `orders?id=eq.${o.id}`, { santa: ix });
    if (o.buyer_email) {
      const sign = voice ? await storage(env, 'POST', `object/sign/${BUCKET}/${o.id}/back_voice`, { expiresIn: 604800 }).then((r) => env.SUPABASE_URL + '/storage/v1' + r.signedURL).catch(() => null) : null, ka = o.lang === 'ka';
      await mailLoveNote(env, o.buyer_email, o, ka ? `${o.guest_name ? o.guest_name + (/[აეიოუ]$/.test(o.guest_name) ? 'მ' : 'მა') : 'შენმა ვალენტინმა'} გიპასუხა 💌` : `${o.guest_name || 'Your Valentine'} wrote back 💌`,
        (ix.back.text ? `<p style="font-size:17px;color:#fff;white-space:pre-wrap">${esc(ix.back.text)}</p>` : '') + (selfie ? `<p><img src="${selfie}" alt="" style="max-width:100%;border-radius:12px"></p>` : '') + (sign ? `<p><a href="${sign}" style="color:#f3d79a">${ka ? '▶ ხმოვანი შეტყობინების მოსმენა' : '▶ Listen to the voice message'}</a></p>` : '')).catch((e) => console.error('mail', e));
    }
    return json({ ok: true });
  },
  'POST santa/resend': (req, env) => resend(req, env),
  'POST order/resend': (req, env) => resend(req, env),
  'POST santa/answer-url': async (req, env) => {
    const b = await body(req), o = await ownOrder(env, b); if (!o || o.product !== 'santa' || o.status !== 'paid') return json({ error: 'order' }, 403);
    const r = await storage(env, 'POST', `object/upload/sign/${BUCKET}/${o.id}/answer3`, {}, { 'x-upsert': 'true' });
    return json({ url: env.SUPABASE_URL + '/storage/v1' + r.url });
  },
  // day 1: emoji only · day 2: three words at most · day 3: a disguised voice message
  'POST santa/answer': async (req, env) => {
    const b = await body(req), o = await ownOrder(env, b); if (!o || o.product !== 'santa') return json({ error: 'order' }, 403);
    const day = Math.max(1, Math.min(3, +b.day || 1)), sx = o.santa || {}, qs = sx.qs || {};
    if (!qs[day] || !qs[day].q) return json({ error: 'no_question' }, 409);
    const a = String(b.a || '').trim(); let files = o.files;
    if (day === 1) { if (!a || a.replace(/[\p{Extended_Pictographic}\p{Emoji_Component}\u200d\ufe0f\s]/gu, '')) return json({ error: 'emoji_only' }, 400); qs[1].a = a.slice(0, 40); }
    if (day === 2) { const w = a.split(/\s+/).filter(Boolean); if (!w.length || w.length > 3) return json({ error: 'three_words' }, 400); qs[2].a = w.join(' ').slice(0, 60); }
    if (day === 3) { if (!(await exists(env, `${o.id}/answer3`))) return json({ error: 'no_voice' }, 400); qs[3].a = 'voice'; files = [...new Set([...(o.files || []), 'answer3'])]; }
    qs[day].aAt = new Date().toISOString(); sx.qs = qs; await db(env, 'PATCH', `orders?id=eq.${o.id}`, { santa: sx, files });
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
    return json({ order: await sign('order.json'), media, openedAt: opened, tz: o.guest_tz || null, lang: o.lang || 'en', product: o.product || 'hotel', santa: o.product === 'santa' ? santaPublic(o) : undefined, love: o.product === 'love' ? lovePublic(o) : undefined });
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
async function byToken(env, t, product) {
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(String(t || ''))) return null;
  const rows = await db(env, 'GET', `orders?guest_token=eq.${t}&status=eq.paid&select=*`); const o = rows && rows[0];
  return o && o.product === product ? o : null;
}
function lovePublic(o) { const s = o.santa || {}; return { redeemed: Object.keys(s.redeemed || {}).map(Number), tickets: s.tickets ? s.tickets.picks : null, yes: !!s.yes, back: !!s.back, print: !!s.print }; }
function missingLove(d) {
  const m = [], t = (x) => String(x || '').trim();
  if (!t(d.guest)) m.push('guest'); if (!t(d.from)) m.push('from'); if (!t(d.letter)) m.push('letter');
  if (!(d.reasons || []).filter((x) => t(x)).length) m.push('reasons');
  if (d.sendTo != null && d.sendTo !== '' && !cleanEmail(d.sendTo)) m.push('sendTo');
  return m;
}
const loveLetter = (title, text) => letterHtml(title, text).replace('<div style="font:italic 600 26px Georgia,serif;color:#f3d79a">The December Hotel</div>', '<div style="font:italic 600 26px Georgia,serif;color:#f3a6b8">Love Post</div>');
async function mailLoveNote(env, to, o, subject, html) { await mail(env, { to, subject, html: loveLetter(esc(subject), html) }); }
async function mailLoveBuyer(env, to, o) {
  const ka = o.lang === 'ka', g = esc(o.guest_name || ''), sx = o.send || {}, link = guestUrl(env, o.guest_token, 'love');
  const when = sx.sendAt ? new Date(sx.sendAt).toLocaleString(ka ? 'ka-GE' : 'en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Tbilisi' }) : '';
  const body = sx.email
    ? (sx.sendAt ? (ka ? `ბმულს ${g ? g + 'ს' : 'ადრესატს'} (${esc(maskEmail(sx.email))}) ჩვენ გავუგზავნით ${when}-ზე (თბილისის დროით).` : `We will email the link to ${g || 'your Valentine'} (${esc(maskEmail(sx.email))}) on ${when} (Tbilisi time).`)
      : (ka ? `ბმული ${g ? g + 'ს' : 'ადრესატს'} (${esc(maskEmail(sx.email))}) უკვე გავუგზავნეთ.` : `We have emailed the link to ${g || 'your Valentine'} (${esc(maskEmail(sx.email))}).`))
    : (ka ? 'ეს ბმული მისთვისაა. თავად ნუ გახსნი: სამი დღე მისი პირველი გახსნიდან იწყება.' : "This link is for them. Don't open it yourself: the three days start when it is first opened.") + `<p style="margin:22px 0"><a href="${link}" style="display:inline-block;padding:14px 22px;border-radius:12px;background:#f3a6b8;color:#3a0f1c;text-decoration:none;font-weight:600">${link}</a></p>`;
  await mail(env, { to, subject: ka ? 'შენი Love Post მზადაა 💌' : 'Your Love Post is ready 💌', html: loveLetter(ka ? `მადლობა! ${g ? g + (/[აეიოუ]$/.test(g) ? 'ს' : 'ის') : 'შენი'} Love Post მზადაა.` : `Thank you! ${g ? g + "'s" : 'Your'} Love Post is ready.`, body + (ka ? '<p>როცა კუპონს გამოიყენებს, მომავლის ბილეთებს აირჩევს ან „კი“-ს იტყვის, მეილზე მოგწერთ 💖</p>' : '<p>When they use a coupon, pick your future tickets or say “yes”, we will email you 💖</p>')) });
}
async function santaByToken(env, t) {
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(String(t || ''))) return null;
  const rows = await db(env, 'GET', `orders?guest_token=eq.${t}&status=eq.paid&select=*`); const o = rows && rows[0];
  return o && o.product === 'santa' ? o : null;
}
function santaPublic(o) { const s = o.santa || {}, qs = {}; for (const d of [1, 2, 3]) { const x = (s.qs || {})[d]; if (x) qs[d] = { q: x.q, a: x.a || null }; } return { qs, back: !!s.back, reply: s.reply ? s.reply.a : null }; }
function deskUrl(env, o) { return (env.SITE_URL || '').replace(/\/$/, '') + '/santa/desk#' + o.id + '.' + o.edit_token; }
async function mailSantaBack(env, to, o) {
  const ka = o.lang === 'ka', g = esc(o.guest_name || '');
  await mail(env, { to, subject: ka ? `${o.guest_name || 'ადრესატმა'} სიურპრიზი დაგიტოვა` : `${o.guest_name || 'Your recipient'} left you a surprise`,
    html: letterHtml(ka ? 'შენს მაგიდაზე დალუქული კონვერტია' : 'A sealed envelope is on your desk',
      (ka ? `${g || 'ადრესატმა'} გამოძიება დაასრულა და რაღაც დაგიტოვა.` : `${g || 'Your recipient'} closed the case and left you something.`)
      + `<p style="margin:22px 0"><a href="${deskUrl(env, o)}" style="display:inline-block;padding:14px 22px;border-radius:12px;background:#e2c48a;color:#2a1018;text-decoration:none;font-weight:600">${ka ? 'კონვერტის გახსნა' : 'Open the envelope'}</a></p>`).replace('The December Hotel', 'Secret Santa · Giftspell') });
}
async function mailSantaQuestion(env, to, o, q, day) {
  const ka = o.lang === 'ka', g = esc(o.guest_name || '');
  await mail(env, {
    to, subject: ka ? `${o.guest_name || 'შენმა ადრესატმა'} კითხვა გამოგიგზავნა` : `${o.guest_name || 'Your recipient'} sent you a question`,
    html: letterHtml(ka ? 'დეტექტივი გეკითხება:' : 'The detective asks:',
      `<p style="font-size:19px;color:#fff;margin:0 0 18px">„${esc(q)}“</p>`
      + (day === 1 ? (ka ? 'დღეს პასუხი მხოლოდ ემოჯებით შეგიძლია.' : 'Today you may only answer in emoji.') : day === 2 ? (ka ? 'დღეს პასუხი მაქსიმუმ სამი სიტყვით.' : 'Today: three words at most.') : (ka ? 'დღეს პასუხი შეცვლილი ხმით.' : 'Today: answer in a disguised voice.'))
      + `<p style="margin:22px 0"><a href="${deskUrl(env, o)}" style="display:inline-block;padding:14px 22px;border-radius:12px;background:#e2c48a;color:#2a1018;text-decoration:none;font-weight:600">${ka ? 'პასუხის გაცემა' : 'Answer'}</a></p>`).replace('The December Hotel', 'Secret Santa · Giftspell'),
  });
}
// Secret Santa: what a gift needs before it can be paid for
function missingSanta(d) {
  const t = (s) => String(s || '').trim(), m = [];
  if (!t(d.guest)) m.push('guest'); if (!cleanEmail(d.guestEmail)) m.push('guestEmail'); if (!t(d.from)) m.push('from'); if (!SANTA_VOICES.some((v) => d['v_' + v]) && !t(d.note1)) m.push('voice');
  if (!t(d.clue1)) m.push('clue1'); if (!t(d.clue2)) m.push('clue2'); if (!t(d.clue3)) m.push('clue3'); if (!t(d.reveal)) m.push('reveal');
  return m;
}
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
function guestUrl(env, t, product) { return (env.SITE_URL || '').replace(/\/$/, '') + (product === 'santa' ? '/s/' : product === 'love' ? '/l/' : '/g/') + t; }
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
function cleanEmail(e) { e = String(e || '').trim().toLowerCase(); return /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/.test(e) && e.length < 120 ? e : null; }
function maskEmail(e) { if (!e) return ''; const [u, d] = e.split('@'); return u.slice(0, Math.min(2, u.length - 1) || 1) + '•••@' + d; }
function sendKey(o) { return o.product === 'santa' ? 'santa' : 'send'; }
function sentInfo(o) { const s = o[sendKey(o)] || {}; return { to: maskEmail(s.email), sentAt: s.sentAt || null, sendAt: s.sendAt || null, failed: !!s.sendError && !s.sentAt, resends: s.resends || 0 }; }
// the recipient gets their link straight from us: no Santa name, nothing for the buyer to forward
async function resend(req, env) {
  const b = await body(req), o = await ownOrder(env, b); if (!o || o.status !== 'paid') return json({ error: 'order' }, 403);
  const K = sendKey(o), sx = { ...(o[K] || {}) }; if (K === 'send' && !sx.email) return json({ error: 'order' }, 403);
  if ((sx.resends || 0) >= 5) return json({ error: 'limit' }, 429);
  if (sx.sentAt && Date.now() - Date.parse(sx.sentAt) < 5 * 60e3) return json({ error: 'wait' }, 429);
  if (b.email) { const e = cleanEmail(b.email); if (!e) return json({ error: 'email' }, 400); if (o.opened_at && e !== sx.email) return json({ error: 'opened' }, 409); sx.email = e; }
  if (!sx.email) return json({ error: 'email' }, 400);
  sx.resends = (sx.resends || 0) + 1; sx.sendAt = null; await db(env, 'PATCH', `orders?id=eq.${o.id}`, { [K]: sx });
  await sendToRecipient(env, { ...o, [K]: sx });
  const n = await getOrder(env, o.id); return json({ ok: true, sent: sentInfo(n) });
}
async function sendToRecipient(env, o) {
  const K = sendKey(o), sx = { ...(o[K] || {}) }; if (!sx.email || !o.guest_token) return;
  const ka = o.lang === 'ka', g = esc(o.guest_name || ''), btn = (u, t) => `<p style="margin:22px 0"><a href="${u}" style="display:inline-block;padding:14px 22px;border-radius:12px;background:#e2c48a;color:#2a1018;text-decoration:none;font-weight:600">${t}</a></p>`;
  let msg;
  if (K === 'santa') {
    const link = guestUrl(env, o.guest_token, 'santa');
    msg = { subject: ka ? 'შენ საიდუმლო სანტა გყავს' : 'You have a Secret Santa', html: letterHtml(
      ka ? `${g ? g + ', შენ' : 'შენ'} საიდუმლო სანტა გყავს.` : `${g ? g + ', you' : 'You'} have a Secret Santa.`,
      (ka ? 'ვიღაცამ, ვინც კარგად გიცნობს, შენთვის საიდუმლო საქმე მოამზადა. სამი საღამოს განმავლობაში ყოველ დღე ახალი მინიშნება გაიხსნება: ზარი, მტკიცებულებები და სეიფი. მესამე საღამოს გაიგებ, ვინ არის.' : 'Someone who knows you well has prepared a secret case for you. Over three evenings a new clue opens each day: a phone call, the evidence and a safe. On the third evening you find out who it is.')
      + btn(link, ka ? 'საქმის გახსნა' : 'Open the case')
      + (ka ? 'პირველი საღამო იწყება, როცა ბმულს პირველად გახსნი. ბმული მხოლოდ შენთვისაა, ნუ გაუზიარებ.' : 'The first evening starts when you first open the link. The link is just for you, so keep it to yourself.')
      + `<p style="margin:14px 0 0;font-size:13px;color:#bfa9b0;word-break:break-all">${link}</p>`).replace('The December Hotel', 'Secret Santa · Giftspell') };
  } else if (o.product === 'love') {
    const link = guestUrl(env, o.guest_token, 'love'), f = esc(sx.from || '');
    msg = { subject: ka ? `💌 ${sx.from ? sx.from + (/[აეიოუ]$/.test(sx.from) ? 'მ' : 'მა') : 'ვიღაცამ'} Love Post გამოგიგზავნა` : `💌 ${sx.from || 'Someone'} sent you a Love Post`, html: loveLetter(
      ka ? `${g ? g + ', შენთვის' : 'შენთვის'} სიყვარულის ფოსტა მოვიდა.` : `${g ? g + ', you' : 'You'}'ve got love mail.`,
      (ka ? `${f ? f + (/[აეიოუ]$/.test(f) ? 'მ' : 'მა') : 'ვიღაცამ'} შენთვის სამი პატარა დღე მოამზადა: ყოველ დღე ახალი კონვერტი მოვა ჩვენს ოთახში.` : `${f || 'Someone'} has prepared three little days for you: a new envelope arrives in our room every day.`)
      + btn(link, ka ? 'კონვერტის გახსნა 💌' : 'Open the envelope 💌')
      + (ka ? 'პირველი დღე იწყება, როცა ბმულს პირველად გახსნი. ხმა ჩართე 🔊' : 'The first day starts when you first open the link. Turn the sound on 🔊')
      + `<p style="margin:14px 0 0;font-size:13px;color:#bfa9b0;word-break:break-all">${link}</p>`) };
  } else {
    const link = guestUrl(env, o.guest_token), f = esc(sx.from || '');
    msg = { subject: ka ? 'შენთვის საჩუქარი მზადაა: The December Hotel' : 'A gift is waiting for you: The December Hotel', html: letterHtml(
      ka ? `${g ? g + ', შენთვის' : 'შენთვის'} პატარა სასტუმრო მოამზადეს.` : `${g ? g + ', a' : 'A'} little hotel has been prepared for you.`,
      (f ? (ka ? `${f}-მა შენთვის საჩუქარი მოამზადა: ` : `${f} prepared a gift for you: `) : (ka ? 'ვიღაცამ შენთვის საჩუქარი მოამზადა: ' : 'Someone prepared a gift for you: '))
      + (ka ? 'შვიდი საღამო The December Hotel-ში. ყოველ დღე ახალი ოთახი გაიხსნება, პირველ საღამოს კი ტელეფონი დარეკავს.' : 'seven evenings at The December Hotel. A new room opens every day, and on the first evening the phone rings.')
      + btn(link, ka ? 'სასტუმროში შესვლა' : 'Enter the hotel')
      + (ka ? 'პირველი საღამო იწყება, როცა ბმულს პირველად გახსნი. ყურსასმენები გამოგადგება. ბმული მხოლოდ შენთვისაა.' : 'The first evening starts when you first open the link. Headphones help. The link is just for you.')
      + `<p style="margin:14px 0 0;font-size:13px;color:#bfa9b0;word-break:break-all">${link}</p>`) };
  }
  try {
    await mail(env, { to: sx.email, ...msg });
    sx.sentAt = new Date().toISOString(); sx.sendError = null; sx.sendAt = null;
  } catch (e) { sx.sendError = String(e.message || e).slice(0, 200); sx.tries = (sx.tries || 0) + 1; throw e; }
  finally { await db(env, 'PATCH', `orders?id=eq.${o.id}`, { [K]: sx }).catch((e) => console.error('send state', e)); }
}
async function sendDueSantas(env) {
  const a = await db(env, 'GET', 'orders?product=eq.santa&status=eq.paid&select=*&santa->>sentAt=is.null&limit=100').catch(() => []) || [];
  const b = await db(env, 'GET', 'orders?status=eq.paid&send=not.is.null&select=*&send->>sentAt=is.null&limit=100').catch(() => []) || [];
  for (const o of a.concat(b)) {
    const sx = o[sendKey(o)] || {}; if (!sx.email || (sx.tries || 0) >= 4) continue;
    if (sx.sendAt && Date.parse(sx.sendAt) > Date.now()) continue;
    await sendToRecipient(env, o).catch((e) => console.error('recipient send', o.id, e));
  }
}
async function mailBuyerSent(env, to, o) {
  const ka = o.lang === 'ka', sx = o.send || {}, g = esc(o.guest_name || ''), who = esc(maskEmail(sx.email));
  const when = sx.sendAt ? new Date(sx.sendAt).toLocaleString(ka ? 'ka-GE' : 'en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Tbilisi' }) : '';
  await mail(env, {
    to, subject: ka ? 'შენი საჩუქარი მზადაა: The December Hotel' : 'Your gift is ready: The December Hotel',
    html: letterHtml(
      ka ? `მადლობა! ${g ? g + '-ის' : 'სტუმრის'} სასტუმრო მზადაა.` : `Thank you! ${g ? g + "'s" : 'Your guest\'s'} hotel is ready.`,
      (sx.sendAt ? (ka ? `ბმულს ჩვენ თვითონ გავუგზავნით სტუმარს (${who}) ${when}-ზე (თბილისის დროით).` : `We will email the link to your guest (${who}) ourselves on ${when} (Tbilisi time).`)
        : (ka ? `ბმული ჩვენ თვითონ გავუგზავნეთ სტუმარს (${who}). შენი მეილი წერილში არ ჩანს.` : `We have emailed the link to your guest (${who}) ourselves. Your email address is not shown to them.`))
      + (ka ? ' თუ სტუმარმა ვერ იპოვა, Spam-ში ნახოს. ხელახლა გაგზავნა შეგიძლია შეკვეთის გვერდიდან: giftspell.shop/create იმ ტელეფონზე, სადაც შეკვეთა შეავსე.' : ' If your guest can\'t find it, they should check Spam. You can send it again from the order page: giftspell.shop/create on the phone where you filled in the order.')),
  });
}
async function mailSanta(env, to, o) {
  const ka = o.lang === 'ka', sx = o.santa || {}, g = esc(o.guest_name || ''), who = esc(maskEmail(sx.email));
  const when = sx.sendAt ? new Date(sx.sendAt).toLocaleString(ka ? 'ka-GE' : 'en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Tbilisi' }) : '';
  await mail(env, {
    to, subject: ka ? 'შენი საიდუმლო სანტა მზადაა' : 'Your Secret Santa is ready',
    html: letterHtml(
      ka ? `მადლობა! ${g ? g + '-ის' : 'შენი'} საიდუმლო ამანათი მზადაა.` : `Thank you! ${g ? g + "'s" : 'Your'} secret parcel is ready.`,
      (sx.sendAt ? (ka ? `ბმულს ჩვენ თვითონ გავუგზავნით ადრესატს (${who}) ${when}-ზე (თბილისის დროით), შენი სახელის გარეშე.` : `We will email the link to your recipient (${who}) ourselves on ${when} (Tbilisi time), without your name.`)
        : (ka ? `ბმული ჩვენ თვითონ გავუგზავნეთ ადრესატს (${who}), შენი სახელის გარეშე. შენ არაფრის გადაგზავნა არ გჭირდება.` : `We have emailed the link to your recipient (${who}) ourselves, without your name. You don't need to forward anything.`))
      + (ka ? ' თუ ადრესატმა ვერ იპოვა, სთხოვე Spam-ში ნახოს, ან შენი მაგიდიდან ხელახლა გაუგზავნე.' : ' If they can\'t find it, ask them to check Spam, or send it again from your desk.')
      + `<p style="margin:22px 0"><a href="${deskUrl(env, o)}" style="display:inline-block;padding:14px 22px;border-radius:12px;background:#e2c48a;color:#2a1018;text-decoration:none;font-weight:600">${ka ? 'სანტას მაგიდა' : 'Your Santa desk'}</a></p>`
      + (ka ? 'მაგიდაზე ნახავ, ვის ეჭვობს ადრესატი, და უპასუხებ მის კითხვებს. საჩუქრის სანახავად გამოიყენე „ადრესატის თვალით ნახვა“ შეკვეთის გვერდზე.' : 'On your desk you see who your recipient suspects and answer their questions. To look at the gift, use "See it as your recipient" on the order page.')).replace('The December Hotel', 'Secret Santa · Giftspell'),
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
    const paths = [...new Set(['order.json', ...MEDIA, ...SANTA_MEDIA, ...SANTA_LATER, ...LOVE_MEDIA])].map((k) => `${o.id}/${k}`);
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
