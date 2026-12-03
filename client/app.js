/* Miami iX · Portal de clientes · v1 (30/11/2026)
   Um arquivo para as duas telas:
     /client/          → cliente (window.PORTAL_MODE = 'client')
     /desk/            → Marcos  (window.PORTAL_MODE = 'admin')
   Segurança está no banco (RLS). Aqui é só interface.
   Pontos de extensão para depois (aviso por WhatsApp, Mia respondendo,
   transcrição): ver HOOKS no fim do arquivo. */
(function () {
  'use strict';

  var C = window.PORTAL_CONFIG;
  var TX = window.PORTAL_TX;
  var TYPES = window.PORTAL_TYPES;
  var LONG = window.PORTAL_LONG;
  var MODE = window.PORTAL_MODE === 'admin' ? 'admin' : 'client';
  var ADMIN = MODE === 'admin';
  var STATUSES = ['received', 'in_production', 'review', 'delivered', 'cancelled'];
  var CLOSED = { delivered: 1, cancelled: 1 };
  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  var sb = window.supabase.createClient(C.url, C.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' }
  });

  // ---------------------------------------------------------------- state
  var S = {
    lang: 'en', user: null, booted: false,
    accounts: [], members: [], projects: [], threads: [],
    unread: {}, last: {},
    current: null, msgs: [],
    showClosed: false,
    pending: [], linkOpen: false,
    rec: null, channel: null,
    signed: {}
  };

  // ---------------------------------------------------------------- utils
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function t(k, v) {
    var s = (TX[S.lang] && TX[S.lang][k]) || TX.en[k] || k;
    if (v) Object.keys(v).forEach(function (x) { s = s.split('{' + x + '}').join(v[x]); });
    return s;
  }
  function linkify(s) {
    return esc(s).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g, function (u) {
      return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>';
    });
  }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? u : null; }
  function fmtTime(d) { return new Intl.DateTimeFormat(S.lang, { hour: 'numeric', minute: '2-digit' }).format(new Date(d)); }
  function fmtDay(d) {
    var x = new Date(d), n = new Date(), y = new Date(); y.setDate(n.getDate() - 1);
    if (x.toDateString() === n.toDateString()) return t('today');
    if (x.toDateString() === y.toDateString()) return t('yesterday');
    return new Intl.DateTimeFormat(S.lang, { weekday: 'short', month: 'short', day: 'numeric' }).format(x);
  }
  function fmtShort(d) {
    var x = new Date(d), n = new Date();
    if (x.toDateString() === n.toDateString()) return fmtTime(d);
    return new Intl.DateTimeFormat(S.lang, { month: 'short', day: 'numeric' }).format(x);
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    return new Intl.DateTimeFormat(S.lang, { month: 'short', day: 'numeric', year: 'numeric' })
      .format(new Date(+p[0], +p[1] - 1, +p[2]));
  }
  function fmtSize(b) {
    if (!b && b !== 0) return '';
    return b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1024 / 1024).toFixed(1) + ' MB';
  }
  function uid() {
    return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  }
  function safeName(n) {
    var parts = String(n || 'file').split('.');
    var ext = parts.length > 1 ? '.' + parts.pop().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) : '';
    var base = parts.join('.').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'file';
    return base + ext;
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} }

  var toastTimer;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 4200);
  }
  // Roda uma chamada ao Supabase; em erro de rede mostra aviso e devolve null.
  async function run(promise, quiet) {
    try {
      var r = await promise;
      if (r && r.error) { console.warn(r.error); if (!quiet) toast(t('netErr')); return null; }
      return r ? (r.data === undefined || r.data === null ? true : r.data) : true;
    } catch (e) {
      console.warn(e); if (!quiet) toast(t('netErr')); return null;
    }
  }

  var ICON = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 5l-7 7 7 7"/></svg>',
    clip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20.5 11.5l-8.2 8.2a5 5 0 01-7.1-7.1l8.5-8.5a3.3 3.3 0 014.7 4.7l-8.5 8.5a1.7 1.7 0 01-2.4-2.4l7.8-7.8"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1-1"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    file: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
    ext: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>'
  };

  // ---------------------------------------------------------------- language
  function initLang() {
    var key = ADMIN ? 'mix-portal-admin-lang' : 'mix-lang';
    var q = (location.search.match(/[?&]lang=(en|pt|es)/) || [])[1];
    var l = q || lsGet(key);
    if (!TX[l]) {
      if (ADMIN) l = 'pt';
      else {
        var n = (navigator.languages || [navigator.language || 'en']).map(function (x) { return String(x).slice(0, 2).toLowerCase(); });
        l = n.filter(function (x) { return TX[x]; })[0] || 'en';
      }
    }
    S.lang = l;
    document.documentElement.lang = l;
    var box = $('#lang');
    box.innerHTML = ['en', 'pt', 'es'].map(function (x) {
      return '<button type="button" data-l="' + x + '" class="' + (x === l ? 'on' : '') + '">' + x.toUpperCase() + '</button>';
    }).join('');
    box.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      S.lang = b.dataset.l; lsSet(key, S.lang); document.documentElement.lang = S.lang;
      $$('button', box).forEach(function (x) { x.classList.toggle('on', x === b); });
      rerender();
    };
  }
  function rerender() {
    $('#tag').textContent = ADMIN ? 'Desk' : t('portal');
    $('#signout').textContent = t('signOut');
    $('#offline').textContent = t('offline');
    if (S.booted) { renderSide(); renderMain(); }
    else if (S.gate) S.gate();
  }

  // ---------------------------------------------------------------- gate / login
  // 3D do site: cheio na tela de entrada, calmo dentro do portal (ferramenta de trabalho).
  function net3d(calm) { window.MIX3D = calm ? { dim: .55, speed: .45, lowfps: true } : { dim: 1 }; }
  function showGate(html) {
    net3d(false);
    $('#app').hidden = true;
    var g = $('#gate'); g.hidden = false;
    g.innerHTML = '<div class="gate-card">' + html + '</div>';
  }
  function gateLogin(prefill, note) {
    S.gate = function () { gateLogin($('#em') ? $('#em').value : prefill, null); };
    showGate(
      '<div class="k">' + esc(ADMIN ? t('adminPortal') : t('portal')) + '</div>' +
      '<h1>' + esc(ADMIN ? t('adminLoginTitle') : t('loginTitle')) + '</h1>' +
      '<p>' + esc(t('loginLead')) + '</p>' +
      '<form id="f-email" novalidate>' +
      '<label class="field"><span class="k">' + esc(t('email')) + '</span>' +
      '<input class="input" id="em" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" required value="' + esc(prefill || '') + '"></label>' +
      '<button class="btn full" id="b-send">' + esc(t('sendCode')) + '</button>' +
      '<div class="note' + (note && note.err ? ' err' : '') + '" id="n-email"' + (note ? '' : ' hidden') + '>' + (note ? esc(note.text) : '') + '</div>' +
      '</form>'
    );
    $('#f-email').onsubmit = onSendCode;
    setTimeout(function () { var e = $('#em'); if (e && !prefill) e.focus(); }, 50);
  }
  async function onSendCode(e) {
    e.preventDefault();
    var email = $('#em').value.trim().toLowerCase();
    var note = $('#n-email'), btn = $('#b-send');
    note.hidden = true; note.classList.remove('err');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { note.textContent = t('badEmail'); note.classList.add('err'); note.hidden = false; return; }
    btn.disabled = true;
    // Admin: só o email do Marcos. Cliente: só quem está cadastrado.
    var ok;
    if (ADMIN) ok = email === C.adminEmail;
    else {
      ok = await run(sb.rpc('portal_has_access', { p_email: email }), true);
      if (ok === null) { btn.disabled = false; note.textContent = t('netErr'); note.classList.add('err'); note.hidden = false; return; }
    }
    if (!ok) {
      btn.disabled = false;
      showBlocked(ADMIN ? t('noAccess') : t('blocked'), false);
      return;
    }
    var sent = await sendOtp(email);
    if (sent !== true) {
      btn.disabled = false;
      note.textContent = sent; note.classList.add('err'); note.hidden = false;
      return;
    }
    gateCode(email);
  }
  // Manda o código. Devolve true ou a mensagem de erro.
  async function sendOtp(email) {
    try {
      var r = await sb.auth.signInWithOtp({
        email: email,
        options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname }
      });
      if (r.error) return r.error.status === 429 ? t('wait') : t('netErr');
      S.lastSent = Date.now();
      return true;
    } catch (err) { return t('netErr'); }
  }
  function gateCode(email) {
    S.gate = function () { gateCode(email); };
    showGate(
      '<div class="k">' + esc(ADMIN ? t('adminPortal') : t('portal')) + '</div>' +
      '<h1>' + esc(ADMIN ? t('adminLoginTitle') : t('loginTitle')) + '</h1>' +
      '<p>' + esc(t('codeSent', { e: email })) + '</p>' +
      '<form id="f-code" novalidate>' +
      '<label class="field"><span class="k">' + esc(t('code')) + '</span>' +
      '<input class="input code" id="cd" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label>' +
      '<button class="btn full" id="b-in">' + esc(t('signIn')) + '</button>' +
      '<div class="note err" id="n-code" hidden></div>' +
      '<button type="button" class="btn full ghost" id="b-resend" disabled></button>' +
      '<button type="button" class="link-btn" id="b-other">' + esc(t('otherEmail')) + '</button>' +
      '</form>'
    );
    var cd = $('#cd');
    setTimeout(function () { cd.focus(); }, 50);
    cd.oninput = function () { cd.value = cd.value.replace(/\D/g, ''); };
    $('#b-other').onclick = function () { clearInterval(S.resendTimer); gateLogin(email); };
    // Reenviar: liberado 60 s depois do último envio (limite do Supabase).
    var rb = $('#b-resend');
    var tick = function () {
      if (!rb.isConnected) { clearInterval(S.resendTimer); return; }
      var left = Math.ceil(((S.lastSent || 0) + 60000 - Date.now()) / 1000);
      if (left > 0) { rb.disabled = true; rb.textContent = t('resendIn', { s: left }); }
      else if (!rb.dataset.busy) { rb.disabled = false; rb.textContent = t('resend'); }
    };
    clearInterval(S.resendTimer);
    S.resendTimer = setInterval(tick, 500); tick();
    rb.onclick = async function () {
      var n = $('#n-code');
      rb.dataset.busy = '1'; rb.disabled = true;
      var sent = await sendOtp(email);
      delete rb.dataset.busy;
      n.classList.toggle('err', sent !== true);
      n.textContent = sent === true ? t('resent') : sent; n.hidden = false;
      cd.value = ''; cd.focus(); tick();
    };
    $('#f-code').onsubmit = async function (e) {
      e.preventDefault();
      var token = cd.value.trim(), n = $('#n-code'), b = $('#b-in');
      if (token.length < 6) { n.textContent = t('badCode'); n.hidden = false; return; }
      b.disabled = true; n.hidden = true;
      try {
        var r = await sb.auth.verifyOtp({ email: email, token: token, type: 'email' });
        if (r.error) { b.disabled = false; n.textContent = r.error.status === 429 ? t('wait') : t('badCode'); n.hidden = false; return; }
        boot(r.data.session);
      } catch (err) { b.disabled = false; n.textContent = t('netErr'); n.hidden = false; }
    };
  }
  function showBlocked(text, signedIn) {
    S.gate = function () { showBlocked(ADMIN ? t('noAccess') : t('blocked'), signedIn); };
    showGate(
      '<div class="k">' + esc(ADMIN ? t('adminPortal') : t('portal')) + '</div>' +
      '<p class="blocked">' + esc(text) + '</p>' +
      (signedIn ? '<button class="btn full ghost" id="b-out2">' + esc(t('signOut')) + '</button>'
                : '<button type="button" class="link-btn" id="b-back">' + esc(t('otherEmail')) + '</button>')
    );
    if (signedIn) $('#b-out2').onclick = signOut;
    else $('#b-back').onclick = function () { gateLogin(''); };
  }
  async function signOut() {
    try { if (S.channel) sb.removeChannel(S.channel); } catch (e) {}
    try { await sb.auth.signOut(); } catch (e) {}
    location.href = location.pathname;
  }

  // ---------------------------------------------------------------- boot
  async function boot(session) {
    if (S.booted || !session) return;
    S.booted = true;
    S.user = session.user;
    $('#signout').hidden = false;
    showGate('<div class="loading">' + esc(t('loading')) + '</div>');

    if (ADMIN) {
      var isAdmin = await run(sb.rpc('is_admin'), true);
      if (!isAdmin) { S.booted = false; showBlocked(t('noAccess'), true); return; }
    }
    var ok = await loadAll();
    if (!ok) { S.booted = false; showGate('<p class="note err">' + esc(t('netErr')) + '</p><button class="btn full" onclick="location.reload()">↻</button>'); return; }
    if (!ADMIN && !S.accounts.length) { S.booted = false; showBlocked(t('blocked'), true); return; }

    $('#gate').hidden = true; $('#app').hidden = false; net3d(true);
    S.gate = null;
    renderSide();
    renderMain();
    subscribe();
    var want = ssGet('mix-portal-open');
    ssSet('mix-portal-open', null);
    if (want && S.threads.some(function (x) { return x.id === want; })) openThread(want);
    else if (window.innerWidth > 900) {
      var g = S.threads.filter(function (x) { return x.kind === 'general'; })[0];
      if (!ADMIN && g) openThread(g.id);
    }
  }

  async function loadAll() {
    var r = await Promise.all([
      run(sb.from('accounts').select('id,name,created_at').order('name'), true),
      run(sb.from('members').select('id,account_id,email,name,active').order('created_at'), true),
      run(sb.from('projects').select('id,account_id,name,archived,created_at').order('name'), true),
      run(sb.from('threads').select('*').order('last_message_at', { ascending: false }), true),
      run(sb.from('messages').select('id,thread_id,sender,body,files,created_at,read_at').order('created_at', { ascending: false }).limit(600), true)
    ]);
    if (r.some(function (x) { return x === null; })) return false;
    S.accounts = r[0]; S.members = r[1]; S.projects = r[2]; S.threads = r[3];
    S.unread = {}; S.last = {};
    r[4].forEach(function (m) {
      if (!S.last[m.thread_id] && m.sender !== 'system') S.last[m.thread_id] = m;
      if (!m.read_at && isTheirs(m)) S.unread[m.thread_id] = (S.unread[m.thread_id] || 0) + 1;
    });
    if (ADMIN) {
      // Briefs que ainda não viraram cliente nem foram arquivados (aparecem no topo da coluna).
      var b = await run(sb.from('briefs').select('id,name,company,status,created_at,account_id')
        .is('account_id', null).neq('status', 'archived').order('created_at', { ascending: false }), true);
      S.briefs = b || [];
    }
    return true;
  }
  function isTheirs(m) { return ADMIN ? m.sender === 'client' : (m.sender === 'admin' || m.sender === 'system'); }
  function isMine(m) { return ADMIN ? m.sender === 'admin' : m.sender === 'client'; }

  // ---------------------------------------------------------------- realtime
  function subscribe() {
    S.channel = sb.channel('portal-' + MODE)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, function (p) {
        if (p.eventType === 'INSERT') onMessage(p.new);
        else if (p.eventType === 'UPDATE') onMessageUpdate(p.new);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'threads' }, function (p) {
        if (p.eventType === 'DELETE') {
          S.threads = S.threads.filter(function (x) { return x.id !== p.old.id; });
          if (S.current && S.current.id === p.old.id) { S.current = null; renderMain(); }
        } else upsert(S.threads, p.new);
        if (S.current && p.new && S.current.id === p.new.id) { S.current = p.new; renderHead(); }
        renderSide();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, function (p) {
        if (p.eventType === 'DELETE') S.projects = S.projects.filter(function (x) { return x.id !== p.old.id; });
        else upsert(S.projects, p.new);
        renderSide();
      })
      .subscribe(function (status) {
        // Ao reconectar, recarrega o que pode ter chegado enquanto estava fora.
        if (status === 'SUBSCRIBED' && S.subscribedOnce) refresh();
        if (status === 'SUBSCRIBED') S.subscribedOnce = true;
      });
  }
  function upsert(list, row) {
    for (var i = 0; i < list.length; i++) if (list[i].id === row.id) { list[i] = row; return; }
    list.unshift(row);
  }
  function onMessage(m) {
    if (m.sender !== 'system') S.last[m.thread_id] = m;
    var th = S.threads.filter(function (x) { return x.id === m.thread_id; })[0];
    if (th) th.last_message_at = m.created_at;
    if (S.current && S.current.id === m.thread_id) {
      if (!S.msgs.some(function (x) { return x.id === m.id; })) {
        S.msgs.push(m);
        appendMsg(m);
      }
      if (isTheirs(m) && !document.hidden) markRead(m.thread_id);
      else if (isTheirs(m)) S.unread[m.thread_id] = (S.unread[m.thread_id] || 0) + 1;
    } else if (isTheirs(m)) {
      S.unread[m.thread_id] = (S.unread[m.thread_id] || 0) + 1;
    }
    renderSide();
    HOOKS.onMessage(m);
  }
  function onMessageUpdate(m) {
    if (!S.current || S.current.id !== m.thread_id) return;
    for (var i = 0; i < S.msgs.length; i++) if (S.msgs[i].id === m.id) S.msgs[i] = m;
    renderSeen();
  }
  async function refresh() {
    if (await loadAll()) {
      renderSide();
      if (S.current) {
        var cur = S.threads.filter(function (x) { return x.id === S.current.id; })[0];
        if (cur) openThread(cur.id, true); else { S.current = null; renderMain(); }
      }
    }
  }
  var readTimer;
  function markRead(threadId) {
    S.unread[threadId] = 0;
    clearTimeout(readTimer);
    readTimer = setTimeout(function () { run(sb.rpc('mark_read', { p_thread: threadId }), true); }, 400);
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && S.current && S.unread[S.current.id]) { markRead(S.current.id); renderSide(); }
  });

  // ---------------------------------------------------------------- sidebar
  function projOf(id) { return S.projects.filter(function (p) { return p.id === id; })[0]; }
  function acctOf(id) { return S.accounts.filter(function (a) { return a.id === id; })[0]; }
  function threadTitle(th) { return th.kind === 'general' ? t('general') : th.title; }

  function briefsHtml() {
    var L = { pt: ['Briefs', 'novo', 'Ver todos', 'Nenhum brief novo.'], es: ['Briefs', 'nuevo', 'Ver todos', 'Ningún brief nuevo.'], en: ['Briefs', 'new', 'See all', 'No new briefs.'] }[S.lang] || ['Briefs', 'new', 'See all', 'No new briefs.'];
    var list = S.briefs || [];
    var nNew = list.filter(function (b) { return b.status === 'new'; }).length;
    var h = '<section class="acct briefs-s"><div class="acct-h"><h2>' + L[0] + (nNew ? ' <span class="badge">' + nNew + '</span>' : '') + '</h2>' +
      '<div class="acct-tools"><a class="mini" href="/desk/briefs/" style="text-decoration:none">' + esc(L[2]) + '</a></div></div>';
    if (!list.length) h += '<div class="empty-s">' + esc(L[3]) + '</div>';
    list.slice(0, 8).forEach(function (b) {
      h += '<a class="item" style="text-decoration:none;color:inherit" href="/desk/briefs/#b=' + b.id + '"><div class="item-t"><b>' + esc(b.company || b.name) + '</b>' +
        (b.status === 'new' ? '<span class="badge">' + esc(L[1]) + '</span>' : '') + '</div>' +
        '<div class="item-s"><span>' + esc(b.name) + ' · ' + esc(fmtShort(b.created_at)) + '</span></div></a>';
    });
    return h + '</section>';
  }

  // Árvore do Desk: cada cliente abre (+) e fecha (−); fica lembrado neste aparelho.
  var OPEN = {};
  try { OPEN = JSON.parse(localStorage.getItem('desk-open') || '{}') || {}; } catch (e) { OPEN = {}; }
  function isOpen(id) { return !ADMIN || S.accounts.length < 2 || !!OPEN[id]; }
  function toggleAcct(id) {
    OPEN[id] = !OPEN[id];
    try { localStorage.setItem('desk-open', JSON.stringify(OPEN)); } catch (e) {}
    renderSide();
  }

  function renderSide() {
    var html = ADMIN ? briefsHtml() : '';
    var tree = ADMIN && S.accounts.length > 1;
    var TL = { pt: ['Abrir', 'Fechar'], es: ['Abrir', 'Cerrar'], en: ['Open', 'Close'] }[S.lang] || ['Open', 'Close'];
    S.accounts.forEach(function (a) {
      var ths = S.threads.filter(function (x) { return x.account_id === a.id; });
      var gen = ths.filter(function (x) { return x.kind === 'general'; })[0];
      var unreadTotal = ths.reduce(function (n, x) { return n + (S.unread[x.id] || 0); }, 0);
      var open = isOpen(a.id);
      html += '<section class="acct' + (tree ? ' tree' : '') + (open ? ' open' : '') + (ADMIN && unreadTotal ? ' has-new' : '') + '">';
      html += '<div class="acct-h">' + (tree
        ? '<button class="acct-tg" data-act="toggleacct" data-a="' + a.id + '" aria-expanded="' + open + '" title="' + esc(TL[open ? 1 : 0]) + '"><span class="pm" aria-hidden="true">' + (open ? '−' : '+') + '</span>' +
          '<h2>' + esc(a.name) + (unreadTotal ? ' <span class="badge">' + unreadTotal + '</span>' : '') + '</h2></button>'
        : '<h2>' + esc(a.name) + (ADMIN && unreadTotal ? ' <span class="badge">' + unreadTotal + '</span>' : '') + '</h2>');
      html += '<div class="acct-tools">' + (ADMIN ? '<button class="mini" data-act="people" data-a="' + a.id + '">' + esc(t('people')) + '</button>' +
        '<button class="mini mini-ic" data-act="delacct" data-a="' + a.id + '" title="' + esc(t('deleteClient')) + '" aria-label="' + esc(t('deleteClient')) + '">' + ICON.trash + '</button>' : '') + '</div></div>';
      if (!open) { html += '</section>'; return; }
      if (gen) html += itemHtml(gen, t('generalSub'));
      html += '<div class="grp"><span class="k">' + esc(t('projects')) + '</span><button class="mini" data-act="newproj" data-a="' + a.id + '">+ ' + esc(t('newProject')) + '</button></div>';
      var projs = S.projects.filter(function (p) { return p.account_id === a.id && !p.archived; });
      if (!projs.length) html += '<div class="empty-s">' + esc(t('noProjects')) + '</div>';
      projs.forEach(function (p) {
        var reqs = ths.filter(function (x) { return x.project_id === p.id && (S.showClosed || !CLOSED[x.status] || (S.current && S.current.id === x.id)); });
        html += '<div class="proj"><div class="proj-n"><span>' + esc(p.name) + '</span><button data-act="newreq" data-p="' + p.id + '">+ ' + esc(t('newRequest')) + '</button></div>';
        if (!reqs.length) html += '<div class="empty-s">' + esc(t('noOpen')) + '</div>';
        reqs.forEach(function (th) { html += itemHtml(th); });
        html += '</div>';
      });
      html += '</section>';
    });
    $('#side-in').innerHTML = html;
    $('#side-foot').innerHTML =
      '<button class="btn" data-act="newreq">+ ' + esc(t('newRequest')) + '</button>' +
      (ADMIN ? '<button class="btn ghost" data-act="newclient">+ ' + esc(t('newClient')) + '</button>' : '') +
      '<label class="toggle"><input type="checkbox" id="showclosed"' + (S.showClosed ? ' checked' : '') + '> ' + esc(t('showClosed')) + '</label>' +
      '<div class="who">' + esc(t('signedAs', { e: S.user.email })) + '</div>';
    $('#showclosed').onchange = function (e) { S.showClosed = e.target.checked; renderSide(); };
  }
  function itemHtml(th, sub) {
    var last = S.last[th.id];
    var n = S.unread[th.id] || 0;
    var pv = sub || '';
    if (last) {
      var who = isMine(last) ? t('you') + ': ' : '';
      var body = last.body ? last.body : ((last.files || []).some(function (f) { return /^audio\//.test(f.type || ''); }) ? t('voiceNote') : t('attachment'));
      pv = who + body.replace(/\s+/g, ' ');
    }
    return '<button class="item' + (S.current && S.current.id === th.id ? ' on' : '') + '" data-open="' + th.id + '">' +
      '<div class="item-t"><b>' + esc(threadTitle(th)) + '</b>' +
      (th.kind === 'request' ? '<span class="pill ' + th.status + '">' + esc(t('status_' + th.status)) + '</span>' : '') +
      (n ? '<span class="badge">' + n + '</span>' : '') + '</div>' +
      '<div class="item-s"><span class="pv">' + esc(pv) + '</span>' +
      (last ? '<time>' + esc(fmtShort(last.created_at)) + '</time>' : '') + '</div></button>';
  }

  // ---------------------------------------------------------------- main / thread
  function renderMain() {
    var m = $('#main');
    if (!S.current) {
      document.body.classList.remove('in-thread');
      m.innerHTML = '<div class="empty-m"><div class="k">' + esc(ADMIN ? t('adminPortal') : t('portal')) + '</div>' +
        '<h2>' + esc(t('emptyTitle')) + '</h2><p>' + esc(t('emptyMain')) + '</p>' +
        '<button class="btn" data-act="newreq">+ ' + esc(t('newRequest')) + '</button></div>';
      return;
    }
    m.innerHTML = '<header class="th-head" id="th-head"></header><div class="msgs" id="msgs"></div><div class="composer" id="composer"></div>';
    renderHead();
    renderMsgs();
    renderComposer();
  }

  function renderHead() {
    var th = S.current, h = $('#th-head');
    if (!th || !h) return;
    var p = th.project_id ? projOf(th.project_id) : null;
    var a = acctOf(th.account_id);
    var sub = [];
    if (ADMIN && a) sub.push(esc(a.name));
    if (p) sub.push(esc(p.name));
    if (th.kind === 'request') sub.push(esc(t('type_' + th.type)));
    if (th.due_date) sub.push(esc(t('dueShort', { d: fmtDate(th.due_date) })));
    if (th.kind === 'general') sub.push(esc(t('generalSub')));

    var actions = '';
    if (th.kind === 'request') {
      if (ADMIN) {
        actions = '<select class="select" id="st" style="width:auto;padding:8px 10px;font-size:13px">' +
          STATUSES.map(function (s) { return '<option value="' + s + '"' + (s === th.status ? ' selected' : '') + '>' + esc(t('status_' + s)) + '</option>'; }).join('') +
          '</select>';
      } else {
        actions = '<span class="pill ' + th.status + '">' + esc(t('status_' + th.status)) + '</span>';
      }
    }

    var brief = '';
    var fields = (th.details && th.details.fields) || {};
    var keys = Object.keys(fields).filter(function (k) { return String(fields[k] || '').trim(); });
    if (keys.length) {
      brief = '<details class="brief"><summary><span class="k">' + esc(t('brief')) + '</span></summary><dl>' +
        keys.map(function (k) { return '<dt>' + esc(t('f_' + k)) + '</dt><dd>' + linkify(fields[k]) + '</dd>'; }).join('') +
        '</dl></details>';
    }
    var review = '';
    if (!ADMIN && th.kind === 'request' && th.status === 'review') {
      review = '<div class="review-bar"><p>' + esc(t('reviewBanner')) + '</p><div class="acts">' +
        '<button class="chg" id="b-chg">' + esc(t('requestChanges')) + '</button>' +
        '<button class="ok" id="b-ok">' + esc(t('approve')) + '</button></div></div>';
    }

    h.innerHTML = '<div class="th-row"><button class="back ic" id="b-back" aria-label="Back">' + ICON.back + '</button>' +
      '<div class="th-title"><h2>' + esc(threadTitle(th)) + '</h2><div class="th-sub">' + sub.join(' <span>·</span> ') + '</div></div>' +
      '<div class="th-actions">' + actions + '</div></div>' + brief + review;

    $('#b-back').onclick = closeThread;
    var st = $('#st');
    if (st) st.onchange = async function () {
      st.disabled = true;
      var ok = await run(sb.from('threads').update({ status: st.value }).eq('id', th.id));
      st.disabled = false;
      if (!ok) st.value = th.status; else reloadThread(th.id);
    };
    if ($('#b-ok')) $('#b-ok').onclick = function () { decide('approve'); };
    if ($('#b-chg')) $('#b-chg').onclick = function () { decide('changes'); };
  }
  // Atualiza a conversa e as mensagens novas (ex.: linha de status) sem depender do tempo real.
  async function reloadThread(id) {
    var th = await run(sb.from('threads').select('*').eq('id', id).single(), true);
    if (!th) return;
    upsert(S.threads, th);
    var rows = await run(sb.from('messages').select('*').eq('thread_id', id).order('created_at', { ascending: true }).limit(1000), true);
    if (S.current && S.current.id === id) {
      S.current = th; renderHead();
      (rows || []).forEach(function (m) {
        if (!S.msgs.some(function (x) { return x.id === m.id; })) { S.msgs.push(m); appendMsg(m); }
      });
    }
    renderSide();
  }
  async function decide(d) {
    var id = S.current.id;
    var ok = await run(sb.rpc('client_decide', { p_thread: id, p_decision: d }));
    if (ok !== null) await reloadThread(id);
    if (ok !== null && d === 'changes') {
      var ta = $('#ta'); if (ta) { ta.placeholder = t('changesPh'); ta.focus(); }
    }
  }

  async function openThread(id, keepScroll) {
    var th = S.threads.filter(function (x) { return x.id === id; })[0];
    if (!th) return;
    if (!S.current || S.current.id !== id) { S.pending = []; S.linkOpen = false; stopRec(false); }
    S.current = th;
    S.msgs = [];
    document.body.classList.add('in-thread');
    renderSide();
    renderMain();
    $('#msgs').innerHTML = '<div class="loading">' + esc(t('loading')) + '</div>';
    var rows = await run(sb.from('messages').select('*').eq('thread_id', id).order('created_at', { ascending: true }).limit(1000));
    if (!S.current || S.current.id !== id) return;
    S.msgs = rows || [];
    renderMsgs();
    if (S.unread[id]) { markRead(id); renderSide(); }
    else if (S.msgs.some(function (m) { return !m.read_at && isTheirs(m); })) markRead(id);
    try { history.replaceState(null, '', '#t=' + id); } catch (e) {}
  }
  function closeThread() {
    S.current = null; S.msgs = []; stopRec(false);
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    renderSide(); renderMain();
  }

  function renderMsgs() {
    var box = $('#msgs'); if (!box) return;
    box.innerHTML = '';
    S.lastDay = null;
    S.msgs.forEach(function (m) { box.insertAdjacentHTML('beforeend', msgHtml(m)); });
    renderSeen();
    box.scrollTop = box.scrollHeight;
    // Imagens e players mudam a altura ao carregar: desce de novo para a última mensagem.
    hydrateFiles(box).then(function () {
      box.scrollTop = box.scrollHeight;
      $$('img', box).forEach(function (i) { i.addEventListener('load', function () { box.scrollTop = box.scrollHeight; }, { once: true }); });
    });
  }
  function appendMsg(m) {
    var box = $('#msgs'); if (!box) return;
    var near = box.scrollHeight - box.scrollTop - box.clientHeight < 160;
    var ld = box.querySelector('.loading'); if (ld) ld.remove();
    box.insertAdjacentHTML('beforeend', msgHtml(m));
    hydrateFiles(box);
    renderSeen();
    if (near || isMine(m)) box.scrollTop = box.scrollHeight;
  }
  function msgHtml(m) {
    var out = '';
    var day = new Date(m.created_at).toDateString();
    if (day !== S.lastDay) { S.lastDay = day; out += '<div class="day k">' + esc(fmtDay(m.created_at)) + '</div>'; }
    if (m.sender === 'system') {
      var s = String(m.body || '').replace('status:', '');
      return out + '<div class="sys">' + esc(t('statusChanged', { s: t('status_' + s) })) + ' · ' + esc(fmtTime(m.created_at)) + '</div>';
    }
    var mine = isMine(m);
    var by = mine ? '' : '<span class="by">' + esc(m.author_name || (m.sender === 'admin' ? 'Miami iX' : '')) + '</span>';
    var files = (m.files || []).length ? '<div class="files">' + m.files.map(fileHtml).join('') + '</div>' : '';
    var body = m.body && m.body.trim() ? '<div class="bub">' + linkify(m.body) + '</div>' : '';
    return out + '<div class="msg ' + (mine ? 'mine' : 'theirs') + '" data-id="' + m.id + '">' + by + body + files +
      '<time>' + esc(fmtTime(m.created_at)) + '</time></div>';
  }
  function fileHtml(f) {
    if (f.url) {
      var u = safeUrl(f.url);
      if (!u) return '';
      return '<a class="f-chip" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + ICON.ext + '<span>' + esc(f.name || u) + '</span></a>';
    }
    if (!f.path) return '';
    var kind = /^image\//.test(f.type || '') ? 'img' : /^audio\//.test(f.type || '') ? 'audio' : /^video\//.test(f.type || '') ? 'video' : 'doc';
    return '<div class="f-wait" data-path="' + esc(f.path) + '" data-kind="' + kind + '" data-name="' + esc(f.name || '') + '" data-size="' + (f.size || '') + '"></div>';
  }
  // Troca os marcadores por imagem/áudio/vídeo/arquivo com link assinado (válido 1 h).
  async function hydrateFiles(box) {
    var els = $$('.f-wait[data-path]:not([data-busy])', box);
    els.forEach(function (x) { x.dataset.busy = '1'; });
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var path = el.dataset.path, kind = el.dataset.kind, name = el.dataset.name;
      var url = await signedUrl(path, kind === 'doc' ? name : null);
      if (!el.isConnected) continue;
      var html;
      if (!url) html = '<span class="f-chip">' + ICON.file + '<span>' + esc(name) + '</span></span>';
      else if (kind === 'img') html = '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer"><img class="f-img" src="' + esc(url) + '" alt="' + esc(name) + '" loading="lazy"></a>';
      else if (kind === 'audio') html = '<audio class="f-media" controls preload="metadata" src="' + esc(url) + '"></audio>';
      else if (kind === 'video') html = '<video class="f-media" controls playsinline preload="metadata" src="' + esc(url) + '"></video>';
      else html = '<a class="f-chip" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + ICON.file + '<span>' + esc(name) + '</span><small>' + esc(fmtSize(+el.dataset.size)) + '</small></a>';
      el.outerHTML = html;
    }
  }
  async function signedUrl(path, downloadName) {
    var key = path + '|' + (downloadName || '');
    var c = S.signed[key];
    if (c && c.exp > Date.now()) return c.url;
    var opts = downloadName ? { download: downloadName } : undefined;
    var r = await run(sb.storage.from(C.bucket).createSignedUrl(path, 3600, opts), true);
    if (!r || !r.signedUrl) return null;
    S.signed[key] = { url: r.signedUrl, exp: Date.now() + 50 * 60 * 1000 };
    return r.signedUrl;
  }
  function renderSeen() {
    var box = $('#msgs'); if (!box) return;
    $$('.seen', box).forEach(function (x) { x.remove(); });
    for (var i = S.msgs.length - 1; i >= 0; i--) {
      var m = S.msgs[i];
      if (m.sender === 'system') continue;
      if (!isMine(m)) return;
      if (m.read_at) {
        var el = box.querySelector('.msg[data-id="' + m.id + '"] time');
        if (el) el.insertAdjacentHTML('afterend', '<span class="seen">' + esc(t('seen')) + '</span>');
      }
      return;
    }
  }

  // ---------------------------------------------------------------- composer
  function renderComposer() {
    var c = $('#composer'); if (!c) return;
    if (S.rec) {
      c.innerHTML = '<div class="recbar"><span class="dot"></span><span class="tm" id="rec-tm">' + esc(t('recording')) + ' 0:00</span>' +
        '<button class="btn ghost" id="rec-x">' + esc(t('discard')) + '</button><button class="btn" id="rec-ok">' + esc(t('send')) + '</button></div>';
      $('#rec-x').onclick = function () { stopRec(false); };
      $('#rec-ok').onclick = function () { stopRec(true); };
      return;
    }
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    c.innerHTML =
      (S.linkOpen ? '<div class="linkrow"><input class="input" id="lk" type="url" inputmode="url" placeholder="' + esc(t('linkPh')) + '"><button class="btn" id="lk-ok">' + esc(t('add')) + '</button></div>' : '') +
      '<div class="pend" id="pend"' + (S.pending.length ? '' : ' hidden') + '></div>' +
      '<div class="c-row">' +
      '<button class="ic" id="c-att" title="' + esc(t('attach')) + '" aria-label="' + esc(t('attach')) + '">' + ICON.clip + '</button>' +
      '<button class="ic" id="c-lnk" title="' + esc(t('addLink')) + '" aria-label="' + esc(t('addLink')) + '">' + ICON.link + '</button>' +
      '<textarea id="ta" rows="1" placeholder="' + esc(t('write')) + '" maxlength="8000"></textarea>' +
      '<button class="ic" id="c-mic" title="' + esc(t('record')) + '" aria-label="' + esc(t('record')) + '">' + ICON.mic + '</button>' +
      '<button class="ic send" id="c-send" aria-label="' + esc(t('send')) + '" disabled>' + ICON.send + '</button>' +
      '<input type="file" id="c-file" multiple hidden></div>' +
      (coarse ? '' : '<div class="hint">' + esc(t('enterHint')) + '</div>');
    renderPending();
    var ta = $('#ta'), send = $('#c-send');
    var sync = function () {
      ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 180) + 'px';
      send.disabled = !ta.value.trim() && !S.pending.length;
    };
    ta.oninput = sync;
    ta.onkeydown = function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !coarse) { e.preventDefault(); sendMessage(); }
    };
    send.onclick = sendMessage;
    $('#c-att').onclick = function () { $('#c-file').click(); };
    $('#c-file').onchange = function (e) { addFiles(e.target.files); e.target.value = ''; sync(); };
    $('#c-lnk').onclick = function () { S.linkOpen = !S.linkOpen; var v = ta.value; renderComposer(); $('#ta').value = v; if (S.linkOpen) $('#lk').focus(); };
    $('#c-mic').onclick = startRec;
    if ($('#lk-ok')) {
      var addLink = function () {
        var u = $('#lk').value.trim();
        if (!/^https?:\/\//i.test(u)) u = u ? 'https://' + u : '';
        if (!safeUrl(u)) return;
        S.pending.push({ url: u, name: u.replace(/^https?:\/\//i, '').slice(0, 80) });
        S.linkOpen = false; var v = $('#ta').value; renderComposer(); $('#ta').value = v; $('#ta').oninput();
      };
      $('#lk-ok').onclick = addLink;
      $('#lk').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); addLink(); } };
    }
    // Arrastar e soltar arquivos na conversa (computador).
    var main = $('#main');
    main.ondragover = function (e) { e.preventDefault(); };
    main.ondrop = function (e) { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) { addFiles(e.dataTransfer.files); sync(); } };
  }
  function addFiles(list) {
    Array.prototype.forEach.call(list, function (f) {
      if (f.size > C.maxFileMB * 1024 * 1024) { toast(t('tooBig', { n: f.name })); return; }
      if (S.pending.length >= 10) return;
      S.pending.push({ file: f, name: f.name, size: f.size });
    });
    renderPending();
  }
  function renderPending() {
    var p = $('#pend'); if (!p) return;
    p.hidden = !S.pending.length;
    p.innerHTML = S.pending.map(function (x, i) {
      return '<span class="f-chip">' + (x.url ? ICON.ext : ICON.file) + '<span>' + esc(x.name) + '</span>' +
        (x.size ? '<small>' + esc(fmtSize(x.size)) + '</small>' : '') + '<button data-rm="' + i + '" aria-label="remove">×</button></span>';
    }).join('');
    p.onclick = function (e) {
      var b = e.target.closest('[data-rm]'); if (!b) return;
      S.pending.splice(+b.dataset.rm, 1); renderPending();
      var ta = $('#ta'); if (ta) ta.oninput();
    };
  }
  // Sobe os arquivos para <conta>/<conversa>/ e devolve a lista para a mensagem.
  async function uploadAll(th, items) {
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.url) { out.push({ url: it.url, name: it.name }); continue; }
      var f = it.file;
      var path = th.account_id + '/' + th.id + '/' + uid().slice(0, 8) + '-' + safeName(f.name);
      var r = await run(sb.storage.from(C.bucket).upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false }));
      if (!r) throw new Error('upload');
      out.push({ path: path, name: f.name, size: f.size, type: f.type || 'application/octet-stream' });
    }
    return out;
  }
  var sending = false;
  async function sendMessage() {
    if (sending || !S.current) return;
    var ta = $('#ta');
    var body = ta ? ta.value.trim() : '';
    if (!body && !S.pending.length) return;
    sending = true;
    var send = $('#c-send'); if (send) send.disabled = true;
    var th = S.current, items = S.pending.slice();
    if (items.some(function (x) { return x.file; })) toast(t('uploading'));
    try {
      var files = await uploadAll(th, items);
      var row = await run(sb.from('messages').insert({ thread_id: th.id, body: body, files: files }).select().single());
      if (row) {
        if (S.current && S.current.id === th.id) {
          S.pending = [];
          if (ta) { ta.value = ''; ta.placeholder = t('write'); ta.style.height = 'auto'; }
          renderPending();
          if (!S.msgs.some(function (x) { return x.id === row.id; })) { S.msgs.push(row); appendMsg(row); }
        }
        S.last[th.id] = row; renderSide();
        $('#toast').hidden = true;
      }
    } catch (e) { /* aviso já mostrado */ }
    sending = false;
    if ($('#ta')) $('#ta').oninput();
  }

  // ---------------------------------------------------------------- audio
  function pickMime() {
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    var opts = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    for (var i = 0; i < opts.length; i++) if (MediaRecorder.isTypeSupported(opts[i])) return opts[i];
    return '';
  }
  async function startRec() {
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast(t('micDenied')); return; }
    var stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { toast(t('micDenied')); return; }
    var mime = pickMime();
    var rec;
    try { rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
    catch (e) { stream.getTracks().forEach(function (x) { x.stop(); }); toast(t('micDenied')); return; }
    var chunks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    S.rec = { rec: rec, stream: stream, chunks: chunks, start: Date.now(), mime: rec.mimeType || mime || 'audio/webm', thread: S.current };
    rec.start(1000);
    renderComposer();
    S.rec.timer = setInterval(function () {
      if (!S.rec) return;
      var s = Math.floor((Date.now() - S.rec.start) / 1000);
      var el = $('#rec-tm'); if (el) el.textContent = t('recording') + ' ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      if (s >= C.maxAudioSeconds) stopRec(true);
    }, 250);
  }
  function stopRec(send) {
    var r = S.rec; if (!r) return;
    S.rec = null;
    clearInterval(r.timer);
    r.rec.onstop = async function () {
      r.stream.getTracks().forEach(function (x) { x.stop(); });
      if (!send || !r.chunks.length) return;
      var type = r.mime.split(';')[0];
      var ext = /mp4/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : 'webm';
      var name = 'voice-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.' + ext;
      var file = new File([new Blob(r.chunks, { type: type })], name, { type: type });
      toast(t('uploading'));
      try {
        var files = await uploadAll(r.thread, [{ file: file }]);
        var row = await run(sb.from('messages').insert({ thread_id: r.thread.id, body: '', files: files }).select().single());
        if (row && S.current && S.current.id === r.thread.id && !S.msgs.some(function (x) { return x.id === row.id; })) { S.msgs.push(row); appendMsg(row); }
        if (row) { S.last[r.thread.id] = row; renderSide(); $('#toast').hidden = true; }
      } catch (e) {}
    };
    try { r.rec.stop(); } catch (e) { r.stream.getTracks().forEach(function (x) { x.stop(); }); }
    renderComposer();
  }

  // ---------------------------------------------------------------- modals
  function modal(html, onReady) {
    var ov = document.createElement('div');
    ov.className = 'ov';
    ov.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(ov);
    var close = function () { ov.remove(); document.removeEventListener('keydown', onKey); };
    var onKey = function (e) { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
    $$('[data-close]', ov).forEach(function (b) { b.onclick = close; });
    if (onReady) onReady(ov, close);
    var first = ov.querySelector('input:not([type=hidden]),select,textarea');
    if (first && window.innerWidth > 700) setTimeout(function () { first.focus(); }, 30);
    return ov;
  }
  function fieldHtml(key, label, opt, long, val) {
    return '<label class="field"><span class="k">' + esc(label) + (opt ? '<span class="opt">' + esc(t('optional')) + '</span>' : '') + '</span>' +
      (long ? '<textarea class="textarea" data-f="' + key + '" rows="3">' + esc(val || '') + '</textarea>'
            : '<input class="input" data-f="' + key + '" value="' + esc(val || '') + '">') + '</label>';
  }

  function openNewRequest(presetProject) {
    var accts = S.accounts;
    var projOpts = accts.map(function (a) {
      var ps = S.projects.filter(function (p) { return p.account_id === a.id && !p.archived; });
      var opts = ps.map(function (p) { return '<option value="' + p.id + '"' + (p.id === presetProject ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') +
        '<option value="new:' + a.id + '">' + esc(t('newProjectOpt')) + '</option>';
      return accts.length > 1 ? '<optgroup label="' + esc(a.name) + '">' + opts + '</optgroup>' : opts;
    }).join('');
    var state = { type: 'ai_agent' };
    modal(
      '<div class="k">' + esc(t('newRequest')) + '</div><h3>' + esc(t('newRequest')) + '</h3>' +
      '<form id="nr" novalidate>' +
      '<label class="field"><span class="k">' + esc(t('project')) + '</span><select class="select" id="nr-p">' + projOpts + '</select></label>' +
      '<label class="field" id="nr-pn-w" hidden><span class="k">' + esc(t('projectName')) + '</span><input class="input" id="nr-pn" maxlength="120"></label>' +
      '<div class="field"><span class="k">' + esc(t('type')) + '</span><div class="types" id="nr-t">' +
      Object.keys(TYPES).map(function (k) { return '<button type="button" data-t="' + k + '" class="' + (k === state.type ? 'on' : '') + '">' + esc(t('type_' + k)) + '</button>'; }).join('') +
      '</div></div>' +
      '<label class="field"><span class="k">' + esc(t('title')) + '</span><input class="input" id="nr-title" maxlength="160" placeholder="' + esc(t('titlePh')) + '"></label>' +
      '<div id="nr-fields"></div>' +
      '<label class="field"><span class="k">' + esc(t('due')) + '<span class="opt">' + esc(t('optional')) + '</span></span><input class="input" id="nr-due" type="date"></label>' +
      '<label class="field"><span class="k">' + esc(t('description')) + '</span><textarea class="textarea" id="nr-desc" rows="5" maxlength="8000" placeholder="' + esc(t('descPh')) + '"></textarea></label>' +
      '<div class="field"><span class="k">' + esc(t('files')) + '<span class="opt">' + esc(t('optional')) + '</span></span>' +
      '<input type="file" id="nr-files" multiple class="input" style="padding:10px">' +
      '<input class="input" id="nr-link" type="url" inputmode="url" placeholder="' + esc(t('linkPh')) + '" style="margin-top:8px">' +
      '<div class="hint">' + esc(t('filesHint')) + '</div></div>' +
      '<div class="note err" id="nr-err" hidden></div>' +
      '<div class="acts"><button type="button" class="btn ghost" data-close>' + esc(t('cancel')) + '</button><button class="btn" id="nr-go">' + esc(t('submit')) + '</button></div>' +
      '</form>',
      function (ov, close) {
        var sel = $('#nr-p', ov);
        var syncProj = function () { $('#nr-pn-w', ov).hidden = sel.value.indexOf('new:') !== 0; };
        if (!presetProject && sel.options.length && S.projects.length === 0) sel.value = sel.options[0].value;
        syncProj(); sel.onchange = syncProj;
        var drawFields = function () {
          var keep = {};
          $$('[data-f]', ov).forEach(function (x) { keep[x.dataset.f] = x.value; });
          $('#nr-fields', ov).innerHTML = TYPES[state.type].map(function (k) {
            return fieldHtml(k, t('f_' + k), true, LONG.indexOf(k) >= 0, keep[k]);
          }).join('');
        };
        drawFields();
        $('#nr-t', ov).onclick = function (e) {
          var b = e.target.closest('[data-t]'); if (!b) return;
          state.type = b.dataset.t;
          $$('#nr-t button', ov).forEach(function (x) { x.classList.toggle('on', x === b); });
          drawFields();
        };
        $('#nr', ov).onsubmit = async function (e) {
          e.preventDefault();
          var err = $('#nr-err', ov), go = $('#nr-go', ov);
          err.hidden = true;
          var title = $('#nr-title', ov).value.trim();
          var desc = $('#nr-desc', ov).value.trim();
          var pv = sel.value;
          var pname = $('#nr-pn', ov).value.trim();
          if (!title) { $('#nr-title', ov).focus(); return; }
          if (pv.indexOf('new:') === 0 && !pname) { $('#nr-pn', ov).focus(); return; }
          var fl = Array.prototype.slice.call($('#nr-files', ov).files || []);
          var big = fl.filter(function (f) { return f.size > C.maxFileMB * 1024 * 1024; })[0];
          if (big) { err.textContent = t('tooBig', { n: big.name }); err.hidden = false; return; }
          var link = $('#nr-link', ov).value.trim();
          if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
          go.disabled = true;
          try {
            var projectId = pv;
            if (pv.indexOf('new:') === 0) {
              var np = await run(sb.from('projects').insert({ account_id: pv.slice(4), name: pname }).select().single());
              if (!np) throw 0;
              upsert(S.projects, np); projectId = np.id;
            }
            var fields = {};
            $$('[data-f]', ov).forEach(function (x) { if (x.value.trim()) fields[x.dataset.f] = x.value.trim(); });
            var due = $('#nr-due', ov).value || null;
            var th = await run(sb.from('threads').insert({
              project_id: projectId, kind: 'request', type: state.type, title: title,
              details: { fields: fields }, due_date: due
            }).select().single());
            if (!th) throw 0;
            upsert(S.threads, th);
            var items = fl.map(function (f) { return { file: f, name: f.name, size: f.size }; });
            if (link && safeUrl(link)) items.push({ url: link, name: link.replace(/^https?:\/\//i, '').slice(0, 80) });
            if (desc || items.length) {
              if (items.some(function (x) { return x.file; })) toast(t('uploading'));
              var files = await uploadAll(th, items);
              var first = await run(sb.from('messages').insert({ thread_id: th.id, body: desc, files: files }).select().single());
              if (first) S.last[th.id] = first;
              $('#toast').hidden = true;
            }
            close();
            openThread(th.id);
          } catch (x) {
            go.disabled = false;
            err.textContent = t('netErr'); err.hidden = false;
          }
        };
      });
  }

  function openNewProject(accountId) {
    modal(
      '<div class="k">' + esc(t('projects')) + ' · ' + esc(t('projectsHint')) + '</div><h3>' + esc(t('newProject')) + '</h3>' +
      '<form id="np" novalidate><label class="field"><span class="k">' + esc(t('projectName')) + '</span><input class="input" id="np-n" maxlength="120" required></label>' +
      '<div class="acts"><button type="button" class="btn ghost" data-close>' + esc(t('cancel')) + '</button><button class="btn" id="np-go">' + esc(t('create')) + '</button></div></form>',
      function (ov, close) {
        $('#np', ov).onsubmit = async function (e) {
          e.preventDefault();
          var n = $('#np-n', ov).value.trim(); if (!n) return;
          $('#np-go', ov).disabled = true;
          var p = await run(sb.from('projects').insert({ account_id: accountId, name: n }).select().single());
          if (!p) { $('#np-go', ov).disabled = false; return; }
          upsert(S.projects, p); renderSide(); close();
        };
      });
  }

  function openNewClient() {
    modal(
      '<div class="k">' + esc(t('adminPortal')) + '</div><h3>' + esc(t('newClient')) + '</h3>' +
      '<form id="nc" novalidate>' +
      '<label class="field"><span class="k">' + esc(t('company')) + '</span><input class="input" id="nc-c" maxlength="120" required></label>' +
      '<div class="row"><label class="field"><span class="k">' + esc(t('personName')) + '</span><input class="input" id="nc-n" maxlength="120" required></label>' +
      '<label class="field"><span class="k">' + esc(t('email')) + '</span><input class="input" id="nc-e" type="email" autocapitalize="off" required></label></div>' +
      '<div class="note err" id="nc-err" hidden></div>' +
      '<div class="acts"><button type="button" class="btn ghost" data-close>' + esc(t('cancel')) + '</button><button class="btn" id="nc-go">' + esc(t('create')) + '</button></div></form>',
      function (ov, close) {
        $('#nc', ov).onsubmit = async function (e) {
          e.preventDefault();
          var c = $('#nc-c', ov).value.trim(), n = $('#nc-n', ov).value.trim(), em = $('#nc-e', ov).value.trim().toLowerCase();
          var err = $('#nc-err', ov);
          if (!c || !n || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { err.textContent = t('badEmail'); err.hidden = false; return; }
          $('#nc-go', ov).disabled = true;
          var a = await run(sb.from('accounts').insert({ name: c }).select().single());
          if (!a) { $('#nc-go', ov).disabled = false; return; }
          var m = await run(sb.from('members').insert({ account_id: a.id, email: em, name: n }).select().single());
          if (!m) { err.textContent = t('netErr'); err.hidden = false; }
          await refresh();
          close();
          if (m) inviteToast(em);
        };
      });
  }

  // Convite por link: copiar, WhatsApp, iMessage, Telegram ou o menu do aparelho.
  // O email vai no "#" do link: preenche a tela de entrada e não chega aos servidores.
  function drawShare(ov, m, a) {
    var box = $('#sh-box', ov);
    var lang = (box.dataset.lang && box.dataset.member === m.id) ? box.dataset.lang : 'en';
    box.dataset.member = m.id; box.dataset.lang = lang; box.hidden = false;
    var url = 'https://miamiix.one/client/#e=' + encodeURIComponent(m.email).replace('%40', '@');
    var first = String(m.name || '').trim().split(/\s+/)[0];
    var msg = window.PORTAL_INVITE_MSG[lang](first, a.name, m.email, url);
    var tg = 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(msg.replace(url, '').replace(/\n{3,}/g, '\n\n'));
    box.innerHTML = '<div class="k">' + esc(t('shareTitle')) + ' \u00b7 ' + esc(m.name) + '</div>' +
      '<p class="note">' + esc(t('shareHint')) + '</p>' +
      '<div class="share-url">' + esc(url) + '</div>' +
      '<div class="share-row"><span class="k">' + esc(t('msgLang')) + '</span><span class="lang" id="sh-lang">' +
      ['en', 'pt', 'es'].map(function (x) { return '<button type="button" data-l="' + x + '" class="' + (x === lang ? 'on' : '') + '">' + x.toUpperCase() + '</button>'; }).join('') + '</span></div>' +
      '<pre class="share-msg">' + esc(msg) + '</pre>' +
      '<div class="share-acts">' +
      '<button type="button" class="btn" id="sh-cl">' + esc(t('copyLink')) + '</button>' +
      '<button type="button" class="btn ghost" id="sh-cm">' + esc(t('copyMsg')) + '</button>' +
      '<a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(msg) + '">WhatsApp</a>' +
      '<a class="btn ghost" href="sms:&body=' + encodeURIComponent(msg) + '">iMessage</a>' +
      '<a class="btn ghost" target="_blank" rel="noopener" href="' + esc(tg) + '">Telegram</a>' +
      (navigator.share ? '<button type="button" class="btn ghost" id="sh-more">' + esc(t('more')) + '</button>' : '') +
      '</div>';
    $('#sh-lang', box).onclick = function (e) { var b = e.target.closest('[data-l]'); if (!b) return; box.dataset.lang = b.dataset.l; drawShare(ov, m, a); };
    $('#sh-cl', box).onclick = function () { copyText(url); };
    $('#sh-cm', box).onclick = function () { copyText(msg); };
    if ($('#sh-more', box)) $('#sh-more', box).onclick = function () { navigator.share({ text: msg }).catch(function () {}); };
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  async function copyText(txt) {
    try { await navigator.clipboard.writeText(txt); }
    catch (e) { var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) {} ta.remove(); }
    toast(t('copied'));
  }
  // Exclui o cliente: primeiro os arquivos do cofre (pasta da conta), depois a conta.
  // O banco apaga em cascata pessoas, projetos, demandas e mensagens.
  async function deleteAccount(a) {
    try {
      var bucket = sb.storage.from(C.bucket), paths = [];
      var top = await run(bucket.list(a.id, { limit: 1000 }), true) || [];
      for (var i = 0; i < top.length; i++) {
        var f = top[i];
        if (f.id) { paths.push(a.id + '/' + f.name); continue; }
        var inner = await run(bucket.list(a.id + '/' + f.name, { limit: 1000 }), true) || [];
        inner.forEach(function (x) { if (x.id) paths.push(a.id + '/' + f.name + '/' + x.name); });
      }
      for (var j = 0; j < paths.length; j += 100) {
        if (await run(bucket.remove(paths.slice(j, j + 100))) === null) return false;
      }
      if (await run(sb.from('accounts').delete().eq('id', a.id)) === null) return false;
      if (S.current && S.current.account_id === a.id) { S.current = null; }
      await refresh();
      renderMain();
      return true;
    } catch (e) { toast(t('netErr')); return false; }
  }
  // Diz se o convite por email saiu (depende da chave do Resend no cofre do Supabase).
  async function inviteToast(email) {
    var on = await run(sb.rpc('invites_enabled'), true);
    toast(on === true ? t('invited', { e: email }) : t('noInvite'));
  }
  function openPeople(accountId, toDelete) {
    var a = acctOf(accountId);
    var draw = function (ov) {
      var ms = S.members.filter(function (m) { return m.account_id === accountId; });
      $('#pl', ov).innerHTML = ms.map(function (m) {
        return '<div><span>' + esc(m.name) + '<br><small>' + esc(m.email) + (m.active ? '' : ' · ' + esc(t('inactive'))) + '</small></span>' +
          '<span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">' +
          (m.active ? '<button class="mini" data-share="' + m.id + '">' + esc(t('share')) + '</button><button class="mini" data-inv="' + m.id + '">' + esc(t('resendInvite')) + '</button>' : '') +
          '<button class="mini" data-tog="' + m.id + '">' + esc(m.active ? t('remove') : t('restore')) + '</button></span></div>';
      }).join('');
    };
    modal(
      '<div class="k">' + esc(a ? a.name : '') + '</div><h3>' + esc(t('people')) + '</h3><div class="plist" id="pl"></div>' +
      '<div class="share-box" id="sh-box" hidden></div>' +
      '<form id="ap" novalidate><div class="row"><label class="field"><span class="k">' + esc(t('personName')) + '</span><input class="input" id="ap-n" maxlength="120"></label>' +
      '<label class="field"><span class="k">' + esc(t('email')) + '</span><input class="input" id="ap-e" type="email" autocapitalize="off"></label></div>' +
      '<div class="note err" id="ap-err" hidden></div>' +
      '<div class="acts"><button type="button" class="ic del-ic" id="dc-open" title="' + esc(t('deleteClient')) + '" aria-label="' + esc(t('deleteClient')) + '">' + ICON.trash + '</button>' +
      '<span style="flex:1"></span><button type="button" class="btn ghost" data-close>' + esc(t('cancel')) + '</button><button class="btn" id="ap-go">' + esc(t('addPerson')) + '</button></div></form>' +
      '<div class="del-box" id="dc-box" hidden><div class="k">' + esc(t('deleteClient')) + '</div>' +
      '<p class="note">' + esc(t('deleteWarn', { n: a ? a.name : '' })) + '</p>' +
      '<input class="input" id="dc-name" autocomplete="off" placeholder="' + esc(a ? a.name : '') + '">' +
      '<div class="acts"><button type="button" class="btn" id="dc-go" disabled>' + esc(t('deleteGo')) + '</button></div></div>',
      function (ov, close) {
        draw(ov);
        $('#dc-open', ov).onclick = function () { var b = $('#dc-box', ov); b.hidden = !b.hidden; if (!b.hidden) $('#dc-name', ov).focus(); };
        if (toDelete) { $('#dc-box', ov).hidden = false; setTimeout(function () { $('#dc-name', ov).focus(); $('#dc-box', ov).scrollIntoView({ block: 'nearest' }); }, 60); }
        $('#dc-name', ov).oninput = function (e) { $('#dc-go', ov).disabled = e.target.value.trim() !== a.name; };
        $('#dc-go', ov).onclick = async function () {
          if ($('#dc-name', ov).value.trim() !== a.name) return;
          $('#dc-go', ov).disabled = true;
          if (await deleteAccount(a)) { close(); toast(t('deleted', { n: a.name })); }
          else $('#dc-go', ov).disabled = false;
        };
        $('#pl', ov).onclick = async function (e) {
          var shb = e.target.closest('[data-share]');
          if (shb) { drawShare(ov, S.members.filter(function (x) { return x.id === shb.dataset.share; })[0], a); return; }
          var iv = e.target.closest('[data-inv]');
          if (iv) {
            var mm = S.members.filter(function (x) { return x.id === iv.dataset.inv; })[0];
            iv.disabled = true;
            var sent = await run(sb.rpc('send_portal_invite', { p_member: iv.dataset.inv }));
            iv.disabled = false;
            if (sent !== null) toast(sent === true ? t('inviteSent', { e: mm.email }) : t('noInvite'));
            return;
          }
          var b = e.target.closest('[data-tog]'); if (!b) return;
          var m = S.members.filter(function (x) { return x.id === b.dataset.tog; })[0];
          if (m.active && !confirm(t('confirmRemove', { e: m.email }))) return;
          var r = await run(sb.from('members').update({ active: !m.active }).eq('id', m.id).select().single());
          if (r) { upsert(S.members, r); draw(ov); }
        };
        $('#ap', ov).onsubmit = async function (e) {
          e.preventDefault();
          var n = $('#ap-n', ov).value.trim(), em = $('#ap-e', ov).value.trim().toLowerCase(), err = $('#ap-err', ov);
          if (!n || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { err.textContent = t('badEmail'); err.hidden = false; return; }
          err.hidden = true;
          var r = await run(sb.from('members').insert({ account_id: accountId, email: em, name: n }).select().single());
          if (r) { S.members.push(r); $('#ap-n', ov).value = ''; $('#ap-e', ov).value = ''; draw(ov); inviteToast(em); }
        };
      });
  }

  // ---------------------------------------------------------------- clicks
  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]');
    if (o) { openThread(o.dataset.open); return; }
    var a = e.target.closest('[data-act]');
    if (!a) return;
    var act = a.dataset.act;
    if (act === 'newreq') openNewRequest(a.dataset.p || (S.current && S.current.project_id) || null);
    else if (act === 'newproj') openNewProject(a.dataset.a);
    else if (act === 'newclient') openNewClient();
    else if (act === 'people') openPeople(a.dataset.a);
    else if (act === 'delacct') openPeople(a.dataset.a, true);
    else if (act === 'toggleacct') toggleAcct(a.dataset.a);
  });

  // ---------------------------------------------------------------- start
  function start() {
    initLang();
    rerender();
    $('#signout').onclick = signOut;
    var setOff = function () { $('#offline').hidden = navigator.onLine; };
    window.addEventListener('online', function () { setOff(); if (S.booted) refresh(); });
    window.addEventListener('offline', setOff);
    setOff();

    // Link do email de aviso: #t=<conversa>. Guarda para abrir depois do login.
    var m = location.hash.match(/^#t=([0-9a-f-]{36})$/i);
    if (m && UUID_RE.test(m[1])) ssSet('mix-portal-open', m[1]);
    // Link de convite: #e=<email> preenche a tela de entrada.
    var me = location.hash.match(/^#e=([^&]+)$/);
    if (me) { try { S.prefill = decodeURIComponent(me[1]).trim().toLowerCase().slice(0, 200); } catch (e) {} try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }

    sb.auth.onAuthStateChange(function (ev, session) {
      if (ev === 'SIGNED_IN' && session) setTimeout(function () { boot(session); }, 0);
      if (ev === 'SIGNED_OUT' && S.booted) location.href = location.pathname;
    });
    sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (s) boot(s); else if (!S.booted) gateLogin(S.prefill || '');
    }).catch(function () { gateLogin('', { text: t('netErr'), err: true }); });
  }

  // ---------------------------------------------------------------- HOOKS
  // Lugar para as próximas versões: aviso por WhatsApp, Mia respondendo,
  // transcrição de áudio. Hoje não fazem nada.
  var HOOKS = window.PORTAL_HOOKS = window.PORTAL_HOOKS || {
    onMessage: function (m) {}
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
