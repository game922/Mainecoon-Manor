/* Maine Coon Manor — real-footage hero sequence.
   The supplied video is the only source of kitten movement. No image warping,
   synthetic body motion, or looping is applied. After the clip ends, hold its
   final frame briefly and allow a very small, whole-frame cursor response.
   Leaving the hero resets the sequence so re-entering the homepage replays it. */
(function () {
  'use strict';
  var hero = document.querySelector('.mh');
  var video = document.getElementById('hero-kittens');
  if (!hero || !video) return;

  var reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var visible = false;
  var pageVisible = !document.hidden;
  var started = false;
  var finished = false;
  var idleUntil = 0;
  var idleTimer = 0;
  var pointerFrame = 0;
  var pointerX = 0;
  var pointerY = 0;

  // A small whole-frame shift only: it never bends or animates kitten anatomy.
  function setRestingOffset(x, y) {
    video.style.setProperty('--rest-x', x.toFixed(2) + 'px');
    video.style.setProperty('--rest-y', y.toFixed(2) + 'px');
  }

  function clearRestingResponse() {
    idleUntil = 0;
    if (idleTimer) window.clearTimeout(idleTimer);
    idleTimer = 0;
    setRestingOffset(0, 0);
    hero.classList.remove('mh-resting');
  }

  function beginRestingMoment() {
    finished = true;
    hero.classList.add('mh-resting');
    idleUntil = Date.now() + 5000;
    // After the short interactive pause, settle perfectly still on the last frame.
    idleTimer = window.setTimeout(function () {
      idleUntil = 0;
      setRestingOffset(0, 0);
    }, 5000);
  }

  function resetSequence() {
    video.pause();
    try { video.currentTime = 0; } catch (e) {}
    started = false;
    finished = false;
    clearRestingResponse();
    video.classList.remove('is-ready');
  }

  function playSequence() {
    if (!visible || !pageVisible || reducedMotion || started) return;
    if (video.readyState < 2) return;
    started = true;
    finished = false;
    clearRestingResponse();
    try { video.currentTime = 0; } catch (e) {}
    var promise = video.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(function () { started = false; });
    }
  }

  video.addEventListener('loadeddata', function () {
    video.classList.add('is-ready');
    playSequence();
  });
  video.addEventListener('canplay', playSequence);
  video.addEventListener('playing', function () {
    video.classList.add('is-ready');
  });
  video.addEventListener('ended', function () {
    video.pause();
    beginRestingMoment();
  });
  video.addEventListener('error', function () {
    // The supplied poster remains visible if the original clip cannot be played.
    video.classList.add('is-ready');
  });

  function onPointerMove(event) {
    if (!finished || Date.now() > idleUntil || event.pointerType === 'touch') return;
    var rect = hero.getBoundingClientRect();
    var nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    var ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    pointerX = Math.max(-1, Math.min(1, nx));
    pointerY = Math.max(-1, Math.min(1, ny));
    if (pointerFrame) return;
    pointerFrame = requestAnimationFrame(function () {
      pointerFrame = 0;
      if (finished && Date.now() <= idleUntil) {
        setRestingOffset(pointerX * 3, pointerY * 2);
      }
    });
  }

  hero.addEventListener('pointermove', onPointerMove, { passive: true });
  hero.addEventListener('pointerleave', function () { setRestingOffset(0, 0); }, { passive: true });

  function onVisibilityChange() {
    pageVisible = !document.hidden;
    if (!pageVisible) {
      resetSequence();
    } else {
      playSequence();
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      var entry = entries[0];
      var nowVisible = !!(entry && entry.isIntersecting && entry.intersectionRatio >= 0.2);
      if (nowVisible && !visible) {
        visible = true;
        playSequence();
      } else if (!nowVisible && visible) {
        visible = false;
        resetSequence();
      }
    }, { threshold: [0, 0.2, 0.5] });
    observer.observe(hero);
  } else {
    visible = true;
    playSequence();
  }

  if (reducedMotion) {
    video.pause();
    video.removeAttribute('autoplay');
    video.classList.add('is-ready');
  }
})();
