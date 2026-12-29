/* American Ride Band | motion.js
   Calm motion with vendored GSAP + ScrollTrigger + Lenis. No pinning, no scroll-jacking.
   Only transform and opacity animate. Reduced motion: nothing runs, everything is visible. */
(function () {
  'use strict';
  var html = document.documentElement;
  var ARB = window.ARB || {};
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.gsap) {
    html.classList.remove('motion-on');
    return;
  }
  window.ARB_MOTION = true;
  html.classList.add('motion-on');
  var gsap = window.gsap;
  if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);
  var ST = window.ScrollTrigger;

  /* ---------- Lenis smooth scroll (mouse wheel only) ----------
     Not started on phones and touch tablets: scrolling and #anchor links are native there,
     and scroll-padding-top in site.css keeps the target below the sticky nav. */
  if (window.Lenis && !ARB.light) {
    var lenis = new window.Lenis({ lerp: 0.12, smoothWheel: true });
    ARB.lenis = lenis;
    if (ST) lenis.on('scroll', ST.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a || a.getAttribute('href').length < 2) return;
      var target = document.querySelector(a.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -80 });
      history.pushState(null, '', a.getAttribute('href'));
      setTimeout(function () { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }, 700);
    });
  }

  /* ---------- Home hero entrance ---------- */
  var heroIn = document.querySelectorAll('[data-hero-in]');
  if (heroIn.length) {
    var tl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.15 });
    // The logo is the LCP element: it rises and settles but is never hidden.
    tl.fromTo(heroIn[0], { y: 46, scale: 0.96 }, { y: 0, scale: 1, duration: 0.9 })
      .fromTo(heroIn[1], { opacity: 0, scaleX: 0.2 }, { opacity: 1, scaleX: 1, duration: 0.8, ease: 'expo.out' }, '-=0.5')
      .fromTo([].slice.call(heroIn, 2), { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.12 }, '-=0.3');
  }

  /* ---------- Scroll reveals ---------- */
  function setupReveals() {
    var fresh = [].slice.call(document.querySelectorAll('[data-reveal]:not([data-rv])'));
    if (!fresh.length || !ST) {
      fresh.forEach(function (el) { el.style.opacity = 1; el.style.transform = 'none'; });
      return;
    }
    fresh.forEach(function (el) { el.setAttribute('data-rv', ''); });
    var plain = fresh.filter(function (el) { var k = el.getAttribute('data-reveal'); return k !== 'plaque' && k !== 'tilt'; });
    var plaques = fresh.filter(function (el) { return el.getAttribute('data-reveal') === 'plaque'; });
    var tilts = fresh.filter(function (el) { return el.getAttribute('data-reveal') === 'tilt'; });
    if (plain.length) ST.batch(plain, {
      start: 'top 90%', once: true,
      onEnter: function (batch) { gsap.to(batch, { opacity: 1, y: 0, duration: 0.8, stagger: 0.06, ease: 'power3.out', overwrite: true }); }
    });
    if (plaques.length) ST.batch(plaques, {
      start: 'top 92%', once: true,
      onEnter: function (batch) { gsap.to(batch, { opacity: 1, rotationX: 0, duration: 0.9, stagger: 0.06, ease: 'expo.out', transformPerspective: 600 }); }
    });
    tilts.forEach(function (el) {
      gsap.to(el, {
        opacity: 1, y: 0, rotation: el.classList.contains('shot') ? -1.6 : 0, duration: 0.9, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      });
    });
    ST.refresh();
  }

  /* ---------- Count up, once ---------- */
  function setupCounts() {
    document.querySelectorAll('[data-count]:not([data-ct])').forEach(function (el) {
      el.setAttribute('data-ct', '');
      ST.create({
        trigger: el, start: 'top 92%', once: true,
        onEnter: function () {
          var end = parseInt(el.textContent, 10) || 0;
          var o = { v: 0 };
          gsap.to(o, { v: end, duration: 1.4, ease: 'power2.out', onUpdate: function () { el.textContent = Math.round(o.v); } });
        }
      });
    });
  }

  /* ---------- Parallax and section layers ---------- */
  function setupLayers() {
    document.querySelectorAll('[data-parallax]').forEach(function (el) {
      gsap.fromTo(el, { yPercent: -4 }, { yPercent: 14, ease: 'none', scrollTrigger: { trigger: el.parentNode, start: 'top top', end: 'bottom top', scrub: true } });
    });
    document.querySelectorAll('[data-bg-flag] i').forEach(function (el) {
      gsap.fromTo(el, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: el.closest('section'), start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }

  /* ---------- Tour posters: slight 3D tilt toward the pointer, desktop only ---------- */
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  function setupTilt() {
    if (!fine) return;
    document.querySelectorAll('[data-tilt]:not([data-tl])').forEach(function (card) {
      card.setAttribute('data-tl', '');
      var rx = gsap.quickTo(card, 'rotationX', { duration: 0.5, ease: 'power3.out' });
      var ry = gsap.quickTo(card, 'rotationY', { duration: 0.5, ease: 'power3.out' });
      gsap.set(card, { transformPerspective: 900 });
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 8);
        rx(-((e.clientY - r.top) / r.height - 0.5) * 6);
      });
      card.addEventListener('pointerleave', function () { rx(0); ry(0); });
    });
  }

  function all() { setupReveals(); if (ST) setupCounts(); setupTilt(); }
  if (ST) setupLayers();
  all();
  window.addEventListener('arb:rendered', all);
  window.addEventListener('load', function () { if (ST) ST.refresh(); });
})();
