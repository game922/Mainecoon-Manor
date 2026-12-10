/* reviews: home carousel (#rail) and full page (#reviews-grid) */
(function () {
  var M = window.MCM, esc = M.esc, rail = M.$('#rail'), grid = M.$('#reviews-grid');
  if (!rail && !grid) return;
  function card(r) {
    var a = document.createElement('figure'); a.className = 'rcard'; a.style.margin = 0;
    a.innerHTML = (r.photo ? '<div class="rphoto"><img src="' + M.photo(r.photo) + '" alt="' + esc(r.kitten_name || 'Kitten') + ' with ' + esc(r.owner_name) + '" loading="lazy" decoding="async"></div>' : '') +
      '<div class="rtext"><div class="stars" aria-hidden="true">&#9733;&#9733;&#9733;&#9733;&#9733;</div><blockquote>' + esc(r.quote) + '</blockquote><cite><b>' + esc(r.owner_name) + '</b>' + [r.kitten_name ? 'with ' + esc(r.kitten_name) : '', esc(r.detail || '')].filter(Boolean).join(' &middot; ') + '</cite></div>';
    return a;
  }
  M.api('reviews').then(function (j) {
    var list = j.reviews || [];
    if (rail) {
      var sec = rail.closest('section');
      if (!list.length) { M.$('#rev-empty', sec).classList.remove('hidden'); rail.classList.add('hidden'); var n = M.$('.rail-nav', sec); if (n) n.classList.add('hidden'); return; }
      list.forEach(function (r) { rail.appendChild(card(r)); });
      var nav = M.$$('.rail-nav button', sec);
      nav.forEach(function (b, i) { b.addEventListener('click', function () { var w = rail.firstChild.offsetWidth + 20; if (i === 0 && rail.scrollLeft < 5) rail.scrollTo({ left: rail.scrollWidth, behavior: 'smooth' }); else if (i === 1 && rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 5) rail.scrollTo({ left: 0, behavior: 'smooth' }); else rail.scrollBy({ left: i ? w : -w, behavior: 'smooth' }); }); });
    }
    if (grid) {
      if (!list.length) { M.$('#rev-empty').classList.remove('hidden'); return; }
      list.forEach(function (r, i) { var c = card(r); c.classList.add('reveal'); c.style.setProperty('--dl', Math.min(i, 5) * .06 + 's'); grid.appendChild(c); }); M.reveal(grid);
    }
  }).catch(function () { var e = M.$('#rev-empty'); if (e) e.classList.remove('hidden'); });
})();
