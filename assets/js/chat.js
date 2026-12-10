/* Live chat (visitor side). Messages are saved by the site's API; Lucy gets a phone alert via ntfy and replies from /admin/. */
(function () {
  var M = window.MCM; if (!M) return;
  var LS = { get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); })); }
  var vid = LS.get('mcm_vid', null); if (!vid) { vid = uuid(); LS.set('mcm_vid', vid); }
  var name = LS.get('mcm_name', ''), last = 0, msgs = [], els, panel, launch, isOpen = false, inline = false, timer = 0, unread = 0, hadMsgs = LS.get('mcm_had', false), busy = false;
  var SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>';
  var CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V6a2 2 0 0 1 2-2z"/></svg>';
  function fmt(ts) { try { return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }

  function build(host) {
    host.innerHTML = '<div class="chat-head"><div class="chat-av" data-cat="tabby"></div><div><b>Chat with Lucy</b><small><span class="dot"></span>She replies as soon as she can</small></div><button class="chat-x" type="button" aria-label="Close chat">&times;</button></div>' +
      '<div class="msgs" role="log" aria-live="polite"></div>' +
      '<div class="chat-quick"></div>' +
      '<form class="chat-name' + (name ? ' hidden' : '') + '"><input name="n" maxlength="40" placeholder="Your first name" autocomplete="given-name"></form>' +
      '<form class="chat-in"><textarea rows="1" maxlength="600" placeholder="Write a message..." aria-label="Message"></textarea><button class="chat-send" type="submit" aria-label="Send">' + SEND + '</button></form>';
    els = { msgs: host.querySelector('.msgs'), quick: host.querySelector('.chat-quick'), nameF: host.querySelector('.chat-name'), f: host.querySelector('.chat-in'), ta: host.querySelector('textarea'), btn: host.querySelector('.chat-send'), x: host.querySelector('.chat-x') };
    if (window.MCMArt) MCMArt.hydrate(host);
    ['Which kittens are available?', 'How does adoption work?', 'Can I see more photos?'].forEach(function (q) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = q; b.onclick = function () { els.ta.value = q; send(); }; els.quick.appendChild(b);
    });
    els.x.onclick = close;
    els.f.addEventListener('submit', function (e) { e.preventDefault(); send(); });
    els.ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
    els.ta.addEventListener('input', function () { els.ta.style.height = 'auto'; els.ta.style.height = Math.min(110, els.ta.scrollHeight) + 'px'; });
    render();
  }
  function render(note) {
    var m = els.msgs; m.innerHTML = '';
    function add(c, t, ts) { var d = document.createElement('div'); d.className = 'msg ' + c; d.appendChild(document.createTextNode(t)); if (ts) { var e = document.createElement('time'); e.textContent = fmt(ts); d.appendChild(e); } m.appendChild(d); }
    add('them', "Hello and welcome to Maine Coon Manor! I'm Lucy. Ask me anything about our kittens and I'll reply right here.");
    msgs.forEach(function (x) { add(x.who === 'v' ? 'me' : 'them', x.text, x.ts); });
    if (note) add('sys', note);
    els.quick.classList.toggle('hidden', msgs.length > 0);
    m.scrollTop = m.scrollHeight;
  }
  function poll() {
    return M.api('chat?vid=' + vid + '&after=' + last).then(function (j) {
      var n = j.msgs || []; if (!n.length) return;
      n.forEach(function (x) { last = Math.max(last, x.id); msgs.push(x); if (x.who === 'a' && !(isOpen || inline)) unread++; });
      hadMsgs = true; LS.set('mcm_had', true); render(); badge();
    }).catch(function () { });
  }
  function badge() { var c = document.querySelector('.chat-launch .count'); if (c) { c.textContent = unread; c.classList.toggle('show', unread > 0); } }
  function loop() { clearInterval(timer); timer = setInterval(function () { if (!document.hidden) poll(); }, (isOpen || inline) ? 4000 : 20000); }
  function send() {
    var text = els.ta.value.trim(); if (!text || busy) return;
    if (!name) { var v = els.nameF.n.value.trim(); if (!v) { els.nameF.classList.remove('hidden'); els.nameF.n.focus(); return; } name = v; LS.set('mcm_name', name); els.nameF.classList.add('hidden'); }
    busy = true; els.btn.disabled = true;
    M.api('chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ vid: vid, name: name, text: text }) }).then(function () {
      els.ta.value = ''; els.ta.style.height = 'auto'; return poll();
    }).then(function () { if (!msgs.length) return; }).catch(function (e) {
      render(e.message && e.status !== 500 ? e.message : "Message couldn't be sent. Please try again in a moment.");
    }).then(function () { busy = false; els.btn.disabled = false; els.ta.focus(); });
  }
  function open(pre) {
    if (inline) { if (pre) els.ta.value = pre; els.ta.focus(); return; }
    isOpen = true; panel.classList.add('open'); launch.classList.add('hide'); unread = 0; badge(); poll(); loop();
    if (pre) els.ta.value = pre;
    setTimeout(function () { try { els.ta.focus({ preventScroll: true }); } catch (e) { } }, 300);
    if (innerWidth <= 520) document.documentElement.style.overflow = 'hidden';
  }
  function close() { isOpen = false; panel.classList.remove('open'); launch.classList.remove('hide'); document.documentElement.style.overflow = ''; loop(); }
  function init() {
    var inl = document.getElementById('chat-inline');
    if (inl) { inline = true; panel = inl; inl.className = 'chat inline'; build(inl); poll(); loop(); window.MCMChat = { open: open, close: close }; return; }
    launch = document.createElement('button'); launch.className = 'chat-launch'; launch.type = 'button'; launch.setAttribute('aria-label', 'Open live chat');
    launch.innerHTML = CHAT + '<span class="t">Chat with Lucy</span><span class="count"></span>';
    panel = document.createElement('div'); panel.className = 'chat floating'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Live chat');
    document.body.appendChild(panel); document.body.appendChild(launch); build(panel);
    launch.onclick = function () { open(); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen) close(); });
    window.MCMChat = { open: open, close: close };
    if (hadMsgs) { poll(); loop(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
