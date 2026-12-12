/* The December Hotel · "add to home screen" card for the guest, on the hotel facade.
   Android/desktop Chrome: a real install button. iPhone/iPad: two short steps (Share → Add to Home Screen). */
(function () {
  'use strict';
  var KEY = 'tdh_inst_hide';
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var o = null; try { o = JSON.parse(localStorage.getItem('tdh_order') || 'null'); } catch (e) {}
  var lang = 'en'; try { lang = localStorage.getItem('tdh_ed') || (o && o.lang) || 'en'; } catch (e) {}
  var reg = null;
  if ('serviceWorker' in navigator) {
    var sw = '/sw.js' + (o && o.token ? '?g=' + encodeURIComponent(o.token) + '&o=' + encodeURIComponent(o.openedAt || '') + '&l=' + lang : '');
    navigator.serviceWorker.register(sw).then(function (r) { reg = r; if (o && o.token) setTimeout(remindCard, standalone ? 1500 : 4000); }).catch(function () {});
  }
  if (!o || !o.token) return;                                  // only for the guest
  // filming mode: open any hotel page once with ?film=1 and the extra buttons stay hidden for this browser tab (?film=0 brings them back)
  try { var fm = /[?&]film=([01])/.exec(location.search); if (fm) sessionStorage.setItem('tdh_film', fm[1]); if (sessionStorage.getItem('tdh_film') === '1') return; } catch (e) {}
  if (standalone) return;
  var hidden = false; try { hidden = localStorage.getItem(KEY) === new Date().toDateString(); } catch (e) {}

  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var inApp = /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|MicroMessenger|Snapchat|TikTok|Pinterest|LinkedInApp|GSA\//.test(ua);
  var iosSafari = ios && !inApp && !/CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser/.test(ua);
  var iosVer = +((ua.match(/Version\/(\d+)/) || [])[1] || 0);  // Safari 26+ keeps Share behind the ••• button
  var deferred = null, shown = false;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; pill(); if (!shown && !hidden) setTimeout(show, 1200); });
  if (ios) { setTimeout(pill, 1200); if (!hidden) setTimeout(show, 2600); }
  // a small button that stays on the facade, so the guest never has to look for it
  function pill() {
    if (document.getElementById('tdh-pill') || (!ios && !deferred)) return;
    var b = document.createElement('button'); b.id = 'tdh-pill'; b.type = 'button';
    b.style.cssText = 'position:fixed;right:12px;top:calc(env(safe-area-inset-top,0px) + 58px);z-index:2147483500;display:flex;align-items:center;gap:6px;padding:7px 12px 7px 8px;border-radius:999px;border:1px solid rgba(226,196,138,.75);background:rgba(28,8,16,.88);color:#f3d79a;font:600 12px "Noto Sans Georgian",system-ui,sans-serif;box-shadow:0 6px 16px rgba(0,0,0,.45);cursor:pointer';
    b.innerHTML = '<img src="/icons/icon-192.png" alt="" width="22" height="22" style="border-radius:6px">' + T('Add to home screen', 'ეკრანზე დამატება');
    b.onclick = function () { if (deferred) { install(); return; } shown = false; var c = document.querySelector('[data-tdh-card]'); if (c) c.remove(); show(); };
    document.body.appendChild(b);
    window.addEventListener('tdh-lang', function () { var x = document.getElementById('tdh-pill'); if (x) { x.remove(); pill(); } });
  }
  function install() { if (!deferred) return; deferred.prompt(); deferred.userChoice.finally(function () { deferred = null; var c = document.querySelector('[data-tdh-card]'); if (c) c.remove(); var x = document.getElementById('tdh-pill'); if (x) x.remove(); }); }

  function ka() { try { return (localStorage.getItem('tdh_ed') || 'en') === 'ka'; } catch (e) { return false; } }
  function T(en, k) { return ka() ? k : en; }
  function show() {
    if (shown || (!ios && !deferred)) return; shown = true;
    if (document.querySelector('[data-tdh-card]')) return;
    var box = document.createElement('div'); box.setAttribute('data-tdh-card', '1');
    box.setAttribute('role', 'dialog');
    box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483600;padding:18px 16px 14px;border-radius:18px;background:linear-gradient(180deg,rgba(44,12,22,.97),rgba(20,6,12,.98));border:1px solid rgba(226,196,138,.7);box-shadow:0 18px 40px rgba(0,0,0,.6);color:#f6efe2;font:400 14px/1.5 "Noto Sans Georgian",system-ui,sans-serif;text-align:center';
    var arrow = '<div style="position:fixed;left:0;right:0;bottom:6px;display:flex;justify-content:' + (iosVer >= 26 ? 'flex-end;padding-right:26px' : 'center') + ';pointer-events:none;z-index:2147483601"><div style="font-size:30px;color:#f3d79a;animation:tdhb 1s ease-in-out infinite">⬇</div></div><style>@keyframes tdhb{0%,100%{transform:translateY(0)}50%{transform:translateY(8px)}}</style>';
    var ico = function (svg) { return ' <span style="display:inline-flex;vertical-align:-4px">' + svg + '</span> '; };
    var shareI = ico('<svg width="16" height="18" viewBox="0 0 16 18"><path d="M8 1v11M4 5l4-4 4 4M2 9v8h12V9" fill="none" stroke="#f3d79a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    var plusI = ico('<span style="display:inline-block;width:18px;height:18px;border:1.5px solid #f3d79a;border-radius:4px;text-align:center;line-height:15px;color:#f3d79a;font-weight:700">+</span>');
    var row = function (n, h) { return '<div><b style="color:#f3d79a">' + n + '.</b> ' + h + '</div>'; };
    var list = [];
    if (ios && !iosSafari) {
      list.push(row(1, inApp ? T('Tap <b>•••</b> (top or bottom corner) and choose <b>Open in Safari</b>', 'დააჭირე <b>•••</b>-ს (ზედა ან ქვედა კუთხეში) და აირჩიე <b>Open in Safari</b>') : T('Copy this page\'s address and open it in <b>Safari</b>', 'დააკოპირე ამ გვერდის მისამართი და გახსენი <b>Safari</b>-ში')));
      list.push(row(2, T('There, this card will show you the rest ✦', 'იქ ეს ბარათი დანარჩენს გაჩვენებს ✦')));
    } else if (ios && iosVer >= 26) {
      list.push(row(1, T('Tap <b>•••</b> at the bottom right', 'დააჭირე <b>•••</b>-ს ქვემოთ მარჯვნივ')));
      list.push(row(2, T('Tap <b>Share</b>', 'დააჭირე <b>Share</b>-ს') + shareI));
      list.push(row(3, T('Choose <b>Add to Home Screen</b>', 'აირჩიე <b>Add to Home Screen</b>') + plusI + T('(scroll down if you don\'t see it)', '(თუ არ ჩანს, ჩამოსქროლე)')));
    } else if (ios) {
      list.push(row(1, T('Tap <b>Share</b> at the bottom of Safari', 'დააჭირე <b>Share</b>-ს Safari-ს ქვედა ზოლში') + shareI));
      list.push(row(2, T('Choose <b>Add to Home Screen</b>', 'აირჩიე <b>Add to Home Screen</b>') + plusI + T('(scroll down if you don\'t see it)', '(თუ არ ჩანს, ჩამოსქროლე)')));
    }
    var steps = ios
      ? '<div style="display:flex;flex-direction:column;gap:8px;margin:12px 0 4px;text-align:left">' + list.join('') + '</div>' + (iosSafari ? arrow : '')
      : '<button id="tdh-inst-go" style="width:100%;min-height:48px;margin-top:12px;border:0;border-radius:12px;background:#e2c48a;color:#2a1018;font:600 15px \'Noto Sans Georgian\',system-ui,sans-serif;cursor:pointer">' + T('Add to home screen ✦', 'მთავარ ეკრანზე დამატება ✦') + '</button>';
    box.innerHTML = '<div style="display:flex;align-items:center;gap:12px;text-align:left"><img src="/icons/icon-192.png" alt="" width="52" height="52" style="flex:none;border-radius:12px;border:1px solid rgba(226,196,138,.5)">'
      + '<div><div style="font:600 15px \'Noto Serif Georgian\',Georgia,serif;color:#f3d79a">' + T('Keep the hotel on your phone', 'სასტუმრო ტელეფონზე დაიტოვე') + '</div>'
      + '<div style="font-size:13px;color:#e6d6cc">' + T('One tap on the icon each evening, like an app.', 'ყოველ საღამოს ერთი დაჭერა ხატულაზე, აპლიკაციასავით.') + '</div></div></div>'
      + steps
      + '<button id="tdh-inst-no" style="margin-top:8px;min-height:36px;border:0;background:transparent;color:#c9a462;font:600 13px system-ui,sans-serif;text-decoration:underline;cursor:pointer">' + T('Not now', 'ახლა არა') + '</button>';
    if (ios && iosSafari) box.style.bottom = '58px';
    document.body.appendChild(box);
    var go = document.getElementById('tdh-inst-go');
    if (go) go.onclick = install;
    document.getElementById('tdh-inst-no').onclick = function () { try { localStorage.setItem(KEY, new Date().toDateString()); } catch (e) {} box.remove(); };
  }

  /* ---- evening reminders: offered where the phone allows them (iPhone: only from the home-screen icon) ---- */
  function remindCard() {
    if (!reg || !reg.pushManager || !('Notification' in window)) return;
    if (Notification.permission === 'denied') return;
    try { if (localStorage.getItem('tdh_push') === o.token || localStorage.getItem('tdh_push_hide') === new Date().toDateString()) return; } catch (e) {}
    if (document.querySelector('[data-tdh-card]')) return;
    var box = document.createElement('div'); box.setAttribute('data-tdh-card', '1'); box.setAttribute('role', 'dialog');
    box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483600;padding:16px;border-radius:18px;background:linear-gradient(180deg,rgba(44,12,22,.97),rgba(20,6,12,.98));border:1px solid rgba(226,196,138,.7);box-shadow:0 18px 40px rgba(0,0,0,.6);color:#f6efe2;font:400 14px/1.5 "Noto Sans Georgian",system-ui,sans-serif;text-align:center';
    box.innerHTML = '<div style="font:600 15px \'Noto Serif Georgian\',Georgia,serif;color:#f3d79a">' + T('Remind me each evening 🔔', 'ყოველ საღამოს შემახსენე 🔔') + '</div>'
      + '<div style="margin-top:4px;font-size:13px;color:#e6d6cc">' + T('A short note when the next room opens. Nothing else.', 'მოკლე შეტყობინება, როცა შემდეგი ოთახი გაიხსნება. სხვა არაფერი.') + '</div>'
      + '<button id="tdh-push-go" style="width:100%;min-height:46px;margin-top:12px;border:0;border-radius:12px;background:#e2c48a;color:#2a1018;font:600 15px \'Noto Sans Georgian\',system-ui,sans-serif;cursor:pointer">' + T('Yes, remind me ✦', 'კი, შემახსენე ✦') + '</button>'
      + '<button id="tdh-push-no" style="margin-top:6px;min-height:34px;border:0;background:transparent;color:#c9a462;font:600 13px system-ui,sans-serif;text-decoration:underline;cursor:pointer">' + T('Not now', 'ახლა არა') + '</button>';
    document.body.appendChild(box);
    document.getElementById('tdh-push-no').onclick = function () { try { localStorage.setItem('tdh_push_hide', new Date().toDateString()); } catch (e) {} box.remove(); };
    document.getElementById('tdh-push-go').onclick = function () {
      Notification.requestPermission().then(function (p) {
        if (p !== 'granted') { box.remove(); return; }
        return fetch('/api/vapid').then(function (r) { return r.json(); }).then(function (v) {
          var raw = atob(v.key.replace(/-/g, '+').replace(/_/g, '/')), key = new Uint8Array(raw.length);
          for (var i = 0; i < raw.length; i++) key[i] = raw.charCodeAt(i);
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        }).then(function (sub) {
          return fetch('/api/push-sub', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: o.token, sub: sub.toJSON(), lang: lang }) });
        }).then(function (r) {
          if (r && r.ok) { try { localStorage.setItem('tdh_push', o.token); } catch (e) {} box.innerHTML = '<div style="color:#9fd39a;font-weight:600">' + T('Done ✓ See you tomorrow evening', 'მზადაა ✓ ხვალ საღამოს შეგახსენებ') + '</div>'; setTimeout(function () { box.remove(); }, 2200); }
          else box.remove();
        });
      }).catch(function () { box.remove(); });
    };
  }
})();
