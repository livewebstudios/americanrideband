/* American Ride Band | shows.js
   Reads content/shows.json (edited by the band in Decap), sorts by date, and splits
   upcoming from past using today's date in America/New_York. A show counts as
   upcoming through the end of its own date and moves to Past shows the next day.
   Nobody has to order the list or move old shows. */
(function () {
  'use strict';
  var ARB = window.ARB || { path: function (p) { return p; } };
  var MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  var MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  var DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var FALLBACK = 'assets/img/art/poster-fallback.jpg';

  var homeRows = document.querySelector('[data-home-rows]');
  var nextBar = document.querySelector('[data-next-show]');
  var cards = document.querySelector('[data-upcoming-cards]');
  var past = document.querySelector('[data-past]');
  if (!homeRows && !nextBar && !cards && !past) return;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function todayNY() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  }
  function parts(iso) { var p = iso.split('-').map(Number); var d = new Date(p[0], p[1] - 1, p[2]); return { y: p[0], m: p[1] - 1, d: p[2], w: d.getDay() }; }
  function shortTime(t) { return String(t || '').replace(/:00(?=\s*[AP]M)/i, '').toUpperCase(); }
  function cityShort(c) { return String(c || '').replace(/\s+\d{5}(-\d{4})?\s*$/, ''); }
  function longDate(iso) { var p = parts(iso); return DAYS_LONG[p.w] + ', ' + MONTHS_LONG[p.m] + ' ' + p.d + ', ' + p.y; }
  function telHref(phone) { var n = String(phone || '').replace(/\D/g, ''); if (n.length === 10) n = '1' + n; return 'tel:+' + n; }
  function posterSrc(s) { return s.poster ? ARB.path(s.poster) : ARB.path(FALLBACK); }
  function posterAlt(s) { return s.poster ? 'Show poster: American Ride at ' + s.venue + ', ' + longDate(s.date) : 'American Ride, a tribute to Toby Keith'; }

  function plaque(s) {
    var p = parts(s.date);
    return '<div class="plaque" data-reveal="plaque" aria-hidden="true"><i>' + MONTHS[p.m] + '</i><b>' + p.d + '</b></div>';
  }
  function button(s, cls) {
    var label = s.link_label || 'Get tickets';
    var sr = '<span class="sr-only"> for ' + esc(s.venue) + ', ' + esc(longDate(s.date)) + '</span>';
    if (s.sold_out) return '<span class="btn btn--line ' + (cls || '') + '" aria-disabled="true">SOLD OUT' + sr + '</span>';
    if (/call/i.test(label) && s.phone) return '<a class="btn btn--line ' + (cls || '') + '" href="' + telHref(s.phone) + '">CALL FOR SEATS' + sr + '</a>';
    if (s.link_url) {
      var style = /ticket/i.test(label) ? 'btn--gold' : 'btn--line';
      return '<a class="btn ' + style + ' ' + (cls || '') + '" href="' + esc(s.link_url) + '" target="_blank" rel="noopener">' + esc(label.toUpperCase()) + sr + '</a>';
    }
    if (s.phone) return '<a class="btn btn--line ' + (cls || '') + '" href="' + telHref(s.phone) + '">CALL ' + esc(s.phone) + sr + '</a>';
    return '';
  }

  function renderNext(s) {
    if (!nextBar) return;
    if (!s) {
      nextBar.innerHTML = '<span class="next-tag">NEXT SHOW</span><p class="next-what">New dates are on the way</p><a class="btn btn--red btn--sm" href="' + ARB.path('tour/') + '#past">SEE PAST SHOWS</a>';
      return;
    }
    var p = parts(s.date);
    nextBar.innerHTML = '<span class="next-tag">NEXT SHOW</span>' +
      '<p class="next-what"><span class="sr-only">' + esc(longDate(s.date)) + '. </span><b aria-hidden="true">' + DAYS[p.w] + ', ' + MONTHS[p.m] + ' ' + p.d + '</b> · ' + esc(shortTime(s.time)) +
      ' <span>' + esc(s.venue) + ' · ' + esc(cityShort(s.city)) + '</span></p>' +
      button(s, 'btn--sm').replace('btn--gold', 'btn--red').replace('btn--line', 'btn--red');
  }

  function renderHomeRows(list) {
    if (!homeRows) return;
    var yearEl = document.querySelector('[data-tour-year]');
    if (!list.length) {
      homeRows.innerHTML = '<p class="empty-note">New dates are on the way. Follow us on <a href="https://www.facebook.com/american.ride.tribute" target="_blank" rel="noopener">Facebook</a> and <a href="https://www.instagram.com/american.ride.tribute" target="_blank" rel="noopener">Instagram</a> to hear first.</p>';
      if (yearEl) yearEl.textContent = '';
      return;
    }
    var five = list.slice(0, 5);
    var years = five.map(function (s) { return s.date.slice(0, 4); }).filter(function (y, i, a) { return a.indexOf(y) === i; });
    if (yearEl) yearEl.textContent = years.length === 1 ? years[0] + ' ' : '';
    homeRows.innerHTML = five.map(function (s) {
      var p = parts(s.date);
      var addr = [s.address, cityShort(s.city)].filter(Boolean).join(', ');
      var small = s.note ? String(s.note).split(/\.\s/)[0].replace(/\.$/, '') : 'Live in concert';
      return '<article class="row" data-reveal>' + plaque(s) +
        '<div><h3><span class="sr-only">' + esc(longDate(s.date)) + ': </span>' + esc(s.venue) + '</h3><p>' + esc(addr) + '</p></div>' +
        '<p class="row-time">' + DAYS[p.w] + ' · ' + esc(shortTime(s.time)) + '<small>' + esc(small) + '</small></p>' +
        button(s) + '</article>';
    }).join('');
  }

  function renderCards(list) {
    if (!cards) return;
    if (!list.length) {
      cards.innerHTML = '<p class="empty-note">New dates are on the way. Follow us on <a href="https://www.facebook.com/american.ride.tribute" target="_blank" rel="noopener">Facebook</a> and <a href="https://www.instagram.com/american.ride.tribute" target="_blank" rel="noopener">Instagram</a> to hear first.</p>';
      return;
    }
    cards.setAttribute('data-gallery', 'upcoming');
    cards.innerHTML = list.map(function (s) {
      var p = parts(s.date);
      var src = posterSrc(s);
      return '<article class="pcard" data-reveal data-tilt>' +
        '<button class="pcard-poster" type="button" data-full="' + esc(src) + '" data-caption="' + esc(s.venue + ', ' + longDate(s.date)) + '" aria-label="Open the full poster for ' + esc(s.venue) + '">' +
        '<img src="' + esc(src) + '" alt="' + esc(posterAlt(s)) + '" width="1200" height="1200" loading="lazy" data-poster>' +
        (s.sold_out ? '<span class="sold">SOLD OUT</span>' : '') + '</button>' +
        '<div class="pcard-body">' + plaque(s) +
        '<div><h3><span class="sr-only">' + esc(longDate(s.date)) + ': </span>' + esc(s.venue) + '</h3>' +
        '<p class="where">' + esc([s.address, s.city].filter(Boolean).join(', ')) + '</p>' +
        '<p class="when">' + DAYS[p.w] + ' · ' + esc(String(s.time || '').toUpperCase()) + '</p></div>' +
        (s.note ? '<p class="note">' + esc(s.note) + '</p>' : '') +
        button(s) + '</div></article>';
    }).join('');
  }

  function renderPast(list) {
    if (!past) return;
    if (!list.length) { past.innerHTML = '<p class="empty-note">Past shows will show up here.</p>'; return; }
    var byYear = {};
    list.forEach(function (s) { (byYear[s.date.slice(0, 4)] = byYear[s.date.slice(0, 4)] || []).push(s); });
    past.innerHTML = Object.keys(byYear).sort().reverse().map(function (y) {
      return '<div class="past-year"><h3>' + y + '</h3><ul class="past-list" role="list" data-gallery="past-' + y + '">' +
        byYear[y].map(function (s) {
          var p = parts(s.date);
          var src = posterSrc(s);
          var thumb = s.poster
            ? '<button class="past-thumb" type="button" data-full="' + esc(src) + '" data-caption="' + esc(s.venue + ', ' + longDate(s.date)) + '" aria-label="Open the poster for ' + esc(s.venue) + ', ' + esc(longDate(s.date)) + '"><img src="' + esc(src) + '" alt="' + esc(posterAlt(s)) + '" width="64" height="64" loading="lazy" data-poster></button>'
            : '<span class="past-thumb past-thumb--none"><img src="' + esc(src) + '" alt="" width="64" height="64" loading="lazy"></span>';
          return '<li class="past" data-reveal>' + thumb +
            '<div><b>' + esc(s.venue) + '</b><span>' + esc(cityShort(s.city)) + '</span></div>' +
            '<time datetime="' + s.date + '">' + MONTHS[p.m] + ' ' + p.d + '</time></li>';
        }).join('') + '</ul></div>';
    }).join('');
  }

  function isoWithZone(date, time) {
    var m = String(time || '').match(/(\d{1,2})(?::(\d{2}))?\s*([AP]M)/i);
    if (!m) return date;
    var h = Number(m[1]) % 12 + (/p/i.test(m[3]) ? 12 : 0);
    var p = parts(date);
    // US Eastern daylight time: second Sunday of March through first Sunday of November.
    var dstStart = new Date(p.y, 2, 8 + (7 - new Date(p.y, 2, 8).getDay()) % 7);
    var dstEnd = new Date(p.y, 10, 1 + (7 - new Date(p.y, 10, 1).getDay()) % 7);
    var d = new Date(p.y, p.m, p.d);
    var off = d >= dstStart && d < dstEnd ? '-04:00' : '-05:00';
    return date + 'T' + String(h).padStart(2, '0') + ':' + (m[2] || '00') + ':00' + off;
  }
  function addEventSchema(list) {
    if (!list.length) return;
    var abs = function (p) { try { return new URL(ARB.path(p), location.href).href; } catch (e) { return p; } };
    var events = list.map(function (s) {
      var city = String(s.city || '');
      var m = city.match(/^(.*?),\s*([A-Z]{2})\s*(\d{5})?/);
      var ev = {
        '@context': 'https://schema.org', '@type': 'MusicEvent',
        name: 'American Ride: A Tribute to Toby Keith',
        startDate: isoWithZone(s.date, s.time),
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        location: { '@type': 'Place', name: s.venue, address: { '@type': 'PostalAddress', streetAddress: s.address || undefined, addressLocality: m ? m[1] : city, addressRegion: m ? m[2] : undefined, postalCode: m && m[3] ? m[3] : undefined, addressCountry: 'US' } },
        performer: { '@type': 'MusicGroup', name: 'American Ride', url: 'https://americanrideband.com/' },
        organizer: { '@type': 'Organization', name: s.venue, url: s.link_url || undefined },
        image: abs(s.poster || FALLBACK),
        description: 'American Ride, the Toby Keith tribute band from Long Island, live at ' + s.venue + '.'
      };
      if (s.link_url) ev.offers = { '@type': 'Offer', url: s.link_url, availability: s.sold_out ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock' };
      return ev;
    });
    var tag = document.createElement('script');
    tag.type = 'application/ld+json';
    tag.textContent = JSON.stringify(events);
    document.head.appendChild(tag);
  }

  function stats(all, upcoming, today) {
    var up = document.querySelector('[data-stat-upcoming]');
    if (up) up.textContent = upcoming.length;
    var played = document.querySelector('[data-stat-played]');
    var yearEl = document.querySelector('[data-stat-year]');
    if (played && yearEl) {
      // Shows played in the current year once September arrives, otherwise last year.
      var t = parts(today);
      var y = t.m >= 8 ? t.y : t.y - 1;
      played.textContent = all.filter(function (s) { return s.date.slice(0, 4) === String(y) && s.date < today; }).length;
      yearEl.textContent = y;
    }
  }

  // Swap any broken poster for the rider art. Never a broken image.
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'IMG' && t.hasAttribute('data-poster') && t.src.indexOf('poster-fallback') === -1) {
      t.src = ARB.path(FALLBACK);
      var b = t.closest('[data-full]'); if (b) b.setAttribute('data-full', ARB.path(FALLBACK));
    }
  }, true);

  fetch(ARB.path('content/shows.json'), { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('shows'); return r.json(); })
    .then(function (data) {
      var today = todayNY();
      var all = (data.shows || [])
        .filter(function (s) { return s && s.date && s.venue; })
        .map(function (s) { s.date = String(s.date).slice(0, 10); return s; });
      var upcoming = all.filter(function (s) { return s.date >= today; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      var gone = all.filter(function (s) { return s.date < today; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
      renderNext(upcoming[0]);
      renderHomeRows(upcoming);
      renderCards(upcoming);
      renderPast(gone);
      stats(all, upcoming, today);
      addEventSchema(upcoming);
      window.dispatchEvent(new CustomEvent('arb:rendered'));
    })
    .catch(function () {
      var msg = '<p class="empty-note">The show list did not load. Please refresh, or call Ed at <a href="tel:+16318348583">631-834-8583</a>.</p>';
      if (homeRows) homeRows.innerHTML = msg;
      if (cards) cards.innerHTML = msg;
    });
})();
