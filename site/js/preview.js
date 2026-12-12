/* The December Hotel · buyer's preview: a button on every hotel page back to the order (to pay),
   and a short note on the facade saying what this view is. Not shown to the guest (who has a token). */
(function () {
  'use strict';
  var o = null; try { o = JSON.parse(localStorage.getItem('tdh_order') || 'null'); } catch (e) {}
  if (!o || !o.ready || o.token) return;
  // filming mode: open any hotel page once with ?film=1 and the extra buttons stay hidden for this browser tab (?film=0 brings them back)
  try { var fm = /[?&]film=([01])/.exec(location.search); if (fm) sessionStorage.setItem('tdh_film', fm[1]); if (sessionStorage.getItem('tdh_film') === '1') return; } catch (e) {}
  var facade = /^\/hotel\/?(index(\.html)?)?$/.test(location.pathname);
  function ka() { try { return (window.__ED || localStorage.getItem('tdh_ed') || 'en') === 'ka'; } catch (e) { return false; } }
  function T(en, k) { return ka() ? k : en; }
  function back() { location.href = '/create#review'; }

  function pill() {
    var old = document.getElementById('tdh-prev'); if (old) old.remove();
    var b = document.createElement('button'); b.id = 'tdh-prev'; b.type = 'button';
    b.style.cssText = 'position:fixed;left:12px;top:' + (facade ? 12 : 56) + 'px;z-index:2147483400;display:flex;align-items:center;gap:6px;min-height:34px;padding:6px 13px;border-radius:999px;border:1px solid rgba(226,196,138,.85);background:#e2c48a;color:#2a1018;font:600 12px "Noto Sans Georgian",system-ui,sans-serif;box-shadow:0 6px 16px rgba(0,0,0,.45);cursor:pointer';
    b.textContent = T('‹ Back to my order · pay', '‹ შეკვეთაზე დაბრუნება · გადახდა');
    b.onclick = back;
    document.body.appendChild(b);
  }

  function note() {
    try { if (sessionStorage.getItem('tdh_prev_note')) return; sessionStorage.setItem('tdh_prev_note', '1'); } catch (e) {}
    var n = document.createElement('div'); n.id = 'tdh-prev-note'; n.setAttribute('role', 'status');
    n.style.cssText = 'position:fixed;left:16px;right:16px;top:56px;z-index:2147483400;padding:14px 16px;border-radius:16px;background:linear-gradient(180deg,rgba(44,12,22,.97),rgba(20,6,12,.98));border:1px solid rgba(226,196,138,.7);box-shadow:0 14px 30px rgba(0,0,0,.55);color:#f6efe2;font:400 13px/1.5 "Noto Sans Georgian",system-ui,sans-serif';
    n.innerHTML = '<div style="font:600 15px \'Noto Serif Georgian\',Georgia,serif;color:#f3d79a;margin-bottom:4px">' + T('This is your gift, as your guest will see it ✦', 'ეს შენი საჩუქარია, ისე, როგორც სტუმარი დაინახავს ✦') + '</div>'
      + T('Your guest gets one evening a day. You can open them all now. When you are done, tap the gold button at the top to go back and pay.', 'სტუმარს ყოველ დღე ერთი საღამო გაეხსნება, შენ კი ახლა ყველას ნახავ. როცა მორჩები, ზემოთ ოქროსფერ ღილაკს დააჭირე, დაბრუნდი და გადაიხადე.')
      + '<button type="button" style="display:block;margin-top:10px;min-height:36px;padding:0 14px;border:1px solid rgba(226,196,138,.6);border-radius:10px;background:transparent;color:#f3d79a;font:600 13px \'Noto Sans Georgian\',system-ui,sans-serif;cursor:pointer">' + T('Got it', 'გასაგებია') + '</button>';
    n.querySelector('button').onclick = function () { n.remove(); };
    document.body.appendChild(n);
    setTimeout(function () { if (n.parentNode) n.remove(); }, 14000);
  }

  function start() { pill(); if (facade) note(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('tdh-lang', function () { pill(); var n = document.getElementById('tdh-prev-note'); if (n) { n.remove(); try { sessionStorage.removeItem('tdh_prev_note'); } catch (e) {} note(); } });
})();
