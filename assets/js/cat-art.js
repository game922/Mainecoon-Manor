/* Procedural Maine Coon portraits painted from thousands of individual hair strokes.
   Used for the particle portrait source and for kitten placeholders (until real photos are uploaded). */
(function () {
  var PAL = {
    hero:  { base: '#b08a66', dark: '#5a402d', light: '#ecd7b8', ruff: '#d9bf9c', stripe: '#33231a', ear: '#e0a597', eye: '#f0c85a', eye2: '#8fae3c', muzzle: '#f5e8d3', nose: '#cf837e' },
    tabby: { base: '#8c6b52', dark: '#47301f', light: '#c9a888', ruff: '#b79c82', stripe: '#2f1f15', ear: '#d99d92', eye: '#e5bd58', eye2: '#9a7a24', muzzle: '#efe0cb', nose: '#c97c78' },
    silver:{ base: '#8f929a', dark: '#40434b', light: '#cfd2d8', ruff: '#c4c7cd', stripe: '#2a2c33', ear: '#dba9ad', eye: '#b4d18a', eye2: '#5f8a45', muzzle: '#f2f0ef', nose: '#d58d99' },
    red:   { base: '#c98a58', dark: '#8c5028', light: '#f0c79c', ruff: '#e6bf98', stripe: '#8a4a22', ear: '#e8ada6', eye: '#e8b957', eye2: '#b0802a', muzzle: '#fbeedd', nose: '#d98a88' },
    smoke: { base: '#463f43', dark: '#1d181b', light: '#7d7479', ruff: '#6a6266', stripe: '#120e10', ear: '#b0818a', eye: '#e8c050', eye2: '#a8802a', muzzle: '#7a7176', nose: '#b27a84' },
    cream: { base: '#e6d2b8', dark: '#b79877', light: '#fbf1e2', ruff: '#f1e3cf', stripe: '#bf9f80', ear: '#ecb9b5', eye: '#e0b956', eye2: '#a67f28', muzzle: '#fff7ec', nose: '#e0959a' },
    blue:  { base: '#7c8794', dark: '#434c57', light: '#c3cad2', ruff: '#b7bec7', stripe: '#2f3640', ear: '#d6a7ae', eye: '#e4bd58', eye2: '#a9812a', muzzle: '#eff1f3', nose: '#d4949c' }
  };
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c, j, r) { j = j || 0; var k = (r() - .5) * j; return 'rgb(' + Math.max(0, Math.min(255, c[0] + k) | 0) + ',' + Math.max(0, Math.min(255, c[1] + k) | 0) + ',' + Math.max(0, Math.min(255, c[2] + k) | 0) + ')'; }

  function render(key, size) {
    var P = PAL[key] || PAL.tabby, S = 600, c = document.createElement('canvas'); c.width = c.height = size;
    var g = c.getContext('2d'), r = mulberry(hash(key)), q = Math.max(.45, Math.min(1, size / 600));
    g.scale(size / S, size / S); g.lineCap = 'round';
    var base = rgb(P.base), dark = rgb(P.dark), light = rgb(P.light), ruffC = rgb(P.ruff), muz = rgb(P.muzzle), stripe = rgb(P.stripe), ear = rgb(P.ear);
    function ell(x, y, cx, cy, rx, ry) { var a = (x - cx) / rx, b = (y - cy) / ry; return a * a + b * b; }
    function strokes(n, sample, flow, len, w, col, alpha, curve) {
      n = Math.round(n * q * q * 1.2 * (size > 700 ? 1.7 : 1));
      for (var i = 0; i < n; i++) {
        var s = sample(); if (!s) continue; var x = s[0], y = s[1], a = flow(x, y) + (r() - .5) * .55, L = len * (.55 + r() * .9), cv = (r() - .5) * (curve || .35) * L;
        g.globalAlpha = alpha * (.55 + r() * .45); g.strokeStyle = col(x, y); g.lineWidth = w * (.6 + r() * .9);
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * .5 - Math.sin(a) * cv, y + Math.sin(a) * L * .5 + Math.cos(a) * cv, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
      }
      g.globalAlpha = 1;
    }
    function inEll(cx, cy, rx, ry) { return function () { for (var t = 0; t < 8; t++) { var x = cx + (r() * 2 - 1) * rx, y = cy + (r() * 2 - 1) * ry; if (ell(x, y, cx, cy, rx, ry) < 1) return [x, y]; } return null; }; }
    function tri(a, b, c2) { return function () { var u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } return [a[0] + (b[0] - a[0]) * u + (c2[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (c2[1] - a[1]) * v]; }; }
    function shade(cx, cy, rx, ry, lo, mid, hi) { // coat colour by position: darker at the edges, lighter near the face centre
      return function (x, y) { var d = Math.min(1, Math.sqrt(ell(x, y, cx, cy, rx, ry))), hl = Math.max(0, 1 - Math.sqrt(ell(x, y, 300, 300, 150, 120))); var m = mix(mix(mid, lo, Math.pow(d, 1.6) * .8), hi, hl * .45); return css(m, 46, r); };
    }

    g.save(); g.translate(300, 322); g.scale(.8, .8); g.translate(-300, -322);
    // 1) ruff (the lion-like mane) - long hair radiating out and down
    var rc = shade(300, 400, 270, 200, dark, ruffC, light);
    g.fillStyle = css(mix(ruffC, dark, .35), 0, r); g.beginPath(); g.ellipse(300, 410, 235, 175, 0, 0, 7); g.fill();
    strokes(3600, inEll(300, 410, 255, 185), function (x, y) { return Math.atan2(y - 300, (x - 300) * .8) + (y > 380 ? .25 * Math.sign(x - 300) : 0); }, 62, 2.4, rc, .8, .5);
    // 2) ears with lynx tufts
    function ear2(sx) {
      var m = function (x) { return sx > 0 ? x : 600 - x; };
      var A = [m(118), 285], B = [m(96), 56], C = [m(262), 170];
      g.fillStyle = css(mix(base, dark, .35), 0, r); g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(C[0], C[1]); g.closePath(); g.fill();
      strokes(750, tri(A, B, C), function () { return Math.atan2(B[1] - 230, B[0] - (A[0] + C[0]) / 2) + (r() - .5) * .35; }, 26, 2.2, shade(300, 200, 260, 220, dark, base, light), .85, .3);
      var I = [m(150), 240], J = [m(128), 100], K = [m(224), 172];
      strokes(340, tri(I, J, K), function () { return Math.atan2(-1, sx * .15) + (r() - .5) * .6; }, 16, 1.7, function () { return css(mix(ear, muz, r() * .45), 36, r); }, .75, .3);
      strokes(110, tri([m(112), 150], [m(100), 60], [m(168), 110]), function () { return Math.atan2(-1, sx * .35 * -1 + (r() - .5) * .5); }, 40, 1.5, function () { return css(mix(light, muz, .5), 28, r); }, .9, .4);
      g.strokeStyle = css(stripe, 0, r); g.lineWidth = 3.4;
      for (var i = 0; i < 26; i++) { var o = (r() - .5) * 20; g.globalAlpha = .9; g.beginPath(); g.moveTo(B[0] + o * .4, B[1] + 14); g.quadraticCurveTo(B[0] + o * 1.2, B[1] - 20, B[0] + o * 1.8 - sx * 8, B[1] - 52 - r() * 22); g.stroke(); } g.globalAlpha = 1;
    }
    ear2(1); ear2(-1);
    // 3) head
    g.fillStyle = css(mix(base, dark, .25), 0, r); g.beginPath(); g.ellipse(300, 330, 200, 160, 0, 0, 7); g.fill();
    var hc = shade(300, 330, 205, 165, dark, base, light);
    strokes(6200, inEll(300, 330, 205, 164), function (x, y) { return Math.atan2(y - 405, (x - 300) * 1.05); }, 30, 1.9, hc, .82, .3);
    // 4) tabby markings: forehead "M", cheek bars, eyeliner tails
    var st = function (px, py, ang, L, n, w) { for (var i = 0; i < n; i++) { var t = i / n, x = px + Math.cos(ang) * L * t + (r() - .5) * 5, y = py + Math.sin(ang) * L * t + (r() - .5) * 5; g.globalAlpha = .85; g.strokeStyle = css(stripe, 24, r); g.lineWidth = w * (.7 + r() * .7); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * 14 + (r() - .5) * 5, y + Math.sin(ang) * 14); g.stroke(); } g.globalAlpha = 1; };
    if (key !== 'cream') {
      st(300, 168, Math.PI / 2, 78, 26, 4); st(262, 176, Math.PI / 2 + .12, 64, 22, 3.6); st(338, 176, Math.PI / 2 - .12, 64, 22, 3.6); st(224, 196, Math.PI / 2 + .3, 44, 16, 3); st(376, 196, Math.PI / 2 - .3, 44, 16, 3);
      for (var k = 0; k < 4; k++) { st(100 + k * 6, 300 + k * 24, -.05 - k * .03, 70 - k * 4, 18, 3.4); st(500 - k * 6, 300 + k * 24, Math.PI + .05 + k * .03, 70 - k * 4, 18, 3.4); }
    }
    // 5) muzzle, chin and chest bib (paler, finer hair)
    var mc = function () { return css(mix(muz, base, r() * .22), 18, r); };
    strokes(1500, inEll(300, 408, 98, 72), function (x, y) { return Math.atan2(y - 380, (x - 300) * 1.4); }, 18, 1.5, mc, .9, .25);
    strokes(1100, inEll(300, 482, 78, 58), function () { return Math.PI / 2 + (r() - .5) * .9; }, 34, 1.9, function () { return css(mix(muz, ruffC, r() * .4), 14, r); }, .9, .4);
    strokes(700, inEll(300, 560, 120, 40), function () { return Math.PI / 2 + (r() - .5) * 1.1; }, 38, 2.1, function () { return css(mix(muz, ruffC, r() * .5), 14, r); }, .85, .45);
    // 6) eyes
    function eye(cx, sx) {
      var cy = 322; g.save();
      g.beginPath(); g.moveTo(cx - 64, cy + 4); g.quadraticCurveTo(cx, cy - 46, cx + 64, cy + 4 - sx * 6); g.quadraticCurveTo(cx, cy + 40, cx - 64, cy + 4); g.closePath();
      g.fillStyle = '#120c09'; g.fill(); g.clip();
      var gr = g.createRadialGradient(cx, cy - 4, 4, cx, cy, 48); gr.addColorStop(0, P.eye); gr.addColorStop(.55, P.eye); gr.addColorStop(1, P.eye2); g.fillStyle = gr; g.fillRect(cx - 70, cy - 50, 140, 100);
      g.strokeStyle = 'rgba(70,50,10,.35)'; g.lineWidth = 1.4; for (var i = 0; i < 46; i++) { var a = r() * 6.283; g.beginPath(); g.moveTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12); g.lineTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 30); g.stroke(); }
      g.fillStyle = '#0b0605'; g.beginPath(); g.ellipse(cx, cy, 11, 27, 0, 0, 7); g.fill();
      var sh = g.createLinearGradient(0, cy - 40, 0, cy - 8); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(cx - 70, cy - 50, 140, 44);
      g.restore();
      g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(cx + 15 * sx * -1 + 6, cy - 11, 7, 5, -.5, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(cx - 12 * (sx * -1 + 0) - 8, cy + 13, 3, 0, 7); g.fill();
      g.strokeStyle = '#120c09'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 64, cy + 4); g.quadraticCurveTo(cx, cy - 46, cx + 64, cy + 4 - sx * 6); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 64, cy + 4); g.quadraticCurveTo(cx, cy + 40, cx + 64, cy + 4 - sx * 6); g.stroke();
      g.lineWidth = 4; g.beginPath(); var ox = cx + 64 * (sx > 0 ? 1 : -1); g.moveTo(ox, cy + 2); g.quadraticCurveTo(ox + 24 * (sx > 0 ? 1 : -1), cy - 2, ox + 46 * (sx > 0 ? 1 : -1), cy - 20); g.stroke();
    }
    eye(228, -1); eye(372, 1);
    // brow hair over the eyes
    strokes(260, function () { var s = r() < .5 ? -1 : 1, x = 300 + s * (160 + r() * 14 - 60 * r()), y = 268 + r() * 10; return [x, y]; }, function (x) { return -Math.PI / 2 + (x < 300 ? -.3 : .3); }, 16, 1.6, function () { return css(mix(base, light, r() * .5), 30, r); }, .8, .3);
    // 7) nose, mouth, whisker pads
    var ng = g.createLinearGradient(0, 385, 0, 420); ng.addColorStop(0, P.nose); ng.addColorStop(1, '#7a4a48');
    g.fillStyle = ng; g.strokeStyle = '#7a4a48'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(276, 388); g.quadraticCurveTo(300, 381, 324, 388); g.quadraticCurveTo(322, 408, 300, 420); g.quadraticCurveTo(278, 408, 276, 388); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(292, 391, 9, 3.5, -.2, 0, 7); g.fill();
    g.strokeStyle = 'rgba(40,24,20,.85)'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(300, 420); g.lineTo(300, 438); g.moveTo(300, 438); g.quadraticCurveTo(280, 462, 252, 444); g.moveTo(300, 438); g.quadraticCurveTo(320, 462, 348, 444); g.stroke();
    g.fillStyle = 'rgba(70,50,40,.4)'; for (var i = 0; i < 16; i++) { var s = i % 2 ? 1 : -1; g.beginPath(); g.arc(300 + s * (32 + (i >> 1) % 4 * 10), 432 + ((i >> 3) * 12) + (i % 3) * 5, 2, 0, 7); g.fill(); }
    // 8) whiskers
    g.lineWidth = 1.7; for (var j = 0; j < 12; j++) {
      var s2 = j % 2 ? 1 : -1, n = (j >> 1), y0 = 424 + n * 7, L = 150 + r() * 70; g.globalAlpha = .55 + r() * .3; g.strokeStyle = 'rgba(255,250,240,1)';
      g.beginPath(); g.moveTo(300 + s2 * 46, y0); g.quadraticCurveTo(300 + s2 * (46 + L * .55), y0 - 18 + n * 6, 300 + s2 * (46 + L), y0 + 10 + n * 20); g.stroke();
    } g.globalAlpha = 1;
    g.restore();
    // 9) finishing: soft vignette + highlight on painted pixels only
    g.globalCompositeOperation = 'source-atop';
    var v = g.createRadialGradient(300, 330, 120, 300, 340, 330); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(15,8,4,.5)'); g.fillStyle = v; g.fillRect(0, 0, S, S);
    var hlg = g.createRadialGradient(300, 215, 0, 300, 215, 190); hlg.addColorStop(0, 'rgba(255,240,215,.22)'); hlg.addColorStop(1, 'rgba(255,240,215,0)'); g.fillStyle = hlg; g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'source-over';
    return c;
  }

  var cache = {};
  function url(key, size) {
    var k = key + size; if (cache[k]) return cache[k];
    var c = render(key, size), u; try { u = c.toDataURL('image/webp', .9); if (u.indexOf('image/webp') < 0) u = c.toDataURL('image/png'); } catch (e) { u = c.toDataURL('image/png'); }
    return cache[k] = u;
  }
  window.MCMArt = {
    canvas: render, url: url,
    svg: function (key, label) { return '<img src="' + url(key, 420) + '" alt="' + (label || 'Maine Coon kitten portrait') + '" width="420" height="420" decoding="async">'; },
    hydrate: function (root) {
      var els = [].slice.call((root || document).querySelectorAll('[data-cat]:not([data-done])'));
      els.forEach(function (el, i) {
        el.dataset.done = 1;
        var go = function () { var s = +el.dataset.size || 420; el.innerHTML = '<img src="' + url(el.dataset.cat, s) + '" alt="" width="' + s + '" height="' + s + '" decoding="async">'; };
        el.dataset.defer ? setTimeout(go, 60 + i * 50) : go();
      });
    }
  };
})();
