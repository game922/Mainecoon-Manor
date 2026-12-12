/* kitten cards: homepage scrapbook portraits + /kittens/ catalogue */
(function () {
  var M = window.MCM, esc = M.esc;
  var LABEL = { available: 'Available', reserved: 'Reserved', soon: 'Coming soon', sold: 'Went home' };
  function palette(coat) {
    var c = (coat || '').toLowerCase();
    return /silver/.test(c) ? 'silver' : /red|ginger|orange/.test(c) ? 'red' : /black|smoke/.test(c) ? 'smoke' : /cream|white/.test(c) ? 'cream' : /blue|grey|gray/.test(c) ? 'blue' : 'tabby';
  }
  function image(k, index) {
    return k.photos && k.photos[index] ? '<img src="' + M.photo(k.photos[index]) + '" alt="' + esc(k.name) + ', Maine Coon kitten" loading="lazy" decoding="async">' : MCMArt.svg(palette(k.coat), 'Illustration of ' + k.name);
  }
  function card(k, i, scrapbook) {
    if (scrapbook) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'scrap-card reveal';
      b.style.setProperty('--scrap-turn', ([-3, 2, -1.5, 3, -2, 1.5][i % 6]) + 'deg');
      b.setAttribute('aria-label', 'View ' + k.name + ' and kitten details');
      b.innerHTML = '<span class="scrap-photo">' + image(k, 0) + '</span><span class="scrap-name">' + esc(k.name) + '</span>';
      b.addEventListener('click', function () { openDetails(k); });
      return b;
    }
    var a = document.createElement('a'); a.className = 'kcard reveal'; a.href = '/kitten/?id=' + k.id; a.style.setProperty('--dl', Math.min(i, 5) * .06 + 's');
    var img = k.photos && k.photos[0] ? image(k, 0) : MCMArt.svg(palette(k.coat), 'Illustration of ' + k.name);
    a.innerHTML = '<div class="kimg"><span class="badge ' + esc(k.status) + '">' + esc(LABEL[k.status] || k.status) + '</span>' + img + '</div><div class="kbody"><h3>' + esc(k.name) + '</h3><div class="meta">' + [k.sex, k.coat, k.age].filter(Boolean).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div><p>' + esc(k.description || '') + '</p><span class="more">Meet ' + esc(k.name) + ' &rarr;</span></div>';
    return a;
  }
  /* homepage list card: photo left, name / details / button right */
  function listCard(k, i) {
    var el = document.createElement('article'); el.className = 'lk reveal'; el.style.setProperty('--dl', Math.min(i, 5) * .06 + 's');
    var n = (k.photos || []).length, fresh = k.status === 'available' && k.updated && (Date.now() - Number(k.updated)) < 14 * 864e5;
    var cls = fresh ? 'new' : esc(k.status), txt = fresh ? 'Just updated' : (LABEL[k.status] || k.status || '');
    el.innerHTML = '<button class="lk-photo" type="button" aria-label="View ' + esc(k.name) + ' and kitten details"><span class="lk-badge ' + cls + '">' + esc(txt) + '</span>' + image(k, 0) +
      (n ? '<span class="lk-count">' + n + ' photo' + (n > 1 ? 's' : '') + '</span>' : '') + '</button>' +
      '<div class="lk-body"><h3>' + esc(k.name) + '</h3><p class="lk-meta">' + [k.sex, k.coat, k.age].filter(Boolean).map(esc).join(' &middot; ') + '</p><button class="lk-btn" type="button">View details</button></div>';
    el.addEventListener('click', function () { openDetails(k); });
    return el;
  }
  function empty(msg, sub) { return '<div class="empty"><h3>' + msg + '</h3><p style="margin:0">' + sub + '</p></div>'; }

  var modal;
  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement('div'); modal.className = 'kitten-pop'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', 'Kitten details');
    modal.innerHTML = '<div class="kitten-pop-backdrop" data-close></div><section class="kitten-pop-panel"><button class="kitten-pop-close" type="button" aria-label="Close" data-close>&times;</button><div class="kitten-pop-photo"><img class="kitten-pop-main" alt=""><div class="kitten-pop-thumbs"></div></div><div class="kitten-pop-info"><span class="eyebrow">Meet a little royal</span><h2 class="kitten-pop-name"></h2><span class="kitten-pop-status"></span><div class="kitten-pop-meta"></div><div class="kitten-pop-price"></div><p class="kitten-pop-description"></p><div class="kitten-pop-actions"><a class="btn line kitten-pop-full" href="#">Full profile</a><a class="btn kitten-pop-ask" href="/contact">Ask Lucy</a></div></div></section>';
    document.body.appendChild(modal);
    modal.addEventListener('click', function (e) { if (e.target.hasAttribute('data-close')) closeModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
    return modal;
  }
  function closeModal() { if (!modal) return; modal.classList.remove('open'); document.body.classList.remove('kitten-pop-open'); }
  function openDetails(k) {
    var el = ensureModal(), photos = k.photos || [], main = el.querySelector('.kitten-pop-main');
    main.src = photos.length ? M.photo(photos[0]) : ''; main.alt = k.name + ', Maine Coon kitten';
    if (!photos.length) { main.removeAttribute('src'); main.alt = 'No photo available'; }
    el.querySelector('.kitten-pop-name').textContent = k.name;
    var status = el.querySelector('.kitten-pop-status'); status.textContent = LABEL[k.status] || k.status || ''; status.className = 'kitten-pop-status status-' + (k.status || '');
    el.querySelector('.kitten-pop-meta').innerHTML = [k.sex, k.coat, k.age].filter(Boolean).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('');
    var price = k.price ? (/^\d[\d,.]*$/.test(k.price) ? '$' + Number(k.price.replace(/,/g, '')).toLocaleString() : k.price) : '';
    el.querySelector('.kitten-pop-price').textContent = price;
    el.querySelector('.kitten-pop-description').textContent = k.description || 'Ask Lucy to tell you more about this lovely kitten.';
    el.querySelector('.kitten-pop-full').href = '/kitten/?id=' + encodeURIComponent(k.id);
    el.querySelector('.kitten-pop-ask').href = '/contact?kitten=' + encodeURIComponent(k.name);
    var thumbs = el.querySelector('.kitten-pop-thumbs'); thumbs.innerHTML = '';
    photos.forEach(function (p, i) { var t = document.createElement('button'); t.type = 'button'; t.className = i ? '' : 'on'; t.setAttribute('aria-label', 'Show photo ' + (i + 1)); t.innerHTML = '<img src="' + M.photo(p) + '" alt="">'; t.addEventListener('click', function () { main.src = M.photo(p); thumbs.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === t); }); }); thumbs.appendChild(t); });
    el.classList.add('open'); document.body.classList.add('kitten-pop-open');
    el.querySelector('.kitten-pop-close').focus();
  }

  var feat = M.$('#featured'), grid = M.$('#kitten-grid'), all = [];
  if (!feat && !grid) return;
  M.api('kittens').then(function (j) {
    all = j.kittens || [];
    if (feat) {
      feat.innerHTML = '';
      /* the 10 most recently posted kittens (newest first); the full list lives on /kittens/ */
      var list = all.slice().sort(function (a, b) {
        var ac = Number(a.created || a.updated || 0), bc = Number(b.created || b.updated || 0);
        return bc - ac || (Number(b.id) || 0) - (Number(a.id) || 0);
      }).slice(0, 10);
      if (!list.length) feat.innerHTML = empty('New kittens are on the way', 'Chat with Lucy to hear about upcoming litters.');
      list.forEach(function (k, i) { feat.appendChild(listCard(k, i)); }); M.reveal(feat);
      var avail = all.filter(function (k) { return k.status === 'available'; }).length, sub = M.$('#feat-sub'), more = M.$('#see-all');
      if (sub && all.length) sub.textContent = (avail ? avail + ' available right now. ' : '') + 'Tap a kitten for full details.';
      if (more && all.length) more.innerHTML = 'See all ' + all.length + ' kittens &rarr;';
    }
    if (grid) draw('all');
  }).catch(function () {
    var m = empty('Kittens will appear here soon', 'Please check back shortly, or chat with Lucy.');
    if (feat) feat.innerHTML = m; if (grid) grid.innerHTML = m;
  });
  function draw(f) {
    grid.innerHTML = '';
    var list = all.filter(function (k) { return f === 'all' || k.status === f; });
    if (!list.length) grid.innerHTML = empty(all.length ? 'No kittens in this group right now' : 'New kittens are on the way', 'Chat with Lucy to hear about upcoming litters.');
    list.forEach(function (k, i) { grid.appendChild(card(k, i, false)); }); M.reveal(grid);
  }
  M.$$('[data-filter]').forEach(function (b) { b.addEventListener('click', function () { M.$$('[data-filter]').forEach(function (x) { x.classList.toggle('on', x === b); }); draw(b.dataset.filter); }); });
})();
