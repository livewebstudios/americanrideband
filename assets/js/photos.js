/* American Ride Band | photos.js
   Draws the two photo grids on the Media page: Live photos from content/photos.json and
   With the fans from content/fans.json. The band edits both at /admin/. The HTML ships
   with the same photos, so if a file cannot load the page still shows a gallery. */
(function () {
  'use strict';
  var ARB = window.ARB || { path: function (p) { return p; } };
  if (!window.fetch) return;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // Phones show two photos across; wide ones span both. If one narrow photo would be
  // left alone in the last row, it spans both too, so the grid always ends flush.
  function wideFlags(photos) {
    var wide = photos.map(function (p) { return p.w / p.h > 1.2; });
    var narrow = wide.filter(function (w) { return !w; }).length;
    if (narrow % 2) wide[wide.lastIndexOf(false)] = true;
    return wide;
  }
  // Fan photos are all square, so only an odd one at the end spans both.
  function lastOdd(photos) {
    return photos.map(function (p, i) { return photos.length % 2 === 1 && i === photos.length - 1; });
  }

  function render(list, photos, o) {
    var wide = o.wide(photos);
    if (o.dense) list.style.gridAutoFlow = 'dense';
    list.innerHTML = photos.map(function (p, i) {
      var cap = String(p.caption || '').trim();
      var size = p.w && p.h ? ' width="' + Number(p.w) + '" height="' + Number(p.h) + '"' : '';
      // A full-width fan photo needs more than its small square on phones.
      var big = o.sizes && wide[i] && p.thumb && p.w ? ' srcset="' + esc(ARB.path(p.thumb)) + ' 520w, ' + esc(ARB.path(p.src)) + ' ' + Number(p.w) + 'w" sizes="' + o.sizes + '"' : '';
      return '<li' + (wide[i] ? ' class="wide"' : '') + '><button class="tile" type="button" data-full="' + esc(ARB.path(p.src)) + '"' +
        ' aria-label="Open ' + o.noun + ' ' + (i + 1) + ' of ' + photos.length + (cap ? ': ' + esc(cap) : '') + '">' +
        '<img src="' + esc(ARB.path(p.thumb || p.src)) + '"' + big + ' alt="' + o.alt + (cap ? ': ' + esc(cap) : o.altEnd) + '"' + size + ' loading="lazy"></button></li>';
    }).join('');
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }

  function load(selector, file, o) {
    var list = document.querySelector(selector);
    if (!list) return;
    fetch(ARB.path(file), { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        var photos = (d.photos || []).filter(function (p) { return p && p.src; });
        if (photos.length) render(list, photos, o);
      })
      .catch(function () { /* keep the photos already in the page */ });
  }

  load('[data-photos]', 'content/photos.json', { noun: 'photo', alt: 'American Ride', altEnd: ' Band', wide: wideFlags, dense: true });
  load('[data-fan-photos]', 'content/fans.json', { noun: 'fan photo', alt: 'American Ride fans', altEnd: '', wide: lastOdd, sizes: '(max-width:899px) 100vw, 14vw' });
})();
