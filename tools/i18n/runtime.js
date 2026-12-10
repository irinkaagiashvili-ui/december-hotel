/*I18N-START*/
(function () {
  var ED = 'en'; try { var _o = JSON.parse(localStorage.getItem('tdh_order') || 'null'); ED = localStorage.getItem('tdh_ed') || (_o && _o.ready && _o.lang) || 'en'; } catch (e) {}
  window.__ED = ED;
  window.__setED = function (v) { try { localStorage.setItem('tdh_ed', v); } catch (e) {} window.__ED = v; if (window.__relang) window.__relang(v); var pb = document.getElementById('tdh-ed'); if (pb) pb.textContent = v === 'en' ? 'EN · ქართ' : 'ქართ · EN'; };
  function onReady(f) { if (document.body) f(); else document.addEventListener('DOMContentLoaded', f); }
  onReady(function () {
    if (document.getElementById('tdh-ed')) return;
    var b = document.createElement('button'); b.id = 'tdh-ed';
    b.textContent = ED === 'en' ? 'EN · ქართ' : 'ქართ · EN';
    b.setAttribute('style', 'position:fixed;top:12px;right:12px;z-index:2147483000;min-height:32px;padding:0 12px;border-radius:999px;background:rgba(10,8,20,.7);border:1px dashed rgba(226,196,138,.6);color:#f3d79a;font:600 12px system-ui,sans-serif;cursor:pointer');
    b.onclick = function (e) { e.stopPropagation(); window.__setED(window.__ED === 'en' ? 'ka' : 'en'); };
    document.body.appendChild(b);
  });

  /* ---------- UI kit ---------- */
  var DAY = __DAY__; window.__EV = DAY;
  var CLEAN = false, MUTE = false; try { CLEAN = localStorage.getItem('tdh_clean') === '1'; MUTE = localStorage.getItem('tdh_mute') === '1'; } catch (e) {}
  var oc = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (t) {
    if (t && typeof AudioDestinationNode !== 'undefined' && t instanceof AudioDestinationNode) {
      var c = t.context; if (!c.__m) { c.__m = c.createGain(); oc.call(c.__m, t); c.__m.gain.value = MUTE ? 0 : 1; (window.__ctxs = window.__ctxs || []).push(c); }
      var a = Array.prototype.slice.call(arguments); a[0] = c.__m; return oc.apply(this, a);
    }
    return oc.apply(this, arguments);
  };
  var op = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { if (MUTE) this.muted = true; return op.apply(this, arguments); };
  function setMute(m) { MUTE = m; try { localStorage.setItem('tdh_mute', m ? '1' : '0'); } catch (e) {} (window.__ctxs || []).forEach(function (c) { try { c.__m.gain.setTargetAtTime(m ? 0 : 1, c.currentTime, 0.05); } catch (e) {} }); document.querySelectorAll('video,audio').forEach(function (v) { if (m) v.muted = true; else if (!v.hasAttribute('muted')) v.muted = false; }); }
  var bellCtx = null;
  function bell() {
    if (MUTE) return; try {
      bellCtx = bellCtx || new (window.AudioContext || window.webkitAudioContext)(); var c = bellCtx, t = c.currentTime + 0.01, out = c.createGain(); out.gain.value = 0.07; out.connect(c.destination);
      [[1, 1], [2.76, 0.45], [5.4, 0.25], [8.93, 0.12]].forEach(function (p) { var o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = 1318 * p[0]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p[1], t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1 / p[0] + 0.25); o.connect(g); g.connect(out); o.start(t); o.stop(t + 1.5); });
    } catch (e) {}
  }
  if (navigator.vibrate) {} 
  var CSS = ''
  + '.cardIn{background:linear-gradient(180deg,rgba(44,12,22,.94),rgba(20,6,12,.96))!important;border:1px solid rgba(226,196,138,.62)!important;box-shadow:0 0 0 4px rgba(16,5,10,.55),0 0 0 5px rgba(226,196,138,.22),0 22px 48px rgba(0,0,0,.6)!important;border-radius:20px!important;padding:22px 20px 18px!important;text-align:center;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}'
  + '.cardIn::before{content:"✦";position:absolute;top:-12px;left:50%;width:24px;height:24px;margin-left:-12px;border-radius:50%;background:#1c070e;border:1px solid rgba(226,196,138,.7);color:#e9c983;font-size:11px;line-height:22px;text-align:center;box-shadow:0 0 12px rgba(255,200,120,.35)}'
  + '.cardIn>span:first-child,.cardIn>sc-if:first-child>span,.cardIn span[style^="font-size: 13px; color: #e2c48a"]{font-family:"Noto Serif Georgian",Georgia,serif!important;font-size:12px!important;letter-spacing:.12em;color:#c9a462!important;text-transform:uppercase}'
  + '.cardIn span[style*="font-size: 13px; color: #e2c48a"]::before,.cardIn span[style*="font-size: 13px; color: #e2c48a"]::after{content:"";display:inline-block;width:20px;height:1px;background:currentColor;opacity:.55;vertical-align:middle;margin:0 10px}'
  + '.cardIn span[style*="font-size: 19px"],.cardIn span[style*="font-size: 18px"],.cardIn span[style*="font-size: 20px"]{font-size:20px!important;line-height:1.35!important;color:#f8e5b8!important;text-shadow:0 0 18px rgba(255,196,110,.22)}'
  + '.cardIn span[style*="font-size: 14px"]{color:#e6d6cc!important;line-height:1.55!important}'
  + 'button[style*="background: #e2c48a"],button[style*="background:#e2c48a"],a[style*="background: #e2c48a"]{background:linear-gradient(180deg,#f6e2ab 0%,#e0bc72 45%,#bf9246 100%)!important;color:#2a1018!important;border:1px solid #f9ebc2!important;border-radius:14px!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.65),inset 0 -2px 5px rgba(100,60,15,.35),0 6px 16px rgba(0,0,0,.45),0 0 18px rgba(255,200,120,.18)!important;letter-spacing:.02em;min-height:50px!important;transition:transform .12s ease,filter .12s ease;text-shadow:0 1px 0 rgba(255,240,210,.5)}'
  + 'button[style*="background: transparent"][style*="226, 196, 138"],button[style*="background: rgba(0, 0, 0, 0)"][style*="226, 196, 138"]{border:1px solid rgba(226,196,138,.6)!important;color:#f3d79a!important;border-radius:14px!important;background:rgba(20,6,12,.35)!important}'
  + 'button:active{transform:scale(.97);filter:brightness(1.08)}button{-webkit-tap-highlight-color:transparent}'
  + '#tdh-bar{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147482990;pointer-events:none;font:600 11px "Noto Serif Georgian",Georgia,serif;letter-spacing:.16em;color:rgba(243,215,154,.92);text-shadow:0 1px 6px rgba(0,0,0,.85);white-space:nowrap}'
  + '#tdh-snd{position:fixed;top:10px;right:10px;z-index:2147483001;width:34px;height:34px;border-radius:50%;border:1px solid rgba(226,196,138,.55);background:rgba(16,6,10,.55);color:#f3d79a;font:14px system-ui;display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}'
  + '#tdh-ed{right:52px!important;top:11px!important}'
  + 'button[style*="dashed rgba(255, 255, 255, 0.4)"]{top:52px!important}'
  + 'html.tdh-clean #tdh-ed,html.tdh-clean button[style*="dashed rgba(255, 255, 255, 0.4)"]{display:none!important}';
  if (DAY) { try { var sn = JSON.parse(localStorage.getItem('tdh_seen') || '[]'); if (sn.indexOf(+DAY) < 0) { sn.push(+DAY); localStorage.setItem('tdh_seen', JSON.stringify(sn)); } } catch (e) {} }
  function ui() {
    if (document.getElementById('tdh-css')) return;
    var st = document.createElement('style'); st.id = 'tdh-css'; st.textContent = CSS; document.head.appendChild(st);
    if (CLEAN) document.documentElement.classList.add('tdh-clean');
    if (DAY) { var bar = document.createElement('div'); bar.id = 'tdh-bar'; bar.textContent = (ED === 'en' ? 'EVENING ' : 'საღამო ') + DAY + ' / 7'; document.body.appendChild(bar);
      var taps = 0, tt = 0; bar.style.pointerEvents = 'auto'; bar.addEventListener('click', function () { var n = Date.now(); taps = n - tt < 500 ? taps + 1 : 1; tt = n; if (taps >= 4) { taps = 0; CLEAN = !CLEAN; try { localStorage.setItem('tdh_clean', CLEAN ? '1' : '0'); } catch (e) {} document.documentElement.classList.toggle('tdh-clean', CLEAN); } }); }
    var sb = document.createElement('button'); sb.id = 'tdh-snd'; sb.setAttribute('aria-label', 'sound'); var ic = function () { sb.textContent = MUTE ? '🔇' : '♪'; }; ic();
    sb.onclick = function (e) { e.stopPropagation(); setMute(!MUTE); ic(); }; document.body.appendChild(sb);
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.cardIn button'); if (b) { bell(); if (navigator.vibrate) try { navigator.vibrate(8); } catch (x) {} } }, true);
  }
  onReady(ui);
  // ---- buyer order (prototype: saved by the order form in this browser; real site: loaded by the guest link) ----
  var O = null; try { O = JSON.parse(localStorage.getItem('tdh_order') || 'null'); } catch (e) {}
  if (O && !O.ready) O = null;
  window.__O = O;
  window.__media = function (ref) { return new Promise(function (res) { if (!ref || String(ref).indexOf('idb:') !== 0) return res(ref || null); try { var rq = indexedDB.open('tdh', 1); rq.onupgradeneeded = function () { rq.result.createObjectStore('m'); }; rq.onsuccess = function () { try { var g = rq.result.transaction('m', 'readonly').objectStore('m').get(String(ref).slice(4)); g.onsuccess = function () { res(g.result ? URL.createObjectURL(g.result) : null); }; g.onerror = function () { res(null); }; } catch (e) { res(null); } }; rq.onerror = function () { res(null); }; } catch (e) { res(null); } }); };
  var GN = O && O.guest ? String(O.guest).trim() : '', FN = O && O.from ? String(O.from).trim() : '';
  var GE = /[Ⴀ-ჿ]/, GL = 'Ⴀ-ჿ';
  var SUF = '(ს|სთვის|სგან|მ|ზე|სა|სი|ო)?';
  var RGN = new RegExp('(^|[^' + GL + '])ანა' + SUF + '(?![' + GL + '])', 'g'), RFN = new RegExp('(^|[^' + GL + '])ნინო' + SUF + '(?![' + GL + '])', 'g');
  function pnKA(s) { if (typeof s !== 'string') return s; if (GN && s.indexOf('ანა') >= 0) s = s.replace(RGN, function (m, p, x) { return p + GN + (x || ''); }); if (FN && s.indexOf('ნინო') >= 0) s = s.replace(RFN, function (m, p, x) { return p + FN + (x || ''); }); return s; }
  function pnEN(s) { if (typeof s !== 'string') return s; if (GN) s = s.replace(/\bAnn?a\b/g, GN); if (FN) s = s.replace(/\bNino\b/g, FN); return s; }
  var LIVE = ED;
  var D = __DICT__;
  var NAMES = { 'ანა': 'Anna', 'ნინო': 'Nino' };
  var KEYS = Object.keys(D).sort(function (a, b) { return b.length - a.length; });
  var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  var RX = {}; KEYS.forEach(function (k) { if (k.length < 6) RX[k] = new RegExp('(^|[^' + GL + '])' + esc(k) + '(?![' + GL + '])', 'g'); });
  var cache = new Map();
  function tr(s) {
    if (typeof s !== 'string') return s; if (!GE.test(s)) return (GN || FN) ? pnEN(s) : s;
    if (cache.has(s)) return cache.get(s);
    var lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], out = s.trim();
    if (D[out] != null) out = D[out];
    else {
      for (var n in NAMES) { out = out.replace(new RegExp(esc(n) + 'სგან', 'g'), 'from ' + NAMES[n]); out = out.replace(new RegExp('(^|[^' + GL + '])' + esc(n) + '-?ს(?![' + GL + '])', 'g'), function (m, p) { return p + NAMES[n] + "'s"; }); }
      for (var i = 0; i < KEYS.length && GE.test(out); i++) {
        var k = KEYS[i]; if (out.indexOf(k) < 0) continue;
        if (RX[k]) out = out.replace(RX[k], function (m, p) { return p + D[k]; }); else out = out.split(k).join(D[k]);
      }
    }
    out = pnEN(lead + out + trail); cache.set(s, out); return out;
  }
  function fix(s) { return LIVE === 'en' ? tr(s) : pnKA(s); }
  window.__fix = fix; window.__tr = function (s) { return LIVE === 'en' ? tr(s) : s; };
  var P = CanvasRenderingContext2D.prototype;
  ['fillText', 'strokeText', 'measureText'].forEach(function (f) { var o = P[f]; P[f] = function (t) { var a = Array.prototype.slice.call(arguments); a[0] = fix(t); return o.apply(this, a); }; });
  if (navigator.share) { var sh = navigator.share.bind(navigator); navigator.share = function (d) { d = Object.assign({}, d || {}); if (d.title) d.title = fix(d.title); if (d.text) d.text = fix(d.text); return sh(d); }; }
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  var ORIG = new WeakMap(), AORIG = new WeakMap();
  var NEED = function (v) { return GE.test(v) || ((GN || FN) && /Ann?a|Nino/.test(v)); };
  function walk() {
    var root = document.body; if (!root) return;
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = tw.nextNode())) {
      var p = n.parentNode; if (p && /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.tagName)) continue;
      var v = n.nodeValue, rec = ORIG.get(n);
      if (rec && v === rec.t) { var want = LIVE === 'en' ? tr(rec.o) : pnKA(rec.o); if (want !== v) { rec.t = want; n.nodeValue = want; } continue; }
      if (!NEED(v)) continue;
      var t = fix(v); if (t !== v) { ORIG.set(n, { o: v, t: t }); n.nodeValue = t; }
    }
    root.querySelectorAll('[placeholder],[aria-label],[title],[alt]').forEach(function (el) {
      var m = AORIG.get(el); if (!m) { m = {}; AORIG.set(el, m); }
      ATTRS.forEach(function (a) { var v = el.getAttribute(a); if (!v) return; var r = m[a]; if (r && v === r.t) { var w = LIVE === 'en' ? tr(r.o) : pnKA(r.o); if (w !== v) { r.t = w; el.setAttribute(a, w); } return; } if (!NEED(v)) return; var t = fix(v); if (t !== v) { m[a] = { o: v, t: t }; el.setAttribute(a, t); } });
    });
    if (!document.__tdhTitle) document.__tdhTitle = document.title;
    document.title = fix(document.__tdhTitle);
  }
  var q = false; function sched() { if (q) return; q = true; requestAnimationFrame(function () { q = false; walk(); }); }
  window.__relang = function (v) { LIVE = v; var bar = document.getElementById('tdh-bar'); if (bar && DAY) bar.textContent = (v === 'en' ? 'EVENING ' : 'საღამო ') + DAY + ' / 7'; document.documentElement.setAttribute('lang', v === 'en' ? 'en' : 'ka'); walk(); try { window.dispatchEvent(new CustomEvent('tdh-lang', { detail: v })); } catch (e) {} };
  onReady(function () { document.documentElement.setAttribute('lang', LIVE === 'en' ? 'en' : 'ka'); walk(); new MutationObserver(sched).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); });
})();
/*I18N-END*/
