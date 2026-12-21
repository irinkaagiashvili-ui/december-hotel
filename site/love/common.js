/* Love Post · shared helpers: language, storage, cut-out letters, snow, toast */
(function (W) {
  var S = W.SS = {};
  // interface language: saved choice, else the phone's
  S.ui = function () { try { var v = localStorage.getItem('tdl_ui'); if (v) return v; } catch (e) {} return /^ka/i.test(navigator.language || '') ? 'ka' : 'en'; };
  S.setUi = function (v) { try { localStorage.setItem('tdl_ui', v); } catch (e) {} };
  S.L = function (ka, en, lang) { return (lang || S.ui()) === 'ka' ? ka : en; };
  S.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // IndexedDB: the draft (text + pictures) and the voice recordings
  var dbp = null;
  function db() { return dbp || (dbp = new Promise(function (res, rej) { var r = indexedDB.open('tdl', 1); r.onupgradeneeded = function () { r.result.createObjectStore('k'); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { dbp = null; rej(r.error); }; })); }
  S.get = function (k) { return db().then(function (d) { return new Promise(function (res) { var q = d.transaction('k', 'readonly').objectStore('k').get(k); q.onsuccess = function () { res(q.result); }; q.onerror = function () { res(undefined); }; }); }); };
  S.put = function (k, v) { return db().then(function (d) { return new Promise(function (res, rej) { var t = d.transaction('k', 'readwrite'); if (v === undefined) t.objectStore('k').delete(k); else t.objectStore('k').put(v, k); t.oncomplete = function () { res(); }; t.onerror = function () { rej(t.error); }; }); }); };

  // a picture from the phone → JPEG data URL, longest side ≤ max
  S.readImg = function (file, max) {
    return new Promise(function (res) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var s = Math.min(1, (max || 1400) / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.86)); };
      im.onerror = function () { URL.revokeObjectURL(u); res(null); };
      im.src = u;
    });
  };

  // cut-out letters, as in an anonymous note: every letter its own scrap of paper
  var LOOKS = [
    ['#fffaf0', '#1a1a1a', "'Noto Serif Georgian',serif", 700], ['#1d1d1d', '#fff', "'Noto Sans Georgian',sans-serif", 700],
    ['#f6d34b', '#1a1a1a', "'Noto Sans Georgian',sans-serif", 600], ['#b3262e', '#fff', "'Noto Serif Georgian',serif", 600],
    ['#e9e2cf', '#29406b', "'Noto Serif Georgian',serif", 400], ['#ffffff', '#b3262e', "'Noto Sans Georgian',sans-serif", 800],
    ['#cfe3f1', '#0c1726', "'Noto Serif Georgian',serif", 700], ['#f2c6b4', '#2b2018', "'Noto Sans Georgian',sans-serif", 500]
  ];
  function rnd(i) { var x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  S.ransom = function (text, size) {
    size = size || 24; var i = 0, out = '<div class="ransom">';
    String(text || '').split(/\s+/).filter(Boolean).forEach(function (w) {
      out += '<span class="w">';
      Array.from(w).forEach(function (ch) {
        var l = LOOKS[Math.floor(rnd(i) * LOOKS.length)], rot = (rnd(i + 7) * 12 - 6).toFixed(1), fs = Math.round(size * (0.85 + rnd(i + 3) * 0.4));
        out += '<span class="c" style="background:' + l[0] + ';color:' + l[1] + ';font-family:' + l[2] + ';font-weight:' + l[3] + ';font-size:' + fs + 'px;transform:rotate(' + rot + 'deg)">' + S.esc(ch) + '</span>';
        i++;
      });
      out += '</span>';
    });
    return out + '</div>';
  };

  S.toast = function (m, ms) { var t = document.getElementById('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); } t.textContent = m; t.hidden = false; clearTimeout(S._tt); S._tt = setTimeout(function () { t.hidden = true; }, ms || 3200); };

  // tiny hearts drifting up behind everything
  S.snow = function () {
    var c = document.createElement('canvas'); c.className = 'snow'; document.body.appendChild(c); var x = c.getContext('2d'), F = [], w, h, d = devicePixelRatio || 1;
    function size() { w = c.width = innerWidth * d; h = c.height = innerHeight * d; }
    size(); addEventListener('resize', size);
    for (var i = 0; i < 26; i++) F.push({ x: Math.random(), y: Math.random(), r: 3 + Math.random() * 6, v: 0.00025 + Math.random() * 0.0006, p: Math.random() * 6, a: 0.12 + Math.random() * 0.25 });
    function heart(cx, cy, r) { x.beginPath(); x.moveTo(cx, cy + r * 0.9); x.bezierCurveTo(cx - r * 1.6, cy - r * 0.2, cx - r * 0.6, cy - r * 1.3, cx, cy - r * 0.45); x.bezierCurveTo(cx + r * 0.6, cy - r * 1.3, cx + r * 1.6, cy - r * 0.2, cx, cy + r * 0.9); x.fill(); }
    (function loop(t) { x.clearRect(0, 0, w, h);
      F.forEach(function (f) { f.y -= f.v; if (f.y < -0.03) { f.y = 1.03; f.x = Math.random(); } x.fillStyle = 'rgba(255,170,190,' + f.a + ')'; heart((f.x + Math.sin(t / 2400 + f.p) * 0.012) * w, f.y * h, f.r * d); });
      requestAnimationFrame(loop); })(0);
  };

  // a fingerprint drawn from a seed: whorl ridges, a little irregular, clipped to an oval
  S.fingerprint = function (x, cx, cy, w, h, seed, color, rot, prog) {
    var r = seed >>> 0 || 1, rnd = function () { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return ((r >>> 0) % 10000) / 10000; };
    var ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28], k = [2 + Math.floor(rnd() * 2), 3 + Math.floor(rnd() * 3), 5 + Math.floor(rnd() * 3)], dx = (rnd() - 0.5) * 0.25, dy = (rnd() - 0.3) * 0.25, gaps = [];
    for (var g = 0; g < 7; g++) gaps.push([rnd() * 6.28, 0.12 + rnd() * 0.2, Math.floor(rnd() * 14)]);
    x.save(); x.translate(cx, cy); x.rotate(rot || 0);
    x.beginPath(); x.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); x.clip();
    x.strokeStyle = color; x.lineCap = 'round'; x.lineWidth = Math.max(1.2, w / 42);
    var n = 15, upto = prog == null ? n : Math.ceil(n * prog);
    for (var i = 1; i <= upto; i++) {
      var rr = i / n, start = 0, end = Math.PI * 2;
      x.beginPath();
      for (var t = 0; t <= 200; t++) {
        var a = start + (end - start) * t / 200, gap = gaps.some(function (gp) { return gp[2] === i && Math.abs(((a - gp[0] + 9.42) % 6.28) - 3.14) < gp[1]; });
        var wob = 1 + 0.06 * Math.sin(k[0] * a + ph[0] + i * 0.3) + 0.035 * Math.sin(k[1] * a + ph[1]) + 0.02 * Math.sin(k[2] * a + ph[2] + i);
        var px = (dx * (1 - rr) + Math.cos(a) * rr * wob * 0.62) * w, py = (dy * (1 - rr) + Math.sin(a) * rr * wob * 0.62 * 1.25) * h * 0.8;
        if (gap || t === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.stroke();
    }
    x.restore();
  };

  // one microphone stream for every recording on the page (some phone browsers refuse a second request)
  S.mic = function () {
    clearTimeout(S._mt);
    if (S._ms && S._ms.getAudioTracks().some(function (t) { return t.readyState === 'live'; })) return Promise.resolve(S._ms);
    var get = function () { return navigator.mediaDevices.getUserMedia({ audio: true }); };
    return get().catch(function (e) { if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) throw e; return new Promise(function (r) { setTimeout(r, 500); }).then(get); })
      .then(function (s) { S._ms = s; return s; });
  };
  S.micRelease = function () { clearTimeout(S._mt); S._mt = setTimeout(function () { if (S._ms) { S._ms.getTracks().forEach(function (t) { t.stop(); }); S._ms = null; } }, 90000); };
  S.micError = function (e) {
    var n = (e && e.name) || '';
    if (n === 'NotAllowedError' || n === 'SecurityError') return S.L('მიკროფონზე წვდომა დაბლოკილია. iPhone-ზე: Settings → ამ ბრაუზერის აპი → Microphone, ან ატვირთე აუდიო ფაილი.', 'Microphone access is blocked. On iPhone: Settings → this browser app → Microphone, or upload an audio file.');
    return S.L('მიკროფონი ვერ ჩაირთო. ჩაიწერე Voice Memos-ით და ატვირთე აუდიო ფაილი.', "The microphone didn't start. Record with Voice Memos and upload the audio file.") + (n ? ' (' + n + ')' : '');
  };
  // an emoji keyboard for laptops, where there is no emoji key: taps add to the input named by data-for
  var EMO = '☕ 🍵 🍫 🍪 🎂 🍕 🍣 🥐 🍷 🐶 🐱 🦊 🐻 🐼 🦄 🌸 🌵 🎄 🎁 🎅 ❄️ ⛄ 🔥 ✨ ⭐ 🌙 ☀️ 🌈 🎵 🎧 🎸 🎨 📚 💻 📱 🎮 ⚽ 🏀 🚲 🚗 ✈️ 🏔️ 🏖️ 👓 🧣 👟 💄 💼 🏠 ❤️ 😂 😎 🤓 😴 🥳 🤫 🙈 🤔 👀 🕵️'.split(' ');
  S.emojiPad = function (id) {
    return '<div class="emopad" role="group" aria-label="emoji">' + EMO.map(function (e) { return '<button type="button" data-emo="' + e + '" data-for="' + id + '">' + e + '</button>'; }).join('') + '<button type="button" class="emoback" data-emo="⌫" data-for="' + id + '" aria-label="delete">⌫</button></div>';
  };
  function graphemes(t) { if (window.Intl && Intl.Segmenter) { var out = []; for (var x of new Intl.Segmenter().segment(t)) out.push(x.segment); return out; } return Array.from(t); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-emo]'); if (!b) return; e.preventDefault();
    var el = document.getElementById(b.getAttribute('data-for')); if (!el) return;
    var k = b.getAttribute('data-emo'), g = graphemes(el.value);
    if (k === '⌫') g.pop(); else if (g.length < 12) g.push(k);
    el.value = g.join(''); el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // a discount link (…/love/?code=XYZ) is remembered for the checkout
  try { var m = /[?&]code=([A-Za-z0-9_-]{1,40})/.exec(location.search); if (m) localStorage.setItem('tdl_code', m[1]); } catch (e) {}
})(window);
