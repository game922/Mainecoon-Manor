/* Maine Coon Manor - shared behaviour (small and fast) */
(function () {
  var d = document, $ = function (s, r) { return (r || d).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || d).querySelectorAll(s)); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(path, opt) {
    opt = opt || {};
    return fetch('/api/' + path, opt).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || 'Request failed'); e.status = r.status; throw e; } return j; }); });
  }
  var settings = null;
  function loadSettings() {
    if (settings) return settings;
    settings = api('settings').then(function (j) { return j.settings || {}; }).catch(function () { return {}; });
    return settings;
  }
  window.MCM = { esc: esc, api: api, settings: loadSettings, photo: function (k) { return '/api/photos/' + k; }, $: $, $$: $$ };

  /* art placeholders */
  if (window.MCMArt) MCMArt.hydrate();

  /* nav */
  var b = d.body, burger = $('.burger'), hdr = $('.site-header');
  if (burger) burger.addEventListener('click', function () { var o = b.classList.toggle('menu-open'); burger.setAttribute('aria-expanded', o); });
  $$('.menu a').forEach(function (a) { a.addEventListener('click', function () { b.classList.remove('menu-open'); }); });
  var pg = b.getAttribute('data-p');
  $$('.menu a[data-p]').forEach(function (a) { if (a.dataset.p === pg) a.classList.add('active'); });

  /* scroll loop: header + story */
  var cine = $('.cine'), slides = cine ? $$('.cine-slide', cine) : [], dots = cine ? $$('.dots i', cine) : [], ci = $('.cine-in'), tick = false, vh = innerHeight;
  function frame() {
    tick = false;
    if (hdr) hdr.classList.toggle('solid', scrollY > 10);
    if (cine && !reduce) {
      var r = cine.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / (r.height - vh)));
      cine.style.setProperty('--p', p.toFixed(3));
      var i = Math.min(slides.length - 1, Math.floor(p * slides.length * .999));
      if (ci.dataset.i !== String(i)) { ci.dataset.i = i; slides.forEach(function (s, n) { s.classList.toggle('on', n === i); }); dots.forEach(function (s, n) { s.classList.toggle('on', n === i); }); }
    }
  }
  function req() { if (!tick) { tick = true; requestAnimationFrame(frame); } }
  addEventListener('scroll', req, { passive: true }); addEventListener('resize', function () { vh = innerHeight; req(); });
  frame();

  /* reveal */
  function reveal(root) {
    var els = $$('.reveal:not(.in)', root);
    if (!('IntersectionObserver' in window) || reduce) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { threshold: .1, rootMargin: '0px 0px -5% 0px' });
    els.forEach(function (e) { io.observe(e); });
  }
  window.MCM.reveal = reveal; reveal();

  /* hero depth (mouse only) */
  var hero = $('.hero');
  if (hero && fine && !reduce) {
    var raf = 0, tx = 0, ty = 0;
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - .5) * 2; ty = ((e.clientY - r.top) / r.height - .5) * 2;
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; hero.style.setProperty('--mx', tx.toFixed(3)); hero.style.setProperty('--my', ty.toFixed(3)); });
    });
  }

  /* contact info saved in the admin appears wherever it is needed */
  loadSettings().then(function (s) {
    var any = false;
    $$('[data-slot]').forEach(function (el) {
      var k = s[el.dataset.slot]; if (!k) return;
      el.classList.add('real'); el.dataset.done = 1; if (el.style.width) el.style.cssText = 'width:100%;height:100%';
      el.innerHTML = '<img src="/api/photos/' + k + '" alt="Maine Coon from Maine Coon Manor" loading="lazy" decoding="async">';
    });
    $$('[data-set]').forEach(function (el) {
      var v = s[el.dataset.set]; if (!v) return; any = true;
      var pre = el.dataset.pre || '', val = v;
      if (el.dataset.set === 'whatsapp') val = v.replace(/[^\d]/g, '');
      if (el.tagName === 'A') { el.href = pre + (el.dataset.set === 'instagram' || el.dataset.set === 'facebook' ? (/^https?:/.test(v) ? v : (el.dataset.set === 'instagram' ? 'https://instagram.com/' : 'https://facebook.com/') + v.replace(/^@/, '')) : val); }
      var t = $('.v', el) || el; if (!el.dataset.keep) t.textContent = v;
      var box = el.closest('[data-show]'); if (box) box.classList.remove('hidden');
    });
    $$('[data-fallback]').forEach(function (el) { el.classList.toggle('hidden', any); });
  });

  /* chat triggers */
  d.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('[data-chat]');
    if (c && window.MCMChat) { e.preventDefault(); MCMChat.open(c.getAttribute('data-chat') || ''); }
    var im = e.target.closest && e.target.closest('.rphoto img'), lb = $('.lightbox');
    if (im && lb) { lb.querySelector('img').src = im.src; lb.classList.add('open'); }
    if (e.target.closest && e.target.closest('.lightbox')) $('.lightbox').classList.remove('open');
  });
  $$('[data-year]').forEach(function (e) { e.textContent = new Date().getFullYear(); });
})();
