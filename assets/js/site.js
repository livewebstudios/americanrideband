/* American Ride Band | site.js
   Nav, mobile menu, hero video, click-to-load YouTube, one-sound-at-a-time,
   lightbox, copy buttons, booking form. Vanilla JS, no dependencies. */
(function () {
  'use strict';
  var ARB = (window.ARB = window.ARB || {});
  var body = document.body;
  ARB.base = body.getAttribute('data-base') || './';
  ARB.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  ARB.saveData = !!(navigator.connection && navigator.connection.saveData);
  // Phones and touch tablets get the light version: still flag, still lights, native scroll. Matches the CSS block of the same query.
  ARB.light = window.matchMedia('(max-width: 899px), (pointer: coarse)').matches;
  // Prefix a data-driven path with the page base. Decap stores "/assets/x.jpg": strip the slash first.
  ARB.path = function (p) {
    if (!p) return '';
    if (/^(https?:)?\/\//.test(p)) return p;
    return ARB.base + String(p).replace(/^\/+/, '');
  };

  /* ---------- year ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- nav: solid + smaller after 80px ---------- */
  var nav = document.querySelector('[data-nav]');
  if (nav) {
    var ticking = false;
    var setNav = function () { nav.classList.toggle('is-scrolled', window.scrollY > 80); ticking = false; };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(setNav); } }, { passive: true });
    setNav();
  }

  /* ---------- mobile menu ---------- */
  var menuBtn = document.querySelector('[data-menu-btn]');
  var menu = document.querySelector('[data-menu]');
  if (menuBtn && menu) {
    var mq = window.matchMedia('(min-width: 900px)');
    var setOpen = function (open) {
      menuBtn.setAttribute('aria-expanded', String(open));
      menu.classList.toggle('is-open', open);
      body.classList.toggle('menu-open', open);
      if (ARB.lenis) { open ? ARB.lenis.stop() : ARB.lenis.start(); }
      if (open) { var first = menu.querySelector('a'); if (first) first.focus(); }
    };
    menuBtn.addEventListener('click', function () { setOpen(menuBtn.getAttribute('aria-expanded') !== 'true'); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) { setOpen(false); menuBtn.focus(); }
      if (e.key === 'Tab' && menu.classList.contains('is-open') && !mq.matches) {
        var items = [menuBtn].concat([].slice.call(menu.querySelectorAll('a')));
        var i = items.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
        else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
      }
    });
    mq.addEventListener('change', function () { if (mq.matches) setOpen(false); });
  }

  /* ---------- one sound at a time ---------- */
  // Anything that starts playing announces itself; everyone else pauses.
  ARB.announce = function (source) { window.dispatchEvent(new CustomEvent('arb:sound', { detail: { source: source } })); };
  var ytFrames = [];
  window.addEventListener('arb:sound', function (e) {
    ytFrames.forEach(function (f) {
      if (f === e.detail.source) return;
      try { f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*'); } catch (err) { /* ignore */ }
    });
  });
  window.addEventListener('message', function (e) {
    if (!/youtube(-nocookie)?\.com$/.test((e.origin || '').replace(/^https?:\/\/(www\.)?/, ''))) return;
    var data; try { data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (err) { return; }
    if (!data || !data.info) return;
    if (data.info.playerState === 1) {
      var src = ytFrames.filter(function (f) { return f.contentWindow === e.source; })[0];
      ARB.announce(src || 'youtube');
    }
  });

  /* ---------- YouTube: thumbnail first, iframe on click ---------- */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-yt]');
    if (!btn) return;
    var id = btn.getAttribute('data-yt');
    var title = (btn.getAttribute('aria-label') || 'Video').replace(/^Play video: /, '');
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0&playsinline=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
    f.title = 'YouTube video: ' + title;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.addEventListener('load', function () {
      try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: id }), '*'); } catch (err) { /* ignore */ }
    });
    btn.replaceWith(f);
    ytFrames.push(f);
    ARB.announce(f);
    f.focus();
  });

  /* ---------- Hero video ---------- */
  var hv = document.querySelector('[data-hero-video]');
  if (hv) {
    if (ARB.reduced || ARB.saveData) {
      hv.remove(); // poster image only, no video request
    } else {
      var start = function () {
        var small = window.matchMedia('(max-width: 899px)').matches;
        hv.src = hv.getAttribute(small ? 'data-src-sm' : 'data-src-lg');
        hv.preload = 'auto';
        hv.addEventListener('playing', function () { hv.classList.add('is-playing'); }, { once: true });
        var p = hv.play(); if (p && p.catch) p.catch(function () { /* autoplay refused: poster stays */ });
        if ('IntersectionObserver' in window) {
          new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
              if (en.isIntersecting) { var q = hv.play(); if (q && q.catch) q.catch(function () {}); }
              else hv.pause();
            });
          }, { threshold: 0.05 }).observe(hv);
        }
      };
      if (document.readyState === 'complete') setTimeout(start, 150);
      else window.addEventListener('load', function () { setTimeout(start, 150); });
    }
  }

  /* ---------- Lightbox (keyboard accessible) ---------- */
  var lb, lbStage, lbImg, lbErr, lbCap, lbCount, lbItems = [], lbIndex = 0, lbReturn = null, lbReq = 0, lbNear = [];
  function buildLightbox() {
    lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'Image viewer');
    lb.innerHTML = '<div class="lb-top"><span data-lb-count></span><button class="lb-btn" type="button" data-lb-close>CLOSE</button></div>' +
      '<div class="lb-stage"><img alt="" data-lb-img><span class="lb-spin" aria-hidden="true"></span><p class="lb-err" role="status" data-lb-err></p></div>' +
      '<div class="lb-top"><p class="lb-cap" data-lb-cap></p><div class="lb-nav"><button class="lb-btn" type="button" data-lb-prev aria-label="Previous image">&#8592;</button><button class="lb-btn" type="button" data-lb-next aria-label="Next image">&#8594;</button></div></div>';
    document.body.appendChild(lb);
    lbStage = lb.querySelector('.lb-stage');
    lbImg = lb.querySelector('[data-lb-img]');
    lbErr = lb.querySelector('[data-lb-err]');
    lbCap = lb.querySelector('[data-lb-cap]');
    lbCount = lb.querySelector('[data-lb-count]');
    lb.querySelector('[data-lb-close]').addEventListener('click', closeLb);
    lb.querySelector('[data-lb-prev]').addEventListener('click', function () { showLb(lbIndex - 1); });
    lb.querySelector('[data-lb-next]').addEventListener('click', function () { showLb(lbIndex + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('lb-stage')) closeLb(); });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowRight') showLb(lbIndex + 1);
      else if (e.key === 'ArrowLeft') showLb(lbIndex - 1);
      else if (e.key === 'Tab') {
        var f = [].slice.call(lb.querySelectorAll('button')).filter(function (b) { return b.offsetParent !== null; });
        var i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
  }
  function lbState(state) { // 'loading', 'ready' or 'error'
    lbStage.classList.toggle('is-loading', state === 'loading');
    lbStage.classList.toggle('is-ready', state === 'ready');
    lbStage.setAttribute('aria-busy', String(state === 'loading'));
    lbErr.textContent = state === 'error' ? 'This photo did not load. Try the next one.' : '';
  }
  function preloadNear() {
    if (lbItems.length < 2) return;
    lbNear = [1, -1].map(function (d) {
      var im = new Image();
      im.src = lbItems[(lbIndex + d + lbItems.length) % lbItems.length].getAttribute('data-full');
      return im;
    });
  }
  function loadLb(src) {
    var req = ++lbReq; // a slower, older request must never replace a newer one
    var im = new Image();
    var settled = false;
    var done = function (ok) {
      if (settled || req !== lbReq) return;
      settled = true;
      if (ok) { lbImg.src = src; lbState('ready'); preloadNear(); }
      else lbState('error');
    };
    lbState('loading');
    im.onload = function () { done(true); };
    im.onerror = function () { done(false); };
    im.src = src;
    if (im.complete && im.naturalWidth) done(true); // already cached: no spinner flash
  }
  function showLb(i) {
    lbIndex = (i + lbItems.length) % lbItems.length;
    var it = lbItems[lbIndex];
    loadLb(it.getAttribute('data-full'));
    var inner = it.querySelector('img');
    lbImg.alt = inner ? inner.alt : '';
    lbCap.textContent = it.getAttribute('data-caption') || (inner ? inner.alt : '');
    lbCount.textContent = (lbIndex + 1) + ' / ' + lbItems.length;
    var multi = lbItems.length > 1;
    lb.querySelector('[data-lb-prev]').hidden = !multi;
    lb.querySelector('[data-lb-next]').hidden = !multi;
    lbCount.hidden = !multi;
  }
  function closeLb() {
    lbReq++; // cancel any pending swap
    lb.classList.remove('is-open');
    body.classList.remove('menu-open');
    if (ARB.lenis) ARB.lenis.start();
    if (lbReturn) lbReturn.focus();
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-full]');
    if (!t) return;
    e.preventDefault();
    if (!lb) buildLightbox();
    var group = t.closest('[data-gallery]');
    lbItems = group ? [].slice.call(group.querySelectorAll('[data-full]')) : [t];
    lbReturn = t;
    showLb(lbItems.indexOf(t));
    lb.classList.add('is-open');
    body.classList.add('menu-open');
    if (ARB.lenis) ARB.lenis.stop();
    lb.querySelector('[data-lb-close]').focus();
  });

  /* ---------- Copy buttons (EPK bios) ---------- */
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    var label = btn.textContent;
    btn.addEventListener('click', function () {
      var src = document.getElementById(btn.getAttribute('data-copy'));
      var text = [].slice.call(src.querySelectorAll('p')).map(function (p) { return p.textContent.trim(); }).join('\n\n');
      var done = function () {
        btn.textContent = 'COPIED';
        btn.setAttribute('data-copied', 'true');
        setTimeout(function () { btn.textContent = label; btn.removeAttribute('data-copied'); }, 2200);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
      else fallback();
      function fallback() {
        var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
        ta.className = 'sr-only'; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (err) { /* ignore */ }
        ta.remove();
      }
    });
  });

  /* ---------- Booking form (Formspree, inline success) ---------- */
  document.querySelectorAll('[data-form]').forEach(function (form) {
    var status = form.querySelector('[data-form-status]');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (/FORMSPREE_ID/.test(form.action)) {
        status.className = 'form-status form-err';
        status.textContent = 'The form is not connected yet. Please call Ed at 631-834-8583.';
        return;
      }
      var btn = form.querySelector('[type=submit]');
      btn.setAttribute('aria-disabled', 'true');
      status.className = 'form-status';
      status.textContent = 'Sending...';
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (r) {
          if (!r.ok) throw new Error('bad');
          var ok = document.createElement('p');
          ok.className = 'form-ok';
          ok.setAttribute('role', 'status');
          ok.setAttribute('tabindex', '-1');
          ok.textContent = 'Got it. One of us will call or write back soon.';
          form.replaceWith(ok);
          ok.focus();
        })
        .catch(function () {
          btn.removeAttribute('aria-disabled');
          status.className = 'form-status form-err';
          status.textContent = 'That did not go through. Please try again or call Ed at 631-834-8583.';
        });
    });
  });

  /* ---------- flag backgrounds: wave in the wind ----------
     Slices the flag into vertical strips; each strip rises, falls and catches
     light a beat after its neighbor, so a ripple travels across the flag.
     CSS transforms and opacity only. Skipped for reduced motion and on
     phones and touch tablets, where the plain CSS flag stays still. */
  if (!ARB.reduced && !ARB.light) {
    var STRIPS = 72;
    var flags = document.querySelectorAll('[data-bg-flag] i');
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.classList.toggle('is-paused', !en.isIntersecting); });
    }, { rootMargin: '100px' }) : null;
    flags.forEach(function (el) {
      var frag = document.createDocumentFragment();
      for (var k = 0; k < STRIPS; k++) {
        var b = document.createElement('b');
        b.style.left = (k * 100 / STRIPS) + '%';
        b.style.backgroundPosition = (k * 100 / (STRIPS - 1)) + '% 50%';
        b.style.setProperty('--k', k);
        frag.appendChild(b);
      }
      el.appendChild(frag);
      el.style.setProperty('--n', STRIPS);
      el.classList.add('is-waving');
      if (io) io.observe(el);
    });
  }
})();
