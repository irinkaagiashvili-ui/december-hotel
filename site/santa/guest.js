/* Secret Santa · the recipient's three days */
(function () {
  var esc = SS.esc, O = null, M = {}, lang = 'en', preview = /[?&]preview=1/.test(location.search), token = (location.pathname.match(/^\/s\/([A-Za-z0-9_-]+)/) || [])[1];
  var open = 1, opened = null, S = {}, server = { qs: {}, back: false }, view = 'home';
  var L = function (ka, en) { return lang === 'ka' ? ka : en; };
  var T = function (s) { return String(s || '').trim(); };
  var VOICES = [['santa', '🎅', 'სანტა', 'Santa'], ['elf', '🧝', 'ელფი', 'Elf'], ['robot', '🤖', 'რობოტი', 'Robot'], ['opera', '🎭', 'ოპერის მომღერალი', 'Opera singer'], ['monster', '👹', 'მონსტრი', 'Monster'], ['helium', '🎈', 'ჰელიუმის ბუშტი', 'Helium balloon'], ['alien', '👽', 'უცხოპლანეტელი', 'Alien']];
  var ZOOM = [7, 4.5, 3, 1.8, 1];

  // ---------- this recipient's own progress, kept on the phone ----------
  var KEY = 'tds_g_' + (token || 'preview');
  function load() { try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { S = {}; } S.sus = S.sus || []; S.pov = S.pov || [0, 0, 0]; if (S.spins == null) S.spins = 3; }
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

  // ---------- shared pieces ----------
  function top(t) { return '<div class="top back"><button class="pill" data-go="home">‹ ' + L('საქმე', 'Case file') + '</button><div class="brand" style="font-size:19px;text-align:right">' + t + '</div></div>'; }
  function codeBox() { var c = O.code || '000'; return '<div class="code">' + [0, 1, 2].map(function (i) { return '<span>' + (S['d' + i] ? c[i] : '·') + '</span>'; }).join('') + '</div>'; }
  function board(day) {
    var s = '<div class="card"><label class="f">' + L('ეჭვმიტანილთა დაფა', 'The suspect board') + '</label><p class="hint">' + L('დაამატე, ვინ შეიძლება იყოს შენი სანტა, და დააყენე ეჭვის დონე.', 'Add who your Santa might be and set how suspicious they are.') + '</p><div class="board">';
    s += S.sus.length ? S.sus.map(function (x, i) {
      return '<div class="pin"><div class="row" style="justify-content:space-between"><b style="' + (x.x ? 'text-decoration:line-through;opacity:.5' : '') + '">' + esc(x.n) + '</b><span style="font:700 18px \'Special Elite\',monospace;color:#b3262e">' + (x.p | 0) + '%</span></div>' +
        '<input type="range" min="0" max="100" step="5" value="' + (x.p | 0) + '" data-sus="' + i + '" aria-label="' + esc(x.n) + '"><div class="row" style="justify-content:space-between;font-size:12px;color:#7a6a55"><span>' + L('დღე ', 'day ') + x.d + '</span><button class="link" style="color:#b3262e;padding:0" data-act="cross" data-i="' + i + '">' + (x.x ? L('დაბრუნება', 'undo') : L('გადახაზვა', 'cross out')) + '</button></div></div>';
    }).join('') : '<p style="color:#fff8;margin:0 0 10px;text-align:center">' + L('დაფა ცარიელია', 'The board is empty') + '</p>';
    s += '<div class="row"><input class="t" id="susIn" maxlength="40" placeholder="' + L('სახელი', 'A name') + '" style="background:#fffbe9;color:#222"><button class="btn red" data-act="sus" data-d="' + day + '" style="flex:none">+</button></div></div></div>';
    return s;
  }
  function ask(day) {
    var q = (server.qs || {})[day], rule = [L('დღეს სანტას მხოლოდ ემოჯებით შეუძლია პასუხი.', 'Today Santa may only answer in emoji.'), L('დღეს სანტა მაქსიმუმ სამი სიტყვით პასუხობს.', 'Today Santa answers in three words at most.'), L('დღეს სანტა შეცვლილი ხმით გიპასუხებს.', 'Today Santa answers in a disguised voice.')][day - 1];
    var s = '<div class="card"><label class="f">' + L('ჰკითხე სანტას ნებისმიერი რამ', 'Ask Santa anything') + '</label><p class="hint">' + L('დღეში ერთი კითხვა. ', 'One question a day. ') + rule + '</p>';
    if (q && q.q) {
      s += '<p>„' + esc(q.q) + '“</p>';
      if (!q.a) s += '<p class="hint">' + L('გაგზავნილია. სანტა ანონიმურად გიპასუხებს, მოგვიანებით შემოიხედე.', 'Sent. Santa will answer anonymously; check back later.') + '</p>';
      else if (day === 1) s += '<div style="font-size:46px;letter-spacing:6px;text-align:center">' + esc(q.a) + '</div>';
      else if (day === 2) s += '<p style="font:700 24px \'Special Elite\',serif;color:var(--gold);text-align:center">' + esc(q.a) + '</p>';
      else s += M.answer3 ? '<button class="btn wide" data-act="play3">▶ ' + L('სანტას პასუხის მოსმენა', "Hear Santa's answer") + '</button>' : '<p class="hint">' + L('პასუხი მოვიდა. გვერდი განაახლე.', 'The answer has arrived. Reload the page.') + '</p>';
    } else s += '<input class="t" id="qIn" maxlength="160" placeholder="' + L('მაგ. ერთ ოთახში ვმუშაობთ?', 'e.g. Do we work in the same room?') + '"><button class="btn wide" data-act="ask" data-d="' + day + '" style="margin-top:10px">' + L('გაგზავნა', 'Send') + '</button>';
    return s + '</div>';
  }

  // ---------- home ----------
  function home() {
    var s = '<div class="top"><div class="brand">Secret Santa<small>' + L('ჩრდილოეთის საიდუმლო ფოსტა', 'North Pole Secret Post') + '</small></div></div>';
    s += '<div class="scene" style="background-image:url(/santa/art/facade.webp),linear-gradient(180deg,#1d3557,#0c1726)"><div class="in" style="min-height:190px;display:flex;flex-direction:column;justify-content:flex-end;background:linear-gradient(180deg,transparent,rgba(12,23,38,.85))">' +
      '<span class="stamp" style="align-self:flex-start;background:var(--paper)">' + L('საიდუმლო საქმე', 'Confidential') + '</span><h1 style="margin-top:10px">' + L('ვინ არის ' + esc(O.guest) + '-ის სანტა?', 'Who is ' + esc(O.guest) + "'s Santa?") + '</h1>' +
      '<p class="lead" style="margin:0">' + L('სამი დღე. სამი მინიშნება. ერთი სეიფი.', 'Three days. Three clues. One safe.') + '</p></div></div>';
    [[1, L('ვინ არის შენი სანტა?', "Who's your Santa?")], [2, L('მტკიცებულებები', 'The evidence')], [3, L('საიდუმლოს გახსნა', 'The final reveal')]].forEach(function (d) {
      var lk = d[0] > open;
      s += '<button class="door' + (lk ? ' locked' : '') + '" data-go="d' + d[0] + '"><span class="n">' + d[0] + '</span><span><b>' + d[1] + '</b><span class="s">' + (lk ? '🔒 ' + (d[0] === open + 1 ? L('ხვალ გაიხსნება', 'Opens tomorrow') : L('ჯერ დაკეტილია', 'Still locked')) : S['done' + d[0]] ? L('გახსნილია ✓', 'Opened ✓') : L('გახსენი ✦', 'Open ✦')) + '</span></span></button>';
    });
    s += '<div class="card"><label class="f" style="text-align:center">' + L('სეიფის კოდი', 'Safe code') + '</label>' + codeBox() + '<p class="hint" style="text-align:center;margin:0">' + L('ყოველ დღე ერთი ციფრი გროვდება.', 'One digit is collected each day.') + '</p></div>';
    return s;
  }

  // ---------- day 1 ----------
  function callDone() { return '<div style="font-size:13px;color:#9fb0c4">' + L('ზარი დასრულდა', 'Call ended') + '</div><div style="font-size:38px">🎅</div>' + (mainVoice() ? '<button class="pill" data-act="replay">▶ ' + L('ხელახლა მოსმენა', 'Listen again') + '</button>' : ''); }
  function mainVoice() { return M['v_' + (O.voiceStyle || 'santa')] || null; }
  function day1() {
    var s = top(L('დღე 1', 'Day 1'));
    s += '<div class="scene" style="background-image:url(/santa/art/day1.webp),linear-gradient(180deg,#22344f,#0c1726)"><div class="in"><h2>' + L('მაგიდაზე ტელეფონი რეკავს…', 'The phone on the desk is ringing…') + '</h2>';
    s += '<div class="phone' + (S.call ? '' : ' ring') + '" id="phone"><div class="scr" id="scr">' + (S.call ? callDone() : '<div style="font-size:13px;color:#9fb0c4">' + L('შემომავალი ზარი', 'Incoming call') + '</div><b style="font-size:19px">' + L('უცნობი ნომერი', 'Unknown number') + '</b><div style="font-size:42px">🎅</div><div class="ans" style="display:grid;place-items:center">✆</div>') + '</div></div>' + (S.call ? '' : '<button class="btn wide" data-act="answer" style="background:#2fbf5b;color:#fff">✆ ' + L('უპასუხე', 'Answer') + '</button>') + '</div></div>';
    if (T(O.note1)) s += '<div class="card paper"><p class="hint" style="color:#7a6a55;margin:0 0 10px">' + L('კონვერტში ანონიმური წერილია:', 'Inside an envelope, an anonymous note:') + '</p>' + SS.ransom(O.note1, 22) + '</div>';
    // voice roulette
    var have = VOICES.filter(function (v) { return M['v_' + v[0]]; });
    if (have.length > 1) {
      s += '<div class="card" style="text-align:center"><label class="f">' + L('ხმების რულეტკა', 'Voice roulette') + '</label><p class="hint">' + L('დაატრიალე და სანტას შეტყობინება შემთხვევითი ხმით მოისმინე. ', "Spin and hear Santa's message in a random voice. ") + '<b>' + L('დარჩა: ', 'Spins left: ') + S.spins + '</b></p><div class="wheelwrap"><div class="wheel" id="wheel" style="transform:rotate(' + (S.rot || 0) + 'deg)"></div></div>' +
        (S.lastV ? '<p style="font-size:18px">' + S.lastV + '</p>' : '') + '<button class="btn wide" data-act="spin" ' + (S.spins > 0 ? '' : 'disabled') + '>' + (S.spins > 0 ? L('დატრიალება ✦', 'Spin ✦') : L('დატრიალებები ამოიწურა', 'No spins left')) + '</button></div>';
    }
    s += '<div class="card"><label class="f">' + L('გადასაფხეკი ბარათი', 'Scratch card') + '</label><p class="hint">' + L('თითით გადაფხეკე.', 'Scratch it with your finger.') + '</p><div class="scratch" id="scratch"><div class="txt">' + esc(O.clue1) + '<div style="font:600 13px \'Special Elite\',monospace;color:var(--red);margin-top:12px">' + L('კოდის 1-ლი ციფრი: ', 'Code digit 1: ') + O.code[0] + '</div></div>' + (S.d0 ? '' : '<canvas id="scr1"></canvas>') + '</div></div>';
    if (T(O.emoji)) s += '<div class="card" style="text-align:center"><label class="f">' + L('სანტა საკუთარ თავს ასე აღწერს:', 'Santa describes themselves like this:') + '</label><div style="font-size:44px;letter-spacing:6px">' + esc(O.emoji) + '</div></div>';
    s += faceBuilder();
    s += board(1) + ask(1);
    return s;
  }
  function faceBuilder() {
    var F = SantaFace, f = S.face || F.blank();
    var s = '<div class="card"><label class="f">' + L('Guess my face: ააწყვე შენი სანტა', 'Guess my face: build your Santa') + '</label><p class="hint">' + L('როგორ წარმოგიდგენია? ბოლო დღეს ნამდვილს გვერდით შეადარებ.', 'How do you picture them? On the last day you compare it with the real one.') + '</p><div class="facebox" id="faceView">' + F.svg(f, 190) + '</div>';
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
    s += '<div class="scene" style="background-image:url(/santa/art/day2.webp),linear-gradient(180deg,#2b2340,#0c1726)"><div class="in"><h2>' + L('კარის ქვეშ საიდუმლო პაკეტი შემოვიდა', 'A secret parcel slid under the door') + '</h2><p class="lead" style="margin:0">' + L('შიგნით მტკიცებულებებია. გამოიკვლიე ყველა.', 'There is evidence inside. Examine all of it.') + '</p></div></div>';
    s += '<div class="card"><label class="f">' + L('საიდუმლო მელანი', 'Secret ink') + '</label><p class="hint">' + L('ფურცელი ცარიელი ჩანს. UV ფანარი თითით გადაატარე.', 'The page looks blank. Move the UV torch over it with your finger.') + '</p><div class="uv" id="uv"><div class="glow"></div><div class="txt">' + esc(O.clue2) + '<div style="font-size:14px;margin-top:12px">' + L('კოდის მე-2 ციფრი: ', 'Code digit 2: ') + O.code[1] + '</div></div></div></div>';
    var P = povs();
    if (P.length) {
      s += '<div class="card"><label class="f">Santa\'s POV</label><p class="hint">' + L('ეს ფოტოები სანტას ყოველდღიურობიდანაა. ჯერ მხოლოდ პატარა ნაწილი ჩანს. ყოველი დაპატარავება 5 დეტექტივის ქულა ღირს.', "These photos are from Santa's day. You only see a tiny piece at first. Every zoom-out costs 5 detective points.") + ' <b>' + L('ქულა: ', 'Points: ') + povPoints() + '</b></p>';
      P.forEach(function (src, i) {
        var lv = S.pov[i] || 0, z = ZOOM[lv], fx = [30, 65, 45][i], fy = [40, 55, 35][i];
        s += '<div class="pov" style="margin-bottom:8px"><img src="' + src + '" alt="" style="transform-origin:' + fx + '% ' + fy + '%;transform:scale(' + z + ')"></div>' +
          (lv < ZOOM.length - 1 ? '<button class="btn ghost wide" data-act="zoom" data-i="' + i + '" style="margin-bottom:14px">－ ' + L('დაპატარავება (−5)', 'Zoom out (−5)') + '</button>' : '<p class="hint" style="text-align:center">' + L('მთლიანი ფოტო', 'The whole photo') + '</p>');
      });
      s += '</div>';
    }
    if (T(O.t1) && T(O.t2) && T(O.t3)) s += lieDetector();
    if (T(O.song)) s += '<div class="card"><label class="f">Guess my song</label><p class="hint">' + L('ეს სიმღერა სანტაზე მიანიშნებს.', 'This song hints at your Santa.') + '</p><a class="btn ghost wide" style="display:grid;place-items:center;text-decoration:none" href="' + esc(O.song) + '" target="_blank" rel="noopener">▶ ' + L('მოსმენა', 'Listen') + '</a></div>';
    s += board(2) + ask(2);
    return s;
  }
  function povPoints() { return Math.max(0, 100 - 5 * (S.pov || []).reduce(function (a, b) { return a + (b || 0); }, 0)); }
  function lieDetector() {
    var facts = [O.t1, O.t2, O.t3], s = '<div class="card" id="ld"><label class="f">' + L('სანტას სიცრუის დეტექტორი', "Santa's lie detector") + '</label>';
    if (S.lie == null) {
      s += '<p class="hint">' + L('ორი სიმართლეა, ერთი ტყუილი. აირჩიე ერთი, დაადე თითი სკანერს და დაელოდე. მხოლოდ ერთი შემოწმება გაქვს.', 'Two truths, one lie. Pick one, hold your finger on the scanner and wait. You get one test.') + '</p>';
      facts.forEach(function (t, i) { s += '<button class="truth' + (S.pick === i ? ' true' : '') + '" data-act="pick" data-i="' + i + '">' + esc(t) + '</button>'; });
      if (S.pick != null) s += '<div class="needle"><i id="ndl"></i></div><div class="scan" id="scan">🫆</div><p class="hint" style="text-align:center" id="scanHint">' + L('დაადე და გეჭიროს თითი…', 'Press and hold…') + '</p>';
    } else {
      var hit = S.lie === +O.lie;
      facts.forEach(function (t, i) { s += '<button class="truth' + (i === +O.lie ? ' lie' : ' true') + '">' + esc(t) + (i === +O.lie ? ' · <b>' + L('ტყუილი', 'the lie') + '</b>' : '') + '</button>'; });
      s += hit ? '<p style="font:700 22px \'Special Elite\',serif;color:#ff6b6b">LIE DETECTED! 🚨</p><p>' + L('შენი სანტა ძალიან ცუდი მატყუარაა. ბონუს მინიშნება: ', 'Your Santa is a terrible liar. Bonus clue: ') + '<b>' + esc(O.bonus || L('სანტა შთაბეჭდილებაშია.', 'Santa is impressed.')) + '</b></p>'
        : '<p style="font:700 22px \'Special Elite\',serif;color:#9be3b0">TRUTH ✓</p><p class="bad">' + L('ეს სიმართლე აღმოჩნდა. სანტამ მოგატყუა და ბონუს მინიშნება დაიკარგა.', 'That one was true. Santa fooled you and the bonus clue is lost.') + '</p>';
    }
    return s + '</div>';
  }

  // ---------- day 3 ----------
  function day3() {
    var s = top(L('დღე 3', 'Day 3'));
    if (S.final) return s + finale();
    if (O.puzzle) s += puzzle();
    s += '<div class="wanted"><h3>' + L('იძებნება', 'WANTED') + '</h3><div style="letter-spacing:.2em;font-size:12px">' + L('საიდუმლო სანტა', 'SECRET SANTA') + '</div><div class="sil">?</div><ul style="padding-left:18px">' +
      '<li>' + esc(O.clue1) + '</li><li>' + esc(O.clue2) + '</li>' + (S.lie === +O.lie && T(O.bonus) ? '<li>' + esc(O.bonus) + '</li>' : '') + (T(O.emoji) ? '<li>' + esc(O.emoji) + '</li>' : '') + '<li><b>' + esc(O.clue3) + '</b></li></ul>' +
      '<div style="margin-top:10px;font-size:13px">' + L('კოდის მე-3 ციფრი: ', 'Code digit 3: ') + '<b style="font-size:20px">' + O.code[2] + '</b></div></div>';
    s += '<div class="card" style="margin-top:14px"><label class="f" style="text-align:center">' + (S.safe ? L('სეიფი გაიღო', 'The safe is open') : L('სეიფი', 'The safe')) + '</label>';
    if (!S.safe) {
      s += '<div class="safe" id="safe"><div class="dial"></div></div><div class="code">' + [0, 1, 2].map(function (i) { return '<span>' + ((S.entry || '')[i] || '·') + '</span>'; }).join('') + '</div>' +
        '<div class="keys">' + '123456789'.split('').map(function (k) { return '<button data-act="key" data-k="' + k + '">' + k + '</button>'; }).join('') + '<button data-act="key" data-k="c">⌫</button><button data-act="key" data-k="0">0</button><button data-act="key" data-k="ok">✓</button></div>';
    } else {
      s += '<p style="text-align:center;font:700 20px \'Special Elite\',serif">' + L('ეს შენი ბოლო შანსია.<br>ვინ არის შენი სანტა?', 'This is your final chance.<br>Who is your Secret Santa?') + '</p><input class="t" id="finalIn" maxlength="60" placeholder="' + L('სახელი', 'A name') + '"><button class="btn red wide" data-act="final" style="margin-top:10px">' + L('საბოლოო ვარაუდი', 'Make My Final Guess') + '</button>';
    }
    s += '</div>' + board(3) + ask(3);
    return s;
  }
  function puzzle() {
    if (!S.pz) { var a = [0, 1, 2, 3, 4, 5, 6, 7, 8]; do { a.sort(function () { return Math.random() - 0.5; }); } while (a.every(function (v, i) { return v === i; })); S.pz = a; keep(); }
    var done = S.pz.every(function (v, i) { return v === i; });
    var s = '<div class="card"><label class="f">' + L('საიდუმლო ფაზლი', 'Secret puzzle') + '</label><p class="hint">' + (done ? L('აწყობილია ✓', 'Solved ✓') : L('შეეხე ორ ნაწილს, რომ ადგილები გაცვალონ.', 'Tap two pieces to swap them.')) + '</p><div class="puz">';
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
    s += '<div class="card" style="text-align:center"><label class="f">' + L('Story-ს ბარათები', 'Story cards') + '</label><div class="row" style="gap:8px"><img id="cardImg" style="width:48%;border-radius:10px" alt=""><img id="vsImg" style="width:48%;border-radius:10px" alt=""></div><div style="display:flex;flex-direction:column;gap:8px;margin-top:10px"><button class="btn" data-act="share" data-c="card">' + L('დეტექტივის შედეგის გაზიარება ✦', 'Share detective results ✦') + '</button><button class="btn ghost" data-act="share" data-c="vs">' + L('„რაც წარმოვიდგინე“ ბარათის გაზიარება', 'Share "What I imagined"') + '</button><button class="link" data-act="save">' + L('ორივე სურათის შენახვა', 'Save both pictures') + '</button></div></div>';
    s += sendBack();
    return s;
  }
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
    var clues = 3 + (S.lie === +O.lie && T(O.bonus) ? 1 : 0) + (T(O.emoji) ? 1 : 0) + povs().length + Object.keys(server.qs || {}).filter(function (d) { return server.qs[d].a; }).length + (T(O.note1) ? 1 : 0);
    var firstHit = S.sus.filter(function (x) { return same(x.n, O.from); }).map(function (x) { return x.d; })[0];
    var skill = win ? 100 - wrong * 7 - (firstHit ? (firstHit - 1) * 8 : 12) - (100 - povPoints()) / 4 + (S.lie === +O.lie ? 5 : -5) : 38 - wrong * 6 + (S.lie === +O.lie ? 5 : 0);
    skill = Math.max(3, Math.min(100, Math.round(skill)));
    var titles = win ? (skill >= 90 ? ['ოფისის შერლოკი', 'Sherlock of the Office'] : skill >= 70 ? ['სანტას ყველაზე დიდი კოშმარი', "Santa's Worst Nightmare"] : ['პროფესიონალი ზედმეტად მფიქრალი', 'Professional Overthinker'])
      : (wrong >= 3 ? ['ყველაზე შეცდა', 'Wrong About Everyone'] : ['ადვილად მოსატყუებელი', 'Easily Fooled']);
    return { wrong: wrong, clues: clues, skill: skill, title: L(titles[0], titles[1]), win: win };
  }
  function canvasBase() { var c = document.createElement('canvas'); c.width = 1080; c.height = 1920; var x = c.getContext('2d'); var g = x.createLinearGradient(0, 0, 0, 1920); g.addColorStop(0, '#1d3557'); g.addColorStop(1, '#0c1726'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920); x.fillStyle = 'rgba(255,255,255,.7)'; for (var i = 0; i < 140; i++) { x.beginPath(); x.arc((i * 397) % 1080, (i * 911) % 1920, (i % 4) + 1, 0, 7); x.fill(); } return [c, x]; }
  function font(x, w, s, fam) { x.font = w + ' ' + s + 'px ' + (fam || "'Special Elite','Noto Serif Georgian',serif"); }
  function footer(x) { x.textAlign = 'center'; x.fillStyle = '#e2c48a'; font(x, '600', 56, "'Playfair Display',serif"); x.fillText('Giftspell', 540, 1760); font(x, '400', 34, "'Noto Sans Georgian',sans-serif"); x.fillText('giftspell.shop/santa', 540, 1815); }
  function makeCard() {
    var st = stats(), cx = canvasBase(), c = cx[0], x = cx[1];
    x.fillStyle = '#e8d6ad'; x.fillRect(110, 280, 860, 1260); x.fillStyle = '#3a2614'; x.textAlign = 'center';
    font(x, '700', 46); x.fillText('SECRET SANTA INVESTIGATION', 540, 390);
    font(x, '600', 66, "'Noto Serif Georgian','Playfair Display',serif"); x.fillText(L('დეტექტივი ', 'Detective ') + T(O.guest), 540, 540);
    x.strokeStyle = '#3a2614'; x.lineWidth = 3; x.beginPath(); x.moveTo(220, 600); x.lineTo(860, 600); x.stroke();
    font(x, '400', 42, "'Noto Sans Georgian','Special Elite',sans-serif"); x.textAlign = 'left';
    [[L('გამოძიების დღეები', 'Days spent investigating'), '3'], [L('არასწორი ეჭვმიტანილები', 'Wrong suspects'), String(st.wrong)], [L('შეგროვებული მინიშნებები', 'Clues collected'), String(st.clues)], [L('ფოტო-ქულები', 'Photo points'), String(povPoints())]].forEach(function (r, i) { x.fillText(r[0], 190, 710 + i * 86); x.textAlign = 'right'; x.fillText(r[1], 890, 710 + i * 86); x.textAlign = 'left'; });
    x.textAlign = 'center'; font(x, '700', 54); x.fillText(L('დეტექტივის უნარი: ', 'Detective skills: ') + st.skill + '%', 540, 1110);
    x.save(); x.translate(540, 1270); x.rotate(-0.06); x.strokeStyle = '#b3262e'; x.fillStyle = '#b3262e'; x.lineWidth = 6; x.strokeRect(-390, -70, 780, 140); font(x, '700', 50, "'Noto Sans Georgian','Special Elite',sans-serif"); x.fillText(st.title, 0, 18); x.restore();
    x.fillStyle = '#3a2614'; font(x, '400', 40, "'Noto Sans Georgian',sans-serif"); x.fillText(st.win ? L('საქმე გახსნილია!', 'Case solved!') : L('მომავალ შობას გაგიმართლებს.', 'Better luck next Christmas.'), 540, 1450);
    footer(x); return Promise.resolve(c);
  }
  function makeVs() {
    var cx = canvasBase(), c = cx[0], x = cx[1];
    return SantaFace.image(S.face || SantaFace.blank()).then(function (face) {
      return new Promise(function (res) { if (!O.photo) return res(null); var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = O.photo; });
    }).then(function (photo) {
      x.textAlign = 'center'; x.fillStyle = '#e2c48a'; font(x, '700', 60); x.fillText('SECRET SANTA', 540, 230);
      var box = function (y, label) { x.fillStyle = '#f3e8d2'; x.fillRect(150, y, 780, 640); x.fillStyle = '#3a2614'; font(x, '700', 44, "'Noto Sans Georgian','Special Elite',sans-serif"); x.fillText(label, 540, y + 700); };
      box(290, L('რაც წარმოვიდგინე', 'What I imagined'));
      return SantaFace.image(S.face || SantaFace.blank()).then(function (face) {
        if (face) x.drawImage(face, 540 - 270, 305, 540, 594 * 1.0);
        box(1060, L('ჩემი ნამდვილი სანტა', 'My actual Santa'));
        if (photo) { var s = Math.max(760 / photo.width, 620 / photo.height), w = photo.width * s, h = photo.height * s; x.save(); x.beginPath(); x.rect(160, 1070, 760, 620); x.clip(); x.drawImage(photo, 540 - w / 2, 1380 - h / 2, w, h); x.restore(); }
        else { x.fillStyle = '#3a2614'; font(x, '600', 90, "'Noto Serif Georgian','Playfair Display',serif"); x.fillText(T(O.from), 540, 1400); }
        footer(x); return c;
      });
    });
  }
  function blobOf(p) { return p.then(function (c) { return new Promise(function (r) { c.toBlob(r, 'image/png'); }); }); }

  // ---------- drama ----------
  function drama(done) {
    var d = document.getElementById('drama'), t = document.getElementById('dtext'), dial = document.getElementById('ddial'); d.classList.add('on'); d.style.background = '#000';
    ac(); tick(6); t.textContent = '…';
    setTimeout(function () { heart(4); dial.style.transform = 'rotate(' + (720 + 140) + 'deg)'; t.textContent = L('სეიფის მექანიზმი ტრიალებს…', 'The safe mechanism turns…'); }, 2600);
    setTimeout(function () { tone(90, 0, 0.6, 0.4, 'sawtooth'); t.textContent = L('კარი იღება…', 'The door opens…'); d.style.background = '#fff8e6'; t.style.color = '#2b2018'; }, 5600);
    setTimeout(function () { d.classList.remove('on'); t.style.color = ''; chime(); confetti(); done(); }, 6600);
  }
  function confetti() {
    var c = document.getElementById('confetti'), x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, P = [], cols = ['#e2c48a', '#b3262e', '#fff', '#9be3b0', '#7fb3ff'];
    for (var i = 0; i < 160; i++) P.push({ x: W / 2, y: H / 3, vx: (Math.random() - .5) * 12, vy: Math.random() * -12 - 2, s: 4 + Math.random() * 6, c: cols[i % 5], r: Math.random() * 6 });
    var t0 = performance.now();
    (function loop(t) { x.clearRect(0, 0, W, H); P.forEach(function (p) { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += 0.1; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }); if (t - t0 < 4000) requestAnimationFrame(loop); else x.clearRect(0, 0, W, H); })(t0);
  }

  // ---------- interactive bits after each render ----------
  function wire() {
    var cv = document.getElementById('scr1');
    if (cv) {
      var box = cv.parentNode, r = box.getBoundingClientRect(), dpr = devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr; var x = cv.getContext('2d'); x.scale(dpr, dpr);
      var g = x.createLinearGradient(0, 0, r.width, r.height); g.addColorStop(0, '#b9c2cc'); g.addColorStop(.5, '#e5e9ee'); g.addColorStop(1, '#9aa4b0'); x.fillStyle = g; x.fillRect(0, 0, r.width, r.height);
      x.fillStyle = '#5b6472'; x.font = "600 16px 'Noto Sans Georgian',sans-serif"; x.textAlign = 'center'; x.fillText(L('გადაფხეკე აქ ✦', 'Scratch here ✦'), r.width / 2, r.height / 2 + 6);
      x.globalCompositeOperation = 'destination-out'; var down = false, n = 0;
      var at = function (e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
      var last = null, scr = function (e) { if (!down) return; var p = at(e); x.lineWidth = 44; x.lineCap = 'round'; x.beginPath(); x.moveTo((last || p)[0], (last || p)[1]); x.lineTo(p[0], p[1]); x.stroke(); last = p; if (++n % 8 === 0) check(); };
      var check = function () { var d = x.getImageData(0, 0, cv.width, cv.height).data, c = 0; for (var i = 3; i < d.length; i += 64) if (d[i] === 0) c++; if (c / (d.length / 64) > 0.5) { cv.remove(); S.d0 = 1; keep(); chime(); } };
      cv.onpointerdown = function (e) { down = true; last = null; cv.setPointerCapture(e.pointerId); scr(e); }; cv.onpointermove = scr; cv.onpointerup = function () { down = false; last = null; check(); };
    }
    var uv = document.getElementById('uv');
    if (uv) { var mv = function (e) { var b = uv.getBoundingClientRect(); uv.style.setProperty('--x', (e.clientX - b.left) + 'px'); uv.style.setProperty('--y', (e.clientY - b.top) + 'px'); if (!S.d1) { S.d1 = 1; keep(); } }; uv.onpointerdown = function (e) { uv.setPointerCapture(e.pointerId); mv(e); }; uv.onpointermove = mv; }
    var sc = document.getElementById('scan');
    if (sc) {
      var tm = null, iv = null, ndl = document.getElementById('ndl');
      var stop = function () { sc.classList.remove('on'); clearTimeout(tm); clearInterval(iv); if (ndl) ndl.style.transform = 'rotate(0)'; };
      sc.onpointerdown = function (e) {
        e.preventDefault(); ac(); sc.classList.add('on'); document.getElementById('scanHint').textContent = L('სკანირება…', 'Scanning…');
        iv = setInterval(function () { if (ndl) ndl.style.transform = 'rotate(' + (Math.random() * 120 - 60) + 'deg)'; tone(600 + Math.random() * 900, 0, 0.06, 0.08, 'square'); }, 140);
        tm = setTimeout(function () { stop(); S.lie = S.pick; keep(); var hit = S.lie === +O.lie; var card = document.getElementById('ld'); if (hit) { buzz(); } else { tone(880, 0, 0.3, 0.2, 'triangle'); } render(); var c2 = document.getElementById('ld'); if (c2) c2.classList.add(hit ? 'flash-red' : 'flash-green'); }, 2200);
      };
      sc.onpointerup = sc.onpointerleave = sc.onpointercancel = function () { if (S.lie == null) { stop(); var h = document.getElementById('scanHint'); if (h) h.textContent = L('თითი ბოლომდე უნდა გეჭიროს.', 'Keep your finger on it until the end.'); } };
    }
    var im = document.getElementById('cardImg'); if (im) blobOf(makeCard()).then(function (b) { im.src = URL.createObjectURL(b); });
    var vi = document.getElementById('vsImg'); if (vi) blobOf(makeVs()).then(function (b) { vi.src = URL.createObjectURL(b); });
  }
  var audio = null;
  function playUrl(u, end) { if (audio) audio.pause(); audio = new Audio(u); audio.onended = end || null; audio.play().catch(function () {}); }

  function render() {
    var y = scrollY, s = view === 'd1' ? day1() : view === 'd2' ? day2() : view === 'd3' ? day3() : home();
    if (preview) s = '<div style="margin:0 0 12px"><a class="pill" href="/santa/create#review" style="text-decoration:none;display:inline-grid;place-items:center;background:var(--gold);color:#2a1018;border:0">‹ ' + L('შეკვეთაზე დაბრუნება', 'Back to my order') + '</a> <span class="hint">' + L('ასე დაინახავს ადრესატი', 'This is what your recipient sees') + '</span></div>' + s;
    document.getElementById('app').innerHTML = s; wire(); scrollTo(0, y);
  }
  function go(v) { var n = +v.slice(1); if (v !== 'home' && n > open) { SS.toast(L('ეს დღე ჯერ დაკეტილია.', 'This day is still locked.')); return; } view = v; if (n) { S['done' + n] = 1; if (n === 3) S.d2 = 1; keep(); } if (v === 'd1' && !S.call) ringStart(); else ringStop(); render(); scrollTo(0, 0); }

  // ---------- recording the voice message for Santa ----------
  var backRec = null, backBlob = null;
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
    if (e.target.id === 'backText') { S.backText = e.target.value; keep(); return; }
    var i = e.target.getAttribute && e.target.getAttribute('data-sus'); if (i == null) return;
    S.sus[+i].p = +e.target.value; keep(); var lab = e.target.parentNode.querySelector('span'); if (lab) lab.textContent = e.target.value + '%';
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
    if (a === 'answer') {
      ringStop(); ac(); document.getElementById('phone').classList.remove('ring'); b.remove();
      var scr = document.getElementById('scr'), fin = function () { S.call = 1; keep(); render(); };
      scr.innerHTML = '<div style="font-size:13px;color:#9fb0c4">' + L('საუბარი…', 'On the call…') + '</div><div style="font-size:42px">🎅</div><button class="ans end" data-act="hang">✆</button>';
      if (mainVoice()) playUrl(mainVoice(), fin);
      else if (T(O.note1) && lang === 'en' && 'speechSynthesis' in window) { var u = new SpeechSynthesisUtterance(O.note1); u.pitch = 0.2; u.rate = 0.85; u.onend = fin; speechSynthesis.speak(u); }
      else { scr.innerHTML = '<div style="font-size:15px;line-height:1.4">' + esc(O.note1) + '</div>'; setTimeout(fin, 6000); }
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
    if (a === 'key') {
      var k2 = b.getAttribute('data-k'); S.entry = S.entry || '';
      if (k2 === 'c') S.entry = S.entry.slice(0, -1); else if (k2 === 'ok') {
        if (S.entry === O.code) { S.safe = 1; S.d2 = 1; chime(); } else { buzz(); var sf = document.getElementById('safe'); if (sf) { sf.classList.remove('shake'); void sf.offsetWidth; sf.classList.add('shake'); } SS.toast(L('არასწორი კოდი. ციფრები სამივე დღეშია დამალული.', 'Wrong code. The digits are hidden across the three days.')); S.entry = ''; }
      } else if (S.entry.length < 3) { S.entry += k2; tone(900, 0, 0.05, 0.1, 'square'); }
      keep(); render();
    }
    if (a === 'final') { var fg = T(document.getElementById('finalIn').value); if (!fg) return; S.final = fg; keep(); if (!preview && token) api('santa/guess', { t: token, name: fg, day: 3, final: true }); drama(function () { render(); scrollTo(0, 0); }); }
    if (a === 'real' && M.voiceReal) playUrl(M.voiceReal);
    if (a === 'save') [['card', makeCard], ['vs', makeVs]].forEach(function (c) { blobOf(c[1]()).then(function (bl) { var l = document.createElement('a'); l.href = URL.createObjectURL(bl); l.download = 'secret-santa-' + c[0] + '.png'; document.body.appendChild(l); l.click(); l.remove(); }); });
    if (a === 'share') { var which = b.getAttribute('data-c'); blobOf(which === 'vs' ? makeVs() : makeCard()).then(function (bl) { var file = new File([bl], 'secret-santa-' + which + '.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).catch(function () {}); else SS.toast(L('შეინახე სურათი და Story-ში ატვირთე.', 'Save the picture and add it to your Story.')); }); }
    if (a === 'selfie') document.getElementById('selfieIn').click();
    if (a === 'backrec') backToggle();
    if (a === 'sendback') sendBackNow();
  });

  // ---------- start ----------
  function dayIndex(iso) { var a = new Date(iso), n = new Date(); var d0 = new Date(a.getFullYear(), a.getMonth(), a.getDate()), d1 = new Date(n.getFullYear(), n.getMonth(), n.getDate()); return Math.round((d1 - d0) / 864e5) + 1; }
  function begin() { load(); lang = O.lang === 'ka' ? 'ka' : 'en'; document.documentElement.lang = lang; open = preview ? 3 : Math.max(1, Math.min(3, dayIndex(opened))); if (!/^\d{3}$/.test(O.code || '')) O.code = '123'; SS.snow(); var h = (location.hash || '').slice(1); view = /^d[123]$/.test(h) ? h : 'home'; if (view !== 'home' && +view[1] > open) view = 'home'; render(); if (view === 'd1' && !S.call) ringStart(); }
  var VK = VOICES.map(function (v) { return 'v_' + v[0]; });
  if (preview) {
    SS.get('form').then(function (f) {
      if (!f) { document.getElementById('app').innerHTML = '<p style="margin-top:30vh;text-align:center">' + SS.L('ჯერ შეავსე შეკვეთა.', 'Fill in the order first.') + ' <a href="/santa/create">→</a></p>'; return; }
      O = f; opened = new Date().toISOString();
      return Promise.all(VK.concat(['voiceReal', 'video']).map(function (k) { return f[k] ? SS.get(k).then(function (b) { if (b) M[k] = URL.createObjectURL(b); }) : null; })).then(begin);
    });
  } else if (token) {
    fetch('/api/guest?t=' + token + '&tz=' + encodeURIComponent((Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || '')).then(function (r) { return r.json(); }).then(function (g) {
      if (!g || !g.order) throw new Error('nf');
      opened = g.openedAt; server = g.santa || server; M = g.media || {};
      return fetch(g.order).then(function (r) { return r.json(); }).then(function (o) { O = o; begin(); });
    }).catch(function () { document.getElementById('app').innerHTML = '<p style="margin-top:30vh;text-align:center">' + SS.L('ეს ბმული ვერ მოიძებნა. შეამოწმე, მთლიანად დააკოპირე თუ არა.', "This link wasn't found. Check that it was copied in full.") + '</p>'; });
  } else location.replace('/santa/');
})();
