/* Photo vault.
   The order (tdh_order) and a stashed draft (tdh_draft) live in localStorage, which Safari caps at about 5 MB.
   Photos are big, so they are kept in IndexedDB (room for hundreds of MB) and localStorage keeps only
   short "@iv:N" markers. Pages read and write localStorage as before: getItem/setItem for these two keys
   are wrapped here, and pages start (dcBoot) only after window.__ivReady, when the photos are back in place.
   Before leaving a page right after saving, await window.__ivFlush(). */
(function () {
  if (window.__ivReady) return;
  var noop = function () {};
  var KEYS = { tdh_order: 1, tdh_draft: 1 };
  var LS; try { LS = window.localStorage; } catch (e) { LS = null; }
  if (!LS || !window.indexedDB || !window.Map) { window.__ivReady = Promise.resolve(); window.__ivFlush = function () { return Promise.resolve(); }; return; }
  var P = Storage.prototype, oGet = P.getItem, oSet = P.setItem, oRem = P.removeItem;
  var full = {}, pend = [], dbp = null, last = {};

  function db() {
    return dbp || (dbp = new Promise(function (res, rej) {
      var rq = indexedDB.open('tdh', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('m'); };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { dbp = null; rej(rq.error); };
    }));
  }
  function idbGet(k) {
    return db().then(function (d) { return new Promise(function (res) { var g = d.transaction('m', 'readonly').objectStore('m').get(k); g.onsuccess = function () { res(g.result || null); }; g.onerror = function () { res(null); }; }); });
  }
  function idbPut(k, v) {
    return db().then(function (d) { return new Promise(function (res, rej) {
      var tx = d.transaction('m', 'readwrite'), st = tx.objectStore('m');
      if (v == null) st.delete(k); else st.put(v, k);
      tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); }; tx.onabort = function () { rej(tx.error); };
    }); });
  }
  function isImg(v) { return typeof v === 'string' && v.length > 1500 && v.indexOf('data:') === 0; }

  P.getItem = function (k) {
    if (this === LS && KEYS[k] && Object.prototype.hasOwnProperty.call(full, k)) return full[k];
    return oGet.apply(this, arguments);
  };
  P.setItem = function (k, v) {
    if (this !== LS || !KEYS[k]) return oSet.apply(this, arguments);
    v = String(v);
    var imgs = [], ix = new Map(), small;
    try {
      small = JSON.stringify(JSON.parse(v), function (key, x) {
        if (!isImg(x)) return x;
        if (!ix.has(x)) { ix.set(x, imgs.length); imgs.push(x); }
        return '@iv:' + ix.get(x);
      });
    } catch (e) { return oSet.call(this, k, v); }
    if (!imgs.length || !/^\{/.test(small)) { delete full[k]; delete last[k]; pend.push(idbPut('iv_' + k, null).catch(noop)); return oSet.call(this, k, v); }
    // photos unchanged since the last save (e.g. only text was typed): keep them, write just the text
    var sig = imgs.map(function (x) { return x.length + ':' + x.slice(-32); }).join('|'), same = last[k] && last[k].sig === sig;
    var ver = same ? last[k].ver : Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    small = '{"_iv":"' + ver + '",' + small.slice(1);
    oSet.call(this, k, small);           // small: a few KB of text
    full[k] = v;
    if (same) return;
    last[k] = { sig: sig, ver: ver };
    var self = this;
    pend.push(idbPut('iv_' + k, { v: ver, imgs: imgs }).catch(function () {
      delete last[k];
      // IndexedDB unavailable (rare): fall back to keeping the photos in localStorage itself
      try { oSet.call(self, k, v); delete full[k]; } catch (e) {}
    }));
  };
  P.removeItem = function (k) {
    if (this === LS && KEYS[k]) { delete full[k]; delete last[k]; pend.push(idbPut('iv_' + k, null).catch(noop)); }
    return oRem.apply(this, arguments);
  };

  window.__ivFlush = function () { var p = pend.slice(); return Promise.all(p).then(noop, noop); };

  // put the photos back before the page starts
  var loads = Object.keys(KEYS).map(function (k) {
    var s; try { s = oGet.call(LS, k); } catch (e) { s = null; }
    if (!s || s.indexOf('{"_iv":"') !== 0) return Promise.resolve();
    return idbGet('iv_' + k).then(function (rec) {
      var imgs = (rec && rec.imgs) || [];
      var o = JSON.parse(s, function (key, x) { return typeof x === 'string' && x.indexOf('@iv:') === 0 ? (imgs[+x.slice(4)] || '') : x; });
      delete o._iv;
      if (!Object.prototype.hasOwnProperty.call(full, k)) full[k] = JSON.stringify(o);
    }).catch(noop);
  });
  window.__ivReady = Promise.race([
    Promise.all(loads).then(noop, noop),
    new Promise(function (res) { setTimeout(res, 4000); })
  ]);
})();
