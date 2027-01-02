/* The band's easy admin: a start screen with three big buttons, and one green SAVE bar.
   It sits on top of Decap 3.1.2 and presses Decap's own buttons, so saving, login and
   validation are still Decap's. If Decap is ever upgraded, re-test this file: it finds
   Decap's parts by class name. Decap's own screens stay reachable if this file is removed. */
(function () {
  'use strict';
  var SCREENS = {
    tour: { hash: '#/collections/tour/entries/shows', title: 'TOUR DATES', button: 'ADD TOUR DATES', icon: '&#128197;' },
    photos: { hash: '#/collections/photos/entries/live', title: 'BAND PHOTOS', button: 'ADD BAND PHOTOS', icon: '&#127928;' },
    fans: { hash: '#/collections/fans/entries/fans', title: 'FAN PHOTOS', button: 'ADD FAN PHOTOS', icon: '&#128247;' }
  };
  var saving = false, saved = false, problem = '';

  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }
  function part(name) { return document.querySelector('#nc-root [class*="' + name + '"]'); }

  var home = el('<main id="ez-home" hidden><div class="ez-yay" role="status"></div><h1>What do you want to change?</h1>' +
    '<div class="ez-pickers">' + Object.keys(SCREENS).map(function (k) { var s = SCREENS[k]; return '<a href="' + s.hash + '"><span aria-hidden="true">' + s.icon + '</span>' + s.button + '</a>'; }).join('') + '</div>' +
    '<p>Stuck? Call Jon at <a href="tel:+17328019611">732-801-9611</a>.</p><p><a href="../" target="_blank" rel="noopener">See the website</a> <button type="button" data-out>Log out</button></p></main>');
  var top = el('<div id="ez-top" hidden><button type="button" data-back>&#8592; BACK</button><strong></strong></div>');
  var bar = el('<div id="ez-save" hidden><span role="status"></span><button type="button">SAVE</button></div>');
  var yay = home.querySelector('.ez-yay');
  var note = bar.querySelector('span'), btn = bar.querySelector('button');
  [home, top, bar].forEach(function (n) { document.body.appendChild(n); });

  // Open one of Decap's drop-down menus and press an item in it. Starts after the tap has
  // finished (a menu opened during the tap is closed by that same tap), and tries again if needed.
  function menu(find, label) {
    if (!find()) return false;
    var n = 0;
    (function step() {
      var item = [].slice.call(document.querySelectorAll('[role="menuitem"]')).filter(function (i) { return label.test(i.textContent); })[0];
      if (item) { item.click(); return; }
      if (n++ > 20) return;
      var opener = find();
      if (opener && opener.getAttribute('aria-expanded') !== 'true') setTimeout(function () { opener.click(); setTimeout(step, 60); }, 40);
      else setTimeout(step, 100);
    })();
    return true;
  }
  function publishButton() {
    var t = part('ToolbarContainer');
    return t && [].slice.call(t.querySelectorAll('[role="button"],button')).filter(function (b) { return /^publish$/i.test(b.textContent.trim()); })[0];
  }
  function unsaved() { return !!part('BackStatusChanged') || !!publishButton(); }

  function showMissing() {
    var red = [].slice.call(document.querySelectorAll('#nc-root li')).filter(function (n) { return n.offsetParent && !n.children.length && /required/i.test(n.textContent); })[0];
    if (red) red.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function toasts() { return [].slice.call(document.querySelectorAll('.Toastify__toast')); }

  function save() {
    var before = toasts(); // only messages that appear after this press count
    if (saving || !menu(publishButton, /publish now/i)) return;
    saving = true; problem = '';
    var tries = 0;
    var wait = setInterval(function () {
      tries++;
      var toast = toasts().filter(function (n) { return before.indexOf(n) < 0; }).map(function (n) { return n.textContent; }).join(' ');
      var t = part('ToolbarContainer');
      var working = t && /publishing/i.test(t.textContent);
      if (!unsaved() && !working) {
        // Back to the start screen. This also makes Decap load a fresh copy next time; without it,
        // "add, save, then remove the same thing" looks like no change and cannot be saved.
        saving = false; saved = true; clearInterval(wait); goBack();
      }
      else if (/missed a required|required field/i.test(toast)) { stop('Something is missing. Look for the red words above, fix it, then press SAVE again.'); showMissing(); }
      else if (/failed|error/i.test(toast)) { stop('It did not save. Check your internet and press SAVE again.'); }
      else if (tries > 480) { stop('This is taking too long. Check your internet and press SAVE again.'); }
      draw();
    }, 250);
    function stop(msg) { saving = false; problem = msg; clearInterval(wait); }
    draw();
  }

  function goBack() { location.hash = location.hash.replace(/\/entries\/.*$/, ''); }
  function put(node, text) { if (node.textContent !== text) node.textContent = text; }
  function draw() {
    var inside = !!part('AppMainContainer');
    var m = location.hash.match(/^#\/collections\/(\w+)\/entries\//);
    var screen = inside && m && SCREENS[m[1]];
    var start = inside && !screen && /^#\/(collections\/\w+\/?)?$/.test(location.hash);
    home.hidden = !start; top.hidden = !screen;
    document.body.classList.toggle('ez-room', !!screen);
    document.body.classList.toggle('ez-start', start);
    if (!screen) { bar.hidden = true; problem = ''; put(yay, start && saved ? 'Saved! Your website will change in about 1 minute.' : ''); return; }
    put(top.querySelector('strong'), screen.title);
    var dirty = unsaved();
    if (!saving) saved = false;
    if (!dirty) problem = '';
    bar.hidden = !(dirty || saving);
    bar.classList.toggle('is-bad', !!problem);
    btn.hidden = saving;
    put(note, saving ? 'Saving. Please wait...' : problem || 'Not on the website yet.');
  }

  btn.addEventListener('click', save);
  top.querySelector('[data-back]').addEventListener('click', goBack);
  home.querySelector('[data-out]').addEventListener('click', function () { menu(function () { return part('AvatarDropdownButton'); }, /log ?out/i); });
  // Decap offers to bring back half-finished work from last time. That can hide an empty
  // show in the list and block every save, so the band always starts from the real site.
  var ask = window.confirm;
  window.confirm = function (m) { return /local backup/i.test(m) ? false : ask.call(window, m); };

  // Removing a show cannot be undone on screen, so ask first.
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#nc-root [class*="ListItemTopBar"] button, #nc-root [class*="TopBarButton"]');
    if (b && b !== b.parentNode.firstElementChild && b === b.parentNode.lastElementChild && !window.confirm('Remove this show?')) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  window.addEventListener('hashchange', draw);
  setInterval(draw, 300);
})();
