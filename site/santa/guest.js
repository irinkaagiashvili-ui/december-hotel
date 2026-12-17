/* Secret Santa · the recipient's three days */
(function () {
  var esc = SS.esc, O = null, M = {}, lang = 'en', preview = /[?&]preview=1/.test(location.search), token = (location.pathname.match(/^\/s\/([A-Za-z0-9_-]+)/) || [])[1];
  var open = 1, opened = null, S = {}, server = { qs: {}, back: false }, view = 'home', entered = {};
  var L = function (ka, en) { return lang === 'ka' ? ka : en; };
  var T = function (s) { return String(s || '').trim(); };
  var VOICES = [['santa', '🎅', 'სანტა', 'Santa'], ['elf', '🧝', 'ელფი', 'Elf'], ['robot', '🤖', 'რობოტი', 'Robot'], ['opera', '🎭', 'ოპერის მომღერალი', 'Opera singer'], ['alien', '👽', 'უცხოპლანეტელი', 'Alien'], ['agent', '🕵️', 'საიდუმლო აგენტი', 'Secret agent'], ['cave', '🧊', 'ყინულის გამოქვაბული', 'Ice cave']];
  var ZOOM = [7, 4.5, 3, 1.8, 1], HOTLINE = '1225';

  // ---------- this recipient's own progress, kept on the phone ----------
  var KEY = 'tds_g_' + (token || 'preview');
  function load() { try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { S = {}; } S.sus = S.sus || []; S.pov = S.pov || [0, 0, 0]; S.dos = S.dos || []; if (S.spins == null) S.spins = 3; }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function api(p, b) { return fetch('/api/' + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) }).then(function (r) { return r.json(); }); }

  // ---------- sounds, made on the spot ----------
  var AC = null;
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
  function tone(f, t0, d, g, type) { var a = ac(); if (!a) return; var o = a.createOscillator(), v = a.createGain(); o.type = type || 'sine'; o.frequency.value = f; v.gain.setValueAtTime(0, a.currentTime + t0); v.gain.linearRampToValueAtTime(g || 0.2, a.currentTime + t0 + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t0 + d); o.connect(v); v.connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + d + 0.05); }
  var ringT = null;
  function ringStart() { ringStop(); var burst = function () { for (var i = 0; i < 10; i++) { tone(440, i * 0.1, 0.09, 0.08); tone(480, i * 0.1, 0.09, 0.08); } }; burst(); ringT = setInterval(burst, 2600); }
  function ringStop() { clearInterval(ringT); ringT = null; }
  function tick(n) { for (var i = 0; i < n; i++) tone(1800, i * 0.5, 0.03, 0.15, 'square'); }
  function heart(n) { for (var i = 0; i < n; i++) { tone(55, i * 0.8, 0.18, 0.5); tone(50, i * 0.8 + 0.22, 0.2, 0.4); } }
  function chime() { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.12, 0.6, 0.15, 'triangle'); }); }
  function sparkle() { [1568, 2093, 2637, 3136].forEach(function (f, i) { tone(f, i * 0.07, 0.4, 0.06, 'sine'); }); }
  function buzz() { tone(150, 0, 0.35, 0.3, 'square'); tone(140, 0.4, 0.35, 0.3, 'square'); }

  // ---------- names: does a guess match the Santa? (Georgian and Latin spellings compared) ----------
  var KA = 'აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ', LA = ['a', 'b', 'g', 'd', 'e', 'v', 'z', 't', 'i', 'k', 'l', 'm', 'n', 'o', 'p', 'zh', 'r', 's', 't', 'u', 'p', 'k', 'gh', 'q', 'sh', 'ch', 'ts', 'dz', 'ts', 'ch', 'kh', 'j', 'h'];
  function norm(s) { s = T(s).toLowerCase(); var o = ''; for (var i = 0; i < s.length; i++) { var j = KA.indexOf(s[i]); o += j >= 0 ? LA[j] : s[i]; } return o.replace(/[^a-z0-9 ]/g, '').replace(/(.)\1+/g, '$1').trim(); }
  function lev(a, b) { var d = []; for (var i = 0; i <= a.length; i++) { d[i] = [i]; for (var j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : j; } return d[a.length][b.length]; }
  function same(g, real) {
    var a = norm(g), b = norm(real); if (!a || !b) return false; if (a === b) return true;
    var fa = a.split(' ')[0], fb = b.split(' ')[0];
    return fa === fb || (fa.length > 3 && lev(fa, fb) <= (fb.length > 6 ? 2 : 1)) || (b.indexOf(a) >= 0 && a.length > 3);
  }
  function povs() { return [O.pov1, O.pov2, O.pov3].filter(Boolean); }

  // ---------- an illustrated scene with lettering and twinkling stars ----------
  var BOX = {"intro-envelope":[5.648,51.615,91.667,28.75],"intro-seal":[41.111,64.583,17.222,9.167],"call-phone":[11.481,45.208,70.0,31.458],"call-receiver":[12.685,30.312,67.778,14.479],"photo-frame":[4.815,25.156,78.426,49.323],"photo-lens":[26.111,37.188,51.204,29.063],"photo-lens-hand":[65.926,53.854,34.074,19.531],"safe-safe":[33.241,38.594,51.852,30.885],"safe-open":[0.741,38.438,84.444,32.083],"safe-key":[59.259,49.375,27.222,7.292],"safe-key-hand":[76.389,48.125,23.611,14.323],"intro-hand":[35.185,29.688,64.815,26.719],"call-hand":[33.981,22.188,66.019,18.073]};
  var ART = '/santa/art/s/';
  function ly(k, cls) { var m = BOX[k]; return '<img class="ly ' + (cls || '') + '" src="' + ART + k + '.webp" alt="" draggable="false" style="left:' + m[0] + '%;top:' + m[1] + '%;width:' + m[2] + '%;height:' + m[3] + '%">'; }
  function bg(k, still) { return '<img class="ly full' + (still ? '' : ' bgly') + '" src="' + ART + k + '-bg.webp" alt="" draggable="false">'; }
  var STARS = { intro: [[13, 47], [88, 43], [87, 87]], door: [[12, 27], [89, 77], [14, 84]], call: [[13, 39], [89, 84]], photo: [[89, 24], [10, 82]], safe: [[11, 40], [91, 31], [13, 80]] };
  function stage(name, layers, o) {
    var st = (STARS[name] || []).map(function (p, i) { return '<span class="tw" style="left:' + p[0] + '%;top:' + p[1] + '%;animation-delay:' + (i * 0.9) + 's"><i></i></span>'; }).join('');
    return '<div class="stage s-' + name + ' ' + lang + ' ' + (o.cls || '') + '" id="st_' + name + '"' + (o.act ? ' data-act="' + o.act + '" role="button"' : '') + '>' + layers + '<div class="shade"></div>' + st +
      '<div class="ttl"><div class="brandline">GiftSpell</div>' + (o.kick ? '<div class="kick">' + o.kick + '</div>' : '') + (o.foot ? '' : '<h1>' + o.title + '</h1>') + (o.sub ? '<div class="kick" style="letter-spacing:.06em">' + o.sub + '</div>' : '') + '</div>' +
      (o.foot ? '<div class="foot"><h1>' + o.title + '</h1></div>' : '') + (o.cta ? '<div class="cta" id="cta_' + name + '">' + o.cta + '</div>' : '') + '</div>';
  }
  // when there's no mystery photo, the clue is written on it in tiny letters: readable only under the lens
  var NOTE = null;
  function notePic() {
    if (NOTE) return NOTE;
    var c = document.createElement('canvas'); c.width = c.height = 680; var x = c.getContext('2d');
    x.fillStyle = '#efe4cc'; x.fillRect(0, 0, 680, 680); x.strokeStyle = 'rgba(90,60,30,.18)'; for (var i = 60; i < 680; i += 44) { x.beginPath(); x.moveTo(40, i); x.lineTo(640, i); x.stroke(); }
    x.fillStyle = '#3a2614'; x.font = "600 30px 'Special Elite','Noto Serif Georgian',serif"; x.textAlign = 'center';
    var words = T(O.clue2 || '').split(/\s+/), lines = [], ln = '';
    words.forEach(function (w) { var t = ln ? ln + ' ' + w : w; if (x.measureText(t).width > 520 && ln) { lines.push(ln); ln = w; } else ln = t; }); if (ln) lines.push(ln);
    var y0 = 340 - lines.length * 22; lines.forEach(function (l, i) { x.fillText(l, 340, y0 + i * 44); });
    x.font = "40px serif"; x.fillText('✦', 340, 120); x.fillText('✦', 340, 600);
    return (NOTE = c.toDataURL('image/jpeg', 0.9));
  }

  // ---------- shared pieces ----------
  function top(t) { return '<div class="top back"><button class="pill" data-go="home">‹ ' + L('საქმე', 'Case file') + '</button><div class="brand" style="font-size:19px;text-align:right">' + t + '</div></div>'; }
  function codeBox() { var c = O.code || '000'; return '<div class="code">' + [0, 1, 2].map(function (i) { return '<span>' + (S['d' + i] ? c[i] : '·') + '</span>'; }).join('') + '</div>'; }
  function board(day) {
    var s = '<div class="card"><label class="f">📌 ' + L('ეჭვმიტანილთა დაფა', 'The suspect board') + '</label><p class="hint">' + L('დაამატე, ვინ შეიძლება იყოს შენი სანტა, და დააყენე ეჭვის დონე.', 'Add who your Santa might be and set how suspicious they are.') + '</p><div class="board cork">';
    s += S.sus.length ? S.sus.map(function (x, i) {
      return '<div class="pin"><div class="row" style="justify-content:space-between"><b style="' + (x.x ? 'text-decoration:line-through;opacity:.5' : '') + '">' + esc(x.n) + '</b><span style="font:700 18px \'Special Elite\',monospace;color:#b3262e">' + (x.p | 0) + '%</span></div>' +
        '<input type="range" min="0" max="100" step="5" value="' + (x.p | 0) + '" data-sus="' + i + '" aria-label="' + esc(x.n) + '"><div class="row" style="justify-content:space-between;font-size:12px;color:#7a6a55"><span>' + L('დღე ', 'day ') + x.d + '</span><button class="link" style="color:#b3262e;padding:0" data-act="cross" data-i="' + i + '">' + (x.x ? L('დაბრუნება', 'undo') : L('გადახაზვა', 'cross out')) + '</button></div></div>';
    }).join('') : '<p style="color:#fff8;margin:0 0 10px;text-align:center">' + L('დაფა ცარიელია', 'The board is empty') + '</p>';
    s += '<div class="row"><input class="t" id="susIn" maxlength="40" placeholder="' + L('სახელი', 'A name') + '" style="background:#fffbe9;color:#222"><button class="btn red" data-act="sus" data-d="' + day + '" style="flex:none">+</button></div></div></div>';
    return s;
  }
  function ask(day) {
    var q = (server.qs || {})[day], rule = [L('დღეს სანტას მხოლოდ ემოჯებით შეუძლია პასუხი.', 'Today Santa may only answer in emoji.'), L('დღეს სანტა მაქსიმუმ სამი სიტყვით პასუხობს.', 'Today Santa answers in three words at most.'), L('დღეს სანტა შეცვლილი ხმით გიპასუხებს.', 'Today Santa answers in a disguised voice.')][day - 1];
    var s = '<div class="card"><label class="f">❓ ' + L('ჰკითხე სანტას ნებისმიერი რამ', 'Ask Santa anything') + '</label><div class="nb"><p class="hint">' + L('დღეში ერთი კითხვა. ', 'One question a day. ') + rule + '</p>';
    if (q && q.q) {
      s += '<p>„' + esc(q.q) + '“</p>';
      if (!q.a) s += '<p class="hint">' + L('გაგზავნილია. სანტა ანონიმურად გიპასუხებს, მოგვიანებით შემოიხედე.', 'Sent. Santa will answer anonymously; check back later.') + '</p>';
      else if (day === 1) s += '<div style="font-size:46px;letter-spacing:6px;text-align:center">' + esc(q.a) + '</div>';
      else if (day === 2) s += '<p style="font:700 24px \'Special Elite\',serif;color:var(--gold);text-align:center">' + esc(q.a) + '</p>';
      else s += M.answer3 ? '<button class="btn wide" data-act="play3">▶ ' + L('სანტას პასუხის მოსმენა', "Hear Santa's answer") + '</button>' : '<p class="hint">' + L('პასუხი მოვიდა. გვერდი განაახლე.', 'The answer has arrived. Reload the page.') + '</p>';
    } else s += '<input class="t" id="qIn" maxlength="160" placeholder="' + L('მაგ. ერთ ოთახში ვმუშაობთ?', 'e.g. Do we work in the same room?') + '"><button class="btn wide" data-act="ask" data-d="' + day + '" style="margin-top:10px">' + L('გაგზავნა', 'Send') + '</button>';
    return s + '</div></div>';
  }

  // ---------- home ----------
  function home() {
    var s = stage('door', bg('door'), { kick: L('საიდუმლო საქმე · ' + esc(O.guest), 'A CONFIDENTIAL CASE · ' + esc(O.guest).toUpperCase()), title: L('ვინ არის შენი სანტა?', "Who's your<br>Secret Santa?"), foot: 1, cta: L('სამი დღე · სამი მინიშნება · ერთი სეიფი', 'Three days · three clues · one safe') });
    [[1, L('ზარი', 'The Call')], [2, L('თვალწინ დამალული', 'Hidden in Plain Sight')], [3, L('საიდუმლოს გახსნა', 'The Reveal')]].forEach(function (d) {
      var lk = d[0] > open;
      s += '<button class="door' + (lk ? ' locked' : '') + '" data-go="d' + d[0] + '"><span class="n">' + d[0] + '</span><span><b>' + d[1] + '</b><span class="s">' + (lk ? '🔒 ' + (d[0] === open + 1 ? L('ხვალ გაიხსნება', 'Opens tomorrow') : L('ჯერ დაკეტილია', 'Still locked')) : S['done' + d[0]] ? L('გახსნილია ✓', 'Opened ✓') : L('გახსენი ✦', 'Open ✦')) + '</span></span></button>';
    });
    s += '<div class="card"><label class="f" style="text-align:center">' + L('სეიფის კოდი', 'Safe code') + '</label>' + codeBox() + '<p class="hint" style="text-align:center;margin:0">' + L('ყოველ დღე ერთი ციფრი გროვდება.', 'One digit is collected each day.') + '</p></div>';
    return s;
  }

  // ---------- day 1 ----------
  function mainVoice() { return M['v_' + (O.voiceStyle || 'santa')] || null; }
  function day1() {
    var s = top(L('დღე 1', 'Day 1'));
    s += stage('call', bg('call') + ly('call-phone', 'tel') + '<i class="ringwave"></i><i class="ringwave b"></i>' + ly('call-receiver', 'rcv') + ly('call-hand', 'hand'), { cls: S.call ? '' : 'ringing', act: S.call ? 'replay' : 'answer', kick: L('დღე 1', 'DAY 1'), title: L('ზარი', 'The Call'), cta: S.call ? L('ზარი დასრულდა · ხელახლა მოსასმენად შეეხე', 'Call ended · tap to listen again') : L('შეეხე, რომ უპასუხო', 'Tap to answer') });
    s += '<div id="callbox"></div>';
    if (T(O.note1)) s += '<div class="card paper"><p class="hint" style="color:#7a6a55;margin:0 0 10px">' + L('კონვერტში ანონიმური წერილია:', 'Inside an envelope, an anonymous note:') + '</p>' + SS.ransom(O.note1, 22) + '</div>';
    var have = VOICES.filter(function (v) { return M['v_' + v[0]]; });
    if (have.length > 1) {
      s += '<div class="card" style="text-align:center"><label class="f">🎡 ' + L('ხმების რულეტკა', 'Voice roulette') + '</label><p class="hint">' + L('დაატრიალე და სანტას შეტყობინება შემთხვევითი ხმით მოისმინე. ', "Spin and hear Santa's message in a random voice. ") + '<b>' + L('დარჩა: ', 'Spins left: ') + S.spins + '</b></p><div class="wheelwrap"><div class="wheel" id="wheel" style="transform:rotate(' + (S.rot || 0) + 'deg)"></div></div>' +
        (S.lastV ? '<p style="font-size:18px">' + S.lastV + '</p>' : '') + '<button class="btn wide" data-act="spin" ' + (S.spins > 0 ? '' : 'disabled') + '>' + (S.spins > 0 ? L('დატრიალება ✦', 'Spin ✦') : L('დატრიალებები ამოიწურა', 'No spins left')) + '</button></div>';
    }
    s += '<div class="card"><label class="f">🎟️ ' + L('გადასაფხეკი ბარათი', 'Scratch card') + '</label><p class="hint">' + L('თითით გადაფხეკე.', 'Scratch it with your finger.') + '</p><div class="ticket"><img src="/santa/art/s/extras-ticket.webp" alt="" draggable="false"><div class="win scratch" id="scratch"><div class="txt">' + esc(O.clue1) + '</div>' + (S.d0 ? '' : '<canvas id="scr1"></canvas>') + '</div></div>' + (S.d0 ? '<p class="digit">' + L('კოდის 1-ლი ციფრი: ', 'Code digit 1: ') + '<b>' + O.code[0] + '</b></p>' : '') + '</div>';
    s += '<div class="card" style="text-align:center"><label class="f">🥠 ' + L('ბედის ორცხობილა', 'Fortune cookie') + '</label>' + (S.cookie ? '<img class="cookimg" src="/santa/art/s/extras-broken-cookie.webp" alt=""><div class="slip">' + esc(fortune()) + '</div>' : '<p class="hint">' + L('შეეხე და გატეხე.', 'Tap to crack it open.') + '</p><button class="cookie" data-act="cookie" aria-label="cookie"><img src="/santa/art/s/extras-cookie.webp" alt=""></button>') + '</div>';
    if (T(O.emoji)) s += '<div class="card" style="text-align:center"><label class="f">' + L('სანტა საკუთარ თავს ასე აღწერს:', 'Santa describes themselves like this:') + '</label><div style="font-size:44px;letter-spacing:6px">' + esc(O.emoji) + '</div></div>';
    s += pixelCard(1) + faceBuilder() + board(1) + ask(1);
    return s;
  }
  function fortune() { if (T(O.fortune)) return O.fortune; return L('ის, ვისაც ყველაზე ნაკლებად ეჭვობ, ყველაზე ახლოსაა.', 'The one you suspect least is closer than you think.'); }
  function faceBuilder() {
    var F = SantaFace, f = S.face || F.blank();
    var s = '<div class="card"><label class="f">🧑‍🎨 ' + L('Guess my face: ააწყვე შენი სანტა', 'Guess my face: build your Santa') + '</label><p class="hint">' + L('როგორ წარმოგიდგენია? ბოლო დღეს ნამდვილს გვერდით შეადარებ.', 'How do you picture them? On the last day you compare it with the real one.') + '</p><div class="facebox">' + F.svg(f, 190) + '</div>';
    Object.keys(F.PARTS).forEach(function (k) {
      s += '<div style="margin-top:10px"><div class="hint" style="margin:0 0 4px">' + L(F.LABELS[k][0], F.LABELS[k][1]) + '</div><div class="chips" style="margin:0">';
      F.PARTS[k].forEach(function (p, i) { var on = (f[k] || 0) === i; s += p.length === 1 ? '<button class="chip' + (on ? ' on' : '') + '" data-face="' + k + '" data-i="' + i + '" aria-label="' + i + '" style="width:40px;padding:0;background:' + p[0] + ';border-width:' + (on ? 3 : 1) + 'px"></button>' : '<button class="chip' + (on ? ' on' : '') + '" data-face="' + k + '" data-i="' + i + '">' + L(p[1], p[2]) + '</button>'; });
      s += '</div></div>';
    });
    return s + '</div>';
  }

  // ---------- day 2 ----------
  function day2() {
    var s = top(L('დღე 2', 'Day 2'));
    var pic = O.mystery || notePic();
    s += stage('photo', bg('photo', 1) + '<img class="ly pic blur" src="' + pic + '" alt="">' + ly('photo-frame') +
      '<div class="magv" id="magv"><div class="zoom" id="zoom">' + bg('photo', 1) + '<img class="ly pic" src="' + pic + '" alt="">' + ly('photo-frame') + '</div></div>' +
      '<div class="lensg' + (entered.photo ? '' : ' in') + '" id="lensg">' + ly('photo-lens') + ly('photo-lens-hand') + '</div><div class="grab" id="grab"></div>',
      { kick: L('დღე 2', 'DAY 2'), title: L('თვალწინ დამალული', 'Hidden in<br>Plain Sight'), cta: O.mystery ? L('გადაატარე ლინზა', 'Slide the lens') : L('გადაატარე ლინზა: ფოტოზე რაღაც წერია', 'Slide the lens: something is written on it') });
    entered.photo = 1;
    if (0) s += '<div class="card" id="lensCard"><label class="f">🔍 ' + L('ფოტო ლინზის ქვეშ', 'The photo under the lens') + '</label><p class="hint">' + L('თითი ფოტოზე გადაატარე. რას ხედავ?', 'Move your finger across the photo. What do you see?') + '</p><div class="polaroid"><div class="mag" id="mag"><img src="' + O.mystery + '" alt=""><div class="lens" style="background-image:url(' + O.mystery + ')"></div></div></div></div>';
    if (dossierHas()) s += dossier(2);
    if (O.cctv) s += cctvCard();
    s += '<div class="card"><label class="f">🔦 ' + L('საიდუმლო მელანი', 'Secret ink') + '</label><p class="hint">' + L('ფურცელი ცარიელი ჩანს. UV ფანარი თითით გადაატარე.', 'The page looks blank. Move the UV torch over it with your finger.') + '</p><div class="uv" id="uv"><div class="glow"></div><img class="torch" src="/santa/art/s/extras-uv.webp" alt="" draggable="false"><div class="txt">' + esc(O.clue2) + '<div style="font-size:14px;margin-top:12px">' + L('კოდის მე-2 ციფრი: ', 'Code digit 2: ') + O.code[1] + '</div></div></div></div>';
    var P = povs();
    if (P.length) {
      s += '<div class="card"><label class="f">📸 Santa\'s POV</label><p class="hint">' + L('ეს ფოტოები სანტას ყოველდღიურობიდანაა. ჯერ მხოლოდ პატარა ნაწილი ჩანს. ყოველი დაპატარავება 5 დეტექტივის ქულა ღირს.', "These photos are from Santa's day. You only see a tiny piece at first. Every zoom-out costs 5 detective points.") + ' <b>' + L('ქულა: ', 'Points: ') + povPoints() + '</b></p>';
      P.forEach(function (src, i) {
        var lv = S.pov[i] || 0, z = ZOOM[lv], fx = [30, 65, 45][i], fy = [40, 55, 35][i];
        s += '<div class="pov" style="margin-bottom:8px"><img src="' + src + '" alt="" style="transform-origin:' + fx + '% ' + fy + '%;transform:scale(' + z + ')"></div>' +
          (lv < ZOOM.length - 1 ? '<button class="btn ghost wide" data-act="zoom" data-i="' + i + '" style="margin-bottom:14px">－ ' + L('დაპატარავება (−5)', 'Zoom out (−5)') + '</button>' : '<p class="hint" style="text-align:center">' + L('მთლიანი ფოტო', 'The whole photo') + '</p>');
      });
      s += '</div>';
    }
    if (T(O.t1) && T(O.t2) && T(O.t3)) s += lieDetector();
    s += replyCard() + pixelCard(2);
    if (cwWords().length >= 2) s += crossword();
    if (M.hotline) s += hotline();
    s += report();
    if (T(O.song)) s += '<div class="card"><label class="f">🎵 Guess my song</label><p class="hint">' + L('ეს სიმღერა სანტაზე მიანიშნებს.', 'This song hints at your Santa.') + '</p><a class="btn ghost wide" style="display:grid;place-items:center;text-decoration:none" href="' + esc(O.song) + '" target="_blank" rel="noopener">▶ ' + L('მოსმენა', 'Listen') + '</a></div>';
    s += board(2) + ask(2);
    return s;
  }
  function povPoints() { return Math.max(0, 100 - 5 * (S.pov || []).reduce(function (a, b) { return a + (b || 0); }, 0)); }
  function dossierHas() { return ['dColor', 'dFood', 'dTalent', 'dHabit', 'dSecret'].some(function (k) { return T(O[k]); }); }
  function dossier(day) {
    var F = [['dColor', L('საყვარელი ფერი', 'Favourite colour')], ['dFood', L('საყვარელი საჭმელი', 'Favourite food')], ['dTalent', L('ფარული ნიჭი', 'Hidden talent')], ['dHabit', L('ჩვევა', 'Habit')], ['dSecret', L('საიდუმლო', 'Secret')]].filter(function (x) { return T(O[x[0]]); });
    var max = day >= 3 ? F.length : Math.min(3, F.length), left = Math.max(0, max - S.dos.length);
    var s = '<div class="card"><label class="f">🗂️ ' + L('Top Secret დოსიე', 'Top Secret dossier') + '</label>';
    if (!S.dosOpen) return s + '<p class="hint">' + L('დოსიე მხოლოდ დეტექტივის თითის ანაბეჭდით იხსნება. დაადე და გეჭიროს.', "The dossier only opens with a detective's fingerprint. Press and hold.") + '</p><div class="folderimg"><img src="/santa/art/s/extras-folder.webp" alt=""><span>TOP SECRET</span></div><div class="scan fpimg" id="fp"><img src="/santa/art/s/extras-fingerprint.webp" alt="" draggable="false"><i class="beam"></i></div><p class="hint" style="text-align:center" id="fpHint"></p></div>';
    s += '<div class="folderimg sm"><img src="/santa/art/s/extras-folder.webp" alt=""><span>TOP SECRET</span></div><div class="folder"><div style="font:700 16px \'Special Elite\',monospace;margin-bottom:10px">' + L('საქმე: საიდუმლო სანტა', 'FILE: SECRET SANTA') + '</div>';
    F.forEach(function (x, i) { var shown = S.dos.indexOf(i) >= 0; s += '<div class="fact"><b>' + x[1] + ':</b>' + (shown ? '<span>' + esc(O[x[0]]) + '</span>' : '<button class="red" data-act="unred" data-i="' + i + '" ' + (left ? '' : 'disabled') + '>████████</button>') + '</div>'; });
    s += '</div><p class="hint" style="margin-top:8px">' + (left ? L('შეეხე შავ ზოლს. დღეს კიდევ ' + left + ' შეგიძლია.', 'Tap a black bar. ' + left + ' more today.') : (day < 3 && max < F.length ? L('დანარჩენი ხვალ.', 'The rest tomorrow.') : L('ყველაფერი გახსნილია.', 'All revealed.'))) + '</p></div>';
    return s;
  }
  function lieDetector() {
    var facts = [O.t1, O.t2, O.t3], s = '<div class="card" id="ld"><label class="f">🫆 ' + L('სანტას სიცრუის დეტექტორი', "Santa's lie detector") + '</label>';
    if (S.lie == null) {
      s += '<p class="hint">' + L('ორი სიმართლეა, ერთი ტყუილი. აირჩიე ერთი, დაადე თითი სკანერს და დაელოდე. მხოლოდ ერთი შემოწმება გაქვს.', 'Two truths, one lie. Pick one, hold your finger on the scanner and wait. You get one test.') + '</p>';
      facts.forEach(function (t, i) { s += '<button class="truth' + (S.pick === i ? ' true' : '') + '" data-act="pick" data-i="' + i + '">' + esc(t) + '</button>'; });
      if (S.pick != null) s += '<div class="needle"><i id="ndl"></i></div><div class="scan fpimg" id="scan"><img src="/santa/art/s/extras-fingerprint.webp" alt="" draggable="false"><i class="beam"></i></div><p class="hint" style="text-align:center" id="scanHint">' + L('დაადე და გეჭიროს თითი…', 'Press and hold…') + '</p>';
    } else {
      var hit = S.lie === +O.lie;
      facts.forEach(function (t, i) { s += '<button class="truth' + (i === +O.lie ? ' lie' : ' true') + '">' + esc(t) + (i === +O.lie ? ' · <b>' + L('ტყუილი', 'the lie') + '</b>' : '') + '</button>'; });
      s += hit ? '<p style="font:700 22px \'Special Elite\',serif;color:#ff6b6b">LIE DETECTED! 🚨</p><p>' + L('შენი სანტა ძალიან ცუდი მატყუარაა. ბონუს მინიშნება: ', 'Your Santa is a terrible liar. Bonus clue: ') + '<b>' + esc(O.bonus || L('სანტა შთაბეჭდილებაშია.', 'Santa is impressed.')) + '</b></p>'
        : '<p style="font:700 22px \'Special Elite\',serif;color:#9be3b0">TRUTH ✓</p><p class="bad">' + L('ეს სიმართლე აღმოჩნდა. სანტამ მოგატყუა და ბონუს მინიშნება დაიკარგა.', 'That one was true. Santa fooled you and the bonus clue is lost.') + '</p>';
    }
    return s + '</div>';
  }
  // crossword: the Santa's words, laid out to cross where they share a letter
  function up(x) { return String(x || '').replace(/[a-z]/g, function (c) { return c.toUpperCase(); }); }
  function cwWords() { return (O.cw || []).map(function (c) { return { w: Array.from(up(T(c.w))), c: T(c.c) }; }).filter(function (c) { return c.w.length >= 2 && c.c; }).slice(0, 6); }
  var CW = null;
  function cwLayout() {
    if (CW) return CW;
    var words = cwWords().sort(function (a, b) { return b.w.length - a.w.length; }), grid = {}, placed = [];
    var at = function (r, c) { return grid[r + ',' + c]; };
    function fits(w, r, c, dir) {
      for (var i = 0; i < w.length; i++) {
        var rr = r + (dir ? i : 0), cc = c + (dir ? 0 : i), g = at(rr, cc);
        if (g && g !== w[i]) return false;
        if (!g) { if (dir ? (at(rr, cc - 1) || at(rr, cc + 1)) : (at(rr - 1, cc) || at(rr + 1, cc))) return false; }
      }
      return !at(r - (dir ? 1 : 0), c - (dir ? 0 : 1)) && !at(r + (dir ? w.length : 0), c + (dir ? 0 : w.length));
    }
    function put(x, r, c, dir) { x.w.forEach(function (ch, i) { grid[(r + (dir ? i : 0)) + ',' + (c + (dir ? 0 : i))] = ch; }); placed.push({ w: x.w, c: x.c, r: r, col: c, dir: dir }); }
    words.forEach(function (x, n) {
      if (!n) return put(x, 0, 0, 0);
      for (var p = 0; p < placed.length; p++) for (var i = 0; i < placed[p].w.length; i++) for (var j = 0; j < x.w.length; j++) {
        if (placed[p].w[i] !== x.w[j]) continue;
        var dir = placed[p].dir ? 0 : 1, r = placed[p].r + (placed[p].dir ? i : 0) - (dir ? j : 0), c = placed[p].col + (placed[p].dir ? 0 : i) - (dir ? 0 : j);
        if (fits(x.w, r, c, dir)) return put(x, r, c, dir);
      }
      var maxR = Math.max.apply(null, Object.keys(grid).map(function (k) { return +k.split(',')[0]; }));
      put(x, maxR + 2, 0, 0);
    });
    var ks = Object.keys(grid).map(function (k) { return k.split(',').map(Number); }), r0 = Math.min.apply(null, ks.map(function (k) { return k[0]; })), c0 = Math.min.apply(null, ks.map(function (k) { return k[1]; }));
    var rows = Math.max.apply(null, ks.map(function (k) { return k[0]; })) - r0 + 1, cols = Math.max.apply(null, ks.map(function (k) { return k[1]; })) - c0 + 1;
    placed.forEach(function (p) { p.r -= r0; p.col -= c0; });
    placed.sort(function (a, b) { return a.r - b.r || a.col - b.col; });
    var num = {}, n = 0; placed.forEach(function (p) { var k = p.r + ',' + p.col; if (!num[k]) num[k] = ++n; p.n = num[k]; });
    var g2 = {}; placed.forEach(function (p) { p.w.forEach(function (ch, i) { g2[(p.r + (p.dir ? i : 0)) + ',' + (p.col + (p.dir ? 0 : i))] = ch; }); });
    return (CW = { rows: rows, cols: cols, grid: g2, words: placed, num: num });
  }
  function crossword() {
    var c = cwLayout(), A = S.cwA || {}, done = S.cwDone;
    var s = '<div class="card"><img class="cwdeco" src="/santa/art/s/extras-crossword.webp" alt=""><label class="f">✏️ ' + L('სანტას კროსვორდი', "Santa's crossword") + '</label><p class="hint">' + (done ? L('ამოხსნილია ✓ ბრავო, დეტექტივო!', 'Solved ✓ Well done, detective!') : L('შეავსე უჯრები და დააჭირე „შემოწმება“.', 'Fill in the squares and press "Check".')) + '</p><div class="cw" style="grid-template-columns:repeat(' + c.cols + ',30px)">';
    for (var r = 0; r < c.rows; r++) for (var col = 0; col < c.cols; col++) {
      var k = r + ',' + col;
      s += c.grid[k] ? '<div class="cell">' + (c.num[k] ? '<span class="num">' + c.num[k] + '</span>' : '') + '<input maxlength="1" data-cw="' + k + '" value="' + esc(A[k] || '') + '" class="' + (S.cwChecked && A[k] ? (A[k] === c.grid[k] ? 'ok' : 'no') : '') + '" ' + (done ? 'disabled' : '') + ' autocomplete="off" autocapitalize="off"></div>' : '<div class="blank"></div>';
    }
    s += '</div><div style="font-size:14px;margin-top:8px">';
    [[0, L('ჰორიზონტალურად', 'Across')], [1, L('ვერტიკალურად', 'Down')]].forEach(function (d) { var ws = c.words.filter(function (w) { return w.dir === d[0]; }); if (ws.length) s += '<b>' + d[1] + '</b>' + ws.map(function (w) { return '<div>' + w.n + '. ' + esc(w.c) + ' <span class="hint">(' + w.w.length + ')</span></div>'; }).join(''); });
    s += '</div>' + (done ? '' : '<button class="btn wide" data-act="cwcheck" style="margin-top:10px">' + L('შემოწმება', 'Check') + '</button>') + '</div>';
    return s;
  }
  function hotline() {
    var s = '<div class="card" style="text-align:center"><label class="f">📞 Santa Hotline</label><p class="hint">' + L('საიდუმლო ნომერი შობის თარიღია: თვე და დღე. აკრიფე.', 'The secret number is Christmas Day: month and day. Dial it.') + '</p><div class="dialed" id="dialed">' + esc(S.dial || '') + '</div><div class="dial">';
    '123456789*0#'.split('').forEach(function (k) { s += '<button data-act="dial" data-k="' + k + '">' + k + '</button>'; });
    return s + '</div><button class="link" data-act="dialclear">' + L('წაშლა', 'Clear') + '</button></div>';
  }
  function report() {
    var n = O.nice || { kind: 80, humor: 70, punctual: 50, cookies: 90 }, v = O.verdict || 'nice';
    var s = '<div class="card"><label class="f">😇 Naughty or Nice</label><div class="report"><div style="text-align:center;font-weight:700;letter-spacing:.12em">' + L('ჩრდილოეთის პოლუსი · ოფიციალური ოქმი', 'NORTH POLE · OFFICIAL REPORT') + '</div><div style="text-align:center;margin:6px 0 14px">' + L('შეფასებულია: ', 'Subject: ') + esc(O.guest) + '</div>';
    [['kind', L('სიკეთე', 'Kindness')], ['humor', L('იუმორი', 'Sense of humour')], ['punctual', L('პუნქტუალობა', 'Punctuality')], ['cookies', L('ნამცხვრის ქურდობა', 'Cookie theft')]].forEach(function (c) { s += '<div class="row" style="justify-content:space-between"><span>' + c[1] + '</span><span>' + (n[c[0]] | 0) + '%</span></div><div class="bar"><i data-w="' + (n[c[0]] | 0) + '"></i></div>'; });
    s += '<div style="height:44px"></div><div class="verdict">' + (v === 'naughty' ? L('ცელქი 😈', 'NAUGHTY 😈') : v === 'both' ? L('ცოტ-ცოტა ორივე', 'A BIT OF BOTH') : L('კეთილი 😇', 'NICE 😇')) + '</div></div></div>';
    return s;
  }

  // ---------- pixel portrait: sharper every day ----------
  var PX = [6, 10, 16, 26, 42, 64];
  function pixelCard(day) {
    if (!O.pixel) return '';
    var lv = Math.min(PX.length - 1, [0, 0, 2, 3][day] + (S['pxe' + day] ? 1 : 0));
    return '<div class="card" style="text-align:center"><label class="f">🟥 ' + L('პიქსელური პორტრეტი', 'Pixel portrait') + '</label><p class="hint">' + L('სანტამ რაღაც გამოგიგზავნა, რაც მას გასცემს. ყოველ დღე უფრო მკაფიო ხდება.', 'Your Santa sent something that gives them away. It gets sharper every day.') + '</p>' +
      '<canvas id="pxc" class="pxc" width="480" height="480" data-n="' + PX[lv] + '"></canvas><div class="pxbar">' + PX.map(function (n, i) { return '<i class="' + (i <= lv ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      (S['pxe' + day] ? '<p class="hint">' + L('დღევანდელი გამკაფიოება გამოყენებულია. ხვალ უფრო მკაფიო იქნება.', "Today's sharpen is used. It gets clearer tomorrow.") + '</p>' : '<button class="btn ghost wide" data-act="pxe" data-d="' + day + '">✨ ' + L('ერთხელ გამკაფიოება დღეს', 'Sharpen once today') + '</button>') + '</div>';
  }
  var PXI = null;
  function drawPixels(c, n) {
    var go = function (im) {
      var x = c.getContext('2d'), t = document.createElement('canvas'), s = Math.min(im.width, im.height); t.width = t.height = n;
      var tx = t.getContext('2d'); tx.imageSmoothingEnabled = true; tx.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, n, n);
      x.imageSmoothingEnabled = false; x.clearRect(0, 0, 480, 480); x.drawImage(t, 0, 0, n, n, 0, 0, 480, 480);
      x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1; for (var i = 1; i < n; i++) { var p = Math.round(i * 480 / n) + 0.5; x.beginPath(); x.moveTo(p, 0); x.lineTo(p, 480); x.moveTo(0, p); x.lineTo(480, p); x.stroke(); }
    };
    if (PXI && PXI.complete) return go(PXI);
    PXI = new Image(); PXI.onload = function () { go(PXI); }; PXI.src = O.pixel;
  }
  // ---------- CCTV: grainy footage that clears with every "enhance" ----------
  function cctvCard() {
    var lv = S.cctv || 0, blur = [7, 4, 1.8, 0][lv], noise = [0.6, 0.42, 0.24, 0.1][lv], d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return '<div class="card"><label class="f">📹 ' + L('უსაფრთხოების კამერის ჩანაწერი', 'Security camera footage') + '</label><p class="hint">' + L('ჩრდილოეთის პოლუსის დაცვამ ეს ჩანაწერი იპოვა. გაადიდე, სანამ რამეს გაარჩევ.', 'North Pole security found this footage. Enhance it until you can make something out.') + '</p>' +
      '<div class="cctv"><img src="' + O.cctv + '" alt="" style="filter:grayscale(1) contrast(1.3) brightness(.9) blur(' + blur + 'px);transform:scale(' + (1.12 - lv * 0.04) + ')"><canvas id="noise" width="120" height="90" style="opacity:' + noise + '"></canvas><div class="scanl"></div>' +
      '<div class="hud"><span class="rec">● REC</span><span>CAM 0' + (2 + (O.code ? +O.code[0] % 7 : 1)) + '</span></div><div class="hud bot"><span id="ctime">' + pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + '</span><span>' + esc(O.cctvCap || L('ეჭვმიტანილი დაფიქსირდა', 'SUBJECT SPOTTED')) + '</span></div><div class="enh" id="enh">' + L('გადიდება…', 'ENHANCING…') + '</div></div>' +
      (lv < 3 ? '<button class="btn wide" data-act="enhance" style="margin-top:10px">🔍 ' + L('გაადიდე!', 'Enhance!') + ' (' + lv + '/3)</button>' : '<p class="hint" style="text-align:center;margin-top:8px">' + L('მაქსიმალური ხარისხი ✓', 'Maximum quality ✓') + '</p>') + '</div>';
  }
  var CC = 0;
  function cctvLoop() {
    var id = ++CC, last = 0;
    (function f(t) {
      var c = document.getElementById('noise'); if (!c || id !== CC) return;
      if (t - last > 70) {
        last = t; var x = c.getContext('2d'), im = x.createImageData(120, 90), d = im.data;
        for (var i = 0; i < d.length; i += 4) { var v = Math.random() * 255 | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
        x.putImageData(im, 0, 0);
        var tm = document.getElementById('ctime'); if (tm) { var n = new Date(); tm.textContent = tm.textContent.slice(0, 10) + ' ' + [n.getHours(), n.getMinutes(), n.getSeconds()].map(function (k) { return (k < 10 ? '0' : '') + k; }).join(':'); }
      }
      requestAnimationFrame(f);
    })(0);
  }
  // ---------- Message Back: the Santa's question with preset answers ----------
  function replyCard() {
    var ans = (O.mbA || []).map(T).filter(Boolean); if (!T(O.mbQ) || !ans.length) return '';
    var done = server.reply || S.reply;
    return '<div class="card"><label class="f">💬 ' + L('სანტა გეკითხება', 'Santa asks you') + '</label><div class="nb" style="padding-top:22%"><p style="font:700 20px/1.35 \'Special Elite\',\'Noto Serif Georgian\',serif;text-align:center;margin:0 0 12px">„' + esc(O.mbQ) + '“</p>' +
      (done ? '<p style="text-align:center;margin:0">' + L('შენი პასუხი: ', 'Your answer: ') + '<b>' + esc(done) + '</b></p><p class="hint" style="text-align:center">' + L('სანტამ უკვე ნახა ✓', 'Your Santa has it ✓') + '</p>'
        : ans.map(function (a) { return '<button class="btn ghost wide" data-act="reply" data-a="' + esc(a) + '" style="margin-bottom:8px;color:#3a2614;border-color:#b79a6c;background:#fffaf0">' + esc(a) + '</button>'; }).join('') + '<p class="hint" style="text-align:center;margin:0">' + L('ერთი პასუხი. სანტა მას ანონიმურად ნახავს.', 'One answer. Your Santa will see it.') + '</p>') + '</div></div>';
  }
  // ---------- secret coordinates: a decoder wheel ----------
  function cshift() { var k = +O.cshift; return k >= 1 && k <= 12 ? k : 5; }
  function rot(t, k) {
    return Array.from(String(t || '')).map(function (ch) {
      var c = ch.charCodeAt(0);
      if (c >= 0x10D0 && c <= 0x10F0) return String.fromCharCode(0x10D0 + ((c - 0x10D0 + k) % 33 + 33) % 33);
      if (c >= 97 && c <= 122) return String.fromCharCode(97 + ((c - 97 + k) % 26 + 26) % 26);
      if (c >= 65 && c <= 90) return String.fromCharCode(65 + ((c - 65 + k) % 26 + 26) % 26);
      return ch;
    }).join('');
  }
  function cipherCard() {
    if (!T(O.cipher)) return '';
    var k = S.cv || 0, ok = k === cshift(), enc = rot(T(O.cipher), cshift()), txt = rot(enc, -k);
    var abc = lang === 'ka' ? Array.from('აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ') : Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ'), n = abc.length;
    var ring = function (cls, ang) { return '<div class="' + cls + '" style="transform:rotate(' + ang + 'deg)">' + abc.map(function (ch, i) { return '<span style="transform:rotate(' + (i * 360 / n) + 'deg)">' + ch + '</span>'; }).join('') + '</div>'; };
    return '<div class="card" style="text-align:center"><label class="f">🧭 ' + L('საიდუმლო კოორდინატები', 'Secret coordinates') + '</label><p class="hint">' + L('სანტამ შეტყობინება დაშიფრა. ატრიალე დეშიფრატორი, სანამ ტექსტი არ გაიხსნება.', 'Your Santa encrypted a message. Turn the decoder until it makes sense.') + '</p>' +
      '<div class="ciph' + (ok ? ' ok' : '') + '">' + esc(txt) + '</div>' +
      '<div class="wheelc">' + ring('outer', 0) + ring('inner', -k * 360 / n) + '<div class="hubc">' + (ok ? '✓' : k) + '</div></div>' +
      '<div class="row" style="justify-content:center;gap:14px"><button class="btn ghost" data-act="cw" data-v="-1" style="flex:none;width:64px">◀</button><button class="btn ghost" data-act="cw" data-v="1" style="flex:none;width:64px">▶</button></div>' +
      (ok ? '<p class="ok" style="margin:10px 0 0">' + L('გაშიფრულია ✓', 'Decoded ✓') + '</p>' : '') + '</div>';
  }
  // ---------- detective certificate ----------
  var OFF = null;
  function makeCert() {
    var st = stats(), cx = canvasBase(), c = cx[0], x = cx[1];
    return new Promise(function (res) { if (OFF && OFF.complete) return res(OFF); OFF = new Image(); OFF.onload = function () { res(OFF); }; OFF.onerror = function () { res(null); }; OFF.src = '/santa/art/s/extras-official.webp'; }).then(function (im) {
      var W = 940, H = im ? Math.round(W * im.height / im.width) : 1300, y = 300;
      if (im) x.drawImage(im, 70, y, W, H); else { x.fillStyle = '#f4ead6'; x.fillRect(70, y, W, H); }
      x.textAlign = 'center'; x.fillStyle = '#3a2614';
      font(x, '700', 64, "'Playfair Display','Noto Serif Georgian',serif"); x.fillText(L('სერტიფიკატი', 'CERTIFICATE'), 540, y + 270);
      font(x, '400', 38, "'Noto Sans Georgian','Special Elite',sans-serif"); x.fillText(L('დეტექტიური ოსტატობისთვის', 'of Detective Excellence'), 540, y + 330);
      x.strokeStyle = '#a51f2a'; x.lineWidth = 3; x.beginPath(); x.moveTo(330, y + 368); x.lineTo(750, y + 368); x.stroke();
      font(x, '400', 34, "'Noto Sans Georgian',sans-serif"); x.fillText(L('გადაეცემა', 'Awarded to'), 540, y + 435);
      font(x, '600', 78, "'Noto Serif Georgian','Playfair Display',serif"); x.fillText(T(O.guest), 540, y + 525);
      font(x, '400', 34, "'Noto Sans Georgian',sans-serif");
      x.fillText(st.win ? L('საიდუმლო სანტას საქმის გახსნისთვის', 'for solving the case of the Secret Santa') : L('სამდღიანი თავდაუზოგავი გამოძიებისთვის', 'for three days of fearless investigation'), 540, y + 600);
      font(x, '700', 46, "'Noto Sans Georgian','Special Elite',sans-serif"); x.fillStyle = '#a51f2a'; x.fillText('„' + st.title + '“', 540, y + 685);
      x.fillStyle = '#3a2614'; font(x, '400', 34, "'Noto Sans Georgian','Special Elite',sans-serif"); x.fillText(L('დეტექტივის უნარი: ', 'Detective skills: ') + st.skill + '%', 540, y + 750);
      var d = new Date(); font(x, 'italic 400', 32, "'Playfair Display','Noto Serif Georgian',serif"); x.fillText(L('ჩრდილოეთის საიდუმლო ფოსტა · ', 'North Pole Secret Post · ') + d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(), 540, y + 815);
      footer(x); return c;
    });
  }

  // ---------- day 3 ----------
  function day3() {
    var s = top(L('დღე 3', 'Day 3'));
    if (S.final) return s + finale();
    s += stage('safe', bg('safe') + ly('safe-safe', 'shut') + ly('safe-open', 'open') + '<i class="flash"></i><div class="keyg' + (S.unlocked && !S.safe ? ' nudge' : '') + '">' + ly('safe-key', 'skey') + ly('safe-key-hand') + '</div>' + (S.unlocked && !S.safe ? '<div class="grab" id="kgrab"></div>' : ''),
      { cls: S.safe ? 'opened' : S.unlocked ? 'ready' : '', kick: L('დღე 3', 'DAY 3'), title: L('საიდუმლოს გახსნა', 'The Reveal'), cta: S.safe ? L('სეიფი ღიაა ↓', 'The safe is open ↓') : S.unlocked ? L('მიიტანე გასაღები საკეტთან ←', 'Drag the key to the lock ←') : L('ჯერ სეიფის კოდი იპოვე ↓', 'First, find the safe code ↓') });
    if (O.puzzle) s += puzzle();
    if (dossierHas() && S.dosOpen) s += dossier(3);
    s += cipherCard() + pixelCard(3);
    s += '<div class="wanted"><h3>' + L('იძებნება', 'WANTED') + '</h3><div style="letter-spacing:.2em;font-size:12px">' + L('საიდუმლო სანტა', 'SECRET SANTA') + '</div><div class="sil">?</div><ul style="padding-left:18px">' +
      '<li>' + esc(O.clue1) + '</li><li>' + esc(O.clue2) + '</li>' + (S.lie === +O.lie && T(O.bonus) ? '<li>' + esc(O.bonus) + '</li>' : '') + (T(O.emoji) ? '<li>' + esc(O.emoji) + '</li>' : '') + '<li><b>' + esc(O.clue3) + '</b></li></ul>' +
      '<div style="margin-top:10px;font-size:13px">' + L('კოდის მე-3 ციფრი: ', 'Code digit 3: ') + '<b style="font-size:20px">' + O.code[2] + '</b></div></div>';
    s += '<div class="card" style="margin-top:14px" id="safeCard"><label class="f" style="text-align:center">🔐 ' + (S.safe ? L('სეიფი გაიღო', 'The safe is open') : L('სეიფი', 'The safe')) + '</label>';
    if (!S.unlocked) {
      s += '<p class="hint" style="text-align:center">' + L('აკრიფე სამნიშნა კოდი, რომელიც სამ დღეში შეაგროვე.', 'Enter the three-digit code you collected over the three days.') + '</p><div class="code">' + [0, 1, 2].map(function (i) { return '<span>' + ((S.entry || '')[i] || '·') + '</span>'; }).join('') + '</div>' +
        '<div class="keys">' + '123456789'.split('').map(function (k) { return '<button data-act="key" data-k="' + k + '">' + k + '</button>'; }).join('') + '<button data-act="key" data-k="c">⌫</button><button data-act="key" data-k="0">0</button><button data-act="key" data-k="ok">✓</button></div>';
    } else if (!S.safe) {
      s += '<p style="text-align:center">' + L('კოდი სწორია! ახლა ზემოთ, სურათზე, გასაღები საკეტთან მიიტანე.', 'The code is right! Now, in the picture above, drag the key to the lock.') + '</p><button class="btn ghost wide" data-act="tokey">↑ ' + L('სეიფთან', 'To the safe') + '</button>';
    } else {
      s += '<p style="text-align:center;font:700 20px \'Special Elite\',serif">' + L('ეს შენი ბოლო შანსია.<br>ვინ არის შენი სანტა?', 'This is your final chance.<br>Who is your Secret Santa?') + '</p><input class="t" id="finalIn" maxlength="60" placeholder="' + L('სახელი', 'A name') + '"><button class="btn red wide" data-act="final" style="margin-top:10px">' + L('საბოლოო ვარაუდი', 'Make My Final Guess') + '</button>';
    }
    s += '</div>' + board(3) + ask(3);
    return s;
  }
  function puzzle() {
    if (!S.pz) { var a = [0, 1, 2, 3, 4, 5, 6, 7, 8]; do { a.sort(function () { return Math.random() - 0.5; }); } while (a.every(function (v, i) { return v === i; })); S.pz = a; keep(); }
    var done = S.pz.every(function (v, i) { return v === i; });
    var s = '<div class="card"><label class="f">🧩 ' + L('საიდუმლო ფაზლი', 'Secret puzzle') + '</label><p class="hint">' + (done ? L('აწყობილია ✓', 'Solved ✓') : L('შეეხე ორ ნაწილს, რომ ადგილები გაცვალონ.', 'Tap two pieces to swap them.')) + '</p><div class="puz">';
    S.pz.forEach(function (v, i) { s += '<button data-act="pz" data-i="' + i + '" class="' + (S.pzSel === i ? 'sel' : '') + '" style="background-image:url(' + O.puzzle + ');background-position:' + (v % 3) * 50 + '% ' + Math.floor(v / 3) * 50 + '%" aria-label="' + (i + 1) + '"></button>'; });
    return s + '</div></div>';
  }
  function finale() {
    var win = same(S.final, O.from), s = '<div class="result">' + (win ? '<h1>CASE SOLVED!</h1><p>' + L('შენ იპოვე შენი საიდუმლო სანტა!', 'You found your Secret Santa!') + '</p>' : '<h1>' + L('მოგატყუეს!', "You've been fooled!") + '</h1><p>' + L('შენი სანტა მთელი ეს დრო იყო…', 'Your Secret Santa was, all along…') + '</p>') + '</div>';
    s += '<div class="reveal-name">' + esc(O.from) + '</div>';
    s += '<div class="vs" style="margin-bottom:14px"><div><div class="facebox">' + SantaFace.svg(S.face || SantaFace.blank(), 150) + '</div><div class="hint">' + L('რაც წარმოვიდგინე', 'What I imagined') + '</div></div><div>' + (O.photo ? '<img src="' + O.photo + '" alt="">' : '<div class="facebox" style="font:600 22px \'Noto Serif Georgian\',serif;color:#0c1726">' + esc(O.from) + '</div>') + '<div class="hint">' + L('ჩემი ნამდვილი სანტა', 'My actual Santa') + '</div></div></div>';
    if (M.voiceReal) s += '<button class="btn wide" data-act="real" style="margin:0 0 14px">▶ ' + L('მოუსმინე ნამდვილ ხმას', 'Hear the real voice') + '</button>';
    s += '<div class="card paper"><div class="type">' + esc(O.reveal).replace(/\n/g, '<br>') + '<div style="text-align:right;margin-top:10px">— ' + esc(O.from) + '</div></div></div>';
    if (M.video) s += '<video src="' + M.video + '" controls playsinline style="width:100%;border-radius:14px;margin:0 0 14px"></video>';
    if (T(O.giftWhere)) s += '<div class="card" style="border-color:var(--gold);text-align:center"><label class="f">🎁 ' + L('შენი ნამდვილი საჩუქარი', 'Your real gift') + '</label><p style="font-size:18px;margin:0">' + esc(O.giftWhere) + '</p></div>';
    if (S.sus.length) s += '<div class="card"><label class="f">' + L('როგორ იცვლებოდა შენი ეჭვები', 'How your suspicions changed') + '</label>' + [1, 2, 3].map(function (d) { var n = S.sus.filter(function (x) { return x.d === d; }).map(function (x) { return esc(x.n) + ' ' + (x.p | 0) + '%' + (same(x.n, O.from) ? ' ✓' : ''); }); return n.length ? '<div class="check"><span><strong>' + L('დღე ', 'Day ') + d + ':</strong> ' + n.join(', ') + '</span></div>' : ''; }).join('') + '</div>';
    s += '<div class="card" style="text-align:center"><label class="f">' + L('Story-ს ბარათები', 'Story cards') + '</label><div class="row" style="gap:6px"><img id="cardImg" style="width:32%;border-radius:10px" alt=""><img id="vsImg" style="width:32%;border-radius:10px" alt=""><img id="certImg" style="width:32%;border-radius:10px" alt=""></div><div style="display:flex;flex-direction:column;gap:8px;margin-top:10px"><button class="btn" data-act="share" data-c="card">' + L('დეტექტივის შედეგის გაზიარება ✦', 'Share detective results ✦') + '</button><button class="btn ghost" data-act="share" data-c="vs">' + L('„რაც წარმოვიდგინე“ ბარათის გაზიარება', 'Share "What I imagined"') + '</button><button class="btn ghost" data-act="share" data-c="cert">🏅 ' + L('დეტექტივის სერტიფიკატის გაზიარება', 'Share my detective certificate') + '</button><button class="link" data-act="save">' + L('სამივე სურათის შენახვა', 'Save all three pictures') + '</button></div></div>';
    s += sendBack();
    return s;
  }
  var backRec = null, backBlob = null;
  function sendBack() {
    if (server.back || S.backSent) return '<div class="card" style="text-align:center"><label class="f">💌 ' + L('სიურპრიზი სანტასთვის', 'A surprise for your Santa') + '</label><p class="ok">' + L('დალუქული კონვერტი გაგზავნილია ✓', 'The sealed envelope is on its way ✓') + '</p></div>';
    return '<div class="card"><label class="f">💌 ' + L('დაუტოვე სანტას პატარა სიურპრიზი', 'Leave a little surprise for your Santa') + '</label><p class="hint">' + L('მადლობის წერილი, სელფი ან ხმოვანი. სანტას მის გვერდზე დალუქული კონვერტი დახვდება.', 'A thank-you note, a selfie or a voice message. Your Santa finds a sealed envelope on their page.') + '</p>' +
      '<textarea class="t" id="backText" maxlength="600" placeholder="' + L('მადლობა, სანტა…', 'Thank you, Santa…') + '">' + esc(S.backText || '') + '</textarea>' +
      '<div class="row" style="margin:10px 0"><button class="btn ghost" data-act="selfie" style="flex:1">' + (S.selfie ? '✓ ' + L('სელფი', 'Selfie') : '📷 ' + L('სელფი', 'Selfie')) + '</button><button class="btn ghost" data-act="backrec" style="flex:1">' + (backRec ? '■ ' + L('გაჩერება', 'Stop') : backBlob ? '✓ ' + L('ხმოვანი', 'Voice') : '🎤 ' + L('ხმოვანი', 'Voice')) + '</button></div><input type="file" accept="image/*" capture="user" hidden id="selfieIn">' +
      (S.selfie ? '<img class="thumb" src="' + S.selfie + '" alt="">' : '') + '<button class="btn wide" data-act="sendback">' + L('კონვერტის დალუქვა და გაგზავნა ✦', 'Seal and send ✦') + '</button></div>';
  }

  // ---------- Story cards ----------
  function stats() {
    var wrong = S.sus.filter(function (x) { return !same(x.n, O.from); }).length, win = same(S.final, O.from);
    var clues = 3 + (S.lie === +O.lie && T(O.bonus) ? 1 : 0) + (T(O.emoji) ? 1 : 0) + povs().length + Object.keys(server.qs || {}).filter(function (d) { return server.qs[d].a; }).length + (T(O.note1) ? 1 : 0) + (S.cwDone ? 1 : 0) + (S.cookie ? 1 : 0) + S.dos.length + (S.hot ? 1 : 0) + (S.cv === cshift() ? 1 : 0) + (S.cctv || 0 ? 1 : 0) + (O.pixel ? 1 : 0);
    var firstHit = S.sus.filter(function (x) { return same(x.n, O.from); }).map(function (x) { return x.d; })[0];
    var skill = win ? 100 - wrong * 7 - (firstHit ? (firstHit - 1) * 8 : 12) - (100 - povPoints()) / 4 + (S.lie === +O.lie ? 5 : -5) + (S.cwDone ? 4 : 0) : 38 - wrong * 6 + (S.lie === +O.lie ? 5 : 0) + (S.cwDone ? 4 : 0);
    skill = Math.max(3, Math.min(100, Math.round(skill)));
    var titles = win ? (skill >= 90 ? ['ოფისის შერლოკი', 'Sherlock of the Office'] : skill >= 70 ? ['სანტას ყველაზე დიდი კოშმარი', "Santa's Worst Nightmare"] : ['პროფესიონალი ზედმეტად მფიქრალი', 'Professional Overthinker'])
      : (wrong >= 3 ? ['ყველაზე შეცდა', 'Wrong About Everyone'] : ['ადვილად მოსატყუებელი', 'Easily Fooled']);
    return { wrong: wrong, clues: clues, skill: skill, title: L(titles[0], titles[1]), win: win };
  }
  function canvasBase() { var c = document.createElement('canvas'); c.width = 1080; c.height = 1920; var x = c.getContext('2d'); var g = x.createLinearGradient(0, 0, 0, 1920); g.addColorStop(0, '#173a52'); g.addColorStop(1, '#0a2421'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920); x.fillStyle = 'rgba(255,240,200,.7)'; for (var i = 0; i < 140; i++) { x.beginPath(); x.arc((i * 397) % 1080, (i * 911) % 1920, (i % 4) + 1, 0, 7); x.fill(); } return [c, x]; }
  function font(x, w, s, fam) { x.font = w + ' ' + s + 'px ' + (fam || "'Special Elite','Noto Serif Georgian',serif"); }
  function footer(x) { x.textAlign = 'center'; x.fillStyle = '#e9c27a'; font(x, '600', 56, "'Playfair Display',serif"); x.fillText('GiftSpell', 540, 1760); font(x, '400', 34, "'Noto Sans Georgian',sans-serif"); x.fillText('giftspell.shop/santa', 540, 1815); }
  function makeCard() {
    var st = stats(), cx = canvasBase(), c = cx[0], x = cx[1];
    x.fillStyle = '#e8d6ad'; x.fillRect(110, 280, 860, 1260); x.fillStyle = '#3a2614'; x.textAlign = 'center';
    font(x, '700', 46); x.fillText('SECRET SANTA INVESTIGATION', 540, 390);
    font(x, '600', 66, "'Noto Serif Georgian','Playfair Display',serif"); x.fillText(L('დეტექტივი ', 'Detective ') + T(O.guest), 540, 540);
    x.strokeStyle = '#3a2614'; x.lineWidth = 3; x.beginPath(); x.moveTo(220, 600); x.lineTo(860, 600); x.stroke();
    font(x, '400', 42, "'Noto Sans Georgian','Special Elite',sans-serif"); x.textAlign = 'left';
    [[L('გამოძიების დღეები', 'Days spent investigating'), '3'], [L('არასწორი ეჭვმიტანილები', 'Wrong suspects'), String(st.wrong)], [L('შეგროვებული მინიშნებები', 'Clues collected'), String(st.clues)], [L('ფოტო-ქულები', 'Photo points'), String(povPoints())]].forEach(function (r, i) { x.fillText(r[0], 190, 710 + i * 86); x.textAlign = 'right'; x.fillText(r[1], 890, 710 + i * 86); x.textAlign = 'left'; });
    x.textAlign = 'center'; font(x, '700', 54); x.fillText(L('დეტექტივის უნარი: ', 'Detective skills: ') + st.skill + '%', 540, 1110);
    x.save(); x.translate(540, 1270); x.rotate(-0.06); x.strokeStyle = '#a51f2a'; x.fillStyle = '#a51f2a'; x.lineWidth = 6; x.strokeRect(-390, -70, 780, 140); font(x, '700', 50, "'Noto Sans Georgian','Special Elite',sans-serif"); x.fillText(st.title, 0, 18); x.restore();
    x.fillStyle = '#3a2614'; font(x, '400', 40, "'Noto Sans Georgian',sans-serif"); x.fillText(st.win ? L('საქმე გახსნილია!', 'Case solved!') : L('მომავალ შობას გაგიმართლებს.', 'Better luck next Christmas.'), 540, 1450);
    footer(x); return Promise.resolve(c);
  }
  function makeVs() {
    var cx = canvasBase(), c = cx[0], x = cx[1];
    return new Promise(function (res) { if (!O.photo) return res(null); var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = O.photo; }).then(function (photo) {
      x.textAlign = 'center'; x.fillStyle = '#e9c27a'; font(x, '700', 60); x.fillText('SECRET SANTA', 540, 230);
      var box = function (y, label) { x.fillStyle = '#f4ead6'; x.fillRect(150, y, 780, 640); font(x, '700', 44, "'Noto Sans Georgian','Special Elite',sans-serif"); x.fillText(label, 540, y + 700); };
      box(290, L('რაც წარმოვიდგინე', 'What I imagined'));
      return SantaFace.image(S.face || SantaFace.blank()).then(function (face) {
        if (face) x.drawImage(face, 540 - 270, 305, 540, 594);
        box(1060, L('ჩემი ნამდვილი სანტა', 'My actual Santa'));
        if (photo) { var s = Math.max(760 / photo.width, 620 / photo.height), w = photo.width * s, h = photo.height * s; x.save(); x.beginPath(); x.rect(160, 1070, 760, 620); x.clip(); x.drawImage(photo, 540 - w / 2, 1380 - h / 2, w, h); x.restore(); }
        else { x.fillStyle = '#3a2614'; font(x, '600', 90, "'Noto Serif Georgian','Playfair Display',serif"); x.fillText(T(O.from), 540, 1400); }
        footer(x); return c;
      });
    });
  }
  function blobOf(p) { return p.then(function (c) { return new Promise(function (r) { c.toBlob(r, 'image/png'); }); }); }

  // ---------- the drama before the answer ----------
  function drama(done) {
    var d = document.getElementById('drama'), t = document.getElementById('dtext'), dial = document.getElementById('ddial'); d.classList.add('on'); d.style.background = '#000';
    ac(); tick(6); t.textContent = '…';
    setTimeout(function () { heart(4); dial.style.transform = 'rotate(' + (720 + 140) + 'deg)'; t.textContent = L('სეიფის მექანიზმი ტრიალებს…', 'The safe mechanism turns…'); }, 2600);
    setTimeout(function () { tone(90, 0, 0.6, 0.4, 'sawtooth'); t.textContent = L('კარი იღება…', 'The door opens…'); d.style.background = '#fff8e6'; t.style.color = '#2b2018'; }, 5600);
    setTimeout(function () { d.classList.remove('on'); t.style.color = ''; chime(); confetti(); done(); }, 6600);
  }
  function confetti() {
    var c = document.getElementById('confetti'), x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, P = [], cols = ['#e9c27a', '#a51f2a', '#fff', '#9be3b0', '#7fb3ff'];
    for (var i = 0; i < 160; i++) P.push({ x: W / 2, y: H / 3, vx: (Math.random() - .5) * 12, vy: Math.random() * -12 - 2, s: 4 + Math.random() * 6, c: cols[i % 5], r: Math.random() * 6 });
    var t0 = performance.now();
    (function loop(t) { x.clearRect(0, 0, W, H); P.forEach(function (p) { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += 0.1; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }); if (t - t0 < 4000) requestAnimationFrame(loop); else x.clearRect(0, 0, W, H); })(t0);
  }

  // ---------- interactive bits after each render ----------
  function hold(el, ms, onDone, hintId, tickFn) {
    var tm = null, iv = null;
    var stop = function (msg) { el.classList.remove('on'); clearTimeout(tm); clearInterval(iv); var h = hintId && document.getElementById(hintId); if (h && msg) h.textContent = msg; };
    el.onpointerdown = function (e) { e.preventDefault(); ac(); el.classList.add('on'); var h = hintId && document.getElementById(hintId); if (h) h.textContent = L('სკანირება…', 'Scanning…'); iv = setInterval(tickFn || function () { tone(600 + Math.random() * 900, 0, 0.06, 0.08, 'square'); }, 140); tm = setTimeout(function () { stop(); onDone(); }, ms); };
    el.onpointerup = el.onpointerleave = el.onpointercancel = function () { if (el.classList.contains('on')) stop(L('თითი ბოლომდე უნდა გეჭიროს.', 'Keep your finger on it until the end.')); };
  }
  function wire() {
    var cv = document.getElementById('scr1');
    if (cv) {
      var box = cv.parentNode, r = box.getBoundingClientRect(), dpr = devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr; var x = cv.getContext('2d'); x.scale(dpr, dpr);
      var g = x.createLinearGradient(0, 0, r.width, r.height); g.addColorStop(0, '#c9a24e'); g.addColorStop(.5, '#f3dc9a'); g.addColorStop(1, '#a8862f'); x.fillStyle = g; x.fillRect(0, 0, r.width, r.height);
      x.fillStyle = '#5b4318'; x.font = "600 16px 'Noto Sans Georgian',sans-serif"; x.textAlign = 'center'; x.fillText(L('გადაფხეკე აქ ✦', 'Scratch here ✦'), r.width / 2, r.height / 2 + 6);
      x.globalCompositeOperation = 'destination-out'; var down = false, n = 0;
      var at = function (e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
      var last = null, scr = function (e) { if (!down) return; var p = at(e); x.lineWidth = 44; x.lineCap = 'round'; x.beginPath(); x.moveTo((last || p)[0], (last || p)[1]); x.lineTo(p[0], p[1]); x.stroke(); last = p; if (++n % 8 === 0) check(); };
      var check = function () { var d = x.getImageData(0, 0, cv.width, cv.height).data, c = 0; for (var i = 3; i < d.length; i += 64) if (d[i] === 0) c++; if (c / (d.length / 64) > 0.5) { cv.remove(); S.d0 = 1; keep(); chime(); } };
      cv.onpointerdown = function (e) { down = true; last = null; cv.setPointerCapture(e.pointerId); scr(e); }; cv.onpointermove = scr; cv.onpointerup = function () { down = false; last = null; check(); };
    }
    var uv = document.getElementById('uv');
    if (uv) { var mv = function (e) { var b = uv.getBoundingClientRect(); uv.style.setProperty('--x', (e.clientX - b.left) + 'px'); uv.style.setProperty('--y', (e.clientY - b.top) + 'px'); if (!S.d1) { S.d1 = 1; keep(); } }; uv.onpointerdown = function (e) { uv.setPointerCapture(e.pointerId); mv(e); }; uv.onpointermove = mv; }
    var sp = document.getElementById('st_photo');
    if (sp) {
      var lg = document.getElementById('lensg'), gb = document.getElementById('grab'), mgv = document.getElementById('magv'), zm = document.getElementById('zoom');
      var place = function () {
        var r = sp.getBoundingClientRect(), ox = (S.lx || 0) * r.width, oy = (S.ly || 0) * r.height, X = r.width * 0.4343 + ox, Y = r.height * 0.46875 + oy;
        if (!lg.classList.contains('in') || lg.getAnimations && !lg.getAnimations().length) lg.style.transform = 'translate(' + ox + 'px,' + oy + 'px)';
        gb.style.left = X + 'px'; gb.style.top = Y + 'px';
        mgv.style.clipPath = mgv.style.webkitClipPath = 'circle(' + (r.width * 0.1463) + 'px at ' + X + 'px ' + Y + 'px)'; zm.style.transformOrigin = X + 'px ' + Y + 'px';
      };
      lg.addEventListener('animationend', function () { lg.classList.remove('in'); place(); });
      var gx = null, gy, lx0, ly0;
      gb.onpointerdown = function (e) { e.preventDefault(); gx = e.clientX; gy = e.clientY; lx0 = S.lx || 0; ly0 = S.ly || 0; lg.classList.remove('in'); gb.setPointerCapture(e.pointerId); };
      gb.onpointermove = function (e) { if (gx == null) return; var r = sp.getBoundingClientRect(); S.lx = Math.max(-0.33, Math.min(0.36, lx0 + (e.clientX - gx) / r.width)); S.ly = Math.max(-0.2, Math.min(0.24, ly0 + (e.clientY - gy) / r.height)); place(); };
      gb.onpointerup = gb.onpointercancel = function () { if (gx == null) return; gx = null; keep(); };
      place(); window.onresize = place;
    }
    var sc = document.getElementById('scan');
    if (sc) { var ndl = document.getElementById('ndl'); hold(sc, 2200, function () { S.lie = S.pick; keep(); var hit = S.lie === +O.lie; if (hit) buzz(); else tone(880, 0, 0.3, 0.2, 'triangle'); render(); var c2 = document.getElementById('ld'); if (c2) c2.classList.add(hit ? 'flash-red' : 'flash-green'); }, 'scanHint', function () { if (ndl) ndl.style.transform = 'rotate(' + (Math.random() * 120 - 60) + 'deg)'; tone(600 + Math.random() * 900, 0, 0.06, 0.08, 'square'); }); }
    var fp = document.getElementById('fp');
    if (fp) hold(fp, 1600, function () { S.dosOpen = 1; keep(); chime(); render(); }, 'fpHint');
    document.querySelectorAll('.report .bar i').forEach(function (b) { setTimeout(function () { b.style.width = b.getAttribute('data-w') + '%'; }, 200); });
    var kgb = document.getElementById('kgrab'), ss = document.getElementById('st_safe');
    if (kgb && ss) {
      var kg = ss.querySelector('.keyg'), kx = null, cur = 0.18, moved = 0;
      var done = function () {
        kg.style.transform = ''; kg.classList.remove('nudge'); ss.classList.remove('ready', 'drag'); ss.classList.add('turn'); kgb.remove();
        tone(1400, 0.15, 0.05, 0.2, 'square'); tone(900, 0.5, 0.08, 0.25, 'square');
        setTimeout(function () { ss.classList.add('opened'); var c3 = document.getElementById('cta_safe'); if (c3) c3.textContent = L('სეიფი იღება…', 'The safe is opening…'); tone(110, 0, 0.9, 0.25, 'sawtooth'); sparkle(); }, 900);
        setTimeout(function () { chime(); S.safe = 1; S.d2 = 1; keep(); render(); var c = document.getElementById('safeCard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 2600);
      };
      kgb.onpointerdown = function (e) { e.preventDefault(); ac(); kx = e.clientX; moved = 0; kg.classList.remove('nudge'); ss.classList.add('drag'); kgb.setPointerCapture(e.pointerId); };
      kgb.onpointermove = function (e) { if (kx == null) return; var w = ss.getBoundingClientRect().width; moved = Math.max(moved, Math.abs(e.clientX - kx)); cur = Math.max(0, Math.min(0.6, 0.18 + (e.clientX - kx) / w)); kg.style.transform = 'translateX(' + (cur * 100) + 'cqw)'; };
      kgb.onpointerup = kgb.onpointercancel = function () { if (kx == null) return; kx = null; ss.classList.remove('drag'); if (cur < 0.05 || moved < 6) { cur = 0; done(); } else { kg.style.transform = ''; cur = 0.18; } };
    }
    var im = document.getElementById('cardImg'); if (im) blobOf(makeCard()).then(function (b) { im.src = URL.createObjectURL(b); });
    var vi = document.getElementById('vsImg'); if (vi) blobOf(makeVs()).then(function (b) { vi.src = URL.createObjectURL(b); });
    var ci = document.getElementById('certImg'); if (ci) blobOf(makeCert()).then(function (b) { ci.src = URL.createObjectURL(b); });
    var pc = document.getElementById('pxc'); if (pc) drawPixels(pc, +pc.getAttribute('data-n'));
    if (document.getElementById('noise')) cctvLoop();
  }
  var audio = null;
  function playUrl(u, end) { if (audio) audio.pause(); audio = new Audio(u); audio.onended = end || null; audio.play().catch(function () {}); }

  function render() {
    var y = scrollY, s = view === 'd1' ? day1() : view === 'd2' ? day2() : view === 'd3' ? day3() : home();
    if (preview) s = '<div style="margin:0 0 12px"><a class="pill" href="/santa/create#review" style="text-decoration:none;display:inline-grid;place-items:center;background:var(--gold);color:#2a1018;border:0">‹ ' + L('შეკვეთაზე დაბრუნება', 'Back to my order') + '</a> <span class="hint">' + L('ასე დაინახავს ადრესატი', 'This is what your recipient sees') + '</span></div>' + s;
    document.getElementById('app').innerHTML = s; wire(); scrollTo(0, y);
  }
  function go(v) { var n = +v.slice(1); if (v !== 'home' && n > open) { SS.toast(L('ეს დღე ჯერ დაკეტილია.', 'This day is still locked.')); return; } view = v; if (n) { S['done' + n] = 1; keep(); } if (v === 'd1' && !S.call) ringStart(); else ringStop(); render(); scrollTo(0, 0); }

  // ---------- the opening envelope ----------
  function intro() {
    var el = document.createElement('div'); el.id = 'intro';
    el.innerHTML = stage('intro', bg('intro') + '<div class="grp in"><div class="env">' + ly('intro-envelope') + ly('intro-seal', 'seal') + '</div>' + ly('intro-hand', 'hand') + '</div><i class="sealglow"></i>',
      { act: 'openintro', title: L('საიდუმლო სანტა', 'Secret Santa'), sub: L('ადრესატი: ', 'For ') + esc(O.guest), cta: L('შეეხე, რომ გახსნა', 'Tap to open') });
    document.body.appendChild(el);
  }
  function openIntro() {
    var el = document.getElementById('intro'); if (!el || el.classList.contains('busy')) return; el.classList.add('busy'); ac();
    el.querySelector('.stage').classList.add('open'); setTimeout(function () { tone(220, 0, 0.12, 0.3, 'square'); tone(160, 0.06, 0.1, 0.25, 'square'); }, 400); setTimeout(sparkle, 650);
    S.intro = 1; keep(); setTimeout(function () { el.classList.add('gone'); }, 1500); setTimeout(function () { el.remove(); }, 2500);
  }

  // ---------- recording the voice message for Santa ----------
  function backToggle() {
    if (backRec) { backRec.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { SS.toast(L('ეს ბრაუზერი ხმას ვერ იწერს.', "This browser can't record."), 5000); return; }
    SS.mic().then(function (s) {
      var mr = new MediaRecorder(s), ch = []; mr.ondataavailable = function (e) { if (e.data && e.data.size) ch.push(e.data); };
      mr.onstop = function () { SS.micRelease(); backBlob = new Blob(ch, { type: mr.mimeType || 'audio/mp4' }); backRec = null; render(); };
      mr.start(); backRec = mr; setTimeout(function () { if (backRec === mr) mr.stop(); }, 60000); render();
    }).catch(function (e) { SS.toast(SS.micError(e), 7000); });
  }
  function sendBackNow() {
    var text = T((document.getElementById('backText') || {}).value);
    if (!text && !S.selfie && !backBlob) { SS.toast(L('დაწერე, გადაიღე ან ჩაწერე რამე.', 'Write, snap or record something first.')); return; }
    if (preview) { S.backSent = 1; keep(); SS.toast(L('ნახვის რეჟიმი: ნამდვილ საჩუქარში ეს სანტას მიუვა.', 'Preview: in the real gift this goes to your Santa.'), 5000); render(); return; }
    var up = backBlob ? api('santa/back-url', { t: token }).then(function (u) { return fetch(u.url, { method: 'PUT', headers: { 'Content-Type': backBlob.type || 'audio/mp4', 'x-upsert': 'true' }, body: backBlob }); }).then(function (r) { return r.ok; }) : Promise.resolve(false);
    up.then(function (voice) { return api('santa/back', { t: token, text: text, selfie: S.selfie || null, voice: voice }); })
      .then(function () { S.backSent = 1; keep(); chime(); render(); }, function () { SS.toast(L('ვერ გაიგზავნა. სცადე თავიდან.', "Couldn't send. Try again.")); });
  }

  // ---------- events ----------
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'backText') { S.backText = t.value; keep(); return; }
    var ck = t.getAttribute && t.getAttribute('data-cw');
    if (ck) {
      S.cwA = S.cwA || {}; var v = Array.from(up(t.value)).pop() || ''; t.value = v; S.cwA[ck] = v; S.cwChecked = 0; t.className = ''; keep();
      if (v) { var c = cwLayout(), p = ck.split(',').map(Number), w = c.words.filter(function (w) { return w.dir === 0 ? w.r === p[0] && p[1] >= w.col && p[1] < w.col + w.w.length : w.col === p[1] && p[0] >= w.r && p[0] < w.r + w.w.length; })[0];
        if (w) { var nk = w.dir ? (p[0] + 1) + ',' + p[1] : p[0] + ',' + (p[1] + 1), nx = document.querySelector('[data-cw="' + nk + '"]'); if (nx) nx.focus(); } }
      return;
    }
    var i = t.getAttribute && t.getAttribute('data-sus'); if (i == null) return;
    S.sus[+i].p = +t.value; keep(); var lab = t.parentNode.querySelector('span'); if (lab) lab.textContent = t.value + '%';
  });
  document.addEventListener('change', function (e) {
    var i = e.target.getAttribute && e.target.getAttribute('data-sus'); if (i != null && !preview && token) api('santa/guess', { t: token, name: S.sus[+i].n, day: open, p: +e.target.value });
    if (e.target.id === 'selfieIn' && e.target.files[0]) SS.readImg(e.target.files[0], 900).then(function (u) { if (u) { S.selfie = u; keep(); render(); } });
  });
  document.addEventListener('click', function (e) {
    var g = e.target.closest && e.target.closest('[data-go]'); if (g) { ac(); go(g.getAttribute('data-go')); return; }
    var fc = e.target.closest && e.target.closest('[data-face]');
    if (fc) { S.face = S.face || SantaFace.blank(); S.face[fc.getAttribute('data-face')] = +fc.getAttribute('data-i'); keep(); render(); return; }
    var b = e.target.closest && e.target.closest('[data-act]'); if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'openintro') openIntro();
    if (a === 'down') { var nx = b.nextElementSibling; if (nx) nx.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    if (a === 'answer') {
      ringStop(); ac(); b.classList.remove('ringing'); b.classList.add('pick'); b.removeAttribute('data-act'); setTimeout(function () { b.classList.remove('pick'); b.classList.add('talk'); }, 1500);
      var ct = document.getElementById('cta_call'); if (ct) ct.textContent = L('საუბარი უცნობ ნომერთან…', 'On the line with an unknown number…');
      var box = document.getElementById('callbox'), fin = function () { S.call = 1; keep(); render(); };
      box.innerHTML = '<div class="card" style="text-align:center"><div style="font-size:13px;color:#a9b8c4">' + L('საუბარი უცნობ ნომერთან…', 'On the line with an unknown number…') + '</div><div style="font-size:40px;margin:6px 0">📞</div><div id="calltext"></div><button class="btn red" data-act="hang" style="margin-top:8px">' + L('ყურმილის დადება', 'Hang up') + '</button></div>';
      if (mainVoice()) setTimeout(function () { playUrl(mainVoice(), fin); }, 1100);
      else if (T(O.note1) && lang === 'en' && 'speechSynthesis' in window) { var u = new SpeechSynthesisUtterance(O.note1); u.pitch = 0.2; u.rate = 0.85; u.onend = fin; speechSynthesis.speak(u); }
      else { document.getElementById('calltext').innerHTML = '<div class="slip">' + esc(O.note1) + '</div>'; setTimeout(fin, 7000); }
    }
    if (a === 'hang') { if (audio) audio.pause(); try { speechSynthesis.cancel(); } catch (er) {} S.call = 1; keep(); render(); }
    if (a === 'replay' && mainVoice()) playUrl(mainVoice());
    if (a === 'spin' && S.spins > 0) {
      var have = VOICES.filter(function (v) { return M['v_' + v[0]]; }), k = Math.floor(Math.random() * have.length), v = have[k];
      S.spins--; S.rot = (S.rot || 0) + 1440 + Math.floor(Math.random() * 360); keep();
      var w = document.getElementById('wheel'); if (w) w.style.transform = 'rotate(' + S.rot + 'deg)';
      for (var i = 0; i < 16; i++) tone(900, i * 0.13 * (1 + i / 16), 0.03, 0.08, 'square');
      setTimeout(function () { S.lastV = v[1] + ' ' + L(v[2], v[3]); keep(); render(); playUrl(M['v_' + v[0]]); }, 2500);
    }
    if (a === 'cookie') { b.classList.add('crack'); ac(); tone(900, 0, 0.05, 0.2, 'square'); tone(500, 0.05, 0.08, 0.2, 'square'); setTimeout(function () { S.cookie = 1; keep(); sparkle(); render(); }, 600); }
    if (a === 'unred') { var di = +b.getAttribute('data-i'); if (S.dos.indexOf(di) < 0) S.dos.push(di); keep(); tone(1200, 0, 0.05, 0.1); render(); }
    if (a === 'cwcheck') { var c = cwLayout(), A = S.cwA || {}, all = Object.keys(c.grid).every(function (k) { return A[k] === c.grid[k]; }); S.cwChecked = 1; if (all) { S.cwDone = 1; chime(); } else buzz(); keep(); render(); }
    if (a === 'dial') { S.dial = ((S.dial || '') + b.getAttribute('data-k')).slice(-6); keep(); tone(700 + '123456789*0#'.indexOf(b.getAttribute('data-k')) * 40, 0, 0.12, 0.15); document.getElementById('dialed').textContent = S.dial; if (S.dial.slice(-4) === HOTLINE) { S.hot = 1; keep(); setTimeout(function () { for (var i = 0; i < 6; i++) { tone(440, i * 0.1, 0.09, 0.08); tone(480, i * 0.1, 0.09, 0.08); } setTimeout(function () { playUrl(M.hotline); }, 1400); }, 300); } }
    if (a === 'dialclear') { S.dial = ''; keep(); render(); }
    if (a === 'sus') { var inp = document.getElementById('susIn'), n = T(inp && inp.value); if (!n) return; var d = +b.getAttribute('data-d'); S.sus.push({ n: n, d: d, p: 50 }); keep(); if (!preview && token) api('santa/guess', { t: token, name: n, day: d, p: 50 }); render(); }
    if (a === 'cross') { var ci = +b.getAttribute('data-i'); S.sus[ci].x = !S.sus[ci].x; keep(); render(); }
    if (a === 'pick' && S.lie == null) { S.pick = +b.getAttribute('data-i'); keep(); render(); }
    if (a === 'zoom') { var zi = +b.getAttribute('data-i'); S.pov[zi] = Math.min(ZOOM.length - 1, (S.pov[zi] || 0) + 1); keep(); tone(500, 0, 0.08, 0.1); render(); }
    if (a === 'pz') {
      var pi = +b.getAttribute('data-i');
      if (S.pzSel == null) S.pzSel = pi; else { var t = S.pz[pi]; S.pz[pi] = S.pz[S.pzSel]; S.pz[S.pzSel] = t; S.pzSel = null; tone(700, 0, 0.05, 0.1); if (S.pz.every(function (v, i) { return v === i; })) chime(); }
      keep(); render();
    }
    if (a === 'ask') {
      var q = T(document.getElementById('qIn').value), day = +b.getAttribute('data-d'); if (!q) return;
      if (preview) { server.qs = server.qs || {}; server.qs[day] = { q: q, a: null }; SS.toast(L('ნახვის რეჟიმი: ნამდვილ საჩუქარში კითხვა სანტას მეილზე მიუვა.', 'Preview: in the real gift the question is emailed to Santa.'), 5000); render(); return; }
      api('santa/ask', { t: token, q: q, day: day }).then(function (r) { if (r.santa) server = r.santa; render(); });
    }
    if (a === 'play3' && M.answer3) playUrl(M.answer3);
    if (a === 'pxe') { S['pxe' + b.getAttribute('data-d')] = 1; keep(); sparkle(); render(); }
    if (a === 'enhance' && (S.cctv || 0) < 3) { var en = document.getElementById('enh'); if (en) en.classList.add('on'); for (var ei = 0; ei < 8; ei++) tone(1200 + ei * 90, ei * 0.12, 0.05, 0.08, 'square'); b.disabled = true; setTimeout(function () { S.cctv = (S.cctv || 0) + 1; keep(); if (S.cctv === 3) chime(); render(); }, 1300); }
    if (a === 'cw' && b.closest('.card').querySelector('.ciph')) { S.cv = Math.max(0, Math.min(12, (S.cv || 0) + +b.getAttribute('data-v'))); keep(); tone(900, 0, 0.04, 0.1, 'square'); if (S.cv === cshift()) chime(); render(); }
    if (a === 'reply') { var ra = b.getAttribute('data-a'); if (preview || !token) { S.reply = ra; keep(); sparkle(); render(); return; } b.disabled = true; api('santa/reply', { t: token, q: O.mbQ, a: ra }).then(function (r) { if (r.santa) server = r.santa; S.reply = ra; keep(); sparkle(); render(); }, function () { b.disabled = false; SS.toast(L('ვერ გაიგზავნა. სცადე თავიდან.', "Couldn't send. Try again.")); }); }
    if (a === 'tokey') { var st4 = document.getElementById('st_safe'); if (st4) st4.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    if (a === 'key') {
      var k2 = b.getAttribute('data-k'); S.entry = S.entry || '';
      if (k2 === 'c') S.entry = S.entry.slice(0, -1); else if (k2 === 'ok') {
        if (S.entry === O.code) { S.unlocked = 1; chime(); keep(); render(); var st3 = document.getElementById('st_safe'); if (st3) st3.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } else { buzz(); setTimeout(function () { var sf = document.getElementById('st_safe'); if (sf) sf.classList.add('shake'); }, 30); SS.toast(L('არასწორი კოდი. ციფრები სამივე დღეშია დამალული.', 'Wrong code. The digits are hidden across the three days.')); S.entry = ''; }
      } else if (S.entry.length < 3) { S.entry += k2; tone(900, 0, 0.05, 0.1, 'square'); }
      keep(); render();
    }
    if (a === 'final') { var fg = T(document.getElementById('finalIn').value); if (!fg) return; S.final = fg; keep(); if (!preview && token) api('santa/guess', { t: token, name: fg, day: 3, final: true }); drama(function () { render(); scrollTo(0, 0); }); }
    if (a === 'real' && M.voiceReal) playUrl(M.voiceReal);
    if (a === 'save') [['card', makeCard], ['vs', makeVs], ['cert', makeCert]].forEach(function (c) { blobOf(c[1]()).then(function (bl) { var l = document.createElement('a'); l.href = URL.createObjectURL(bl); l.download = 'secret-santa-' + c[0] + '.png'; document.body.appendChild(l); l.click(); l.remove(); }); });
    if (a === 'share') { var which = b.getAttribute('data-c'); blobOf(which === 'vs' ? makeVs() : which === 'cert' ? makeCert() : makeCard()).then(function (bl) { var file = new File([bl], 'secret-santa-' + which + '.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).catch(function () {}); else SS.toast(L('შეინახე სურათი და Story-ში ატვირთე.', 'Save the picture and add it to your Story.')); }); }
    if (a === 'selfie') document.getElementById('selfieIn').click();
    if (a === 'backrec') backToggle();
    if (a === 'sendback') sendBackNow();
  });

  // ---------- start ----------
  function dayIndex(iso) { var a = new Date(iso), n = new Date(); var d0 = new Date(a.getFullYear(), a.getMonth(), a.getDate()), d1 = new Date(n.getFullYear(), n.getMonth(), n.getDate()); return Math.round((d1 - d0) / 864e5) + 1; }
  function begin() {
    load(); lang = O.lang === 'ka' ? 'ka' : 'en'; document.documentElement.lang = lang; open = preview ? 3 : Math.max(1, Math.min(3, dayIndex(opened))); if (!/^\d{3}$/.test(O.code || '')) O.code = '123';
    SS.snow(); var h = (location.hash || '').slice(1); view = /^d[123]$/.test(h) ? h : 'home'; if (view !== 'home' && +view[1] > open) view = 'home'; render(); if (view === 'd1' && !S.call) ringStart();
    if (!S.intro && view === 'home') intro();
  }
  var VK = VOICES.map(function (v) { return 'v_' + v[0]; });
  if (preview) {
    SS.get('form').then(function (f) {
      if (!f) { document.getElementById('app').innerHTML = '<p style="margin-top:30vh;text-align:center">' + SS.L('ჯერ შეავსე შეკვეთა.', 'Fill in the order first.') + ' <a href="/santa/create">→</a></p>'; return; }
      O = f; opened = new Date().toISOString();
      return Promise.all(VK.concat(['hotline', 'voiceReal', 'video']).map(function (k) { return f[k] ? SS.get(k).then(function (b) { if (b) M[k] = URL.createObjectURL(b); }) : null; })).then(begin);
    });
  } else if (token) {
    fetch('/api/guest?t=' + token + '&tz=' + encodeURIComponent((Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '')).then(function (r) { return r.json(); }).then(function (g) {
      if (!g || !g.order) throw new Error('nf');
      opened = g.openedAt; server = g.santa || server; M = g.media || {};
      return fetch(g.order).then(function (r) { return r.json(); }).then(function (o) { O = o; begin(); });
    }).catch(function () { document.getElementById('app').innerHTML = '<p style="margin-top:30vh;text-align:center">' + SS.L('ეს ბმული ვერ მოიძებნა. შეამოწმე, მთლიანად დააკოპირე თუ არა.', "This link wasn't found. Check that it was copied in full.") + '</p>'; });
  } else location.replace('/santa/');
})();
