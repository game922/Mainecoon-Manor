/* WebGL particle portrait: ~18k GPU particles swirl together into a Maine Coon face,
   breathe, tilt in 3D with the pointer and scatter around the cursor/finger.
   Source = the hero photo uploaded in the admin (background removed), else the built-in fur portrait. */
(function () {
  var cv = document.getElementById('portrait');
  if (!cv || !window.MCMArt) return;
  var stage = cv.parentElement, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SAMPLE = 640, gl = null, prog = null, buf = null, count = 0, U = {}, A = {}, src = null;
  var W = 0, H = 0, S = 0, dpr = 1, visible = true, running = false, t0 = 0, asmStart = 0;
  var ptr = { x: 9, y: 9, tx: 9, ty: 9, on: false }, tilt = { x: 0, y: 0, tx: 0, ty: 0 }, lastMove = 0;

  var VS = 'precision highp float;attribute vec2 aHome;attribute vec3 aCol;attribute vec4 aM;' +
    'uniform float uT,uAsm,uS,uPx,uPR;uniform vec2 uRes,uPtr,uTilt;varying vec3 vC;varying float vA;' +
    'void main(){float sd=aM.z,dl=aM.w;float t=clamp((uAsm-dl)/1.1,0.,1.);float e=1.-pow(1.-t,3.);' +
    'float ang=sd*37.;vec2 st=vec2(cos(ang),sin(ang))*(1.5+sd*1.6);vec2 p=mix(st,aHome,e);' +
    'float rot=(1.-e)*(2.2+sd*2.);float cs=cos(rot),sn=sin(rot);p=vec2(p.x*cs-p.y*sn,p.x*sn+p.y*cs);' +
    'p+=.011*vec2(sin(uT*.8+sd*41.),cos(uT*.7+sd*57.))*e;p*=1.+.012*sin(uT*.9);' +
    'vec2 dv=p-uPtr;float d=length(dv);float f=smoothstep(uPR,0.,d);float push=f*f;' +
    'p+=dv/(d+1e-3)*push*.26+vec2(-dv.y,dv.x)/(d+.08)*f*.05;' +
    'float z=aM.x*.7+push*.25;float cy=cos(uTilt.x),sy=sin(uTilt.x);float cx=cos(uTilt.y),sx=sin(uTilt.y);' +
    'float x1=p.x*cy+z*sy;float z1=-p.x*sy+z*cy;float y1=p.y*cx-z1*sx;float z2=p.y*sx+z1*cx;' +
    'float pr=1./(1.-z2*.38);vec2 q=vec2(x1,y1)*pr;' +
    'gl_Position=vec4(q.x*uS/(uRes.x*.5),q.y*uS/(uRes.y*.5),0.,1.);' +
    'float tw=step(.99,fract(sd*91.7))*(.5+.5*sin(uT*3.+sd*30.));' +
    'gl_PointSize=aM.y*uPx*pr*(1.+tw*1.6+push*.5);' +
    'vC=aCol*(.82+z2*.35)+vec3(tw*.55)+vec3(push*.18,push*.1,0.);vA=smoothstep(0.,.2,t)*.94;}';
  var FS = 'precision mediump float;varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);' +
    'float a=smoothstep(.5,.12,d);gl_FragColor=vec4(vC,a*vA);}';

  function sh(type, s) { var o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function initGL() {
    gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' }) || cv.getContext('experimental-webgl');
    if (!gl) return false;
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(prog);
    ['uT', 'uAsm', 'uS', 'uPx', 'uPR', 'uRes', 'uPtr', 'uTilt'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    ['aHome', 'aCol', 'aM'].forEach(function (n) { A[n] = gl.getAttribLocation(prog, n); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    return true;
  }
  function sstep(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  /* ---- source image -> particles ---- */
  function fromImage(img) {
    var c = document.createElement('canvas'); c.width = c.height = SAMPLE; var o = c.getContext('2d', { willReadFrequently: true });
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, m = Math.min(w, h);
    o.drawImage(img, (w - m) / 2, (h - m) * .38, m, m, 0, 0, SAMPLE, SAMPLE);
    var d = o.getImageData(0, 0, SAMPLE, SAMPLE), px = d.data, k, i, n = SAMPLE;
    var hasA = false; for (k = 0; k < 8; k++) { if (px[k * 4 * 3 + 3] < 200 || px[((n - 1) * n + k * 3) * 4 + 3] < 200) hasA = true; }
    if (!hasA) {
      var cs = [[0, 0], [n - 12, 0], [0, n - 12], [n - 12, n - 12]], r = 0, g = 0, b = 0, q = 0;
      cs.forEach(function (p) { for (var y = 0; y < 12; y++) for (var x = 0; x < 12; x++) { var j = ((p[1] + y) * n + p[0] + x) * 4; r += px[j]; g += px[j + 1]; b += px[j + 2]; q++; } });
      r /= q; g /= q; b /= q;
      for (i = 0; i < n * n; i++) {
        var j2 = i * 4, dist = Math.sqrt(Math.pow(px[j2] - r, 2) + Math.pow(px[j2 + 1] - g, 2) + Math.pow(px[j2 + 2] - b, 2));
        var x2 = (i % n) / n * 2 - 1, y2 = (i / n | 0) / n * 2 - 1, rad = Math.sqrt(x2 * x2 + y2 * y2);
        px[j2 + 3] = 255 * sstep(26, 72, dist) * (1 - sstep(.78, 1.02, rad));
      }
    }
    return { data: px, n: n };
  }
  function build() {
    if (!src || !gl) return;
    var px = src.data, n = src.n, N = (W < 620 || H < 380) ? 34000 : 72000, valid = 0, i;
    for (i = 3; i < px.length; i += 4) if (px[i] > 40) valid++;
    var prob = Math.min(1, N / Math.max(1, valid)), home = [], col = [], mm = [];
    var rnd = (function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(7);
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var j = (y * n + x) * 4, al = px[j + 3] / 255; var r = px[j] / 255, g = px[j + 1] / 255, b = px[j + 2] / 255, lum = .3 * r + .59 * g + .11 * b;
      if (al < .16 || rnd() > prob * (.5 + al * .5) * (lum < .3 ? 2.6 : 1)) continue;
      var u = (x + rnd()) / n * 2 - 1, v = -((y + rnd()) / n * 2 - 1), rad = Math.sqrt(u * u + v * v);
      // lift shadows a little so the face stays readable on a dark stage, add warmth
      var lift = .1 + .95 * Math.pow(lum, .8) / Math.max(lum, .05) * lum; var bo = 1.12;
      var sat = 1.35, cr = lum + (r - lum) * sat, cg = lum + (g - lum) * sat, cb = lum + (b - lum) * sat, ct = function (c) { c = Math.max(0, Math.min(1, c)); return Math.min(1, Math.pow(c, .8) * 1.12 + .02); }, ey = Math.max(r, g, b) - Math.min(r, g, b) > .38 && r > .5 ? 1 : 0;
      if (ey) { cr = Math.min(1, cr * 1.25); cg = Math.min(1, cg * 1.25); cb *= 1.1; }
      var rim = al < .75 ? (1 - al / .75) * .4 : 0;
      col.push(ct(cr) * (1 - rim) + rim, ct(cg) * (1 - rim) + rim * .72, ct(cb) * (1 - rim) + rim * .4);
      home.push(u * .98, v * .98);
      mm.push((lum - .45) * .9 + (1 - rad) * .45, (.75 + rnd() * .75) * (ey ? 1.35 : 1), rnd(), rnd() * .55 + rad * .25);
    }
    count = home.length / 2;
    var f = new Float32Array(count * 9);
    for (i = 0; i < count; i++) { f[i * 9] = home[i * 2]; f[i * 9 + 1] = home[i * 2 + 1]; f[i * 9 + 2] = col[i * 3]; f[i * 9 + 3] = col[i * 3 + 1]; f[i * 9 + 4] = col[i * 3 + 2]; f[i * 9 + 5] = mm[i * 4]; f[i * 9 + 6] = mm[i * 4 + 1]; f[i * 9 + 7] = mm[i * 4 + 2]; f[i * 9 + 8] = mm[i * 4 + 3]; }
    // layout: aHome(2) aCol(3) aM(4)
    if (!buf) buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW);
    var st = 9 * 4;
    gl.enableVertexAttribArray(A.aHome); gl.vertexAttribPointer(A.aHome, 2, gl.FLOAT, false, st, 0);
    gl.enableVertexAttribArray(A.aCol); gl.vertexAttribPointer(A.aCol, 3, gl.FLOAT, false, st, 8);
    gl.enableVertexAttribArray(A.aM); gl.vertexAttribPointer(A.aM, 4, gl.FLOAT, false, st, 20);
    asmStart = performance.now();
  }

  function resize() {
    var r = stage.getBoundingClientRect(); W = Math.max(160, r.width); H = Math.max(160, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, W < 620 ? 2 : 2); S = Math.min(W, H) * .5;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (gl) gl.viewport(0, 0, cv.width, cv.height);
  }

  function draw(now) {
    if (!gl || !count) return;
    var tt = (now - t0) / 1000, asm = reduce ? 3 : (now - asmStart) / 1000 * 0.9;
    var idle = now - lastMove > 2200;
    if (idle) { tilt.tx = Math.sin(tt * .45) * .13; tilt.ty = Math.sin(tt * .33 + 1) * .05; if (!ptr.on) { ptr.tx = 9; ptr.ty = 9; } }
    tilt.x += (tilt.tx - tilt.x) * .06; tilt.y += (tilt.ty - tilt.y) * .06;
    ptr.x += (ptr.tx - ptr.x) * .22; ptr.y += (ptr.ty - ptr.y) * .22;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.uT, tt); gl.uniform1f(U.uAsm, asm); gl.uniform1f(U.uS, S); gl.uniform1f(U.uPx, dpr * S * .0056 * 2);
    gl.uniform1f(U.uPR, W < 620 ? .5 : .42); gl.uniform2f(U.uRes, W, H); gl.uniform2f(U.uPtr, ptr.x, ptr.y); gl.uniform2f(U.uTilt, tilt.x, tilt.y);
    gl.drawArrays(gl.POINTS, 0, count);
    if (!cv.classList.contains('ready')) cv.classList.add('ready');
  }
  function loop(now) { if (!running) return; draw(now); if (visible && !document.hidden) requestAnimationFrame(loop); else running = false; }
  function start() { if (running || reduce) return; running = true; requestAnimationFrame(loop); }

  function toUnits(e) { var r = stage.getBoundingClientRect(), cx = e.touches ? e.touches[0].clientX : e.clientX, cy = e.touches ? e.touches[0].clientY : e.clientY; var u = ((cx - r.left) / r.width - .5) * 2 * (W / (S * 2)) , v = -((cy - r.top) / r.height - .5) * 2 * (H / (S * 2)); return [u, v, ((cx - r.left) / r.width - .5) * 2, ((cy - r.top) / r.height - .5) * 2]; }
  function move(e) { var p = toUnits(e); ptr.tx = p[0]; ptr.ty = p[1]; ptr.on = true; tilt.tx = p[2] * .42; tilt.ty = p[3] * .26; lastMove = performance.now(); if (reduce) draw(performance.now()); }
  function leave() { ptr.on = false; ptr.tx = 9; ptr.ty = 9; }
  stage.addEventListener('pointermove', move); stage.addEventListener('pointerdown', move); stage.addEventListener('pointerleave', leave); stage.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') setTimeout(leave, 350); });
  stage.addEventListener('pointercancel', leave);

  /* ---- 2D fallback (no WebGL) ---- */
  function fallback() {
    var c2 = cv.getContext('2d'); if (!c2) return; resize(); var s = Math.min(W, H);
    var a = MCMArt.canvas('hero', 900); c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.drawImage(a, (W - s) / 2, (H - s) / 2, s, s); cv.classList.add('ready');
  }

  function init(img) {
    try {
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); running = false; }, false);
      cv.addEventListener('webglcontextrestored', function () { initGL(); build(); start(); }, false);
      if (!initGL()) throw new Error('nogl');
      resize(); src = fromImage(img); build(); t0 = performance.now();
      if (reduce) draw(performance.now()); else start();
      if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) start(); }).observe(stage);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
      var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { var ow = W; resize(); if (Math.abs(ow - W) > 40 || !count) build(); if (reduce) draw(performance.now()); }, 150); });
    } catch (e) { console.warn('particle portrait fallback', e); fallback(); }
  }

  function builtIn() { var c = MCMArt.canvas('hero', 900); return c; }
  function go() {
    var done = false, use = function (img) { if (done) return; done = true; init(img); };
    var s = window.MCM && MCM.settings ? MCM.settings() : Promise.resolve({});
    var t = setTimeout(function () { use(builtIn()); }, 1500);
    s.then(function (set) {
      clearTimeout(t);
      if (done) return;
      if (set && set.hero_photo) { var im = new Image(); im.onload = function () { use(im); }; im.onerror = function () { use(builtIn()); }; im.src = '/api/photos/' + set.hero_photo; }
      else use(builtIn());
    }).catch(function () { use(builtIn()); });
  }
  go();
})();
