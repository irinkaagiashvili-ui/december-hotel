#!/usr/bin/env python3
"""Build the static site from the Claude Design pages in src/.

src/<Name>.dc.html  ->  site/<route>.html   (see PAGES)
Each page keeps its template and Component script; js/dc.js renders it in the browser.
Run:  python3 tools/build.py
"""
import json, re, pathlib, html

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'src', ROOT / 'site'

PAGES = {'December': '/hotel/', 'Order': '/create'}
PAGES.update({f'Day{i}': f'/hotel/day{i}' for i in range(1, 11)})

SITE_URL = 'https://giftspell.shop'

# which evening each room belongs to (some evenings have two rooms)
EVENING = {'December': 0, 'Day1': 1, 'Day2': 2, 'Day3': 3, 'Day6': 4, 'Day4': 4, 'Day7': 5, 'Day5': 5, 'Day9': 6, 'Day8': 6, 'Day10': 7}

FRAME_CSS = """<style id="dc-frame">
html{height:100%;overflow:hidden;background:#07060d}
body{margin:0;width:390px;height:844px;overflow:hidden;position:relative;transform-origin:0 0;background:#07060d;-webkit-text-size-adjust:100%;touch-action:manipulation}
#dc-root{position:absolute;inset:0;overflow:hidden}
button[style*="dashed rgba(255, 255, 255, 0.4)"]{display:none!important}
</style>"""


GATE = """<script>
/* The hotel opens only for a finished order (the buyer's preview or the guest's link).
   For the guest, evening N opens on day N, counted from the day the link was first opened.
   Testing: open any hotel page once with ?test=1 (?test=0 switches it off) in that browser. */
(function () { try {
  var q = new URLSearchParams(location.search);
  if (q.get('test') === '1') localStorage.setItem('tdh_test', '1');
  if (q.get('test') === '0') localStorage.removeItem('tdh_test');
  var test = localStorage.getItem('tdh_test') === '1';
  var o = JSON.parse(localStorage.getItem('tdh_order') || 'null');
  // the guest's token also rides in the address (?g=…), so a home-screen icon made from any room still finds the gift
  var g = q.get('g'); if (g && !/^[A-Za-z0-9_-]{10,64}$/.test(g)) g = null;
  if (g && !(o && o.token === g)) { location.replace('/g/' + g); return; }
  if (!(o && o.ready) && !test) { location.replace('/'); return; }
  if (o && o.token && !g) { q.set('g', o.token); history.replaceState(null, '', location.pathname + '?' + q.toString() + location.hash); }
  var ul = 7;
  if (o && o.token && o.openedAt && !test) {
    var a = new Date(o.openedAt), n = new Date();
    var d = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
    ul = Math.max(1, Math.min(7, d + 1));
  }
  window.__UNLOCK = ul;
  if (__EVENING__ > ul) location.replace('/hotel/');
} catch (e) {} })();
</script>"""

def page(name: str, src: str) -> str:
    title = re.search(r'<title>(.*?)</title>', src, re.S)
    title = title.group(1).strip() if title else 'The December Hotel'
    xdc = re.search(r'<x-dc>(.*)</x-dc>', src, re.S).group(1)
    helm = re.search(r'<helmet>(.*?)</helmet>', xdc, re.S)
    head = helm.group(1) if helm else ''
    body_tpl = xdc[:helm.start()] + xdc[helm.end():] if helm else xdc
    sm = re.search(r'<script type="text/x-dc" data-dc-script( data-props=\'[^\']*\')?>(.*?)</script>', src, re.S)
    props, js = (sm.group(1) or ''), sm.group(2)
    # i18n helper: let the renderer translate text as it builds it
    js = js.replace('window.__tr = function', 'window.__fix = fix; window.__tr = function', 1)
    js = js.replace('https://thedecemberhotel.com', SITE_URL)
    body_tpl = body_tpl.replace('https://thedecemberhotel.com', SITE_URL)
    assert '</script' not in js, name
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="theme-color" content="#07060d">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<meta name="apple-mobile-web-app-title" content="December Hotel">
<link rel="apple-touch-icon" href="/icons/icon-180.png">
<script src="/js/iv.js"></script>
<script>try {{ var _c = new URLSearchParams(location.search).get('code'); if (_c) localStorage.setItem('tdh_code', _c.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40)); }} catch (e) {{}}</script>
<script>/* home-screen icon: one manifest, written before the browser reads any, that starts at this guest's own link (an iPhone home-screen app has its own empty storage) */
(function () {{ var t = ''; try {{ var _o = JSON.parse(localStorage.getItem('tdh_order') || 'null'); t = (_o && _o.token) || ''; }} catch (e) {{}}
  if (!t) {{ try {{ t = new URLSearchParams(location.search).get('g') || ''; }} catch (e) {{}} }}
  t = String(t).replace(/[^A-Za-z0-9_-]/g, '');
  document.write('<link rel="manifest" href="' + (t ? '/api/manifest?t=' + t : '/manifest.webmanifest') + '">'); }})();</script>
<title>{title}</title>
{GATE.replace('__EVENING__', str(EVENING.get(name, 0))) if name != 'Order' else ''}
{FRAME_CSS}
{head.strip()}
</head>
<body>
<div id="dc-root"></div>
<template id="dc-tpl">{body_tpl}</template>
<script>window.DC_PAGES={json.dumps(PAGES)};</script>
<script src="/js/dc.js"></script>
<script type="text/x-dc" id="dc-script"{props}>{js}</script>
<script>(window.__ivReady || Promise.resolve()).then(function () {{ dcBoot(); }});</script>
{'<script src="/js/install.js" defer></script>' if name == 'December' else ''}
{'<script src="/js/preview.js" defer></script>' if name != 'Order' else ''}
</body>
</html>
"""


def main():
    for name, route in PAGES.items():
        src = (SRC / f'{name}.dc.html').read_text(encoding='utf-8')
        out = OUT / (route.strip('/') + ('/index.html' if name == 'December' else '.html'))
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(page(name, src), encoding='utf-8')
        print(f'{name:9s} -> {out.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
