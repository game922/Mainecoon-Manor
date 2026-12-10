/* Interactive particle portrait: thousands of particles assemble into a
   Maine Coon face, drift gently, and scatter away from the cursor/finger. */
(function () {
  var cv = document.getElementById('portrait');
  if (!cv || !window.MCMArt) return;
  var ctx = cv.getContext('2d');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  var W = 0, H = 0, S = 0, ox = 0, oy = 0, parts = [], img = null, running = false, visible = true;
  var mouse = { x: -9999, y: -9999 };
  var t0 = performance.now(), calm = 0;
  var SAMPLE = 360;

  function size() {
    var r = cv.parentElement.getBoundingClientRect();
    W = Math.max(200, r.width); H = Math.max(200, r.height);
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = Math.min(W, H) * 0.98; ox = (W - S) / 2; oy = (H - S) / 2;
    if (img) build();
  }

  function build() {
    var off = document.createElement('canvas'); off.width = off.height = SAMPLE;
    var o = off.getContext('2d', { willReadFrequently: true });
    o.drawImage(img, 0, 0, SAMPLE, SAMPLE);
    var data = o.getImageData(0, 0, SAMPLE, SAMPLE).data;
    var small = W < 520;
    var step = small ? 5 : 4;
    var k = S / SAMPLE, ps = Math.max(1.6, step * k * 0.92);
    parts = [];
    var cx = W / 2, cy = H / 2;
    for (var y = 0; y < SAMPLE; y += step) {
      for (var x = 0; x < SAMPLE; x += step) {
        var i = (y * SAMPLE + x) * 4;
        if (data[i + 3] < 140) continue;
        var hx = ox + (x + (Math.random() - .5) * step) * k, hy = oy + (y + (Math.random() - .5) * step) * k;
        var ang = Math.random() * Math.PI * 2, dist = Math.max(W, H) * (0.5 + Math.random() * 0.9);
        parts.push({
          hx: hx, hy: hy,
          x: cx + Math.cos(ang) * dist, y: cy + Math.sin(ang) * dist,
          vx: 0, vy: 0, s: ps * (0.8 + Math.random() * 0.5),
          c: 'rgb(' + data[i] + ',' + data[i + 1] + ',' + data[i + 2] + ')',
          d: Math.random() * 70 + Math.hypot(x - SAMPLE / 2, y - SAMPLE / 2) * 0.18,
          ph: Math.random() * 6.28
        });
      }
    }
    t0 = performance.now();
    if (reduce) { parts.forEach(function (p) { p.x = p.hx; p.y = p.hy; }); draw(0); }
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    var mv = 0, frame = (t - t0) / 16.67, R = Math.max(50, S * 0.14), R2 = R * R;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!reduce && frame > p.d) {
        var tx = p.hx, ty = p.hy;
        var dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) { var f = (1 - d2 / R2) * 5.2, d = Math.sqrt(d2) || 1; p.vx += dx / d * f; p.vy += dy / d * f; }
        p.vx += (tx - p.x) * 0.045; p.vy += (ty - p.y) * 0.045;
        p.vx *= 0.84; p.vy *= 0.84; p.x += p.vx; p.y += p.vy;
        mv += Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(tx - p.x) * .05;
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x, p.y, p.s, p.s);
    }
    ctx.globalAlpha = 1;
    return mv;
  }

  function loop(t) {
    if (!running) return;
    if (visible) {
      var mv = draw(t);
      if (frame_ok(t) && mv < parts.length * 0.02 && mouse.x < 0) { if (++calm > 40) { running = false; return; } } else calm = 0;
    }
    requestAnimationFrame(loop);
  }
  function frame_ok(t) { return (t - t0) > 2600; }
  function wake() { calm = 0; if (!running && img && !reduce) { running = true; requestAnimationFrame(loop); } }

  function pos(e) {
    wake();
    var r = cv.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  }
  var host = cv.parentElement;
  host.addEventListener('pointermove', pos, { passive: true });
  host.addEventListener('pointerdown', pos, { passive: true });
  host.addEventListener('pointerleave', function () { mouse.x = mouse.y = -9999; wake(); });
  host.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') mouse.x = mouse.y = -9999; });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(cv);
  }
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 150); });

  var im = new Image();
  im.onload = function () {
    img = im; size();
    if (!reduce && !running) { running = true; requestAnimationFrame(loop); }
    cv.classList.add('ready');
  };
  im.src = MCMArt.dataURL('hero');
})();
