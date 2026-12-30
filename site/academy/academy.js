/* The Forgotten Spell · Moonhollow — Night 1 (demo). Vanilla JS, no build step. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var stage = $('#stage'), say = $('#say'), acts = $('#acts'), panel = $('#panel'), toastEl = $('#toast'), modal = $('#modal'), sheet = $('#sheet');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- state (this tab only: sessionStorage, else memory) ----------
  var KEY = 'mh_demo_v1', mem = null;
  function fresh() { return { step: 'R00', qi: 0, ans: {}, changed: false, house: null, items: [], sound: true }; }
  function load() { try { var j = sessionStorage.getItem(KEY); return j ? JSON.parse(j) : null; } catch (e) { return mem; } }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { mem = JSON.parse(JSON.stringify(S)); } }
  if (/[?&]reset=1/.test(location.search)) { try { sessionStorage.removeItem(KEY); } catch (e) {} }
  var S = load() || fresh();

  // ---------- language: Georgian or English (the giver picks it; in the demo, the EN/ქა button) ----------
  var LANG = (function () { var m = /[?&]l=(ka|en)\b/.exec(location.search); if (m) { S.lang = m[1]; save(); } return S.lang === 'en' ? 'en' : 'ka'; })();
  function L(ka, en) { return LANG === 'en' ? en : ka; }
  // Georgian name endings: genitive (გოგის, დავითის) and ergative (გოგიმ, დავითმა)
  function kaGen(n) { return /[აეიოუ]$/.test(n) ? n + 'ს' : n + 'ის'; }
  function kaWith(n) { return /[აეიოუ]$/.test(n) ? n + 'სთან' : n + 'თან'; }
  function kaErg(n) { return /[აეიოუ]$/.test(n) ? n + 'მ' : n + 'მა'; }
  document.documentElement.lang = LANG;
  var C = (function (base, en) {
    if (LANG !== 'en' || !en) return base;
    var c = JSON.parse(JSON.stringify(base));
    for (var h in en.houses) for (var k in en.houses[h]) c.houses[h][k] = en.houses[h][k];
    c.scale = en.scale; c.skipLabel = en.skipLabel;
    c.questions.forEach(function (q) { if (en.questions[q.id]) q.text = en.questions[q.id]; });
    for (var d in en.demo) c.demo[d] = en.demo[d];
    return c;
  })(window.MH, window.MH_EN);
  var H = C.houses, D = C.demo, P = C.params, ORDER = C.order;

  // ---------- layout: the 540×960 stage, fitted to the screen ----------
  function fit() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var s = Math.min(vh / 960, vw / 432); SCALE = s;
    document.documentElement.style.setProperty('--s', s.toFixed(3));
    stage.style.transform = 'translate(' + ((vw - 540 * s) / 2) + 'px,' + ((vh - 960 * s) / 2) + 'px) scale(' + s + ')';
  }
  var SCALE = 1;
  window.addEventListener('resize', fit); fit();
  Array.prototype.forEach.call(document.images, function (i) { i.draggable = false; });
  stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  function toStage(e) { var r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / SCALE, (e.clientY - r.top) / SCALE]; }

  // ---------- helpers ----------
  function el(tag, cls, parent, css) { var e = document.createElement(tag); if (cls) e.className = cls; if (css) for (var k in css) e.style[k] = css[k]; if (parent) parent.appendChild(e); return e; }
  function px(e, x, y, w) { e.style.left = x + 'px'; e.style.top = y + 'px'; if (w != null) e.style.width = w + 'px'; return e; }
  function later(fn, ms) { var t = setTimeout(fn, reduce ? Math.min(ms, 300) : ms); timers.push(t); return t; }
  var timers = [];
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function talk(html, buttons) {
    say.innerHTML = html || '';
    acts.innerHTML = '';
    (buttons || []).forEach(function (b) {
      var x = el('button', 'btn' + (b.ghost ? ' ghost' : '') + (b.small ? ' small' : ''), acts);
      x.type = 'button'; x.textContent = b.t; x.onclick = function () { ac(); b.fn(); };
    });
    panel.classList.toggle('empty', !html && !(buttons || []).length);
  }
  function toast(html, btn) {
    toastEl.innerHTML = html;
    if (btn) { var b = el('button', 'btn small', toastEl); b.textContent = btn.t; b.onclick = function () { hideToast(); btn.fn(); }; }
    toastEl.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(hideToast, btn ? 9000 : 4200);
  }
  function hideToast() { toastEl.classList.remove('on'); }
  function tapOn(e, fn) { e.classList.add('tap'); e.onclick = function (ev) { ev.stopPropagation(); ac(); fn(ev); }; }
  function tapOff(e) { e.classList.remove('tap', 'glowpulse'); e.onclick = null; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- sound (made in the browser, starts only after a tap) ----------
  var A = { ctx: null, rain: null };
  function ac() {
    if (!A.ctx) { try { A.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (A.ctx.state === 'suspended') A.ctx.resume();
    return A.ctx;
  }
  function out(vol) { var c = A.ctx, g = c.createGain(); g.gain.value = vol; g.connect(c.destination); return g; }
  function noise(c, sec) { var b = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function snd(fn) { if (!S.sound || !A.ctx) return; try { fn(A.ctx, A.ctx.currentTime); } catch (e) {} }
  function tone(f, at, dur, vol, type) {
    snd(function (c, t) { t += at || 0; var o = c.createOscillator(), g = out(0); o.type = type || 'sine'; o.frequency.value = f; o.connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.start(t); o.stop(t + dur + 0.05); });
  }
  function chime(f) { tone(f || 880, 0, 2.2, 0.12); tone((f || 880) * 2.01, 0, 1.4, 0.04); }
  function knock() {
    snd(function (c, t) {
      for (var i = 0; i < 3; i++) {
        var at = t + i * 0.42, o = c.createOscillator(), g = out(0); o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(55, at + 0.12);
        o.connect(g); g.gain.setValueAtTime(0.6, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18); o.start(at); o.stop(at + 0.2);
        var n = c.createBufferSource(), f = c.createBiquadFilter(), g2 = out(0); n.buffer = noise(c, 0.08); f.type = 'lowpass'; f.frequency.value = 700; n.connect(f); f.connect(g2);
        g2.gain.setValueAtTime(0.5, at); g2.gain.exponentialRampToValueAtTime(0.0001, at + 0.07); n.start(at);
      }
    });
  }
  function crack() { snd(function (c, t) { var n = c.createBufferSource(), f = c.createBiquadFilter(), g = out(0); n.buffer = noise(c, 0.25); f.type = 'highpass'; f.frequency.value = 1400; n.connect(f); f.connect(g); g.gain.setValueAtTime(0.45, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); n.start(t); }); }
  function whoosh(dur) { snd(function (c, t) { var n = c.createBufferSource(), f = c.createBiquadFilter(), g = out(0); n.buffer = noise(c, dur || 1); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1800, t + (dur || 1)); n.connect(f); f.connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 1)); n.start(t); }); }
  function sparkle() { [1318, 1760, 2093].forEach(function (f, i) { tone(f, i * 0.07, 0.6, 0.05); }); }
  function rainSound(on) {
    if (!A.ctx) return;
    if (on && S.sound && !A.rain) {
      var c = A.ctx, n = c.createBufferSource(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), g = out(0);
      n.buffer = noise(c, 3); n.loop = true; hp.type = 'highpass'; hp.frequency.value = 800; lp.type = 'lowpass'; lp.frequency.value = 5200;
      n.connect(hp); hp.connect(lp); lp.connect(g); g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.035, c.currentTime + 1.5); n.start();
      A.rain = { n: n, g: g };
    } else if (!on && A.rain) {
      var r = A.rain; A.rain = null; try { r.g.gain.exponentialRampToValueAtTime(0.0001, A.ctx.currentTime + 1.2); r.n.stop(A.ctx.currentTime + 1.3); } catch (e) {}
    }
  }
  var sndBtn = $('#snd');
  function paintSnd() { sndBtn.classList.toggle('off', !S.sound); sndBtn.setAttribute('aria-label', S.sound ? L('ხმის გამორთვა', 'Sound off') : L('ხმის ჩართვა', 'Sound on')); }
  sndBtn.onclick = function () { S.sound = !S.sound; save(); paintSnd(); ac(); rainSound(S.sound && cur === 'window'); };
  paintSnd();
  var langBtn = $('#lang');
  langBtn.textContent = LANG === 'en' ? 'ქა' : 'EN';
  langBtn.setAttribute('aria-label', LANG === 'en' ? 'ქართულად' : 'In English');
  $('#help').setAttribute('aria-label', L('დახმარება', 'Help')); $('#bag').setAttribute('aria-label', L('ჩანთა', 'Satchel'));
  langBtn.onclick = function () { S.lang = LANG === 'en' ? 'ka' : 'en'; save(); location.replace(location.pathname); };

  // ---------- scenes ----------
  var cur = null, scenes = { window: $('#sc-window'), mirror: $('#sc-mirror'), hall: $('#sc-hall'), bridge: $('#sc-bridge'), door: $('#sc-door'), lab: $('#sc-lab') };
  var bgs = { window: 'window-bg', mirror: 'mirror-bg', hall: 'hall-bg', bridge: 'bridge-bg', door: 'door-bg', lab: 'lab-bg' };
  function scene(name) {
    if (cur === name) return;
    cur = name;
    for (var k in scenes) scenes[k].classList.toggle('on', k === name);
    $('#backdrop').style.backgroundImage = 'url(/academy/img/' + bgs[name] + '.webp)';
    rainSound(name === 'window');
    if (name !== 'window') vStop();
    fxStart();
  }

  // ---------- the window: owl videos (made in Higgsfield), two <video> layers for seamless cuts ----------
  var VP = { els: [$('#vA'), $('#vB')], front: -1, cur: null, ok: true };
  var poster = $('#winPoster'), vids = $('#vids');
  function vSrc(n) { return '/academy/video/' + n + '.mp4'; }
  function vPrep(n) {
    var v = VP.els[VP.front === 0 ? 1 : 0];
    if (v.dataset.n !== n) { v.dataset.n = n; v.src = vSrc(n); try { v.load(); } catch (e) {} }
    return v;
  }
  // play clip n; when its first frame is on screen, it covers the other layer; onEnd fires at its end (not for loops)
  function vPlay(n, loop, onEnd, onShow) {
    if (reduce || !VP.ok) { if (onShow) onShow(); if (onEnd) later(onEnd, 400); return; }
    var i = VP.front === 0 ? 1 : 0, v = VP.els[i], o = VP.els[1 - i], shown = false, guard;
    vPrep(n); v.loop = !!loop; v.onended = null;
    try { v.currentTime = 0; } catch (e) {}
    function show() {
      if (shown) return; shown = true; clearTimeout(guard);
      v.classList.add('on'); o.classList.remove('on');
      setTimeout(function () { if (!o.classList.contains('on')) try { o.pause(); } catch (e) {} }, 120);
      if (onShow) onShow();
    }
    v.onplaying = function () { if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(show); else setTimeout(show, 40); };
    v.onended = onEnd ? function () { v.onended = null; onEnd(); } : null;
    v.onerror = function () { VP.ok = false; show(); if (onEnd) onEnd(); };
    guard = setTimeout(function () { if (!shown) { VP.ok = false; show(); if (onEnd) onEnd(); } }, 6000);
    var pr = v.play(); if (pr && pr.catch) pr.catch(function () { VP.ok = false; show(); if (onEnd) onEnd(); });
    VP.front = i; VP.cur = n;
  }
  function vStop() { VP.els.forEach(function (v) { try { v.pause(); } catch (e) {} v.onended = v.onplaying = null; }); }
  function vFront() { return VP.els[VP.front] || null; }
  function vHideAll() { vStop(); VP.els.forEach(function (v) { v.classList.remove('on'); }); VP.cur = null; }
  function shake(cls) { vids.classList.remove('thud', 'tick'); void vids.offsetWidth; vids.classList.add(cls); }

  // ---------- small ambient effects, drawn only for the scene on screen ----------
  var FX = { on: false, t0: performance.now() }, fxScenes = {};
  function fxStart() { if (FX.on || reduce) return; FX.on = true; requestAnimationFrame(fxLoop); }
  function fxLoop(now) {
    if (document.hidden || !fxScenes[cur]) { FX.on = false; return; }
    fxScenes[cur]((now - FX.t0) / 1000);
    requestAnimationFrame(fxLoop);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) fxStart(); });
  function fxCanvas(id, w, h) {
    var c = $('#' + id), r = Math.min(2, (window.devicePixelRatio || 1) * Math.max(1, SCALE));
    c.width = Math.round(w * r * 0.75); c.height = Math.round(h * r * 0.75);
    var x = c.getContext('2d'); x.setTransform(c.width / w, 0, 0, c.height / h, 0, 0); return x;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // mirror hall: floating candles + flicker
  (function () {
    var F = $('#floaters');
    [[150, 26, 1], [205, 54, .8], [298, 34, 1], [352, 60, .85], [410, 30, .95], [98, 66, .9], [446, 78, .8], [40, 140, .75], [497, 150, .8], [28, 270, .9], [507, 236, .7], [56, 392, .8], [484, 380, .9], [250, 96, .6], [328, 112, .55]].forEach(function (c, i) {
      var d = el('div', 'fc', F); px(d, c[0], c[1], 15 * c[2]);
      d.style.setProperty('--d', rnd(4.5, 7.5).toFixed(2) + 's'); d.style.setProperty('--dl', (-rnd(0, 7)).toFixed(2) + 's'); d.style.opacity = (0.55 + c[2] * 0.45).toFixed(2);
      var g = el('i', '', d); g.style.setProperty('--f', rnd(0.9, 1.7).toFixed(2) + 's'); g.style.setProperty('--dl', (-rnd(0, 2)).toFixed(2) + 's');
      var im = el('img', '', d); im.src = '/academy/img/candle-float.webp'; im.alt = '';
    });
    var G = el('div', 'glows', $('#sc-mirror')); $('#sc-mirror').insertBefore(G, F);
    [[273, 85], [135, 109], [90, 136], [50, 173], [55, 240], [497, 252], [480, 313], [67, 296], [29, 354]].forEach(function (p) { glowAt(G, p[0], p[1], 46); });
    var H2 = $('#hallGlows');
    [[265, 69], [440, 86], [210, 130], [316, 133], [418, 136], [108, 154], [59, 162], [470, 168], [399, 176]].forEach(function (p) { glowAt(H2, p[0], p[1], 70); });
    var floor = el('i', '', H2); px(floor, 20, 640, 500); floor.style.height = '300px'; floor.style.opacity = .5; floor.style.setProperty('--f', '2.4s');
    floor.style.background = 'radial-gradient(ellipse at 50% 30%,rgba(255,170,80,.22),transparent 70%)';
  })();
  function glowAt(box, x, y, r) { var g = el('i', '', box); px(g, x - r / 2, y - r / 2, r); g.style.height = r + 'px'; g.style.setProperty('--f', rnd(0.8, 1.6).toFixed(2) + 's'); g.style.setProperty('--dl', (-rnd(0, 2)).toFixed(2) + 's'); }

  // the mirror's glass: slow mist; GLOW (0..1) grows while the finger is held
  var GLOW = { v: 0, touch: null, burst: 0 }, mistX = null, motes = [], blobs = [];
  for (var bi = 0; bi < 7; bi++) blobs.push({ a: rnd(0, 6.28), r: rnd(40, 120), s: rnd(0.05, 0.14) * (bi % 2 ? 1 : -1), sz: rnd(70, 140), y: rnd(-0.3, 0.3) });
  function mistDraw(t) {
    if (!mistX) mistX = fxCanvas('mist', 274, 406);
    var x = mistX, g = GLOW.v, awake = M.glass.classList.contains('awake');
    x.clearRect(0, 0, 274, 406);
    x.globalCompositeOperation = 'lighter';
    blobs.forEach(function (b) {
      var a = b.a + t * b.s, cx = 137 + Math.cos(a) * b.r * 0.7, cy = 203 + Math.sin(a) * b.r + b.y * 140;
      var gr = x.createRadialGradient(cx, cy, 0, cx, cy, b.sz), al = 0.05 + g * 0.07 + (awake ? 0.03 : 0);
      gr.addColorStop(0, 'rgba(160,220,225,' + al.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(160,220,225,0)');
      x.fillStyle = gr; x.fillRect(cx - b.sz, cy - b.sz, b.sz * 2, b.sz * 2);
    });
    if (GLOW.decay) GLOW.v = Math.max(0, GLOW.v - 0.02);
    var tp = GLOW.touch || [137, 203];
    if (g > 0.01 || GLOW.burst > 0) {
      var R = 40 + g * 170, gr2 = x.createRadialGradient(tp[0], tp[1], 0, tp[0], tp[1], R);
      gr2.addColorStop(0, 'rgba(255,226,160,' + (0.15 + g * 0.45).toFixed(3) + ')'); gr2.addColorStop(1, 'rgba(255,200,120,0)');
      x.fillStyle = gr2; x.fillRect(0, 0, 274, 406);
      if (Math.random() < g * 0.9) { var an = rnd(0, 6.28), d = rnd(90, 190); motes.push({ x: tp[0] + Math.cos(an) * d, y: tp[1] + Math.sin(an) * d * 1.3, life: 1, an: an }); }
    }
    if (awake && Math.random() < 0.12) motes.push({ x: rnd(30, 244), y: rnd(60, 360), life: 1, an: null });
    for (var i = motes.length - 1; i >= 0; i--) {
      var m = motes[i];
      if (m.an != null) { m.x += (tp[0] - m.x) * 0.05; m.y += (tp[1] - m.y) * 0.05; m.x += Math.cos(m.an + 1.6) * 1.2; m.y += Math.sin(m.an + 1.6) * 1.2; m.life -= 0.022; }
      else { m.y -= 0.35; m.life -= 0.008; }
      if (m.life <= 0) { motes.splice(i, 1); continue; }
      x.fillStyle = 'rgba(255,225,160,' + (m.life * 0.85).toFixed(2) + ')'; x.beginPath(); x.arc(m.x, m.y, 1.2 + m.life * 1.3, 0, 6.283); x.fill();
    }
    if (GLOW.burst > 0) { var bb = GLOW.burst; x.fillStyle = 'rgba(255,240,205,' + (bb * 0.6).toFixed(3) + ')'; x.fillRect(0, 0, 274, 406); GLOW.burst = Math.max(0, bb - 0.025); }
    x.globalCompositeOperation = 'source-over';
  }
  fxScenes.mirror = mistDraw;

  // common room: dust in the lamplight
  var hallX = null, dust = [];
  fxScenes.hall = function (t) {
    if (!hallX) { hallX = fxCanvas('fxHall', 540, 960); for (var i = 0; i < 55; i++) dust.push({ x: rnd(40, 500), y: rnd(80, 760), v: rnd(0.05, 0.25), p: rnd(0, 6.28), s: rnd(0.6, 1.8) }); }
    var x = hallX; x.clearRect(0, 0, 540, 960);
    dust.forEach(function (d) {
      d.y -= d.v; d.x += Math.sin(t * 0.4 + d.p) * 0.15; if (d.y < 60) { d.y = 780; d.x = rnd(40, 500); }
      x.fillStyle = 'rgba(255,220,160,' + (0.25 + 0.25 * Math.sin(t * 1.3 + d.p)).toFixed(2) + ')'; x.beginPath(); x.arc(d.x, d.y, d.s, 0, 6.283); x.fill();
    });
  };

  // bridge: twinkling stars, drifting mist, fireflies, a shimmering waterfall
  var brX = null, stars = [], flies = [], fall = [];
  fxScenes.bridge = function (t) {
    if (!brX) {
      brX = fxCanvas('fxBridge', 540, 960);
      for (var i = 0; i < 45; i++) stars.push({ x: rnd(0, 540), y: rnd(0, 230), p: rnd(0, 6.28), s: rnd(0.5, 1.4), f: rnd(0.8, 2.2) });
      for (var j = 0; j < 22; j++) flies.push({ x: rnd(90, 450), y: rnd(560, 920), a: rnd(0, 6.28), v: rnd(0.15, 0.4), p: rnd(0, 6.28) });
      for (var k = 0; k < 26; k++) fall.push({ x: rnd(-6, 6), y: rnd(0, 150), v: rnd(1.2, 2.4) });
    }
    var x = brX; x.clearRect(0, 0, 540, 960);
    stars.forEach(function (s) { var a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.f + s.p)); x.fillStyle = 'rgba(235,240,255,' + a.toFixed(2) + ')'; x.beginPath(); x.arc(s.x, s.y, s.s, 0, 6.283); x.fill(); });
    [[0.012, 360, 120, 0.10], [-0.009, 470, 150, 0.08], [0.007, 560, 110, 0.07]].forEach(function (m, i) {
      var off = ((t * m[0] * 540) % 760 + 760) % 760 - 380;
      for (var r = -1; r <= 1; r++) {
        var cx = 270 + off + r * 760, gr = x.createRadialGradient(cx, m[1], 0, cx, m[1], 380);
        gr.addColorStop(0, 'rgba(190,210,230,' + m[3] + ')'); gr.addColorStop(1, 'rgba(190,210,230,0)');
        x.save(); x.translate(cx, m[1]); x.scale(1, m[2] / 380); x.translate(-cx, -m[1]); x.fillStyle = gr; x.fillRect(cx - 380, m[1] - 380, 760, 760); x.restore();
      }
    });
    x.strokeStyle = 'rgba(220,240,255,.22)'; x.lineWidth = 1.1;
    fall.forEach(function (f) { f.y += f.v; if (f.y > 160) { f.y = 0; f.x = rnd(-6, 6); } x.beginPath(); x.moveTo(333 + f.x, 630 + f.y); x.lineTo(333 + f.x, 642 + f.y); x.stroke(); });
    flies.forEach(function (f) {
      f.a += rnd(-0.08, 0.08); f.x += Math.cos(f.a) * f.v; f.y += Math.sin(f.a) * f.v * 0.6;
      if (f.x < 80 || f.x > 460) f.a = Math.PI - f.a; if (f.y < 540 || f.y > 930) f.a = -f.a;
      var a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.7 + f.p)), gr = x.createRadialGradient(f.x, f.y, 0, f.x, f.y, 7);
      gr.addColorStop(0, 'rgba(180,255,220,' + a.toFixed(2) + ')'); gr.addColorStop(1, 'rgba(120,230,190,0)');
      x.fillStyle = gr; x.fillRect(f.x - 7, f.y - 7, 14, 14);
    });
  };

  // window scene states
  var W = { flame: $('#flame'), warm: $('#warm'), sealed: $('#envSealed'), open: $('#envOpen'), wax: $('#wax'), waxL: $('#waxL'), waxR: $('#waxR'), dark: $('#dark'), ember: $('#ember'), smoke: $('#smoke'), hit: $('#winHit') };
  function windowState(st) {
    var order = ['closed', 'open', 'sealed', 'opened', 'dark'], n = order.indexOf(st);
    poster.src = '/academy/img/' + (n >= 1 ? 'window-sill' : 'window-bg') + '.webp';
    if (n >= 1) { if (VP.cur !== 'sill-loop') vPlay('sill-loop', true); } else vHideAll();
    tapOff(W.hit);
    W.sealed.classList.toggle('in', n === 2); W.wax.classList.toggle('in', n === 2);
    W.open.style.opacity = n >= 3 ? 1 : 0;
    W.waxL.classList.remove('fly', 'vis'); W.waxR.classList.remove('fly', 'vis');
    W.flame.classList.toggle('out', n >= 4); W.warm.style.opacity = n >= 4 ? 0 : 1;
    W.dark.style.opacity = n >= 4 ? 0.82 : 0; W.ember.style.opacity = n >= 4 ? 1 : 0;
  }

  // mirror pieces
  var M = { glass: $('#glass'), gold: $('#gold'), q: $('#qtext'), crests: $('#crests'), hand: $('#hand') };
  (function buildGold() {
    var cx = 150, cy = 252, html = '';
    for (var i = 0; i < 12; i++) {
      var a = i / 12 * Math.PI * 2 + 0.26, b = a + (i % 2 ? 0.35 : -0.35);
      var ex = cx + Math.cos(a) * 160 * 0.62, ey = cy + Math.sin(a) * 160 * 1.05, qx = cx + Math.cos(b) * 80 * 0.62, qy = cy + Math.sin(b) * 80;
      html += '<path d="M' + (cx + Math.cos(a) * 46).toFixed(1) + ' ' + (cy + Math.sin(a) * 60).toFixed(1) + ' Q' + qx.toFixed(1) + ' ' + qy.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1) + '"/>';
    }
    html += '<path d="M150 6 A143 230 0 1 1 149.9 6"/>';
    M.gold.innerHTML = html;
    Array.prototype.forEach.call(M.gold.querySelectorAll('path'), function (p) { var L = p.getTotalLength ? p.getTotalLength() : 600; p.style.strokeDasharray = L; p.style.strokeDashoffset = L; p.dataset.l = L; });
  })();
  function goldTo(p) { Array.prototype.forEach.call(M.gold.querySelectorAll('path'), function (e) { e.style.strokeDashoffset = (+e.dataset.l * (1 - p)).toFixed(1); }); }

  // ---------- satchel & album ----------
  var bag = $('#bag');
  function paintBag(pop) { bag.classList.toggle('on', S.items.length > 0); $('#bagN').textContent = S.items.length; if (pop) { bag.classList.remove('pop'); void bag.offsetWidth; bag.classList.add('pop'); } }
  function addItem(id) { if (S.items.indexOf(id) < 0) { S.items.push(id); save(); paintBag(true); sparkle(); } }
  bag.onclick = function () {
    var h = L('<div class="card"><h3>ჩანთა</h3>', '<div class="card"><h3>Satchel</h3>');
    if (S.items.indexOf('frag1') >= 0) h += L('<div class="item"><img src="/academy/img/paper.webp" alt=""><div><b>პირველი ფრაგმენტი</b><p>„', '<div class="item"><img src="/academy/img/paper.webp" alt=""><div><b>The first fragment</b><p>“') + esc(D.part1) + L('“', '”') + '</p></div></div>';
    if (S.items.indexOf('crest') >= 0 && S.house) h += '<div class="item"><img src="/academy/img/crest-' + S.house + '.webp" alt=""><div><b>' + H[S.house].name + '</b><p>' + esc(H[S.house].strength) + ' · ' + esc(H[S.house].magic) + '</p></div></div>';
    if (S.items.indexOf('key') >= 0) h += '<div class="item"><span style="width:46px;height:70px;display:block;flex:none">' + keySvg(true) + L('</span><div><b>ძველი გასაღები</b><p>ზედ ამოტვიფრულია ', '</span><div><b>An old key</b><p>Engraved with ') + esc(D.guestInitial) + L(' და ', ' and ') + esc(D.giverInitial) + L('. მეორე ღამის კარს გააღებს.</p></div></div>', '. It will open the door of night two.</p></div></div>');
    if (S.stars) h += '<div class="item">' + starSvg(S.stars, 46) + '<div><b>' + L('დაკარგული ვარსკვლავი', 'The lost star') + '</b><p>' + L('ნაპოვნია ' + S.stars + ' ნაწილი რვიდან.', S.stars + ' of 8 pieces found.') + '</p></div></div>';
    if (S.items.indexOf('pet') >= 0 && S.pet) h += '<div class="item"><img src="/academy/img/' + PETS[S.pet].img + '.webp" alt=""><div><b>' + esc(petName()) + '</b><p>' + esc(PETS[S.pet].name) + '. ' + esc(PETS[S.pet].fact) + '</p></div></div>';
    if (S.items.indexOf('flask') >= 0) h += '<div class="item"><img src="/academy/img/flask.webp" alt=""><div><b>' + L('ოქროსფერი ფლაკონი', 'The golden flask') + '</b><p>' + L('„', '“') + esc(D.part2) + L('“', '”') + '</p></div></div>';
    if (S.items.indexOf('map') >= 0) h += '<div class="item"><img src="/academy/img/map-left.webp" alt=""><div><b>' + L('რუკის ნახევარი', 'Half of a map') + '</b><p>' + L('მეორე ნახევარი ' + esc(kaWith(D.giver)) + 'აა.', 'The other half is with ' + esc(D.giver) + '.') + '</p></div></div>';
    h += '<div class="sheetActs"><button class="btn small" type="button" data-x>' + L('დახურვა', 'Close') + '</button></div></div>';
    openSheet(h);
  };
  function openSheet(html) { sheet.innerHTML = html; modal.hidden = false; var x = sheet.querySelector('[data-x]'); if (x) x.onclick = closeSheet; var f = sheet.querySelector('button'); if (f) f.focus(); }
  function closeSheet() { modal.hidden = true; sheet.innerHTML = ''; sheet.classList.remove('wide'); delete modal.dataset.lock; document.onkeydown = null; }
  modal.addEventListener('click', function (e) { if (e.target === modal && !modal.dataset.lock) closeSheet(); });

  // ---------- help ----------
  var hint = { text: '', assist: null, shown: 0 };
  function setHint(text, assist) { hint = { text: text, assist: assist || null, shown: 0 }; }
  $('#help').onclick = function () {
    ac();
    if (!hint.text) { toast(L('აქ ყველაფერი შენს ტემპზეა. ქვემოთ წერია, რა გააკეთო.', 'Everything here goes at your pace. The text below says what to do.')); return; }
    hint.shown++;
    toast(esc(hint.text), hint.assist && hint.shown >= 1 ? { t: L('დამეხმარე', 'Help me'), fn: hint.assist } : null);
  };

  // ---------- the steps ----------
  var STEPS = {};
  function go(id) { clearTimers(); hideToast(); S.step = id; save(); STEPS[id](); }

  STEPS.R00 = function () {
    scene('window'); windowState('closed'); setHint(L('დააჭირე „ვნახოთ“.', 'Tap “Let’s see”.'));
    talk('<span class="brand">Moonhollow</span>' + esc(D.guest) + L(', გამარჯობა! შენთვის წერილი მოფრინავს.', ', hello! A letter is flying your way.'), [{ t: L('ვნახოთ', 'Let’s see'), fn: function () { ac(); rainSound(true); go('R01'); } }]);
  };

  function thud() { tone(70, 0, 0.35, 0.5); tone(140, 0, 0.2, 0.2, 'triangle'); tone(1450, 0.02, 0.25, 0.05); }
  function feathers(cx, cy, n) {
    var box = $('#feathers');
    for (var i = 0; i < (n || 6); i++) {
      var f = el('div', 'feather', box); px(f, cx - 62 - 30 + Math.random() * 60, cy - 88 - 20 + Math.random() * 40);
      if (f.animate) f.animate([{ transform: 'rotate(' + rnd(-45, 45) + 'deg)', opacity: 0.95 }, { transform: 'translate(' + rnd(-25, 25) + 'px,90px) rotate(' + rnd(-120, 120) + 'deg)', opacity: 0.9, offset: 0.55 }, { transform: 'translate(' + rnd(-45, 45) + 'px,' + rnd(170, 230) + 'px) rotate(' + rnd(-200, 200) + 'deg)', opacity: 0 }], { duration: rnd(2200, 3200), easing: 'ease-in', fill: 'forwards' });
      setTimeout(function (n) { n.remove(); }.bind(null, f), 3400);
    }
  }

  STEPS.R01 = function () {
    scene('window'); windowState('closed'); talk('');
    later(function () { whoosh(2.6); }, 1500);
    // 1) the owl flies in from the castle
    vPlay('c1-intro', false, atGlass, function () { vPrep('c1-loop'); });
    // 2) it reaches the glass: bump, feathers, then the hover loop while it knocks
    function atGlass() {
      vPlay('c1-loop', true, null, function () { vPrep('c1-enter'); });
      thud(); shake('thud'); feathers(290, 400, 7);
      talk(L('უი! ბუ პირდაპირ ფანჯარას შეასკდა…', 'Oops! The owl flew straight into the window…'));
      later(knocks, 1300);
    }
    var asked = false;
    function knocks() {
      knock(); [0, 420, 840].forEach(function (d) { later(function () { shake('tick'); }, d); });
      if (!asked) {
        asked = true;
        later(function () {
          talk(L('ცოტა თავბრუ ეხვევა, მაგრამ ფანჯარაზე მაინც აკაკუნებს. <em>შეეხე ფანჯარას და შემოუშვი.</em>', 'It’s a little dizzy, but it’s still knocking on the glass. <em>Tap the window to let it in.</em>'));
          setHint(L('შეეხე ფანჯარას, რომ ბუ შემოუშვა.', 'Tap the window to let the owl in.'), openWin);
          tapOn(W.hit, openWin);
        }, 1300);
      }
      later(knocks, 6500);
    }
    // 3) on tap: let the current loop finish, then the window opens and the owl lands on the sill
    function openWin() {
      tapOff(W.hit); clearTimers(); talk(''); setHint('');
      var v = vFront();
      if (v && VP.cur === 'c1-loop' && VP.ok && !reduce) { v.loop = false; v.onended = function () { v.onended = null; enter(); }; if (v.ended || v.paused) enter(); }
      else enter();
    }
    function enter() {
      later(function () { whoosh(1.4); }, 400);
      vPlay('c1-enter', false, landed, function () { vPrep('sill-loop'); });
    }
    // 4) on the sill: it drops the letter onto the desk
    function landed() {
      vPlay('sill-loop', true); poster.src = '/academy/img/window-sill.webp';
      later(function () { W.sealed.classList.add('in'); whoosh(0.5); }, 500);
      later(function () { W.wax.classList.add('in'); tone(180, 0, 0.25, 0.2); }, 1300);
      later(function () { go('R02'); }, 1900);
    }
  };

  STEPS.R02 = function () {
    scene('window'); windowState('sealed');
    talk(L('ბუ ცოტა დაიბნა: გზა აერია და წერილმა რამდენიმე წლით დაიგვიანა. <em>გატეხე ბეჭედი</em> და ნახე, რა მოგიტანა.', 'The owl got a bit lost: it took a wrong turn and the letter is a few years late. <em>Break the seal</em> and see what it brought you.'));
    setHint(L('შეეხე წითელ ბეჭედს კონვერტზე.', 'Tap the red seal on the envelope.'), breakSeal);
    tapOn(W.wax, breakSeal); W.wax.classList.add('glowpulse');
    function breakSeal() {
      tapOff(W.wax); crack();
      W.wax.classList.remove('in'); W.waxL.classList.add('vis'); W.waxR.classList.add('vis');
      void W.waxL.offsetWidth; W.waxL.classList.replace('vis', 'fly'); W.waxR.classList.replace('vis', 'fly');
      later(function () { W.sealed.classList.remove('in'); W.open.style.opacity = 1; tone(520, 0, 0.4, 0.05, 'triangle'); }, 500);
      later(function () {
        talk(L('შიგნით წერილია. ამოიღე და წაიკითხე.', 'There’s a letter inside. Take it out and read it.'), [{ t: L('წავიკითხო', 'Read it'), fn: function () { go('R03'); } }]);
      }, 1300);
    }
  };

  STEPS.R03 = function () {
    scene('window'); windowState('opened'); talk('');
    setHint(L('თითი გადაუსვი მტვერს. ან დააჭირე „გამოაჩინე“.', 'Rub the dust away with your finger. Or tap “Reveal”.'), reveal);
    modal.dataset.lock = '1';
    openSheet('<div class="paper"><img class="crest" src="/academy/img/star.webp" alt=""><h3>Moonhollow</h3>' +
      '<p>' + esc(D.guest) + L(', გამარჯობა!</p><p>ეს წერილი დიდი ხნის წინ უნდა მოგსვლოდა, მაგრამ ჩვენმა ბუმ გზა აერია. ბოდიში!</p>', ', hello!</p><p>This letter should have reached you long ago, but our owl lost its way. Sorry!</p>') +
      L('<p>ჩვენს აკადემიაში ვინახავთ პატარა წამებს, როცა ვიღაცამ სხვის ცხოვრებაში რაღაც კარგი შეცვალა და თვითონ ვერც შეამჩნია. ერთი ასეთი წამი შენია. მტვერი გადაწმინდე და ნახე:</p>', '<p>At our academy we keep the small moments when someone changed something good in another person’s life without even noticing. One of those moments is yours. Wipe away the dust and see:</p>') +
      '<div class="frag" id="frag">' + L('„', '“') + esc(D.part1) + L('“', '”') + '<canvas id="dust"></canvas></div>' +
      L('<div class="sig">ვინ დაწერა? ჯერ საიდუმლოა.</div></div>', '<div class="sig">Who wrote it? That’s still a secret.</div></div>') +
      L('<div class="sheetActs" id="paperActs"><button class="btn small ghost" type="button" id="revealBtn">გამოაჩინე</button></div>', '<div class="sheetActs" id="paperActs"><button class="btn small ghost" type="button" id="revealBtn">Reveal</button></div>'));
    say.innerHTML = L('თითი გადაუსვი მტვერს.', 'Rub the dust away with your finger.');
    var cv = $('#dust'), frag = $('#frag'), done = false;
    requestAnimationFrame(function () {
      var r = frag.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.max(10, r.width * dpr); cv.height = Math.max(10, r.height * dpr);
      var x = cv.getContext('2d'); x.fillStyle = '#c9ad7f'; x.fillRect(0, 0, cv.width, cv.height);
      for (var i = 0; i < cv.width * cv.height / 60; i++) { x.fillStyle = 'rgba(' + (90 + Math.random() * 80 | 0) + ',' + (70 + Math.random() * 60 | 0) + ',40,' + (Math.random() * 0.35).toFixed(2) + ')'; x.fillRect(Math.random() * cv.width, Math.random() * cv.height, 2 * dpr, 2 * dpr); }
      x.globalCompositeOperation = 'destination-out';
      var moves = 0, down = false, last = null;
      function rub(e) {
        if (done) return; var b = cv.getBoundingClientRect();
        var px2 = (e.clientX - b.left) * dpr, py2 = (e.clientY - b.top) * dpr;
        x.lineWidth = 44 * dpr; x.lineCap = 'round'; x.beginPath(); x.moveTo(last ? last[0] : px2, last ? last[1] : py2); x.lineTo(px2 + 0.1, py2); x.stroke(); last = [px2, py2];
        if (++moves % 6 === 0) { var d = x.getImageData(0, 0, cv.width, cv.height).data, clear = 0, tot = 0; for (var i = 3; i < d.length; i += 64) { tot++; if (d[i] < 40) clear++; } if (clear / tot >= P.dustDone) reveal(); }
        if (moves % 9 === 0) tone(300 + Math.random() * 200, 0, 0.05, 0.015, 'triangle');
      }
      cv.addEventListener('pointerdown', function (e) { down = true; last = null; ac(); cv.setPointerCapture && cv.setPointerCapture(e.pointerId); rub(e); });
      cv.addEventListener('pointermove', function (e) { if (down) rub(e); });
      cv.addEventListener('pointerup', function () { down = false; last = null; });
      cv.addEventListener('pointercancel', function () { down = false; });
    });
    $('#revealBtn').onclick = reveal;
    function reveal() {
      if (done) return; done = true;
      cv.style.transition = 'opacity 1s'; cv.style.opacity = 0; chime(784);
      addItem('frag1');
      $('#paperActs').innerHTML = L('<button class="btn" type="button" id="goOn">გაგრძელება</button>', '<button class="btn" type="button" id="goOn">Continue</button>');
      say.innerHTML = L('ეს ამბავი ჩანთაში შევინახე. ზედა კუთხეში იპოვი.', 'I’ve put this story in your satchel. You’ll find it in the top corner.');
      $('#goOn').onclick = function () { delete modal.dataset.lock; closeSheet(); go('R04'); };
      $('#goOn').focus();
    }
  };

  STEPS.R04 = function () {
    scene('window'); windowState('opened');
    talk(L('ახლა ერთი უცნაური თხოვნა: <em>ჩააქრე სანთელი.</em> ზოგი რამ მხოლოდ სიბნელეში ჩანს.', 'Now a strange request: <em>blow out the candle.</em> Some things can only be seen in the dark.'));
    setHint(L('შეეხე სანთლის ალს.', 'Tap the candle flame.'), blowOut);
    tapOn(W.flame, blowOut);
    function blowOut() {
      tapOff(W.flame); W.flame.classList.add('out'); W.warm.style.opacity = 0; whoosh(0.5);
      for (var i = 0; i < 9; i++) { var sm = el('span', '', W.smoke); sm.style.animationDelay = (i * 0.22) + 's'; sm.style.setProperty('--dx', rnd(-18, 30).toFixed(0) + 'px'); }
      W.dark.style.opacity = 0.82; W.ember.style.opacity = 1; talk('');
      later(function () { W.smoke.innerHTML = ''; go('R05'); }, 2400);
    }
  };

  STEPS.R05 = function () {
    scene('mirror'); M.glass.className = ''; M.q.className = ''; M.crests.innerHTML = ''; M.hand.classList.remove('hide', 'faint'); M.hand.classList.add('pulse'); goldTo(0);
    talk(L('სიბნელეში სარკე გამოჩნდა. მინაზე ვიღაცის ოქროსფერი თითის ანაბეჭდია. <em>დაადე შენი თითი</em> და ცოტა ხანს გააჩერე.', 'In the dark, a mirror appears. On the glass is someone’s golden fingerprint. <em>Place your finger on it</em> and hold it there for a moment.'), [{ t: L('გააღვიძე სარკე', 'Wake the mirror'), ghost: true, small: true, fn: wake }]);
    setHint(L('დაადე თითი სარკეს და გააჩერე, სანამ ოქროს ხაზები არ აივსება.', 'Hold your finger on the mirror until the golden lines fill up.'), wake);
    var hit = $('#handHit'), glow = $('#touchGlow') || el('div', '', $('#sc-mirror')); glow.id = 'touchGlow';
    var t0 = 0, raf = 0, p = 0, holding = false, done = false;
    hit.classList.add('on');
    GLOW.v = 0; GLOW.decay = false; GLOW.touch = null;
    function place(e) { var u = toStage(e); glow.style.left = u[0] + 'px'; glow.style.top = u[1] + 'px'; GLOW.touch = [u[0] - 129, u[1] - 243]; }
    hit.onpointerdown = function (e) { e.preventDefault(); ac(); try { hit.setPointerCapture(e.pointerId); } catch (x) {} holding = true; t0 = performance.now() - p * P.holdMs; place(e); glow.style.opacity = 1; tone(220, 0, P.holdMs / 1000, 0.05, 'triangle'); loop(); };
    hit.onpointermove = function (e) { if (holding) place(e); };
    hit.onpointerup = hit.onpointercancel = function () { holding = false; glow.style.opacity = 0; };
    function loop() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function step() {
        if (done) return;
        if (holding) p = Math.min(1, (performance.now() - t0) / P.holdMs); else p = Math.max(0, p - 0.03);
        goldTo(p); GLOW.v = p; if (navigator.vibrate && holding && Math.random() < 0.05) navigator.vibrate(8);
        if (p >= 1) { wake(); return; }
        if (holding || p > 0) raf = requestAnimationFrame(step);
      });
    }
    function wake() {
      if (done) return; done = true; cancelAnimationFrame(raf); goldTo(1); glow.style.opacity = 0;
      hit.classList.remove('on'); hit.onpointerdown = hit.onpointermove = hit.onpointerup = hit.onpointercancel = null;
      M.hand.classList.remove('pulse'); M.hand.classList.add('faint');
      M.glass.classList.add('awake', 'ripple'); GLOW.burst = 1; GLOW.decay = true; chime(660); later(function () { chime(990); }, 250);
      talk('');
      later(function () { go('R06'); }, 1400);
    }
  };

  STEPS.R06 = function () {
    scene('mirror'); M.glass.className = 'awake'; M.hand.classList.add('faint'); M.crests.innerHTML = ''; goldTo(1);
    M.q.innerHTML = L('გამარჯობა, ', 'Hello, ') + esc(D.guest) + L('. მე ცოცხალი სარკე ვარ. მოდი, ცოტა გავიცნოთ ერთმანეთი.', '. I am the living mirror. Let’s get to know each other a little.'); M.q.className = 'on';
    setHint(L('სარკე 10 მოკლე სიტუაციას გაჩვენებს. ყველაზე სწორი პასუხი გულწრფელია.', 'The mirror will show you 10 short situations. The best answer is the honest one.'));
    talk(L('10 პატარა სიტუაციას გაჩვენებ. გაიხსენე ბოლო ერთი თვე და მითხარი, <em>რამდენად ხშირად მოქცეულხარ ასე</em>. სწორი და არასწორი პასუხი არ არსებობს.<br><small style="margin-top:8px;letter-spacing:0">პასუხებს მხოლოდ შენ ხედავ. არავის ვუგზავნი და ფანჯრის დახურვისას ვივიწყებ.</small>', 'I’ll show you 10 small situations. Think back over the last month and tell me <em>how often you acted like this</em>. There are no right or wrong answers.<br><small style="margin-top:8px;letter-spacing:0">Only you see your answers. I don’t send them to anyone, and I forget them when you close the window.</small>'),
      [{ t: L('დავიწყოთ', 'Let’s begin'), fn: function () { S.qi = 0; go('R07'); } }, { t: L('სახლს თვითონ ავირჩევ', 'I’ll choose my house myself'), ghost: true, fn: function () { S.direct = true; go('R08'); } }]);
  };

  STEPS.R07 = function () {
    scene('mirror'); M.hand.classList.add('faint'); M.crests.innerHTML = ''; goldTo(1);
    S.direct = false;
    ask();
  };
  function ask() {
    var i = S.qi, q = C.questions[i], n = C.questions.length;
    M.glass.className = 'awake' + (i >= 5 ? ' deep' : '');
    M.q.className = ''; later(function () { M.q.innerHTML = esc(q.text); M.q.className = 'on'; }, 180);
    setHint(L('აირჩიე, რამდენად ხშირად მოიქეცი ასე. თუ ასეთი შემთხვევა არ გქონია, დააჭირე „', 'Choose how often you acted like this. If it never came up, tap “') + C.skipLabel + '“.');
    say.innerHTML = '<small>' + (i + 1) + ' / ' + n + '</small>';
    acts.innerHTML = '';
    var row = el('div', 'orbs', acts);
    C.scale.forEach(function (sc) {
      var b = el('button', 'orb' + (S.ans[i] === sc.value ? ' sel' : ''), row); b.type = 'button';
      b.style.setProperty('--a', (0.12 + sc.value * 0.22).toFixed(2));
      b.innerHTML = '<i></i>' + esc(sc.label);
      b.onclick = function () { ac(); answer(sc.value); };
    });
    var r2 = el('div', 'row2', acts);
    if (i > 0) { var bk = el('button', 'btn small ghost', r2); bk.type = 'button'; bk.textContent = L('← უკან', '← Back'); bk.onclick = function () { S.qi--; save(); ask(); }; }
    var sk = el('button', 'btn small ghost', r2); sk.type = 'button'; sk.textContent = C.skipLabel; sk.onclick = function () { answer(null); };
    panel.classList.remove('empty');
  }
  function answer(v) {
    var i = S.qi;
    if (i in S.ans && S.ans[i] !== v) S.changed = true;
    S.ans[i] = v; S.qi++; save();
    M.glass.classList.remove('ripple'); void M.glass.offsetWidth; M.glass.classList.add('ripple');
    tone(440 + (v == null ? 0 : v * 110), 0, 0.9, 0.07);
    if (S.qi === 5) { chime(523); toast(L('ნახევარი გავიარეთ! სარკე უფრო ღრმად იხედება.', 'Halfway there! The mirror is looking deeper.')); }
    if (S.qi >= C.questions.length) { M.q.className = ''; later(function () { go('R08'); }, 600); }
    else ask();
  }

  // the mirror's arithmetic (see spec §08)
  function score(ans) {
    var mean = {}, vals = [];
    ORDER.forEach(function (h) {
      var v = [];
      C.questions.forEach(function (q, i) { if (q.house === h && typeof ans[i] === 'number') v.push(ans[i]); });
      mean[h] = v.length >= P.minAnswersPerHouse ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null;
      if (mean[h] != null) vals.push(mean[h]);
    });
    var max = vals.length ? Math.max.apply(null, vals) : 0;
    var free = vals.length < ORDER.length || max < P.minMean;
    var cand = free ? ORDER.slice() : ORDER.filter(function (h) { return max - mean[h] <= P.tieMargin + 1e-9; });
    return { mean: mean, candidates: cand, mode: free ? 'free' : cand.length === 1 ? 'single' : 'choose' };
  }
  window.__mhScore = score;
  function quoteFor(h) {
    var best = null;
    C.questions.forEach(function (q, i) { if (q.house === h && typeof S.ans[i] === 'number' && S.ans[i] >= 2 && (!best || S.ans[i] > best.v)) best = { v: S.ans[i], t: q.text }; });
    return best ? best.t : null;
  }

  STEPS.R08 = function () {
    scene('mirror'); M.glass.className = 'awake deep'; M.q.className = ''; M.hand.classList.add('hide'); goldTo(1);
    var r = S.direct ? { mode: 'direct', candidates: ORDER.slice(), mean: {} } : score(S.ans);
    S.suggested = r.mode === 'single' || r.mode === 'choose' ? r.candidates : []; save();
    var showAll = r.mode === 'free' || r.mode === 'direct', picked = null;
    function draw() {
      M.crests.innerHTML = ''; M.crests.classList.toggle('big', !showAll && r.candidates.length <= 2);
      (showAll ? ORDER : r.candidates).forEach(function (h, k) {
        var b = el('button', '', M.crests); b.type = 'button';
        b.innerHTML = '<img src="/academy/img/crest-' + h + '.webp" alt="">' + H[h].name;
        if (picked && picked !== h) b.classList.add('dim'); if (picked === h) b.classList.add('sel');
        b.onclick = function (e) { e.stopPropagation(); ac(); pick(h); };
        later(function () { b.classList.add('on'); }, 120 + k * 160);
      });
    }
    function intro() {
      var html;
      if (r.mode === 'direct') html = L('აირჩიე, რომელ კარს გააღებ. ყველა გზა კარგია.', 'Choose which door to open. Every path is a good one.');
      else if (r.mode === 'free') html = L('შენს პასუხებში ყველა გზა თითქმის თანაბრად ჩანს. ამიტომ დღეს შენ აირჩიე, რომელ მაგიას მოსინჯავ.', 'In your answers every path shows almost equally. So today you choose which magic to try.');
      else html = L('აი, რა დავინახე შენს პასუხებში. ', 'Here’s what I saw in your answers. ') + (r.candidates.length > 1 ? L('რამდენიმე კარი განათდა.', 'Several doors lit up.') : L('ერთი კარი განათდა.', 'One door lit up.')) + L(' <em>შეეხე გერბს</em> და გაიგე მეტი.', ' <em>Tap a crest</em> to learn more.');
      if (S.changed && r.mode !== 'direct') html += L('<br><small style="margin-top:6px;letter-spacing:0">ერთ კითხვას დაუბრუნდი და პასუხი შეცვალე. ესეც შევამჩნიე.</small>', '<br><small style="margin-top:6px;letter-spacing:0">You went back to a question and changed your answer. I noticed that too.</small>');
      var b = [];
      if (!showAll) b.push({ t: L('სხვა კარიც მაჩვენე', 'Show me another door'), ghost: true, small: true, fn: function () { showAll = true; draw(); } });
      if (r.mode !== 'direct') b.push({ t: L('ჩემი პასუხები', 'My answers'), ghost: true, small: true, fn: means });
      talk(html, b);
    }
    function means() {
      var t = L('<b>შენი საშუალოები (0–4)</b><br>', '<b>Your averages (0–4)</b><br>') + ORDER.map(function (h) { return H[h].name + ': ' + (r.mean[h] == null ? L('არასაკმარისი პასუხი', 'not enough answers') : r.mean[h].toFixed(2)); }).join('<br>') + L('<br><small>ეს ციფრები მხოლოდ შენ ჩანს.</small>', '<br><small>Only you can see these numbers.</small>');
      toast(t);
    }
    function pick(h) {
      picked = h; draw(); chime(700);
      var x = H[h], q = quoteFor(h), html = '<small>' + x.name + '</small><b>' + esc(x.strength) + '</b>: ' + esc(x.behavior) + '.';
      if (q && S.suggested.indexOf(h) >= 0) html += L('<br>ეს შენ თვითონ მითხარი: „', '<br>You told me this yourself: “') + esc(q) + '“';
      else if (S.suggested.length && S.suggested.indexOf(h) < 0) html += L('<br>შენ აირჩიე ', '<br>You chose ') + x.name + '.';
      talk(html, [{ t: L('ეს ჩემი კარია', 'This is my door'), fn: function () { S.house = h; save(); go('R09'); } }, { t: L('უკან', 'Back'), ghost: true, small: true, fn: function () { picked = null; draw(); intro(); } }]);
    }
    setHint(L('შეეხე გერბს, წაიკითხე და აირჩიე შენი კარი. ნებისმიერი სახლის არჩევა შეგიძლია.', 'Tap a crest, read it, and choose your door. You may choose any house.'));
    draw(); intro();
  };

  var RUNES = {
    ignivar: '<path d="M50 92V34M50 34L30 12M50 34L70 12M34 66L50 52L66 66"/>',
    caeloris: '<circle cx="50" cy="50" r="26"/><path d="M50 8V92M38 30L62 70"/>',
    verdantis: '<path d="M50 92V14M50 44L28 26M50 44L72 26M50 72L30 90M50 72L70 90"/>',
    nocteris: '<path d="M66 16A36 36 0 1 0 66 84A27 27 0 1 1 66 16Z"/><circle cx="60" cy="50" r="4"/>',
    aurelia: '<path d="M50 50a6 6 0 1 1 6 6a14 14 0 1 1-14-14a23 23 0 1 1 23 23a32 32 0 1 1-32-32"/>'
  };
  function houseVars() { document.documentElement.style.setProperty('--house', H[S.house].color); }

  // the common room: a ceiling full of floating candles that light up one by one
  var HC = [];
  (function () {
    var box = $('#hallCandles'), seed = 7;
    function r() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var tries = 0;
    while (HC.length < 34 && tries++ < 2000) {
      var x = 28 + r() * 484, y = 28 + r() * 400, far = r();
      if (y > 215 && x > 140 && x < 400) continue;          // keep the banner clear
      if (y > 260 && x > 120 && x < 420) continue;
      if (HC.some(function (c) { return Math.abs(c.x - x) < 34 && Math.abs(c.y - y) < 46; })) continue;
      var w = far < 0.45 ? 7 + r() * 3 : 11 + r() * 6, d = el('div', 'hc', box);
      px(d, x, y); d.style.setProperty('--w', w.toFixed(1) + 'px'); d.style.setProperty('--d', (4.5 + r() * 3.5).toFixed(2) + 's'); d.style.setProperty('--dl', (-r() * 7).toFixed(2) + 's'); d.style.setProperty('--f', (0.8 + r() * 0.8).toFixed(2) + 's');
      d.style.opacity = (0.6 + w / 45).toFixed(2); d.style.zIndex = Math.round(w);
      el('span', 'hal', d); var f = el('span', 'fl', d); el('i', '', f); el('b', '', d);
      HC.push({ x: x, y: y, el: d });
    }
  })();
  function hallLight(done) {
    var ban = $('#banner'), warm = $('#hallWarm');
    HC.forEach(function (c) { c.el.classList.remove('lit'); }); warm.classList.remove('on');
    ban.classList.remove('unfurl'); ban.classList.add('furled');
    var order = HC.slice().sort(function (a, b) { return Math.hypot(a.x - 270, a.y - 90) - Math.hypot(b.x - 270, b.y - 90); });
    later(function () { warm.classList.add('on'); }, 300);
    order.forEach(function (c, i) {
      later(function () { c.el.classList.add('lit'); if (i % 4 === 0) tone(1180 + (i % 8) * 90, 0, 0.5, 0.025); }, 400 + i * 65);
    });
    var t = 400 + order.length * 65;
    later(function () { ban.classList.remove('furled'); ban.classList.add('unfurl'); whoosh(1.4); }, t + 100);
    later(function () { chime(523); later(function () { chime(784); }, 200); sparkle(); if (done) done(); }, t + 1500);
  }

  STEPS.R09 = function () {
    var h = S.house, x = H[h]; houseVars();
    var go9 = function () {
      scene('hall'); $('#banner').src = '/academy/img/banner-' + h + '.webp';
      var rune = $('#rune'); rune.innerHTML = '<svg viewBox="0 0 100 100">' + RUNES[h] + '</svg>'; rune.className = '';
      talk('');
      hallLight(function () {
        rune.className = 'on glowpulse';
        talk('<small>' + x.name + L('</small>ესაა შენი სახლი! აქ შენი მაგია ცხოვრობს: <em>', '</small>This is your house! Your magic lives here: <em>') + esc(x.magic) + L('</em>. შეეხე რუნას, რომ გაიღვიძოს.', '</em>. Tap the rune to wake it.'));
        setHint(L('შეეხე მანათობელ ნიშანს იატაკზე.', 'Tap the glowing sign on the floor.'), fire);
        tapOn(rune, fire);
      });
      function fire() { tapOff(rune); rune.className = 'on lit'; chime(523); later(function () { chime(784); }, 180); sparkle(); later(function () { go('R10'); }, 1500); talk('<em>' + x.spell + '</em>'); }
    };
    if (cur === 'mirror') { M.glass.classList.add('melt'); $('#water').classList.add('on'); whoosh(1.4); later(function () { go9(); later(function () { $('#water').classList.remove('on'); }, 200); }, 1300); }
    else go9();
  };

  // ---------- R10: the broken bridge, five ways across ----------
  var mech = $('#mech'), bwhole = $('#bwhole'), roots = $('#roots'), keyEl = $('#key');
  STEPS.R10 = function () {
    houseVars(); scene('bridge'); mech.innerHTML = ''; bwhole.className = 'obj'; roots.className = 'obj'; keyEl.className = '';
    var h = S.house, x = H[h], fails = 0, finished = false, api = MECH[h]();
    talk(esc(x.bridge));
    setHint(api.hint, function () { api.assist(); });
    api.fail = function (msg) {
      fails++; tone(160, 0, 0.3, 0.08, 'triangle');
      talk(esc(msg));
      if (fails >= 2 && api.highlight) api.highlight();
    };
    api.win = function (helped) {
      if (finished) return; finished = true;
      chime(523); later(function () { chime(659); }, 160); later(function () { chime(784); }, 320); sparkle();
      talk('<em>' + esc(x.done) + '</em>' + (helped ? L('<br><small style="margin-top:6px;letter-spacing:0">დახმარებითაც ითვლება. ეს შენი გზაა.</small>', '<br><small style="margin-top:6px;letter-spacing:0">It counts with help too. This is your way.</small>') : ''));
      later(function () { addItem('crest'); toast('<img src="/academy/img/crest-' + h + L('.webp" alt="" style="width:34px;vertical-align:middle"> გერბი ჩანთაშია.', '.webp" alt="" style="width:34px;vertical-align:middle"> The crest is in your satchel.')); }, 1200);
      later(function () { go('R11'); }, 3600);
    };
  };

  function spark(x, y) { var s = el('div', '', mech, { position: 'absolute', left: (x - 30) + 'px', top: (y - 30) + 'px', width: '60px', height: '60px', borderRadius: '50%', background: 'radial-gradient(circle,rgba(255,235,180,.95),rgba(255,180,80,0) 65%)', transition: 'opacity .9s, transform .9s', pointerEvents: 'none' }); requestAnimationFrame(function () { s.style.transform = 'scale(2.2)'; s.style.opacity = 0; }); setTimeout(function () { s.remove(); }, 1000); }
  function gapCatcher(fn) { var g = el('div', 'hit', null, { left: '110px', top: '455px', width: '320px', height: '110px', borderRadius: '20px' }); mech.insertBefore(g, mech.firstChild); g.onclick = function () { ac(); fn(); }; return g; }

  var MECH = {
    ignivar: function () {
      var pos = [[120, 440], [222, 432], [324, 440]], k = 0, api = {};
      gapCatcher(function () { api.fail(L('ჯერ უახლოესი ფილა. ყოველი ნაბიჯი შემდეგს გამოაჩენს.', 'The nearest tile first. Each step reveals the next.')); });
      var tiles = pos.map(function (p, i) {
        var t = el('img', 'tile', mech); t.src = '/academy/img/tile-dark.webp'; t.alt = ''; px(t, p[0], p[1]);
        if (i > 0) t.style.opacity = 0;
        t.onclick = function (e) { e.stopPropagation(); ac(); if (i === k) light(i); };
        t.style.cursor = 'pointer';
        return t;
      });
      tiles[0].classList.add('glowpulse');
      function light(i) {
        var t = tiles[i]; t.classList.remove('glowpulse'); t.src = '/academy/img/tile-lit.webp'; t.style.filter = 'drop-shadow(0 0 12px rgba(255,200,110,.9))';
        spark(pos[i][0] + 48, pos[i][1] + 30); tone(392 + i * 130, 0, 0.8, 0.1); k++;
        if (k < tiles.length) { tiles[k].style.opacity = 1; talk(L('ფილა აინთო. ახლა შემდეგი გამოჩნდა.', 'The tile is lit. Now the next one has appeared.')); }
        else { later(function () { bwhole.classList.add('in'); tiles.forEach(function (t) { t.style.opacity = 0; }); }, 500); api.win(api.helped); }
      }
      api.hint = L('შეეხე ყველაზე ახლო, ვარსკვლავიან ფილას. მერე შემდეგს.', 'Tap the nearest tile, the one with the star. Then the next.');
      api.highlight = function () { if (tiles[k]) tiles[k].classList.add('glowpulse'); };
      api.assist = function () { api.helped = true; light(k); };
      return api;
    },

    caeloris: function () {
      var api = {}, NS = 'http://www.w3.org/2000/svg';
      var map = el('img', 'obj', mech); map.src = '/academy/img/moon-map.webp'; map.alt = ''; px(map, 62, 130, 150); map.style.filter = 'drop-shadow(0 6px 12px rgba(0,0,0,.6))';
      var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 540 960'); mech.appendChild(svg);
      var C1 = 'M6 -24A25 25 0 1 0 6 24A19 19 0 1 1 6 -24Z';
      var R = [{ ok: true, y: 610, ph: 0, sp: 0.9 }, { ok: false, y: 668, ph: 2.1, sp: 1.25 }];
      R.forEach(function (r) {
        var g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'refl'); svg.appendChild(g);
        var hit = document.createElementNS(NS, 'circle'); hit.setAttribute('r', 34); hit.setAttribute('fill', 'rgba(0,0,0,0)'); g.appendChild(hit);
        var p = document.createElementNS(NS, 'path'); p.setAttribute('d', C1); p.setAttribute('fill', 'rgba(220,235,255,.85)');
        p.setAttribute('style', 'filter:drop-shadow(0 0 8px rgba(160,200,255,.9))'); if (!r.ok) p.setAttribute('transform', 'scale(-1,1)'); g.appendChild(p);
        r.g = g; r.p = p; r.x = 270;
        g.addEventListener('click', function (e) { e.stopPropagation(); ac(); tapR(r); });
      });
      var t0 = performance.now(), alive = true;
      (function anim(now) {
        if (!alive || !mech.contains(svg)) return;
        R.forEach(function (r) { if (!r.frozen) { r.x = 270 + 120 * Math.sin((now - t0) / 1000 * r.sp + r.ph); } r.g.setAttribute('transform', 'translate(' + r.x.toFixed(1) + ' ' + r.y + ')'); r.g.style.opacity = r.frozen ? 1 : 0.55 + 0.3 * Math.sin(now / 300 + r.ph); });
        requestAnimationFrame(anim);
      })(t0);
      function tapR(r) {
        if (!r.frozen) { r.frozen = true; chime(r.ok ? 880 : 830); r.p.setAttribute('fill', 'rgba(255,255,255,.98)'); talk(R.every(function (z) { return z.frozen; }) ? L('ორივე გაჩერდა. <em>რომელი ემთხვევა რუკას?</em> შეეხე მას.', 'Both have stopped. <em>Which one matches the map?</em> Tap it.') : L('ერთი გაჩერდა. ახლა მეორეც.', 'One has stopped. Now the other.')); return; }
        if (r.ok) { alive = false; R.forEach(function (z) { z.g.style.transition = 'opacity .8s'; z.g.style.opacity = 0; }); later(function () { bwhole.classList.add('in'); }, 300); api.win(api.helped); }
        else api.fail(L('ეს ანარეკლი სარკისებურადაა შებრუნებული. შეადარე რუკაზე დახატულ მთვარეს.', 'This reflection is mirrored. Compare it with the moon drawn on the map.'));
      }
      gapCatcher(function () { api.fail(L('ჯერ ნისლში მოძრავ ანარეკლებს შეეხე, რომ გაჩერდნენ.', 'First tap the reflections moving in the mist to stop them.')); });
      api.hint = L('შეეხე ორივე მოძრავ ანარეკლს, რომ გაჩერდნენ. მერე აირჩიე ის, რომელიც რუკის მთვარეს ჰგავს.', 'Tap both moving reflections to stop them. Then choose the one that looks like the moon on the map.');
      api.highlight = function () { R[0].p.setAttribute('style', 'filter:drop-shadow(0 0 14px #fff)'); };
      api.assist = function () { api.helped = true; R.forEach(function (z) { z.frozen = true; }); R[0].p.setAttribute('fill', '#fff'); talk(L('ორივე გაჩერდა. ზედა ემთხვევა რუკას. შეეხე მას.', 'Both have stopped. The upper one matches the map. Tap it.')); api.highlight(); };
      return api;
    },

    verdantis: function () {
      var api = {}, trust = false;
      var cr = el('img', 'creature', mech); cr.src = '/academy/img/shy-creature-hidden.webp'; cr.alt = ''; px(cr, 420, 446); cr.style.cursor = 'pointer';
      cr.onclick = function (e) {
        e.stopPropagation(); ac();
        if (trust) return;
        cr.classList.remove('shake'); void cr.offsetWidth; cr.classList.add('shake');
        api.fail(L('ის კიდევ უფრო შეშინდა და დაიმალა. იქნებ ახლა სივრცე სჭირდება?', 'It got even more frightened and hid. Maybe it needs some space right now?'));
        acts.innerHTML = ''; addSpace();
      };
      function addSpace() { var b = el('button', 'btn', acts); b.type = 'button'; b.textContent = L('სივრცე მივცე და დაველოდო', 'Give it space and wait'); b.onclick = function () { ac(); give(); }; }
      later(addSpace, 600);
      var spots = [];
      function give() {
        if (trust) return; trust = true; acts.innerHTML = ''; talk(L('უკან დაიხიე და დაელოდე…', 'You step back and wait…'));
        later(function () { cr.src = '/academy/img/shy-creature-trusting.webp'; px(cr, 420, 446); sparkle(); talk(L('არსებამ გაგიღიმა და ნიშანი დაგიტოვა. <em>იპოვე მისი თათის კვალი.</em>', 'The creature smiles at you and leaves a sign. <em>Find its paw print.</em>')); showSpots(); }, 1700);
      }
      var PS = [[452, 500], [458, 552], [450, 604]], right = 0;
      function showSpots() {
        PS.forEach(function (p, i) {
          var s = el('div', 'spot', mech); px(s, p[0], p[1]); spots.push(s);
          if (i === right) s.innerHTML = '<svg viewBox="0 0 30 30" style="width:30px;height:30px"><g fill="#dff5d8"><ellipse cx="15" cy="19" rx="5.5" ry="4.5"/><circle cx="9" cy="12" r="2.3"/><circle cx="13.5" cy="9.5" r="2.3"/><circle cx="18" cy="10" r="2.3"/><circle cx="21.5" cy="13" r="2.1"/></g></svg>';
          s.onclick = function (e) { e.stopPropagation(); ac(); if (i === right) grow(); else api.fail(L('აქ მისი ნიშანი არ არის. დააკვირდი, სად დატოვა თათის კვალი.', 'Its sign isn’t here. Look for where it left its paw print.')); };
        });
      }
      function grow() { spots.forEach(function (s) { s.remove(); }); roots.classList.add('grow'); whoosh(2); api.win(api.helped); }
      gapCatcher(function () { api.fail(trust ? L('ფესვები იქიდან გაიზრდება, სადაც არსებამ ნიშანი დატოვა.', 'The roots will grow from where the creature left its sign.') : L('არსება ჯერ არ გენდობა. ხიდი მისი ნდობის გარეშე არ გაიდება.', 'The creature doesn’t trust you yet. The bridge won’t form without its trust.')); });
      api.hint = L('ნუ მიუახლოვდები. მიეცი სივრცე, მერე იპოვე მისი თათის კვალი მეორე ნაპირზე.', 'Don’t come closer. Give it space, then find its paw print on the far side.');
      api.highlight = function () { if (spots[right]) spots[right].style.boxShadow = '0 0 0 3px #fff'; };
      api.assist = function () { api.helped = true; if (!trust) { give(); later(function () { api.highlight(); }, 1900); } else api.highlight(); };
      return api;
    },

    nocteris: function () {
      var api = {}, NS = 'http://www.w3.org/2000/svg', quiet = false;
      var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 540 960'); mech.appendChild(svg);
      var curves = [['M110 492 Q270 470 430 492', true], ['M110 492 Q260 560 430 492', false], ['M110 492 Q280 420 430 492', false], ['M110 492 Q200 600 430 492', null], ['M110 492 Q340 400 430 492', null]];
      var paths = curves.map(function (c) {
        var g = document.createElementNS(NS, 'g'); svg.appendChild(g);
        var hit = document.createElementNS(NS, 'path'); hit.setAttribute('d', c[0]); hit.setAttribute('stroke', 'rgba(0,0,0,0)'); hit.setAttribute('stroke-width', 26); hit.setAttribute('fill', 'none'); g.appendChild(hit);
        var p = document.createElementNS(NS, 'path'); p.setAttribute('d', c[0]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#e8dcff'); p.setAttribute('stroke-width', 3.5); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('style', 'filter:drop-shadow(0 0 7px #9271B3)'); g.appendChild(p);
        var o = { g: g, p: p, steady: c[1] === true, extra: c[1] === null, gone: false };
        g.style.cursor = 'pointer'; g.addEventListener('click', function (e) { e.stopPropagation(); ac(); tapP(o); });
        return o;
      });
      var alive = true;
      (function fl() { if (!alive || !mech.contains(svg)) return; paths.forEach(function (o) { if (o.gone) return; o.p.style.opacity = quiet && o.steady ? 1 : (0.25 + Math.random() * 0.75).toFixed(2); }); setTimeout(function () { requestAnimationFrame(fl); }, 90); })();
      var ring = el('div', 'ring', mech); ring.title = L('სიჩუმის წრე', 'Circle of silence'); ring.classList.add('glowpulse');
      ring.onclick = function (e) {
        e.stopPropagation(); ac(); if (quiet) return; quiet = true; ring.classList.add('go'); whoosh(1.6); tone(196, 0, 2, 0.06);
        paths.forEach(function (o) { if (o.extra) { o.gone = true; o.g.style.transition = 'opacity 1s'; o.g.style.opacity = 0; o.g.style.pointerEvents = 'none'; } });
        talk(L('სიჩუმეში ორი შუქი ისევ ციმციმებს, ერთი კი უძრავია. <em>ჩააქრე მოციმციმეები.</em>', 'In the silence two lights still flicker, but one is steady. <em>Put out the flickering ones.</em>'));
      };
      function tapP(o) {
        if (!quiet) { api.fail(L('შუქები ძალიან ირევა. ჯერ სიჩუმის წრე ჩართე.', 'The lights are too tangled. Cast the circle of silence first.')); return; }
        if (o.gone) return;
        if (!o.steady) { o.gone = true; o.g.style.transition = 'opacity .6s'; o.g.style.opacity = 0; o.g.style.pointerEvents = 'none'; tone(330, 0, 0.6, 0.06);
          if (paths.every(function (z) { return z.steady || z.gone; })) talk(L('დარჩა მხოლოდ უძრავი კვალი. <em>შეეხე მას.</em>', 'Only the steady trail is left. <em>Tap it.</em>'));
          return; }
        if (paths.some(function (z) { return !z.steady && !z.gone; })) { api.fail(L('ჯერ ზედმეტი შუქი ჩააქრე. მერე უძრავ კვალს შეეხე.', 'Put out the extra lights first. Then tap the steady trail.')); return; }
        alive = false; o.p.setAttribute('stroke-width', 6); later(function () { o.g.style.transition = 'opacity 1s'; o.g.style.opacity = 0; bwhole.classList.add('in'); }, 400); api.win(api.helped);
      }
      gapCatcher(function () { api.fail(quiet ? L('შეეხე თვითონ შუქის ბილიკებს.', 'Tap the light paths themselves.') : L('ჯერ სიჩუმის წრე ჩართე: ის ქვემოთ ანათებს.', 'Cast the circle of silence first: it glows below.')); });
      api.hint = L('ჯერ ქვემოთ მანათობელ წრეს შეეხე. მერე ჩააქრე მოციმციმე ბილიკები და ბოლოს შეეხე უძრავს.', 'First tap the glowing circle below. Then put out the flickering paths, and finally tap the steady one.');
      api.highlight = function () { if (!quiet) ring.classList.add('glowpulse'); else paths.forEach(function (o) { if (!o.gone && !o.steady) o.p.setAttribute('stroke', '#fff'); }); };
      api.assist = function () { api.helped = true; if (!quiet) ring.onclick({ stopPropagation: function () {} }); later(function () { paths.forEach(function (o) { if (!o.steady && !o.gone) tapP(o); }); talk(L('დარჩა მხოლოდ უძრავი კვალი. <em>შეეხე მას.</em>', 'Only the steady trail is left. <em>Tap it.</em>')); }, 900); };
      return api;
    },

    aurelia: function () {
      var api = {}, ph = 0;
      var m = el('img', 'crescent', mech); m.src = '/academy/img/crescent.webp'; m.alt = ''; px(m, 330, 120, 150); m.style.transform = 'rotate(180deg)'; m.style.cursor = 'pointer';
      m.classList.add('glowpulse');
      m.onclick = function (e) {
        e.stopPropagation(); ac();
        if (ph === 0) { ph = 1; m.classList.remove('glowpulse'); px(m, 190, 400, 160); whoosh(1); talk(L('მთვარე ხელში გაქვს. მაგრამ ასე გადაბრუნებული რას დაიჭერს? <em>შეეხე, რომ მოატრიალო.</em>', 'You’re holding the moon. But upside down like this, what could it carry? <em>Tap to turn it over.</em>')); }
        else if (ph === 1) { ph = 2; m.style.transform = 'rotate(0deg)'; chime(660); talk(L('ახლა ნავს ჰგავს! <em>დასვი ხევზე.</em>', 'Now it looks like a boat! <em>Set it on the gorge.</em>')); }
      };
      gapCatcher(function () {
        if (ph === 0) api.fail(L('ხიდი აღარ არის. შეხედე ცას: იქნებ რამე სხვა დანიშნულებით გამოიყენო?', 'The bridge is gone. Look at the sky: could you use something for a different purpose?'));
        else if (ph === 1) api.fail(L('ასე გადაბრუნებული ვერაფერს დაიჭერს. ჯერ მოატრიალე.', 'Upside down it can’t carry anything. Turn it over first.'));
        else place();
      });
      function place() { ph = 3; px(m, 106, 470, 327); whoosh(1.2); later(function () { api.win(api.helped); }, 600); }
      api.hint = L('შეეხე ნახევარმთვარეს ცაზე, მერე მოატრიალე და დასვი ხევზე.', 'Tap the crescent moon in the sky, then turn it over and set it on the gorge.');
      api.highlight = function () { m.classList.add('glowpulse'); };
      api.assist = function () { api.helped = true; if (ph === 0) m.onclick({ stopPropagation: function () {} }); later(function () { if (ph === 1) m.onclick({ stopPropagation: function () {} }); later(place, 900); }, 1300); };
      return api;
    }
  };

  STEPS.R11 = function () {
    houseVars(); scene('bridge'); var x = H[S.house];
    if (!bwhole.classList.contains('in') && !roots.classList.contains('grow') && S.house !== 'aurelia') { if (S.house === 'verdantis') roots.classList.add('grow'); else bwhole.classList.add('in'); }
    if (S.house === 'aurelia' && !mech.querySelector('.crescent')) { var m = el('img', 'crescent', mech); m.src = '/academy/img/crescent.webp'; m.alt = ''; px(m, 106, 470, 327); }
    keyEl.className = ''; keyEl.innerHTML = keySvg();
    setHint(L('ეს პირველი ღამის ბოლოა.', 'This is the end of night one.'));
    talk(L('დღეს შენ ', 'Today you ') + esc(x.recap.charAt(0).toLowerCase() + x.recap.slice(1)) + L(' ამას ერთი სიტყვა ჰქვია:<span class="big">ვამჩნევ</span>ეს შენი დავიწყებული შელოცვის პირველი სიტყვაა.', ' There’s a word for that:<span class="big">I notice</span>the first word of your forgotten spell.'), [{ t: L('შემდეგ', 'Next'), fn: function () { end(); } }]);
    function end() {
      if (S.items.indexOf('key') >= 0) { taken(); return; }
      keyEl.classList.add('in'); tone(330, 0, 0.5, 0.06); later(sparkle, 900);
      talk(L('ხიდის ქვეშ რაღაც ბრწყინავს… ძველი გასაღებია! <em>აიღე.</em>', 'Something glitters under the bridge… an old key! <em>Pick it up.</em>'));
      setHint(L('შეეხე გასაღებს, რომ ჩანთაში ჩადო.', 'Tap the key to put it in your satchel.'), take);
      later(function () { tapOn(keyEl, take); }, 1200);
    }
    function take() {
      tapOff(keyEl); keyEl.classList.add('take'); px(keyEl, 10, -40); whoosh(0.8);
      later(function () { addItem('key'); S.stars = Math.max(S.stars || 0, 2); save(); taken(); }, 1000);
    }
    function taken() {
      setHint(L('გასაღები ჩანთაშია. მეორე ღამის კარს ის გააღებს.', 'The key is in your satchel. It will open the door of night two.'));
      talk(L('გასაღებზე ორი ასოა ამოტვიფრული: <em>', 'Two letters are engraved on the key: <em>') + esc(D.guestInitial) + L('</em> და <em>', '</em> and <em>') + esc(D.giverInitial) + L('</em>. რომელ კარს გააღებს, ხვალ გაიგებ.<br>მეორე ღამე ხვალ, ', '</em>. Which door it opens, you’ll find out tomorrow.<br>Night two opens tomorrow at ') + P.nextOpenHour + L(':00-ზე გაიხსნება.', ':00.'),
        [{ t: L('ბუს გავატან', 'Send with the owl'), ghost: true, fn: owl }, { t: L('პირველი ღამე დასრულდა', 'Night one is over'), fn: fin }]);
    }
    function owl() {
      openSheet(L('<div class="card"><h3>ბუს ფოსტა</h3><p>', '<div class="card"><h3>Owl post</h3><p>') + esc(D.giver) + L(' მიიღებს მხოლოდ იმას, რასაც შენ აირჩევ.</p>', ' will only receive what you choose.</p>') +
        '<div class="item"><img src="/academy/img/crest-' + S.house + '.webp" alt=""><div><b>„' + esc(D.guest) + L(' ხიდზე გადავიდა.“</b><p>სახლი: ', ' crossed the bridge.”</b><p>House: ') + x.name + '</p></div></div>' +
        L('<p style="opacity:.75;font-size:14px">ეს დემოა: აქედან ჯერ არაფერი იგზავნება.</p>', '<p style="opacity:.75;font-size:14px">This is a demo: nothing is sent from here yet.</p>') +
        L('<div class="sheetActs"><button class="btn small ghost" type="button" data-x>ჩემთვის დავტოვებ</button><button class="btn small" type="button" id="owlOk">ვაჩვენო, როგორ გაფრინდება</button></div></div>', '<div class="sheetActs"><button class="btn small ghost" type="button" data-x>I’ll keep it to myself</button><button class="btn small" type="button" id="owlOk">Show me how it flies</button></div></div>'));
      $('#owlOk').onclick = function () { closeSheet(); whoosh(1.2); toast(L('ბუმ წერილი აიღო. (დემო: არაფერი გაგზავნილა.)', 'The owl took your letter. (Demo: nothing was sent.)')); };
    }
    function fin() {
      S.done1 = true; save(); setHint('');
      talk(L('<small>პირველი ღამე დასრულდა</small>პირველი სიტყვა უკვე შენია. ხვალამდე, ', '<small>Night one is over</small>The first word is already yours. Until tomorrow, ') + esc(D.guest) + '!', [{ t: L('დემო თავიდან', 'Restart the demo'), ghost: true, fn: restart }, { t: L('მეორე ღამე (დემო)', 'Night two (demo)'), fn: function () { go('N00'); } }]);
    }
  };

  // =====================================================================
  // NIGHT 2 · The Potion Laboratory (gazette, crossword, little door, companion, potion)
  // =====================================================================

  // ---------- three magical helps + "let the magic do it" (same for every task) ----------
  var OWL_LINES = [
    L('პასუხი თავიდანვე ვიცოდი. უბრალოდ გამოგცდიდი.', 'I knew the answer all along. I was just testing you.'),
    L('ოღონდ პროფესორებს არ უთხრა, რომ დაგეხმარე.', 'Please don’t tell the professors I helped you.'),
    L('ჰმ… (სათვალეს ისწორებს) ეს ხომ ძალიან ადვილია.', 'Hmm… (adjusts spectacles) this one is easy.')
  ];
  function hintRow(box, cfg) {
    var used = 0, defs = [
      ['lumina', '✦ Lumina', L('ანათებს, სად დააკვირდე', 'lights up where to look')],
      ['revelia', '✦ Revelia', L('ნაწილს ამხელს', 'reveals a part')],
      ['owl', L('🦉 ბუს რჩევა', '🦉 Owl’s wisdom'), L('ბუ პირდაპირ გეტყვის', 'the owl just tells you')]
    ];
    function paint() {
      box.innerHTML = ''; box.classList.add('hintrow');
      if (used < 3) {
        var d = defs[used], b = el('button', 'hint', box);
        b.type = 'button'; b.innerHTML = '<b>' + d[1] + '</b><small>' + d[2] + '</small><i>' + (used + 1) + '/3</i>';
        b.onclick = function () { ac(); used++; chime(990); if (d[0] === 'owl') toast(esc(OWL_LINES[Math.floor(Math.random() * OWL_LINES.length)])); if (cfg[d[0]]) cfg[d[0]](); paint(); };
      } else {
        var m = el('button', 'hint magic', box); m.type = 'button'; m.textContent = L('დაე, ჯადომ გააკეთოს ✨', 'Let the magic do it ✨');
        m.onclick = function () { ac(); sparkle(); box.innerHTML = ''; cfg.magic(); };
      }
    }
    paint();
    return { clear: function () { box.innerHTML = ''; box.classList.remove('hintrow'); } };
  }
  var dock = $('#hintDock');
  function dockHints(cfg) { dock.hidden = false; return hintRow(dock, cfg); }
  function undock() { dock.innerHTML = ''; dock.hidden = true; }

  // ---------- the eight-pointed star ----------
  function starSvg(n, size) {
    var p = '', cx = 50, cy = 50, R = 46, r = 19;
    for (var k = 0; k < 8; k++) {
      var a = (k * 45 - 90) * Math.PI / 180, a1 = a - Math.PI / 8, a2 = a + Math.PI / 8;
      var pts = [[cx, cy], [cx + r * Math.cos(a1), cy + r * Math.sin(a1)], [cx + R * Math.cos(a), cy + R * Math.sin(a)], [cx + r * Math.cos(a2), cy + r * Math.sin(a2)]];
      p += '<path d="M' + pts.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'Z" class="' + (k < n ? 'on' : '') + '"/>';
    }
    return '<svg class="star8" viewBox="0 0 100 100" style="width:' + (size || 64) + 'px;height:' + (size || 64) + 'px" aria-hidden="true">' + p + '</svg>';
  }
  function gainStar(n) {
    S.stars = Math.max(S.stars || 0, n); save(); paintBag(true); sparkle();
    toast(starSvg(S.stars, 46) + '<span>' + L('ვარსკვლავის ნაწილები: ', 'Star pieces: ') + S.stars + '/8</span>');
  }

  // ---------- night 2 data ----------
  var ING = {
    rain: { img: 'jar-rainwater', color: '#4f8fb8', name: L('წვიმის წყალი', 'rain water'), riddle: L('ციდან ეცემა და სახურავებზე აკაკუნებს.', 'It falls from the sky and drums on the rooftops.') },
    mint: { img: 'jar-mint', color: '#3fa27a', name: L('პიტნა', 'mint'), riddle: L('ფოთლებად იზრდება და გრილი სურნელი აქვს.', 'It grows as leaves and smells cool and fresh.') },
    star: { img: 'jar-stardust', color: '#e8c46a', name: L('ვარსკვლავის მტვერი', 'star dust'), riddle: L('ღამით ცას ანათებს, მაგრამ ხელისგულზეც ეტევა.', 'It lights the night sky, yet fits in your palm.') },
    breeze: { img: 'jar-breeze', color: '#a9c9dc', name: L('ნიავი', 'breeze'), riddle: L('არ ჩანს, მაგრამ ფოთლებს არხევს.', 'You can’t see it, but it moves the leaves.') },
    dew: { img: 'jar-dew', color: '#bfe3e8', name: L('დილის ნამი', 'morning dew'), riddle: L('დილით ბალახზე ჩნდება, თუმცა ღამით არ უწვიმია.', 'It appears on the grass at dawn, though it never rained.') }
  };
  var RECIPE = (D.recipe || ['rain', 'mint', 'star']).slice(0, 3);
  var PETS = {
    dragon: { img: 'pet-dragon', meet: L('ცეცხლს მოვუნთებ', 'I’ll light a small fire for it'), name: L('ჯიბის დრაკონი', 'pocket dragon'),
      fact: L('ნამდვილი „დრაკონი“ კომოდოს ვარანია: ყველაზე დიდი ხვლიკი დედამიწაზე, სამ მეტრამდე იზრდება.', 'The real-world “dragon” is the Komodo dragon: the largest lizard on Earth, growing up to three metres long.') },
    owl: { img: 'pet-owl', meet: L('წერილს დავუტოვებ', 'I’ll leave it a letter'), name: L('თეთრი ბუ', 'snowy owl'),
      fact: L('ბუს თვალები ადგილიდან არ იძვრის, ამიტომ თავს 270 გრადუსით აბრუნებს.', 'An owl’s eyes can’t move in their sockets, so it turns its head up to 270 degrees instead.') },
    kitten: { img: 'pet-kitten', meet: L('გვერდით ჩუმად დავჯდები', 'I’ll sit quietly beside it'), name: L('შავი კნუტი', 'black kitten'),
      fact: L('კატებს დასანახად ადამიანზე დაახლოებით ექვსჯერ ნაკლები შუქი სჭირდებათ.', 'Cats need about six times less light than we do to see.') },
    otter: { img: 'pet-otter', meet: L('თამაშს შევთავაზებ', 'I’ll invite it to play'), name: L('წავი', 'otter'),
      fact: L('ზღვის წავები ძილში ერთმანეთს თათებს უჭერენ, რომ დინებამ არ დააშოროს.', 'Sea otters hold paws while they sleep so the current won’t drift them apart.') },
    rabbit: { img: 'pet-rabbit', meet: L('ბუდეს ავუშენებ', 'I’ll build it a nest'), name: L('ვარსკვლავიანი კურდღელი', 'starry rabbit'),
      fact: L('კურდღელი თითქმის 360 გრადუსით ხედავს, თავის მოუბრუნებლად.', 'A rabbit can see almost 360 degrees around without turning its head.') }
  };
  var XW = LANG === 'en'
    ? { key: 'DOOR', abc: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', rows: [
        { w: 'CANDLE', m: 3, c: 'What did you blow out in the dark?' },
        { w: 'ENVELOPE', m: 5, c: 'What did your first letter arrive in?' },
        { w: 'MIRROR', m: 4, c: 'Where did you see your house?' },
        { w: 'BRIDGE', m: 1, c: 'What did you cross at the end of the night?' }] }
    : { key: 'კარი', abc: 'აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ', rows: [
        { w: 'კონვერტი', m: 0, c: 'რაში მოფრინდა შენი პირველი წერილი?' },
        { w: 'სანთელი', m: 1, c: 'რა ჩააქრე სიბნელეში სულის შებერვით?' },
        { w: 'სარკე', m: 2, c: 'სად დაინახე შენი სახლი?' },
        { w: 'ხიდი', m: 1, c: 'რა გადაკვეთე ღამის ბოლოს?' }] };
  function petName() { return S.petName || (S.pet ? PETS[S.pet].name : L('ჩრდილი', 'the shadow')); }

  // ---------- N00 · morning at the window: the owl brings the gazette ----------
  STEPS.N00 = function () {
    scene('window'); windowState('open'); undock();
    setHint(L('დააჭირე „გაზეთს წავიკითხავ“.', 'Tap “Read the gazette”.'));
    talk('<small>' + L('მეორე ღამე', 'Night two') + '</small>' + L('დილა მშვიდობისა, ' + esc(D.guest) + '! ბუმ ახალი გაზეთი მოგიტანა… და რატომღაც ძალიან ამაყად გამოიყურება.', 'Good morning, ' + esc(D.guest) + '! The owl has brought you a fresh gazette… and looks strangely proud of itself.'),
      [{ t: L('გაზეთს წავიკითხავ', 'Read the gazette'), fn: function () { go('N01'); } }]);
  };

  // ---------- N01 · The Moonhollow Gazette ----------
  STEPS.N01 = function () {
    scene('window'); windowState('open'); talk(''); whoosh(0.6);
    var hx = H[S.house || 'caeloris'];
    var h = '<div class="gz"><div class="gzMast"><b>The Moonhollow Gazette</b><small>' + L('მთვარის მაცნე · მეორე დილა', 'Second morning · one silver coin') + '</small></div>' +
      '<div class="gzHead"><b>' + L('ადგილობრივი ბუ ფანჯრის ინციდენტს უარყოფს', 'LOCAL OWL DENIES WINDOW INCIDENT') + '</b><i>' + L('„ფანჯარა პირველი შემეჯახა,“ — განაცხადა მან.', '“The window moved first,” he claims.') + '</i></div>' +
      '<div class="gzL"><h4>' + L('ახალმა მოსწავლემ ხიდი გადალახა', 'New student crosses the fallen bridge') + '</h4><p>' +
      L(esc(D.guest) + ' გუშინ ღამით ჩამონგრეულ ხიდზე გადავიდა. ' + hx.name + '-ის სახლი ამბობს, რომ მისი ხერხი ასე ჟღერს: „' + esc(hx.recap) + '“', esc(D.guest) + ' crossed the fallen bridge last night. House ' + hx.name + ' describes the method as follows: “' + esc(hx.recap) + '”') + '</p>' +
      '<h4>' + L('დღის ფაქტი', 'Fact of the day') + '</h4><p>' + L('ბუ თითქმის უხმაუროდ დაფრინავს: მისი ფრთის კიდე სავარცხელივით დაკბილულია და ჰაერის შრიალს აქრობს.', 'Owls fly almost silently: the front edge of their wing is serrated like a comb and breaks up the rush of air.') + '</p></div>' +
      '<div class="gzPhoto"><video muted playsinline loop autoplay src="/academy/video/sill-loop.mp4"></video></div>' +
      '<div class="gzCap">' + L('ბუ (სურათზე) კომენტარს არ აკეთებს.', 'The owl (pictured) declined to comment.') + '</div>' +
      '<div class="gzR"><h4>' + L('საიდუმლო განცხადება', 'Private notice') + '</h4><p>' + esc(D.giver) + ': ' + L('„', '“') + esc(D.notice) + L('“', '”') + '</p>' +
      '<h4>' + L('დღის კროსვორდი', 'Daily crossword') + '</h4><p>' + L('ამოხსენი და გაიგებ, რა უნდა მოძებნო ამაღამ.', 'Solve it to find out what to look for tonight.') + '</p>' +
      '<button class="btn small" type="button" id="gzGo">' + L('ამოვხსნი', 'Solve it') + '</button></div></div>';
    openSheet(h); modal.dataset.lock = '1'; sheet.classList.add('wide');
    var box = sheet.querySelector('.gzPhoto'), v = box.querySelector('video');
    function place() { var w = box.clientWidth, hh = box.clientHeight, vw = w / 0.42, vh = vw * 16 / 9; v.style.width = vw + 'px'; v.style.height = vh + 'px'; v.style.left = (-0.29 * vw) + 'px'; v.style.top = (-(0.545 * vh) + hh / 2) + 'px'; }
    place(); try { v.play(); } catch (e) {}
    $('#gzGo').onclick = function () { ac(); delete modal.dataset.lock; sheet.classList.remove('wide'); closeSheet(); go('N02'); };
    setHint(L('ჩამოსქროლე და დააჭირე „ამოვხსნი“.', 'Scroll down and tap “Solve it”.'));
  };

  // ---------- N02 · the crossword: the marked letters spell the word to look for ----------
  STEPS.N02 = function () {
    scene('window'); windowState('open'); talk('');
    var rows = XW.rows, K = Math.max.apply(null, rows.map(function (r) { return r.m; }));
    var off = rows.map(function (r) { return K - r.m; }), W = Math.max.apply(null, rows.map(function (r, i) { return off[i] + Array.from(r.w).length; }));
    var grid = rows.map(function (r) { return Array.from(r.w).map(function () { return ''; }); }), ok = rows.map(function () { return false; });
    var sel = 0, pos = 0;
    openSheet('<div class="card xw"><h3>' + L('დღის კროსვორდი', 'Daily crossword') + '</h3><p class="xsub">' + L('ოქროსფერი სვეტი საიდუმლო სიტყვას ქმნის.', 'The golden column spells a secret word.') + '</p>' +
      '<div class="xgrid" style="--n:' + W + '"></div><p class="xclue"></p><div class="xkeys"></div><div class="xhelp"></div></div>');
    modal.dataset.lock = '1';
    var G = sheet.querySelector('.xgrid'), clue = sheet.querySelector('.xclue'), keys = sheet.querySelector('.xkeys');
    function paint() {
      G.innerHTML = '';
      rows.forEach(function (r, i) {
        for (var c = 0; c < W; c++) {
          var j = c - off[i], cell = el('div', 'xc', G);
          if (j < 0 || j >= grid[i].length) { cell.classList.add('void'); continue; }
          cell.textContent = grid[i][j];
          if (j === r.m) cell.classList.add('key');
          if (ok[i]) cell.classList.add('ok');
          if (i === sel && !ok[i]) cell.classList.add('row');
          if (i === sel && j === pos && !ok[i]) cell.classList.add('cur');
          cell.onclick = (function (i, j) { return function () { if (ok[i]) return; sel = i; pos = j; paint(); }; })(i, j);
        }
      });
      clue.innerHTML = ok.every(Boolean) ? '' : '<b>' + (sel + 1) + '.</b> ' + esc(rows[sel].c);
    }
    function next() { for (var k = 0; k < rows.length; k++) { var i = (sel + k) % rows.length; if (!ok[i]) { sel = i; pos = Math.max(0, grid[i].indexOf('')); if (pos < 0) pos = 0; return; } } }
    function type(ch) {
      if (ok[sel]) return; grid[sel][pos] = ch; tone(1200, 0, 0.08, 0.03);
      if (pos < grid[sel].length - 1) pos++;
      if (grid[sel].every(function (x) { return x; })) check(sel);
      paint();
    }
    function back() { if (ok[sel]) return; if (!grid[sel][pos] && pos > 0) pos--; grid[sel][pos] = ''; paint(); }
    function check(i) {
      if (grid[i].join('') === rows[i].w) { ok[i] = true; chime(784); if (ok.every(Boolean)) return solved(); next(); }
      else { var bad = i; tone(160, 0, 0.25, 0.08, 'triangle'); G.classList.add('shake'); setTimeout(function () { G.classList.remove('shake'); grid[bad] = grid[bad].map(function (x, k) { return x === Array.from(rows[bad].w)[k] ? x : ''; }); pos = Math.max(0, grid[bad].indexOf('')); paint(); }, 450); }
    }
    function fillRow(i, n) { var w = Array.from(rows[i].w), idx = []; for (var k = 0; k < w.length; k++) if (grid[i][k] !== w[k]) idx.push(k); idx.sort(function (a, b) { return (a === rows[i].m ? -1 : 0) - (b === rows[i].m ? -1 : 0); }); idx.slice(0, n).forEach(function (k) { grid[i][k] = w[k]; }); if (grid[i].join('') === rows[i].w) check(i); paint(); }
    Array.from(XW.abc).forEach(function (ch) { var b = el('button', 'xk', keys); b.type = 'button'; b.textContent = ch; b.onclick = function () { ac(); type(ch); }; });
    var bk = el('button', 'xk wide', keys); bk.type = 'button'; bk.textContent = '⌫'; bk.setAttribute('aria-label', L('წაშლა', 'Delete')); bk.onclick = back;
    document.onkeydown = function (e) { if (modal.hidden) return; var k = e.key.length === 1 ? e.key.toUpperCase() : e.key; if (XW.abc.indexOf(k) >= 0 && k.length === 1) { e.preventDefault(); type(k); } else if (k === 'Backspace') { e.preventDefault(); back(); } };
    var hr = hintRow(sheet.querySelector('.xhelp'), {
      lumina: function () { fillRow(sel, 1); },
      revelia: function () { fillRow(sel, Math.ceil(Array.from(rows[sel].w).length / 2)); },
      owl: function () { fillRow(sel, 99); },
      magic: function () { rows.forEach(function (r, i) { if (!ok[i]) { grid[i] = Array.from(r.w); ok[i] = true; } }); paint(); solved(); }
    });
    paint();
    setHint(L('შეეხე უჯრას და აკრიფე ასოები ქვემოთ. ჩარჩენისას გამოიყენე დახმარება.', 'Tap a square and type with the letters below. Stuck? Use a help.'));
    var done = false;
    function solved() {
      if (done) return; done = true; hr.clear(); document.onkeydown = null; paint(); G.classList.add('win'); sparkle(); later(function () { chime(523); }, 300);
      clue.innerHTML = L('საიდუმლო სიტყვა: ', 'Secret word: ') + '<b class="xword">' + XW.key + '</b>';
      var a = el('div', 'sheetActs', sheet.querySelector('.card')); var b = el('button', 'btn small', a); b.type = 'button'; b.textContent = L('კარს მოვძებნი', 'Find the door');
      b.onclick = function () { ac(); delete modal.dataset.lock; closeSheet(); go('N03'); };
    }
  };

  // ---------- N03 · the little round door ----------
  var DR = { open: $('#doorOpen'), hole: $('#keyhole'), key: $('#key2'), smoke: $('#shade'), pet: $('#petNew'), hit: $('#trustHit'), spot: $('#trustSpot') };
  STEPS.N03 = function () {
    scene('door'); undock(); DR.open.classList.remove('in'); DR.smoke.className = 'obj pet'; DR.pet.className = 'obj pet'; DR.key.className = ''; DR.key.innerHTML = keySvg(true);
    talk(L('დერეფნის ბოლოს, კედელში, პატარა მრგვალი კარია. საკეტი ოქროსფრად ანათებს… <em>შეეხე საკეტს, რომ გასაღები ჩადო.</em>', 'At the end of the corridor, low in the wall, there is a tiny round door. Its keyhole glows gold… <em>Tap the keyhole to use your key.</em>'));
    setHint(L('შეეხე ოქროსფერ საკეტს კარზე.', 'Tap the golden keyhole on the door.'), unlock);
    later(function () { tapOn(DR.hole, unlock); DR.hole.classList.add('glowpulse'); }, 700);
    function unlock() {
      tapOff(DR.hole); DR.key.classList.add('in'); whoosh(0.6);
      later(function () { DR.key.classList.add('turn'); tone(420, 0, 0.12, 0.2, 'square'); tone(260, 0.1, 0.12, 0.15, 'square'); }, 900);
      later(function () { DR.key.className = ''; DR.open.classList.add('in'); whoosh(1.2); chime(587); }, 1700);
      later(function () { go('N04'); }, 2900);
    }
  };

  // ---------- N04 · the shy shadow: earn its trust by keeping still ----------
  STEPS.N04 = function () {
    scene('door'); DR.open.classList.add('in'); DR.pet.className = 'obj pet';
    var sm = DR.smoke, home = [240, 612], at = home.slice(), size = 64, trust = 0, held = null, last = null, still = 0, raf = 0, done = false;
    function place() { sm.style.left = at[0] + 'px'; sm.style.top = at[1] + 'px'; sm.style.width = size + 'px'; }
    sm.className = 'obj pet peek'; place();
    talk(L('კარის მიღმა ორი ოქროსფერი თვალი გამოჩნდა. პატარა ჩრდილი ძალიან მორცხვია. <em>დაადე თითი ეკრანზე და გააჩერე.</em> თუ არ ამოძრავებ, ის თავად მოვა.', 'Two golden eyes appear behind the door. The little shadow is very shy. <em>Rest a finger on the screen and keep it still.</em> If you don’t move, it will come to you.'));
    setHint(L('თითი სადმე ქვედა ნაწილში დაადე და არ ამოძრაო.', 'Put a finger somewhere low on the screen and don’t move it.'));
    DR.hit.classList.add('on');
    function down(e) { if (done) return; e.preventDefault(); var u = toStage(e); held = u; last = u; still = 0; DR.spot.classList.remove('on'); }
    function move(e) { if (!held) return; var u = toStage(e), d = Math.hypot(u[0] - last[0], u[1] - last[1]); if (d > 14) { scare(); last = u; held = u; } }
    function up() { held = null; }
    function scare() { trust = Math.max(0, trust - 0.35); still = 0; sm.classList.add('hide'); setTimeout(function () { sm.classList.remove('hide'); }, 500); tone(300, 0, 0.15, 0.04); }
    DR.hit.onpointerdown = down; DR.hit.onpointermove = move; DR.hit.onpointerup = DR.hit.onpointercancel = DR.hit.onpointerleave = up;
    var hr = dockHints({
      lumina: function () { DR.spot.classList.add('on'); },
      revelia: function () { toast(L('ჩრდილს სიჩქარე აშინებს. თითი ერთ ადგილას გააჩერე და მოითმინე.', 'Speed frightens it. Keep your finger in one place and be patient.')); },
      owl: function () { trust = Math.max(trust, 0.6); },
      magic: function () { trust = 1; befriend(); }
    });
    var t0 = performance.now();
    function tick(now) {
      if (done) return; var dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
      var target = held ? [Math.max(60, Math.min(420, held[0] - size / 2)), Math.max(600, Math.min(780, held[1] - size * 0.8))] : home;
      if (held) { still += dt; trust = Math.min(1, trust + dt * 0.22); } else trust = Math.max(0, trust - dt * 0.05);
      var k = held ? 0.012 + trust * 0.03 : 0.04;
      at[0] += (target[0] - at[0]) * k; at[1] += (target[1] - at[1]) * k; size = 64 + trust * 56; place();
      sm.style.opacity = (0.55 + trust * 0.45).toFixed(2);
      if (held && trust > 0.95 && Math.hypot(at[0] + size / 2 - held[0], at[1] + size * 0.8 - held[1]) < 60) return befriend();
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    function befriend() {
      if (done) return; done = true; cancelAnimationFrame(raf); hr.clear(); undock(); DR.hit.classList.remove('on'); DR.hit.onpointerdown = DR.hit.onpointermove = DR.hit.onpointerup = null; DR.spot.classList.remove('on');
      sm.classList.add('trust'); tone(220, 0, 1.2, 0.06); tone(330, 0.1, 1.2, 0.04); sparkle();
      S.petPos = at.concat([size]); save();
      later(function () { go('N05'); }, 1400);
    }
  };

  // ---------- N05 · how you meet it decides what it becomes; then you name it ----------
  STEPS.N05 = function () {
    scene('door'); DR.open.classList.add('in'); undock();
    var p = S.petPos || [200, 680, 120], sm = DR.smoke; sm.className = 'obj pet trust'; px(sm, p[0], p[1], p[2]); sm.style.opacity = 1;
    talk(L('ჩრდილი თითთან დაგიჯდა. მას ჯერ ფორმა არ აქვს: ის იმად იქცევა, როგორც შენ შეხვდები.', 'The shadow settles by your finger. It has no shape yet: it will become whatever your welcome makes it.'),
      [{ t: L('როგორ შევხვდე?', 'How do I welcome it?'), fn: choose }]);
    setHint(L('აირჩიე, როგორ შეხვდები ჩრდილს.', 'Choose how you welcome the shadow.'), choose);
    if (S.pet) return named();
    function choose() {
      var h = '<div class="card"><h3>' + L('როგორ შეხვდები?', 'How will you welcome it?') + '</h3><div class="meet">';
      ['dragon', 'owl', 'kitten', 'otter', 'rabbit'].forEach(function (k) { h += '<button type="button" class="btn ghost meetB" data-k="' + k + '">' + esc(PETS[k].meet) + '</button>'; });
      openSheet(h + '</div></div>');
      Array.prototype.forEach.call(sheet.querySelectorAll('.meetB'), function (b) { b.onclick = function () { ac(); closeSheet(); become(b.dataset.k); }; });
    }
    function become(k) {
      S.pet = k; save(); talk(''); setHint('');
      sm.classList.add('morph'); whoosh(1.4);
      var pe = DR.pet; pe.src = '/academy/img/' + PETS[k].img + '.webp'; px(pe, p[0] - 10, p[1] - 30, p[2] + 30); pe.className = 'obj pet';
      later(function () { pe.classList.add('born'); sparkle(); chime(659); }, 900);
      later(function () { sm.className = 'obj pet'; sm.style.opacity = 0; }, 1300);
      later(function () {
        openSheet('<div class="card"><h3>' + esc(PETS[k].name) + '</h3><div class="item"><img src="/academy/img/' + PETS[k].img + '.webp" alt=""><div><b>' + L('ნამდვილი ფაქტი', 'A real fact') + '</b><p>' + esc(PETS[k].fact) + '</p></div></div>' +
          '<p>' + L('რა სახელს დაარქმევ?', 'What will you call it?') + '</p><input id="petIn" maxlength="14" autocomplete="off" placeholder="' + L('სახელი', 'A name') + '">' +
          '<div class="chips">' + (LANG === 'en' ? ['Lumi', 'Pip', 'Ember', 'Misty'] : ['ლუმი', 'ფიფქი', 'ნისლა', 'ჯუჯი']).map(function (n) { return '<button type="button" class="chip">' + n + '</button>'; }).join('') + '</div>' +
          '<div class="sheetActs"><button class="btn small" type="button" id="petOk">' + L('ამ სახელს ვარქმევ', 'That’s its name') + '</button></div></div>');
        modal.dataset.lock = '1';
        var inp = $('#petIn');
        Array.prototype.forEach.call(sheet.querySelectorAll('.chip'), function (c) { c.onclick = function () { inp.value = c.textContent; }; });
        $('#petOk').onclick = function () { var v = inp.value.trim(); if (!v) { inp.focus(); inp.classList.add('need'); return; } S.petName = v.slice(0, 14); addItem('pet'); delete modal.dataset.lock; closeSheet(); named(); };
      }, 2400);
    }
    function named() {
      var k = S.pet, pe = DR.pet; pe.src = '/academy/img/' + PETS[k].img + '.webp'; if (!pe.classList.contains('born')) { px(pe, p[0] - 10, p[1] - 30, p[2] + 30); pe.className = 'obj pet born'; } sm.style.opacity = 0;
      talk(L('<em>' + esc(petName()) + '</em> ახლა შენი თანამგზავრია. დღეიდან ის დაგეხმარება, თუ სადმე გაიჭედები. ახლა კი ლაბორატორიისკენ მიგიძღვება: იქ ' + esc(kaGen(D.giver)) + ' რეცეპტი გელოდება.', '<em>' + esc(petName()) + '</em> is your companion now, and will help whenever you get stuck. Right now it’s leading you to the laboratory, where ' + esc(D.giver) + '’s recipe is waiting.'),
        [{ t: L('ლაბორატორიაში', 'To the laboratory'), fn: function () { go('N06'); } }]);
      setHint('');
    }
  };

  // ---------- N06 · the potion: riddles from the giver, jars, cauldron ----------
  var LB = { recipe: $('#recipe'), pet: $('#labPet'), jars: $('#jars'), caul: $('#cauldron'), brew: $('#brew'), bub: $('#bubbles'), guide: $('#stirGuide'), flask: $('#flaskBox'), fill: $('#flaskFill') };
  var JAR_AT = [[40, 600], [105, 652], [237, 497], [369, 652], [434, 600]];
  function labSetup() {
    scene('lab'); undock();
    LB.pet.src = '/academy/img/' + (S.pet ? PETS[S.pet].img : 'pet-smoke') + '.webp'; LB.pet.className = 'obj pet';
    LB.flask.className = ''; LB.guide.className = ''; LB.fill.style.setProperty('--e', '100%');
    LB.jars.innerHTML = '';
    ['rain', 'mint', 'star', 'breeze', 'dew'].forEach(function (k, i) {
      var j = el('img', 'jar obj', LB.jars); j.src = '/academy/img/' + ING[k].img + '.webp'; j.alt = ING[k].name; j.dataset.k = k; px(j, JAR_AT[i][0], JAR_AT[i][1], 66);
    });
  }
  function paintRecipe(step) {
    var h = '<h4>' + L(esc(kaGen(D.giver)) + ' რეცეპტი', esc(D.giver) + '’s recipe') + '</h4><ol>';
    RECIPE.forEach(function (k, i) { h += '<li class="' + (i < step ? 'done' : i === step ? 'now' : '') + '">' + (i < step ? esc(ING[k].name) + ' ✓' : esc(ING[k].riddle)) + '</li>'; });
    LB.recipe.innerHTML = h + '</ol>';
  }
  function bubbles(color, n) {
    for (var i = 0; i < (n || 8); i++) { var b = el('i', '', LB.bub); b.style.left = rnd(10, 90) + '%'; b.style.background = color; b.style.animationDelay = rnd(0, 0.5).toFixed(2) + 's'; b.style.width = b.style.height = rnd(6, 14).toFixed(0) + 'px'; setTimeout(function (x) { x.remove(); }.bind(null, b), 2000); }
  }
  STEPS.N06 = function () {
    labSetup(); var step = 0, busy = false; S.brew = 0; save();
    LB.brew.style.setProperty('--c', '#2e3f3c');
    paintRecipe(0);
    talk(L(esc(kaErg(D.giver)) + ' ელექსირის რეცეპტი დაგიტოვა, მაგრამ ინგრედიენტების სახელები არ დაუწერია: მხოლოდ გამოცანები. <em>იპოვე სწორი ქილა და შეეხე მას.</em>', esc(D.giver) + ' left you a potion recipe, but wrote no names: only riddles. <em>Find the right jar and tap it.</em>'));
    setHint(L('წაიკითხე ანთებული გამოცანა რეცეპტში და შეეხე შესაბამის ქილას.', 'Read the glowing riddle on the recipe and tap the matching jar.'));
    var hr;
    function helps() {
      if (hr) hr.clear();
      hr = dockHints({
        lumina: function () { jarEl(RECIPE[step]).classList.add('glowpulse'); },
        revelia: function () { var wrong = Array.prototype.filter.call(LB.jars.children, function (j) { return j.dataset.k !== RECIPE[step] && !j.classList.contains('used'); }); wrong.slice(0, 2).forEach(function (j) { j.classList.add('dim'); }); },
        owl: function () { later(function () { toast(L('ეს <b>' + esc(ING[RECIPE[step]].name) + '</b>-ია.', 'It’s the <b>' + esc(ING[RECIPE[step]].name) + '</b>.')); }, 1500); },
        magic: function () { pick(jarEl(RECIPE[step])); }
      });
    }
    function jarEl(k) { return LB.jars.querySelector('[data-k="' + k + '"]'); }
    Array.prototype.forEach.call(LB.jars.children, function (j) { tapOn(j, function () { pick(j); }); });
    helps();
    function pick(j) {
      if (busy || j.classList.contains('used')) return;
      var k = j.dataset.k;
      if (k !== RECIPE[step]) {
        busy = true; j.classList.add('nope'); bubbles('#7be08a', 12); tone(140, 0, 0.4, 0.1, 'triangle'); tone(95, 0.15, 0.4, 0.08, 'triangle');
        LB.pet.classList.add('green');
        talk(L('ქვაბმა ბუყბუყი დაიწყო და ' + esc(petName()) + ' წამით გამწვანდა! სხვა ქილა სცადე.', 'The cauldron burps and ' + esc(petName()) + ' turns green for a moment! Try another jar.'));
        setTimeout(function () { j.classList.remove('nope'); LB.pet.classList.remove('green'); busy = false; }, 2200);
        return;
      }
      busy = true; Array.prototype.forEach.call(LB.jars.children, function (x) { x.classList.remove('dim', 'glowpulse'); });
      var x0 = parseFloat(j.style.left), y0 = parseFloat(j.style.top), dx = 238 - x0, dy = 520 - y0;
      if (j.animate) j.animate([{ transform: 'none' }, { transform: 'translate(' + dx + 'px,' + (dy - 40) + 'px) rotate(0deg)', offset: 0.45 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(-115deg)', offset: 0.75 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(-115deg)' }], { duration: 1500, easing: 'ease-in-out' });
      later(function () { LB.brew.style.setProperty('--c', ING[k].color); bubbles(ING[k].color, 10); tone(520, 0, 0.3, 0.06); tone(780, 0.1, 0.4, 0.05); }, 1050);
      later(function () {
        j.classList.add('used'); tapOff(j); step++; S.brew = step; save(); paintRecipe(step); busy = false; chime(659 + step * 60);
        if (step >= RECIPE.length) { if (hr) hr.clear(); undock(); go('N07'); }
        else { talk(L('სწორია! შემდეგი გამოცანა რეცეპტშია.', 'Right! The next riddle is on the recipe.')); helps(); }
      }, 1550);
    }
  };

  // ---------- N07 · stir three times, then fill the flask ----------
  STEPS.N07 = function () {
    labSetup(); paintRecipe(RECIPE.length);
    Array.prototype.forEach.call(LB.jars.children, function (j) { if (RECIPE.indexOf(j.dataset.k) >= 0) j.classList.add('used'); });
    LB.brew.style.setProperty('--c', ING[RECIPE[RECIPE.length - 1]].color);
    var turns = 0, lastA = null, done = false, cx = 271, cy = 607;
    LB.guide.className = 'on';
    talk(L('ახლა ქვაბი მოურიე: <em>თითით სამჯერ შემოუარე წრეზე.</em>', 'Now stir the cauldron: <em>trace three circles around it with your finger.</em>'));
    setHint(L('თითი ქვაბზე დაადე და წრიულად ატრიალე.', 'Put a finger on the cauldron and move it in circles.'));
    function ang(e) { var u = toStage(e); return Math.atan2(u[1] - cy, u[0] - cx); }
    LB.guide.onpointerdown = function (e) { e.preventDefault(); lastA = ang(e); try { LB.guide.setPointerCapture(e.pointerId); } catch (x) {} };
    LB.guide.onpointermove = function (e) {
      if (lastA === null || done) return; var a = ang(e), d = a - lastA; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; lastA = a;
      turns += Math.abs(d) / (2 * Math.PI); LB.brew.style.setProperty('--r', (turns * 360).toFixed(0) + 'deg'); LB.guide.style.setProperty('--p', Math.min(1, turns / 3).toFixed(3));
      if (Math.random() < 0.08) bubbles(ING[RECIPE[2]].color, 2);
      if (turns >= 3) stirred();
    };
    LB.guide.onpointerup = LB.guide.onpointercancel = function () { lastA = null; };
    var hr = dockHints({
      lumina: function () { LB.guide.classList.add('pulse'); },
      revelia: function () { turns = Math.max(turns, 1.5); LB.guide.style.setProperty('--p', '0.5'); },
      owl: function () { turns = Math.max(turns, 2.5); LB.guide.style.setProperty('--p', '0.83'); },
      magic: function () { turns = 3; stirred(); }
    });
    function stirred() {
      if (done) return; done = true; hr.clear(); undock(); LB.guide.className = ''; LB.guide.onpointermove = LB.guide.onpointerdown = null;
      LB.brew.classList.add('gold'); bubbles('#ffe9a8', 16); chime(784); later(sparkle, 300);
      later(pour, 900);
    }
    function pour() {
      LB.flask.className = 'in';
      talk(L('ელექსირი მზადაა! <em>დააჭირე ფლაკონს და გააჩერე</em>, სანამ შეივსება.', 'The potion is ready! <em>Press and hold the flask</em> until it’s full.'));
      setHint(L('ფლაკონზე თითი დაადე და არ აუშვა.', 'Keep your finger on the flask.'), function () { fillTo(1); });
      var f = 0, hold = false, raf2 = 0, t1 = performance.now();
      function fillTo(v) { f = v; LB.fill.style.setProperty('--e', (100 - f * 88).toFixed(1) + '%'); if (f >= 1) full(); }
      LB.flask.onpointerdown = function (e) { e.preventDefault(); hold = true; LB.flask.classList.add('pour'); t1 = performance.now(); raf2 = requestAnimationFrame(step); };
      LB.flask.onpointerup = LB.flask.onpointercancel = LB.flask.onpointerleave = function () { hold = false; LB.flask.classList.remove('pour'); };
      function step(now) { if (!hold || f >= 1) return; var dt = (now - t1) / 1000; t1 = now; fillTo(Math.min(1, f + dt / 2.2)); if (Math.random() < 0.3) tone(900 + f * 600, 0, 0.06, 0.015); raf2 = requestAnimationFrame(step); }
      var poured = false;
      function full() { if (poured) return; poured = true; hold = false; LB.flask.onpointerdown = null; LB.flask.classList.remove('pour'); LB.flask.classList.add('glow'); chime(880); later(sparkle, 200); later(function () { go('N08'); }, 1400); }
    }
  };

  // ---------- N08 · the story's second part, two star pieces, the half map ----------
  STEPS.N08 = function () {
    labSetup(); paintRecipe(RECIPE.length); LB.flask.className = 'in glow'; LB.fill.style.setProperty('--e', '12%'); LB.brew.classList.add('gold');
    Array.prototype.forEach.call(LB.jars.children, function (j) { if (RECIPE.indexOf(j.dataset.k) >= 0) j.classList.add('used'); });
    talk(L('ფლაკონში ოქროსფერი შუქი ტრიალებს და სიტყვები ჩნდება…', 'Golden light swirls in the flask, and words begin to appear…'), [{ t: L('წავიკითხო', 'Read it'), fn: story }]);
    setHint(L('დააჭირე „წავიკითხო“.', 'Tap “Read it”.'), story);
    function story() {
      openSheet('<div class="paper"><div class="ink"><h3>' + L('ამბის მეორე ნაწილი', 'The story, part two') + '</h3><p>' + L('„', '“') + esc(D.part2) + L('“', '”') + '</p><p class="sig">— ' + esc(D.giver) + '</p></div></div><div class="sheetActs"><button class="btn small" type="button" data-x>' + L('შემდეგ', 'Next') + '</button></div>');
      addItem('flask');
      sheet.querySelector('[data-x]').onclick = function () { closeSheet(); stars(); };
    }
    function stars() {
      gainStar(4);
      later(function () {
        openSheet('<div class="card"><h3>' + L('ფლაკონის ფსკერზე', 'At the bottom of the flask') + '</h3><div class="item"><img src="/academy/img/map-left.webp" alt=""><div><b>' + L('რუკის ნახევარი', 'Half of a map') + '</b><p>' + L('მარჯვენა ნახევარი ' + esc(kaWith(D.giver)) + 'აა. მესამე ღამეს ერთად დაგჭირდებათ.', 'The right half is with ' + esc(D.giver) + '. You’ll need it together on the third night.') + '</p></div></div>' +
          '<div class="sheetActs"><button class="btn small" type="button" data-x>' + L('ჩანთაში ჩავდებ', 'Put it in my satchel') + '</button></div></div>');
        sheet.querySelector('[data-x]').onclick = function () { closeSheet(); addItem('map'); end(); };
      }, 1600);
    }
    function end() {
      setHint(L('ეს მეორე ღამის ბოლოა.', 'This is the end of night two.'));
      talk(L('დღეს შენ ' + esc(petName()) + ' მოიშინაურე და ' + esc(kaGen(D.giver)) + ' გამოცანები ამოხსენი. ამას ერთი სიტყვა ჰქვია:<span class="big">ვცდი</span>შენი დავიწყებული შელოცვის მეორე სიტყვა. ვარსკვლავის ოთხი ნაწილი უკვე შენთანაა.',
        'Today you won ' + esc(petName()) + '’s trust and solved ' + esc(D.giver) + '’s riddles. There’s a word for that:<span class="big">I try</span>the second word of your forgotten spell. Four pieces of the star are already yours.'),
        [{ t: L('ბუს გავატან', 'Send with the owl'), ghost: true, fn: owlPost }, { t: L('მეორე ღამე დასრულდა', 'Night two is over'), fn: fin2 }]);
    }
    function owlPost() {
      openSheet('<div class="card"><h3>' + L('ბუს ფოსტა', 'Owl post') + '</h3><p>' + L('რას მისწერ ' + esc(D.giver) + 'ს?', 'What will you write to ' + esc(D.giver) + '?') + '</p><div class="chips col">' +
        [L('გამოიცანი, ვინ გახდა ჩემი თანამგზავრი!', 'Guess who my companion is!'), L('შენი გამოცანები ამოვხსენი.', 'I solved your riddles.'), L('დღეს რაღაც გავიგე შენზე.', 'I learned something about you today.')].map(function (t) { return '<button type="button" class="chip">' + esc(t) + '</button>'; }).join('') +
        '</div><p style="opacity:.75;font-size:14px">' + L('ეს დემოა: აქედან ჯერ არაფერი იგზავნება.', 'This is a demo: nothing is sent from here yet.') + '</p><div class="sheetActs"><button class="btn small ghost" type="button" data-x>' + L('დახურვა', 'Close') + '</button></div></div>');
      Array.prototype.forEach.call(sheet.querySelectorAll('.chip'), function (c) { c.onclick = function () { closeSheet(); whoosh(1.2); toast(L('ბუმ წერილი აიღო. (დემო: არაფერი გაგზავნილა.)', 'The owl took your letter. (Demo: nothing was sent.)')); }; });
    }
    function fin2() {
      S.done2 = true; save(); setHint('');
      talk('<small>' + L('მეორე ღამე დასრულდა', 'Night two is over') + '</small>' + L('მესამე ღამე ხვალ, ' + P.nextOpenHour + ':00-ზე გაიხსნება: საიდუმლო ბიბლიოთეკა გელოდება. ხვალამდე, ' + esc(D.guest) + '!', 'Night three opens tomorrow at ' + P.nextOpenHour + ':00: the forbidden library is waiting. Until tomorrow, ' + esc(D.guest) + '!'),
        [{ t: L('დემო თავიდან', 'Restart the demo'), ghost: true, fn: restart }]);
    }
  };

  function keySvg(small) {
    var g = '<linearGradient id="kg' + (small ? 's' : '') + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3d2"/><stop offset=".45" stop-color="#e7c27c"/><stop offset="1" stop-color="#9c6d34"/></linearGradient>', f = 'url(#kg' + (small ? 's' : '') + ')';
    return '<svg viewBox="0 0 68 180" aria-hidden="true"><defs>' + g + '</defs><g fill="' + f + '" stroke="#5e3f1c" stroke-width="1">' +
      '<path d="M34 4c17 0 30 13 30 30S51 64 34 64 4 51 4 34 17 4 34 4zm0 9c-12 0-21 9-21 21s9 21 21 21 21-9 21-21-9-21-21-21z" fill-rule="evenodd"/>' +
      '<path d="M34 0l3 6-3 3-3-3z"/><circle cx="6" cy="34" r="3"/><circle cx="62" cy="34" r="3"/>' +
      '<rect x="30" y="62" width="8" height="98" rx="2"/><rect x="25" y="70" width="18" height="6" rx="3"/><rect x="26" y="80" width="16" height="4" rx="2"/>' +
      '<path d="M38 132h18v8h-8v6h8v8H38z"/><path d="M38 156h12v8H38z"/><path d="M34 160l4 14h-8z"/></g>' +
      '<text x="34" y="40" text-anchor="middle" font-family="Noto Serif Georgian,serif" font-weight="700" font-size="16" fill="#7a4f20">' + esc(D.guestInitial) + '·' + esc(D.giverInitial) + '</text></svg>';
  }

  function restart() { var snd = S.sound, lg = S.lang; S = fresh(); S.sound = snd; S.lang = lg; save(); paintBag(false); location.replace(location.pathname); }

  // keyboard: Enter/Space on stage hotspots
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden && !modal.dataset.lock) closeSheet(); });

  // start
  paintBag(false);
  if (S.house) houseVars();
  if (S.step === 'R03') S.step = S.items.indexOf('frag1') >= 0 ? 'R04' : 'R03';
  if (/[?&]night=2\b/.test(location.search) && S.step.charAt(0) !== 'N') {
    if (!S.house) S.house = 'caeloris';
    ['frag1', 'crest', 'key'].forEach(function (k) { if (S.items.indexOf(k) < 0) S.items.push(k); });
    S.stars = Math.max(S.stars || 0, 2); S.done1 = true; S.step = 'N00'; save(); paintBag(false); houseVars();
  }
  if (S.step === 'N04' && !S.petPos) S.step = 'N03';
  if (!STEPS[S.step]) S.step = 'R00';
  if (S.step === 'R07' && S.qi >= C.questions.length) S.step = 'R08';
  go(S.step);
})();
