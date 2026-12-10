/* The December Hotel — page runtime.
   Renders a Claude Design "x-dc" page (template + Component class) in a normal browser.
   Template syntax: {{path}} holes, <sc-if value>, <sc-for list as>, on* handlers, ref.
   Rendering is a small virtual-DOM: only values that changed since the last render touch the DOM,
   so styles/positions that page code sets directly (drags, masks) are left alone. */
(function () {
  'use strict';
  var SVG = 'http://www.w3.org/2000/svg';
  var BOOL = { checked: 1, disabled: 1, selected: 1, muted: 1, autoplay: 1, loop: 1, hidden: 1, readonly: 1, controls: 1, playsinline: 1, multiple: 1 };
  var TR_ATTR = { placeholder: 1, 'aria-label': 1, title: 1, alt: 1 };
  var PAGES = window.DC_PAGES || {};

  function get(scope, expr) {
    var p = expr.trim().split('.'), v = scope[p[0]];
    for (var i = 1; i < p.length; i++) v = v == null ? v : v[p[i]];
    return v;
  }
  var HOLE = /\{\{([^}]+)\}\}/g, ONE = /^\{\{([^}]+)\}\}$/;
  function subst(str, scope) { return str.indexOf('{{') < 0 ? str : str.replace(HOLE, function (m, e) { var v = get(scope, e); return v == null ? '' : String(v); }); }
  function fix(s) { return window.__fix ? window.__fix(s) : s; }
  function route(v) {
    var m = /^([A-Za-z0-9_]+)\.dc\.html(#.*)?$/.exec(v || '');
    if (!m) return v;
    return (PAGES[m[1]] || ('/' + m[1].toLowerCase())) + (m[2] || '');
  }

  /* ---------- template → vnodes ---------- */
  // vnode: {k:'e', tag, svg, a:{}, h:{}, ref, c:[]} | {k:'t', x} | {k:'f', c:[]}
  function build(node, scope, out, raw) {
    if (node.nodeType === 3) { var t = subst(node.nodeValue, scope); out.push({ k: 't', x: raw ? t : fix(t) }); return; }
    if (node.nodeType !== 1) return;
    var tag = node.localName;
    if (tag === 'sc-if') {
      var f = { k: 'f', c: [] }, mv = (node.getAttribute('value') || '').match(ONE);
      if (mv && get(scope, mv[1])) kids(node, scope, f.c, raw);
      out.push(f); return;
    }
    if (tag === 'sc-for') {
      var g = { k: 'f', c: [] }, ml = (node.getAttribute('list') || '').match(ONE), as = node.getAttribute('as') || 'item';
      var list = ml ? get(scope, ml[1]) : null;
      (list || []).forEach(function (it, i) { var sc = Object.create(scope); sc[as] = it; var fr = { k: 'f', c: [] }; kids(node, sc, fr.c, raw); g.c.push(fr); });
      out.push(g); return;
    }
    var isSvg = node.namespaceURI === SVG;
    var v = { k: 'e', tag: isSvg ? node.tagName : tag, svg: isSvg, a: {}, h: null, ref: null, c: [] };
    for (var i = 0; i < node.attributes.length; i++) {
      var at = node.attributes[i], name = at.name, val = at.value;
      if (name.indexOf('hint-') === 0) continue;
      var one = val.match(ONE);
      if (name === 'ref') { if (one) { var rf = get(scope, one[1]); if (typeof rf === 'function') v.ref = rf; } continue; }
      if (name.length > 2 && name[0] === 'o' && name[1] === 'n') {
        var fn = one ? get(scope, one[1]) : null;
        if (typeof fn === 'function') (v.h || (v.h = {}))[name.slice(2).toLowerCase()] = fn;
        continue;
      }
      if (BOOL[name.toLowerCase()] && one) { var b = get(scope, one[1]); if (!b || b === 'false') continue; v.a[name] = ''; continue; }
      var s = subst(val, scope);
      if (name === 'href' || name === 'xlink:href') s = route(s);
      if (TR_ATTR[name]) s = fix(s);
      v.a[name] = s;
    }
    kids(node, scope, v.c, raw || tag === 'style' || tag === 'script' || tag === 'textarea');
    out.push(v);
  }
  function kids(node, scope, out, raw) { for (var c = node.firstChild; c; c = c.nextSibling) build(c, scope, out, raw); }

  /* ---------- vnodes → DOM ---------- */
  function listen(el, h) {
    el.__dch = h || {};
    var L = el.__dcl || (el.__dcl = {});
    for (var t in el.__dch) if (!L[t]) { L[t] = 1; el.addEventListener(t, proxy); }
  }
  function proxy(e) { var f = this.__dch && this.__dch[e.type]; if (f) return f.call(this, e); }
  function setAttr(el, v, name, val) {
    if (name === 'value' && (v.tag === 'input' || v.tag === 'textarea' || v.tag === 'select')) { if (el.value !== val) el.value = val; if (v.tag === 'textarea') return; }
    if (name === 'checked') el.checked = true;
    if (v.svg && name.indexOf('xlink:') === 0) el.setAttributeNS('http://www.w3.org/1999/xlink', name, val);
    else el.setAttribute(name, val);
  }
  function delAttr(el, v, name) { if (name === 'checked') el.checked = false; if (name === 'value' && 'value' in el) el.value = ''; el.removeAttribute(name); }
  function create(v) {
    if (v.k === 't') return (v.el = document.createTextNode(v.x));
    var el = v.svg ? document.createElementNS(SVG, v.tag) : document.createElement(v.tag);
    v.el = el;
    for (var n in v.a) setAttr(el, v, n, v.a[n]);
    if (v.h) listen(el, v.h);
    var frag = document.createDocumentFragment(); mountList(frag, v.c);
    if (v.tag === 'template') el.content.appendChild(frag); else el.appendChild(frag);
    if (v.tag === 'textarea' && 'value' in v.a) el.value = v.a.value;
    return el;
  }
  function mountList(parent, list, before) { list.forEach(function (v) { if (v.k === 'f') mountList(parent, v.c, before); else parent.insertBefore(create(v), before || null); }); }
  function nodesOf(v, acc) { if (v.k === 'f') v.c.forEach(function (c) { nodesOf(c, acc); }); else if (v.el) acc.push(v.el); return acc; }
  function same(a, b) { return a.k === b.k && (a.k !== 'e' || (a.tag === b.tag && a.svg === b.svg)); }

  // patch old→new children of `parent`; cur.n is the DOM node where the next item should be
  function patchList(parent, olds, news, cur) {
    var n = Math.max(olds.length, news.length);
    for (var i = 0; i < n; i++) {
      var o = olds[i], v = news[i];
      if (o && v && same(o, v)) {
        if (v.k === 'f') { patchList(parent, o.c, v.c, cur); continue; }
        v.el = o.el;
        if (v.k === 't') { if (o.x !== v.x) o.el.nodeValue = v.x; }
        else patchEl(o, v);
        cur.n = v.el.nextSibling;
        continue;
      }
      if (o) {
        var gone = nodesOf(o, []);
        if (gone.length) { cur.n = gone[gone.length - 1].nextSibling; gone.forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); }); }
      }
      if (v) {
        if (v.k === 'f') mountList(parent, v.c, cur.n);
        else parent.insertBefore(create(v), cur.n);
      }
    }
  }
  function patchEl(o, v) {
    var el = o.el, k;
    for (k in o.a) if (!(k in v.a)) delAttr(el, v, k);
    for (k in v.a) if (o.a[k] !== v.a[k]) setAttr(el, v, k, v.a[k]);
    if (v.h || o.h) listen(el, v.h);
    patchList(v.tag === 'template' ? el.content : el, o.c, v.c, { n: (v.tag === 'template' ? el.content : el).firstChild });
  }
  function refs(list) { list.forEach(function (v) { if (v.k === 'f') refs(v.c); else if (v.k === 'e') { if (v.ref) { try { v.ref(v.el); } catch (e) { report(e); } } refs(v.c); } }); }

  function report(e) { try { console.error('[dc]', e); } catch (x) {} }

  /* ---------- component ---------- */
  var root, tpl, comp, tree = [], queued = false, mounted = false;
  function render() {
    queued = false;
    var vals; try { vals = comp.renderVals ? comp.renderVals() : {}; } catch (e) { report(e); return; }
    var next = []; kids(tpl, vals || {}, next, false);
    patchList(root, tree, next, { n: root.firstChild });
    tree = next;
    refs(tree);
  }
  function schedule() { if (!queued) { queued = true; Promise.resolve().then(render); } }
  window.DCLogic = function DCLogic() {};
  window.DCLogic.prototype.setState = function (s, cb) {
    var cur = this.state || {};
    var up = typeof s === 'function' ? s(cur, this.props) : s;
    this.state = Object.assign({}, cur, up || {});
    if (comp === this && mounted) schedule();
    if (cb) Promise.resolve().then(function () { cb(); });
  };
  window.DCLogic.prototype.forceUpdate = function () { schedule(); };

  window.dcBoot = function () {
    root = document.getElementById('dc-root');
    tpl = document.getElementById('dc-tpl').content;
    var sc = document.getElementById('dc-script');
    var props = {};
    try { var dp = JSON.parse(sc.getAttribute('data-props') || '{}'); for (var k in dp) if (k[0] !== '$') props[k] = dp[k] && dp[k].default !== undefined ? dp[k].default : dp[k]; } catch (e) {}
    var Comp;
    try { Comp = (0, eval)(sc.textContent + '\n;Component;'); } catch (e) { report(e); return; }
    comp = new Comp(props);
    comp.props = props;
    if (!comp.state) comp.state = {};
    window.__dc = comp;
    render(); mounted = true;
    if (comp.componentDidMount) { try { comp.componentDidMount(); } catch (e) { report(e); } }
    window.addEventListener('tdh-lang', function () { schedule(); });
    window.addEventListener('pagehide', function () { if (comp.componentWillUnmount) { try { comp.componentWillUnmount(); } catch (e) {} } });
  };

  /* ---------- phone stage: the 390×844 design scaled to fit the screen ---------- */
  function fit() {
    var W = 390, H = 844, vw = window.innerWidth, vh = window.innerHeight;
    var s = Math.min(vw / W, vh / H);
    var b = document.body.style;
    b.transform = 'translate(' + Math.round((vw - W * s) / 2) + 'px,' + Math.round((vh - H * s) / 2) + 'px) scale(' + s + ')';
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 250); });
  if (document.body) fit(); else document.addEventListener('DOMContentLoaded', fit);
})();
