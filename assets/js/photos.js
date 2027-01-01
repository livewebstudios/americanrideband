/* American Ride Band | photos.js
   Draws the Live photos grid on the Media page from content/photos.json, which the
   band edits at /admin/. The HTML ships with the same photos, so if the file cannot
   load the page still shows a gallery. */
(function () {
  'use strict';
  var ARB = window.ARB || { path: function (p) { return p; } };
  var list = document.querySelector('[data-photos]');
  if (!list || !window.fetch) return;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // Phones show two photos across; wide ones span both. If one narrow photo would be
  // left alone in the last row, it spans both too, so the grid always ends flush.
  function wideFlags(photos) {
    var wide = photos.map(function (p) { return p.w / p.h > 1.2; });
    var narrow = wide.filter(function (w) { return !w; }).length;
    if (narrow % 2) wide[wide.lastIndexOf(false)] = true;
    return wide;
  }

  function render(photos) {
    var wide = wideFlags(photos);
    list.style.gridAutoFlow = 'dense';
    list.innerHTML = photos.map(function (p, i) {
      var cap = String(p.caption || '').trim();
      var size = p.w && p.h ? ' width="' + Number(p.w) + '" height="' + Number(p.h) + '"' : '';
      return '<li' + (wide[i] ? ' class="wide"' : '') + '><button class="tile" type="button" data-full="' + esc(ARB.path(p.src)) + '"' +
        ' aria-label="Open photo ' + (i + 1) + ' of ' + photos.length + (cap ? ': ' + esc(cap) : '') + '">' +
        '<img src="' + esc(ARB.path(p.thumb || p.src)) + '" alt="' + (cap ? 'American Ride: ' + esc(cap) : 'American Ride Band') + '"' + size + ' loading="lazy"></button></li>';
    }).join('');
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }

  fetch(ARB.path('content/photos.json'), { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) {
      var photos = (d.photos || []).filter(function (p) { return p && p.src; });
      if (photos.length) render(photos);
    })
    .catch(function () { /* keep the photos already in the page */ });
})();
