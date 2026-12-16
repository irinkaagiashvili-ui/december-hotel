/* Secret Santa · "Guess my face": a tiny face builder drawn in SVG */
(function (W) {
  var F = W.SantaFace = {};
  F.PARTS = {
    shape: [['round', 'მრგვალი', 'Round'], ['oval', 'ოვალური', 'Oval'], ['square', 'კვადრატული', 'Square']],
    skin: [['#f6d7c3'], ['#eac09a'], ['#d29d72'], ['#a8714a'], ['#6e4630']],
    hair: [['none', 'მელოტი', 'Bald'], ['short', 'მოკლე', 'Short'], ['long', 'გრძელი', 'Long'], ['curly', 'ხუჭუჭა', 'Curly'], ['bun', 'კოკა', 'Bun'], ['mohawk', 'ირიკეზი', 'Mohawk']],
    hairColor: [['#1f1a17'], ['#6b3e1f'], ['#e5c06a'], ['#b5472a'], ['#b9b9b9'], ['#4a7bd6']],
    eyes: [['dots', 'წერტილები', 'Dots'], ['round', 'მრგვალი', 'Round'], ['sleepy', 'მძინარე', 'Sleepy'], ['happy', 'მხიარული', 'Happy'], ['wink', 'თვალის ჩაკვრა', 'Wink']],
    glasses: [['none', 'არა', 'None'], ['round', 'მრგვალი', 'Round'], ['square', 'კვადრატული', 'Square'], ['sun', 'მზის', 'Sunglasses']],
    beard: [['none', 'არა', 'None'], ['stubble', 'ღერი', 'Stubble'], ['full', 'წვერი', 'Full beard'], ['mustache', 'ულვაში', 'Mustache']],
    acc: [['none', 'არა', 'None'], ['santa', 'სანტას ქუდი', 'Santa hat'], ['beanie', 'ქუდი', 'Beanie'], ['earrings', 'საყურეები', 'Earrings'], ['bow', 'ბაფთა', 'Bow']],
    mouth: [['smile', 'ღიმილი', 'Smile'], ['grin', 'ფართო ღიმილი', 'Grin'], ['wow', 'გაკვირვება', 'Surprised'], ['smirk', 'ეშმაკური', 'Smirk'], ['tongue', 'ენა', 'Tongue out']]
  };
  F.LABELS = { shape: ['სახე', 'Face'], skin: ['კანი', 'Skin'], hair: ['ვარცხნილობა', 'Hair'], hairColor: ['თმის ფერი', 'Hair colour'], eyes: ['თვალები', 'Eyes'], glasses: ['სათვალე', 'Glasses'], beard: ['წვერი', 'Beard'], acc: ['აქსესუარი', 'Accessory'], mouth: ['გამომეტყველება', 'Expression'] };
  F.blank = function () { return { shape: 0, skin: 1, hair: 1, hairColor: 1, eyes: 0, glasses: 0, beard: 0, acc: 1, mouth: 0 }; };
  F.svg = function (f, size) {
    f = f || F.blank(); var P = F.PARTS, g = function (k) { return P[k][f[k] || 0][0]; };
    var skin = g('skin'), hc = g('hairColor'), sh = g('shape'), s = '';
    var face = sh === 'square' ? '<rect x="45" y="55" width="110" height="125" rx="26" fill="' + skin + '"/>' : sh === 'oval' ? '<ellipse cx="100" cy="118" rx="52" ry="66" fill="' + skin + '"/>' : '<circle cx="100" cy="118" r="60" fill="' + skin + '"/>';
    var hair = g('hair'), back = '', front = '';
    if (hair === 'long') back = '<path d="M38 110 Q38 40 100 40 Q162 40 162 110 L170 200 L30 200 Z" fill="' + hc + '"/>';
    if (hair === 'bun') back = '<circle cx="100" cy="38" r="22" fill="' + hc + '"/>';
    if (hair === 'short' || hair === 'long' || hair === 'bun') front = '<path d="M42 105 Q45 50 100 48 Q155 50 158 105 Q140 72 100 74 Q60 72 42 105 Z" fill="' + hc + '"/>';
    if (hair === 'curly') front = [50, 70, 90, 110, 130, 150].map(function (x, i) { return '<circle cx="' + x + '" cy="' + (66 - (i % 2) * 8) + '" r="17" fill="' + hc + '"/>'; }).join('') + '<circle cx="44" cy="92" r="14" fill="' + hc + '"/><circle cx="156" cy="92" r="14" fill="' + hc + '"/>';
    if (hair === 'mohawk') front = '<path d="M88 70 L100 22 L112 70 Z" fill="' + hc + '"/><rect x="90" y="40" width="20" height="34" fill="' + hc + '"/>';
    var ey = g('eyes'), e = '';
    if (ey === 'dots') e = '<circle cx="80" cy="115" r="5" fill="#222"/><circle cx="120" cy="115" r="5" fill="#222"/>';
    if (ey === 'round') e = '<circle cx="80" cy="115" r="10" fill="#fff"/><circle cx="120" cy="115" r="10" fill="#fff"/><circle cx="82" cy="116" r="5" fill="#222"/><circle cx="122" cy="116" r="5" fill="#222"/>';
    if (ey === 'sleepy') e = '<path d="M70 116 Q80 110 90 116" stroke="#222" stroke-width="4" fill="none"/><path d="M110 116 Q120 110 130 116" stroke="#222" stroke-width="4" fill="none"/><path d="M70 117 L90 117 M110 117 L130 117" stroke="#222" stroke-width="3"/>';
    if (ey === 'happy') e = '<path d="M70 118 Q80 106 90 118" stroke="#222" stroke-width="4" fill="none"/><path d="M110 118 Q120 106 130 118" stroke="#222" stroke-width="4" fill="none"/>';
    if (ey === 'wink') e = '<circle cx="80" cy="115" r="6" fill="#222"/><path d="M110 116 Q120 108 130 116" stroke="#222" stroke-width="4" fill="none"/>';
    var gl = g('glasses'), gls = '';
    if (gl === 'round') gls = '<circle cx="80" cy="115" r="16" stroke="#222" stroke-width="4" fill="none"/><circle cx="120" cy="115" r="16" stroke="#222" stroke-width="4" fill="none"/><path d="M96 115 L104 115" stroke="#222" stroke-width="4"/>';
    if (gl === 'square') gls = '<rect x="62" y="102" width="34" height="26" rx="4" stroke="#222" stroke-width="4" fill="none"/><rect x="104" y="102" width="34" height="26" rx="4" stroke="#222" stroke-width="4" fill="none"/><path d="M96 113 L104 113" stroke="#222" stroke-width="4"/>';
    if (gl === 'sun') gls = '<rect x="60" y="104" width="36" height="22" rx="8" fill="#111"/><rect x="104" y="104" width="36" height="22" rx="8" fill="#111"/><path d="M96 112 L104 112" stroke="#111" stroke-width="4"/>';
    var bd = g('beard'), b = '';
    if (bd === 'stubble') b = '<path d="M58 140 Q100 200 142 140 Q130 175 100 178 Q70 175 58 140 Z" fill="' + hc + '" opacity=".35"/>';
    if (bd === 'full') b = '<path d="M50 125 Q52 200 100 200 Q148 200 150 125 Q140 165 100 168 Q60 165 50 125 Z" fill="' + hc + '"/>';
    if (bd === 'mustache') b = '<path d="M80 147 Q90 138 100 146 Q110 138 120 147 Q110 152 100 148 Q90 152 80 147 Z" fill="' + hc + '"/>';
    var mo = g('mouth'), m = '';
    if (mo === 'smile') m = '<path d="M84 152 Q100 166 116 152" stroke="#7a2b2b" stroke-width="4" fill="none" stroke-linecap="round"/>';
    if (mo === 'grin') m = '<path d="M80 148 Q100 176 120 148 Z" fill="#7a2b2b"/><path d="M84 150 L116 150" stroke="#fff" stroke-width="4"/>';
    if (mo === 'wow') m = '<ellipse cx="100" cy="158" rx="9" ry="12" fill="#7a2b2b"/>';
    if (mo === 'smirk') m = '<path d="M86 156 Q104 160 118 148" stroke="#7a2b2b" stroke-width="4" fill="none" stroke-linecap="round"/>';
    if (mo === 'tongue') m = '<path d="M84 152 Q100 166 116 152" stroke="#7a2b2b" stroke-width="4" fill="none"/><path d="M94 158 Q100 174 106 158 Z" fill="#e0607a"/>';
    var ac = g('acc'), a = '', a2 = '';
    if (ac === 'santa') a = '<path d="M40 80 Q100 10 160 80 Z" fill="#c8262f"/><path d="M150 70 Q175 60 182 92" stroke="#c8262f" stroke-width="14" fill="none" stroke-linecap="round"/><circle cx="182" cy="96" r="11" fill="#fff"/><rect x="36" y="74" width="128" height="16" rx="8" fill="#fff"/>';
    if (ac === 'beanie') a = '<path d="M44 86 Q48 30 100 30 Q152 30 156 86 Z" fill="#2c6e5e"/><rect x="40" y="78" width="120" height="16" rx="7" fill="#24584b"/><circle cx="100" cy="28" r="10" fill="#e9d9a8"/>';
    if (ac === 'bow') a = '<path d="M120 62 L142 50 L142 76 Z M120 62 L100 50 L100 76 Z" fill="#e0607a"/><circle cx="120" cy="63" r="6" fill="#c2405a"/>';
    if (ac === 'earrings') a2 = '<circle cx="42" cy="140" r="6" fill="#e2c48a"/><circle cx="158" cy="140" r="6" fill="#e2c48a"/>';
    var ears = '<circle cx="42" cy="122" r="12" fill="' + skin + '"/><circle cx="158" cy="122" r="12" fill="' + skin + '"/>';
    s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" width="' + (size || 200) + '" height="' + Math.round((size || 200) * 1.1) + '">' + back + ears + face + a2 + b + e + gls + m + front + a + '</svg>';
    return s;
  };
  // the face as an image, for the Story card
  F.image = function (f) { return new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(F.svg(f, 600)); }); };
})(window);
