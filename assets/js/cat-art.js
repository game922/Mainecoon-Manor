/* Procedural Maine Coon portrait (SVG). Used for the particle portrait,
   kitten cards without a photo, and decorative art. */
(function () {
  var PAL = {
    hero:  {base:'#8a6a5a',base2:'#b08d78',stripe:'#4a3228',ear:'#ff9d8f',eye:'#2fd0bf',eye2:'#0e8f84',muzzle:'#dcb596',ruff:'#b98f74',nose:'#ff6b57',line:'#2c1d17',whisk:'#8d8fb5'},
    tabby: {base:'#8c6b57',base2:'#aa8972',stripe:'#3d2b23',ear:'#d9a3a7',eye:'#dcb55c',eye2:'#a67a2c',muzzle:'#efe1cf',ruff:'#b3a08e',nose:'#d58f95',line:'#2a1b16',whisk:'#ffffff'},
    silver:{base:'#8f8f98',base2:'#b8b8bf',stripe:'#3c3c44',ear:'#dba9ae',eye:'#a8c993',eye2:'#5f8a55',muzzle:'#f2efef',ruff:'#cdcdd2',nose:'#d994a0',line:'#2c2c33',whisk:'#ffffff'},
    red:   {base:'#c78857',base2:'#e0ad80',stripe:'#97582f',ear:'#e6aca8',eye:'#e2b457',eye2:'#b3822b',muzzle:'#fbeedd',ruff:'#ebc7a4',nose:'#dc8f8f',line:'#5a3320',whisk:'#ffffff'},
    smoke: {base:'#403a3d',base2:'#5f585b',stripe:'#1f1a1c',ear:'#b78389',eye:'#e3bc52',eye2:'#a9812a',muzzle:'#756d70',ruff:'#6d6669',nose:'#b97e86',line:'#120d0e',whisk:'#e9e3e3'},
    cream: {base:'#e8d6c1',base2:'#f6eadb',stripe:'#c9ad92',ear:'#e8b4b3',eye:'#dcb55c',eye2:'#a67a2c',muzzle:'#fff7ec',ruff:'#f4e8d9',nose:'#e0959a',line:'#7a5a48',whisk:'#ffffff'},
    blue:  {base:'#7b8591',base2:'#a3acb6',stripe:'#4a525c',ear:'#d7a7ae',eye:'#e2bb58',eye2:'#a9812a',muzzle:'#eff1f3',ruff:'#bcc3cb',nose:'#d9959e',line:'#2b3138',whisk:'#ffffff'}
  };
  var uid = 0;

  function ruffPoints(cx, cy, rx, ry, n) {
    var pts = [];
    for (var i = 0; i < n * 2; i++) {
      var a = (i / (n * 2)) * Math.PI * 2;
      var spike = i % 2 === 0 ? 1.07 : 0.95;
      var wob = 1 + Math.sin(i * 1.7) * 0.015;
      pts.push((cx + Math.cos(a) * rx * spike * wob).toFixed(1) + ',' + (cy + Math.sin(a) * ry * spike * wob).toFixed(1));
    }
    return pts.join(' ');
  }

  function catSVG(key, label) {
    var p = PAL[key] || PAL.tabby, id = 'cat' + (uid++);
    var ruff = ruffPoints(200, 262, 168, 116, 20);
    var mir = function (d) { return d; };
    return '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400" role="img" aria-label="' + (label || 'Maine Coon kitten portrait') + '">' +
      '<defs>' +
      '<radialGradient id="' + id + 'h" cx="50%" cy="38%" r="68%"><stop offset="0" stop-color="' + p.base2 + '"/><stop offset="1" stop-color="' + p.base + '"/></radialGradient>' +
      '<radialGradient id="' + id + 'e" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="' + p.eye + '"/><stop offset="1" stop-color="' + p.eye2 + '"/></radialGradient>' +
      '</defs>' +
      // mane / ruff
      '<polygon points="' + ruff + '" fill="' + p.ruff + '" stroke="' + p.ruff + '" stroke-width="10" stroke-linejoin="round"/>' +
      // ears + lynx tufts
      '<path d="M86,176 L72,40 L172,102 Z" fill="' + p.base + '" stroke="' + p.base + '" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="M314,176 L328,40 L228,102 Z" fill="' + p.base + '" stroke="' + p.base + '" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="M72,40 L62,6 L92,34 Z" fill="' + p.stripe + '" stroke="' + p.stripe + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M328,40 L338,6 L308,34 Z" fill="' + p.stripe + '" stroke="' + p.stripe + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M96,152 L88,74 L148,110 Z" fill="' + p.ear + '"/>' +
      '<path d="M304,152 L312,74 L252,110 Z" fill="' + p.ear + '"/>' +
      // head
      '<ellipse cx="200" cy="212" rx="138" ry="108" fill="url(#' + id + 'h)"/>' +
      '<ellipse cx="80" cy="244" rx="34" ry="40" fill="' + p.ruff + '" opacity=".92"/>' +
      '<ellipse cx="320" cy="244" rx="34" ry="40" fill="' + p.ruff + '" opacity=".92"/>' +
      // bib
      '<ellipse cx="200" cy="338" rx="76" ry="46" fill="' + p.muzzle + '" opacity=".95"/>' +
      // stripes
      '<g fill="none" stroke="' + p.stripe + '" stroke-width="7" stroke-linecap="round">' +
      '<path d="M200,108 L200,152"/><path d="M174,114 L180,150"/><path d="M226,114 L220,150"/>' +
      '<path d="M146,122 L152,146"/><path d="M254,122 L248,146"/>' +
      '<path d="M74,204 Q100,214 122,208"/><path d="M72,226 Q100,234 120,228"/>' +
      '<path d="M326,204 Q300,214 278,208"/><path d="M328,226 Q300,234 280,228"/></g>' +
      // muzzle
      '<ellipse cx="200" cy="268" rx="66" ry="44" fill="' + p.muzzle + '"/>' +
      '<circle cx="172" cy="270" r="27" fill="' + p.muzzle + '"/><circle cx="228" cy="270" r="27" fill="' + p.muzzle + '"/>' +
      // eyes
      '<path d="M106,204 Q142,174 180,206 Q146,238 106,204Z" fill="url(#' + id + 'e)" stroke="' + p.line + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M294,204 Q258,174 220,206 Q254,238 294,204Z" fill="url(#' + id + 'e)" stroke="' + p.line + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<ellipse cx="143" cy="207" rx="7.5" ry="15" fill="#1c1210"/><ellipse cx="257" cy="207" rx="7.5" ry="15" fill="#1c1210"/>' +
      '<circle cx="148" cy="200" r="4.5" fill="#fff"/><circle cx="262" cy="200" r="4.5" fill="#fff"/>' +
      '<circle cx="138" cy="214" r="2.2" fill="#fff" opacity=".75"/><circle cx="252" cy="214" r="2.2" fill="#fff" opacity=".75"/>' +
      // nose + mouth
      '<path d="M185,245 L215,245 L200,263 Z" fill="' + p.nose + '" stroke="' + p.nose + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M200,263 L200,276 M200,276 Q188,290 171,279 M200,276 Q212,290 229,279" fill="none" stroke="' + p.line + '" stroke-width="3.5" stroke-linecap="round"/>' +
      // whiskers
      '<g stroke="' + p.whisk + '" stroke-width="3" stroke-linecap="round" opacity=".92">' +
      '<path d="M148,270 L46,252"/><path d="M148,279 L38,282"/><path d="M152,288 L50,312"/>' +
      '<path d="M252,270 L354,252"/><path d="M252,279 L362,282"/><path d="M248,288 L350,312"/></g>' +
      '</svg>';
  }

  window.MCMArt = {
    PAL: PAL,
    svg: catSVG,
    dataURL: function (key) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(catSVG(key)); },
    // fill every [data-cat="key"] element with an inline portrait
    hydrate: function (root) {
      (root || document).querySelectorAll('[data-cat]').forEach(function (el) {
        if (el.dataset.done) return;
        el.innerHTML = catSVG(el.dataset.cat, el.getAttribute('data-label') || undefined);
        el.dataset.done = 1;
      });
    }
  };
})();
