/* Maine Coon Manor: "Our story" photo stack.
   Closed: three photos sit in a loose pile (and breathe a little, so it invites a tap).
   Tap / click: they deal out one after another and stand on their own.
   Open: every time the cursor passes over a photo it springs up a little and tilts toward the pointer.
         On touch, tap a photo to raise it (tap again to lower it).
   Idle for ~3.5 seconds (no pointer movement, taps or key presses): they slide back together into the pile.
   All movement is damped springs, so it stays fluid and never snaps. */
(function () {
  'use strict';
  var st = document.querySelector('.stack');
  if (!st) return;
  var cards = [].slice.call(st.querySelectorAll('.card3d'));
  if (cards.length < 3) return;

  var IDLE = 3500;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  var hint = st.querySelector('.ps-hint');

  function S(v) { return { x: v || 0, v: 0 }; }
  function spring(o, t, w, z, dt) { o.v += (w * w * (t - o.x) - 2 * z * w * o.v) * dt; o.x += o.v * dt; }

  var open = false, hov = -1, rais = -1, W = 0, G = null, vis = true, raf = 0, last = 0, idleT = 0, peek = S(0), Hs = S(0), over = false;
  var P = cards.map(function () {
    return { x: S(), y: S(), r: S(), s: S(1), l: S(), rx: S(), ry: S(), sh: S(), open: false, pend: 0, w: 10, z: .6, tx: 0, ty: 0 };
  });

  /* ---- layout: everything is derived from the stack's width ---- */
  function geo() {
    W = st.clientWidth || 320;
    var m = W < 640, cw, ch, Hc, pile, cs, hs, spread, Ho;
    if (m) {                                   /* phones: big pile, photos cascade down */
      cw = W * .62; ch = cw * 4 / 3; Hc = ch + .12 * W;
      pile = [
        { x: .035 * W + cw / 2, y: .09 * W + ch / 2, r: -8 },
        { x: W - .035 * W - cw / 2, y: ch / 2, r: 7 },
        { x: .18 * W + cw / 2, y: Hc - ch / 2, r: -2 }
      ];
      cs = W * .6; hs = cs * 4 / 3;
      spread = [
        { x: .035 * W + cs / 2, y: hs / 2, r: -4 },
        { x: W - .035 * W - cs / 2, y: hs, r: 3.5 },
        { x: .1 * W + cs / 2, y: hs * 1.52, r: -2 }
      ];
      Ho = hs * 2.02;
    } else {                                   /* laptops / tablets: big pile, photos fan out in one row */
      cw = W * .4; ch = cw * 4 / 3; Hc = ch + .09 * W;
      pile = [
        { x: .04 * W + cw / 2, y: .08 * W + ch / 2, r: -8 },
        { x: W - .04 * W - cw / 2, y: ch / 2, r: 7 },
        { x: W / 2, y: Hc - ch / 2, r: -2 }
      ];
      cs = W * .31; hs = cs * 4 / 3;
      spread = [
        { x: .17 * W, y: hs / 2 + .06 * W, r: -3 },
        { x: .5 * W, y: hs / 2 + .03 * W, r: 1.5 },
        { x: .83 * W, y: hs / 2 + .06 * W, r: 3 }
      ];
      Ho = hs + .12 * W;
    }
    G = { cw: cw, ch: ch, pile: pile, spread: spread, s: cs / cw, Hc: Hc, Ho: Ho };
    st.style.setProperty('--cw', cw.toFixed(1) + 'px');
  }
  function snap() {
    geo();
    P.forEach(function (p, i) {
      var g = open ? G.spread[i] : G.pile[i];
      p.open = open; p.x.x = g.x; p.y.x = g.y; p.r.x = g.r; p.s.x = open ? G.s : 1;
      p.x.v = p.y.v = p.r.v = p.s.v = 0;
    });
    Hs.x = open ? G.Ho : G.Hc; Hs.v = 0;
  }

  /* ---- state changes ---- */
  function toggle(o) {
    if (o === open) return;
    open = o;
    st.classList.toggle('is-open', o);
    st.setAttribute('aria-expanded', o ? 'true' : 'false');
    if (hint) hint.setAttribute('aria-expanded', o ? 'true' : 'false');
    var now = performance.now();
    P.forEach(function (p, i) { p.pend = now + (o ? i : 2 - i) * 75; });
    if (!o) { hov = -1; rais = -1; clearTimeout(idleT); } else resetIdle();
    if (reduce) { snap(); }
    run();
  }
  function resetIdle() {
    clearTimeout(idleT);
    if (open) idleT = setTimeout(function () { toggle(false); }, IDLE);
  }

  /* ---- which photo is the pointer on? Tested against each photo's resting rectangle (not the lifted one),
         so a rising photo never flickers, and it drops the moment the cursor leaves ---- */
  function pick(e) {
    var r = st.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    for (var i = 2; i >= 0; i--) {
      if (!P[i].open) continue;
      var g = G.spread[i], hw = G.cw * G.s / 2, hh = G.ch * G.s / 2, a = g.r * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a),
          dx = px - g.x, dy = py - g.y, lx = dx * c + dy * sn, ly = -dx * sn + dy * c;
      if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) return i;
    }
    return -1;
  }
  function hover(e) {
    if (!open) return;
    var i = pick(e);
    if (i !== hov) { hov = i; if (i >= 0 && !reduce) P[i].l.v += 2.6; }   /* a little extra spring each time the cursor arrives */
    if (hov >= 0) {
      var b = cards[hov].getBoundingClientRect();
      P[hov].tx = clamp((e.clientX - b.left) / b.width - .5, -.5, .5);
      P[hov].ty = clamp((e.clientY - b.top) / b.height - .5, -.5, .5);
    }
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---- events ---- */
  st.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') over = true; });
  st.addEventListener('pointerleave', function () { over = false; hov = -1; });
  st.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    over = true;
    if (open) { resetIdle(); hover(e); }
  });
  st.addEventListener('click', function (e) {
    if (!open) { toggle(true); return; }
    resetIdle();
    var c = e.target.closest && e.target.closest('.card3d'), i = c ? cards.indexOf(c) : -1;
    if (i < 0) return;
    if (e.pointerType === 'mouse' || (!coarse && e.detail > 0 && hov === i)) { P[i].l.v += 4; P[i].s.v += 1.2; }   /* click = a little hop */
    else rais = rais === i ? -1 : i;                                                                                /* touch = raise / lower */
  });
  st.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && open) toggle(false);
    else if (open) resetIdle();
  });
  st.addEventListener('focusin', function () { if (open) resetIdle(); });
  window.addEventListener('resize', function () { var o = G; geo(); if (!o || Math.abs(o.cw - G.cw) > 1) { snap(); run(); } });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) {
    vis = en[0].isIntersecting;
    if (vis) run(); else if (open) toggle(false);
  }).observe(st);

  /* ---- accessibility + hint text ---- */
  st.removeAttribute('aria-hidden');
  st.setAttribute('role', 'group'); st.setAttribute('aria-label', 'Photos from Maine Coon Manor'); st.setAttribute('aria-expanded', 'false');
  if (hint) hint.textContent = coarse ? 'Tap to open' : 'Click to open';

  /* ---- frame loop ---- */
  function frame(t) {
    raf = 0;
    var dt = Math.min(.033, (t - last) / 1000 || .016); last = t;
    var ts = t / 1000, now = performance.now(), n = 2, h = dt / n;
    P.forEach(function (p, i) {
      if (p.pend && now >= p.pend) { p.pend = 0; p.open = open; p.w = open ? 10.5 : 9; p.z = open ? .58 : .8; }
      var g = p.open ? G.spread[i] : G.pile[i], sc = p.open ? G.s : 1;
      var lifted = open && p.open && (hov === i || rais === i) ? 1 : 0;
      var tx = g.x, ty = g.y, tr = g.r;
      if (!p.open && !reduce) {                                  /* the pile breathes, and leans toward the pointer */
        ty += Math.sin(ts * 1.4 + i * 1.7) * 2.4; tr += Math.sin(ts * 1.1 + i * 2.3) * .55;
        var k = peek.x; tx += (i === 0 ? -9 : i === 1 ? 9 : 0) * k; ty -= (i === 2 ? 9 : 5) * k; tr += (i === 0 ? -2.5 : i === 1 ? 2.5 : 0) * k;
      }
      var ry = lifted && hov === i ? p.tx * 18 : 0, rx = lifted && hov === i ? -p.ty * 14 : 0;
      if (reduce) { p.x.x = tx; p.y.x = ty; p.r.x = tr; p.s.x = sc * (1 + .05 * lifted); p.l.x = lifted; p.rx.x = 0; p.ry.x = 0; p.sh.x = lifted; }
      else for (var s = 0; s < n; s++) {
        spring(p.x, tx, p.w, p.z, h); spring(p.y, ty, p.w, p.z, h); spring(p.r, tr, p.w * .9, p.z + .1, h);
        spring(p.s, sc * (1 + .06 * lifted), lifted ? 15 : 24, lifted ? .6 : .9, h);
        spring(p.l, lifted, lifted ? 15 : 24, lifted ? .55 : .9, h); spring(p.rx, rx, 14, .8, h); spring(p.ry, ry, 14, .8, h); spring(p.sh, lifted, 12, 1, h);
      }
      var el = cards[i], cw = G.cw, ch = G.ch;
      el.style.transform = 'translate3d(' + (p.x.x - cw / 2).toFixed(2) + 'px,' + (p.y.x - ch / 2 - p.l.x * 22).toFixed(2) + 'px,0) rotate(' + (p.r.x * (1 - .8 * clamp(p.l.x, 0, 1))).toFixed(3) + 'deg) scale(' + p.s.x.toFixed(4) + ') perspective(900px) rotateX(' + p.rx.x.toFixed(2) + 'deg) rotateY(' + p.ry.x.toFixed(2) + 'deg)';
      el.style.zIndex = p.l.x > .04 ? 9 : i + 1;
      el.style.setProperty('--el', clamp(p.l.x, 0, 1.3).toFixed(3));
      el.style.setProperty('--sh', clamp(p.sh.x, 0, 1).toFixed(3));
      el.style.setProperty('--sx', ((p.tx + .5) * 100).toFixed(1) + '%'); el.style.setProperty('--sy', ((p.ty + .5) * 100).toFixed(1) + '%');
    });
    spring(peek, open ? 0 : over ? 1 : 0, 12, .8, dt);
    if (reduce) Hs.x = open ? G.Ho : G.Hc; else { spring(Hs, open ? G.Ho : G.Hc, 9.5, .78, dt); }
    st.style.height = Hs.x.toFixed(1) + 'px';
    if (vis && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', run);

  st.classList.add('ps-on');
  snap(); run();
})();
