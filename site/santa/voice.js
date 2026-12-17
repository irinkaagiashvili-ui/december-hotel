/* Secret Santa · voice disguise
   Runs in the browser, before anything is uploaded: the raw recording never leaves the phone.
   shift(): pitch shift with the length kept (WSOLA time-stretch, then resample).
   SantaVoice.disguise(blob, style) → Promise<Blob> (16-bit mono WAV). */
(function (root) {
  var SR = 16000;
  var STYLES = {
    santa: { pitch: 0.82, warm: true, echo: 0.12 },                // a warm, round, older voice
    elf: { pitch: 1.45 },                                          // small and bright
    robot: { pitch: 0.92, ring: 55 },                              // metallic
    opera: { pitch: 1.12, vibrato: 5.5, depth: 0.006, echo: 0.25 }, // a wobbling diva in a big hall
    alien: { pitch: 1.22, ring: 260, ringMix: 0.45, wobble: 6 },   // strange, wavering
    agent: { pitch: 0.86, radio: true },                           // a secret agent on a crackling radio
    cave: { pitch: 0.9, cave: true }                               // from deep inside an ice cave
  };
  var ORDER = ['santa', 'elf', 'robot', 'opera', 'alien', 'agent', 'cave'];

  // time-stretch x by factor f (output ≈ x.length * f), waveform-similarity overlap-add
  function stretch(x, f, N) {
    N = N || 1024; var Hs = N >> 2, Ha = Hs / f, tol = 256, L = 256;
    var outLen = Math.floor(x.length * f) + N, y = new Float32Array(outLen), wsum = new Float32Array(outLen);
    var w = new Float32Array(N); for (var i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
    var prev = 0, k = 0;
    for (var op = 0; op + N < outLen; op += Hs, k++) {
      var nominal = Math.round(k * Ha), best = nominal;
      if (k > 0) {
        var nat = prev + Hs, bestC = -Infinity;
        for (var d = -tol; d <= tol; d += 2) {
          var c0 = nominal + d; if (c0 < 0 || c0 + L >= x.length || nat + L >= x.length) continue;
          var c = 0; for (var j = 0; j < L; j += 4) c += x[c0 + j] * x[nat + j];
          if (c > bestC) { bestC = c; best = c0; }
        }
      }
      if (best + N >= x.length) break;
      for (var n = 0; n < N; n++) { y[op + n] += x[best + n] * w[n]; wsum[op + n] += w[n]; }
      prev = best;
    }
    for (var m = 0; m < outLen; m++) if (wsum[m] > 1e-3) y[m] /= wsum[m];
    return y.subarray(0, Math.floor(x.length * f));
  }
  function resample(x, len) {
    var y = new Float32Array(len), r = (x.length - 1) / Math.max(1, len - 1);
    for (var i = 0; i < len; i++) { var p = i * r, a = Math.floor(p), t = p - a; y[i] = x[a] * (1 - t) + (x[a + 1] || 0) * t; }
    return y;
  }
  function shift(x, p) { if (Math.abs(p - 1) < 1e-3) return x.slice(); return resample(stretch(x, p, p < 1 ? 1536 : 1024), x.length); }

  // second-order band-pass, as an old radio or phone line sounds
  function band(x, lo, hi) {
    function biq(x, f, hp) {
      var w = 2 * Math.PI * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * 0.707), a0 = 1 + al;
      var b0 = hp ? (1 + c) / 2 : (1 - c) / 2, b1 = hp ? -(1 + c) : 1 - c, b2 = b0, a1 = -2 * c, a2 = 1 - al;
      var y = new Float32Array(x.length), x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (var i = 0; i < x.length; i++) { var v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
      return y;
    }
    return biq(biq(x, lo, true), hi, false);
  }
  function effect(x, st) {
    var y = shift(x, st.pitch);
    if (st.speed) y = resample(y, Math.round(y.length / st.speed));
    if (st.ring) { var mx = st.ringMix == null ? 0.65 : st.ringMix; for (var i = 0; i < y.length; i++) y[i] *= (1 - mx) + mx * Math.sin(2 * Math.PI * st.ring * i / SR); }
    if (st.wobble) { for (var u = 0; u < y.length; u++) y[u] *= 0.75 + 0.25 * Math.sin(2 * Math.PI * st.wobble * u / SR); }
    if (st.vibrato) { var src = y.slice(), D = st.depth * SR; for (var v = 0; v < y.length; v++) { var pos = v - D * (1 + Math.sin(2 * Math.PI * st.vibrato * v / SR)), a0 = Math.floor(pos), fr = pos - a0; y[v] = a0 >= 0 ? src[a0] * (1 - fr) + (src[a0 + 1] || 0) * fr : 0; } }
    if (st.growl) { y = band(y, 60, 1800); for (var gq = 0; gq < y.length; gq++) y[gq] = Math.tanh(y[gq] * 4) * (0.85 + 0.15 * Math.sin(2 * Math.PI * 28 * gq / SR)); }
    if (st.warm) { y = band(y, 70, 3400); var lo = 0; for (var wq = 0; wq < y.length; wq++) { lo += 0.08 * (y[wq] - lo); y[wq] = y[wq] * 0.8 + lo * 0.9; } }
    if (st.cave) { y = band(y, 90, 3000); [0.09, 0.17, 0.26, 0.38, 0.52].forEach(function (t, n) { var dly = Math.round(t * SR), g = 0.42 * Math.pow(0.72, n); for (var j = y.length - 1; j >= dly; j--) y[j] += g * y[j - dly]; }); }
    if (st.radio) { var rs = 7; for (var c = 0; c < y.length; c++) { rs = (rs * 16807) % 2147483647; y[c] += ((rs / 2147483647) - 0.5) * 0.02; } }
    if (st.radio) { y = band(y, 350, 2800); for (var r = 0; r < y.length; r++) y[r] = Math.tanh(y[r] * 3) / 1.2; }
    if (st.echo) { [0.11, 0.19, 0.29].forEach(function (t, n) { var dly = Math.round(t * SR), g = st.echo / (n + 1); for (var j = y.length - 1; j >= dly; j--) y[j] += g * y[j - dly]; }); }
    var peak = 0; for (var k = 0; k < y.length; k++) peak = Math.max(peak, Math.abs(y[k]));
    if (peak > 0) { var g = 0.9 / peak; for (var q = 0; q < y.length; q++) y[q] *= g; }
    return y;
  }
  function wav(x) {
    var b = new ArrayBuffer(44 + x.length * 2), v = new DataView(b), s = function (o, t) { for (var i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    s(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, x.length * 2, true);
    for (var i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
    return new Blob([b], { type: 'audio/wav' });
  }
  // decoded audio → mono at 24 kHz, at most 60 s
  function mono(buf) {
    var ch = buf.numberOfChannels, n = buf.length, m = new Float32Array(n);
    for (var c = 0; c < ch; c++) { var d = buf.getChannelData(c); for (var i = 0; i < n; i++) m[i] += d[i] / ch; }
    var len = Math.min(45 * SR, Math.round(n * SR / buf.sampleRate));
    return resample(m, Math.round(n * SR / buf.sampleRate)).subarray(0, len);
  }
  function decode(blob) {
    return blob.arrayBuffer().then(function (ab) {
      var AC = root.AudioContext || root.webkitAudioContext, ac = new AC();
      return new Promise(function (res, rej) { ac.decodeAudioData(ab, res, rej); }).then(function (b) { try { ac.close(); } catch (e) {} return b; });
    });
  }
  var api = {
    STYLES: STYLES, shift: shift, effect: effect, SR: SR,
    disguise: function (blob, style) {
      var st = STYLES[style] || STYLES.santa;
      return decode(blob).then(function (b) { return new Promise(function (res) { setTimeout(function () { res(wav(effect(mono(b), st))); }, 30); }); });
    },
    ORDER: ORDER,
    // every voice at once, from one recording: { santa: Blob, elf: Blob, … }; onStep(done, total)
    all: function (blob, onStep) {
      return decode(blob).then(function (b) {
        var x = mono(b), out = {}, i = 0;
        return ORDER.reduce(function (p, k) { return p.then(function () { return new Promise(function (res) { setTimeout(function () { out[k] = wav(effect(x, STYLES[k])); i++; if (onStep) onStep(i, ORDER.length); res(); }, 20); }); }); }, Promise.resolve()).then(function () { return out; });
      });
    },
    plain: function (blob) { return decode(blob).then(function (b) { return wav(effect(mono(b), { pitch: 1 })); }); }
  };
  if (typeof module !== 'undefined') module.exports = api; else root.SantaVoice = api;
})(typeof window !== 'undefined' ? window : globalThis);
