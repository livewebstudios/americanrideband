/* American Ride Band | media.js
   The demo player: our own skin driving the real SoundCloud iframe through the
   SoundCloud Widget API (https://w.soundcloud.com/player/api.js). This is the one
   runtime third-party script on the site.
   - The iframe is created when the card is within one screen of the viewport or gets
     focus, so it is READY before the tap (iPhone only plays inside the tap).
   - The iframe stays rendered (1px tall, clipped), never display:none.
   - If the API is blocked, errors, or is not READY within 4 seconds, the standard
     compact SoundCloud embed (166px) shows inside the same card. Never an empty box.
   - If a tap does not start playback within 3.5 seconds, the native embed is shown too.
   - No autoplay, ever. One sound at a time (see site.js). */
(function () {
  'use strict';
  var ARB = window.ARB || {};
  var players = document.querySelectorAll('[data-player]');
  if (!players.length) return;

  var apiPromise = null;
  function loadApi() {
    if (window.SC && window.SC.Widget) return Promise.resolve();
    if (apiPromise) return apiPromise;
    apiPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://w.soundcloud.com/player/api.js';
      s.async = true;
      s.onload = function () { (window.SC && window.SC.Widget) ? resolve() : reject(new Error('sc')); };
      s.onerror = function () { reject(new Error('sc')); };
      document.head.appendChild(s);
    });
    return apiPromise;
  }
  function fmt(ms) {
    if (!isFinite(ms) || ms < 0) return '-:--';
    var s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  players.forEach(function (el) {
    var frameWrap = el.querySelector('[data-player-frame]');
    var btn = el.querySelector('[data-play]');
    var seek = el.querySelector('[data-seek]');
    var elapsed = el.querySelector('[data-elapsed]');
    var total = el.querySelector('[data-total]');
    var embed = el.getAttribute('data-embed');
    var iframe = null, widget = null, ready = false, failed = false, duration = 0, dragging = false, timer = null, startTimer = null, startPos = 0, moved = true, lastPos = 0;

    function setPlaying(on) {
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? 'Pause the demo' : 'Play the demo');
      el.classList.toggle('is-playing', on);
    }
    function setPos(ms) {
      var pct = duration ? Math.min(1, ms / duration) : 0;
      if (!dragging) seek.value = Math.round(pct * 1000);
      seek.style.setProperty('--p', (pct * 100).toFixed(2) + '%');
      elapsed.textContent = fmt(ms);
      seek.setAttribute('aria-valuetext', fmt(ms) + ' of ' + fmt(duration));
    }
    function fallback(force) {
      if ((ready && !force) || failed) return;
      failed = true;
      clearTimeout(timer);
      el.classList.remove('is-loading');
      el.classList.add('is-fallback');
      if (!iframe) makeFrame();
    }
    function makeFrame() {
      iframe = document.createElement('iframe');
      iframe.src = embed;
      iframe.title = 'American Ride Band demo on SoundCloud';
      iframe.allow = 'autoplay';
      iframe.setAttribute('scrolling', 'no');
      frameWrap.appendChild(iframe);
    }
    function init() {
      if (iframe) return;
      makeFrame();
      timer = setTimeout(fallback, 4000);
      loadApi().then(function () {
        if (failed) return;
        widget = window.SC.Widget(iframe);
        var E = window.SC.Widget.Events;
        widget.bind(E.READY, function () {
          if (failed) return;
          ready = true;
          clearTimeout(timer);
          el.classList.remove('is-loading');
          btn.disabled = false;
          seek.disabled = false;
          widget.getDuration(function (d) { duration = d || 0; total.textContent = fmt(duration); setPos(0); });
        });
        widget.bind(E.PLAY, function () {
          setPlaying(true);
          if (ARB.announce) ARB.announce(el);
          if (!duration) widget.getDuration(function (d) { duration = d || 0; total.textContent = fmt(duration); });
        });
        widget.bind(E.PAUSE, function () { setPlaying(false); });
        widget.bind(E.FINISH, function () { setPlaying(false); setPos(0); });
        widget.bind(E.PLAY_PROGRESS, function (e) {
          if (!e || typeof e.currentPosition !== 'number') return;
          lastPos = e.currentPosition;
          if (lastPos > startPos + 300) moved = true;
          setPos(lastPos);
        });
        if (E.ERROR) widget.bind(E.ERROR, function () { if (!ready) fallback(); });
      }, fallback);
    }

    // Create the iframe when the card is within one screen of the viewport, or on focus.
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) { io.disconnect(); init(); }
      }, { rootMargin: '100% 0px 100% 0px' });
      io.observe(el);
    } else {
      init();
    }
    el.addEventListener('focusin', init);
    el.addEventListener('pointerenter', init);

    btn.addEventListener('click', function () {
      if (!ready || !widget) return;
      var wasPlaying = el.classList.contains('is-playing');
      widget.toggle();
      // Safety net: if a tap does not start playback (some phones block cross-frame play),
      // show the native SoundCloud embed so the listener can press play inside it.
      if (!wasPlaying) {
        startPos = lastPos; moved = false;
        clearTimeout(startTimer);
        startTimer = setTimeout(function () {
          if (!moved) { try { widget.pause(); } catch (err) { /* ignore */ } setPlaying(false); fallback(true); }
        }, 3500);
      }
    });
    seek.addEventListener('input', function () {
      dragging = true;
      var ms = (seek.value / 1000) * duration;
      elapsed.textContent = fmt(ms);
      seek.style.setProperty('--p', (seek.value / 10).toFixed(1) + '%');
    });
    seek.addEventListener('change', function () {
      if (widget && duration) { lastPos = (seek.value / 1000) * duration; startPos = lastPos; widget.seekTo(lastPos); }
      dragging = false;
    });
    window.addEventListener('arb:sound', function (e) {
      if (e.detail && e.detail.source !== el && widget && ready) widget.pause();
    });
  });
})();
