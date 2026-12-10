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
  if (standalone) return;
  try { if (localStorage.getItem(KEY) === new Date().toDateString()) return; } catch (e) {}

  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var deferred = null, shown = false;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; if (!shown) setTimeout(show, 1200); });
  if (ios) setTimeout(show, 2600);

  function ka() { try { return (localStorage.getItem('tdh_ed') || 'en') === 'ka'; } catch (e) { return false; } }
  function T(en, k) { return ka() ? k : en; }
  function show() {
    if (shown || (!ios && !deferred)) return; shown = true;
    if (document.querySelector('[data-tdh-card]')) return;
    var box = document.createElement('div'); box.setAttribute('data-tdh-card', '1');
    box.setAttribute('role', 'dialog');
    box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483600;padding:18px 16px 14px;border-radius:18px;background:linear-gradient(180deg,rgba(44,12,22,.97),rgba(20,6,12,.98));border:1px solid rgba(226,196,138,.7);box-shadow:0 18px 40px rgba(0,0,0,.6);color:#f6efe2;font:400 14px/1.5 "Noto Sans Georgian",system-ui,sans-serif;text-align:center';
    var steps = ios
      ? '<div style="display:flex;flex-direction:column;gap:8px;margin:12px 0 4px;text-align:left">'
        + '<div><b style="color:#f3d79a">1.</b> ' + T('Tap <b>Share</b>', 'დააჭირე <b>Share</b>-ს') + ' <svg width="16" height="18" viewBox="0 0 16 18" style="vertical-align:-3px"><path d="M8 1v11M4 5l4-4 4 4M2 9v8h12V9" fill="none" stroke="#f3d79a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg> ' + T('at the bottom of Safari', 'Safari-ს ქვედა ზოლში') + '</div>'
        + '<div><b style="color:#f3d79a">2.</b> ' + T('Choose <b>Add to Home Screen</b>', 'აირჩიე <b>Add to Home Screen</b>') + ' <span style="display:inline-block;width:18px;height:18px;border:1.5px solid #f3d79a;border-radius:4px;text-align:center;line-height:15px;color:#f3d79a;font-weight:700">+</span></div></div>'
      : '<button id="tdh-inst-go" style="width:100%;min-height:48px;margin-top:12px;border:0;border-radius:12px;background:#e2c48a;color:#2a1018;font:600 15px \'Noto Sans Georgian\',system-ui,sans-serif;cursor:pointer">' + T('Add to home screen ✦', 'მთავარ ეკრანზე დამატება ✦') + '</button>';
    box.innerHTML = '<div style="display:flex;align-items:center;gap:12px;text-align:left"><img src="/icons/icon-192.png" alt="" width="52" height="52" style="flex:none;border-radius:12px;border:1px solid rgba(226,196,138,.5)">'
      + '<div><div style="font:600 15px \'Noto Serif Georgian\',Georgia,serif;color:#f3d79a">' + T('Keep the hotel on your phone', 'სასტუმრო ტელეფონზე დაიტოვე') + '</div>'
      + '<div style="font-size:13px;color:#e6d6cc">' + T('One tap on the icon each evening, like an app.', 'ყოველ საღამოს ერთი დაჭერა ხატულაზე, აპლიკაციასავით.') + '</div></div></div>'
      + steps
      + '<button id="tdh-inst-no" style="margin-top:8px;min-height:36px;border:0;background:transparent;color:#c9a462;font:600 13px system-ui,sans-serif;text-decoration:underline;cursor:pointer">' + T('Not now', 'ახლა არა') + '</button>';
    document.body.appendChild(box);
    var go = document.getElementById('tdh-inst-go');
    if (go) go.onclick = function () { if (!deferred) return; deferred.prompt(); deferred.userChoice.finally(function () { deferred = null; box.remove(); }); };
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
