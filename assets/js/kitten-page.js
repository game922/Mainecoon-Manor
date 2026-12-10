/* single kitten page: /kitten/?id=N */
(function () {
  var M = window.MCM, esc = M.esc, box = M.$('#kd'); if (!box) return;
  var id = +new URLSearchParams(location.search).get('id');
  var LABEL = { available: 'Available', reserved: 'Reserved', soon: 'Coming soon', sold: 'Went home' };
  function palette(coat) { var c = (coat || '').toLowerCase(); return /silver/.test(c) ? 'silver' : /red|ginger|orange/.test(c) ? 'red' : /black|smoke/.test(c) ? 'smoke' : /cream|white/.test(c) ? 'cream' : /blue|grey|gray/.test(c) ? 'blue' : 'tabby'; }
  function fail(m) { box.innerHTML = '<div class="empty"><h3>' + m + '</h3><p><a class="btn violet" href="/kittens/">See all kittens</a></p></div>'; }
  if (!id) return fail('Kitten not found');
  M.api('kittens?id=' + id).then(function (j) {
    var k = j.kitten; document.title = k.name + ' | Maine Coon Manor';
    var slides = k.photos.length ? k.photos.map(function (p, i) { return '<div><img src="' + M.photo(p) + '" alt="' + esc(k.name) + ' photo ' + (i + 1) + '"' + (i ? ' loading="lazy"' : '') + '></div>'; }).join('') : '<div>' + MCMArt.svg(palette(k.coat), 'Illustration of ' + k.name) + '</div>';
    var thumbs = k.photos.length > 1 ? '<div class="thumbs">' + k.photos.map(function (p, i) { return '<button type="button" data-i="' + i + '" class="' + (i ? '' : 'on') + '" aria-label="Photo ' + (i + 1) + '"><img src="' + M.photo(p) + '" alt="" loading="lazy"></button>'; }).join('') + '</div>' : '';
    var price = k.price ? (/^\d[\d,.]*$/.test(k.price) ? '$' + Number(k.price.replace(/,/g, '')).toLocaleString() : k.price) : '';
    box.innerHTML = '<div><div class="gal"><span class="badge ' + esc(k.status) + '">' + esc(LABEL[k.status] || k.status) + '</span><div class="gal-track">' + slides + '</div></div>' + thumbs + '</div>' +
      '<div><span class="eyebrow">Maine Coon kitten</span><h1 style="font-size:clamp(2.2rem,5vw,3.6rem)">' + esc(k.name) + '</h1><div class="meta">' + [k.sex, k.coat, k.age].filter(Boolean).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>' +
      (price ? '<div class="price">' + esc(price) + '</div>' : '') + '<p class="lead">' + esc(k.description || 'Ask Lucy to tell you all about ' + k.name + '.') + '</p>' +
      '<div class="btns"><button class="btn" type="button" data-chat="Hi Lucy! I\'d love to know more about ' + esc(k.name) + '.">Ask about ' + esc(k.name) + '</button><a class="btn line" href="/kittens/">All kittens</a></div><div class="btns" id="kd-contact" style="margin-top:.8rem"></div></div>';
    var tr = M.$('.gal-track', box), th = M.$$('.thumbs button', box);
    th.forEach(function (b) { b.addEventListener('click', function () { tr.scrollTo({ left: tr.clientWidth * +b.dataset.i, behavior: 'smooth' }); }); });
    tr.addEventListener('scroll', function () { var i = Math.round(tr.scrollLeft / tr.clientWidth); th.forEach(function (b, n) { b.classList.toggle('on', n === i); }); }, { passive: true });
    M.settings().then(function (s) {
      var c = M.$('#kd-contact'), h = '';
      if (s.whatsapp) h += '<a class="btn line sm" href="https://wa.me/' + esc(s.whatsapp.replace(/[^\d]/g, '')) + '?text=' + encodeURIComponent('Hi Lucy! I\'m interested in ' + k.name) + '">WhatsApp</a>';
      if (s.phone) h += '<a class="btn line sm" href="tel:' + esc(s.phone) + '">Call</a>';
      if (s.email) h += '<a class="btn line sm" href="mailto:' + esc(s.email) + '?subject=' + encodeURIComponent('About ' + k.name) + '">Email</a>';
      c.innerHTML = h;
    });
  }).catch(function (e) { fail(e.status === 404 ? 'This kitten is no longer listed' : 'Could not load this kitten'); });
})();
