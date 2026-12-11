/* Admin dashboard */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var H = { 'x-requested-with': 'admin' };
  function api(path, o) {
    o = o || {}; o.credentials = 'same-origin'; o.headers = Object.assign({}, H, o.headers || {});
    return fetch('/api/' + path, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 401 && path !== 'login') { showLogin(); } if (!r.ok) { var e = new Error(j.error || 'Something went wrong'); e.status = r.status; throw e; } return j; }); });
  }
  function jpost(path, body, method) { return api(path, { method: method || 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
  var tt; function toast(m, err) { var t = $('#toast'); t.textContent = m; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(tt); tt = setTimeout(function () { t.className = 'toast'; }, 3200); }
  function fail(e) { toast(e.message || 'Something went wrong', true); }

  /* ---- login / setup ---- */
  var status = {};
  function showLogin() { $('#app').classList.add('hidden'); $('#login').classList.remove('hidden'); stopChat(); }
  function setupBanner() {
    var miss = []; if (!status.db) miss.push('<b>D1 database not connected.</b> In Cloudflare: your Pages project, Settings, Bindings, add a D1 database with the variable name <code>DB</code>.');
    if (!status.images) miss.push('<b>R2 bucket not connected.</b> Add an R2 bucket binding with the variable name <code>IMAGES</code> so photos can be saved.');
    if (!status.password) miss.push('<b>Admin password missing.</b> Add a secret named <code>ADMIN_PASSWORD</code> in Settings, Variables and Secrets.');
    var h = miss.length ? '<div class="warn">' + miss.join('<br>') + '<br><small>After adding them, redeploy the site once (Deployments, Retry deployment).</small></div>' : '';
    $$('.setup-banner').forEach(function (e) { e.innerHTML = h; });
    var c = $('#checks'); if (c) c.innerHTML = [['D1 database (DB)', status.db], ['R2 photo bucket (IMAGES)', status.images], ['Admin password (ADMIN_PASSWORD)', status.password], ['Phone alerts through ntfy', status.ntfy]].map(function (x) { return '<div><span class="' + (x[1] ? 'ok' : 'no') + '">' + (x[1] ? '&#10003;' : '!') + '</span><span>' + x[0] + '</span></div>'; }).join('');
  }
  function boot() {
    api('status').then(function (s) { status = s; setupBanner(); });
    api('login').then(function (j) { if (j.ok) enter(); else showLogin(); }).catch(showLogin);
  }
  $('#login-form').addEventListener('submit', function (e) {
    e.preventDefault(); var b = $('#login-form button'); b.disabled = true;
    jpost('login', { password: $('#pw').value }).then(function () { $('#pw').value = ''; enter(); }).catch(function (x) { toast(x.message, true); }).then(function () { b.disabled = false; });
  });
  $('#logout').addEventListener('click', function () { api('login', { method: 'DELETE' }).then(showLogin); });
  function enter() { $('#login').classList.add('hidden'); $('#app').classList.remove('hidden'); loadKittens(); loadReviews(); loadSettings(); startChat(); }

  /* ---- tabs ---- */
  function tab(n) { $$('.ad-tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === n); }); $$('[data-pane]').forEach(function (p) { p.classList.toggle('hidden', p.dataset.pane !== n); }); if (n === 'chat') loadConvs(); location.hash = n; }
  $$('.ad-tabs button').forEach(function (b) { b.addEventListener('click', function () { tab(b.dataset.t); }); });
  if (location.hash) setTimeout(function () { var h = location.hash.slice(1); if ($('.ad-tabs [data-t="' + h + '"]')) tab(h); }, 0);

  /* ---- photo uploader (resizes in the browser so uploads are fast) ---- */
  function shrink(file) {
    function draw(im, w, h) {
      return new Promise(function (res, rej) {
        var s = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        c.toBlob(function (b) { b ? res(b) : rej(new Error('Could not process that photo')); }, 'image/jpeg', .85);
      });
    }
    function viaImg() {
      return new Promise(function (res, rej) {
        var im = new Image(), u = URL.createObjectURL(file);
        im.onload = function () { URL.revokeObjectURL(u); draw(im, im.width, im.height).then(res, rej); };
        im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('bad')); }; im.src = u;
      });
    }
    function raw() {
      if (/^image\/(jpeg|png|webp)$/.test(file.type) && file.size < 8e6) return Promise.resolve(file);
      return Promise.reject(new Error('This photo format is not supported. Please choose a JPG, PNG or WebP photo (on iPhone: Settings > Camera > Formats > Most Compatible).'));
    }
    var first = window.createImageBitmap ? createImageBitmap(file).then(function (bm) { return draw(bm, bm.width, bm.height); }) : Promise.reject();
    return first.catch(viaImg).catch(raw);
  }
  function upload(file) { return shrink(file).then(function (b) { return api('admin/upload', { method: 'POST', headers: { 'content-type': b.type || 'image/jpeg' }, body: b }); }).then(function (j) { return j.photo; }); }

  /* ---- kittens ---- */
  var kittens = [], ek = null; // ek = kitten being edited {id?, photos:[]}
  function loadKittens() { api('admin/kittens').then(function (j) { kittens = j.kittens; drawKittens(); }).catch(fail); }
  function drawKittens() {
    var l = $('#k-list'); l.innerHTML = kittens.length ? '' : '<p class="hint">No kittens yet. Click "Add a kitten" to post your first one.</p>';
    kittens.forEach(function (k) {
      var d = document.createElement('div'); d.className = 'li';
      d.innerHTML = (k.photos[0] ? '<img src="/api/photos/' + esc(k.photos[0]) + '" alt="">' : '<div class="ph"></div>') + '<div><b>' + esc(k.name) + '<span class="pill ' + esc(k.status) + '">' + esc(k.status) + '</span></b><small>' + esc([k.sex, k.coat, k.age].filter(Boolean).join(' · ')) + '</small></div><div class="acts"><button class="btn line sm" data-a="edit">Edit</button><button class="btn line sm" data-a="del" style="color:var(--coral-d)">Delete</button></div>';
      d.querySelector('[data-a=edit]').onclick = function () { editK(k); };
      d.querySelector('[data-a=del]').onclick = function () { if (confirm('Delete ' + k.name + ' and their photos?')) api('admin/kittens?id=' + k.id, { method: 'DELETE' }).then(function () { toast('Deleted'); loadKittens(); }).catch(fail); };
      l.appendChild(d);
    });
  }
  var kf = $('#k-form');
  function editK(k) {
    ek = k ? { id: k.id, photos: k.photos.slice() } : { photos: [] };
    kf.reset(); ['name', 'sex', 'coat', 'age', 'price', 'status', 'description'].forEach(function (f) { kf.elements[f].value = k ? (k[f] || '') : (f === 'status' ? 'available' : ''); });
    $('#k-title').textContent = k ? 'Edit ' + k.name : 'Add a kitten'; kf.classList.remove('hidden'); drawThumbs(); kf.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function drawThumbs() {
    var t = $('#k-thumbs'); t.innerHTML = '';
    ek.photos.forEach(function (p, i) {
      var d = document.createElement('div'); d.className = 'te' + (i ? '' : ' cover');
      d.innerHTML = '<img src="/api/photos/' + esc(p) + '" alt=""><div>' + (i ? '<button type="button" data-a="c">Make cover</button>' : '<span>Cover</span>') + '<button type="button" class="rm" data-a="r">Remove</button></div>';
      var c = d.querySelector('[data-a=c]'); if (c) c.onclick = function () { ek.photos.unshift(ek.photos.splice(i, 1)[0]); drawThumbs(); };
      d.querySelector('[data-a=r]').onclick = function () { ek.photos.splice(i, 1); drawThumbs(); };
      t.appendChild(d);
    });
  }
  $('#k-add').onclick = function () { editK(null); };
  $('#k-cancel').onclick = function () { kf.classList.add('hidden'); ek = null; };
  $('#k-files').addEventListener('change', function () {
    var files = [].slice.call(this.files), inp = this, n = 0; if (!files.length) return;
    var st = $('#k-up'); st.textContent = 'Uploading ' + files.length + ' photo' + (files.length > 1 ? 's' : '') + '...';
    files.reduce(function (p, f) { return p.then(function () { return upload(f).then(function (k) { ek.photos.push(k); n++; drawThumbs(); st.textContent = 'Uploaded ' + n + ' of ' + files.length + '...'; }); }); }, Promise.resolve())
      .then(function () { st.textContent = ''; toast('Photos added. Press Save to publish.'); }).catch(function (e) { st.textContent = ''; fail(e); }).then(function () { inp.value = ''; });
  });
  kf.addEventListener('submit', function (e) {
    e.preventDefault(); var b = {}; ['name', 'sex', 'coat', 'age', 'price', 'status', 'description'].forEach(function (f) { b[f] = kf.elements[f].value; }); b.photos = ek.photos;
    var btn = $('#k-save'); btn.disabled = true;
    (ek.id ? jpost('admin/kittens', Object.assign({ id: ek.id }, b), 'PUT') : jpost('admin/kittens', b)).then(function () { toast('Saved. It is now live on your website.'); kf.classList.add('hidden'); ek = null; loadKittens(); }).catch(fail).then(function () { btn.disabled = false; });
  });

  /* ---- reviews ---- */
  var reviews = [], er = null;
  function loadReviews() { api('admin/reviews').then(function (j) { reviews = j.reviews; drawReviews(); }).catch(fail); }
  function drawReviews() {
    var l = $('#r-list'); l.innerHTML = reviews.length ? '' : '<p class="hint">No reviews yet.</p>';
    reviews.forEach(function (r) {
      var d = document.createElement('div'); d.className = 'li';
      d.innerHTML = (r.photo ? '<img src="/api/photos/' + esc(r.photo) + '" alt="">' : '<div class="ph"></div>') + '<div><b>' + esc(r.owner_name) + (r.kitten_name ? ' &middot; ' + esc(r.kitten_name) : '') + '</b><small>' + esc(r.quote.slice(0, 110)) + (r.quote.length > 110 ? '...' : '') + '</small></div><div class="acts"><button class="btn line sm" data-a="e">Edit</button><button class="btn line sm" data-a="d" style="color:var(--coral-d)">Delete</button></div>';
      d.querySelector('[data-a=e]').onclick = function () { editR(r); };
      d.querySelector('[data-a=d]').onclick = function () { if (confirm('Delete this review?')) api('admin/reviews?id=' + r.id, { method: 'DELETE' }).then(function () { toast('Deleted'); loadReviews(); }).catch(fail); };
      l.appendChild(d);
    });
  }
  var rf = $('#r-form');
  function editR(r) {
    er = r ? { id: r.id, photo: r.photo || '' } : { photo: '' }; rf.reset();
    ['owner_name', 'kitten_name', 'detail', 'quote'].forEach(function (f) { rf.elements[f].value = r ? (r[f] || '') : ''; });
    $('#r-title').textContent = r ? 'Edit review' : 'Add a review'; rf.classList.remove('hidden'); drawRP(); rf.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function drawRP() { var p = $('#r-prev'); p.innerHTML = er.photo ? '<div class="te cover" style="width:140px"><img src="/api/photos/' + esc(er.photo) + '" alt=""><div><span>Photo</span><button type="button" class="rm" id="r-rm">Remove</button></div></div>' : ''; var b = $('#r-rm'); if (b) b.onclick = function () { er.photo = ''; drawRP(); }; }
  $('#r-add').onclick = function () { editR(null); };
  $('#r-cancel').onclick = function () { rf.classList.add('hidden'); er = null; };
  $('#r-file').addEventListener('change', function () {
    var f = this.files[0], inp = this; if (!f) return; $('#r-up').textContent = 'Uploading...';
    upload(f).then(function (k) { er.photo = k; drawRP(); toast('Photo added. Press Save to publish.'); }).catch(fail).then(function () { $('#r-up').textContent = ''; inp.value = ''; });
  });
  rf.addEventListener('submit', function (e) {
    e.preventDefault(); var b = { photo: er.photo }; ['owner_name', 'kitten_name', 'detail', 'quote'].forEach(function (f) { b[f] = rf.elements[f].value; });
    var btn = $('#r-save'); btn.disabled = true;
    (er.id ? jpost('admin/reviews', Object.assign({ id: er.id }, b), 'PUT') : jpost('admin/reviews', b)).then(function () { toast('Saved. The review is live on your website.'); rf.classList.add('hidden'); er = null; loadReviews(); }).catch(fail).then(function () { btn.disabled = false; });
  });

  /* ---- contact info ---- */
  var sf = $('#s-form'), ph = {}, SLOTS = [['hero_photo', 'Homepage hero (particle portrait)'], ['story_1', 'Story 1: Born in comfort'], ['story_2', 'Story 2: Raised with love'], ['story_3', 'Story 3: Ready for you'], ['meet_1', 'Meet Lucy card 1 (left)'], ['meet_2', 'Meet Lucy card 2 (right)'], ['meet_3', 'Meet Lucy card 3 (front)'], ['about_photo', 'About page photo']];
  var box = $('#slots');
  box.innerHTML = SLOTS.map(function (s) { return '<div class="slot" data-k="' + s[0] + '"><div class="sp"></div><b>' + s[1] + '</b><div class="sb"><label class="btn line sm">Choose photo<input type="file" accept="image/*" hidden></label><button type="button" class="btn line sm rm" style="color:var(--danger)">Remove</button></div><span class="hint"></span></div>'; }).join('');
  function showSlots() { SLOTS.forEach(function (s) { var el = $('.slot[data-k="' + s[0] + '"]'); el.querySelector('.sp').innerHTML = ph[s[0]] ? '<img src="/api/photos/' + ph[s[0]] + '" alt="">' : '<span>No photo</span>'; }); }
  box.addEventListener('change', function (e) { var inp = e.target; if (inp.type !== 'file' || !inp.files[0]) return; var sl = inp.closest('.slot'), k = sl.dataset.k, h = sl.querySelector('.hint'); h.textContent = 'Uploading...'; upload(inp.files[0]).then(function (key) { ph[k] = key; showSlots(); h.textContent = 'Ready. Press Save below to publish.'; }).catch(function (er) { h.textContent = ''; fail(er); }); inp.value = ''; });
  box.addEventListener('click', function (e) { var r = e.target.closest('.rm'); if (!r) return; var sl = r.closest('.slot'); ph[sl.dataset.k] = ''; showSlots(); sl.querySelector('.hint').textContent = 'Removed. Press Save below.'; });
  function loadSettings() { api('admin/settings').then(function (j) { ['phone', 'whatsapp', 'email', 'instagram', 'facebook', 'location', 'hours'].forEach(function (k) { sf.elements[k].value = (j.settings || {})[k] || ''; }); SLOTS.forEach(function (s) { ph[s[0]] = (j.settings || {})[s[0]] || ''; }); showSlots(); }).catch(fail); }
  sf.addEventListener('submit', function (e) {
    e.preventDefault(); var b = {}; ['phone', 'whatsapp', 'email', 'instagram', 'facebook', 'location', 'hours'].forEach(function (k) { b[k] = sf.elements[k].value; }); SLOTS.forEach(function (s) { b[s[0]] = ph[s[0]]; });
    jpost('admin/settings', b, 'PUT').then(function () { toast('Saved. Your contact details now show on the website.'); }).catch(fail);
  });

  /* ---- chat ---- */
  var cur = null, lastId = 0, ct = 0, convs = [];
  function startChat() { stopChat(); loadConvs(); ct = setInterval(function () { if (document.hidden) return; loadConvs(); if (cur) loadThread(); }, 5000); }
  function stopChat() { clearInterval(ct); }
  function loadConvs() {
    api('admin/chat').then(function (j) {
      convs = j.chats || []; var un = convs.reduce(function (a, c) { return a + (c.unread || 0); }, 0);
      var n = $('#chat-n'); n.textContent = un; n.classList.toggle('show', un > 0); document.title = (un ? '(' + un + ') ' : '') + 'Admin | Maine Coon Manor';
      var l = $('#convs'); l.innerHTML = convs.length ? '' : '<p class="hint" style="padding:1rem">No chats yet. New messages appear here and as a notification on your phone.</p>';
      convs.forEach(function (c) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'conv' + (c.vid === cur ? ' on' : '');
        b.innerHTML = '<b><span>' + esc(c.name || 'Visitor') + '</span>' + (c.unread ? '<em class="u">' + c.unread + '</em>' : '') + '</b><small>' + esc(c.last || '') + '</small>';
        b.onclick = function () { cur = c.vid; lastId = 0; $('#thread-b').innerHTML = ''; $('#thread-t').textContent = c.name || 'Visitor'; $('#thread').classList.remove('hidden'); $('#none').classList.add('hidden'); loadThread(); loadConvs(); };
        l.appendChild(b);
      });
    }).catch(function () { });
  }
  function loadThread() {
    if (!cur) return; var v = cur;
    api('admin/chat?vid=' + v + '&after=' + lastId).then(function (j) {
      if (v !== cur || !j.msgs.length) return; var m = $('#thread-b');
      j.msgs.forEach(function (x) { lastId = Math.max(lastId, x.id); var d = document.createElement('div'); d.className = 'msg ' + (x.who === 'a' ? 'me' : 'them'); d.appendChild(document.createTextNode(x.text)); var t = document.createElement('time'); t.textContent = new Date(x.ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); d.appendChild(t); m.appendChild(d); });
      m.scrollTop = m.scrollHeight;
    }).catch(function () { });
  }
  $('#reply').addEventListener('submit', function (e) {
    e.preventDefault(); var ta = $('#reply textarea'), text = ta.value.trim(); if (!text || !cur) return;
    jpost('admin/chat', { vid: cur, text: text }).then(function () { ta.value = ''; loadThread(); }).catch(fail);
  });
  $('#reply textarea').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#reply').requestSubmit(); } });
  $('#chat-del').onclick = function () { if (cur && confirm('Delete this whole conversation?')) api('admin/chat?vid=' + cur, { method: 'DELETE' }).then(function () { cur = null; $('#thread').classList.add('hidden'); $('#none').classList.remove('hidden'); loadConvs(); }).catch(fail); };

  boot();
})();
