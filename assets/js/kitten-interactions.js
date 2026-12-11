/* Independent, lightweight kitten-card reactions for mouse, keyboard and touch. */
(function () {
  'use strict';
  var cards = Array.prototype.slice.call(document.querySelectorAll('.playful-kitten'));
  if (!cards.length) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches;

  cards.forEach(function (card, index) {
    card.style.setProperty('--card-delay', (index * 110) + 'ms');
  });

  if ('IntersectionObserver' in window && !reduce) {
    var reveal = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          reveal.unobserve(entry.target);
        }
      });
    }, { threshold: 0.16, rootMargin: '0px 0px -5% 0px' });
    cards.forEach(function (card) { reveal.observe(card); });
  } else {
    cards.forEach(function (card) { card.classList.add('is-visible'); });
  }

  cards.forEach(function (card) {
    if (fine && !reduce) {
      card.addEventListener('pointermove', function (event) {
        var rect = card.getBoundingClientRect();
        var x = (event.clientX - rect.left) / rect.width - 0.5;
        var y = (event.clientY - rect.top) / rect.height - 0.5;
        card.style.setProperty('--tilt-x', (-y * 3.5).toFixed(2) + 'deg');
        card.style.setProperty('--tilt-y', (x * 4.5).toFixed(2) + 'deg');
        card.style.setProperty('--pointer-x', x.toFixed(3));
        card.style.setProperty('--pointer-y', y.toFixed(3));
      });
      card.addEventListener('pointerleave', function () {
        card.style.setProperty('--tilt-x', '0deg');
        card.style.setProperty('--tilt-y', '0deg');
        card.style.setProperty('--pointer-x', '0');
        card.style.setProperty('--pointer-y', '0');
      });
    }

    card.addEventListener('click', function () {
      var active = card.classList.toggle('is-playful');
      card.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (active && !reduce) {
        window.setTimeout(function () {
          card.classList.remove('is-playful');
          card.setAttribute('aria-pressed', 'false');
        }, 1000);
      }
    });
  });
})();
