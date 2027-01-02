/* The band's photo screens (band photos and fan photos): one blue ADD button, and a REMOVE
   button under every photo. Registered as the "arb-photos" field used in config.yml, where
   each screen sets its own upload folder (media_folder) and button words (add_label).
   Photos are shrunk in the browser before upload (phones send huge files) and given a
   unique name, so a second "image.jpg" can never replace the first.
   Also holds "arb-poster" (one-tap poster upload) and "arb-date" (a plain date box). */
(function () {
  'use strict';
  var MAX = 1600;
  var h = window.h;
  var local = {}; // photos added in this visit, shown from memory until the site rebuilds

  function plain(v) { return v && v.toJS ? v.toJS() : (v || []); }

  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var im = new Image();
      im.onerror = function () { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
      im.onload = function () {
        var k = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve({ blob: b, w: c.width, h: c.height }) : reject(new Error('unreadable')); }, 'image/jpeg', 0.84);
      };
      im.src = url;
    });
  }

  var Control = window.createClass({
    getInitialState: function () { return { busy: false, msg: '', bad: false, gone: [], fresh: [] }; },
    componentDidMount: function () { this.alive = true; },
    componentWillUnmount: function () { this.alive = false; },

    // Removed photos stay on screen (faded, with PUT IT BACK) until the page is left.
    all: function () {
      var list = plain(this.props.value).slice();
      this.state.gone.forEach(function (g) { list.splice(Math.min(g.at, list.length), 0, g.photo); });
      return list;
    },
    folder: function () { return this.props.field.get('media_folder').replace(/^\/+|\/+$/g, '') + '/'; },
    isGone: function (src) { return this.state.gone.some(function (g) { return g.photo.src === src; }); },

    pick: function () { this.input.click(); },
    add: function (e) {
      var self = this;
      var files = [].slice.call(e.target.files || []);
      e.target.value = '';
      if (!files.length) return;
      self.setState({ busy: true, bad: false, msg: 'Getting your photo ready. Please wait...' });
      var added = [], failed = 0, folder = self.folder();
      files.reduce(function (chain, file, i) {
        return chain.then(function () {
          return shrink(file).then(function (r) {
            var name = 'photo-' + Date.now().toString(36) + '-' + i + '.jpg';
            var f = new File([r.blob], name, { type: 'image/jpeg' });
            return Promise.resolve(self.props.onPersistMedia(f, { field: self.props.field })).then(function () {
              local[folder + name] = URL.createObjectURL(r.blob);
              added.push({ src: folder + name, w: r.w, h: r.h, caption: '' });
            });
          }).catch(function () { failed++; });
        });
      }, Promise.resolve()).then(function () {
        if (!self.alive) return;
        if (added.length) {
          self.props.onChange(added.concat(plain(self.props.value)));
        }
        self.setState({
          busy: false,
          bad: failed > 0,
          gone: self.state.gone.map(function (g) { return { at: g.at + added.length, photo: g.photo }; }),
          fresh: self.state.fresh.concat(added.map(function (p) { return p.src; })),
          msg: failed ? 'One of those files did not work. Please pick a normal photo (JPG or PNG).' : 'Your photo is in. Now press the green SAVE button.'
        });
      });
    },

    remove: function (photo) {
      var list = plain(this.props.value);
      if (list.length < 2) { this.setState({ bad: true, msg: 'The page needs at least one photo. Add a new one first.' }); return; }
      var at = this.all().map(function (p) { return p.src; }).indexOf(photo.src);
      this.setState({ bad: false, msg: 'Photo removed. Now press the green SAVE button.', gone: this.state.gone.concat([{ at: at, photo: photo }]).sort(function (a, b) { return a.at - b.at; }) });
      this.props.onChange(list.filter(function (p) { return p.src !== photo.src; }));
    },
    putBack: function (photo) {
      var self = this;
      var gone = self.state.gone.filter(function (g) { return g.photo.src !== photo.src; });
      var keep = self.all().filter(function (p) { return !gone.some(function (g) { return g.photo.src === p.src; }); });
      self.setState({ gone: gone, bad: false, msg: 'The photo is back.' });
      self.props.onChange(keep);
    },
    caption: function (photo, text) {
      this.props.onChange(plain(this.props.value).map(function (p) { return p.src === photo.src ? Object.assign({}, p, { caption: text }) : p; }));
    },

    render: function () {
      var self = this, s = this.state;
      return h('div', { className: 'ez', id: this.props.forID },
        h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, style: { display: 'none' }, 'data-ez-file': true, ref: function (el) { self.input = el; }, onChange: this.add }),
        h('button', { type: 'button', className: 'ez-add', disabled: s.busy, onClick: this.pick }, s.busy ? 'PLEASE WAIT...' : '+ ' + this.props.field.get('add_label', 'ADD PHOTOS')),
        h('div', { role: 'status' }, s.msg ? h('div', { className: 'ez-msg' + (s.bad ? ' ez-msg--bad' : '') }, s.msg) : null),
        h('div', { className: 'ez-grid' }, this.all().map(function (p) {
          var gone = self.isGone(p.src), fresh = s.fresh.indexOf(p.src) > -1;
          var name = p.caption || 'this photo';
          return h('div', { key: p.src, className: 'ez-card' + (gone ? ' is-gone' : fresh ? ' is-new' : '') },
            h('div', { className: 'ez-pic' },
              h('img', { src: local[p.src] || '../' + String(p.thumb || p.src).replace(/^\/+/, ''), alt: p.caption || '', onError: function (e) { e.target.style.visibility = 'hidden'; } }),
              gone ? h('span', { className: 'ez-tag' }, 'REMOVED') : fresh ? h('span', { className: 'ez-tag' }, 'NEW') : null),
            h('div', { className: 'ez-body' },
              gone ? null : h('label', null, 'Who is in it?', h('input', { type: 'text', value: p.caption || '', placeholder: 'You can skip this', onChange: function (e) { self.caption(p, e.target.value); } })),
              gone
                ? h('button', { type: 'button', className: 'ez-btn ez-btn--back', 'aria-label': 'Put back ' + name, onClick: function () { self.putBack(p); } }, 'PUT IT BACK')
                : h('button', { type: 'button', className: 'ez-btn', 'aria-label': 'Remove ' + name, onClick: function () { self.remove(p); } }, 'REMOVE')));
        })));
    }
  });
  window.CMS.registerWidget('arb-photos', Control);

  /* ---------- one poster for one show ---------- */
  var POSTERS = '/assets/posters/'; // the site-wide media_folder in config.yml
  var Poster = window.createClass({
    getInitialState: function () { return { busy: false, bad: false }; },
    add: function (e) {
      var self = this, file = (e.target.files || [])[0];
      e.target.value = '';
      if (!file) return;
      self.setState({ busy: true, bad: false });
      shrink(file).then(function (r) {
        var name = 'poster-' + Date.now().toString(36) + '.jpg';
        return Promise.resolve(self.props.onPersistMedia(new File([r.blob], name, { type: 'image/jpeg' }), { field: self.props.field })).then(function () {
          local[POSTERS + name] = URL.createObjectURL(r.blob);
          self.props.onChange(POSTERS + name);
          self.setState({ busy: false });
        });
      }).catch(function () { self.setState({ busy: false, bad: true }); });
    },
    render: function () {
      var self = this, v = this.props.value;
      return h('div', { className: 'ez ez-poster', id: this.props.forID },
        h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', style: { display: 'none' }, 'data-ez-file': true, ref: function (el) { self.input = el; }, onChange: this.add }),
        v ? h('img', { src: local[v] || '../' + String(v).replace(/^\/+/, ''), alt: 'Show poster' }) : null,
        this.state.bad ? h('div', { className: 'ez-msg ez-msg--bad', role: 'status' }, 'That file did not work. Please pick a normal photo (JPG or PNG).') : null,
        h('button', { type: 'button', className: 'ez-add', disabled: this.state.busy, onClick: function () { self.input.click(); } }, this.state.busy ? 'PLEASE WAIT...' : v ? 'CHANGE POSTER' : '+ ADD POSTER'),
        v ? h('button', { type: 'button', className: 'ez-btn', onClick: function () { self.props.onChange(''); } }, 'REMOVE POSTER') : null);
    }
  });
  window.CMS.registerWidget('arb-poster', Poster);

  /* ---------- a plain calendar date, saved as YYYY-MM-DD (Decap's own box also asks for a time) ---------- */
  window.CMS.registerWidget('arb-date', window.createClass({
    render: function () {
      var self = this;
      return h('div', { className: 'ez ez-date' }, h('input', { type: 'date', id: this.props.forID, value: String(this.props.value || '').slice(0, 10), onChange: function (e) { self.props.onChange(e.target.value); } }));
    }
  }));
})();
