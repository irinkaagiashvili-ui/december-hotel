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

FRAME_CSS = """<style id="dc-frame">
html{height:100%;overflow:hidden;background:#07060d}
body{margin:0;width:390px;height:844px;overflow:hidden;position:relative;transform-origin:0 0;background:#07060d;-webkit-text-size-adjust:100%;touch-action:manipulation}
#dc-root{position:absolute;inset:0;overflow:hidden}
button[style*="dashed rgba(255, 255, 255, 0.4)"]{display:none!important}
</style>"""


GATE = """<script>
/* The hotel opens only for a finished order (the buyer's preview or the guest's link).
   Testing: open any hotel page once with ?test=1 (and ?test=0 to switch it off) in that browser. */
(function () { try {
  var q = new URLSearchParams(location.search);
  if (q.get('test') === '1') localStorage.setItem('tdh_test', '1');
  if (q.get('test') === '0') localStorage.removeItem('tdh_test');
  var o = JSON.parse(localStorage.getItem('tdh_order') || 'null');
  if (!(o && o.ready) && localStorage.getItem('tdh_test') !== '1') location.replace('/');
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
<title>{title}</title>
{GATE if name != 'Order' else ''}
{FRAME_CSS}
{head.strip()}
</head>
<body>
<div id="dc-root"></div>
<template id="dc-tpl">{body_tpl}</template>
<script>window.DC_PAGES={json.dumps(PAGES)};</script>
<script src="/js/dc.js"></script>
<script type="text/x-dc" id="dc-script"{props}>{js}</script>
<script>dcBoot();</script>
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
