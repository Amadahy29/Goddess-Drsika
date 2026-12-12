/* =========================================================================
   members.js — logins, Member Lounge, chat with Drsika, drop studio, orders, unlocks.
   Loaded after the main script; the main script calls GDMembers.init(GD) once Firebase is ready.
   ========================================================================= */
(function () {
  'use strict';

  // Hide the whole page right away when the site is configured as "members only".
  try { if (window.SITE_OVERRIDES && window.SITE_OVERRIDES.requireLogin) document.documentElement.classList.add('gd-locked'); } catch (e) {}

  let GD, CFG, Live, fb;
  let user = null, role = 'none', username = '';
  const drops = {};            // id -> public drop doc
  let grants = {};             // itemId -> true (this member's unlocked drops)
  let tab = null, unsubs = [], bgUnsubs = [], repaintStudio = null;
  const PH = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48"><rect width="36" height="48" fill="#15161d"/><circle cx="18" cy="24" r="9" fill="#AA8518"/></svg>');

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  const isAdmin = () => role === 'super' || role === 'goddess';
  const domain = () => CFG.memberDomain || 'drsika.example.com';
  const toEmail = (u) => String(u).trim().toLowerCase().replace(/[^a-z0-9._-]/g, '') + '@' + domain();
  const userOf = (email) => String(email || '').split('@')[0];
  function roleOf(u) {
    const a = CFG.accounts || {};
    if (u === a.superAdmin) return 'super';
    if (u === a.goddess) return 'goddess';
    if (/^member\d{3}$/.test(u)) return 'member';
    return 'none';
  }
  const roleLabel = () => ({ super: 'Super Admin', goddess: 'Goddess', member: 'Member' }[role] || '');
  const ts = () => fb.firestore.FieldValue.serverTimestamp();
  function when(t) {
    if (!t) return '';
    const d = t.toDate ? t.toDate() : new Date(t); const now = new Date();
    const same = d.toDateString() === now.toDateString();
    return same ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const safeName = (n) => String(n).replace(/[^\w.-]+/g, '_').slice(-80);
  const fmtSize = (b) => b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';

  /* ====================================================================== Hero video */
  function heroVideo() {
    const v = $('#hero-video'); if (!v) return;
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { v.removeAttribute('autoplay'); v.pause(); return; }
    const go = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
    go();
    document.addEventListener('visibilitychange', () => { document.hidden ? v.pause() : go(); });
    if ('IntersectionObserver' in window) new IntersectionObserver((e) => { e[0].isIntersecting ? go() : v.pause(); }, { threshold: 0.05 }).observe(v);
  }

  /* ====================================================================== DOM shells */
  function buildShells() {
    const login = el('div', 'gd-overlay hidden'); login.id = 'gd-login'; login.setAttribute('role', 'dialog'); login.setAttribute('aria-modal', 'true'); login.setAttribute('aria-labelledby', 'gd-login-title');
    login.innerHTML = '<form class="gd-card" id="gd-login-form" autocomplete="on" novalidate>' +
      '<div style="text-align:center"><div style="width:56px;height:56px;margin:0 auto 10px;border-radius:50%;border:1px solid rgba(212,175,55,.6);display:flex;align-items:center;justify-content:center;color:#E6C65B"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18h18l-1.5-9-4.5 4-3-7-3 7-4.5-4z"/></svg></div>' +
      '<h2 id="gd-login-title" class="gd-title" style="font-size:20px">MEMBER LOGIN</h2><p class="gd-sub" style="margin-top:6px">Enter your username and password to chat with the Goddess and open your unlocked content.</p></div>' +
      '<label class="gd-label" for="gd-user">Username</label><input id="gd-user" class="gd-field" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="e.g. member007" required>' +
      '<label class="gd-label" for="gd-pass">Password</label><div style="position:relative"><input id="gd-pass" class="gd-field" name="password" type="password" autocomplete="current-password" required style="padding-right:64px"><button type="button" id="gd-show" class="gd-btn gd-sm" style="position:absolute;right:6px;top:12px;border:0">Show</button></div>' +
      '<div class="gd-err" id="gd-login-err" role="alert"></div>' +
      '<button type="submit" class="gd-btn gd-gold" id="gd-login-go" style="width:100%;padding:13px">Enter</button>' +
      '<button type="button" id="gd-login-cancel" class="gd-btn gd-sm" style="width:100%;margin-top:10px;border:0;color:#9ca3af">Not now</button>' +
      '<p class="gd-sub" style="text-align:center;margin-top:12px">Access is by invitation only. Need a login? Message <a href="https://x.com/GoddessDrsikaa" target="_blank" rel="noopener noreferrer" style="color:#E6C65B;text-decoration:underline">@GoddessDrsikaa</a>.</p></form>';
    document.body.appendChild(login);

    const lounge = el('div', 'gd-overlay hidden'); lounge.id = 'gd-lounge'; lounge.setAttribute('role', 'dialog'); lounge.setAttribute('aria-modal', 'true'); lounge.setAttribute('aria-label', 'Member Lounge');
    lounge.innerHTML = '<div class="gd-sheet"><header class="gd-head"><div><div class="gd-title">MEMBER LOUNGE</div><div class="gd-sub"><span id="gd-who"></span><span class="gd-role" id="gd-role"></span></div></div>' +
      '<div style="display:flex;gap:8px;align-items:center"><button type="button" class="gd-btn gd-sm" id="gd-logout">Log out</button><button type="button" class="gd-icon-btn" id="gd-close" aria-label="Close lounge">&times;</button></div></header>' +
      '<div class="gd-tabs" id="gd-tabs" role="tablist"></div><div class="gd-body" id="gd-body"></div></div>';
    document.body.appendChild(lounge);

    const pill = el('button', 'gd-live-pill hidden'); pill.id = 'gd-live-pill'; pill.type = 'button'; pill.innerHTML = '<i></i><b></b><span></span>'; pill.onclick = () => openLounge('live'); document.body.appendChild(pill);
    const viewer = el('div', 'gd-overlay hidden'); viewer.id = 'gd-viewer'; viewer.innerHTML = '<div class="gd-viewer-box" id="gd-viewer-box"></div>';
    document.body.appendChild(viewer);
    viewer.addEventListener('click', (e) => { if (e.target === viewer) closeViewer(); });

    $('#gd-close').onclick = closeLounge;
    $('#gd-logout').onclick = () => { Live.auth.signOut().then(() => GD.toast('Logged out.')); };
    $('#gd-show').onclick = () => { const p = $('#gd-pass'); const sh = p.type === 'password'; p.type = sh ? 'text' : 'password'; $('#gd-show').textContent = sh ? 'Hide' : 'Show'; };
    $('#gd-login-cancel').onclick = closeLogin;
    $('#gd-login-form').addEventListener('submit', doLogin);
    login.addEventListener('click', (e) => { if (e.target === login && !CFG.requireLogin) closeLogin(); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!$('#gd-viewer').classList.contains('hidden')) closeViewer();
      else if (!$('#gd-login').classList.contains('hidden') && !(CFG.requireLogin && !user)) closeLogin();
      else if (!$('#gd-lounge').classList.contains('hidden')) closeLounge();
    });
    $$('[data-open-lounge]').forEach((b) => b.addEventListener('click', () => openLounge()));
  }
  const show = (id) => { $(id).classList.remove('hidden'); document.body.classList.add('gd-noscroll'); };
  const hide = (id) => { $(id).classList.add('hidden'); if ($$('.gd-overlay').every((o) => o.classList.contains('hidden'))) document.body.classList.remove('gd-noscroll'); };

  /* ====================================================================== Login */
  function openLogin(msg) {
    const lg = $('#gd-login'); lg.classList.toggle('gd-solid', !!(CFG.requireLogin && !user));
    $('#gd-login-cancel').classList.toggle('hidden', !!(CFG.requireLogin && !user));
    $('#gd-login-err').textContent = msg || '';
    show('#gd-login'); setTimeout(() => { try { $('#gd-user').focus(); } catch (e) {} }, 50);
  }
  function closeLogin() { hide('#gd-login'); }
  const AUTH_ERR = {
    'auth/invalid-credential': 'Wrong username or password.', 'auth/wrong-password': 'Wrong username or password.', 'auth/user-not-found': 'Wrong username or password.', 'auth/invalid-email': 'Wrong username or password.',
    'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.', 'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'auth/operation-not-allowed': 'Login is not switched on yet: enable Email/Password sign-in in Firebase (see SETUP-MEMBERS.md).', 'auth/user-disabled': 'This login has been disabled.'
  };
  async function doLogin(e) {
    e.preventDefault();
    const u = $('#gd-user').value.trim().toLowerCase(), p = $('#gd-pass').value, err = $('#gd-login-err'), btn = $('#gd-login-go');
    if (!Live.ready || !Live.auth) { err.textContent = 'Login service is unreachable right now. Please try again shortly.'; return; }
    if (!u || !p) { err.textContent = 'Enter your username and password.'; return; }
    err.textContent = ''; btn.disabled = true; btn.textContent = 'Checking…';
    try { await Live.auth.signInWithEmailAndPassword(toEmail(u), p); $('#gd-pass').value = ''; }
    catch (ex) { err.textContent = AUTH_ERR[ex && ex.code] || 'Could not log in. Please try again.'; }
    btn.disabled = false; btn.textContent = 'Enter';
  }

  /* ====================================================================== Auth state */
  /* ====================================================================== broadcasts (daily message + announcements) */
  let bcLatest = null;
  const bcSeen = () => { try { return localStorage.getItem('gd-bc-seen') || ''; } catch (e) { return ''; } };
  function startBc() {
    let first = true; bcLatest = null;
    const un = Live.db.collection('broadcasts').orderBy('ts', 'desc').limit(1).onSnapshot((s) => {
      const d = s.docs[0], prev = bcLatest && bcLatest.id; bcLatest = d ? Object.assign({ id: d.id }, d.data({ serverTimestamps: 'estimate' })) : null;
      if (!first && bcLatest && bcLatest.id !== prev && !isAdmin()) { GD.toast('📣 New message from Goddess Drsika'); if ($('#gd-lounge').classList.contains('hidden')) setBadge(true); }
      first = false; paintBanner();
    }, () => {});
    return () => { try { un(); } catch (e) {} bcLatest = null; };
  }
  function paintBanner() {
    const body = $('#gd-body'); if (!body) return; const old = $('#gd-bc', body); if (old) old.remove();
    if (isAdmin() || !bcLatest || !bcLatest.text || bcLatest.id === bcSeen() || tab === 'live') return;
    const b = el('div', 'gd-bc'); b.id = 'gd-bc'; b.append(el('b', '', '📣 Goddess Drsika'), el('span', '', bcLatest.text));
    const x = el('button', 'gd-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Dismiss'); x.onclick = () => { try { localStorage.setItem('gd-bc-seen', bcLatest.id); } catch (e) {} b.remove(); }; b.appendChild(x);
    body.insertBefore(b, body.firstChild);
  }
  function viewBroadcast(body) {
    body.appendChild(el('div', 'gd-h', 'Message all members at once'));
    const f = el('form', 'gd-compose'); const t = el('textarea'); t.rows = 3; t.maxLength = 500; t.placeholder = 'e.g. Going live tonight at 9 pm. Be ready.'; t.setAttribute('aria-label', 'Broadcast message');
    const b = el('button', 'gd-btn gd-gold', 'Send to all'); b.type = 'submit'; f.append(t, b); body.appendChild(f);
    body.appendChild(el('div', 'gd-note', 'Every member sees this at the top of their lounge as soon as they open it, and gets a pop-up if the site is open. Phones are not buzzed when the site is closed. The newest message stays at the top until it is replaced or deleted.'));
    const list = el('div'); body.appendChild(list);
    f.addEventListener('submit', async (e) => { e.preventDefault(); const text = t.value.trim(); if (!text) return; b.disabled = true; try { await Live.db.collection('broadcasts').add({ text: text.slice(0, 500), ts: ts(), by: username }); t.value = ''; GD.toast('Sent to all members.'); } catch (ex) { GD.toast('Could not send.'); } b.disabled = false; });
    unsubs.push(Live.db.collection('broadcasts').orderBy('ts', 'desc').limit(30).onSnapshot((s) => {
      list.innerHTML = ''; if (s.empty) { list.appendChild(el('div', 'gd-empty', 'Nothing sent yet.')); return; }
      s.forEach((d) => { const v = d.data({ serverTimestamps: 'estimate' }), row = el('div', 'gd-item'), mid = el('div', 'gd-mid'); mid.append(el('b', '', v.text), el('span', '', when(v.ts)));
        const x = el('button', 'gd-btn gd-sm', 'Delete'); x.type = 'button'; x.onclick = () => { if (confirm('Delete this message for everyone?')) d.ref.delete().catch(() => GD.toast('Could not delete.')); }; row.append(mid, x); list.appendChild(row); });
    }, () => {}));
  }

  /* ====================================================================== Top Devotees (leaderboard) */
  function viewBoard(body) {
    let mode = 'month', rows = []; const chips = el('div', 'gd-chips'), list = el('div');
    body.append(el('div', 'gd-h', 'Top devotees'), chips, list);
    body.appendChild(el('div', 'gd-note', 'Ranked by confirmed tributes and gifts. A tribute appears here after the Goddess confirms the payment.'));
    function paint() {
      chips.innerHTML = ''; [['month', 'This month'], ['all', 'All time']].forEach(([k, l]) => { const c = el('button', 'gd-chip' + (mode === k ? ' on' : ''), l); c.type = 'button'; c.onclick = () => { mode = k; paint(); }; chips.appendChild(c); });
      const now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime(), tot = {};
      rows.forEach((r) => { if (mode === 'month' && tms(r.ts) < m0) return; tot[r.username] = (tot[r.username] || 0) + (Number(r.amount) || 0); });
      const top = Object.keys(tot).map((k) => [k, tot[k]]).sort((a, b) => b[1] - a[1]).slice(0, 10);
      list.innerHTML = ''; if (!top.length) { list.appendChild(el('div', 'gd-empty', 'No tributes here yet. Be the first.')); return; }
      top.forEach(([name, amt], i) => { const row = el('div', 'gd-item' + (name === username ? ' gd-me' : '')), mid = el('div', 'gd-mid'); mid.append(el('b', '', (['🥇', '🥈', '🥉'][i] || '#' + (i + 1)) + '  ' + name), el('span', '', GD.money(amt))); row.appendChild(mid); list.appendChild(row); });
    }
    paint();
    unsubs.push(Live.db.collection('tributes').orderBy('ts', 'desc').limit(500).onSnapshot((s) => { rows = s.docs.map((d) => d.data({ serverTimestamps: 'estimate' })); paint(); }, () => { list.innerHTML = ''; list.appendChild(el('div', 'gd-empty', 'The board is unavailable right now.')); }));
  }

  function stopBg() { bgUnsubs.forEach((f) => { try { f(); } catch (e) {} }); bgUnsubs = []; }
  function onAuth(u) {
    stopUnsubs(); stopBg(); grants = {};
    if (u) {
      const name = userOf(u.email), r = roleOf(name);
      if (r === 'none') { Live.auth.signOut(); return; }       // not one of ours (someone signed up through the API): refuse
      user = u; username = name; role = r;
      try { Live.db.collection('users').doc(u.uid).set({ username: name, role: r, lastLogin: ts() }, { merge: true }).catch(() => {}); } catch (e) {}
      if (r === 'member') {
        bgUnsubs.push(Live.db.collection('chats').doc(u.uid).onSnapshot((d) => setBadge(!!(d.exists && d.data().unreadMember && $('#gd-lounge').classList.contains('hidden')))));
        bgUnsubs.push(startBc());
        bgUnsubs.push(Live.db.collection('grants').where('uid', '==', u.uid).onSnapshot((s) => { grants = {}; s.forEach((g) => (grants[g.data().itemId] = true)); renderDrops(); if (tab === 'unlocked') render(); }));
      } else {
        bgUnsubs.push(Live.db.collection('chats').where('unreadAdmin', '==', true).onSnapshot((s) => setBadge(!s.empty && $('#gd-lounge').classList.contains('hidden'))));
      }
      document.documentElement.classList.remove('gd-locked'); closeLogin();
      if ($('#gd-lounge').classList.contains('hidden') && wasLoginAttempt) { wasLoginAttempt = false; GD.toast('Welcome, ' + name + '.'); openLounge(pendingTab); pendingTab = null; }
      else if (!$('#gd-lounge').classList.contains('hidden')) buildLounge();
    } else {
      user = null; username = ''; role = 'none'; setBadge(false); closeLounge(); renderDrops();
      if (CFG.requireLogin) openLogin();
    }
    labels(); updatePill();
  }
  let wasLoginAttempt = false;
  function labels() {
    const t = user ? (isAdmin() ? 'Admin' : 'Lounge') : 'Member Login';
    $$('[data-lounge-label]').forEach((n) => { n.textContent = n.closest('#mobile-bar') ? (user ? 'Chat' : 'Login') : (n.closest('#login-btn') ? (user ? username : 'Login') : t); });
  }
  function setBadge(on) { const b = $('#lounge-badge'); if (b) b.classList.toggle('hidden', !on); }

  /* ====================================================================== Lounge */
  function openLounge(which) {
    if (!user) { pendingTab = which || null; wasLoginAttempt = true; openLogin(); return; }
    buildLounge(which); show('#gd-lounge'); setBadge(false);
  }
  function closeLounge() { stopUnsubs(); hide('#gd-lounge'); }
  function stopUnsubs() { unsubs.forEach((f) => { try { f(); } catch (e) {} }); unsubs = []; }
  function tabsFor() {
    return isAdmin()
      ? [['inbox', 'Inbox'], ['broadcast', 'Broadcast'], ['live', 'Go Live'], ['board', 'Top Devotees'], ['studio', 'Drop Studio'], ['wishes', 'Wishlist & Cravings'], ['orders', 'Orders']].concat(role === 'super' ? [['control', 'Control']] : [])
      : [['chat', 'Chat with Drsika'], ['live', 'Live'], ['board', 'Top Devotees'], ['unlocked', 'My Unlocked'], ['orders', 'My Orders']];
  }
  function buildLounge(which) {
    $('#gd-who').textContent = username; $('#gd-role').textContent = roleLabel();
    const tabs = tabsFor(), box = $('#gd-tabs'); box.innerHTML = '';
    tabs.forEach(([id, label]) => { const b = el('button', 'gd-tab', label); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.tab = id; b.onclick = () => { tab = id; render(); }; box.appendChild(b); });
    tab = (which && tabs.some((t) => t[0] === which)) ? which : tabs[0][0]; render(); updatePill();
  }
  function render() {
    stopUnsubs(); repaintStudio = null; repaintWishes = null;
    $$('#gd-tabs .gd-tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false'));
    const body = $('#gd-body'); body.innerHTML = ''; body.className = 'gd-body'; body.scrollTop = 0;
    ({ chat: viewChat, unlocked: viewUnlocked, orders: viewOrders, inbox: viewInbox, live: viewLive, studio: viewStudio, wishes: viewWishes, control: viewControl, board: viewBoard, broadcast: viewBroadcast }[tab] || (() => {}))(body);
    paintBanner();
  }

  /* ====================================================================== Chat bubbles */
  function bubble(m, mine) {
    const b = el('div', 'gd-msg ' + (mine ? 'out' : 'in'));
    const who = m.from === 'goddess' ? 'Goddess Drsika' : m.from === 'admin' ? 'Admin' : null;
    if (who && !mine) b.appendChild(el('span', 'gd-who', who));
    b.appendChild(document.createTextNode(m.text));
    b.appendChild(el('small', '', when(m.ts)));
    return b;
  }
  function paintMsgs(list, snap, mineFn) {
    const stick = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    list.innerHTML = '';
    if (snap.empty) list.appendChild(el('div', 'gd-empty', 'No messages yet.'));
    snap.forEach((d) => { const m = d.data({ serverTimestamps: 'estimate' }); list.appendChild(bubble(m, mineFn(m))); });
    if (stick || snap.metadata.hasPendingWrites) list.scrollTop = list.scrollHeight;
  }
  function composer(onSend, placeholder) {
    const f = el('form', 'gd-compose'); const t = el('textarea'); t.rows = 1; t.maxLength = 1000; t.placeholder = placeholder; t.setAttribute('aria-label', 'Message');
    const b = el('button', 'gd-btn gd-gold', 'Send'); b.type = 'submit'; f.append(t, b);
    let last = 0;
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const text = t.value.trim(); if (!text) return;
      if (Date.now() - last < 1200) return; last = Date.now(); b.disabled = true;
      try { await onSend(text); t.value = ''; t.style.height = 'auto'; } catch (ex) { GD.toast('Message not sent. Try again.'); }
      b.disabled = false; t.focus();
    });
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } });
    t.addEventListener('input', () => { t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; });
    return f;
  }

  function viewChat(body) {
    body.classList.add('gd-flush'); const uid = user.uid;
    const wrap = el('div', 'gd-chat'); const note = el('div', 'gd-note', 'Private chat with Goddess Drsika. Be respectful: she replies when she can. Site admins can read this conversation.'); note.style.margin = '10px 12px 0';
    const list = el('div', 'gd-msgs'); wrap.append(note, list);
    const ref = Live.db.collection('chats').doc(uid);
    wrap.appendChild(composer(async (text) => {
      await ref.collection('messages').add({ from: 'member', text, ts: ts() });
      await ref.set({ username, last: text.slice(0, 80), lastTs: ts(), unreadAdmin: true }, { merge: true });
    }, 'Write to the Goddess…'));
    body.appendChild(wrap);
    unsubs.push(ref.collection('messages').orderBy('ts', 'asc').limitToLast(200).onSnapshot((s) => {
      paintMsgs(list, s, (m) => m.from === 'member');
      if (s.size) ref.set({ unreadMember: false }, { merge: true }).catch(() => {});
    }, () => { list.innerHTML = ''; list.appendChild(el('div', 'gd-empty', 'Chat is unavailable right now.')); }));
  }

  /* ---------- Admin inbox ---------- */
  function viewInbox(body) {
    body.classList.add('gd-flush');
    const split = el('div', 'gd-split'); const list = el('div', 'gd-list'); const pane = el('div', 'gd-pane'); split.append(list, pane); body.appendChild(split);
    let sel = null, threadUnsub = null;
    const emptyPane = () => { pane.innerHTML = ''; pane.appendChild(el('div', 'gd-empty', 'Pick a member on the left to read and reply.')); };
    emptyPane();
    function open(uid, name) {
      sel = uid; split.classList.add('gd-open'); if (threadUnsub) threadUnsub(); pane.innerHTML = '';
      const back = el('button', 'gd-btn gd-sm gd-back', '← All chats'); back.type = 'button'; back.onclick = () => { split.classList.remove('gd-open'); sel = null; if (threadUnsub) threadUnsub(); emptyPane(); paintRows(); };
      const head = el('div', 'gd-note', 'Chatting with ' + name); head.style.margin = '10px 12px 0';
      const msgs = el('div', 'gd-msgs'); const ref = Live.db.collection('chats').doc(uid);
      const form = composer(async (text) => {
        await ref.collection('messages').add({ from: role === 'goddess' ? 'goddess' : 'admin', text, ts: ts() });
        await ref.set({ last: (role === 'goddess' ? '' : 'Admin: ') + text.slice(0, 70), lastTs: ts(), unreadAdmin: false, unreadMember: true }, { merge: true });
      }, role === 'goddess' ? 'Reply as Goddess Drsika…' : 'Reply as Admin…');
      pane.append(back, head, msgs, form);
      threadUnsub = ref.collection('messages').orderBy('ts', 'asc').limitToLast(200).onSnapshot((s) => { paintMsgs(msgs, s, (m) => m.from !== 'member'); ref.set({ unreadAdmin: false }, { merge: true }).catch(() => {}); });
      paintRows();
    }
    unsubs.push(() => { if (threadUnsub) threadUnsub(); });
    let rows = [];
    function paintRows() {
      list.innerHTML = '';
      if (!rows.length) { list.appendChild(el('div', 'gd-empty', 'No conversations yet. They appear here when a member writes.')); return; }
      rows.forEach((r) => {
        const b = el('button', 'gd-row' + (r.id === sel ? ' on' : '')); b.type = 'button';
        b.append(el('b', '', r.username || r.id.slice(0, 6)), el('span', '', r.last || ''), el('span', '', when(r.lastTs)));
        if (r.unreadAdmin && r.id !== sel) b.appendChild(el('i', 'gd-dot'));
        b.onclick = () => open(r.id, r.username || 'member'); list.appendChild(b);
      });
    }
    unsubs.push(Live.db.collection('chats').orderBy('lastTs', 'desc').limit(150).onSnapshot((s) => { rows = s.docs.map((d) => Object.assign({ id: d.id }, d.data({ serverTimestamps: 'estimate' }))); paintRows(); }));
  }

  /* ====================================================================== Drops: public vault grid */
  function registerDrop(id, d) {
    drops[id] = d; GD.P[id] = { name: d.title, price: Number(d.price) || 0, suffix: ' — exclusive ' + (d.kind === 'video' ? 'video' : 'photo') + ' file' };
  }
  function renderDrops() {
    const grid = $('#drops-grid'); if (!grid) return; const ids = Object.keys(drops).sort((a, b) => ((drops[b].ts && drops[b].ts.seconds) || 9e9) - ((drops[a].ts && drops[a].ts.seconds) || 9e9));
    grid.innerHTML = ''; $('#drops').classList.toggle('hidden', !ids.length);
    ['#nav-drops', '#mnav-drops'].forEach((s) => { const n = $(s); if (n) { n.classList.toggle('hidden', !ids.length); if (s === '#mnav-drops' && ids.length) n.classList.add('block'); } });
    ids.forEach((id) => {
      const d = drops[id], mine = !!grants[id] || isAdmin();
      const card = el('div', 'glass-panel rounded-2xl overflow-hidden flex flex-col');
      const top = el('div', 'relative aspect-[3/4] bg-black overflow-hidden');
      const img = el('img', 'w-full h-full object-cover' + (mine && !isAdmin() ? '' : ' gd-blur')); img.src = d.thumb || PH; img.alt = 'Locked drop (blurred preview)'; img.setAttribute('data-img', id); img.loading = 'lazy'; top.appendChild(img); if (isAdmin()) { top.style.cursor = 'pointer'; top.onclick = () => openDrop(id); }
      if (!mine) { const lk = el('div', 'absolute inset-0 flex items-center justify-center pointer-events-none'); lk.innerHTML = '<svg viewBox="0 0 24 24" class="w-10 h-10 text-white/90 drop-shadow-lg" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'; top.appendChild(lk); }
      const pr = el('span', 'absolute top-2 left-2 px-2.5 py-1 rounded-full bg-black/70 border border-gold-500/50 text-gold-300 text-xs font-bold', GD.money(d.price)); top.appendChild(pr);
      top.appendChild(el('span', 'absolute top-2 right-2 px-2 py-1 rounded-full bg-black/60 text-[10px] text-gray-300 uppercase tracking-wider', d.kind === 'video' ? 'Video' : 'Photo'));
      const like = el('button', 'like-btn absolute bottom-2 right-2'); like.type = 'button'; like.setAttribute('data-like', id); like.setAttribute('aria-label', 'Like'); like.onclick = () => GD.like(id);
      like.innerHTML = '<svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg><span class="n">0</span>'; top.appendChild(like);
      card.appendChild(top);
      card.appendChild(el('div', 'px-3 pt-3 text-xs text-gray-300 min-h-[2.25rem]', d.title));
      const btn = el('button', 'm-3 py-2.5 rounded-xl bg-gradient-to-r from-gold-500 via-gold-400 to-gold-600 text-black font-bold font-royal uppercase tracking-wider text-[11px]'); btn.type = 'button';
      if (mine) { btn.textContent = isAdmin() ? 'Preview ▶' : 'Open ▶'; btn.onclick = () => openDrop(id); }
      else { btn.setAttribute('data-add', id); btn.setAttribute('data-label', 'Unlock'); btn.textContent = 'Unlock'; btn.onclick = () => GD.toggle(id); }
      card.appendChild(btn); grid.appendChild(card);
      GD.renderLike(id, GD.counts[id] || 0);
    });
    GD.renderCart();
  }
  function startDrops() {
    Live.db.collection('drops').orderBy('ts', 'desc').limit(80).onSnapshot((s) => {
      Object.keys(drops).forEach((k) => { delete drops[k]; delete GD.P[k]; });
      s.forEach((d) => registerDrop(d.id, d.data({ serverTimestamps: 'estimate' })));
      renderDrops(); if (repaintStudio) repaintStudio(); if (tab === 'unlocked') render();
    }, (e) => console.warn('drops', e));
  }

  /* ---------- open / view an unlocked drop ---------- */
  async function storageRef(path) {
    if (!fb.storage) await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-storage-compat.js');
    const fc = CFG.firebase || {};
    const st = fc.storageBucket ? fb.storage() : fb.storage('gs://' + fc.projectId + '.firebasestorage.app');
    return st.ref(path);
  }
  async function openDrop(id) {
    const d = drops[id]; if (!d) return;
    const box = $('#gd-viewer-box'); box.innerHTML = ''; box.appendChild(el('div', 'gd-note', 'Opening…')); show('#gd-viewer');
    try {
      const priv = await Live.db.collection('drops_private').doc(id).get(); if (!priv.exists) throw new Error('missing');
      const p = priv.data(); const url = p.url || await (await storageRef(p.path)).getDownloadURL();
      box.innerHTML = '';
      if (p.url && !/\.(mp4|webm|mov|m4v|jpe?g|png|webp|gif)(\?|$)/i.test(p.url)) {
        box.appendChild(el('div', 'gd-note', d.title + ' is hosted at an external link.'));
      } else if (d.kind === 'video') { const v = document.createElement('video'); v.src = url; v.controls = true; v.autoplay = true; v.playsInline = true; v.setAttribute('controlsList', 'nodownload'); box.appendChild(v); }
      else { const i = document.createElement('img'); i.src = url; i.alt = d.title; box.appendChild(i); }
      const row = el('div', ''); row.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap';
      const a = el('a', 'gd-btn gd-gold', 'Open / Download'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.download = p.name || '';
      const c = el('button', 'gd-btn', 'Close'); c.type = 'button'; c.onclick = closeViewer; row.append(a, c); box.appendChild(row);
    } catch (e) { box.innerHTML = ''; box.appendChild(el('div', 'gd-note', 'This file could not be opened. If you just paid, wait for the Goddess to confirm your payment.')); const c = el('button', 'gd-btn', 'Close'); c.type = 'button'; c.onclick = closeViewer; box.appendChild(c); }
  }
  function closeViewer() { const b = $('#gd-viewer-box'); $$('video', b).forEach((v) => v.pause()); b.innerHTML = ''; hide('#gd-viewer'); }

  /* ====================================================================== Member: unlocked + orders */
  function viewUnlocked(body) {
    const ids = Object.keys(grants).filter((id) => drops[id]);
    if (!ids.length) { body.appendChild(el('div', 'gd-empty', 'Nothing unlocked yet. Buy a drop from the vault, pay by UPI, and it appears here once the Goddess confirms your payment.')); return; }
    ids.forEach((id) => {
      const d = drops[id], row = el('div', 'gd-item'); const im = el('img', 'gd-thumb gd-blur'); im.src = d.thumb || PH; im.alt = '';
      const mid = el('div', 'gd-mid'); mid.append(el('b', '', d.title), el('span', '', (d.kind === 'video' ? 'Video' : 'Photo') + ' · unlocked'));
      const b = el('button', 'gd-btn gd-gold gd-sm', 'Open'); b.type = 'button'; b.onclick = () => openDrop(id); row.append(im, mid, b); body.appendChild(row);
    });
  }
  const itemName = (id) => (GD.P[id] && GD.P[id].name) || (wishes[id] && wishes[id].title) || id;
  function viewOrders(body) {
    const admin = isAdmin(); let all = [], filter = 'pending';
    const stats = el('div', 'gd-stats'), chips = el('div', 'gd-chips'), list = el('div');
    if (admin) body.append(stats);
    body.append(chips, list);
    if (admin) body.appendChild(el('div', 'gd-note', 'UPI cannot tell the website that money arrived. Rows are payment attempts. Check your UPI app or bank, then tap “Confirm”. Confirming unlocks the member’s drops and counts the row in the totals above.'));
    const q = admin ? Live.db.collection('intents').orderBy('ts', 'desc').limit(200) : Live.db.collection('intents').where('uid', '==', user.uid);
    function paint() {
      chips.innerHTML = ''; [['pending', 'Awaiting'], ['paid', 'Confirmed'], ['all', 'All']].forEach(([k, l]) => { const c = el('button', 'gd-chip' + (filter === k ? ' on' : ''), l); c.type = 'button'; c.onclick = () => { filter = k; paint(); }; chips.appendChild(c); });
      if (admin) { const sum = (f) => all.filter(f).reduce((s, o) => s + (Number(o.total) || 0), 0); stats.innerHTML = ''; [['Confirmed', GD.money(sum((o) => o.status === 'paid'))], ['Awaiting', GD.money(sum((o) => o.status !== 'paid'))], ['Attempts', String(all.length)]].forEach(([k, v]) => { const s = el('div', 'gd-stat'); s.append(el('small', '', k), el('b', '', v)); stats.appendChild(s); }); }
      const rows = all.filter((o) => filter === 'all' || (filter === 'paid') === (o.status === 'paid'));
      list.innerHTML = ''; if (!rows.length) { list.appendChild(el('div', 'gd-empty', 'Nothing here.')); return; }
      rows.forEach((o) => {
        const row = el('div', 'gd-item'); row.style.flexWrap = 'wrap'; const mid = el('div', 'gd-mid');
        const names = (o.items || []).map(itemName).join(', ');
        mid.append(el('b', '', (o.code || o.id) + ' · ' + GD.money(o.total || 0)), el('span', '', [o.type, admin ? (o.username || 'guest') : '', names, when(o.ts)].filter(Boolean).join(' · ')));
        const st = el('span', 'gd-pill ' + (o.status === 'paid' ? 'ok' : 'wait'), o.status === 'paid' ? 'Confirmed' : 'Awaiting'); row.append(mid, st);
        if (admin) {
          const b = el('button', 'gd-btn gd-sm ' + (o.status === 'paid' ? '' : 'gd-gold'), o.status === 'paid' ? 'Undo' : 'Confirm'); b.type = 'button'; b.onclick = async () => { b.disabled = true; try { await setPaid(o, o.status !== 'paid'); } catch (e) { GD.toast('Could not update.'); b.disabled = false; } }; row.appendChild(b);
        }
        list.appendChild(row);
      });
    }
    unsubs.push(q.onSnapshot((s) => { all = s.docs.map((d) => Object.assign({ id: d.id }, d.data({ serverTimestamps: 'estimate' }))); all.sort((a, b) => (b.ts && b.ts.seconds || 0) - (a.ts && a.ts.seconds || 0)); paint(); }, () => { list.innerHTML = ''; list.appendChild(el('div', 'gd-empty', 'Orders are unavailable right now.')); }));
  }
  async function setPaid(o, paid) {
    const batch = Live.db.batch(); const ref = Live.db.collection('intents').doc(o.id);
    batch.update(ref, paid ? { status: 'paid', paidAt: ts(), paidBy: username } : { status: 'pending', paidAt: fb.firestore.FieldValue.delete(), paidBy: fb.firestore.FieldValue.delete() });
    if (o.uid) (o.items || []).filter((id) => drops[id]).forEach((id) => {
      const g = Live.db.collection('grants').doc(o.uid + '_' + id);
      paid ? batch.set(g, { uid: o.uid, itemId: id, code: o.code || '', ts: ts() }) : batch.delete(g);
    });
    if (o.type === 'gift') (o.items || []).filter((id) => wishes[id]).forEach((id) => { const n = Number(o.total) || 0; batch.update(Live.db.collection('wishes').doc(id), { raised: fb.firestore.FieldValue.increment(paid ? n : -n) }); });
    if ((o.type === 'tribute' || o.type === 'gift') && o.username) {
      const tr = Live.db.collection('tributes').doc(o.id);
      paid ? batch.set(tr, { username: o.username, amount: Number(o.total) || 0, live: String(o.code || '').indexOf('LIVE-') === 0, ts: ts() }) : batch.delete(tr);
    }
    await batch.commit(); GD.toast(paid ? 'Confirmed' + (o.uid ? ' · drops unlocked' : '') : 'Reverted');
  }

  /* ====================================================================== Drop Studio (drag & drop) */
  function makeThumb(file) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file), done = (v) => { URL.revokeObjectURL(url); resolve(v); };
      const draw = (src, w, h) => { try { const tw = 36, th = Math.max(8, Math.round(tw * h / w)); const c = document.createElement('canvas'); c.width = tw; c.height = th; c.getContext('2d').drawImage(src, 0, 0, tw, th); done(c.toDataURL('image/jpeg', 0.6)); } catch (e) { done(''); } };
      if (file.type.startsWith('video/')) {
        const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url; let fin = false;
        const bail = setTimeout(() => { if (!fin) { fin = true; done(''); } }, 12000);
        v.onloadeddata = () => { try { v.currentTime = Math.min(1, (v.duration || 2) * 0.1); } catch (e) {} };
        v.onseeked = () => { if (fin) return; fin = true; clearTimeout(bail); draw(v, v.videoWidth || 36, v.videoHeight || 48); };
        v.onerror = () => { if (!fin) { fin = true; clearTimeout(bail); done(''); } };
      } else { const i = new Image(); i.onload = () => draw(i, i.naturalWidth, i.naturalHeight); i.onerror = () => done(''); i.src = url; }
    });
  }
  function viewStudio(body) {
    body.appendChild(el('div', 'gd-h', 'Drop a file to sell it')); body.firstChild.style.marginTop = '0';
    const zone = el('div', 'gd-drop'); zone.tabIndex = 0; zone.setAttribute('role', 'button'); zone.setAttribute('aria-label', 'Choose or drop video or photo files');
    zone.innerHTML = '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/></svg><b>Drag &amp; drop videos or photos here</b><span>or tap to choose files · set a title and price · then Publish. It goes live in the vault instantly.</span>';
    const input = document.createElement('input'); input.type = 'file'; input.accept = 'video/*,image/*'; input.multiple = true; input.hidden = true;
    const drafts = el('div'); body.append(zone, input, drafts);
    zone.onclick = () => input.click(); zone.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } };
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('over'); }));
    zone.addEventListener('drop', (e) => addFiles(e.dataTransfer.files)); input.onchange = () => { addFiles(input.files); input.value = ''; };
    const MAX = 2 * 1024 * 1024 * 1024;
    function addFiles(fl) {
      Array.from(fl || []).forEach((f) => {
        if (!/^(video|image)\//.test(f.type)) return GD.toast('Skipped ' + f.name + ': only videos and photos.');
        if (f.size > MAX) return GD.toast('Skipped ' + f.name + ': over 2 GB.');
        draft(f);
      });
    }
    function draft(file) {
      const card = el('div', 'gd-draft'); const im = el('img'); im.alt = ''; im.src = PH; const col = el('div');
      const g = el('div', 'gd-grid2'); const title = el('input', 'gd-field'); title.value = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80); title.placeholder = 'Title'; title.setAttribute('aria-label', 'Title'); title.style.marginTop = '0';
      const price = el('input', 'gd-field'); price.type = 'number'; price.min = '1'; price.inputMode = 'numeric'; price.value = '500'; price.placeholder = '₹ price'; price.setAttribute('aria-label', 'Price in rupees'); price.style.marginTop = '0'; g.append(title, price);
      const meta = el('div', 'gd-sub', file.name + ' · ' + fmtSize(file.size)); meta.style.margin = '8px 0';
      const bar = el('div', 'gd-bar'); const fill = el('i'); bar.appendChild(fill); const msg = el('div', 'gd-sub'); msg.style.marginTop = '6px';
      const acts = el('div'); acts.style.cssText = 'display:flex;gap:8px;margin-top:10px'; const pub = el('button', 'gd-btn gd-gold', 'Publish for ₹500'); pub.type = 'button'; const rm = el('button', 'gd-btn', 'Remove'); rm.type = 'button'; acts.append(pub, rm);
      col.append(g, meta, bar, msg, acts); card.append(im, col); drafts.prepend(card);
      let thumb = ''; const thumbP = makeThumb(file).then((t) => { thumb = t; if (t) im.src = t; });
      price.oninput = () => { pub.textContent = 'Publish for ₹' + (Number(price.value) || 0); };
      rm.onclick = () => card.remove();
      pub.onclick = async () => {
        const p = Math.round(Number(price.value)), t = title.value.trim();
        if (!t) return GD.toast('Give it a title.'); if (!(p >= 1 && p <= 1000000)) return GD.toast('Enter a price in rupees.');
        pub.disabled = rm.disabled = title.disabled = price.disabled = true; msg.textContent = 'Uploading…'; await thumbP;
        const id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), path = 'drops/' + id + '/' + safeName(file.name);
        try {
          const ref = await storageRef(path); const task = ref.put(file, { contentType: file.type });
          await new Promise((res, rej) => task.on('state_changed', (s) => { const pc = Math.round(s.bytesTransferred / s.totalBytes * 100); fill.style.width = pc + '%'; msg.textContent = 'Uploading… ' + pc + '%'; }, rej, res));
          const batch = Live.db.batch();
          batch.set(Live.db.collection('drops').doc(id), { title: t, price: p, kind: file.type.startsWith('video/') ? 'video' : 'photo', thumb, ts: ts(), by: username });
          batch.set(Live.db.collection('drops_private').doc(id), { path, name: file.name, size: file.size, contentType: file.type });
          await batch.commit(); fill.style.width = '100%'; msg.textContent = 'Live in the vault ✓'; pub.remove(); rm.textContent = 'Done'; rm.disabled = false; GD.toast('Published: ' + t);
        } catch (e) {
          console.warn(e); pub.disabled = rm.disabled = title.disabled = price.disabled = false;
          msg.textContent = (e && /unauthorized|permission/i.test(e.code + e.message)) ? 'Not allowed: publish the storage rules (see SETUP-MEMBERS.md).' : (e && e.code === 'storage/retry-limit-exceeded') ? 'Connection too slow, try again.' : 'Upload failed (' + ((e && e.code) || 'unknown') + '). Storage is probably not switched on yet: use “Add a drop by link” below instead.';
        }
      };
    }

    body.appendChild(el('div', 'gd-h', 'Or add a drop by link'));
    const lf = el('form'); lf.style.cssText = 'display:grid;grid-template-columns:1fr 110px;gap:8px';
    const lt = el('input', 'gd-field'); lt.placeholder = 'Title'; lt.style.marginTop = '0'; const lp = el('input', 'gd-field'); lp.type = 'number'; lp.placeholder = '₹ price'; lp.style.marginTop = '0';
    const lu = el('input', 'gd-field'); lu.type = 'url'; lu.placeholder = 'https:// link to the file (Drive, Mega, Dropbox…)'; lu.style.cssText = 'grid-column:1/-1;margin-top:0'; const lk = el('select', 'gd-field'); lk.style.cssText = 'margin-top:0'; lk.innerHTML = '<option value="video">Video</option><option value="photo">Photo</option>';
    const lb = el('button', 'gd-btn gd-gold', 'Add drop'); lb.type = 'submit'; const lpic = el('input', 'gd-field'); lpic.type = 'file'; lpic.accept = 'image/*'; lpic.style.cssText = 'grid-column:1/-1;margin-top:0'; lpic.setAttribute('aria-label', 'Preview picture (optional)'); lf.append(lt, lp, lu, lpic, lk, lb); body.appendChild(el('div', 'gd-note', 'No Storage needed here: host the file on Google Drive, Mega or Dropbox, paste its link, and add a small preview picture (it is shown heavily blurred).')); body.appendChild(lf);
    lf.onsubmit = async (e) => {
      e.preventDefault(); const p = Math.round(Number(lp.value)), t = lt.value.trim(); if (!t || !(p >= 1) || !/^https:\/\//i.test(lu.value.trim())) return GD.toast('Title, price and an https:// link are needed.');
      const id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      try { const th = lpic.files[0] ? await makeThumb(lpic.files[0]) : ''; const batch = Live.db.batch(); batch.set(Live.db.collection('drops').doc(id), { title: t, price: p, kind: lk.value, thumb: th, ts: ts(), by: username }); batch.set(Live.db.collection('drops_private').doc(id), { url: lu.value.trim() }); await batch.commit(); lf.reset(); GD.toast('Added: ' + t); } catch (ex) { GD.toast('Could not add that drop.'); }
    };

    body.appendChild(el('div', 'gd-h', 'Published drops'));
    const pubList = el('div'); body.appendChild(pubList);
    function paintPub() {
      pubList.innerHTML = ''; const ids = Object.keys(drops).sort((a, b) => ((drops[b].ts && drops[b].ts.seconds) || 9e9) - ((drops[a].ts && drops[a].ts.seconds) || 9e9));
      if (!ids.length) return pubList.appendChild(el('div', 'gd-empty', 'Nothing published yet. Drop a file above.'));
      ids.forEach((id) => {
        const d = drops[id], row = el('div', 'gd-item'); const im = el('img', 'gd-thumb'); im.src = d.thumb || PH; im.alt = ''; const mid = el('div', 'gd-mid'); mid.append(el('b', '', d.title), el('span', '', [GD.money(d.price), d.kind, 'by ' + (d.by || '?'), when(d.ts)].filter(Boolean).join(' · ')));
        const vw = el('button', 'gd-btn gd-sm gd-gold', 'View full'); vw.type = 'button'; vw.onclick = () => openDrop(id);
        const ed = el('button', 'gd-btn gd-sm', 'Edit'); ed.type = 'button'; ed.onclick = async () => { const t = prompt('Title', d.title); if (t === null) return; const p = prompt('Price in ₹', d.price); if (p === null) return; const n = Math.round(Number(p)); if (!t.trim() || !(n >= 1)) return GD.toast('Invalid title or price.'); try { await Live.db.collection('drops').doc(id).update({ title: t.trim().slice(0, 80), price: n }); } catch (e) { GD.toast('Could not save.'); } };
        const del = el('button', 'gd-btn gd-sm gd-danger', 'Delete'); del.type = 'button'; del.onclick = async () => { if (!confirm('Delete “' + d.title + '” from the vault? Members who already bought it lose access.')) return; try { const pv = await Live.db.collection('drops_private').doc(id).get(); const b = Live.db.batch(); b.delete(Live.db.collection('drops').doc(id)); b.delete(Live.db.collection('drops_private').doc(id)); await b.commit(); if (pv.exists && pv.data().path) { try { (await storageRef(pv.data().path)).delete(); } catch (e) {} } GD.toast('Deleted.'); } catch (e) { GD.toast('Could not delete.'); } };
        row.append(im, mid, vw, ed, del); pubList.appendChild(row);
      });
    }
    paintPub(); repaintStudio = paintPub;
  }

  /* ====================================================================== Super-admin control */
  function viewControl(body) {
    body.appendChild(el('div', 'gd-h', 'Members who have logged in')); body.firstChild.style.marginTop = '0';
    const ml = el('div'); body.appendChild(ml); let members = [];
    const gSel = el('select', 'gd-field'); const gUser = el('select', 'gd-field');
    function paintMembers() {
      ml.innerHTML = ''; if (!members.length) ml.appendChild(el('div', 'gd-empty', 'Nobody has logged in yet.'));
      members.forEach((m) => { const r = el('div', 'gd-item'); const mid = el('div', 'gd-mid'); mid.append(el('b', '', m.username), el('span', '', 'last login ' + when(m.lastLogin))); r.appendChild(mid); ml.appendChild(r); });
      gUser.innerHTML = ''; members.forEach((m) => { const o = el('option', '', m.username); o.value = m.id; gUser.appendChild(o); });
    }
    unsubs.push(Live.db.collection('users').orderBy('username').limit(200).onSnapshot((s) => { members = s.docs.map((d) => Object.assign({ id: d.id }, d.data({ serverTimestamps: 'estimate' }))).filter((m) => m.role === 'member'); paintMembers(); }));
    body.appendChild(el('div', 'gd-h', 'Manual unlock'));
    body.appendChild(el('div', 'gd-note', 'Unlock a drop for a member without an order (gift, refund, mistake fix).'));
    const gf = el('form'); gf.style.cssText = 'display:grid;grid-template-columns:1fr 1fr auto;gap:8px;margin-top:8px'; gSel.style.marginTop = gUser.style.marginTop = '0';
    Object.keys(drops).forEach((id) => { const o = el('option', '', drops[id].title); o.value = id; gSel.appendChild(o); });
    const gb = el('button', 'gd-btn gd-gold', 'Unlock'); gb.type = 'submit'; gf.append(gUser, gSel, gb); body.appendChild(gf);
    gf.onsubmit = async (e) => { e.preventDefault(); if (!gUser.value || !gSel.value) return; try { await Live.db.collection('grants').doc(gUser.value + '_' + gSel.value).set({ uid: gUser.value, itemId: gSel.value, code: 'MANUAL', ts: ts() }); GD.toast('Unlocked.'); } catch (ex) { GD.toast('Failed.'); } };

    const wl = (CFG.wishlist || []).filter((i) => i && i.id);
    if (wl.length) {
      body.appendChild(el('div', 'gd-h', 'Wishlist progress (₹ received)'));
      wl.forEach((it) => {
        const r = el('div', 'gd-item'); const mid = el('div', 'gd-mid'); mid.append(el('b', '', it.name), el('span', '', 'target ' + GD.money(it.price)));
        const inp = el('input', 'gd-field'); inp.type = 'number'; inp.min = '0'; inp.value = it.raised || 0; inp.style.cssText = 'width:110px;margin:0';
        Live.db.collection('wishlist').doc(it.id).get().then((d) => { if (d.exists && d.data().raised != null) inp.value = d.data().raised; }).catch(() => {});
        const sv = el('button', 'gd-btn gd-sm gd-gold', 'Save'); sv.type = 'button'; sv.onclick = async () => { try { await Live.db.collection('wishlist').doc(it.id).set({ raised: Math.max(0, Number(inp.value) || 0) }, { merge: true }); GD.toast('Saved.'); } catch (e) { GD.toast('Could not save.'); } };
        r.append(mid, inp, sv); body.appendChild(r);
      });
    }
  }


  /* ====================================================================== Wishlist & Cravings (live, from links) */
  const wishes = {};
  let repaintWishes = null;
  // Known shops and short share-links get a proper name; any other site is named from its web address (nike.com -> Nike).
  const BRANDS = [[/zepto/i, 'Zepto'], [/blinkit|grofers/i, 'Blinkit'], [/zomato|zoma\.to/i, 'Zomato'], [/swiggy|instamart/i, 'Swiggy'], [/bigbasket/i, 'BigBasket'],
    [/amazon|amzn|(^|\.)a\.co$/i, 'Amazon'], [/flipkart|fkrt/i, 'Flipkart'], [/myntra|myntr\.it/i, 'Myntra'], [/ajio/i, 'AJIO'], [/nykaa/i, 'Nykaa'], [/meesho/i, 'Meesho'], [/tatacliq/i, 'Tata CLiQ'],
    [/nike/i, 'Nike'], [/adidas/i, 'Adidas'], [/puma/i, 'Puma'], [/hm\.com|(^|\.)h&m/i, 'H&M'], [/zara/i, 'Zara'], [/apple\.com/i, 'Apple'], [/lenskart/i, 'Lenskart'], [/sephora/i, 'Sephora'], [/shein/i, 'SHEIN'], [/decathlon/i, 'Decathlon'], [/ikea/i, 'IKEA'], [/croma/i, 'Croma']];
  function brandOf(u) {
    try {
      const h = new URL(u).hostname.toLowerCase(); for (const [re, n] of BRANDS) if (re.test(h)) return n;
      const skip = /^(www|m|shop|store|stores|in|us|uk|en|app|link|go|click|l|dl)$/, tld = /^(com|in|co|org|net|io|app|shop|store|me|to|ly|link|onelink)$/;
      const parts = h.split('.').filter((x) => x && !skip.test(x) && !tld.test(x)); const w = parts[parts.length - 1] || h;
      return w.charAt(0).toUpperCase() + w.slice(1);
    } catch (e) { return ''; }
  }
  const safeUrl = (u) => /^https:\/\/[^\s]+$/i.test(String(u || '')) ? u : '';
  const safeImgSrc = (u) => /^(https:\/\/[^\s]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/i.test(String(u || '')) ? u : '';
  const tsec = (w) => (w.ts && w.ts.seconds) || 9e9;
  function wishList(kind) {
    return Object.keys(wishes).map((id) => Object.assign({ id }, wishes[id])).filter((w) => w.kind === kind).sort((a, b) => tsec(b) - tsec(a))
      .map((w) => ({ id: w.id, name: w.title, price: Number(w.price) || 0, image: w.img || '', url: w.url || '', note: w.note || '', raised: Number(w.raised) || 0, kind: w.kind }));
  }
  function linkEl(it) {
    const u = safeUrl(it.url); if (!u) return null;
    const a = el('a', 'inline-flex items-center gap-1 text-[11px] text-gold-300 underline'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow'; a.textContent = 'View on ' + (brandOf(u) || 'link') + ' ↗'; return a;
  }
  window.GDWishes = { items: wishList, linkEl };
  function renderCravings() {
    const sec = $('#cravings'), grid = $('#cravings-grid'); if (!sec) return;
    const items = wishList('craving').filter((w) => w.price > 0 && w.raised < w.price);
    sec.classList.toggle('hidden', !items.length);
    ['#nav-cravings', '#mnav-cravings'].forEach((s) => { const n = $(s); if (n) { n.classList.toggle('hidden', !items.length); if (s === '#mnav-cravings' && items.length) n.classList.add('block'); } });
    grid.innerHTML = '';
    items.forEach((it) => {
      const card = el('div', 'glass-panel rounded-2xl overflow-hidden flex flex-col'); const top = el('div', 'relative aspect-square bg-obsidian-900 flex items-center justify-center overflow-hidden');
      const src = safeImgSrc(it.image);
      if (src) { const im = el('img', 'w-full h-full object-cover'); im.src = src; im.alt = it.name; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.onerror = () => { im.remove(); top.appendChild(el('span', 'text-4xl', '🍽')); }; top.appendChild(im); } else top.appendChild(el('span', 'text-4xl', '🍽'));
      const br = brandOf(it.url); if (br) top.appendChild(el('span', 'absolute top-2 left-2 px-2 py-1 rounded-full bg-black/70 border border-gold-500/40 text-gold-300 text-[10px] uppercase tracking-wider', br));
      top.appendChild(el('span', 'absolute top-2 right-2 px-2.5 py-1 rounded-full bg-black/70 text-gold-300 text-xs font-bold', GD.money(it.price)));
      const body = el('div', 'p-3 flex flex-col gap-2 flex-1'); body.appendChild(el('div', 'text-sm text-white font-semibold leading-snug', it.name));
      if (it.note) body.appendChild(el('div', 'text-[11px] text-gray-400', it.note));
      const lk = linkEl(it); if (lk) body.appendChild(lk);
      const rem = it.price - it.raised; const b = el('button', 'mt-auto py-2.5 rounded-xl bg-gradient-to-r from-gold-500 via-gold-400 to-gold-600 text-black font-bold font-royal uppercase tracking-wider text-[11px]', 'Treat ' + GD.money(rem)); b.type = 'button'; b.onclick = () => window.App.gift(it.id, rem); body.appendChild(b);
      card.append(top, body); grid.appendChild(card);
    });
  }
  function startWishes() {
    Live.db.collection('wishes').orderBy('ts', 'desc').limit(150).onSnapshot((s) => {
      Object.keys(wishes).forEach((k) => delete wishes[k]); s.forEach((d) => (wishes[d.id] = d.data({ serverTimestamps: 'estimate' })));
      GD.renderWishlist(); renderCravings(); if (repaintWishes) repaintWishes();
    }, (e) => console.warn('wishes', e));
  }
  function compressPhoto(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), i = new Image();
      i.onload = () => { URL.revokeObjectURL(url); let max = 560, q = 0.74, out = '';
        for (let k = 0; k < 5; k++) { const sc = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * sc)); c.height = Math.max(1, Math.round(i.naturalHeight * sc)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q); if (out.length <= 120000) break; max = Math.round(max * 0.8); q -= 0.08; }
        out.length <= 140000 ? resolve(out) : reject(new Error('too big')); };
      i.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); }; i.src = url;
    });
  }
  function viewWishes(body) {
    let kind = 'wish', img = '';
    const h = el('div', 'gd-h', 'Add to the app'); h.style.marginTop = '0'; body.appendChild(h);
    const chips = el('div', 'gd-chips'); [['wish', 'Wishlist item'], ['craving', 'Craving (Zepto, Blinkit, Zomato…)']].forEach(([k, l]) => { const c = el('button', 'gd-chip' + (k === kind ? ' on' : ''), l); c.type = 'button'; c.onclick = () => { kind = k; $$('.gd-chip', chips).forEach((x) => x.classList.toggle('on', x === c)); }; chips.appendChild(c); }); body.appendChild(chips);
    const f = el('form'); f.style.cssText = 'display:grid;gap:8px';
    const url = el('input', 'gd-field'); url.type = 'url'; url.placeholder = 'Paste the product or food link (https://…)'; url.style.marginTop = '0';
    const fetchBtn = el('button', 'gd-btn', 'Auto-fill title & picture from link'); fetchBtn.type = 'button';
    const title = el('input', 'gd-field'); title.placeholder = 'Name, e.g. Lays Magic Masala (2 packs)'; title.maxLength = 100; title.style.marginTop = '0';
    const price = el('input', 'gd-field'); price.type = 'number'; price.min = '1'; price.inputMode = 'numeric'; price.placeholder = 'Price in ₹ (check it on the app)'; price.style.marginTop = '0';
    const note = el('input', 'gd-field'); note.placeholder = 'Optional note, e.g. “midnight snack”'; note.maxLength = 140; note.style.marginTop = '0';
    const row = el('div'); row.style.cssText = 'display:flex;gap:10px;align-items:center'; const prev = el('img', 'gd-thumb'); prev.src = PH; prev.alt = '';
    const pick = el('button', 'gd-btn gd-sm', 'Choose a photo / screenshot'); pick.type = 'button'; const file = document.createElement('input'); file.type = 'file'; file.accept = 'image/*'; file.hidden = true;
    const imgUrl = el('input', 'gd-field'); imgUrl.placeholder = 'or paste a picture link'; imgUrl.style.cssText = 'margin-top:0;flex:1;min-width:0';
    const col = el('div'); col.style.cssText = 'display:grid;gap:6px;flex:1;min-width:0'; col.append(pick, imgUrl); row.append(prev, col, file);
    const add = el('button', 'gd-btn gd-gold', 'Add to the app'); add.type = 'submit';
    f.append(url, fetchBtn, title, price, note, row, add); body.appendChild(f);
    body.appendChild(el('div', 'gd-note', 'Auto-fill asks a free preview service (microlink.io) to read the link. Zepto, Blinkit and Zomato often refuse it. If so, take a screenshot of the item and use “Choose a photo”, which always works.'));
    const setImg = (v) => { img = v; prev.src = safeImgSrc(v) || PH; imgUrl.value = /^data:/.test(v) ? '' : v; };
    imgUrl.oninput = () => { img = imgUrl.value.trim(); prev.src = safeImgSrc(img) || PH; };
    pick.onclick = () => file.click();
    file.onchange = async () => { const fl = file.files[0]; file.value = ''; if (!fl) return; try { setImg(await compressPhoto(fl)); } catch (e) { GD.toast('Could not use that photo.'); } };
    fetchBtn.onclick = async () => {
      const u = url.value.trim(); if (!/^https:\/\//i.test(u)) return GD.toast('Paste an https:// link first.');
      fetchBtn.disabled = true; fetchBtn.textContent = 'Reading the link…';
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
        const r = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(u), { signal: ctl.signal }); clearTimeout(t);
        const d = ((await r.json()) || {}).data || {}; const im = (d.image && d.image.url) || (d.logo && d.logo.url) || '';
        if (d.title && !title.value) title.value = String(d.title).replace(/\s+/g, ' ').slice(0, 100); if (im) setImg(im);
        if (!d.title && !im) throw new Error('empty'); GD.toast('Filled in from the link. Check it, add the price, then add.');
      } catch (e) { GD.toast('Could not read that page. Use a screenshot instead.'); }
      fetchBtn.disabled = false; fetchBtn.textContent = 'Auto-fill title & picture from link';
    };
    f.onsubmit = async (e) => {
      e.preventDefault(); const t = title.value.trim(), p = Math.round(Number(price.value)), u = url.value.trim();
      if (!t) return GD.toast('Give it a name.'); if (!(p >= 1 && p <= 1000000)) return GD.toast('Enter the price in ₹.'); if (u && !/^https:\/\/[^\s]+$/i.test(u)) return GD.toast('The link must start with https://');
      const finalImg = safeImgSrc(imgUrl.value.trim() || img) || safeImgSrc(img);
      add.disabled = true;
      try { await Live.db.collection('wishes').add({ kind, title: t, price: p, url: u, img: finalImg, note: note.value.trim(), raised: 0, ts: ts(), by: username }); f.reset(); setImg(''); GD.toast('Added. It is live on the site.'); } catch (ex) { GD.toast('Could not add. Are the new rules published?'); }
      add.disabled = false;
    };
    body.appendChild(el('div', 'gd-h', 'Your list'));
    const list = el('div'); body.appendChild(list);
    function paint() {
      list.innerHTML = ''; const all = wishList('wish').concat(wishList('craving'));
      if (!all.length) return list.appendChild(el('div', 'gd-empty', 'Nothing added yet.'));
      all.forEach((w) => {
        const r = el('div', 'gd-item'); r.style.flexWrap = 'wrap'; const im = el('img', 'gd-thumb'); im.src = safeImgSrc(w.image) || PH; im.alt = ''; im.referrerPolicy = 'no-referrer'; im.onerror = () => { im.src = PH; };
        const mid = el('div', 'gd-mid'); const done = w.price > 0 && w.raised >= w.price;
        mid.append(el('b', '', w.name), el('span', '', [w.kind === 'wish' ? 'Wishlist' : 'Craving', brandOf(w.url), GD.money(w.price), 'received ' + GD.money(w.raised), done ? 'DONE' : ''].filter(Boolean).join(' · ')));
        const dn = el('button', 'gd-btn gd-sm', done ? 'Reopen' : 'Mark done'); dn.type = 'button'; dn.onclick = () => Live.db.collection('wishes').doc(w.id).update({ raised: done ? 0 : w.price }).catch(() => GD.toast('Failed.'));
        const ed = el('button', 'gd-btn gd-sm', 'Edit'); ed.type = 'button'; ed.onclick = async () => { const t = prompt('Name', w.name); if (t === null) return; const p = prompt('Price in ₹', w.price); if (p === null) return; const n = Math.round(Number(p)); if (!t.trim() || !(n >= 1)) return GD.toast('Invalid.'); try { await Live.db.collection('wishes').doc(w.id).update({ title: t.trim().slice(0, 100), price: n }); } catch (e) { GD.toast('Could not save.'); } };
        const del = el('button', 'gd-btn gd-sm gd-danger', 'Delete'); del.type = 'button'; del.onclick = async () => { if (!confirm('Remove “' + w.name + '” from the site?')) return; try { await Live.db.collection('wishes').doc(w.id).delete(); } catch (e) { GD.toast('Could not delete.'); } };
        r.append(im, mid, dn, ed, del); list.appendChild(r);
      });
    }
    paint(); repaintWishes = paint;
  }


  /* ====================================================================== LIVE (members only) */
  const LIVE_DEFAULTS = { maxVideo: 6, maxAudio: 25, videoKbps: 800, audioKbps: 48,
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' },
      { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }] };
  const LC = () => Object.assign({}, LIVE_DEFAULTS, CFG.live || {});
  const AGORA_SDK = 'https://download.agora.io/sdk/release/AgoraRTC_N-4.24.8.js';
  const agoraOn = () => !!(LC().agoraAppId && String(LC().agoraAppId).trim());
  function loadAgora() {
    if (window.AgoraRTC) return Promise.resolve(window.AgoraRTC);
    return new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.src = LC().agoraSdkUrl || AGORA_SDK; sc.async = true;
      sc.onload = () => (window.AgoraRTC ? res(window.AgoraRTC) : rej(new Error('The Agora service did not start.')));
      sc.onerror = () => rej(new Error('Could not load the Agora video service. Check the internet and try again.'));
      document.head.appendChild(sc);
    });
  }
  const agoraMsg = (e) => { const m = (e && (e.code || e.message)) || ''; if (/NotAllowed|PERMISSION/i.test(String(e && e.name) + m)) return 'Allow the camera and microphone when the browser asks, then try again.'; if (/NotFound|DEVICE_NOT_FOUND/i.test(String(e && e.name) + m)) return 'No camera or microphone found.'; if (/INVALID_VENDOR_KEY|CAN_NOT_GET_GATEWAY|DYNAMIC_KEY|TOKEN|INVALID_OPERATION|OPERATION_ABORTED/i.test(m) && /VENDOR|GATEWAY|KEY|TOKEN/i.test(m)) return 'Agora refused to let us in. Check that the App ID in config.js is exact, that the channel name matches the one you typed in the Console, and that the temp token is fresh (not expired) and was made for the same channel.'; return 'Agora live could not start: ' + ((e && (e.message || e.code)) || 'unknown error'); };
  let liveSt = null, hostS = null, viewerS = null, repaintLive = null, liveBox = null, liveSig = null, chatUnsub = null, pendingTab = null;
  const roomRef = () => Live.db.collection('liveRoom').doc('now');
  const statRef = () => Live.db.collection('liveStatus').doc('now');
  const tms = (t) => (!t ? 0 : t.toMillis ? t.toMillis() : t.seconds ? t.seconds * 1000 : 0);
  function isLiveNow(st) {
    if (!st || !st.on) return false;
    const now = Date.now(), s = tms(st.startedAt), b = tms(st.beat);
    if (st.mode === 'link') return !s || now - s < 6 * 3600e3;
    return now - (b || s || 0) < 120000;
  }
  function updatePill() {
    const p = $('#gd-live-pill'); if (!p) return;
    const live = !!hostS || isLiveNow(liveSt);
    p.classList.toggle('hidden', !live);
    if (live) { $('b', p).textContent = hostS ? 'YOU ARE LIVE' : 'LIVE NOW'; $('span', p).textContent = hostS ? 'Tap for controls' : (user ? 'Tap to watch' : 'Members only · log in to watch'); }
    $$('#gd-tabs .gd-tab[data-tab=live]').forEach((t) => { const d = $('.gd-dot', t); if (live && !d) t.appendChild(el('i', 'gd-dot')); if (!live && d) d.remove(); });
  }
  const forceLive = () => { liveSig = null; if (repaintLive) repaintLive(); };
  function startLiveWatch() {
    statRef().onSnapshot((d) => { liveSt = d.exists ? d.data({ serverTimestamps: 'estimate' }) : null; updatePill(); if (repaintLive) repaintLive(); }, (e) => console.warn('live', e));
    Live.auth.onAuthStateChanged((u) => { if (roomUnsub) { roomUnsub(); roomUnsub = null; } liveRoomUrl = ''; if (u) roomUnsub = roomRef().onSnapshot((d) => { const v = d.exists ? d.data() : null; const nu = (v && v.url) || ''; if (nu !== liveRoomUrl && !(hostS && hostS.link)) { liveRoomUrl = nu; liveSig = null; if (repaintLive) repaintLive(); } }, () => {}); });
    setInterval(() => { updatePill(); if (repaintLive) repaintLive(); }, 15000);
  }
  function ytId(u) {
    try { const x = new URL(u); const h = x.hostname.replace(/^www\./, '');
      if (h === 'youtu.be') return x.pathname.slice(1).split('/')[0];
      if (/youtube\.com$/.test(h)) { if (x.searchParams.get('v')) return x.searchParams.get('v'); const m = x.pathname.match(/^\/(live|embed|shorts)\/([\w-]{6,})/); if (m) return m[2]; }
    } catch (e) {}
    return '';
  }
  const stopChat = () => { if (chatUnsub) { try { chatUnsub(); } catch (e) {} chatUnsub = null; } };
  function dropViewer() {
    const S = viewerS; viewerS = null; if (!S) return; S.closed = true; if (REC.rec) recStop(); else setTimeout(paintRecBar, 0);
    if (S.agora) { try { S.client.leave(); } catch (e) {} try { S.media.innerHTML = ''; } catch (e) {} if (user) S.ref.delete().catch(() => {}); return; }
    try { S.unsub && S.unsub(); } catch (e) {} try { S.pc.close(); } catch (e) {} try { S.media.srcObject = null; } catch (e) {}
    if (user) S.ref.delete().catch(() => {});
  }
  const leaveWatch = () => { dropViewer(); stopChat(); };

  function tipBar(parent) {
    const bar = el('div', 'gd-tipbar'); bar.appendChild(el('b', '', '💛 Send a tribute to the Goddess'));
    const row = el('div', 'gd-chips');
    [100, 500, 1000].forEach((n) => { const c = el('button', 'gd-chip', GD.money(n)); c.type = 'button'; c.onclick = () => tipPay(n); row.appendChild(c); });
    const o = el('button', 'gd-chip', 'Other'); o.type = 'button'; o.onclick = () => { const v = Number(String(prompt('Amount in rupees') || '').replace(/[^0-9.]/g, '')); if (v > 0) tipPay(v); }; row.appendChild(o);
    bar.appendChild(row); bar.appendChild(el('div', 'gd-note', 'Opens your UPI app. It shows on the screen after the Goddess confirms the payment.')); parent.appendChild(bar);
  }
  async function tipPay(amount) {
    amount = Math.round(Number(amount) * 100) / 100; if (!(amount > 0) || amount > 100000) { GD.toast('Enter a sensible amount.'); return; }
    const code = 'LIVE-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    try { await Live.db.collection('intents').add({ type: 'tribute', code, total: amount, uid: user.uid, username, ts: ts() }); } catch (e) { GD.toast('Could not start the tribute. Try again.'); return; }
    const link = GD.upiLink(amount, 'Tribute ' + code);
    if (GD.isMobile) { window.location.href = link; } else { GD.copy && GD.copy(CFG.upi.id); GD.toast('Open this site on your phone to pay. UPI ID copied.'); }
  }
  let audioCtx = null;
  const sndOn = () => { try { return localStorage.getItem('gd-snd') !== '0'; } catch (e) { return true; } };
  function unlockAudio() { try { if (!audioCtx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) audioCtx = new AC(); } if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {} }
  ['pointerdown', 'touchend', 'keydown'].forEach((ev) => document.addEventListener(ev, unlockAudio, { passive: true }));
  function coinSound() {
    if (!sndOn()) return; unlockAudio(); const c = audioCtx; if (!c || c.state !== 'running') return;
    try { const t = c.currentTime; [[987.8, 0], [1318.5, 0.1], [1975.5, 0.2]].forEach(([f, d]) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.16, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d + (d > 0.15 ? 0.6 : 0.3)); o.connect(g); g.connect(c.destination); o.start(t + d); o.stop(t + d + 0.65); }); } catch (e) {}
  }
  function tipBanner(parent) {
    const meter = el('div', 'gd-tipmeter hidden'), txt = el('span', '', ''), snd = el('button', 'gd-x', sndOn() ? '🔔' : '🔕'); snd.type = 'button'; snd.setAttribute('aria-label', 'Tribute sound on or off');
    snd.onclick = () => { const on = !sndOn(); try { localStorage.setItem('gd-snd', on ? '1' : '0'); } catch (e) {} snd.textContent = on ? '🔔' : '🔕'; if (on) { unlockAudio(); coinSound(); } };
    meter.append(txt, snd);
    const ban = el('div', 'gd-tipban hidden'); parent.insertBefore(meter, parent.firstChild); parent.insertBefore(ban, parent.firstChild);
    let first = true, seen = null, tm = null;
    const un = Live.db.collection('tributes').orderBy('ts', 'desc').limit(100).onSnapshot((s) => {
      const start = tms(liveSt && liveSt.startedAt) || (Date.now() - 6 * 3600e3); let sum = 0, n = 0, who = {};
      s.forEach((d) => { const v = d.data({ serverTimestamps: 'estimate' }); if (v.live && tms(v.ts) >= start - 5000) { sum += Number(v.amount) || 0; n++; who[v.username] = 1; } });
      if (n) { txt.textContent = '💛 This live: ' + GD.money(sum) + ' from ' + Object.keys(who).length + (Object.keys(who).length === 1 ? ' devotee' : ' devotees'); meter.classList.remove('hidden'); meter.classList.remove('gd-pulse'); void meter.offsetWidth; if (!first) meter.classList.add('gd-pulse'); } else meter.classList.add('hidden');
      const d = s.docs[0]; if (!d) { first = false; return; } const v = d.data({ serverTimestamps: 'estimate' });
      if (first) { first = false; seen = d.id; return; } if (d.id === seen) return; seen = d.id;
      ban.textContent = '💛 ' + v.username + ' sent ' + GD.money(v.amount || 0); ban.classList.remove('hidden'); coinSound(); clearTimeout(tm); tm = setTimeout(() => ban.classList.add('hidden'), 9000);
    }, () => {});
    return () => { try { un(); } catch (e) {} clearTimeout(tm); };
  }
  function liveChat(parent) {
    stopChat(); const wrap = el('div', 'gd-livechat'), list = el('div', 'gd-msgs'); wrap.appendChild(list);
    const tipUn = tipBanner(parent); if (!isAdmin()) tipBar(parent);
    wrap.appendChild(composer(async (text) => { await roomRef().collection('chat').add({ name: username, text: text.slice(0, 200), ts: ts() }); }, 'Say something to the Goddess…'));
    parent.appendChild(wrap);
    const chatUn = roomRef().collection('chat').orderBy('ts', 'asc').limitToLast(80).onSnapshot((s) => {
      list.innerHTML = ''; if (s.empty) list.appendChild(el('div', 'gd-empty', 'Live chat. Be kind.'));
      s.forEach((d) => {
        const m = d.data({ serverTimestamps: 'estimate' }), row = el('div', 'gd-lmsg'), a = CFG.accounts;
        const nm = el('b', '', (m.name === a.goddess ? 'Goddess Drsika' : m.name === a.superAdmin ? 'Admin' : m.name) + ' '); if (m.name === a.goddess) nm.style.color = '#F5E296';
        row.append(nm, document.createTextNode(m.text));
        if (isAdmin()) { const x = el('button', 'gd-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Delete message'); x.onclick = () => d.ref.delete().catch(() => {}); row.appendChild(x); }
        list.appendChild(row);
      });
      list.scrollTop = list.scrollHeight;
    }, () => {});
    chatUnsub = () => { try { chatUn(); } catch (e) {} try { tipUn(); } catch (e) {} };
  }

  /* ---------- the Live tab ---------- */
  function viewLive(body) {
    body.classList.add('gd-flush'); liveBox = el('div', 'gd-live'); body.appendChild(liveBox); liveSig = null;
    const calc = () => [!!hostS, isLiveNow(liveSt), liveSt && liveSt.mode, liveSt && liveSt.kind, liveSt && liveSt.title, liveSt && liveSt.by].join('|');
    repaintLive = () => { const s = calc(); if (s === liveSig) return; liveSig = s; paintLive(); };
    repaintLive();
    unsubs.push(() => { repaintLive = null; leaveWatch(); liveBox = null; });
  }
  function paintLive() {
    if (!liveBox) return; leaveWatch(); liveBox.innerHTML = ''; recBarEl = null; recListEl = null;
    const live = isLiveNow(liveSt);
    if (hostS) return paintHost();
    if (isAdmin() && !(live && liveSt.by !== username)) return paintStart();
    if (!live) { liveBox.appendChild(el('div', 'gd-empty', 'She is not live right now. When she goes live, a red LIVE NOW badge appears on every page. Keep the site open.')); return; }
    paintWatch(); recPanel(liveBox);
  }


  /* ====================================================================== private recording (super admin only)
     Recorded on the super admin's own phone from what he is watching. Nothing is written to Firestore and
     nobody else's screen changes. Chunks are kept in IndexedDB so a recording survives a crash or a closed tab. */
  const REC = { rec: null, sid: null, seq: 0, mime: '', t0: 0, pending: [], mem: [], userStop: false, part: 0, getStream: null, audioOnly: false, title: '' };
  const recPref = (k, d) => { try { const v = localStorage.getItem('gd-rec-' + k); return v == null ? d : v; } catch (e) { return d; } };
  const recSet = (k, v) => { try { localStorage.setItem('gd-rec-' + k, v); } catch (e) {} };
  let recDb = null;
  function idb() {
    if (recDb) return recDb;
    recDb = new Promise((res, rej) => { try { const r = indexedDB.open('gd-rec', 1); r.onupgradeneeded = () => r.result.createObjectStore('c', { autoIncrement: true }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
    return recDb;
  }
  const idbTx = (mode, fn) => idb().then((d) => new Promise((res, rej) => { const t = d.transaction('c', mode), st = t.objectStore('c'); const out = fn(st); t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error); }));
  const idbPut = (v) => idbTx('readwrite', (st) => st.add(v));
  const idbAll = () => idb().then((d) => new Promise((res, rej) => { const out = []; const q = d.transaction('c', 'readonly').objectStore('c').openCursor(); q.onsuccess = () => { const c = q.result; if (c) { out.push({ key: c.key, v: c.value }); c.continue(); } else res(out); }; q.onerror = () => rej(q.error); }));
  const idbDrop = (sid) => idb().then((d) => new Promise((res) => { const t = d.transaction('c', 'readwrite'), st = t.objectStore('c'); const q = st.openCursor(); q.onsuccess = () => { const c = q.result; if (c) { if (c.value.sid === sid) c.delete(); c.continue(); } }; t.oncomplete = () => res(); t.onerror = () => res(); }));
  async function recSessions() {
    let all = []; try { all = await idbAll(); } catch (e) {}
    const by = {}; all.forEach(({ v }) => { const g = by[v.sid] || (by[v.sid] = { sid: v.sid, mime: v.mime, label: v.label || '', parts: [], bytes: 0 }); g.parts.push(v); g.bytes += v.blob.size; });
    return Object.keys(by).map((k) => { const g = by[k]; g.parts.sort((a, b) => a.seq - b.seq); return g; }).sort((a, b) => (a.sid < b.sid ? 1 : -1));
  }
  const recExt = (m) => (/mp4/.test(m) ? (/^audio/.test(m) ? 'm4a' : 'mp4') : (/^audio/.test(m) ? 'weba' : 'webm'));
  const recMime = (audio) => { const L = audio ? ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'] : ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']; return window.MediaRecorder && MediaRecorder.isTypeSupported ? (L.find((m) => MediaRecorder.isTypeSupported(m)) || '') : ''; };
  function recName(g) { const d = new Date(Number(String(g.sid).slice(1)) || Date.now()), p = (n) => String(n).padStart(2, '0'); return 'Drsika-live-' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + (g.label ? '-' + g.label : '') + '.' + recExt(g.mime); }
  function recDownload(g) {
    const blob = new Blob(g.parts.map((p) => p.blob), { type: (g.mime || 'video/webm').split(';')[0] }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = recName(g); a.style.display = 'none'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
  }
  async function recFinish(sid) {
    try { await Promise.all(REC.pending); } catch (e) {}
    const g = (await recSessions()).find((x) => x.sid === sid);
    if (g && g.bytes > 0) { recDownload(g); GD.toast('Recording saved to your phone (Downloads).'); } else if (REC.mem.length) { recDownload({ sid, mime: REC.mime, label: '', parts: REC.mem.map((b) => ({ blob: b })) }); REC.mem = []; }
    paintRecList();
  }
  function recStart() {
    if (role !== 'super' || REC.rec) return false;
    const stream = REC.getStream && REC.getStream(); if (!stream || !stream.getTracks().length) { GD.toast('Nothing to record yet. Wait until the live is playing.'); return false; }
    if (!window.MediaRecorder) { GD.toast('This browser cannot record. Use Chrome.'); return false; }
    const wantAudio = recPref('mode', 'av') === 'audio' || !stream.getVideoTracks().length, src = wantAudio ? new MediaStream(stream.getAudioTracks()) : stream;
    if (!src.getTracks().length) { GD.toast('Nothing to record yet.'); return false; }
    const mime = recMime(wantAudio); let mr;
    try { mr = new MediaRecorder(src, mime ? { mimeType: mime, videoBitsPerSecond: 1500000, audioBitsPerSecond: 96000 } : undefined); } catch (e) { GD.toast('This phone cannot record this live.'); return false; }
    const sid = 'r' + Date.now(); Object.assign(REC, { rec: mr, sid, seq: 0, mime: mr.mimeType || mime || 'video/webm', t0: Date.now(), pending: [], userStop: false, audioOnly: wantAudio });
    mr.ondataavailable = (e) => { if (!e.data || !e.data.size) return; const n = REC.seq++; REC.pending.push(idbPut({ sid, seq: n, mime: REC.mime, label: REC.part ? 'part' + (REC.part + 1) : '', blob: e.data }).catch(() => { REC.mem.push(e.data); })); };
    mr.onstop = async () => {
      const sidNow = sid, again = !REC.userStop && viewerS && !viewerS.closed; REC.rec = null; paintRecBar(); await recFinish(sidNow);
      if (again) { REC.part++; setTimeout(() => { if (viewerS && !viewerS.closed && !REC.rec) recStart(); }, 800); } else REC.part = 0;
    };
    mr.onerror = () => { try { mr.stop(); } catch (e) {} };
    mr.start(4000); try { navigator.vibrate && navigator.vibrate(60); } catch (e) {}
    GD.toast('⏺ Recording started. Only you can see this.'); paintRecBar(); return true;
  }
  function recStop() { REC.userStop = true; const mr = REC.rec; if (mr && mr.state !== 'inactive') { try { mr.stop(); } catch (e) {} } else REC.rec = null; paintRecBar(); }
  function recAuto(getStream) {
    REC.getStream = getStream; paintRecBar(); if (role !== 'super' || recPref('auto', '0') !== '1' || REC.rec) return;
    setTimeout(() => { if (viewerS && !viewerS.closed && !REC.rec) recStart(); }, 1800);
  }
  const fmtDur = (ms) => { const t = Math.floor(ms / 1000), p = (n) => String(n).padStart(2, '0'); return p(Math.floor(t / 3600)) + ':' + p(Math.floor(t % 3600 / 60)) + ':' + p(t % 60); };
  let recBarEl = null, recTick = null, recListEl = null;
  function paintRecBar() {
    if (!recBarEl || !recBarEl.isConnected) { recBarEl = null; clearInterval(recTick); recTick = null; return; }
    const on = !!REC.rec, can = !!(viewerS && !viewerS.closed) || on; recBarEl.innerHTML = '';
    const b = el('button', 'gd-btn gd-sm ' + (on ? '' : 'gd-gold'), on ? '⏹ Stop and save' : '⏺ Record privately'); b.type = 'button'; b.disabled = !can; b.onclick = () => { on ? recStop() : recStart(); };
    const m = el('button', 'gd-chip' + (recPref('mode', 'av') === 'audio' ? ' on' : ''), 'Audio only'); m.type = 'button'; m.disabled = on; m.onclick = () => { recSet('mode', recPref('mode', 'av') === 'audio' ? 'av' : 'audio'); paintRecBar(); };
    const a = el('button', 'gd-chip' + (recPref('auto', '0') === '1' ? ' on' : ''), 'Auto-record when I watch'); a.type = 'button'; a.onclick = () => { recSet('auto', recPref('auto', '0') === '1' ? '0' : '1'); paintRecBar(); };
    const row = el('div', 'gd-chips'); row.append(b, m, a); recBarEl.appendChild(row);
    const st = el('div', 'gd-recstat'); recBarEl.appendChild(st);
    const upd = () => { st.textContent = REC.rec ? '⏺ REC ' + fmtDur(Date.now() - REC.t0) + (REC.audioOnly ? ' · audio' : ' · video') + ' · only you can see this' : (can ? 'Ready. Tap Record, or turn on auto-record.' : 'Tap Watch live first, then you can record.'); st.classList.toggle('on', !!REC.rec); };
    upd(); clearInterval(recTick); recTick = REC.rec ? setInterval(() => { if (!recBarEl || !recBarEl.isConnected) { clearInterval(recTick); return; } upd(); }, 1000) : null;
  }
  async function paintRecList() {
    if (!recListEl || !recListEl.isConnected) return; const box = recListEl, list = await recSessions(); box.innerHTML = '';
    if (!list.length) return; box.appendChild(el('div', 'gd-h', 'Recordings kept on this phone'));
    list.forEach((g) => {
      const row = el('div', 'gd-item'), mid = el('div', 'gd-mid'); mid.append(el('b', '', recName(g)), el('span', '', (g.bytes / 1048576).toFixed(1) + ' MB'));
      const sv = el('button', 'gd-btn gd-sm gd-gold', 'Save'); sv.type = 'button'; sv.onclick = () => recDownload(g);
      const dl = el('button', 'gd-btn gd-sm', 'Delete'); dl.type = 'button'; dl.onclick = async () => { if (confirm('Delete this recording from the app? Save it first if you want to keep it.')) { await idbDrop(g.sid); paintRecList(); } };
      row.append(mid, sv, dl); box.appendChild(row);
    });
    box.appendChild(el('div', 'gd-note', 'A copy is saved to your Downloads when a live ends. These copies stay here as a backup until you delete them.'));
  }
  function recPanel(parent) {
    if (role !== 'super') return;
    const wrap = el('div', 'gd-rec'); wrap.appendChild(el('div', 'gd-h', '🔒 Private recording (only you)'));
    recBarEl = el('div'); wrap.appendChild(recBarEl);
    wrap.appendChild(el('div', 'gd-note', 'Records what you are watching onto this phone. Keep this page open while recording. Nothing is sent to the server and no one else is told. A saved file goes to your Downloads when the live ends or you tap Stop. YouTube “Stream link” lives cannot be recorded here.'));
    recListEl = el('div'); wrap.appendChild(recListEl); parent.appendChild(wrap); paintRecBar(); paintRecList();
  }
  window.addEventListener('beforeunload', (e) => { if (REC.rec) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- viewer ---------- */
  function paintWatch() {
    const st = liveSt, wrap = el('div', 'gd-livepad'); liveBox.appendChild(wrap);
    const head = el('div', 'gd-note'); head.textContent = '● LIVE · ' + (st.title || 'Goddess Drsika'); head.style.color = '#fca5a5'; wrap.appendChild(head);
    const stage = el('div', 'gd-stage'); wrap.appendChild(stage);
    if (st.mode === 'link') {
      const url = (liveRoomUrl || ''); const id = ytId(url);
      if (id) { const f = document.createElement('iframe'); f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&playsinline=1'; f.allow = 'autoplay; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.className = 'gd-vid'; f.style.cssText = 'aspect-ratio:16/9;border:0'; f.referrerPolicy = 'strict-origin-when-cross-origin'; stage.appendChild(f); }
      else if (safeUrl(url)) { const a = el('a', 'gd-btn gd-gold', 'Open the live stream ↗'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; stage.appendChild(a); }
      else stage.appendChild(el('div', 'gd-empty', 'Loading the stream…'));
    } else if (st.mode === 'agora') {
      const audio = st.kind === 'audio';
      const b = el('button', 'gd-btn gd-gold', audio ? '🎧 Listen live' : '▶ Watch live'); b.type = 'button'; b.style.cssText = 'margin:30px;font-size:14px;padding:14px 26px';
      b.onclick = () => joinAgora(stage, st).catch((e) => { console.warn(e); dropViewer(); stage.innerHTML = ''; stage.appendChild(el('div', 'gd-empty', agoraMsg(e).replace('Agora live could not start', 'Could not join the live'))); });
      stage.appendChild(b);
    } else {
      const audio = st.kind === 'audio';
      const b = el('button', 'gd-btn gd-gold', audio ? '🎧 Listen live' : '▶ Watch live'); b.type = 'button'; b.style.cssText = 'margin:30px;font-size:14px;padding:14px 26px';
      b.onclick = () => joinRtc(stage, st).catch((e) => { console.warn(e); stage.innerHTML = ''; stage.appendChild(el('div', 'gd-empty', 'Could not join the live. Please try again.')); });
      stage.appendChild(b);
    }
    liveChat(wrap);
  }
  async function joinAgora(stage, st) {
    dropViewer(); const audioOnly = st.kind === 'audio'; stage.innerHTML = '';
    const box = el('div', 'gd-agbox'); box.style.cssText = audioOnly ? 'min-height:60px' : 'width:100%;height:62vh;background:#000'; stage.appendChild(box);
    if (audioOnly) { const eq = el('div', 'gd-eq'); eq.innerHTML = '<i></i><i></i><i></i><i></i><i></i>'; stage.appendChild(eq); }
    const status = el('div', 'gd-statline', 'Connecting…'); stage.appendChild(status);
    const A = await loadAgora(); const rd = await roomRef().get(); const room = rd.exists ? rd.data() : {}, channel = room.channel, token = room.token || null;
    if (!channel) throw new Error('The live room is not ready yet.');
    const client = A.createClient({ mode: 'live', codec: 'vp8' }), ref = roomRef().collection('viewers').doc(user.uid);
    const S = viewerS = { agora: true, client, ref, media: box, closed: false, remote: {} };
    const agStream = () => { const ts = []; ['v', 'a'].forEach((k) => { const t = S.remote[k]; try { if (t) ts.push(t.getMediaStreamTrack()); } catch (e) {} }); return new MediaStream(ts); };
    try { A.onAudioAutoplayFailed = () => { status.textContent = 'Tap the screen to start the sound'; stage.onclick = () => { status.textContent = ''; stage.onclick = null; }; }; } catch (e) {}
    client.on('user-published', async (u, type) => {
      try { await client.subscribe(u, type); } catch (e) { return; } if (S.closed) return;
      if (type === 'video' && u.videoTrack) { box.innerHTML = ''; u.videoTrack.play(box); S.remote.v = u.videoTrack; status.textContent = ''; }
      if (type === 'audio' && u.audioTrack) { u.audioTrack.play(); S.remote.a = u.audioTrack; if (audioOnly) status.textContent = ''; }
      recAuto(agStream);
    });
    client.on('user-unpublished', (u, type) => { if (S.closed) return; if (type === 'video') box.innerHTML = ''; status.textContent = 'The Goddess paused for a moment…'; });
    client.on('connection-state-change', (cur) => { if (S.closed) return; if (cur === 'RECONNECTING') status.textContent = 'Reconnecting…'; });
    await client.setClientRole('audience'); await client.join(String(LC().agoraAppId).trim(), channel, token, null);
    await ref.delete().catch(() => {}); await ref.set({ username, joinedAt: ts() });
    setTimeout(() => { if (!S.closed && status.textContent === 'Connecting…') status.textContent = 'Waiting for the Goddess’s phone… (she must keep her screen open)'; }, 10000);
  }
  async function joinRtc(stage, st) {
    dropViewer(); const cfg = LC(), ref = roomRef().collection('viewers').doc(user.uid), audioOnly = st.kind === 'audio';
    if (!window.RTCPeerConnection) { stage.innerHTML = ''; stage.appendChild(el('div', 'gd-empty', 'This browser cannot play live video. Try Chrome.')); return; }
    stage.innerHTML = ''; const media = document.createElement(audioOnly ? 'audio' : 'video'); media.autoplay = true; media.playsInline = true; if (!audioOnly) media.className = 'gd-vid';
    stage.appendChild(media); if (audioOnly) { const eq = el('div', 'gd-eq'); eq.innerHTML = '<i></i><i></i><i></i><i></i><i></i>'; stage.appendChild(eq); }
    const status = el('div', 'gd-statline', 'Connecting…'); stage.appendChild(status);
    const pc = new RTCPeerConnection({ iceServers: cfg.iceServers }), S = viewerS = { pc, ref, media, applied: new Set(), gotOffer: false, remoteSet: false, closed: false };
    pc.ontrack = (e) => { media.srcObject = e.streams[0]; recAuto(() => media.srcObject); const p = media.play(); status.textContent = ''; if (p && p.catch) p.catch(() => { status.textContent = 'Tap the screen to start the sound'; stage.onclick = () => { media.play(); status.textContent = ''; }; }); };
    pc.onicecandidate = (e) => { if (e.candidate) ref.update({ viewCand: fb.firestore.FieldValue.arrayUnion(JSON.stringify(e.candidate)) }).catch(() => {}); };
    pc.onconnectionstatechange = () => {
      if (S.closed) return; const c = pc.connectionState;
      if (c === 'connected') status.textContent = ''; else if (c === 'disconnected') status.textContent = 'Reconnecting…';
      else if (c === 'failed') { status.textContent = ''; const r = el('button', 'gd-btn gd-sm', 'Connection failed. Tap to retry'); r.type = 'button'; r.onclick = () => forceLive(); status.appendChild(r); }
    };
    await ref.delete().catch(() => {}); await ref.set({ username, joinedAt: ts() });
    S.unsub = ref.onSnapshot(async (d) => {
      if (S.closed || !d.exists) return; const v = d.data();
      if (v.full) { status.textContent = 'The live room is full right now. Try again in a moment.'; return; }
      if (v.offer && !S.gotOffer) {
        S.gotOffer = true; await pc.setRemoteDescription(JSON.parse(v.offer)); S.remoteSet = true;
        const ans = await pc.createAnswer(); await pc.setLocalDescription(ans); await ref.update({ answer: JSON.stringify(pc.localDescription) });
      }
      if (S.remoteSet) (v.hostCand || []).forEach((c) => { if (!S.applied.has(c)) { S.applied.add(c); pc.addIceCandidate(JSON.parse(c)).catch(() => {}); } });
    }, () => {});
    setTimeout(() => { if (!S.closed && !S.gotOffer) status.textContent = 'Waiting for the Goddess’s phone… (she must keep her screen open)'; }, 8000);
  }

  /* ---------- broadcaster ---------- */
  let liveRoomUrl = '', roomUnsub = null;
  function paintStart() {
    const wrap = el('div', 'gd-livepad'); liveBox.appendChild(wrap); const h = el('div', 'gd-h', 'Go live for members'); h.style.marginTop = '0'; wrap.appendChild(h);
    let mode = 'video'; const chips = el('div', 'gd-chips');
    const title = el('input', 'gd-field'); title.placeholder = 'Title, e.g. Late night with the Goddess'; title.maxLength = 80; title.style.marginTop = '0';
    const agBox = el('div'); agBox.classList.add('hidden');
    const agCh = el('input', 'gd-field'); agCh.placeholder = 'Channel name (same as in Agora Console), e.g. drsika'; agCh.maxLength = 60; agCh.autocapitalize = 'off'; agCh.style.marginTop = '0';
    const agTok = el('input', 'gd-field'); agTok.placeholder = 'Temp token from Agora Console (long text)'; agTok.autocapitalize = 'off'; agTok.autocomplete = 'off'; agTok.spellcheck = false;
    try { agCh.value = localStorage.getItem('gd-ag-ch') || ''; } catch (e) {}
    agBox.append(agCh, agTok, el('div', 'gd-note', 'In the Agora Console open your project, tap Generate Temp Token, type the same channel name, copy the token and paste it here. Tokens expire, so make a fresh one before each live.'));
    const url = el('input', 'gd-field'); url.type = 'url'; url.placeholder = 'https://youtube.com/live/… (unlisted live link)'; url.style.marginTop = '0'; url.classList.add('hidden');
    [['video', 'Video from this phone'], ['audio', 'Audio only']].concat(agoraOn() ? [['agora-video', 'Agora video (big audience)'], ['agora-audio', 'Agora audio (big audience)']] : []).concat([['link', 'Stream link (big audience)']]).forEach(([k, l]) => { const c = el('button', 'gd-chip' + (k === mode ? ' on' : ''), l); c.type = 'button'; c.onclick = () => { mode = k; $$('.gd-chip', chips).forEach((x) => x.classList.toggle('on', x === c)); url.classList.toggle('hidden', k !== 'link'); agBox.classList.toggle('hidden', k.indexOf('agora') !== 0); }; chips.appendChild(c); });
    const go = el('button', 'gd-btn gd-gold', '● Go live now'); go.type = 'button'; go.style.padding = '14px';
    const err = el('div', 'gd-err');
    wrap.append(chips, title, url, agBox, go, err);
    wrap.appendChild(el('div', 'gd-note', 'Phone live: keep this screen open and awake, do not switch apps, and plug in the charger. Only logged-in members can see or hear you. Best for about ' + LC().maxVideo + ' watching video or ' + LC().maxAudio + ' listening to audio. For all 100 at once, ' + (agoraOn() ? 'use “Agora video/audio” or ' : '') + 'start an unlisted live on YouTube and use “Stream link”.'));
    go.onclick = async () => {
      err.textContent = ''; go.disabled = true; go.textContent = 'Starting…';
      try { try { localStorage.setItem('gd-ag-ch', agCh.value.trim()); } catch (e) {} await goLive(mode, title.value.trim() || 'Live with the Goddess', url.value.trim(), { channel: agCh.value, token: agTok.value }); }
      catch (e) { console.warn(e); err.textContent = e && e.name === 'NotAllowedError' ? 'Allow the camera and microphone when the browser asks, then try again.' : e && e.name === 'NotFoundError' ? 'No camera or microphone found.' : (e && e.message) || 'Could not start the live.'; go.disabled = false; go.textContent = '● Go live now'; }
    };
  }
  async function goLive(mode, title, url, ag) {
    if (mode === 'link') {
      if (!ytId(url) && !safeUrl(url)) throw new Error('Paste the https:// link of your live stream.');
      await roomRef().set({ mode: 'link', kind: 'video', title, url, startedAt: ts(), by: username });
      await statRef().set({ on: true, mode: 'link', kind: 'video', title, startedAt: ts(), beat: ts(), by: username });
      hostS = { link: true, url }; liveRoomUrl = url; updatePill(); forceLive(); return;
    }
    if (mode === 'agora-video' || mode === 'agora-audio') return goLiveAgora(mode === 'agora-audio' ? 'audio' : 'video', title, ag);
    if (!navigator.mediaDevices || !window.RTCPeerConnection) throw new Error('This browser cannot go live. Use Chrome on your phone.');
    const kind = mode === 'audio' ? 'audio' : 'video';
    const stream = await navigator.mediaDevices.getUserMedia(kind === 'audio' ? { audio: true } : { audio: { echoCancellation: true, noiseSuppression: true }, video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 1280 }, frameRate: { ideal: 24, max: 30 } } });
    try {
      const olds = [].concat((await roomRef().collection('viewers').get()).docs, (await roomRef().collection('chat').get()).docs);
      for (let i = 0; i < olds.length; i += 400) { const b = Live.db.batch(); olds.slice(i, i + 400).forEach((d) => b.delete(d.ref)); await b.commit(); }
      await roomRef().set({ mode: 'rtc', kind, title, startedAt: ts(), by: username });
      await statRef().set({ on: true, mode: 'rtc', kind, title, startedAt: ts(), beat: ts(), by: username });
    } catch (e) { stream.getTracks().forEach((t) => t.stop()); throw e; }
    const h = hostS = { stream, kind, peers: {}, facing: 'user', max: kind === 'audio' ? LC().maxAudio : LC().maxVideo };
    h.timer = setInterval(() => statRef().update({ beat: ts() }).catch(() => {}), 20000);
    h.unsub = roomRef().collection('viewers').onSnapshot((s) => hostViewers(s), (e) => console.warn(e));
    try { if (navigator.wakeLock) { h.wake = await navigator.wakeLock.request('screen'); } } catch (e) {}
    stream.getTracks().forEach((t) => { t.onended = () => GD.toast('Your camera or microphone stopped. Tap End live and start again.'); });
    updatePill(); forceLive();
  }
  const agoraCamCfg = (facing) => ({ facingMode: facing, encoderConfig: { width: { ideal: 720 }, height: { ideal: 1280 }, frameRate: 24, bitrateMax: 1500 } });
  async function goLiveAgora(kind, title, ag) {
    ag = ag || {}; const channel = String(ag.channel || '').trim(), token = String(ag.token || '').trim() || null;
    if (!channel) throw new Error('Type the channel name you used in the Agora Console.');
    if (!agoraOn()) throw new Error('Agora is not set up yet. Add your Agora App ID in config.js.');
    let A, client, mic, cam;
    try {
      A = await loadAgora(); client = A.createClient({ mode: 'live', codec: 'vp8' });
      await client.setClientRole('host'); await client.join(String(LC().agoraAppId).trim(), channel, token, null);
      mic = await A.createMicrophoneAudioTrack({ AEC: true, ANS: true }); cam = kind === 'video' ? await A.createCameraVideoTrack(agoraCamCfg('user')) : null;
      await client.publish(cam ? [mic, cam] : [mic]);
      const olds = [].concat((await roomRef().collection('viewers').get()).docs, (await roomRef().collection('chat').get()).docs);
      for (let i = 0; i < olds.length; i += 400) { const b = Live.db.batch(); olds.slice(i, i + 400).forEach((d) => b.delete(d.ref)); await b.commit(); }
      await roomRef().set({ mode: 'agora', kind, title, channel, token: token || '', startedAt: ts(), by: username });
      await statRef().set({ on: true, mode: 'agora', kind, title, startedAt: ts(), beat: ts(), by: username });
      const h = hostS = { agora: true, client, mic, cam, kind, facing: 'user', peers: {}, n: 0 };
      h.timer = setInterval(() => statRef().update({ beat: ts() }).catch(() => {}), 20000);
      h.unsub = roomRef().collection('viewers').onSnapshot((s) => { h.n = s.size; hostStats(); }, () => {});
      try { if (navigator.wakeLock) h.wake = await navigator.wakeLock.request('screen'); } catch (e) {}
      updatePill(); forceLive();
    } catch (e) {
      try { mic && mic.close(); } catch (x) {} try { cam && cam.close(); } catch (x) {} try { client && client.leave(); } catch (x) {}
      throw new Error(agoraMsg(e));
    }
  }
  function hostViewers(s) {
    const h = hostS; if (!h || h.link || h.agora) return; const ids = new Set();
    s.forEach((d) => {
      const id = d.id, v = d.data({ serverTimestamps: 'estimate' }); ids.add(id); const j = tms(v.joinedAt); let p = h.peers[id];
      if (p && j && p.j !== j) { closePeer(id); p = null; }
      if (!p) { if (v.joinedAt && !v.offer) startPeer(id, j); return; }
      if (p.pc && v.answer && !p.ans) { p.ans = true; p.pc.setRemoteDescription(JSON.parse(v.answer)).then(() => { p.remote = true; applyCands(p, v); }).catch(() => {}); }
      if (p.pc && p.remote) applyCands(p, v);
    });
    Object.keys(h.peers).forEach((id) => { if (!ids.has(id)) closePeer(id); }); hostStats();
  }
  function applyCands(p, v) { (v.viewCand || []).forEach((c) => { if (!p.seen.has(c)) { p.seen.add(c); p.pc.addIceCandidate(JSON.parse(c)).catch(() => {}); } }); }
  async function startPeer(id, j) {
    const h = hostS, ref = roomRef().collection('viewers').doc(id);
    if (Object.keys(h.peers).filter((k) => h.peers[k].pc).length >= h.max) { h.peers[id] = { j }; ref.update({ full: true }).catch(() => {}); return; }
    const pc = new RTCPeerConnection({ iceServers: LC().iceServers }), p = h.peers[id] = { pc, j, ans: false, remote: false, seen: new Set() };
    h.stream.getTracks().forEach((t) => pc.addTrack(t, h.stream));
    pc.getSenders().forEach((sn) => { try { if (sn.track && sn.track.kind === 'video') { const prm = sn.getParameters(); if (!prm.encodings || !prm.encodings.length) prm.encodings = [{}]; prm.encodings[0].maxBitrate = LC().videoKbps * 1000; sn.setParameters(prm).catch(() => {}); } } catch (e) {} });
    pc.onicecandidate = (e) => { if (e.candidate) ref.update({ hostCand: fb.firestore.FieldValue.arrayUnion(JSON.stringify(e.candidate)) }).catch(() => {}); };
    pc.onconnectionstatechange = () => hostStats();
    try { const off = await pc.createOffer(); await pc.setLocalDescription(off); await ref.update({ offer: JSON.stringify(pc.localDescription) }); } catch (e) { closePeer(id); }
  }
  function closePeer(id) { const h = hostS; if (!h || !h.peers[id]) return; try { h.peers[id].pc && h.peers[id].pc.close(); } catch (e) {} delete h.peers[id]; hostStats(); }
  function hostStats() {
    const h = hostS; if (!h || !h.statEl) return; if (h.agora) { h.statEl.textContent = '● LIVE (Agora) · ' + h.n + ' watching'; return; } const n = Object.keys(h.peers).filter((k) => h.peers[k].pc && h.peers[k].pc.connectionState === 'connected').length, w = Object.keys(h.peers).filter((k) => h.peers[k].pc).length;
    h.statEl.textContent = '● LIVE · ' + n + ' watching' + (w > n ? ' (' + (w - n) + ' connecting)' : '') + ' · max ' + h.max;
  }
  function paintHost() {
    const h = hostS, wrap = el('div', 'gd-livepad'); liveBox.appendChild(wrap);
    const end = el('button', 'gd-btn gd-danger', '■ End live'); end.type = 'button'; end.onclick = () => { if (confirm('End the live for everyone?')) endLive(); };
    if (h.link) { wrap.append(el('div', 'gd-note', 'Your stream link is shown to logged-in members: ' + h.url), end); liveChat(wrap); return; }
    if (h.agora) return paintHostAgora(wrap, end);
    const stage = el('div', 'gd-stage'); wrap.appendChild(stage);
    if (h.kind === 'video') { const v = document.createElement('video'); v.className = 'gd-vid gd-self'; v.muted = true; v.playsInline = true; v.autoplay = true; v.srcObject = h.stream; stage.appendChild(v); v.play().catch(() => {}); }
    else { const eq = el('div', 'gd-eq'); eq.innerHTML = '<i></i><i></i><i></i><i></i><i></i>'; stage.appendChild(eq); }
    h.statEl = el('div', 'gd-note'); h.statEl.style.color = '#fca5a5'; wrap.appendChild(h.statEl); hostStats();
    const row = el('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
    const mic = el('button', 'gd-btn gd-sm', '🎤 Mute'); mic.type = 'button'; mic.onclick = () => { const t = h.stream.getAudioTracks(); const on = !(t[0] && t[0].enabled); t.forEach((x) => (x.enabled = on)); mic.textContent = on ? '🎤 Mute' : '🔇 Unmute'; };
    row.appendChild(mic);
    if (h.kind === 'video') {
      const cam = el('button', 'gd-btn gd-sm', '📷 Camera off'); cam.type = 'button'; cam.onclick = () => { const t = h.stream.getVideoTracks(); const on = !(t[0] && t[0].enabled); t.forEach((x) => (x.enabled = on)); cam.textContent = on ? '📷 Camera off' : '📷 Camera on'; };
      const flip = el('button', 'gd-btn gd-sm', '🔄 Flip camera'); flip.type = 'button'; flip.onclick = async () => {
        if (flip.disabled) return; flip.disabled = true;
        const nf = h.facing === 'user' ? 'environment' : 'user';
        const old = h.stream.getVideoTracks(); const wasOn = !old[0] || old[0].enabled;
        old.forEach((t) => { try { t.stop(); } catch (e) {} });
        const tries = [{ facingMode: { exact: nf } }, { facingMode: nf }, { facingMode: { ideal: nf } }];
        let nt = null;
        for (let i = 0; i < tries.length && !nt; i++) {
          try { const ns = await navigator.mediaDevices.getUserMedia({ video: tries[i], audio: false }); nt = ns.getVideoTracks()[0]; } catch (e) {}
        }
        if (!nt) { try { const ns = await navigator.mediaDevices.getUserMedia({ video: { facingMode: h.facing }, audio: false }); nt = ns.getVideoTracks()[0]; GD.toast('This phone would not switch cameras.'); } catch (e) { GD.toast('Camera could not restart. End live and start again.'); flip.disabled = false; return; } }
        else h.facing = nf;
        nt.enabled = wasOn;
        old.forEach((t) => { try { h.stream.removeTrack(t); } catch (e) {} });
        h.stream.addTrack(nt);
        Object.keys(h.peers).forEach((k) => { const pc = h.peers[k].pc; if (pc) pc.getSenders().forEach((sn) => { if (sn.track && sn.track.kind === 'video') { try { sn.replaceTrack(nt); } catch (e) {} } }); });
        const v = $('.gd-self', stage); if (v) { v.srcObject = null; v.srcObject = h.stream; v.play && v.play().catch(() => {}); }
        flip.disabled = false;
      };
      row.append(cam, flip);
    }
    row.appendChild(end); wrap.appendChild(row); liveChat(wrap);
  }
  function paintHostAgora(wrap, end) {
    const h = hostS, stage = el('div', 'gd-stage'); wrap.appendChild(stage);
    const box = el('div', 'gd-agbox gd-agself'); box.style.cssText = h.kind === 'video' ? 'width:100%;height:62vh;background:#000' : 'min-height:60px'; stage.appendChild(box);
    if (h.kind === 'video') h.cam.play(box); else { const eq = el('div', 'gd-eq'); eq.innerHTML = '<i></i><i></i><i></i><i></i><i></i>'; stage.appendChild(eq); }
    h.statEl = el('div', 'gd-note'); h.statEl.style.color = '#fca5a5'; wrap.appendChild(h.statEl); hostStats();
    const row = el('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
    const mic = el('button', 'gd-btn gd-sm', '🎤 Mute'); mic.type = 'button';
    mic.onclick = async () => { const on = !h.mic.enabled; await h.mic.setEnabled(on); mic.textContent = on ? '🎤 Mute' : '🔇 Unmute'; };
    row.appendChild(mic);
    if (h.kind === 'video') {
      const cam = el('button', 'gd-btn gd-sm', '📷 Camera off'); cam.type = 'button';
      cam.onclick = async () => { const on = !h.cam.enabled; await h.cam.setEnabled(on); cam.textContent = on ? '📷 Camera off' : '📷 Camera on'; };
      const flip = el('button', 'gd-btn gd-sm', '🔄 Flip camera'); flip.type = 'button';
      flip.onclick = async () => {
        if (flip.disabled) return; flip.disabled = true; const A = window.AgoraRTC, nf = h.facing === 'user' ? 'environment' : 'user', wasOn = h.cam.enabled;
        try { await h.client.unpublish([h.cam]); } catch (e) {} try { h.cam.stop(); h.cam.close(); } catch (e) {}
        let nc = null, got = nf;
        try { nc = await A.createCameraVideoTrack(agoraCamCfg(nf)); } catch (e) { got = h.facing; try { nc = await A.createCameraVideoTrack(agoraCamCfg(h.facing)); GD.toast('This phone would not switch cameras.'); } catch (e2) { GD.toast('Camera could not restart. End live and start again.'); flip.disabled = false; return; } }
        try { if (!wasOn) await nc.setEnabled(false); await h.client.publish([nc]); } catch (e) { GD.toast('Could not send the new camera. End live and start again.'); }
        h.cam = nc; h.facing = got; box.innerHTML = ''; nc.play(box); flip.disabled = false;
      };
      row.append(cam, flip);
    }
    row.appendChild(end); wrap.appendChild(row); liveChat(wrap);
  }
  async function endLive() {
    const h = hostS; if (!h) return; hostS = null; clearInterval(h.timer); try { h.unsub && h.unsub(); } catch (e) {}
    Object.keys(h.peers || {}).forEach((k) => { try { h.peers[k].pc && h.peers[k].pc.close(); } catch (e) {} });
    if (h.agora) { try { h.mic && h.mic.close(); } catch (e) {} try { h.cam && h.cam.close(); } catch (e) {} try { h.client && h.client.leave(); } catch (e) {} }
    try { h.stream && h.stream.getTracks().forEach((t) => { t.onended = null; t.stop(); }); } catch (e) {} try { h.wake && h.wake.release(); } catch (e) {}
    try { await statRef().set({ on: false, endedAt: ts(), by: username }); } catch (e) { GD.toast('Could not update the live status. Check your connection.'); }
    try { const vs = await roomRef().collection('viewers').get(); const b = Live.db.batch(); vs.docs.forEach((d) => b.delete(d.ref)); await b.commit(); } catch (e) {}
    updatePill(); forceLive(); GD.toast('Live ended.');
  }

  /* ====================================================================== public hooks used by the main script */
  const API = {
    init(gd) {
      GD = gd; CFG = gd.CFG; Live = gd.Live; fb = window.firebase;
      CFG.accounts = Object.assign({ superAdmin: 'superadmin', goddess: 'drsika' }, CFG.accounts || {});
      buildShells(); heroVideo(); labels();
      if (!Live.ready || !Live.auth) { if (CFG.requireLogin) openLogin('The login service could not be reached. Please reload.'); return; }
      startDrops(); startWishes(); startLiveWatch(); Live.auth.onAuthStateChanged(onAuth);
      if (CFG.requireLogin && !Live.auth.currentUser) openLogin();
      $('#gd-login-form').addEventListener('submit', () => { wasLoginAttempt = true; });
    },
    who() { return user ? { uid: user.uid, username } : {}; },
    checkoutGuard(ids) {
      if (ids.some((id) => drops[id]) && !user) { GD.closeCart(); GD.toast('Log in first: new drops unlock inside your Member Lounge.'); wasLoginAttempt = false; openLogin(); return false; }
      return true;
    },
    afterCheckout(code, ids) {
      const has = ids.some((id) => drops[id]); const host = $('#pay-panel'); if (!host) return;
      let n = $('#pay-member-note'); if (!n) { n = el('p', 'text-[11px] text-gold-300'); n.id = 'pay-member-note'; host.prepend(n); }
      n.textContent = has ? 'Drops in this order open under “My Unlocked” in your Member Lounge as soon as the Goddess confirms your payment (' + code + ').' : ''; n.classList.toggle('hidden', !has);
    }
  };
  window.GDMembers = API;
})();
