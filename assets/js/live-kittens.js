/* Three kittens, each playing its own moments from the real footage. */
(() => {
  const c = document.getElementById('live-kittens'), hint = document.getElementById('live-hint');
  if (!c || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const g = c.getContext('2d'), mq = matchMedia('(min-width:1000px) and (min-aspect-ratio:5/4)');
  const F = 30, Y = 210, H = 660; // feather and height, in video pixels
  const K = [
    { name: 'The brown tabby', x: 80, w: 635, head: 550, r: 15, front: [4.25, [[522,454],[591,449]]],
      right: { from: 4.25, to: [6.25, [[586,417]]] }, actions: [[.75, 4.25]] },
    { name: 'The silver tabby', x: 685, w: 290, head: 815, r: 12, front: [.5, [[780,424],[839,420]]],
      left: { from: .5, to: [1.5, [[766,421]]] }, right: { from: 4.5, to: [6.5, [[862,436],[902,449]]] }, actions: [[2.25, 3.25]] },
    { name: 'The cream kitten', x: 945, w: 575, head: 1140, r: 15, front: [.5, [[1045,438],[1105,442]]],
      left: { from: .5, to: [1.25, [[1029,451]]] }, actions: [[4.5, 5.9], [6, 8.75]] }
  ];
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const wide = new Image(), small = new Image();
  wide.src = '/assets/img/hero-v2-wide.webp'; small.src = '/assets/img/hero-v2-small.webp';
  const cats = K.map((k, i) => {
    const v = document.createElement('video');
    v.muted = v.playsInline = true; v.preload = 'auto'; v.src = '/assets/video/kittens-scrub.mp4';
    v.addEventListener('loadeddata', () => { v.play().then(() => v.pause()).catch(() => {}).finally(() => { v.currentTime = k.front[0]; }); }, { once: true });
    return { ...k, v, i, layer: canvas(k.w, H), prev: canvas(k.w, H), has: false, fade: 1, end: 0, n: 0, next: 2500 + i * 1800, glance: 0, until: 0, blink: 1500 + i * 900, side: null };
  });
  function mask(x, w) { // soften the edges so the three columns join invisibly
    for (const [x1, y1, size] of [[w, 0, w], [0, H, H]]) {
      const grad = x.createLinearGradient(0, 0, x1, y1), e = F / size;
      [[0, 0], [e, 1], [1 - e, 1], [1, 0]].forEach(([s, a]) => grad.addColorStop(s, `rgba(0,0,0,${a})`));
      x.globalCompositeOperation = 'destination-in'; x.fillStyle = grad; x.fillRect(0, 0, w, H);
    }
    x.globalCompositeOperation = 'source-over';
  }
  const lidCanvas = canvas(1, 1);
  let px = null, seen = -1e9;
  function jump(k, t) { // very short blend between two similar sitting poses
    const p = k.prev.getContext('2d');
    p.clearRect(0, 0, k.w, H); p.drawImage(k.layer, 0, 0);
    k.fade = 0; k.v.currentTime = t;
  }
  function act(k) {
    const [a, b] = k.actions[k.n++ % k.actions.length];
    k.end = b; k.side = null; jump(k, a);
    k.v.play().catch(() => { k.end = 0; });
  }
  function watch(k, now) {
    // time since this kitten last moved, so slow devices still turn at a natural speed
    const dt = Math.min(.25, (now - (k.t || now)) / 1000); k.t = now;
    const v = k.v, tracking = now - seen < 3000;
    if (!tracking && now > k.next) { // on its own: glance around or do something
      k.next = now + 4000 + Math.random() * 4000;
      if (Math.random() < .45) return act(k);
      k.glance = Math.random() < .5 ? -1 : 1; k.until = now + 2200;
    }
    let gaze = tracking ? Math.max(-1, Math.min(1, (px - k.head) / 450)) : now < k.until ? k.glance : 0;
    const amount = Math.abs(gaze) < .25 ? 0 : Math.abs(gaze) > .65 ? 1 : Math.abs(gaze);
    const want = amount ? (gaze < 0 ? k.left : k.right) || null : null;
    const cur = v.currentTime;
    let target = k.front[0];
    if (k.side && k.side !== want) { // turn back to the front first
      target = k.side.from;
      if (Math.abs(cur - target) < .06) k.side = null;
    } else if (want) {
      if (!k.side) { k.side = want; if (Math.abs(cur - want.from) > .06) return jump(k, want.from); }
      target = want.from + amount * (want.to[0] - want.from);
    } else if (Math.abs(cur - target) > 2.5) return jump(k, target);
    const step = Math.max(-dt * 1.3, Math.min(dt * 1.3, target - cur));
    if (Math.abs(step) > .012) v.currentTime = cur + step;
  }
  function blink(k, x, now) {
    if (now > k.blink + 240) k.blink = now + 1800 + Math.random() * 3200;
    const q = (now - k.blink) / 240;
    if (q <= 0 || q >= 1) return;
    const pose = [k.front, k.left && k.left.to, k.right && k.right.to].find(p => p && Math.abs(k.v.currentTime - p[0]) < .07);
    if (!pose) return;
    const lid = Math.min(1, Math.sin(q * Math.PI) * 1.35), r = k.r;
    for (const [ex, ey] of pose[1]) { // soft, almond-shaped lid made from the fur around each eye
      const rx = r * 1.3, ry = r * 1.12, S = Math.ceil(rx * 2) + 4, m = S / 2;
      const t = lidCanvas.getContext('2d'); lidCanvas.width = lidCanvas.height = S;
      t.drawImage(k.v, ex - m, ey - r * 2.15, S, r * 1.1, 0, m - ry, S, ry * 2);
      t.globalCompositeOperation = 'destination-in';
      t.setTransform(1, 0, 0, ry / rx, m, m);
      const soft = t.createRadialGradient(0, 0, 0, 0, 0, rx);
      soft.addColorStop(0, '#000'); soft.addColorStop(.7, '#000'); soft.addColorStop(1, 'transparent');
      t.fillStyle = soft; t.fillRect(-m, -S, S, S * 2);
      const cx = ex - k.x, cy = ey - Y, edge = cy - ry + 2 * ry * lid;
      x.save(); x.beginPath(); x.rect(cx - m, cy - m, S, edge - cy + m); x.clip();
      x.drawImage(lidCanvas, cx - m, cy - m); x.restore();
      const half = r * .85 * Math.sqrt(lid);
      x.strokeStyle = 'rgba(48,30,20,.65)'; x.lineWidth = 1.8; x.lineCap = 'round'; x.beginPath();
      x.moveTo(cx - half, edge - ry * .35); x.quadraticCurveTo(cx, edge - ry * .02, cx + half, edge - ry * .35); x.stroke();
    }
  }
  function draw(now) {
    requestAnimationFrame(draw);
    if (!small.complete || !wide.complete) return;
    const w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = w * d; c.height = h * d; }
    const big = mq.matches, scale = Math.max(c.width / (big ? 2450 : 1380), c.height / (big ? 1060 : 560));
    // ox, oy = where the video's top-left corner lands, in picture pixels
    const ox = big ? 850 : -110, oy = big ? 146 : -250;
    const left = big ? c.width - 2450 * scale : (c.width - 1380 * scale) / 2;
    const top = big ? c.height - 1060 * scale : 0;
    g.setTransform(scale, 0, 0, scale, left, top);
    g.drawImage(big ? wide : small, 0, 0);
    cats.forEach(k => {
      const v = k.v;
      if (!v.seeking && v.readyState >= 2) {
        if (!k.end) watch(k, now);
      }
      if (!v.seeking && v.readyState >= 2) {
        const x = k.layer.getContext('2d');
        x.clearRect(0, 0, k.w, H); x.drawImage(v, k.x, Y, k.w, H, 0, 0, k.w, H); if (!k.end) blink(k, x, now); mask(x, k.w);
        k.has = true; k.fade = Math.min(1, k.fade + .15);
        if (k.end && (v.currentTime >= k.end || v.ended)) { v.pause(); k.end = 0; k.next = now + 3000 + Math.random() * 4000; jump(k, k.front[0]); }
      }
      if (!k.has) return;
      g.globalAlpha = 1; if (k.fade < 1) g.drawImage(k.prev, k.x + ox, Y + oy);
      g.globalAlpha = k.fade; g.drawImage(k.layer, k.x + ox, Y + oy);
      g.globalAlpha = 1;
    });
  }
  function choose(i) { const k = cats[i]; if (!k || k.end) return; act(k); hint.textContent = k.name + ' says hello'; }
  function videoX(e) {
    const r = c.getBoundingClientRect(), big = mq.matches;
    const scale = Math.max(r.width / (big ? 2450 : 1380), r.height / (big ? 1060 : 560));
    const left = big ? r.width - 2450 * scale : (r.width - 1380 * scale) / 2;
    return (e.clientX - r.left - left) / scale - (big ? 850 : -110);
  }
  const hero = document.querySelector('.mh');
  hero.addEventListener('pointermove', e => { px = videoX(e); seen = performance.now(); });
  hero.addEventListener('pointerleave', () => { seen = -1e9; });
  c.addEventListener('pointerdown', e => { px = videoX(e); choose(px < 700 ? 0 : px < 960 ? 1 : 2); });
  c.addEventListener('keydown', e => choose(e.key - 1));
  requestAnimationFrame(draw);
})();
