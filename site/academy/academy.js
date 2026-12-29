/* The Forgotten Spell · Moonhollow — Night 1 (demo). Vanilla JS, no build step. */
(function () {
  'use strict';
  var C = window.MH, H = C.houses, D = C.demo, P = C.params, ORDER = C.order;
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
  function paintSnd() { sndBtn.classList.toggle('off', !S.sound); sndBtn.setAttribute('aria-label', S.sound ? 'ხმის გამორთვა' : 'ხმის ჩართვა'); }
  sndBtn.onclick = function () { S.sound = !S.sound; save(); paintSnd(); ac(); rainSound(S.sound && cur === 'window'); };
  paintSnd();

  // ---------- scenes ----------
  var cur = null, scenes = { window: $('#sc-window'), mirror: $('#sc-mirror'), hall: $('#sc-hall'), bridge: $('#sc-bridge') };
  var bgs = { window: 'window-bg', mirror: 'mirror-bg', hall: 'hall-bg', bridge: 'bridge-bg' };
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
    var h = '<div class="card"><h3>ჩანთა</h3>';
    if (S.items.indexOf('frag1') >= 0) h += '<div class="item"><img src="/academy/img/paper.webp" alt=""><div><b>პირველი ფრაგმენტი</b><p>„' + esc(D.part1) + '“</p></div></div>';
    if (S.items.indexOf('crest') >= 0 && S.house) h += '<div class="item"><img src="/academy/img/crest-' + S.house + '.webp" alt=""><div><b>' + H[S.house].name + '</b><p>' + esc(H[S.house].strength) + ' · ' + esc(H[S.house].magic) + '</p></div></div>';
    if (S.items.indexOf('key') >= 0) h += '<div class="item"><span style="width:46px;height:70px;display:block;flex:none">' + keySvg(true) + '</span><div><b>ძველი გასაღები</b><p>ზედ ამოტვიფრულია ' + esc(D.guestInitial) + ' და ' + esc(D.giverInitial) + '. მეორე ღამის კარს გააღებს.</p></div></div>';
    h += '<div class="sheetActs"><button class="btn small" type="button" data-x>დახურვა</button></div></div>';
    openSheet(h);
  };
  function openSheet(html) { sheet.innerHTML = html; modal.hidden = false; var x = sheet.querySelector('[data-x]'); if (x) x.onclick = closeSheet; var f = sheet.querySelector('button'); if (f) f.focus(); }
  function closeSheet() { modal.hidden = true; sheet.innerHTML = ''; }
  modal.addEventListener('click', function (e) { if (e.target === modal && !modal.dataset.lock) closeSheet(); });

  // ---------- help ----------
  var hint = { text: '', assist: null, shown: 0 };
  function setHint(text, assist) { hint = { text: text, assist: assist || null, shown: 0 }; }
  $('#help').onclick = function () {
    ac();
    if (!hint.text) { toast('აქ ყველაფერი შენს ტემპზეა. ქვემოთ წერია, რა გააკეთო.'); return; }
    hint.shown++;
    toast(esc(hint.text), hint.assist && hint.shown >= 1 ? { t: 'დამეხმარე', fn: hint.assist } : null);
  };

  // ---------- the steps ----------
  var STEPS = {};
  function go(id) { clearTimers(); hideToast(); S.step = id; save(); STEPS[id](); }

  STEPS.R00 = function () {
    scene('window'); windowState('closed'); setHint('დააჭირე „ვნახოთ“.');
    talk('<span class="brand">Moonhollow</span>' + esc(D.guest) + ', გამარჯობა! შენთვის წერილი მოფრინავს.', [{ t: 'ვნახოთ', fn: function () { ac(); rainSound(true); go('R01'); } }]);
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
      talk('უი! ბუ პირდაპირ ფანჯარას შეასკდა…');
      later(knocks, 1300);
    }
    var asked = false;
    function knocks() {
      knock(); [0, 420, 840].forEach(function (d) { later(function () { shake('tick'); }, d); });
      if (!asked) {
        asked = true;
        later(function () {
          talk('ცოტა თავბრუ ეხვევა, მაგრამ ფანჯარაზე მაინც აკაკუნებს. <em>შეეხე ფანჯარას და შემოუშვი.</em>');
          setHint('შეეხე ფანჯარას, რომ ბუ შემოუშვა.', openWin);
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
    talk('ბუ ცოტა დაიბნა: გზა აერია და წერილმა რამდენიმე წლით დაიგვიანა. <em>გატეხე ბეჭედი</em> და ნახე, რა მოგიტანა.');
    setHint('შეეხე წითელ ბეჭედს კონვერტზე.', breakSeal);
    tapOn(W.wax, breakSeal); W.wax.classList.add('glowpulse');
    function breakSeal() {
      tapOff(W.wax); crack();
      W.wax.classList.remove('in'); W.waxL.classList.add('vis'); W.waxR.classList.add('vis');
      void W.waxL.offsetWidth; W.waxL.classList.replace('vis', 'fly'); W.waxR.classList.replace('vis', 'fly');
      later(function () { W.sealed.classList.remove('in'); W.open.style.opacity = 1; tone(520, 0, 0.4, 0.05, 'triangle'); }, 500);
      later(function () {
        talk('შიგნით წერილია. ამოიღე და წაიკითხე.', [{ t: 'წავიკითხო', fn: function () { go('R03'); } }]);
      }, 1300);
    }
  };

  STEPS.R03 = function () {
    scene('window'); windowState('opened'); talk('');
    setHint('თითი გადაუსვი მტვერს. ან დააჭირე „გამოაჩინე“.', reveal);
    modal.dataset.lock = '1';
    openSheet('<div class="paper"><img class="crest" src="/academy/img/star.webp" alt=""><h3>Moonhollow</h3>' +
      '<p>' + esc(D.guest) + ', გამარჯობა!</p><p>ეს წერილი დიდი ხნის წინ უნდა მოგსვლოდა, მაგრამ ჩვენმა ბუმ გზა აერია. ბოდიში!</p>' +
      '<p>ჩვენს აკადემიაში ვინახავთ პატარა წამებს, როცა ვიღაცამ სხვის ცხოვრებაში რაღაც კარგი შეცვალა და თვითონ ვერც შეამჩნია. ერთი ასეთი წამი შენია. მტვერი გადაწმინდე და ნახე:</p>' +
      '<div class="frag" id="frag">„' + esc(D.part1) + '“<canvas id="dust"></canvas></div>' +
      '<div class="sig">ვინ დაწერა? ჯერ საიდუმლოა.</div></div>' +
      '<div class="sheetActs" id="paperActs"><button class="btn small ghost" type="button" id="revealBtn">გამოაჩინე</button></div>');
    say.innerHTML = 'თითი გადაუსვი მტვერს.';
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
      $('#paperActs').innerHTML = '<button class="btn" type="button" id="goOn">გაგრძელება</button>';
      say.innerHTML = 'ეს ამბავი ჩანთაში შევინახე. ზედა კუთხეში იპოვი.';
      $('#goOn').onclick = function () { delete modal.dataset.lock; closeSheet(); go('R04'); };
      $('#goOn').focus();
    }
  };

  STEPS.R04 = function () {
    scene('window'); windowState('opened');
    talk('ახლა ერთი უცნაური თხოვნა: <em>ჩააქრე სანთელი.</em> ზოგი რამ მხოლოდ სიბნელეში ჩანს.');
    setHint('შეეხე სანთლის ალს.', blowOut);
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
    talk('სიბნელეში სარკე გამოჩნდა. მინაზე ვიღაცის ოქროსფერი თითის ანაბეჭდია. <em>დაადე შენი თითი</em> და ცოტა ხანს გააჩერე.', [{ t: 'გააღვიძე სარკე', ghost: true, small: true, fn: wake }]);
    setHint('დაადე თითი სარკეს და გააჩერე, სანამ ოქროს ხაზები არ აივსება.', wake);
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
    M.q.innerHTML = 'გამარჯობა, ' + esc(D.guest) + '. მე ცოცხალი სარკე ვარ. მოდი, ცოტა გავიცნოთ ერთმანეთი.'; M.q.className = 'on';
    setHint('სარკე 10 მოკლე სიტუაციას გაჩვენებს. ყველაზე სწორი პასუხი გულწრფელია.');
    talk('10 პატარა სიტუაციას გაჩვენებ. გაიხსენე ბოლო ერთი თვე და მითხარი, <em>რამდენად ხშირად მოქცეულხარ ასე</em>. სწორი და არასწორი პასუხი არ არსებობს.<br><small style="margin-top:8px;letter-spacing:0">პასუხებს მხოლოდ შენ ხედავ. არავის ვუგზავნი და ფანჯრის დახურვისას ვივიწყებ.</small>',
      [{ t: 'დავიწყოთ', fn: function () { S.qi = 0; go('R07'); } }, { t: 'სახლს თვითონ ავირჩევ', ghost: true, fn: function () { S.direct = true; go('R08'); } }]);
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
    setHint('აირჩიე, რამდენად ხშირად მოიქეცი ასე. თუ ასეთი შემთხვევა არ გქონია, დააჭირე „' + C.skipLabel + '“.');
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
    if (i > 0) { var bk = el('button', 'btn small ghost', r2); bk.type = 'button'; bk.textContent = '← უკან'; bk.onclick = function () { S.qi--; save(); ask(); }; }
    var sk = el('button', 'btn small ghost', r2); sk.type = 'button'; sk.textContent = C.skipLabel; sk.onclick = function () { answer(null); };
    panel.classList.remove('empty');
  }
  function answer(v) {
    var i = S.qi;
    if (i in S.ans && S.ans[i] !== v) S.changed = true;
    S.ans[i] = v; S.qi++; save();
    M.glass.classList.remove('ripple'); void M.glass.offsetWidth; M.glass.classList.add('ripple');
    tone(440 + (v == null ? 0 : v * 110), 0, 0.9, 0.07);
    if (S.qi === 5) { chime(523); toast('ნახევარი გავიარეთ! სარკე უფრო ღრმად იხედება.'); }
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
      if (r.mode === 'direct') html = 'აირჩიე, რომელ კარს გააღებ. ყველა გზა კარგია.';
      else if (r.mode === 'free') html = 'შენს პასუხებში ყველა გზა თითქმის თანაბრად ჩანს. ამიტომ დღეს შენ აირჩიე, რომელ მაგიას მოსინჯავ.';
      else html = 'აი, რა დავინახე შენს პასუხებში. ' + (r.candidates.length > 1 ? 'რამდენიმე კარი განათდა.' : 'ერთი კარი განათდა.') + ' <em>შეეხე გერბს</em> და გაიგე მეტი.';
      if (S.changed && r.mode !== 'direct') html += '<br><small style="margin-top:6px;letter-spacing:0">ერთ კითხვას დაუბრუნდი და პასუხი შეცვალე. ესეც შევამჩნიე.</small>';
      var b = [];
      if (!showAll) b.push({ t: 'სხვა კარიც მაჩვენე', ghost: true, small: true, fn: function () { showAll = true; draw(); } });
      if (r.mode !== 'direct') b.push({ t: 'ჩემი პასუხები', ghost: true, small: true, fn: means });
      talk(html, b);
    }
    function means() {
      var t = '<b>შენი საშუალოები (0–4)</b><br>' + ORDER.map(function (h) { return H[h].name + ': ' + (r.mean[h] == null ? 'არასაკმარისი პასუხი' : r.mean[h].toFixed(2)); }).join('<br>') + '<br><small>ეს ციფრები მხოლოდ შენ ჩანს.</small>';
      toast(t);
    }
    function pick(h) {
      picked = h; draw(); chime(700);
      var x = H[h], q = quoteFor(h), html = '<small>' + x.name + '</small><b>' + esc(x.strength) + '</b>: ' + esc(x.behavior) + '.';
      if (q && S.suggested.indexOf(h) >= 0) html += '<br>ეს შენ თვითონ მითხარი: „' + esc(q) + '“';
      else if (S.suggested.length && S.suggested.indexOf(h) < 0) html += '<br>შენ აირჩიე ' + x.name + '.';
      talk(html, [{ t: 'ეს ჩემი კარია', fn: function () { S.house = h; save(); go('R09'); } }, { t: 'უკან', ghost: true, small: true, fn: function () { picked = null; draw(); intro(); } }]);
    }
    setHint('შეეხე გერბს, წაიკითხე და აირჩიე შენი კარი. ნებისმიერი სახლის არჩევა შეგიძლია.');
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
        talk('<small>' + x.name + '</small>ესაა შენი სახლი! აქ შენი მაგია ცხოვრობს: <em>' + esc(x.magic) + '</em>. შეეხე რუნას, რომ გაიღვიძოს.');
        setHint('შეეხე მანათობელ ნიშანს იატაკზე.', fire);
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
      talk('<em>' + esc(x.done) + '</em>' + (helped ? '<br><small style="margin-top:6px;letter-spacing:0">დახმარებითაც ითვლება. ეს შენი გზაა.</small>' : ''));
      later(function () { addItem('crest'); toast('<img src="/academy/img/crest-' + h + '.webp" alt="" style="width:34px;vertical-align:middle"> გერბი ჩანთაშია.'); }, 1200);
      later(function () { go('R11'); }, 3600);
    };
  };

  function spark(x, y) { var s = el('div', '', mech, { position: 'absolute', left: (x - 30) + 'px', top: (y - 30) + 'px', width: '60px', height: '60px', borderRadius: '50%', background: 'radial-gradient(circle,rgba(255,235,180,.95),rgba(255,180,80,0) 65%)', transition: 'opacity .9s, transform .9s', pointerEvents: 'none' }); requestAnimationFrame(function () { s.style.transform = 'scale(2.2)'; s.style.opacity = 0; }); setTimeout(function () { s.remove(); }, 1000); }
  function gapCatcher(fn) { var g = el('div', 'hit', null, { left: '110px', top: '455px', width: '320px', height: '110px', borderRadius: '20px' }); mech.insertBefore(g, mech.firstChild); g.onclick = function () { ac(); fn(); }; return g; }

  var MECH = {
    ignivar: function () {
      var pos = [[120, 440], [222, 432], [324, 440]], k = 0, api = {};
      gapCatcher(function () { api.fail('ჯერ უახლოესი ფილა. ყოველი ნაბიჯი შემდეგს გამოაჩენს.'); });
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
        if (k < tiles.length) { tiles[k].style.opacity = 1; talk('ფილა აინთო. ახლა შემდეგი გამოჩნდა.'); }
        else { later(function () { bwhole.classList.add('in'); tiles.forEach(function (t) { t.style.opacity = 0; }); }, 500); api.win(api.helped); }
      }
      api.hint = 'შეეხე ყველაზე ახლო, ვარსკვლავიან ფილას. მერე შემდეგს.';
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
        if (!r.frozen) { r.frozen = true; chime(r.ok ? 880 : 830); r.p.setAttribute('fill', 'rgba(255,255,255,.98)'); talk(R.every(function (z) { return z.frozen; }) ? 'ორივე გაჩერდა. <em>რომელი ემთხვევა რუკას?</em> შეეხე მას.' : 'ერთი გაჩერდა. ახლა მეორეც.'); return; }
        if (r.ok) { alive = false; R.forEach(function (z) { z.g.style.transition = 'opacity .8s'; z.g.style.opacity = 0; }); later(function () { bwhole.classList.add('in'); }, 300); api.win(api.helped); }
        else api.fail('ეს ანარეკლი სარკისებურადაა შებრუნებული. შეადარე რუკაზე დახატულ მთვარეს.');
      }
      gapCatcher(function () { api.fail('ჯერ ნისლში მოძრავ ანარეკლებს შეეხე, რომ გაჩერდნენ.'); });
      api.hint = 'შეეხე ორივე მოძრავ ანარეკლს, რომ გაჩერდნენ. მერე აირჩიე ის, რომელიც რუკის მთვარეს ჰგავს.';
      api.highlight = function () { R[0].p.setAttribute('style', 'filter:drop-shadow(0 0 14px #fff)'); };
      api.assist = function () { api.helped = true; R.forEach(function (z) { z.frozen = true; }); R[0].p.setAttribute('fill', '#fff'); talk('ორივე გაჩერდა. ზედა ემთხვევა რუკას. შეეხე მას.'); api.highlight(); };
      return api;
    },

    verdantis: function () {
      var api = {}, trust = false;
      var cr = el('img', 'creature', mech); cr.src = '/academy/img/shy-creature-hidden.webp'; cr.alt = ''; px(cr, 420, 446); cr.style.cursor = 'pointer';
      cr.onclick = function (e) {
        e.stopPropagation(); ac();
        if (trust) return;
        cr.classList.remove('shake'); void cr.offsetWidth; cr.classList.add('shake');
        api.fail('ის კიდევ უფრო შეშინდა და დაიმალა. იქნებ ახლა სივრცე სჭირდება?');
        acts.innerHTML = ''; addSpace();
      };
      function addSpace() { var b = el('button', 'btn', acts); b.type = 'button'; b.textContent = 'სივრცე მივცე და დაველოდო'; b.onclick = function () { ac(); give(); }; }
      later(addSpace, 600);
      var spots = [];
      function give() {
        if (trust) return; trust = true; acts.innerHTML = ''; talk('უკან დაიხიე და დაელოდე…');
        later(function () { cr.src = '/academy/img/shy-creature-trusting.webp'; px(cr, 420, 446); sparkle(); talk('არსებამ გაგიღიმა და ნიშანი დაგიტოვა. <em>იპოვე მისი თათის კვალი.</em>'); showSpots(); }, 1700);
      }
      var PS = [[452, 500], [458, 552], [450, 604]], right = 0;
      function showSpots() {
        PS.forEach(function (p, i) {
          var s = el('div', 'spot', mech); px(s, p[0], p[1]); spots.push(s);
          if (i === right) s.innerHTML = '<svg viewBox="0 0 30 30" style="width:30px;height:30px"><g fill="#dff5d8"><ellipse cx="15" cy="19" rx="5.5" ry="4.5"/><circle cx="9" cy="12" r="2.3"/><circle cx="13.5" cy="9.5" r="2.3"/><circle cx="18" cy="10" r="2.3"/><circle cx="21.5" cy="13" r="2.1"/></g></svg>';
          s.onclick = function (e) { e.stopPropagation(); ac(); if (i === right) grow(); else api.fail('აქ მისი ნიშანი არ არის. დააკვირდი, სად დატოვა თათის კვალი.'); };
        });
      }
      function grow() { spots.forEach(function (s) { s.remove(); }); roots.classList.add('grow'); whoosh(2); api.win(api.helped); }
      gapCatcher(function () { api.fail(trust ? 'ფესვები იქიდან გაიზრდება, სადაც არსებამ ნიშანი დატოვა.' : 'არსება ჯერ არ გენდობა. ხიდი მისი ნდობის გარეშე არ გაიდება.'); });
      api.hint = 'ნუ მიუახლოვდები. მიეცი სივრცე, მერე იპოვე მისი თათის კვალი მეორე ნაპირზე.';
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
      var ring = el('div', 'ring', mech); ring.title = 'სიჩუმის წრე'; ring.classList.add('glowpulse');
      ring.onclick = function (e) {
        e.stopPropagation(); ac(); if (quiet) return; quiet = true; ring.classList.add('go'); whoosh(1.6); tone(196, 0, 2, 0.06);
        paths.forEach(function (o) { if (o.extra) { o.gone = true; o.g.style.transition = 'opacity 1s'; o.g.style.opacity = 0; o.g.style.pointerEvents = 'none'; } });
        talk('სიჩუმეში ორი შუქი ისევ ციმციმებს, ერთი კი უძრავია. <em>ჩააქრე მოციმციმეები.</em>');
      };
      function tapP(o) {
        if (!quiet) { api.fail('შუქები ძალიან ირევა. ჯერ სიჩუმის წრე ჩართე.'); return; }
        if (o.gone) return;
        if (!o.steady) { o.gone = true; o.g.style.transition = 'opacity .6s'; o.g.style.opacity = 0; o.g.style.pointerEvents = 'none'; tone(330, 0, 0.6, 0.06);
          if (paths.every(function (z) { return z.steady || z.gone; })) talk('დარჩა მხოლოდ უძრავი კვალი. <em>შეეხე მას.</em>');
          return; }
        if (paths.some(function (z) { return !z.steady && !z.gone; })) { api.fail('ჯერ ზედმეტი შუქი ჩააქრე. მერე უძრავ კვალს შეეხე.'); return; }
        alive = false; o.p.setAttribute('stroke-width', 6); later(function () { o.g.style.transition = 'opacity 1s'; o.g.style.opacity = 0; bwhole.classList.add('in'); }, 400); api.win(api.helped);
      }
      gapCatcher(function () { api.fail(quiet ? 'შეეხე თვითონ შუქის ბილიკებს.' : 'ჯერ სიჩუმის წრე ჩართე: ის ქვემოთ ანათებს.'); });
      api.hint = 'ჯერ ქვემოთ მანათობელ წრეს შეეხე. მერე ჩააქრე მოციმციმე ბილიკები და ბოლოს შეეხე უძრავს.';
      api.highlight = function () { if (!quiet) ring.classList.add('glowpulse'); else paths.forEach(function (o) { if (!o.gone && !o.steady) o.p.setAttribute('stroke', '#fff'); }); };
      api.assist = function () { api.helped = true; if (!quiet) ring.onclick({ stopPropagation: function () {} }); later(function () { paths.forEach(function (o) { if (!o.steady && !o.gone) tapP(o); }); talk('დარჩა მხოლოდ უძრავი კვალი. <em>შეეხე მას.</em>'); }, 900); };
      return api;
    },

    aurelia: function () {
      var api = {}, ph = 0;
      var m = el('img', 'crescent', mech); m.src = '/academy/img/crescent.webp'; m.alt = ''; px(m, 330, 120, 150); m.style.transform = 'rotate(180deg)'; m.style.cursor = 'pointer';
      m.classList.add('glowpulse');
      m.onclick = function (e) {
        e.stopPropagation(); ac();
        if (ph === 0) { ph = 1; m.classList.remove('glowpulse'); px(m, 190, 400, 160); whoosh(1); talk('მთვარე ხელში გაქვს. მაგრამ ასე გადაბრუნებული რას დაიჭერს? <em>შეეხე, რომ მოატრიალო.</em>'); }
        else if (ph === 1) { ph = 2; m.style.transform = 'rotate(0deg)'; chime(660); talk('ახლა ნავს ჰგავს! <em>დასვი ხევზე.</em>'); }
      };
      gapCatcher(function () {
        if (ph === 0) api.fail('ხიდი აღარ არის. შეხედე ცას: იქნებ რამე სხვა დანიშნულებით გამოიყენო?');
        else if (ph === 1) api.fail('ასე გადაბრუნებული ვერაფერს დაიჭერს. ჯერ მოატრიალე.');
        else place();
      });
      function place() { ph = 3; px(m, 106, 470, 327); whoosh(1.2); later(function () { api.win(api.helped); }, 600); }
      api.hint = 'შეეხე ნახევარმთვარეს ცაზე, მერე მოატრიალე და დასვი ხევზე.';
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
    setHint('ეს პირველი ღამის ბოლოა.');
    talk('დღეს შენ ' + esc(x.recap.charAt(0).toLowerCase() + x.recap.slice(1)) + ' ამას ერთი სიტყვა ჰქვია:<span class="big">ვამჩნევ</span>ეს შენი დავიწყებული შელოცვის პირველი სიტყვაა.', [{ t: 'შემდეგ', fn: function () { end(); } }]);
    function end() {
      if (S.items.indexOf('key') >= 0) { taken(); return; }
      keyEl.classList.add('in'); tone(330, 0, 0.5, 0.06); later(sparkle, 900);
      talk('ხიდის ქვეშ რაღაც ბრწყინავს… ძველი გასაღებია! <em>აიღე.</em>');
      setHint('შეეხე გასაღებს, რომ ჩანთაში ჩადო.', take);
      later(function () { tapOn(keyEl, take); }, 1200);
    }
    function take() {
      tapOff(keyEl); keyEl.classList.add('take'); px(keyEl, 10, -40); whoosh(0.8);
      later(function () { addItem('key'); taken(); }, 1000);
    }
    function taken() {
      setHint('გასაღები ჩანთაშია. მეორე ღამის კარს ის გააღებს.');
      talk('გასაღებზე ორი ასოა ამოტვიფრული: <em>' + esc(D.guestInitial) + '</em> და <em>' + esc(D.giverInitial) + '</em>. რომელ კარს გააღებს, ხვალ გაიგებ.<br>მეორე ღამე ხვალ, ' + P.nextOpenHour + ':00-ზე გაიხსნება.',
        [{ t: 'ბუს გავატან', ghost: true, fn: owl }, { t: 'პირველი ღამე დასრულდა', fn: fin }]);
    }
    function owl() {
      openSheet('<div class="card"><h3>ბუს ფოსტა</h3><p>' + esc(D.giver) + ' მიიღებს მხოლოდ იმას, რასაც შენ აირჩევ.</p>' +
        '<div class="item"><img src="/academy/img/crest-' + S.house + '.webp" alt=""><div><b>„' + esc(D.guest) + ' ხიდზე გადავიდა.“</b><p>სახლი: ' + x.name + '</p></div></div>' +
        '<p style="opacity:.75;font-size:14px">ეს დემოა: აქედან ჯერ არაფერი იგზავნება.</p>' +
        '<div class="sheetActs"><button class="btn small ghost" type="button" data-x>ჩემთვის დავტოვებ</button><button class="btn small" type="button" id="owlOk">ვაჩვენო, როგორ გაფრინდება</button></div></div>');
      $('#owlOk').onclick = function () { closeSheet(); whoosh(1.2); toast('ბუმ წერილი აიღო. (დემო: არაფერი გაგზავნილა.)'); };
    }
    function fin() {
      S.done1 = true; save(); setHint('');
      talk('<small>პირველი ღამე დასრულდა</small>პირველი სიტყვა უკვე შენია. ხვალამდე, ' + esc(D.guest) + '!', [{ t: 'დემო თავიდან', ghost: true, fn: restart }]);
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

  function restart() { var snd = S.sound; S = fresh(); S.sound = snd; save(); paintBag(false); location.replace(location.pathname); }

  // keyboard: Enter/Space on stage hotspots
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden && !modal.dataset.lock) closeSheet(); });

  // start
  paintBag(false);
  if (S.house) houseVars();
  if (S.step === 'R03') S.step = S.items.indexOf('frag1') >= 0 ? 'R04' : 'R03';
  if (!STEPS[S.step]) S.step = 'R00';
  if (S.step === 'R07' && S.qi >= C.questions.length) S.step = 'R08';
  go(S.step);
})();
