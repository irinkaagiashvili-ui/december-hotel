/* Love Post · three little days in our room */
(function () {
  var esc = SS.esc, O = null, M = {}, SV = {}, lang = 'en', preview = /[?&]preview=1/.test(location.search), token = (location.pathname.match(/^\/l\/([A-Za-z0-9_-]+)/) || [])[1];
  var open = 1, opened = null, S = {}, day = 1;
  var L = function (ka, en) { return lang === 'ka' ? ka : en; };
  var T = function (s) { return String(s || '').trim(); };
  // Georgian case endings for a name: ნიკამ / ლევანმა (who did it), ნიკას (to whom)
  var VOW = /[აეიოუ]$/;
  function erg(n) { n = T(n); return lang !== 'ka' ? n : n + (VOW.test(n) ? 'მ' : 'მა'); }
  function dat(n) { n = T(n); return lang !== 'ka' ? n : n + 'ს'; }
  var VOICES = [['elf', '🧝', 'ელფი', 'Elf'], ['robot', '🤖', 'რობოტი', 'Robot'], ['opera', '🎭', 'ოპერა', 'Opera'], ['cave', '🧊', 'ექო', 'Echo']];

  var KEY = 'tdl_g_' + (token || 'preview');
  function load() { try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { S = {}; } S.picks = S.picks || []; S.red = S.red || {}; S.nr = S.nr || 0; }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function api(p, b) { return fetch('/api/' + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); }); }

  // ---------- sounds ----------
  var AC = null;
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
  function tone(f, t0, d, g, type) { var a = ac(); if (!a) return; var o = a.createOscillator(), v = a.createGain(); o.type = type || 'sine'; o.frequency.value = f; v.gain.setValueAtTime(0, a.currentTime + t0); v.gain.linearRampToValueAtTime(g || 0.2, a.currentTime + t0 + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t0 + d); o.connect(v); v.connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + d + 0.05); }
  function chime() { [659, 784, 988, 1319].forEach(function (f, i) { tone(f, i * 0.12, 0.7, 0.13, 'triangle'); }); }
  function sparkle() { [1568, 2093, 2637, 3136].forEach(function (f, i) { tone(f, i * 0.07, 0.4, 0.05); }); }
  function thump() { tone(62, 0, 0.16, 0.6); tone(55, 0.2, 0.2, 0.45); }
  function noise(d) { var a = ac(); if (!a) return; var n = a.sampleRate * d, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (var i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(i / 300)); var s = a.createBufferSource(), g = a.createGain(); g.gain.value = 0.18; s.buffer = b; s.connect(g); g.connect(a.destination); s.start(); }
  var ringT = null;
  function ringStart() { ringStop(); var burst = function () { for (var i = 0; i < 8; i++) { tone(660, i * 0.12, 0.1, 0.07); tone(880, i * 0.12 + 0.06, 0.08, 0.05); } }; burst(); ringT = setInterval(burst, 2400); }
  function ringStop() { clearInterval(ringT); ringT = null; }
  var audio = null;
  function playUrl(u, end) { if (audio) audio.pause(); if (!u) { if (end) end(); return; } audio = new Audio(u); audio.onended = end || null; audio.play().catch(function () { if (end) end(); }); }

  // ---------- the room ----------
  function room() {
    var d = day, envPending = d <= open && !S['env' + d];
    var on = function (k) { return S[k] ? ' on' : ''; };
    var lit = S.env2 || S.yes;
    var bulbs = ''; for (var i = 0; i < 14; i++) { var x = 60 + i * 58, y = 236 + Math.sin(i / 13 * Math.PI) * 60; bulbs += '<circle class="bulb" cx="' + x + '" cy="' + (y + 16) + '" r="9"/>'; }
    var svg = '<svg viewBox="0 0 900 1400" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' +
      '<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a2a44"/><stop offset="1" stop-color="#4a1a30"/></linearGradient>' +
      '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0f33"/><stop offset="1" stop-color="#4b2453"/></linearGradient>' +
      '<radialGradient id="lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd9b0" stop-opacity=".55"/><stop offset="1" stop-color="#ffd9b0" stop-opacity="0"/></radialGradient>' +
      '<pattern id="pap" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M30 26c-4-6-12-3-10 3 1 4 10 9 10 9s9-5 10-9c2-6-6-9-10-3z" fill="#7a3552" opacity=".35"/></pattern>' +
      '<filter id="glow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
      '<rect width="900" height="1060" fill="url(#wall)"/><rect width="900" height="1060" fill="url(#pap)"/>' +
      '<rect y="1050" width="900" height="350" fill="#2e1120"/>' + [1110, 1180, 1260, 1350].map(function (y) { return '<path d="M0 ' + y + 'H900" stroke="#3e1a2c" stroke-width="3"/>'; }).join('') +
      '<ellipse cx="380" cy="1250" rx="300" ry="70" fill="#7a2f4b" opacity=".6"/>' +
      // window with the night sky
      '<g><rect x="80" y="300" width="330" height="410" rx="10" fill="#f1d3c6"/><rect x="98" y="318" width="294" height="374" fill="url(#sky)"/>' +
      '<circle cx="320" cy="390" r="34" fill="#ffe9c9"/><circle cx="335" cy="380" r="30" fill="#2a1540" opacity=".9"/>' +
      [[140, 360], [190, 420], [250, 350], [160, 520], [300, 480], [360, 560], [230, 600]].map(function (p, i) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (2 + i % 3) + '" fill="#fff"><animate attributeName="opacity" values="1;.2;1" dur="' + (2 + i % 4) + 's" repeatCount="indefinite"/></circle>'; }).join('') +
      '<path d="M98 600 q60 -40 120 -10 t120 0 t54 -10 V692 H98z" fill="#2a1032"/>' +
      '<rect x="237" y="318" width="16" height="374" fill="#f1d3c6"/><rect x="98" y="497" width="294" height="16" fill="#f1d3c6"/><rect x="70" y="700" width="350" height="18" rx="6" fill="#e5bfb0"/></g>' +
      // string lights
      '<g class="' + (lit ? 'lit' : '') + '"><path d="M30 240 Q450 330 870 236" stroke="#3a1424" stroke-width="3" fill="none"/>' + bulbs + '</g>' +
      // polaroids on the lights
      '<g class="obj' + on('d_pols') + '" data-go="pols">' + [[300, 268, -6], [430, 282, 4], [560, 278, -3]].map(function (p) { return '<g transform="translate(' + p[0] + ' ' + p[1] + ') rotate(' + p[2] + ')"><rect x="-32" y="0" width="64" height="76" fill="#fff"/><rect x="-26" y="6" width="52" height="50" fill="#e7a3b6"/><rect x="-4" y="-10" width="8" height="16" fill="#c99a6a"/></g>'; }).join('') + '</g>' +
      // our heart, framed
      '<g class="obj' + on('d_print') + '" data-go="print"><rect x="640" y="330" width="170" height="140" rx="6" fill="#f6e3d6" stroke="#c99532" stroke-width="8"/><path d="M725 440c-40-28-60-48-60-70 0-16 12-28 28-28 14 0 24 8 32 20 8-12 18-20 32-20 16 0 28 12 28 28 0 22-20 42-60 70z" fill="#e0566f"/></g>' +
      // shelf, door
      '<rect x="500" y="560" width="360" height="16" rx="4" fill="#c8916f"/><path d="M540 576v26M820 576v26" stroke="#a87355" stroke-width="10"/>' +
      '<g><rect x="610" y="680" width="250" height="372" rx="8" fill="#7a3b4f"/><rect x="630" y="700" width="210" height="150" rx="6" fill="#6a3043"/><rect x="630" y="870" width="210" height="160" rx="6" fill="#6a3043"/>' +
      '<rect x="670" y="760" width="130" height="16" rx="5" fill="#d4a24c"/><rect x="676" y="765" width="118" height="6" rx="3" fill="#2a0f1c"/><circle cx="830" cy="880" r="10" fill="#d4a24c"/></g>' +
      // jar and the heart on the shelf
      '<g class="obj' + on('d_jar') + '" data-go="jar"><rect x="540" y="458" width="84" height="102" rx="18" fill="#cfe9f2" opacity=".55" stroke="#fff" stroke-width="3"/><rect x="548" y="446" width="68" height="16" rx="4" fill="#d9a5a0"/>' +
      [[565, 520], [590, 505], [600, 535], [572, 545]].map(function (p) { return '<path transform="translate(' + p[0] + ' ' + p[1] + ') scale(.5)" d="M0 12c-10-7-16-12-16-18 0-4 3-7 7-7 4 0 7 2 9 5 2-3 5-5 9-5 4 0 7 3 7 7 0 6-6 11-16 18z" fill="#e0566f"/>'; }).join('') + '</g>' +
      '<g class="obj' + on('d_beat') + '" data-go="beat"><path transform="translate(760 528) scale(1.6)" d="M0 12c-10-7-16-12-16-18 0-4 3-7 7-7 4 0 7 2 9 5 2-3 5-5 9-5 4 0 7 3 7 7 0 6-6 11-16 18z" fill="#ff7d9a"/></g>' +
      // the map and our firsts on the wall
      '<g class="obj' + on('d_map') + '" data-go="map"><rect x="80" y="760" width="250" height="180" rx="4" fill="#f6e6d8" transform="rotate(-2 205 850)"/><path d="M95 800 Q160 840 210 810 T320 830 M120 920 L200 780 M250 930 L300 790" stroke="#d8b9a6" stroke-width="6" fill="none"/><text x="214" y="852" font-size="38">📍</text></g>' +
      '<g class="obj' + on('d_firsts') + '" data-go="firsts"><rect x="360" y="770" width="92" height="120" rx="8" fill="#ffd1dc" transform="rotate(5 406 830)"/><rect x="470" y="790" width="92" height="120" rx="8" fill="#fff3f6" transform="rotate(-6 516 850)"/><text x="385" y="845" font-size="34">♡</text><text x="497" y="862" font-size="34">♡</text></g>' +
      // the table and what lands on it
      '<rect x="100" y="985" width="480" height="24" rx="8" fill="#c8916f"/><path d="M140 1009v130M540 1009v130" stroke="#a87355" stroke-width="14"/>' +
      '<g class="obj' + on('d_call') + '" data-go="call"><rect x="130" y="930" width="80" height="56" rx="12" fill="#f29bb2"/><rect x="122" y="912" width="96" height="22" rx="11" fill="#e0566f"/><circle cx="170" cy="960" r="14" fill="#fff3f6"/></g>' +
      '<g class="obj' + on('d_coupons') + '" data-go="coupons"><rect x="240" y="950" width="90" height="36" rx="4" fill="#fff3f6"/><rect x="246" y="944" width="90" height="36" rx="4" fill="#ffd1dc"/><path d="M300 944v36" stroke="#e7a3b6" stroke-dasharray="4 4" stroke-width="2"/></g>' +
      '<g class="obj' + on('d_dreams') + '" data-go="dreams"><rect x="350" y="952" width="96" height="34" rx="4" fill="#fff" transform="rotate(-6 398 969)"/><rect x="360" y="946" width="96" height="34" rx="4" fill="#ffe2ea" transform="rotate(4 408 963)"/><text x="384" y="972" font-size="20">✈</text></g>' +
      '<g class="obj' + on('d_letter') + '" data-go="letter"><rect x="466" y="934" width="96" height="54" rx="4" fill="#f6c4d1"/><path d="M466 934l48 30 48-30" stroke="#e7a3b6" stroke-width="3" fill="none"/><circle cx="514" cy="962" r="10" fill="#c21d3a"/></g>' +
      // a potted plant, and balloons once they said yes
      '<g><rect x="30" y="1080" width="70" height="70" rx="10" fill="#b0614a"/><path d="M65 1080c-30-60-10-110 0-120 10 10 30 60 0 120zM65 1080c20-40 50-60 70-60-10 20-30 50-70 60zM65 1080c-20-40-50-55-62-52 8 22 28 46 62 52z" fill="#5c8a5a"/></g>' +
      '<g class="obj' + on('d_yes') + '">' + [[470, 430, '#ff7d9a'], [520, 380, '#e0566f'], [450, 360, '#ffb3c6']].map(function (b) { return '<path d="M' + b[0] + ' ' + (b[1] + 40) + ' q10 80 -10 150" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/><path transform="translate(' + b[0] + ' ' + b[1] + ') scale(2.6)" d="M0 12c-10-7-16-12-16-18 0-4 3-7 7-7 4 0 7 2 9 5 2-3 5-5 9-5 4 0 7 3 7 7 0 6-6 11-16 18z" fill="' + b[2] + '"><animateTransform attributeName="transform" additive="sum" type="translate" values="0 0;0 -8;0 0" dur="3s" repeatCount="indefinite"/></path>'; }).join('') + '</g>' +
      '<rect width="900" height="1400" fill="url(#lamp)" opacity="' + (lit ? '.5' : '.25') + '" pointer-events="none"/></svg>';
    var t = [L('როგორ დაიწყო', 'How it started'), L('რატომ შენ', 'Why you'), L('ჩვენი მომავალი', 'Our future')][d - 1];
    return '<div class="room ' + lang + '" id="room">' + svg +
      '<div class="ttl"><div class="b">Love Post</div><div class="k">' + L('დღე ', 'DAY ') + d + ' · ' + esc(O.guest).toUpperCase() + '</div><h1>' + t + '</h1></div>' +
      '<div class="env' + (envPending ? ' drop' : '') + '" id="env" data-act="openenv"><div class="body"></div><div class="flap"></div><div class="seal">♥</div></div>' +
      (envPending ? '<div class="cta" data-act="openenv">' + L('შეეხე კონვერტს 💌', 'Tap the envelope 💌') + '</div>' : '') + '</div>';
  }
  function dayTabs() {
    return '<div class="days">' + [1, 2, 3].map(function (d) {
      var lk = d > open;
      return '<button class="dayb' + (d === day ? ' on' : '') + (lk ? ' locked' : '') + '" data-day="' + d + '"><b>' + L('დღე ', 'Day ') + d + '</b><span>' + (lk ? '🔒 ' + (d === open + 1 ? L('ხვალ', 'Tomorrow') : L('მალე', 'Soon')) : S['env' + d] ? L('გახსნილია ♥', 'Opened ♥') : L('ახალი 💌', 'New 💌')) + '</span></button>';
    }).join('') + '</div>';
  }

  // ---------- day 1 ----------
  function callCard() {
    var st = S.callState || 'idle', hasV = VOICES.some(function (v) { return M['v_' + v[0]]; });
    var s = '<div class="card" id="c_call"><h3>📞 ' + L('ზარი', 'The call') + '</h3><div class="tel' + (st === 'idle' ? ' ring' : '') + '" id="tel"><div class="scr" id="scr">';
    if (st === 'idle') s += '<div style="font-size:13px;opacity:.7">' + L('შემომავალი ზარი…', 'Incoming call…') + '</div><div style="font:600 20px \'Noto Serif Georgian\',serif">Love Post 💌</div><div style="font-size:40px">💗</div>';
    else s += '<div style="font-size:13px;opacity:.7" id="callst">' + (st === 'done' ? L('ზარი დასრულდა', 'Call ended') : L('საუბარი…', 'On the line…')) + '</div><div class="typed" id="typed">' + (st === 'done' && !hasV ? esc(callLine()) : '') + '</div>' + (st === 'done' ? '<button class="ans" data-act="answer" aria-label="' + L('თავიდან', 'Again') + '">↺</button>' : '<button class="ans end" data-act="hang">✕</button>');
    s += '</div></div>';
    if (st === 'idle') s += '<div style="text-align:center"><button class="ans" data-act="answer" aria-label="' + L('პასუხი', 'Answer') + '" style="width:72px;height:72px;font-size:30px;box-shadow:0 0 0 10px rgba(47,191,91,.18)">📞</button><div class="hint" style="margin-top:6px">' + L('უპასუხე', 'Answer') + '</div></div>';
    if (st === 'done' && hasV) s += '<p class="hint" style="text-align:center">' + L('მოუსმინე სხვა ხმით:', 'Hear it in another voice:') + '</p><div class="chips" style="justify-content:center">' + VOICES.filter(function (v) { return M['v_' + v[0]]; }).map(function (v) { return '<button class="chip" data-act="voice" data-v="' + v[0] + '">' + v[1] + ' ' + L(v[2], v[3]) + '</button>'; }).join('') + '</div>';
    return s + '</div>';
  }
  function callLine() { return T(O.callText) || L('გამარჯობა, Love Post-იდან გირეკავთ. თქვენთვის ძალიან განსაკუთრებული ამანათი გვაქვს…', 'Hello, this is Love Post calling. We have a very special delivery for you…'); }
  function mapCard() {
    if (!T(O.placeName) && !O.placePhoto && !T(O.placeStory)) return '';
    var s = '<div class="card" id="c_map"><h3>📍 ' + L('სადაც ყველაფერი დაიწყო', 'Where it all began') + '</h3><p class="hint">' + L('შეეხე გულს რუკაზე.', 'Tap the heart on the map.') + '</p><div class="map"><svg viewBox="0 0 400 300"><rect width="400" height="300" fill="#f6e6d8"/>' +
      '<path d="M0 90 Q120 130 200 100 T400 120" stroke="#fff" stroke-width="16" fill="none"/><path d="M0 90 Q120 130 200 100 T400 120" stroke="#e8cdbd" stroke-width="2" fill="none" stroke-dasharray="8 8"/>' +
      '<path d="M120 0 L170 300 M300 0 L260 300 M0 220 L400 200" stroke="#fff" stroke-width="12"/><rect x="30" y="140" width="70" height="50" rx="6" fill="#cfe0c4"/><rect x="310" y="210" width="70" height="70" rx="6" fill="#cfe0c4"/><circle cx="340" cy="50" r="30" fill="#c8e1ef"/></svg>' +
      '<button class="pin" data-act="pin" aria-label="pin">📍</button></div>';
    if (S.d_map) s += '<div class="memo">' + (O.placePhoto ? '<img src="' + O.placePhoto + '" alt="">' : '') + (T(O.placeName) ? '<div class="hand">' + esc(O.placeName) + '</div>' : '') + (T(O.placeDate) ? '<div style="font-size:13px;color:#7a5560">' + esc(O.placeDate) + '</div>' : '') + (T(O.placeStory) ? '<p style="margin:8px 0 0">' + esc(O.placeStory) + '</p>' : '') + '</div>';
    return s + '</div>';
  }
  function firstsCard() {
    var F = (O.firsts || []).filter(function (x) { return T(x.t) || x.img; }); if (!F.length) return '';
    S.sc = S.sc || {};
    return '<div class="card" id="c_firsts"><h3>🎟️ ' + L('ჩვენი პირველები', 'Our firsts') + '</h3><p class="hint">' + L('გადაფხეკე თითით.', 'Scratch with your finger.') + '</p><div class="firsts">' + F.map(function (x, i) {
      return '<div class="fc">' + (x.img ? '<img src="' + x.img + '" alt="">' : '<div style="height:68%;display:grid;place-items:center;font-size:50px;background:#ffe2ea">💗</div>') + '<div class="tx"><b>' + esc(x.t) + '</b><span>' + esc(x.d) + '</span></div>' + (S.sc[i] ? '' : '<canvas data-sc="' + i + '"></canvas>') + '</div>';
    }).join('') + '</div></div>';
  }

  // ---------- day 2 ----------
  function jarCard() {
    var R = (O.reasons || []).filter(T); if (!R.length) return '';
    var i = S.jar || 0, left = Math.max(0, R.length - i);
    var hearts = ''; for (var k = 0; k < Math.min(left, 12); k++) hearts += '<path transform="translate(' + (60 + (k * 37) % 90) + ' ' + (200 - Math.floor(k / 3) * 26) + ') scale(.9) rotate(' + ((k * 47) % 40 - 20) + ')" d="M0 12c-10-7-16-12-16-18 0-4 3-7 7-7 4 0 7 2 9 5 2-3 5-5 9-5 4 0 7 3 7 7 0 6-6 11-16 18z" fill="' + ['#e0566f', '#ff9ab0', '#f6c4d1'][k % 3] + '"/>';
    return '<div class="card" id="c_jar" style="text-align:center"><h3>🫙 ' + L('მიზეზების ქილა', 'The jar of reasons') + '</h3><p class="hint">' + L('შეეხე ქილას. ', 'Tap the jar. ') + Math.min(i, R.length) + ' / ' + R.length + '</p>' +
      (i > 0 ? '<div class="note" id="note">' + esc(R[(i - 1) % R.length]) + '</div>' : '') +
      '<button class="jar" data-act="jar" aria-label="jar"><svg viewBox="0 0 200 240"><rect x="30" y="40" width="140" height="190" rx="34" fill="#dff0f6" opacity=".45" stroke="#fff" stroke-width="4"/><rect x="44" y="20" width="112" height="28" rx="6" fill="#d9a5a0"/>' + hearts + '<path d="M50 70 q-6 60 4 130" stroke="#fff" stroke-width="6" opacity=".5" fill="none"/></svg></button>' +
      (i >= R.length ? '<p class="ok">' + L('ყველა მიზეზი წაიკითხე 💗 შეგიძლია თავიდან.', 'You read every reason 💗 Tap to start over.') + '</p>' : '') + '</div>';
  }
  function polsCard() {
    var P = (O.pols || []).filter(function (x) { return x.img; }); if (!P.length) return '';
    return '<div class="card" id="c_pols"><h3>📸 ' + L('ჩვენი პატარა რაღაცები', 'Our little things') + '</h3><p class="hint">' + L('ფოტოები ნელ-ნელა მჟღავნდება…', 'The photos are developing…') + '</p><div class="line">' + P.map(function (x, i) {
      return '<div class="pol' + (S.d_pols ? ' dev' : '') + '" style="--r:' + ([-3, 2, -1, 3, -2, 1][i % 6]) + 'deg"><img src="' + x.img + '" alt=""><div class="c">' + esc(x.t) + '</div></div>';
    }).join('') + '</div></div>';
  }
  function couponsCard() {
    var C = (O.coupons || []).filter(T); if (!C.length) return '';
    var used = function (i) { return S.red[i] || (SV.redeemed || []).indexOf(i) >= 0; };
    return '<div class="card" id="c_coupons"><h3>🎫 ' + L('სიყვარულის კუპონები', 'Love coupons') + '</h3><p class="hint">' + L('როცა გინდა, გამოიყენე. ' + esc(O.from) + ' შეტყობინებას მიიღებს.', 'Use one whenever you like. ' + esc(O.from) + ' gets a message.') + '</p>' + C.map(function (c, i) {
      return '<div class="cp' + (used(i) ? ' used' : '') + '" id="cp' + i + '"><div class="l"><small>' + L('კუპონი', 'COUPON') + ' № ' + (i + 1) + '</small>' + esc(c) + '</div>' + (used(i) ? '<span class="st">' + L('გამოყენებულია', 'USED') + '</span><div class="r">💗</div>' : '<div class="r"><button data-act="redeem" data-i="' + i + '">' + L('გამოყენება ✂️', 'Use ✂️') + '</button></div>') + '</div>';
    }).join('') + '</div>';
  }
  function beatCard() {
    return '<div class="card" id="c_beat" style="text-align:center"><h3>💓 ' + L('გულისცემა', 'Heartbeat') + '</h3><p class="hint">' + L('დაადე თითი გულს და გეჭიროს.', 'Hold your finger on the heart.') + '</p><div class="beat" id="beat"><span class="h">❤️</span></div><p id="beatmsg" style="min-height:1.6em;font:600 22px \'Caveat\',\'Noto Serif Georgian\',cursive;color:#ffc9d6">' + (S.d_beat && !M.heartVoice ? esc(T(O.heartText) || L('მენატრები', 'I miss you')) : '') + '</p></div>';
  }

  // ---------- day 3 ----------
  function dreamsCard() {
    var D = (O.dreams || []).filter(T); if (!D.length) return '';
    var sent = (SV.tickets && SV.tickets.length) || S.tsent;
    return '<div class="card" id="c_dreams"><h3>✈️ ' + L('ბილეთები მომავალში', 'Tickets to the future') + '</h3><p class="hint">' + (sent ? L('გაიგზავნა ✓ ' + esc(erg(O.from)) + ' უკვე იცის.', 'Sent ✓ ' + esc(O.from) + ' already knows.') : L('მონიშნე ის, რაც შენც გინდა, და გაუგზავნე.', 'Tick the ones you want too and send them back.')) + '</p>' + D.map(function (x, i) {
      var on = S.picks.indexOf(i) >= 0;
      return '<button class="tk' + (on ? ' on' : '') + '" data-act="pick" data-i="' + i + '"' + (sent ? ' disabled' : '') + '><div class="m"><small>' + L('ბილეთი · ერთად', 'BOARDING PASS · TOGETHER') + '</small><b>' + esc(x) + '</b></div><div class="s">' + (on ? '✓' : '✈') + '</div></button>';
    }).join('') + (sent ? '' : '<button class="btn wide" data-act="sendtk" ' + (S.picks.length ? '' : 'disabled') + '>' + L('გაგზავნა ✈️', 'Send ✈️') + '</button>') + '</div>';
  }
  function letterCard() {
    return '<div class="card" id="c_letter" style="text-align:center"><h3>💌 ' + L('წერილი', 'A letter') + '</h3>' + (S.d_letter
      ? '<div class="paper ' + lang + '" style="text-align:left">' + esc(O.letter) + '<div style="text-align:right;margin-top:12px">— ' + esc(O.from) + '</div></div>' + (M.letterVoice ? '<button class="btn ghost wide" data-act="lvoice" style="margin-top:10px">▶ ' + L('მოუსმინე მის ხმას', 'Hear it in their voice') + '</button>' : '')
      : '<p class="hint">' + L('გატეხე ბეჭედი.', 'Break the seal.') + '</p><button class="lenv" data-act="letter" aria-label="letter"><div class="body"></div><div class="flap"></div><div class="seal">♥</div></button>') + '</div>';
  }
  function printCard() {
    return '<div class="card" id="c_print" style="text-align:center"><h3>👆 ' + L('ჩვენი გული', 'Our heart') + '</h3><p class="hint">' + (S.d_print ? L('ორი ანაბეჭდი, ერთი გული.', 'Two prints, one heart.') : L(esc(erg(O.from)) + ' თავისი თითის ანაბეჭდი დატოვა. დაადე შენიც, გეჭიროს, და ნახე, რა შეიქმნება.', esc(O.from) + ' left a fingerprint. Add yours, hold it, and see what you make together.')) + '</p>' +
      '<div class="hearts" id="hearts"><canvas id="hc" width="560" height="560"></canvas>' + (S.d_print ? '' : '<div class="slot" id="slot">' + L('დაადე თითი 👆', 'Your finger here 👆') + '</div>') + '</div>' +
      (S.d_print ? '<img id="keep" alt="" style="width:70%;border-radius:12px;margin:10px auto 0;display:block"><div class="row" style="margin-top:10px"><button class="btn" data-act="sharek" style="flex:1">' + L('გაზიარება 💗', 'Share 💗') + '</button><button class="btn ghost" data-act="savek" style="flex:1">' + L('შენახვა', 'Save') + '</button></div>' : '') + '</div>';
  }
  function askCard() {
    var q = T(O.question) || L('იქნები ჩემი ვალენტინი?', 'Will you be my Valentine?'), done = S.d_yes || SV.yes;
    if (done) return '<div class="card" id="c_ask"><div class="ask ' + lang + '"><div class="big">💖</div><h2 style="margin:10px 0 6px">' + L('კი!', 'Yes!') + '</h2><p style="margin:0;color:#ffd6e0">' + L(esc(erg(O.from)) + ' უკვე იცის 💌', esc(O.from) + ' already knows 💌') + '</p></div></div>';
    return '<div class="card" id="c_ask"><div class="ask ' + lang + '" id="ask"><div style="font-size:40px">💌</div><h2>' + esc(q) + '</h2><button class="yes" data-act="yes" id="yesb">' + L('კი 💗', 'Yes 💗') + '</button><button class="no" id="nob" style="left:60%;top:62%">' + L('არა', 'No') + '</button></div></div>';
  }
  function backCard() {
    if (SV.back || S.backSent) return '<div class="card" style="text-align:center"><h3>💌 ' + L('შენი პასუხი', 'Your reply') + '</h3><p class="ok">' + L('გაიგზავნა ✓', 'Sent ✓') + '</p></div>';
    return '<div class="card"><h3>💌 ' + L('უპასუხე ' + esc(dat(O.from)), 'Write back to ' + esc(O.from)) + '</h3><p class="hint">' + L('რამდენიმე სიტყვა, სელფი ან ხმოვანი.', 'A few words, a selfie or a voice note.') + '</p>' +
      '<textarea class="t" id="backText" maxlength="800" placeholder="' + L('მეც…', 'Me too…') + '">' + esc(S.backText || '') + '</textarea>' +
      '<div class="row" style="margin:10px 0"><button class="btn ghost" data-act="selfie" style="flex:1">' + (S.selfie ? '✓ ' : '📷 ') + L('სელფი', 'Selfie') + '</button><button class="btn ghost" data-act="backrec" style="flex:1">' + (backRec ? '■ ' + L('გაჩერება', 'Stop') : backBlob ? '✓ ' + L('ხმოვანი', 'Voice') : '🎤 ' + L('ხმოვანი', 'Voice')) + '</button></div><input type="file" accept="image/*" capture="user" hidden id="selfieIn">' +
      (S.selfie ? '<img src="' + S.selfie + '" alt="" style="width:120px;border-radius:10px;display:block;margin:0 0 10px">' : '') + '<button class="btn wide" data-act="sendback">' + L('გაგზავნა 💌', 'Send 💌') + '</button></div>';
  }

  // ---------- page ----------
  function render() {
    var y = scrollY, s = '';
    if (preview) s += '<div style="margin:0 0 12px"><a class="pill" href="/love/create#review" style="text-decoration:none;display:inline-grid;place-items:center;background:var(--gold);color:#3a0f1c;border:0">‹ ' + L('შეკვეთაზე დაბრუნება', 'Back to my order') + '</a> <span class="hint">' + L('ასე დაინახავს', 'This is what they see') + '</span></div>';
    s += room() + dayTabs();
    if (day > open) s += '<div class="lock">🔒 ' + L('ეს კონვერტი ჯერ გზაშია. ხვალ მოვა 💌', 'This envelope is still on its way. It arrives tomorrow 💌') + '</div>';
    else if (!S['env' + day]) s += '<div class="lock">' + L('ახალი კონვერტი მოვიდა ⬆', 'A new envelope has arrived ⬆') + '</div>';
    else if (day === 1) s += callCard() + mapCard() + firstsCard();
    else if (day === 2) s += jarCard() + polsCard() + couponsCard() + beatCard();
    else s += dreamsCard() + letterCard() + printCard() + askCard() + ((S.d_yes || SV.yes) ? backCard() : '');
    document.getElementById('app').innerHTML = s; wire(); scrollTo(0, y);
  }
  function mark(k) { if (!S[k]) { S[k] = 1; keep(); var g = document.querySelector('.room .obj[data-go="' + k.slice(2) + '"]'); if (g) g.classList.add('on'); } }
  function burst(el, n) { var r = el.getBoundingClientRect(), room = document.getElementById('room'); if (!room) return; var rr = room.getBoundingClientRect(); for (var i = 0; i < (n || 10); i++) { var sp = document.createElement('div'); sp.className = 'spark'; sp.textContent = ['♥', '✦', '💗'][i % 3]; sp.style.left = (r.left - rr.left + r.width / 2) + 'px'; sp.style.top = (r.top - rr.top + r.height / 2) + 'px'; sp.style.setProperty('--dx', (Math.random() * 140 - 70) + 'px'); sp.style.setProperty('--dy', (-40 - Math.random() * 100) + 'px'); sp.style.color = '#ffc9d6'; room.appendChild(sp); setTimeout(sp.remove.bind(sp), 1500); } }

  // ---------- interactive bits ----------
  function hold(el, ms, onTick, onDone) {
    var t0 = 0, raf = 0, on = false;
    el.onpointerdown = function (e) { e.preventDefault(); ac(); on = true; t0 = performance.now(); (function step(t) { if (!on) return; var p = Math.min(1, (t - t0) / ms); onTick(p); if (p < 1) raf = requestAnimationFrame(step); else { on = false; onDone(); } })(t0); };
    el.onpointerup = el.onpointerleave = el.onpointercancel = function () { if (on) { on = false; cancelAnimationFrame(raf); onTick(-1); } };
  }
  function senderPrint() { var p = O.print || {}; var seed = p.seed; if (!seed) { seed = 0; String(token || O.from || 'love').split('').forEach(function (c) { seed = (seed * 31 + c.charCodeAt(0)) >>> 0; }); } return { seed: seed >>> 0, c: p.c || '#e0566f' }; }
  function guestPrint() { if (!S.gseed) { S.gseed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0; keep(); } return { seed: S.gseed, c: S.gc || '#c21d3a' }; }
  function drawHearts(c, prog, merged) {
    var x = c.getContext('2d'), a = senderPrint(), b = guestPrint(); x.clearRect(0, 0, c.width, c.height);
    if (merged) { x.save(); x.globalAlpha = 0.35; x.fillStyle = '#ff9ab0'; x.filter = 'blur(18px)'; heartPath(x, 280, 300, 230); x.fill(); x.restore(); }
    SS.fingerprint(x, 222, 250, 160, 210, a.seed, a.c, -0.62);
    if (prog != null && prog >= 0) SS.fingerprint(x, 338, 250, 160, 210, b.seed, b.c, 0.62, prog);
  }
  function heartPath(x, cx, cy, s) { x.beginPath(); x.moveTo(cx, cy + s * 0.45); x.bezierCurveTo(cx - s * 0.9, cy - s * 0.1, cx - s * 0.45, cy - s * 0.75, cx, cy - s * 0.32); x.bezierCurveTo(cx + s * 0.45, cy - s * 0.75, cx + s * 0.9, cy - s * 0.1, cx, cy + s * 0.45); }
  function keepsake() {
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1350; var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 1350); g.addColorStop(0, '#fff3f6'); g.addColorStop(1, '#ffd6e0'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    x.save(); x.globalAlpha = 0.25; x.fillStyle = '#ff9ab0'; heartPath(x, 540, 640, 760); x.fill(); x.restore();
    var a = senderPrint(), b = guestPrint();
    SS.fingerprint(x, 430, 560, 300, 400, a.seed, a.c, -0.62); SS.fingerprint(x, 650, 560, 300, 400, b.seed, b.c, 0.62);
    x.textAlign = 'center'; x.fillStyle = '#a3243f'; x.font = "600 84px 'Caveat','Noto Serif Georgian',cursive"; x.fillText(T(O.from) + ' + ' + T(O.guest), 540, 1030);
    var d = new Date(); x.fillStyle = '#7a3552'; x.font = "500 40px 'Noto Sans Georgian',sans-serif"; x.fillText(d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(), 540, 1100);
    x.font = "italic 600 54px 'Playfair Display',serif"; x.fillStyle = '#e0566f'; x.fillText('Love Post', 540, 1240); x.font = "400 30px 'Noto Sans Georgian',sans-serif"; x.fillStyle = '#a77a88'; x.fillText('giftspell.shop', 540, 1290);
    return c;
  }
  function wire() {
    var env = document.getElementById('env');
    // scratch cards
    document.querySelectorAll('canvas[data-sc]').forEach(function (cv) {
      var i = cv.getAttribute('data-sc'), r = cv.parentNode.getBoundingClientRect(), dpr = devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr; var x = cv.getContext('2d'); x.scale(dpr, dpr);
      var g = x.createLinearGradient(0, 0, r.width, r.height); g.addColorStop(0, '#f29bb2'); g.addColorStop(.5, '#ffd1dc'); g.addColorStop(1, '#e0566f'); x.fillStyle = g; x.fillRect(0, 0, r.width, r.height);
      x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '28px serif'; for (var k = 0; k < 9; k++) x.fillText('♥', (k * 53) % r.width, 30 + (k * 71) % (r.height - 20));
      x.fillStyle = '#7a1f3a'; x.font = "600 14px 'Noto Sans Georgian',sans-serif"; x.textAlign = 'center'; x.fillText(L('გადაფხეკე ♥', 'Scratch ♥'), r.width / 2, r.height / 2);
      x.globalCompositeOperation = 'destination-out'; var down = false, last = null, n = 0;
      var at = function (e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
      var check = function () { var d = x.getImageData(0, 0, cv.width, cv.height).data, c = 0; for (var q = 3; q < d.length; q += 64) if (d[q] === 0) c++; if (c / (d.length / 64) > 0.5) { cv.remove(); S.sc = S.sc || {}; S.sc[i] = 1; keep(); sparkle(); if (document.querySelectorAll('canvas[data-sc]').length === 0) mark('d_firsts'); } };
      var mv = function (e) { if (!down) return; var p = at(e); x.lineWidth = 40; x.lineCap = 'round'; x.beginPath(); x.moveTo((last || p)[0], (last || p)[1]); x.lineTo(p[0], p[1]); x.stroke(); last = p; if (++n % 8 === 0) check(); };
      cv.onpointerdown = function (e) { down = true; last = null; cv.setPointerCapture(e.pointerId); mv(e); }; cv.onpointermove = mv; cv.onpointerup = function () { down = false; check(); };
    });
    // polaroids develop as they come into view
    if (!S.d_pols && document.querySelector('.pol')) setTimeout(function () { document.querySelectorAll('.pol').forEach(function (p, i) { setTimeout(function () { p.classList.add('dev'); }, i * 500); }); setTimeout(function () { mark('d_pols'); }, 3500); }, 900);
    // heartbeat
    var bt = document.getElementById('beat');
    if (bt) { var h = bt.querySelector('.h'), iv = null, rate = 900;
      var stop = function () { clearInterval(iv); iv = null; bt.classList.remove('on'); };
      bt.onpointerdown = function (e) { e.preventDefault(); ac(); bt.classList.add('on'); rate = 900; var beats = 0;
        var go = function () { thump(); if (navigator.vibrate) navigator.vibrate([30, 120, 40]); h.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 420 }); beats++;
          if (beats === 5) { mark('d_beat'); var msg = document.getElementById('beatmsg'); if (M.heartVoice) { playUrl(M.heartVoice); if (msg) msg.textContent = '🔊'; } else if (msg) msg.textContent = T(O.heartText) || L('მენატრები', 'I miss you'); }
          rate = Math.max(420, rate - 90); clearInterval(iv); iv = setInterval(go, rate); };
        go(); };
      bt.onpointerup = bt.onpointerleave = bt.onpointercancel = stop; }
    // our heart
    var hc = document.getElementById('hc');
    if (hc) {
      drawHearts(hc, S.d_print ? 1 : null, !!S.d_print);
      var slot = document.getElementById('slot');
      if (slot) hold(slot, 1500, function (p) { if (p < 0) { drawHearts(hc, null); slot.style.opacity = 1; return; } slot.style.opacity = 1 - p; drawHearts(hc, p); if (Math.random() < 0.15) tone(500 + p * 700, 0, 0.05, 0.05); if (navigator.vibrate && Math.random() < 0.1) navigator.vibrate(10); }, function () {
        chime(); if (navigator.vibrate) navigator.vibrate([40, 60, 80]); drawHearts(hc, 1, true); mark('d_print'); setTimeout(render, 900);
        if (!preview && token) { var k = keepsake(); api('love/print', { t: token, img: k.toDataURL('image/jpeg', 0.85) }).catch(function () {}); }
      });
      var kp = document.getElementById('keep'); if (kp) kp.src = keepsake().toDataURL('image/jpeg', 0.9);
    }
    // the runaway "no"
    var nb = document.getElementById('nob'), ask = document.getElementById('ask');
    if (nb && S.nr >= 7) { nb.remove(); nb = null; }
    if (nb && ask) {
      var lastF = 0, flee = function (e) { if (e) e.preventDefault(); var now = Date.now(); if (now - lastF < 350) return; lastF = now; S.nr++; keep(); tone(300 + Math.random() * 300, 0, 0.08, 0.08, 'square');
        var r = ask.getBoundingClientRect(), w = nb.offsetWidth, hh = nb.offsetHeight;
        var h2 = ask.querySelector('h2'), minT = h2.offsetTop + h2.offsetHeight + 8, yb0 = document.getElementById('yesb'), tries = 0, L0, T0; do { L0 = Math.max(4, Math.random() * (r.width - w - 8)); T0 = minT + Math.random() * Math.max(10, r.height - minT - hh - 10); tries++; } while (tries < 12 && yb0 && Math.abs(L0 + w / 2 - (yb0.offsetLeft + yb0.offsetWidth / 2)) < (w + yb0.offsetWidth) / 2 && Math.abs(T0 + hh / 2 - (yb0.offsetTop + yb0.offsetHeight / 2)) < (hh + yb0.offsetHeight) / 2 + 10); nb.style.left = L0 + 'px'; nb.style.top = T0 + 'px';
        var sc = Math.max(0.35, 1 - S.nr * 0.12); nb.style.transform = 'scale(' + sc + ')';
        nb.textContent = [L('არა', 'No'), L('დარწმუნებული ხარ?', 'Are you sure?'), L('ნამდვილად?', 'Really?'), L('კარგად დაფიქრდი 🥺', 'Think again 🥺'), L('ბოლო შანსი…', 'Last chance…'), '😢'][Math.min(S.nr, 5)];
        var yb = document.getElementById('yesb'); if (yb) yb.style.transform = 'scale(' + Math.min(1.6, 1 + S.nr * 0.1) + ')';
        if (S.nr >= 7) nb.remove(); };
      nb.onpointerenter = flee; nb.onpointerdown = flee; nb.onclick = flee;
    }
    var kp2 = document.getElementById('keep'); void kp2; void env;
  }
  function confetti() {
    var c = document.getElementById('confetti'), x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, P = [];
    for (var i = 0; i < 120; i++) P.push({ x: W / 2 + (Math.random() - 0.5) * 80, y: H * 0.6, vx: (Math.random() - 0.5) * 11, vy: -8 - Math.random() * 10, s: 10 + Math.random() * 14, c: ['#ff7d9a', '#e0566f', '#ffd1dc', '#fff', '#ffb3c6'][i % 5], r: Math.random() * 6 });
    var t0 = performance.now();
    (function loop(t) { x.clearRect(0, 0, W, H); P.forEach(function (p) { p.vy += 0.28; p.x += p.vx; p.y += p.vy; p.r += 0.05; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.font = p.s + 'px serif'; x.fillText('♥', 0, 0); x.restore(); }); if (t - t0 < 4500) requestAnimationFrame(loop); else x.clearRect(0, 0, W, H); })(t0);
  }

  // ---------- the phone call ----------
  function typeOut(el, text, done) { var i = 0; (function step() { if (!document.body.contains(el)) return; el.textContent = text.slice(0, ++i); if (i % 2) tone(1200 + Math.random() * 300, 0, 0.02, 0.03, 'square'); if (i < text.length) setTimeout(step, 45); else if (done) setTimeout(done, 900); })(); }
  function answer() {
    ringStop(); ac(); S.callState = 'talk'; keep(); render();
    var tel = document.getElementById('tel'), typed = document.getElementById('typed');
    var real = function () { if (!M.callReal) return finish(); if (tel) tel.classList.add('glitch'); noise(0.7); var st = document.getElementById('callst'); if (st) st.textContent = L('…ხმა იფუჭება…', '…the line breaks up…'); setTimeout(function () { if (tel) tel.classList.remove('glitch'); if (st) st.textContent = '💗'; playUrl(M.callReal, finish); }, 800); };
    var finish = function () { S.callState = 'done'; keep(); mark('d_call'); render(); };
    var v = M['v_' + O.voiceStyle] || VOICES.map(function (x) { return M['v_' + x[0]]; }).filter(Boolean)[0];
    if (v) playUrl(v, real); else typeOut(typed, callLine(), real);
  }

  // ---------- writing back ----------
  var backRec = null, backBlob = null;
  function backToggle() {
    if (backRec) { backRec.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { SS.toast(L('ეს ბრაუზერი ხმას ვერ იწერს.', "This browser can't record."), 5000); return; }
    SS.mic().then(function (s) { var mr = new MediaRecorder(s), ch = []; mr.ondataavailable = function (e) { if (e.data && e.data.size) ch.push(e.data); }; mr.onstop = function () { SS.micRelease(); backBlob = new Blob(ch, { type: mr.mimeType || 'audio/mp4' }); backRec = null; render(); }; mr.start(); backRec = mr; setTimeout(function () { if (backRec === mr) mr.stop(); }, 60000); render(); })
      .catch(function (e) { SS.toast(SS.micError(e), 7000); });
  }
  function sendBack() {
    var text = T((document.getElementById('backText') || {}).value);
    if (!text && !S.selfie && !backBlob) { SS.toast(L('დაწერე, გადაიღე ან ჩაწერე რამე.', 'Write, snap or record something first.')); return; }
    if (preview) { S.backSent = 1; keep(); SS.toast(L('ნახვის რეჟიმი: ნამდვილ საჩუქარში ეს შენ მოგივა.', 'Preview: in the real gift this comes to you.'), 5000); render(); return; }
    var up = backBlob ? api('love/back-url', { t: token }).then(function (u) { return fetch(u.url, { method: 'PUT', headers: { 'Content-Type': backBlob.type || 'audio/mp4', 'x-upsert': 'true' }, body: backBlob }); }).then(function (r) { return r.ok; }) : Promise.resolve(false);
    up.then(function (voice) { return api('love/back', { t: token, text: text, selfie: S.selfie || null, voice: voice }); }).then(function () { S.backSent = 1; keep(); chime(); render(); }, function () { SS.toast(L('ვერ გაიგზავნა. სცადე თავიდან.', "Couldn't send. Try again.")); });
  }

  // ---------- events ----------
  document.addEventListener('input', function (e) { if (e.target.id === 'backText') { S.backText = e.target.value; keep(); } });
  document.addEventListener('change', function (e) { if (e.target.id === 'selfieIn' && e.target.files[0]) SS.readImg(e.target.files[0], 900).then(function (u) { if (u) { S.selfie = u; keep(); render(); } }); });
  document.addEventListener('click', function (e) {
    var dy = e.target.closest && e.target.closest('[data-day]');
    if (dy) { var d = +dy.getAttribute('data-day'); if (d > open) { SS.toast(L('ეს კონვერტი ჯერ გზაშია 💌', 'This envelope is still on its way 💌')); return; } day = d; ringStop(); render(); if (day === 1 && S.env1 && !S.callState) ringStart(); return; }
    var g = e.target.closest && e.target.closest('.room [data-go]');
    if (g) { var c = document.getElementById('c_' + g.getAttribute('data-go')); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    var b = e.target.closest && e.target.closest('[data-act]'); if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'openenv' && !S['env' + day]) {
      ac(); var en = document.getElementById('env'); if (en) { en.classList.remove('drop'); en.classList.add('open'); }
      tone(220, 0, 0.1, 0.2, 'square'); setTimeout(sparkle, 300); if (en) burst(en, 14);
      S['env' + day] = 1; keep();
      setTimeout(function () { render(); var first = document.querySelector('.card'); if (first) first.scrollIntoView({ behavior: 'smooth', block: 'start' }); if (day === 1 && !S.callState) ringStart(); if (day === 2) { mark('d_jar'); if (!(O.coupons || []).filter(T).length) {} } }, 1300);
    }
    if (a === 'answer') answer();
    if (a === 'hang') { if (audio) audio.pause(); S.callState = 'done'; keep(); mark('d_call'); render(); }
    if (a === 'voice') playUrl(M['v_' + b.getAttribute('data-v')]);
    if (a === 'pin') { ac(); sparkle(); mark('d_map'); render(); }
    if (a === 'jar') { var R = (O.reasons || []).filter(T); S.jar = (S.jar || 0) >= R.length ? 1 : (S.jar || 0) + 1; keep(); tone(900 + Math.random() * 400, 0, 0.15, 0.08, 'triangle'); mark('d_jar'); render(); }
    if (a === 'redeem') {
      var i = +b.getAttribute('data-i'), txt = (O.coupons || []).filter(T)[i];
      if (!confirm(L('გამოვიყენო კუპონი „' + txt + '“? ' + O.from + ' შეტყობინებას მიიღებს.', 'Use the coupon "' + txt + '"? ' + O.from + ' will get a message.'))) return;
      var cp = document.getElementById('cp' + i); if (cp) cp.classList.add('tear'); tone(1800, 0, 0.3, 0.05, 'sawtooth');
      S.red[i] = 1; keep(); mark('d_coupons');
      if (!preview && token) api('love/redeem', { t: token, i: i, text: txt }).then(function (r) { if (r.love) SV = r.love; }).catch(function () {});
      setTimeout(render, 750);
    }
    if (a === 'pick') { var k = +b.getAttribute('data-i'), j = S.picks.indexOf(k); if (j >= 0) S.picks.splice(j, 1); else S.picks.push(k); keep(); tone(700, 0, 0.06, 0.08); render(); }
    if (a === 'sendtk') {
      var D = (O.dreams || []).filter(T), picks = S.picks.map(function (k) { return D[k]; }); S.tsent = 1; keep(); mark('d_dreams'); chime();
      if (!preview && token) api('love/tickets', { t: token, picks: picks }).then(function (r) { if (r.love) SV = r.love; }).catch(function () {});
      render();
    }
    if (a === 'letter') { ac(); tone(180, 0, 0.12, 0.3, 'square'); sparkle(); mark('d_letter'); render(); if (M.letterVoice) setTimeout(function () { playUrl(M.letterVoice); }, 700); }
    if (a === 'lvoice') playUrl(M.letterVoice);
    if (a === 'yes') {
      ac(); chime(); confetti(); if (navigator.vibrate) navigator.vibrate([60, 40, 60]); S.d_yes = 1; keep(); mark('d_yes');
      if (!preview && token) api('love/yes', { t: token, no: S.nr }).then(function (r) { if (r.love) SV = r.love; }).catch(function () {});
      setTimeout(render, 600);
    }
    if (a === 'savek' || a === 'sharek') keepsake().toBlob(function (bl) {
      var file = new File([bl], 'our-heart.jpg', { type: 'image/jpeg' });
      if (a === 'sharek' && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).catch(function () {});
      else { var l = document.createElement('a'); l.href = URL.createObjectURL(bl); l.download = 'our-heart.jpg'; document.body.appendChild(l); l.click(); l.remove(); }
    }, 'image/jpeg', 0.92);
    if (a === 'selfie') document.getElementById('selfieIn').click();
    if (a === 'backrec') backToggle();
    if (a === 'sendback') sendBack();
  });

  // ---------- start ----------
  function dayIndex(iso) { var a = new Date(iso), n = new Date(); var d0 = new Date(a.getFullYear(), a.getMonth(), a.getDate()), d1 = new Date(n.getFullYear(), n.getMonth(), n.getDate()); return Math.round((d1 - d0) / 864e5) + 1; }
  function begin() {
    load(); lang = O.lang === 'ka' ? 'ka' : 'en'; document.documentElement.lang = lang;
    open = preview ? 3 : Math.max(1, Math.min(3, dayIndex(opened)));
    var h = /#d([123])/.exec(location.hash); day = h && +h[1] <= open ? +h[1] : ([1, 2, 3].filter(function (d) { return d <= open && !S['env' + d]; })[0] || open);
    SS.snow(); render(); if (day === 1 && S.env1 && !S.callState) ringStart();
  }
  var VK = VOICES.map(function (v) { return 'v_' + v[0]; });
  if (preview) {
    SS.get('form').then(function (f) {
      if (!f) { document.getElementById('app').innerHTML = '<p style="margin-top:30vh;text-align:center">' + SS.L('ჯერ შეავსე შეკვეთა.', 'Fill in the order first.') + ' <a href="/love/create">→</a></p>'; return; }
      O = f; O.reasons = (f.reasons || []).filter(T); O.coupons = (f.coupons || []).filter(T); O.dreams = (f.dreams || []).filter(T); O.pols = (f.pols || []).filter(function (x) { return x.img; }); opened = new Date().toISOString();
      return Promise.all(VK.concat(['callReal', 'heartVoice', 'letterVoice']).map(function (k) { return f[k] ? SS.get(k).then(function (b) { if (b) M[k] = URL.createObjectURL(b); }) : null; })).then(begin);
    });
  } else if (token) {
    fetch('/api/guest?t=' + token + '&tz=' + encodeURIComponent((Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '')).then(function (r) { return r.json(); }).then(function (g) {
      if (!g || !g.order) throw new Error('nf');
      opened = g.openedAt; SV = g.love || {}; M = g.media || {};
      return fetch(g.order).then(function (r) { return r.json(); }).then(function (o) { O = o; begin(); });
    }).catch(function () { document.getElementById('app').innerHTML = '<p style="margin-top:30vh;text-align:center">' + SS.L('ეს ბმული ვერ მოიძებნა. შეამოწმე, მთლიანად დააკოპირე თუ არა.', "This link wasn't found. Check that it was copied in full.") + '</p>'; });
  } else location.replace('/love/create');
})();
