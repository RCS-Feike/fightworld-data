/* FightWorld V14 – de app (nieuw ontwerp vanaf nul, december 2026).
   Eén pagina met eigen router. Gebruikt de bestaande kern en gegevens uit lib.js:
   FW.base (taal, land, tijd, opmaak, alarmen, data), FWB.base (odds + leeftijds- en landcheck), FWD (data + live), FWT (kleuren).
   Alle tekst uit de data wordt ge-escaped voordat hij in HTML komt. */
(function () {
  'use strict';

  // ---------- staat ----------
  var S = { lang: null, land: null, sheet: false, ageSheet: false, ageYear: '', oddsOpen: {}, betTick: 0, keyDraft: '', keyMsg: '', liveOpen: false,
    view: 'home', modal: null, cal: { per: 'Alle', disc: 'Alle', orgs: [], reg: 'Alle', autoOrgs: '' }, reveal: {}, rk: { org: 'UFC', disc: 'mma' },
    upd: 'all', updInfo: false, inf: '', grp: null };
  var comp = { state: S, props: {}, setState: function (o) { for (var k in o) S[k] = o[k]; schedule(); } };
  var TABS = ['home', 'cal', 'results', 'ranks', 'groups'];
  var VIEWS = { home: 1, cal: 1, results: 1, ranks: 1, groups: 1, event: 1, fighter: 1, news: 1, article: 1, prefs: 1, alerts: 1 };
  var PARENT = { event: 'cal', fighter: 'home', news: 'home', article: 'news', prefs: 'home', alerts: 'home' };
  var b, t, f, bx;

  // ---------- hulpjes ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { u = String(u || ''); return /^https?:\/\//i.test(u) ? u : ''; }
  function safeImg(u) { u = String(u || ''); return /^(https?:\/\/|fotos\/)/i.test(u) ? u : ''; }
  function ls(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function jget(k, d) { try { var v = JSON.parse(ls(k, 'null')); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { lsSet(k, JSON.stringify(v)); }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function lc(s) { return String(s || '').toLowerCase(); }
  function addD(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  var H = {}, hid = 0;
  function on(fn) { var k = 'h' + (++hid); H[k] = fn; return k; }
  function bd(s) { return '<bdi>' + esc(s) + '</bdi>'; }

  var IC = {
    home: '<path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    res: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8"/>',
    rank: '<path d="M6 20V11M12 20V4M18 20v-6"/>',
    groups: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14.5 14.2c.8-.3 1.6-.4 2.5-.4 2.8 0 4 2 4 5"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    next: '<path d="M9 5l7 7-7 7"/>',
    ticket: '<path d="M3 9a2 2 0 0 0 0 6v3h18v-3a2 2 0 0 0 0-6V6H3z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
    tv: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 21h8M10 3l2 3 2-3"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    alert: '<path d="M12 6.5v7.5"/><circle cx="12" cy="18" r=".8" fill="currentColor"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
    send: '<path d="M4 12l16-8-6 16-2-7z"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
  };
  function ic(n, sz, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '" width="' + (sz || 22) + '" height="' + (sz || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>'; }
  function flag(cls) { return cls && cls !== 'fl0' ? '<span class="' + cls + '" aria-hidden="true"></span>' : ''; }
  function lum(hex) { var h = String(hex).replace('#', ''); if (h.length !== 6) return 0; var c = [0, 2, 4].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
  function ink(hex) { return lum(hex) > .38 ? '#0B0B0D' : '#FFFFFF'; }
  function orgName(o) { return o === 'Overig' || o === 'Boksen' || o === 'Lokaal' ? t.dBox : o; }
  function discName(d) { return { MMA: t.dMMA, Kickboksen: t.dKick, Boksen: t.dBox, Gemengd: t.dMixed, BK: t.fBareKnuckle }[d] || ''; }
  function photoKey(org) { return FWT.PHOTO[lc(org)] || 'boksen-2'; }
  function photo(org) { return 'fotos/' + photoKey(org) + '.jpg'; }
  function credit(key) { var c = FWD.PHOTOCRED && FWD.PHOTOCRED[key]; if (!c) return ''; var cu = safeUrl(c.url), ct = esc(f(t.newsPhoto, { s: c.by + ' · ' + c.lic })); return cu ? '<a class="credit" href="' + esc(cu) + '" target="_blank" rel="noopener">' + ct + '</a>' : '<span class="credit">' + ct + '</span>'; }
  function hasInfo(n) { return FWD.fighterHasData ? !!FWD.fighterHasData(n) : false; }
  function spOn() { return ls('fightworld-spoilers', 'hide') !== 'show'; }
  function setSp(v) { lsSet('fightworld-spoilers', v ? 'hide' : 'show'); S.reveal = {}; try { window.dispatchEvent(new CustomEvent('fw-alarm')); } catch (e) {} schedule(); }
  function nm(n) { return '<bdi>' + esc(n) + '</bdi>'; }
  function fighterLink(n, cls) {
    if (!hasInfo(n)) return '<span class="' + (cls || 'fname') + '">' + nm(n) + '</span>';
    return '<a href="#fighter" class="' + (cls || 'fname') + ' link" data-a="' + on(function (ev) { ev.preventDefault(); openFighter(n); }) + '">' + nm(n) + '</a>';
  }
  function tgl(onv, act, label, dis) { return '<button type="button" role="switch" class="sw' + (onv ? ' on' : '') + '" aria-checked="' + (onv ? 'true' : 'false') + '"' + (label ? ' aria-label="' + esc(label) + '"' : '') + (dis ? ' disabled' : '') + ' data-a="' + on(act) + '"><span></span></button>'; }
  function evTime(e) { return e.est ? b.est(e.date, e.est, e.tz || 'UTC') : null; }
  function evDay(e) { var E = evTime(e); return E ? E.date : e.date; }
  function upcomingEvents() {
    return b.allEvents().map(function (e) { var E = evTime(e); return { e: e, E: E, d: E ? E.date : e.date, k: E ? E.ms : Date.parse(e.date + 'T12:00:00Z') }; })
      .filter(function (x) { return x.d >= b.today && b.orgOn(x.e.org); }).sort(function (x, y) { return x.k - y.k; });
  }
  function orgRank(o) { var i = b.orgOrder.indexOf(o); return i < 0 ? 99 : i; }

  // ---------- navigatie ----------
  function cur() { var h = (location.hash || '').replace(/^#/, ''); return VIEWS[h] ? h : 'home'; }
  var depth = 0, scrollMem = {};
  function go(v, replace) {
    scrollMem[S.view] = window.scrollY;
    var isTab = TABS.indexOf(v) >= 0;
    try {
      if (replace || isTab) { depth = isTab ? 0 : depth; history.replaceState({ d: depth }, '', '#' + v); }
      else { depth++; history.pushState({ d: depth }, '', '#' + v); }
    } catch (e) { location.hash = v; }
    route(true);
  }
  function back() {
    if (depth > 0) { try { history.back(); return; } catch (e) {} }
    go(PARENT[S.view] || 'home', true);
  }
  function route(fresh) {
    var v = cur(), changed = v !== S.view;
    S.view = v; S.modal = null;
    render(true);
    window.scrollTo(0, fresh ? 0 : (scrollMem[v] || 0));
    if (changed || fresh) { var m = document.querySelector('main'); if (m) { m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); } }
  }
  window.addEventListener('popstate', function (e) { depth = (e.state && e.state.d) || 0; scrollMem[S.view] = window.scrollY; route(false); });
  window.addEventListener('hashchange', function () { if (cur() !== S.view) route(false); });
  function openEvent(id) { b.evOpen(id)(); S.ev = id; go('event'); }
  function openFighter(n) { b.fighterOpen(n)(); go('fighter'); }
  function openNews(id) { b.newsOpen(id)(); S.spReveal = false; go('article'); }

  // ---------- render ----------
  var pending = false;
  function schedule() { if (pending) return; pending = true; (window.requestAnimationFrame || setTimeout)(function () { pending = false; render(false); }); }
  function render() {
    H = {}; hid = 0;
    b = FW.base(comp); t = b.t; f = b.f; bx = FWB.base(comp, b);
    document.documentElement.lang = b.lang; document.documentElement.dir = b.dir;
    var v = S.view, html;
    try { html = (V[v] || V.home)(); } catch (err) { html = '<main class="pad"><p class="muted">' + esc(String(err && err.message || err)) + '</p></main>'; try { console.error(err); } catch (e) {} }
    var tab = TABS.indexOf(v) >= 0;
    var app = document.getElementById('app');
    var keepEnter = app.querySelector('main.enter') && !pendingEnter;
    app.className = 'v-' + v + (tab ? ' has-tabs' : '');
    app.innerHTML = html + (tab ? ticker() + tabbar(v) : '');
    if (keepEnter) { var m = app.querySelector('main'); if (m) m.classList.add('done'); }
    document.getElementById('sheet-root').innerHTML = sheets();
    tickCountdowns();
  }
  var pendingEnter = false;

  // ---------- gedeelde onderdelen ----------
  function headerTab(title, sub) {
    var n = b.updUnread();
    return '<header class="hd"><div class="hd-t"><h1>' + esc(title) + '</h1>' + (sub ? '<div class="live-lbl"><i></i>' + esc(sub) + '</div>' : '') + '</div>' + hdBtns(n) + '</header>';
  }
  function hdBtns(n) {
    return '<div class="hd-r">' +
      '<button class="ib" aria-label="' + esc(b.langAria) + '" data-a="' + on(function () { S.modal = 'lang'; schedule(); }) + '">' + ic('globe') + '<span class="ib-code">' + esc(b.langCode) + '</span></button>' +
      '<a class="ib" href="#alerts" aria-label="' + esc(f(t.bellAria, { n: b.num(n) })) + '" data-a="' + on(function (e) { e.preventDefault(); go('alerts'); }) + '">' + ic('alert') + (n > 0 ? '<span class="badge">' + esc(b.num(n)) + '</span>' : '') + '</a>' +
      '<a class="ib" href="#prefs" aria-label="' + esc(t.tabAlarm) + '" data-a="' + on(function (e) { e.preventDefault(); go('prefs'); }) + '">' + ic('gear') + '</a></div>';
  }
  function headerBack(title, right) {
    return '<header class="hd hd-back"><button class="ib back" aria-label="' + esc(t.back) + '" data-a="' + on(back) + '">' + ic('back') + '</button><div class="hd-t"><h1 class="sm">' + esc(title) + '</h1></div>' + (right || '<span class="ib-sp"></span>') + '</header>';
  }
  function tabbar(v) {
    var L = [['home', 'home', t.tabHome], ['cal', 'cal', t.tabCal], ['results', 'res', t.tabRes], ['ranks', 'rank', t.tabRank], ['groups', 'groups', t.tabPred]];
    return '<nav class="tabbar" aria-label="' + esc(t.menu) + '">' + L.map(function (x) {
      var onv = x[0] === v;
      return '<a href="#' + x[0] + '" class="tab' + (onv ? ' on' : '') + '"' + (onv ? ' aria-current="page"' : '') + ' data-a="' + on(function (e) { e.preventDefault(); go(x[0]); }) + '">' + ic(x[1], 22) + '<span>' + esc(x[2]) + '</span></a>';
    }).join('') + '</nav>';
  }
  function ticker() {
    var A = [['rcs', 'RCS', 'RemoteCAD Services', t.ad1], ['jel', 'SJ', 'Sportschool Jellema', 'Kickboksen in Houten, Utrecht'], ['ds', 'DS', 'Drills & Skills', 'Personal- en groepstraining in Houten, Utrecht']];
    var one = A.map(function (a) { return '<span class="ad ad-' + a[0] + '"><span class="ad-m">' + a[1] + '</span><b>' + esc(a[2]) + '</b><bdi>' + esc(a[3]) + '</bdi></span>'; }).join('');
    return '<aside class="ticker" aria-label="' + esc(t.adLabel) + '"><span class="ad-lbl">' + esc(t.adLabel) + '</span><div class="ad-w" dir="ltr"><div class="ad-r">' + one + '<span aria-hidden="true" class="ad-dup">' + one + '</span></div></div></aside>';
  }
  function sec(title, right) { return '<div class="sec"><h2>' + esc(title) + '</h2>' + (right || '') + '</div>'; }
  function spSwitch() { var o = spOn(); return '<label class="sp">' + esc(t.spFree) + tgl(o, function () { setSp(!o); }, t.spFree) + '</label>'; }

  // ---------- het ticket (tear-off) ----------
  function ticket(e, o) {
    o = o || {};
    var E = evTime(e), d = E ? E.date : e.date, p = b.dparts(d), past = d < b.today, box = e.disc === 'Boksen' && lc(e.org) !== 'bkfc', oc = box ? '#8B1A10' : b.oc(e.org), onv = !past && b.alarmOn(e), canBell = !past && !!E;
    var title = o.xl ? e.title : (e.short || b.shortT(e.title));
    var promo = box && e.org !== 'Overig' ? (e.orgLabel || e.org) : '';
    var tk = !past && safeUrl(b.ticketUrl(e)), tv = e.tv || b.watch(e.org);
    var main = '<span class="tk-foil" aria-hidden="true"></span><span class="tk-gl" aria-hidden="true"></span>' +
      (e.title2 ? '<span class="tk-corner" title="' + esc(t.titleFight) + '" role="img" aria-label="' + esc(t.titleFight) + '">' + ic('star', 14) + '</span>' : '') +
      (box ? '<div class="tk-top"><span class="tk-org">' + esc(discName(e.disc)) + '</span></div>' : '<div class="tk-top"><span class="tk-org">' + bd(orgName(e.orgLabel || e.org)) + '</span><span class="tk-disc">' + esc(discName(e.disc)) + '</span></div>') +
      '<h3 class="tk-title">' + bd(title) + '</h3>' +
      '<div class="tk-meta">' + flag(b.fli(e.cc)) + bd([e.venue, e.city].filter(Boolean).join(', ')) + '</div>' +
      (box && promo ? '<div class="tk-promo">' + esc(t.promoter) + ': ' + bd(promo) + '</div>' : '') +
      (!o.xl && e.change && !past ? '<div class="tk-chg">' + ic('alert', 12) + bd(e.change) + '</div>' : '') +
      '<div class="tk-foot"><span class="tk-tv">' + ic('tv', 14) + bd(tv) + '</span>' + (tk ? '<a class="tk-buy" href="' + esc(tk) + '" target="_blank" rel="noopener" aria-label="' + esc(t.tickets) + '" title="' + esc(t.tickets) + '" data-a="' + on(function (ev) { ev.stopPropagation(); b.fx('confirm'); }) + '">' + ic('ticket', 15) + '</a>' : '') + '</div>' +
      (past ? '<span class="tk-stamp">' + esc(t.tkPast) + '</span>' : '');
    var mainEl = o.static ? '<div class="tk-main">' + main + '</div>'
      : '<div class="tk-main" role="link" tabindex="0" aria-label="' + esc(e.title) + '" data-a="' + on(function () { openEvent(e.id); }) + '">' + main + '</div>';
    var stubIn = '<span class="tk-dw">' + esc(p.dw) + '</span><span class="tk-dn">' + esc(p.dn) + '</span><span class="tk-mo">' + esc(p.mo) + '</span>' +
      '<span class="tk-tm" dir="ltr">' + (E ? '~' + esc(E.time) : '—') + '</span>' +
      (canBell ? '<span class="tk-bell">' + ic('bell', 16) + '<em>' + esc(onv ? t.tkAlarm : '') + '</em></span>' : '') +
      (onv ? '<span class="tk-hole" aria-hidden="true"></span>' : '');
    var stub = canBell
      ? '<button type="button" class="tk-stub" aria-pressed="' + (onv ? 'true' : 'false') + '" aria-label="' + esc(onv ? t.homeAlarmOn : t.homeAlarmOff) + '" data-fx="none" data-a="' + on(function (ev, el) {
          var art = el.closest('.tk'); if (art) { art.classList.remove('tear'); void art.offsetWidth; art.classList.add('tear'); }
          lsSet('fightworld-v14-hint', '1'); setTimeout(function () { b.alarmToggle(e)(ev); }, 160);
        }) + '">' + stubIn + '</button>'
      : '<div class="tk-stub">' + stubIn + '</div>';
    return '<article class="tk' + (box ? ' tk-box' : '') + (o.xl ? ' tk-xl' : '') + (past ? ' past' : '') + (onv ? ' on' : '') + '" style="--oc:' + oc + ';--ink:' + (box ? '#F6EAC8' : ink(oc)) + '">' + mainEl + '<span class="tk-perf" aria-hidden="true"></span>' + stub + '</article>';
  }

  // ---------- Home ----------
  var V = {};
  V.home = function () {
    var up = upcomingEvents();
    var big = up.filter(function (x) { return x.e.big; }).sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : orgRank(x.e.org) - orgRank(y.e.org); })[0];
    var hero = big || up[0];
    var h = '<main class="home">';
    h += '<header class="hd hd-home"><a class="brand" href="#home" aria-label="FightWorld" data-a="' + on(function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }) + '"><img src="img/logo.png" alt="" width="38" height="38"><span class="wm">Fight<b>World</b></span></a>' + hdBtns(b.updUnread()) + '</header>';
    if (hero) {
      var e = hero.e, E = hero.E;
      h += '<section class="hero" style="--oc:' + b.oc(e.org) + '"><div class="hero-ph" style="background-image:url(' + photo(e.org) + ')"></div><div class="hero-sh"></div>' +
        '<div class="hero-in"><div class="kicker">' + esc(big ? t.nextBig : t.nextEvHome) + (big && e.why ? ' · ' + bd(e.why) : '') + '</div>' +
        (b.liveOn ? '<div class="live-lbl"><i></i>' + esc(b.liveTxt) + '</div>' : '') +
        ticket(e, { xl: true }) +
        (E ? '<div class="cd" data-cd="' + E.ms + '" data-day="' + esc(E.date) + '" aria-live="off"><span class="cd-l">' + esc(t.cdIn) + '</span><span class="cd-v"></span></div>' : '<div class="cd"><span class="cd-l">' + esc(t.startUnknown) + '</span></div>') +
        '<div class="hero-acts"><button class="btn gold" data-a="' + on(function () { openEvent(e.id); }) + '">' + esc(t.viewCard) + ic('next', 18) + '</button><button class="btn ghost" data-a="' + on(function () { go('cal'); }) + '">' + ic('cal', 18) + esc(t.viewInCal) + '</button></div>' +
        credit(photoKey(e.org)) + '</div></section>';
      var small = up.filter(function (x) { return x.e.id !== e.id; }).slice(0, 4);
      if (small.length) {
        h += '<section class="pad">' + sec(t.upcomingEv, '<a class="more" href="#cal" data-a="' + on(function (ev) { ev.preventDefault(); go('cal'); }) + '">' + esc(t.seeAll) + ic('next', 16) + '</a>') +
          (ls('fightworld-v14-hint', '') ? '' : '<p class="hint">' + ic('bell', 14) + esc(t.tkHint) + '</p>') +
          '<div class="tks">' + small.map(function (x) { return ticket(x.e); }).join('') + '</div></section>';
      }
    } else {
      h += '<section class="hero empty"><div class="hero-ph" style="background-image:url(img/hero.jpg)"></div><div class="hero-sh"></div><div class="hero-in"><h2 class="hero-empty">' + esc(t.noUpcoming) + '</h2><button class="btn gold" data-a="' + on(function () { go('prefs'); }) + '">' + esc(t.tabAlarm) + '</button></div></section>';
    }
    // nieuws
    var all = b.news(), sp = spOn(), shown = all.filter(function (n) { return !(sp && n.spoiler); });
    h += '<section class="pad">' + sec(t.news, spSwitch()) + (sp && all.length > shown.length ? '<p class="muted sm">' + esc(f(t.spHidden, { n: b.num(all.length - shown.length) })) + '</p>' : '');
    h += shown.length ? '<div class="rail" tabindex="0" aria-label="' + esc(t.news) + '">' + shown.slice(0, 10).map(newsCard).join('') +
      '<a class="nc nc-more" href="#news" data-a="' + on(function (ev) { ev.preventDefault(); go('news'); }) + '"><span>' + esc(t.allNews) + '</span>' + ic('next', 26) + '</a></div>' : '<p class="muted">' + esc(t.newsNone) + '</p>';
    h += '</section>';
    // laatste uitslag
    var R = b.results().slice().sort(function (x, y) { return x.date < y.date ? 1 : x.date > y.date ? -1 : 0; }).filter(function (r) { return b.orgOn(r.org === 'GLORY' ? 'Glory' : r.org); })[0];
    if (R) {
      var fx = R.fights[0], pair = [fx[1], fx[2]].sort(), oc = b.oc(R.org);
      h += '<section class="pad">' + sec(t.latestRes, '<a class="more" href="#results" data-a="' + on(function (ev) { ev.preventDefault(); go('results'); }) + '">' + esc(t.seeAll) + ic('next', 16) + '</a>') +
        '<button class="lastres" style="--oc:' + oc + ';--ink:' + ink(oc) + '" data-a="' + on(function () { go('results'); }) + '"><span class="lr-org">' + bd(orgName(R.org)) + '</span><span class="lr-t">' + bd(R.title) + '</span><span class="lr-m">' + esc(b.dateYear(R.date)) + ' · ' + bd(R.city) + ' · ' + esc(f(t.fightsN, { n: b.num(R.fights.length) })) + '</span>' +
        '<span class="lr-f">' + nm(sp ? pair[0] : fx[1]) + ' <i>' + esc(t.vs) + '</i> ' + nm(sp ? pair[1] : fx[2]) + '</span><span class="lr-c">' + (sp ? ic('eye', 16) + esc(t.tapResult) : esc(fx[4])) + '</span></button></section>';
    }
    h += '<p class="foot">' + esc(f(t.disclaimer, { o: 'UFC, ONE, PFL, GLORY, K-1, RIZIN' })) + '</p>';
    return h + '</main>';
  };
  function newsCard(n) {
    var oc = b.oc(n.org === 'Boksen' ? 'Overig' : n.org);
    return '<a class="nc" href="#article" style="--oc:' + oc + ';--ink:' + ink(oc) + '" data-a="' + on(function (ev) { ev.preventDefault(); openNews(n.id); }) + '">' +
      '<span class="nc-ph">' + (safeImg(n.img) ? '<img src="' + esc(safeImg(n.img)) + '" alt="" loading="lazy">' : '') + '<span class="nc-org">' + bd(orgName(n.org)) + '</span></span>' +
      '<span class="nc-b"><span class="nc-t">' + bd(n.title) + '</span><span class="nc-s">' + bd(n.src) + ' · ' + esc(n.dateTxt) + '</span></span></a>';
  }

  // ---------- Kalender ----------
  V.cal = function () {
    var s = S.cal, all = upcomingEvents();
    var discL = { MMA: t.dMMA, Kickboksen: t.dKick, Boksen: t.dBox, Gemengd: t.dMixed };
    var regL = { MINE: f(t.regMine, { c: b.landName }), EU: t.regEU, AM: t.regAM, AS: t.regAS, MEA: t.regMEA };
    var perEnd = { Alle: '9999', W7: addD(b.today, 7), D30: addD(b.today, 30) };
    function okDisc(x, d) { var e = x.e; return d === 'Alle' || e.disc === d || (e.disc === 'Gemengd' && (d === 'MMA' || d === 'Kickboksen')); }
    function okReg(x, r) { var e = x.e; return r === 'Alle' || (r === 'MINE' ? e.cc === b.land : b.regionOf(e.cc) === r); }
    function okPer(x, p) { return x.d < perEnd[p]; }
    function okOrg(x, o) { return o.length === 0 || o.indexOf(x.e.org) >= 0; }
    function cnt(skip, test) { return all.filter(function (x) { return (skip === 'per' || okPer(x, s.per)) && (skip === 'disc' || okDisc(x, s.disc)) && (skip === 'org' || (skip === 'disc' && s.orgs.join('|') === (s.autoOrgs || '')) || okOrg(x, s.orgs)) && (skip === 'reg' || okReg(x, s.reg)) && test(x); }).length; }
    var list = all.filter(function (x) { return okPer(x, s.per) && okDisc(x, s.disc) && okOrg(x, s.orgs) && okReg(x, s.reg); });
    var nAct = (s.disc !== 'Alle' ? 1 : 0) + (s.orgs.join('|') !== (s.autoOrgs || '') ? s.orgs.length : 0) + (s.reg !== 'Alle' ? 1 : 0);
    S._calCtx = { all: all, okDisc: okDisc, okReg: okReg, okPer: okPer, okOrg: okOrg, cnt: cnt, discL: discL, regL: regL, n: list.length };
    var h = '<main class="cal">' + headerTab(t.tabCal, b.liveOn ? b.liveTxt : '') + '<div class="pad">';
    h += '<div class="calbar"><div class="seg" role="tablist">' + [['Alle', t.pAll], ['W7', t.p7], ['D30', t.p30]].map(function (x) {
      var onv = s.per === x[0];
      return '<button role="tab" aria-selected="' + onv + '" class="' + (onv ? 'on' : '') + '" data-a="' + on(function () { S.cal.per = x[0]; schedule(); }) + '">' + esc(x[1]) + ' <small>' + esc(b.num(cnt('per', function (y) { return okPer(y, x[0]); }))) + '</small></button>';
    }).join('') + '</div><button class="fbtn' + (nAct ? ' act' : '') + '" aria-label="' + esc(t.fMenu) + '" data-a="' + on(function () { S.modal = 'filter'; schedule(); }) + '">' + ic('filter', 20) + (nAct ? '<span class="badge">' + esc(b.num(nAct)) + '</span>' : '') + '</button></div>';
    h += '<p class="tzline">' + ic('clock', 14) + esc(b.userTzLine) + '</p>';
    if (!list.length) {
      h += '<div class="empty"><p>' + esc(nAct || s.per !== 'Alle' ? t.empty : t.calNone) + '</p>' + (nAct || s.per !== 'Alle' ? '<button class="btn ghost" data-a="' + on(function () { S.cal = { per: 'Alle', disc: 'Alle', orgs: [], reg: 'Alle', autoOrgs: '' }; schedule(); }) + '">' + esc(t.clearFilters) + '</button>' : '') + '</div>';
    } else {
      var lastM = '';
      list.forEach(function (x) {
        var m = b.monthYear(x.d);
        if (m !== lastM) { h += '<h2 class="month">' + esc(b.cap(m)) + '</h2>'; lastM = m; }
        h += ticket(x.e);
      });
    }
    return h + '</div></main>';
  };
  function filterSheet() {
    var C = S._calCtx; if (!C) return '';
    var s = S.cal, all = C.all;
    function orgsFor(d) { var o = []; all.forEach(function (x) { if (C.okPer(x, s.per) && C.okReg(x, s.reg) && C.okDisc(x, d) && o.indexOf(x.e.org) < 0) o.push(x.e.org); }); return d === 'Alle' ? [] : o; }
    var discs = [['Alle', t.allDisc], ['MMA', t.dMMA], ['Kickboksen', t.dKick], ['Boksen', t.dBox]].map(function (x) { return { v: x[0], l: x[1], n: C.cnt('disc', function (y) { return C.okDisc(y, x[0]); }) }; }).filter(function (x) { return x.v === 'Alle' || x.v === s.disc || x.n > 0; });
    var ORGS = b.orgOrder.map(function (o) { return [o, o]; }).concat([['Overig', t.other]]);
    var orgs = ORGS.map(function (o) { return { v: o[0], l: o[1], n: C.cnt('org', function (y) { return y.e.org === o[0]; }) }; }).filter(function (o) { return o.n > 0 || s.orgs.indexOf(o.v) >= 0; });
    var regs = [['Alle', t.allRegions], ['MINE', C.regL.MINE], ['EU', t.regEU], ['AM', t.regAM], ['AS', t.regAS], ['MEA', t.regMEA]].map(function (x) { return { v: x[0], l: x[1], n: C.cnt('reg', function (y) { return C.okReg(y, x[0]); }) }; }).filter(function (x) { return x.v === 'Alle' || x.v === s.reg || x.n > 0; });
    function chip(onv, label, n, act, st) { return '<button class="chip' + (onv ? ' on' : '') + '" aria-pressed="' + onv + '"' + (st ? ' style="' + st + '"' : '') + ' data-a="' + on(act) + '">' + (st ? '<i class="dot"></i>' : '') + '<bdi>' + esc(label) + '</bdi> <small>' + esc(b.num(n)) + '</small></button>'; }
    var body = '<h3 class="sh-h">' + esc(t.subDisc) + '</h3><div class="chips">' + discs.map(function (x) { return chip(s.disc === x.v, x.l, x.n, function () { var o = orgsFor(x.v); S.cal.disc = x.v; S.cal.orgs = o; S.cal.autoOrgs = o.join('|'); schedule(); }); }).join('') + '</div>' +
      '<h3 class="sh-h">' + esc(t.subOrg) + '</h3><div class="chips">' + orgs.map(function (o) { var onv = s.orgs.indexOf(o.v) >= 0; return chip(onv, o.l, o.n, function () { S.cal.orgs = onv ? s.orgs.filter(function (z) { return z !== o.v; }) : s.orgs.concat([o.v]); schedule(); }, '--oc:' + b.oc(o.v)); }).join('') + '</div>' +
      '<h3 class="sh-h">' + esc(t.subReg) + '</h3><div class="chips">' + regs.map(function (x) { return chip(s.reg === x.v, x.l, x.n, function () { S.cal.reg = x.v; schedule(); }); }).join('') + '</div>';
    var foot = '<div class="sh-foot"><button class="btn ghost" data-a="' + on(function () { S.cal = { per: s.per, disc: 'Alle', orgs: [], reg: 'Alle', autoOrgs: '' }; schedule(); }) + '">' + esc(t.fClear) + '</button><button class="btn gold" data-a="' + on(closeModal) + '">' + esc(f(t.fApply, { n: b.num(C.n) })) + '</button></div>';
    return sheet(t.fMenu, body + foot);
  }

  // ---------- Evenement ----------
  V.event = function () {
    var id = S.ev || ls('fightworld-ev', ''), e = id ? b.evFind(id) : b.nextEvent();
    if (!e) return '<main>' + headerBack(t.tabCal) + '<div class="pad empty"><p>' + esc(t.evNotFound) + '</p><button class="btn gold" data-a="' + on(function () { go('cal'); }) + '">' + esc(t.tabCal) + '</button></div></main>';
    var E = evTime(e), EE = E || { date: e.date, time: e.est }, past = EE.date < b.today, card0 = b.card(e.id) || [], oc = b.oc(e.org);
    var h = '<main class="event">' + headerBack(orgName(e.orgLabel || e.org));
    h += '<section class="ev-hero" style="--oc:' + oc + '"><div class="hero-ph" style="background-image:url(' + photo(e.org) + ')"></div><div class="hero-sh"></div><div class="hero-in">' + ticket(e, { xl: true, static: true }) +
      (E && !past ? '<div class="cd" data-cd="' + E.ms + '" data-day="' + esc(E.date) + '"><span class="cd-l">' + esc(t.cdIn) + '</span><span class="cd-v"></span></div>' : '') + credit(photoKey(e.org)) + '</div></section><div class="pad">';
    if (past) h += '<div class="banner">' + ic('info', 18) + '<span>' + esc(t.evPast) + '</span><button class="btn sm gold" data-a="' + on(function () { go('results'); }) + '">' + esc(t.tabRes) + '</button></div>';
    if (e.change && !past) h += '<div class="banner chg">' + ic('alert', 18) + '<span>' + bd(e.change) + '</span></div>';
    // praktische info
    var rows = [];
    rows.push(['clock', E ? esc(b.dayLong(EE.date)) + ' · <b dir="ltr">~' + esc(EE.time) + '</b> <small>' + esc(t.yourTime) + '</small>' : esc(b.dayLong(e.date)) + ' · ' + esc(t.startUnknown),
      (e.aka ? esc(f(t.aka, { x: e.aka })) + ' · ' : '') + esc(f(t.localTime, { o: b.tzOff(e.tz || 'UTC') })) + (e.note ? ' · ' + bd(e.note) : '')]);
    rows.push(['pin', bd([e.venue || t.venueTbc, e.city].filter(Boolean).join(', ')), flag(b.fli(e.cc)) + esc(e.cc ? b.region(e.cc) : '')]);
    rows.push(['tv', bd(e.tv || b.watch(e.org)), esc(f(t.watchIn, { c: b.landName })) + ' · <a href="#prefs" class="lnk" data-a="' + on(function (ev) { ev.preventDefault(); go('prefs'); }) + '">' + esc(t.changeCountry) + '</a>']);
    h += sec(t.evInfo) + '<div class="card list">' + rows.map(function (r) { return '<div class="row">' + ic(r[0], 20) + '<div><div class="r1">' + r[1] + '</div><div class="r2">' + r[2] + '</div></div></div>'; }).join('');
    var tk = !past && safeUrl(b.ticketUrl(e));
    if (tk) h += '<a class="row tkrow" href="' + esc(tk) + '" target="_blank" rel="noopener" data-a="' + on(function () { b.fx('confirm'); }) + '">' + ic('ticket', 20) + '<div><div class="r1">' + esc(t.tickets) + '</div><div class="r2">' + esc(t.ticketRule2) + '</div></div>' + ic('ext', 18) + '</a>';
    h += '</div>';
    // alarmen
    if (!past && e.est) {
      var evA = Object.assign({ day: true, start: true, main: false, chg: true }, (jget('fightworld-ev-alarms', {})[e.id] || {}));
      var aon = b.alarmOn(e);
      var noStart = e.level !== 'live' && e.level !== 'est';
      var defs = [['day', t.aMorning, b.dayTime(e.date, 9, 0)], ['start', t.aHour, t.aHourSub], ['main', t.aMain, t.aMainSub], ['chg', t.aChg, t.aChgSub]];
      h += sec(t.alarmsForEvent, tgl(aon, function (ev) { b.alarmToggle(e)(ev); }, aon ? t.evAlarmOn : t.evAlarmOff)) + '<div class="card list' + (aon ? '' : ' dim') + '">' + defs.map(function (d) {
        var off = !aon || (d[0] === 'main' && noStart), onv = evA[d[0]] && !off;
        return '<div class="row"><div><div class="r1">' + esc(d[1]) + '</div><div class="r2">' + esc(d[2]) + '</div></div>' + tgl(onv, function () { var o = jget('fightworld-ev-alarms', {}); var cur = Object.assign({}, evA); cur[d[0]] = !evA[d[0]]; o[e.id] = cur; jset('fightworld-ev-alarms', o); schedule(); }, d[1], off) + '</div>';
      }).join('') + '</div>';
    }
    // odds-paneel (alleen waar betting mag)
    if (bx.betShown && !past) h += oddsPanel();
    // vechtkaart
    var fol = jget('fightworld-follow', {})[e.id] || {};
    var st = { ok: [t.stOk, 'ok'], chg: [t.stChg, 'chg'], cx: [t.stCx, 'cx'], tbc: [t.stTbc, 'tbc'] };
    if (card0.length) {
      [['main', t.mainCard], ['pre', t.prelims]].forEach(function (sx) {
        var F = card0.filter(function (x) { return x.sec === sx[0]; });
        if (!F.length) return;
        h += sec(sx[1], '<span class="muted sm">' + esc(f(t.fightsN, { n: b.num(F.length) })) + '</span>') + '<div class="fights">' + F.map(function (x, i) {
          var cx = x.status === 'cx', fl = !!fol[x.id] && !past, canF = !cx && !past && !x.tbd;
          var isT = x.cls.indexOf(t.titleFight) >= 0 || x.cls.indexOf(t.titleUnif) >= 0;
          var rd = x.rounds ? f(t.rounds, { n: b.num(x.rounds), m: b.num(x.min || ((x.disc || e.disc) === 'MMA' ? 5 : 3)) }) : '';
          var odds = '';
          if (bx.betVisible && !past) { var o = FWB.fight(comp, b, bx, e.id + ':' + x.id, x.a, x.b, cx); odds = o.hasOdds ? oddsBox(o, e.id + ':' + x.id) : '<div class="odds none">' + esc(o.noOddsText) + '</div>'; }
          return '<div class="fight' + (cx ? ' cx' : '') + (isT ? ' title' : '') + '" style="--oc:' + oc + '">' +
            '<div class="fx-top"><span class="fx-cls">' + (isT ? ic('star', 12) : '') + bd(b.clsD(x.cls, x.disc || e.disc)) + '</span>' + (x.status !== 'ok' ? '<span class="st st-' + st[x.status][1] + '">' + esc(st[x.status][0]) + '</span>' : '') +
            (canF ? '<button class="star' + (fl ? ' on' : '') + '" aria-pressed="' + fl + '" aria-label="' + esc(f(fl ? t.ariaUnfollow : t.ariaFollow, { a: x.a, b: x.b })) + '" data-a="' + on(function () { var o2 = jget('fightworld-follow', {}); var m = Object.assign({}, o2[e.id] || {}); m[x.id] = !fl; o2[e.id] = m; jset('fightworld-follow', o2); b.fx(fl ? 'off' : 'on'); schedule(); }) + '">' + ic('star', 18) + '</button>' : '') + '</div>' +
            (x.tbd ? '<div class="fx-vs tbd">' + esc(t.cTbd) + '</div>' :
              '<div class="fx-vs"><div class="fx-a">' + flag(b.flc(x.a)) + fighterLink(x.a) + (x.old ? '<s class="old">' + nm(x.old) + '</s>' : '') + '</div><span class="vs">' + esc(t.vs) + '</span><div class="fx-b">' + fighterLink(x.b) + flag(b.flc(x.b)) + '</div></div>') +
            (rd || x.note ? '<div class="fx-sub">' + esc(rd) + (x.note ? (rd ? ' · ' : '') + bd(x.note) : '') + '</div>' : '') + odds + '</div>';
        }).join('') + '</div>';
      });
      if (bx.betVisible && !past) h += '<p class="rg">' + esc(bx.betRg) + '</p>';
    } else {
      h += sec(t.mainCard) + '<div class="card pad-in"><p class="muted">' + esc(t.cardTbc) + '</p>';
      var meM = !past && /([^:]+?) vs\. (.+)$/.exec(String(e.title).split(': ').pop());
      if (meM && bx.betVisible) { var me = FWB.fight(comp, b, bx, 'main-' + e.id, meM[1].trim(), meM[2].trim(), false); if (me.hasOdds) h += oddsBox(me, 'main-' + e.id) + '<p class="rg">' + esc(bx.betRg) + '</p>'; }
      h += '</div>';
    }
    h += '<p class="foot">' + esc((past ? '' : t.evFooter + ' ') + (e.org && e.org !== 'Overig' ? f(t.disclaimer, { o: e.orgLabel || e.org }) : '')) + '</p>';
    return h + '</div></main>';
  };
  function oddsBox(o, id) {
    var pa = Math.max(3, Math.min(97, Math.round((o.pa || .5) * 100)));
    return '<div class="odds"><div class="od-row"><span class="od-a"><b dir="ltr">' + esc(o.oA) + '</b><small>' + esc(o.pA) + '</small></span><span class="od-l">' + esc(t.bestOdds) + '</span><span class="od-b"><small>' + esc(o.pB) + '</small><b dir="ltr">' + esc(o.oB) + '</b></span></div>' +
      '<div class="od-bar" role="img" aria-label="' + esc(o.nA + ' ' + o.pA + ' · ' + o.nB + ' ' + o.pB + ' · ' + t.marketChance) + '"><span style="width:' + pa + '%"></span></div>' +
      '<div class="od-meta"><span>' + esc(o.srcLabel) + '</span><button class="lnk" aria-expanded="' + (o.isOpen ? 'true' : 'false') + '" data-a="' + on(function () { o.cmpToggle(); }) + '">' + esc(o.cmpLabel) + '</button></div>' +
      (o.isOpen ? '<table class="od-t"><thead><tr><th></th><th>' + nm(o.nA) + '</th><th>' + nm(o.nB) + '</th></tr></thead><tbody>' + o.books.map(function (r) { return '<tr><td>' + bd(r.name) + '</td><td class="' + (r.aSt.indexOf('E3B341') >= 0 ? 'best' : '') + '" dir="ltr">' + esc(r.a) + '</td><td class="' + (r.bSt.indexOf('E3B341') >= 0 ? 'best' : '') + '" dir="ltr">' + esc(r.b) + '</td></tr>'; }).join('') + '</tbody></table>' : '') + '</div>';
  }
  function oddsPanel() {
    var sub = bx.betPaused ? bx.betPausedText : bx.betTooYoung ? f(t.ageTooYoung, { n: b.num(bx.betMinAge) }) : bx.betAgeOk ? t.ageOk : bx.ageTitle;
    return sec(t.oddsTitle, tgl(bx.betVisible, function () { bx.betToggle(); schedule(); }, t.oddsShow, !bx.betAllowed || bx.betPaused || bx.betTooYoung)) +
      '<div class="card list"><div class="row">' + ic('info', 20) + '<div><div class="r1">' + esc(t.oddsCta) + '</div><div class="r2">' + esc(sub) + ' · ' + esc(bx.betStatusText) + '</div></div></div>' +
      (bx.betTest ? '<div class="row test">' + ic('alert', 20) + '<div class="r2">' + esc(t.testBanner) + '</div></div>' : '') + '</div>';
  }

  // ---------- Vechter ----------
  V.fighter = function () {
    var sel = b.fighterSel() || 'Israel Adesanya';
    var p = Object.assign({ name: sel, cc: '' }, (FWD.fighterInfo && FWD.fighterInfo(sel)) || {});
    var rec = function (label, a) { return a ? { label: label, w: a[0], l: a[1], d: a.length > 2 ? a[2] : null } : null; };
    var records = [rec(t.dMMA, p.mma), rec(t.dKick, p.kb), rec(t.dBox, p.box), rec(t.fBareKnuckle, p.bk)].filter(Boolean);
    var age = '';
    if (p.born && p.born.length === 10) { var bdd = new Date(p.born + 'T12:00:00Z'), n = new Date(b.today + 'T12:00:00Z'), y = n.getUTCFullYear() - bdd.getUTCFullYear(); if (n < new Date(Date.UTC(n.getUTCFullYear(), bdd.getUTCMonth(), bdd.getUTCDate(), 12))) y--; age = f(t.ageYears, { n: b.num(y) }); }
    var stats = [];
    if (p.born) stats.push([t.fBorn, p.born.length === 10 ? b.dateYear(p.born) : String(p.born), age]);
    if (p.h) stats.push([t.fHeight, b.ht(p.h), '']);
    if (p.w) stats.push([t.fWeight, b.wt(p.w), '']);
    if (p.r) stats.push([t.fReach, b.units() === 'imperial' ? b.num(Math.round(p.r / 2.54)) + '″' : b.ht(p.r), '']);
    var parts = String(sel).split(' '), last = parts.length > 1 ? parts.pop() : parts[0], first = parts.length && parts[0] !== last ? parts.join(' ') : '';
    var h = '<main class="fighter">' + headerBack(t.fRecord) + '<section class="fh">' + '<div class="fh-bg" aria-hidden="true">' + esc(last) + '</div>' +
      '<div class="fh-in">' + (p.cc ? '<div class="fh-c">' + flag(b.fli(p.cc)) + esc(b.region(p.cc)) + '</div>' : '') + '<h2 class="fh-n">' + (first ? '<span>' + esc(first) + '</span>' : '') + '<b>' + esc(last) + '</b></h2></div></section><div class="pad">';
    if (!records.length && !stats.length) h += '<div class="card pad-in"><p class="muted">' + esc(t.fNoData) + '</p></div>';
    if (records.length) h += sec(t.fRecord, '<span class="muted sm">' + esc(t.fRecHint) + '</span>') + '<div class="recs">' + records.map(function (r) {
      var tot = r.w + r.l + (r.d || 0) || 1;
      return '<div class="rec"><div class="rec-l">' + esc(r.label) + '</div><div class="rec-n" dir="ltr"><b>' + esc(b.num(r.w)) + '</b>-<span>' + esc(b.num(r.l)) + '</span>' + (r.d != null ? '-<i>' + esc(b.num(r.d)) + '</i>' : '') + '</div><div class="rec-bar" aria-hidden="true"><span class="w" style="width:' + (r.w / tot * 100) + '%"></span><span class="l" style="width:' + (r.l / tot * 100) + '%"></span></div></div>';
    }).join('') + '</div>';
    if (stats.length) h += '<div class="stats">' + stats.map(function (s) { return '<div class="stat"><span>' + esc(s[0]) + '</span><b>' + esc(s[1]) + '</b>' + (s[2] ? '<small>' + esc(s[2]) + '</small>' : '') + '</div>'; }).join('') + '</div>';
    // komende gevechten (uit de vechtkaarten) en uitslagen
    var same = function (a) { return lc(a).normalize('NFD').replace(/[̀-ͯ]/g, '') === lc(sel).normalize('NFD').replace(/[̀-ͯ]/g, ''); };
    var ups = [];
    upcomingEvents().forEach(function (x) { (b.card(x.e.id) || []).forEach(function (fx) { if (!fx.tbd && fx.status !== 'cx' && (same(fx.a) || same(fx.b))) ups.push({ e: x.e, fx: fx }); }); });
    if (ups.length) h += sec(t.upFights) + '<div class="card list">' + ups.map(function (u) { var opp = same(u.fx.a) ? u.fx.b : u.fx.a; return '<button class="row" data-a="' + on(function () { openEvent(u.e.id); }) + '"><span class="dotc" style="--oc:' + b.oc(u.e.org) + '"></span><div><div class="r1">' + esc(t.vs) + ' ' + flag(b.flc(opp)) + nm(opp) + '</div><div class="r2">' + bd(u.e.short || b.shortT(u.e.title)) + ' · ' + esc(b.dayShort(evDay(u.e))) + '</div></div>' + ic('next', 18) + '</button>'; }).join('') + '</div>';
    var rs = [];
    b.results().forEach(function (r) { r.fights.forEach(function (fx, i) { if (same(fx[1]) || same(fx[2])) rs.push({ r: r, fx: fx, key: r.id + i }); }); });
    rs.sort(function (x, y) { return x.r.date < y.r.date ? 1 : -1; });
    if (rs.length) h += sec(t.recentRes, spSwitch()) + '<div class="card list">' + rs.slice(0, 8).map(function (u) { return resRow(u.r, u.fx, u.key, true); }).join('') + '</div>';
    if (p.wp || p.src) h += '<p class="foot">' + esc(t.fSrc) + (p.wp && safeUrl('https://en.wikipedia.org/wiki/' + p.wp) ? ' · <a class="lnk" target="_blank" rel="noopener" href="' + esc(safeUrl('https://en.wikipedia.org/wiki/' + p.wp)) + '">' + esc(t.fSrcOpen) + '</a>' : '') + '</p>';
    return h + '</div></main>';
  };

  // ---------- Uitslagen ----------
  function aWon(a, w) { return a === w || String(a).slice(-(String(w).length + 1)) === ' ' + w; }
  function resRow(r, fx, key, compact) {
    var a = fx[1], bb = fx[2], w = fx[3], aWins = aWon(a, w);
    var W = aWins ? a : bb, Lo = aWins ? bb : a, shown = !spOn() || !!S.reveal[key];
    var cls = b.clsD(fx[0], r.disc || 'MMA'), isT = fx[0].indexOf(t.titleFight) >= 0;
    if (!shown) {
      var pr = [a, bb].sort();
      return '<div class="res hid' + (compact ? ' cmp' : '') + '"><div class="res-cls">' + (isT ? ic('star', 12) : '') + bd(cls) + '</div><div class="res-n">' + flag(b.flc(pr[0])) + nm(pr[0]) + ' <i>' + esc(t.vs) + '</i> ' + flag(b.flc(pr[1])) + nm(pr[1]) + '</div>' +
        '<button class="reveal" data-a="' + on(function () { S.reveal[key] = true; b.fx('select'); schedule(); }) + '">' + ic('eye', 16) + esc(t.tapResult) + '</button></div>';
    }
    var blk = fx[5] === 'DEC' ? t.mDec : fx[5];
    return '<div class="res' + (compact ? ' cmp' : '') + '"><div class="res-cls">' + (isT ? ic('star', 12) : '') + bd(cls) + '</div><div class="res-w"><span class="wb">W</span>' + flag(b.flc(W)) + fighterLink(W, 'fname win') + '</div>' +
      '<div class="res-l">' + flag(b.flc(Lo)) + fighterLink(Lo, 'fname') + '</div><div class="res-m"><span class="blk">' + bd(blk) + '</span>' + bd(fx[4]) + '</div></div>';
  }
  V.results = function () {
    var E = b.results().slice().sort(function (x, y) { return x.date < y.date ? 1 : x.date > y.date ? -1 : 0; }).slice(0, 25);
    var h = '<main class="results">' + headerTab(t.tabRes, b.liveOn ? b.liveTxt : '') + '<div class="pad"><div class="spbar">' + spSwitch() + '<span class="muted sm">' + esc(spOn() ? t.spoilerNote : '') + '</span></div>';
    h += E.map(function (r) {
      var oc = b.oc(r.org), p = b.dparts(r.date);
      return '<section class="rescard" style="--oc:' + oc + ';--ink:' + ink(oc) + '"><div class="rc-h"><div class="rc-d"><b>' + esc(p.dn) + '</b><span>' + esc(p.mo) + '</span></div><div class="rc-t"><span class="tk-org">' + bd(orgName(r.org)) + '</span><h3>' + bd(r.title) + '</h3><div class="r2">' + flag(b.fli(r.cc)) + bd([r.venue, r.city].filter(Boolean).join(', ')) + '</div></div></div>' +
        r.fights.map(function (fx, i) { return resRow(r, fx, r.id + i); }).join('') + '</section>';
    }).join('');
    return h + '<p class="foot">' + esc(b.cap(f(t.srcWiki, { d: b.dateYear('2026-12-05') }))) + '</p></div></main>';
  };

  // ---------- Ranglijsten ----------
  V.ranks = function () {
    var D = b.champions(), s = S.rk;
    var orgs = b.orgOrder.concat(['Boksen']).filter(function (o) { return D[o]; });
    if (!D[s.org]) s.org = orgs[0];
    var O = D[s.org], I3 = b.I3 || {};
    var h = '<main class="ranks">' + headerTab(t.tabRank, b.liveOn ? b.liveTxt : '') + '<div class="orgrail" role="tablist">' + orgs.map(function (o) {
      var onv = o === s.org, oc = b.oc(o === 'Boksen' ? 'Overig' : o);
      return '<button role="tab" aria-selected="' + onv + '" class="og' + (onv ? ' on' : '') + '" style="--oc:' + oc + ';--ink:' + ink(oc) + '" data-a="' + on(function () { S.rk = { org: o, disc: 'mma' }; schedule(); }) + '">' + bd(o === 'Boksen' ? t.dBox : (D[o].label || o)) + '</button>';
    }).join('') + '</div><div class="pad">';
    var oc = b.oc(s.org === 'Boksen' ? 'Overig' : s.org);
    h += '<div class="rk-h" style="--oc:' + oc + '"><h2>' + bd(O.box ? t.dBox : O.label) + '</h2><p>' + bd(O.sub || '') + '</p></div>';
    if (O.disc) h += '<div class="chips">' + O.disc.map(function (d) { var onv = s.disc === d[0]; return '<button class="chip' + (onv ? ' on' : '') + '" aria-pressed="' + onv + '" data-a="' + on(function () { S.rk.disc = d[0]; schedule(); }) + '">' + esc(d[1]) + '</button>'; }).join('') + '</div>';
    var list = O.disc ? O.list.filter(function (r) { return r[5] === s.disc; }) : O.list;
    var LIM = /\s*\(([^()]*)\)\s*$/;
    function split(div) { var m = String(div).match(LIM); return m ? [String(div).replace(LIM, ''), m[1]] : [div, '']; }
    function who(champ, country) {
      if (!champ) return '<span class="ch-n vac">' + esc(t.vacant) + '</span>';
      var cc = I3[country] || country;
      return '<span class="ch-n">' + flag(cc ? b.fli(cc) : 'fl0') + fighterLink(champ, 'fname') + '</span>';
    }
    h += '<div class="belts">' + list.map(function (r) {
      var sp = split(r[0]);
      if (O.box) {
        return '<div class="belt box" style="--oc:' + oc + '"><div class="bl-c"><b>' + bd(sp[0]) + '</b>' + (sp[1] ? '<small dir="ltr">' + esc(sp[1]) + '</small>' : '') + '</div><div class="bl-4">' + r[1].map(function (x) {
          return '<div class="b4"><span class="body">' + esc(x[0]) + '</span>' + who(x[1], x[2]) + (x[3] ? '<small>' + esc(x[1] ? b.dateYear(x[3]) : f(t.vacantSince, { d: b.dateYear(x[3]) })) + '</small>' : '') + '</div>';
        }).join('') + '</div></div>';
      }
      var since = r[3] ? f(r[1] ? t.champSince : t.vacantSince, { d: String(r[3]).length === 4 ? r[3] : b.dateYear(r[3]) }) : '';
      var def = r[4] === null || r[4] === undefined ? '' : r[4] === 0 ? t.defNone : f(t.defN, { n: b.num(r[4]) });
      var loc = r[2] && (I3[r[2]] || r[2]) === b.land;
      return '<div class="belt' + (loc ? ' local' : '') + '" style="--oc:' + oc + '"><span class="bl-plate" aria-hidden="true"></span><div class="bl-c"><b>' + bd(sp[0]) + '</b>' + (sp[1] ? '<small dir="ltr">' + esc(sp[1]) + '</small>' : '') + '</div>' + who(r[1], r[2]) + '<div class="bl-m">' + esc([since, def].filter(Boolean).join(' · ')) + '</div></div>';
    }).join('') + '</div>';
    if (O.box) h += '<p class="foot">' + esc(t.boxNote) + '</p>';
    return h + '<p class="foot">' + esc(b.cap(f(t.srcWiki, { d: b.dateYear('2026-12-05') }))) + '</p></div></main>';
  };

  // ---------- Nieuws ----------
  V.news = function () {
    var all = b.news(), sp = spOn(), shown = all.filter(function (n) { return !(sp && n.spoiler); });
    var h = '<main class="newsv">' + headerBack(t.news, spSwitch()) + '<div class="pad">' + (sp && all.length > shown.length ? '<p class="muted sm">' + esc(f(t.spHidden, { n: b.num(all.length - shown.length) })) + '</p>' : '');
    h += shown.length ? '<div class="nlist">' + shown.map(function (n, i) { return i === 0 ? newsCard(n).replace('class="nc"', 'class="nc lead"') : newsCard(n); }).join('') + '</div>' : '<p class="muted">' + esc(t.newsNone) + '</p>';
    return h + '</div></main>';
  };
  V.article = function () {
    var raw = b.newsFind(b.newsSel());
    if (!raw) return '<main>' + headerBack(t.news) + '<div class="pad empty"><p>' + esc(t.newsNotFound) + '</p><button class="btn gold" data-a="' + on(function () { go('news'); }) + '">' + esc(t.allNews) + '</button></div></main>';
    var guard = raw.spoiler && spOn() && !S.spReveal, oc = b.oc(raw.org === 'Boksen' ? 'Overig' : raw.org);
    var h = '<main class="article">' + headerBack(t.news) + '<section class="ar-hero" style="--oc:' + oc + '">' + (safeImg(raw.img) && !guard ? '<img src="' + esc(safeImg(raw.img)) + '" alt="">' : '<div class="ar-ph"></div>') + '<div class="hero-sh"></div><span class="nc-org">' + bd(orgName(raw.org)) + '</span></section><div class="pad">';
    if (guard) return h + '<div class="card pad-in guard">' + ic('eye', 24) + '<h2>' + esc(t.spGuard) + '</h2><button class="btn gold" data-a="' + on(function () { S.spReveal = true; schedule(); }) + '">' + esc(t.spReveal) + '</button></div></div></main>';
    h += '<p class="ar-meta">' + esc(f(t.newsSource, { s: raw.src })) + ' · ' + esc(raw.dateTxt) + '</p><h2 class="ar-t">' + bd(raw.title) + '</h2>' + (raw.sum ? '<p class="ar-s">' + bd(raw.sum) + '</p><p class="muted sm">' + esc(t.newsOwnSum) + '</p>' : '');
    if (safeUrl(raw.url)) h += '<a class="btn gold wide" href="' + esc(safeUrl(raw.url)) + '" target="_blank" rel="noopener">' + esc(f(t.readAt, { s: raw.src })) + ic('ext', 18) + '</a>' + (raw.lang === 'en' && b.lang !== 'en' ? '<p class="muted sm center">' + esc(t.newsLang) + '</p>' : '');
    if (raw.cred) h += '<p class="foot">' + (safeUrl(raw.credUrl) ? '<a class="lnk" href="' + esc(safeUrl(raw.credUrl)) + '" target="_blank" rel="noopener">' + esc(f(t.newsPhoto, { s: raw.cred })) + '</a>' : esc(f(t.newsPhoto, { s: raw.cred }))) + '</p>';
    return h + '</div></main>';
  };

  // ---------- Meldingen ----------
  V.alerts = function () {
    var all = b.updates(), read = b.updRead();
    function markRead(ids) { var r = b.updRead(); ids.forEach(function (id) { if (r.indexOf(id) < 0) r.push(id); }); b.updSetRead(r); schedule(); }
    var anyUnread = all.some(function (n) { return read.indexOf(n.id) < 0; });
    var h = '<main class="alerts">' + headerBack(t.updTitle, '<button class="btn sm ghost" ' + (anyUnread ? '' : 'disabled ') + 'data-a="' + on(function () { markRead(all.map(function (n) { return n.id; })); }) + '">' + esc(anyUnread ? t.markAll : t.marked) + '</button>') + '<div class="pad">';
    h += '<div class="seg">' + [['all', t.tabAll], ['chg', t.tabChanges], ['alarm', t.tabRemind]].map(function (x) { var onv = S.upd === x[0]; return '<button class="' + (onv ? 'on' : '') + '" aria-pressed="' + onv + '" data-a="' + on(function () { S.upd = x[0]; schedule(); }) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>';
    var items = all.filter(function (n) { return S.upd === 'all' || n.grp === S.upd; });
    if (!items.length) h += '<div class="empty"><p>' + esc(t.updEmpty) + '</p></div>';
    var last = null, icn = { cx: 'x', time: 'clock', chg: 'alert', ok: 'check', live: 'bell' };
    items.forEach(function (n) {
      var day = !n.rep ? t.earlier : n.rep === b.today ? b.cap(t.today) : b.dayShort(n.rep);
      if (day !== last) { h += '<h2 class="month">' + esc(day) + '</h2>'; last = day; }
      var unread = read.indexOf(n.id) < 0, e = n.ev, oc = b.oc(e.org);
      h += '<button class="note' + (unread ? ' unread' : '') + ' t-' + n.type + '" style="--oc:' + oc + '" data-a="' + on(function () { markRead([n.id]); openEvent(e.id); }) + '"><span class="n-ic">' + ic(icn[n.type] || 'info', 18) + '</span><span class="n-b"><span class="n-k">' + esc(n.kind) + (n.time ? ' · <b dir="ltr">' + esc(n.time) + '</b>' : '') + (unread ? '<i class="ndot" aria-label="' + esc(t.unread) + '"></i>' : '') + '</span><span class="n-t">' + bd(n.title) + '</span><span class="n-x">' + bd(n.body) + '</span><span class="n-e">' + bd(e.title) + ' · ' + esc(b.dayShort(e.date)) + '</span></span></button>';
    });
    h += '<button class="lnk infob" aria-expanded="' + S.updInfo + '" data-a="' + on(function () { S.updInfo = !S.updInfo; schedule(); }) + '">' + ic('info', 16) + esc(t.updInfo) + '</button>' + (S.updInfo ? '<p class="foot">' + esc(t.updFooter2) + ' ' + esc(t.updFooter) + '</p>' : '');
    return h + '</div></main>';
  };

  // ---------- Instellingen ----------
  V.prefs = function () {
    var am = b.alarmOrgs(), h = '<main class="prefs">' + headerBack(t.tabAlarm) + '<div class="pad">';
    function row(label, ctl, sub) { return '<div class="row"><div><div class="r1">' + label + '</div>' + (sub ? '<div class="r2">' + sub + '</div>' : '') + '</div>' + ctl + '</div>'; }
    function seg(opts, curv, set) { return '<div class="seg sm">' + opts.map(function (o) { var onv = o[0] === curv; return '<button class="' + (onv ? 'on' : '') + '" aria-pressed="' + onv + '"' + (o[2] ? ' aria-label="' + esc(o[2]) + '"' : '') + ' data-a="' + on(function () { set(o[0]); schedule(); }) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>'; }
    // profiel
    h += sec(t.shProfile) + '<div class="card list"><label class="row"><div class="r1">' + esc(t.nameLabel) + '</div><input id="pname" class="inp" maxlength="24" autocomplete="nickname" placeholder="' + esc(t.namePh) + '" value="' + esc(b.pname()) + '" data-i="' + on(function (ev, el) { b.setPname(el.value); }) + '"></label></div>';
    // weergave
    var cur = b.langs.filter(function (L) { return L.isOn; })[0] || {};
    h += sec(t.shView) + '<div class="card list">' +
      '<button class="row" data-a="' + on(function () { S.modal = 'lang'; schedule(); }) + '">' + ic('globe', 20) + '<div><div class="r1">' + esc(t.langTitle) + '</div><div class="r2">' + esc(cur.native || '') + '</div></div>' + ic('next', 18) + '</button>' +
      '<label class="row">' + ic('pin', 20) + '<div><div class="r1">' + esc(t.country) + '</div><div class="r2">' + esc(t.countryHelp) + '</div></div><select id="land" class="sel" data-c="' + on(function (ev, el) { b.pickLand(el.value); }) + '">' + b.lands.map(function (l) { return '<option value="' + esc(l.code) + '"' + (l.code === b.land ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select></label>' +
      row(esc(t.secUnits), seg([['metric', 'kg · cm', t.unMetric], ['imperial', 'lb · ft', t.unImperial]], b.units(), function (v) { b.setUnits(v); })) +
      row(esc(t.spFree), tgl(spOn(), function () { setSp(!spOn()); }, t.spFree), esc(t.spoilerNote)) +
      row(esc(t.hapLabel), tgl(b.hap(), function () { b.setHap(!b.hap()); }, t.hapLabel)) +
      row(esc(t.sndLabel), tgl(b.snd(), function () { b.setSnd(!b.snd()); }, t.sndLabel)) +
      '<div class="row"><div class="r2">' + esc(b.userTzLine) + '</div></div></div>';
    // organisaties
    var allShow = b.ALL_ORGS.every(function (o) { return b.orgOn(o); }), allAlarm = b.ALL_ORGS.every(function (o) { return b.orgOn(o) && !!am[o]; });
    h += sec(t.orgsHdr, '<span class="muted sm">' + esc(t.orgsCols) + '</span>') + '<div class="card list orgs"><p class="r2 note">' + esc(t.orgsShowNote) + ' ' + esc(t.alarmOrgsNote) + '</p>' +
      '<div class="row orow"><b class="r1">' + esc(t.allOrgs) + '</b>' + tgl(allShow, function () { b.setOrgsShown(allShow ? [] : b.ALL_ORGS.slice()); }, t.allOrgs + ': ' + t.secOrgsShow) + tgl(allAlarm, function () { b.ALL_ORGS.forEach(function (o) { if (b.orgOn(o)) b.setAlarmOrg(o, !allAlarm); }); }, t.allOrgs + ': ' + t.secAlarmOrgs) + '</div>' +
      b.ALL_ORGS.map(function (o) {
        var label = o === 'Boksen' ? t.dBox : o, onv = b.orgOn(o), aon = !!am[o] && onv;
        return '<div class="row orow"><span class="r1"><i class="dotc" style="--oc:' + b.oc(o === 'Boksen' ? 'Overig' : o) + '"></i>' + bd(label) + '</span>' +
          tgl(onv, function () { var c = b.orgsShown(); b.setOrgsShown(onv ? c.filter(function (x) { return x !== o; }) : c.concat([o])); }, label + ': ' + t.secOrgsShow) +
          tgl(aon, function () { if (onv) b.setAlarmOrg(o, !aon); }, label + ': ' + t.secAlarmOrgs, !onv) + '</div>';
      }).join('') + '</div>';
    // alarmen
    var lead = ls('fightworld-lead', '1u'), quiet = ls('fightworld-quiet', '1') === '1', qf = +ls('fightworld-quiet-from', '0'), qt = +ls('fightworld-quiet-to', '8');
    h += sec(t.shAlerts) + '<div class="card list">' +
      '<div class="row col"><div class="r1">' + esc(t.defReminder) + '</div>' + seg([['15m', b.unit(15, 'minute')], ['1u', b.unit(1, 'hour')], ['3u', b.unit(3, 'hour')], ['1d', b.unit(1, 'day')]], lead, function (v) { lsSet('fightworld-lead', v); }) + '</div>' +
      row(esc(t.quietAria), tgl(quiet, function () { lsSet('fightworld-quiet', quiet ? '0' : '1'); schedule(); }, t.quietAria), esc(t.quietNote)) +
      (quiet ? '<div class="row qh"><label>' + esc(t.qFrom) + ' <select id="qf" class="sel" data-c="' + on(function (ev, el) { lsSet('fightworld-quiet-from', el.value); schedule(); }) + '">' + [21, 22, 23, 0, 1].map(function (x) { return '<option value="' + x + '"' + (x === qf ? ' selected' : '') + '>' + esc(b.time(x, 0)) + '</option>'; }).join('') + '</select></label><label>' + esc(t.qTo) + ' <select id="qt" class="sel" data-c="' + on(function (ev, el) { lsSet('fightworld-quiet-to', el.value); schedule(); }) + '">' + [6, 7, 8, 9, 10].map(function (x) { return '<option value="' + x + '"' + (x === qt ? ' selected' : '') + '>' + esc(b.time(x, 0)) + '</option>'; }).join('') + '</select></label></div>' : '') + '</div>';
    // odds (alleen waar betting mag)
    if (bx.betShown) {
      h += sec(t.oddsSettings) + '<div class="card list">' +
        '<div class="row"><div><div class="r1">' + esc(f(t.statusIn, { c: b.landName })) + '</div><div class="r2">' + esc(bx.betStatusText) + '</div></div><span class="pill ' + (bx.betRule.s === 'on' ? 'ok' : bx.betRule.s === 'part' ? 'est' : 'cx') + '">' + esc(bx.betStatusLabel) + '</span></div>' +
        row(esc(t.oddsShow), tgl(bx.betVisible, function () { bx.betToggle(); schedule(); }, t.oddsShow, !bx.betAllowed || bx.betPaused || bx.betTooYoung), esc(bx.betPaused ? bx.betPausedText : bx.betTooYoung ? f(t.ageTooYoung, { n: b.num(bx.betMinAge) }) : bx.betAgeOk ? t.ageOk : bx.ageTitle)) +
        '<div class="row col"><div class="r1">' + esc(t.oddsFormat) + '</div><div class="chips">' + bx.betFmts.map(function (F) { return '<button class="chip' + (F.on === 'true' ? ' on' : '') + '" aria-pressed="' + F.on + '" data-a="' + on(function () { F.pick(); }) + '">' + esc(F.label) + '</button>'; }).join('') + '</div></div>' +
        '<div class="row"><div><div class="r1">' + esc(t.pause30) + '</div><div class="r2">' + esc(bx.betPaused ? bx.betPausedText : t.pauseNote) + '</div></div><button class="btn sm ghost"' + (bx.betPaused || !bx.betAllowed ? ' disabled' : '') + ' data-a="' + on(function () { bx.betPause(); }) + '">' + esc(t.pause30) + '</button></div>' +
        (bx.betCanReset && !bx.betTest ? '<div class="row"><div class="r1">' + esc(t.resetAge) + '</div><button class="btn sm ghost" data-a="' + on(function () { bx.betResetAge(); }) + '">' + esc(t.resetAge) + '</button></div>' : '') +
        '<div class="row"><div class="r2">' + esc(t.oddsLegend) + ' ' + esc(t.noBetting) + '</div></div>' +
        '<div class="row"><div><div class="r1">' + esc(t.helpTitle) + '</div><div class="r2">' + esc(bx.betRg) + '</div></div></div>' +
        '<div class="row col"><button class="lnk" aria-expanded="' + !!S.keyOpen + '" data-a="' + on(function () { S.keyOpen = !S.keyOpen; schedule(); }) + '">' + ic('refresh', 16) + esc(t.liveOdds) + '</button><div class="r2">' + esc(bx.liveStatus) + '</div>' +
        (S.keyOpen ? '<div class="keybox"><label class="r2" for="oddskey">' + esc(t.liveKey) + '</label><input id="oddskey" class="inp" type="password" autocomplete="off" spellcheck="false" placeholder="' + (bx.liveHasKey ? '••••••••' : '') + '" value="' + esc(S.keyDraft || '') + '" data-i="' + on(function (ev, el) { S.keyDraft = el.value; S.keyMsg = ''; }) + '"><p class="r2">' + esc(t.liveKeyHelp) + '</p>' + (bx.liveBadKey ? '<p class="err">' + esc(t.keyBad) + '</p>' : '') +
          '<div class="btns"><button class="btn sm gold" data-a="' + on(function () { bx.liveKeySave(); }) + '">' + esc(t.liveSave) + '</button>' + (bx.liveHasKey ? '<button class="btn sm ghost" data-a="' + on(function () { bx.liveKeyRemove(); }) + '">' + esc(t.liveRemove) + '</button><button class="btn sm ghost" data-a="' + on(function () { bx.liveRefresh(); }) + '">' + esc(t.liveRefresh) + '</button>' : '') + '</div>' +
          (bx.liveHasList ? '<button class="lnk" data-a="' + on(function () { bx.liveListToggle(); }) + '">' + esc(bx.liveListLabel) + '</button>' + (bx.liveListOpen ? '<div class="olist">' + bx.liveList.map(function (o) { return '<div class="orow2"><span class="r2">' + esc(o.when) + ' · ' + esc(o.n) + '</span><span>' + flag(o.aFl) + nm(o.a) + ' <b dir="ltr">' + esc(o.oA) + '</b></span><span>' + flag(o.bFl) + nm(o.b) + ' <b dir="ltr">' + esc(o.oB) + '</b></span></div>'; }).join('') + '</div>' : '') : '') + '</div>' : '') + '</div>' +
        (bx.betTest ? '<div class="row test">' + ic('alert', 20) + '<div class="r2">' + esc(t.testBanner) + '</div></div>' : '') + '</div>';
    }
    // gegevens
    h += sec(t.shData) + '<div class="card list"><div class="row"><div><div class="r1">' + esc(t.dataFresh) + '</div><div class="r2">' + esc(b.liveOn ? b.liveTxt : t.dataBuiltIn) + '</div></div><button class="btn sm ghost" data-a="' + on(function (ev, el) { try { if (FWD.liveCheck) FWD.liveCheck(true); } catch (e) {} el.textContent = '✓'; }) + '">' + ic('refresh', 16) + esc(t.refreshNow) + '</button></div>' +
      '<div class="row"><div class="r1">' + esc(t.resetAll) + '</div><button class="btn sm ghost danger" data-a="' + on(function (ev, el) {
        if (!S.resetArm) { S.resetArm = true; el.textContent = t.resetSure; setTimeout(function () { S.resetArm = false; schedule(); }, 4000); return; }
        ['fightworld-orgs-show', 'fightworld-alarm-orgs', 'fightworld-units', 'fightworld-profvis', 'fightworld-lead', 'fightworld-quiet', 'fightworld-quiet-from', 'fightworld-quiet-to', 'fightworld-hap', 'fightworld-snd', 'fightworld-spoilers', 'fightworld-v14-hint'].forEach(function (k) { lsSet(k, null); });
        S.resetArm = false; try { window.dispatchEvent(new CustomEvent('fw-alarm')); } catch (e) {} schedule();
      }) + '">' + esc(t.resetBtn) + '</button></div></div>';
    // over
    h += sec(t.aboutTitle) + '<div class="card pad-in about"><img src="img/logo.png" alt="" width="56" height="56"><div><b>FightWorld</b><div class="r2">' + esc(t.appVersion) + '</div></div></div>' +
      '<p class="foot">' + esc(b.cap(f(t.srcWiki, { d: b.dateYear('2026-12-05') }))) + ' · ' + esc(t.aboutBrands) + ' · ' + esc(t.adRule) + ' · ' + esc(t.noMoney) + '</p>' +
      '<p class="foot">' + esc(t.photoCredit) + ' · Wikimedia Commons (CC BY / CC BY-SA) · circle-flags (MIT) · SIL Open Font License</p>';
    return h + '</div></main>';
  };

  // ---------- Groepen (voorspellen) ----------
  var NAMES = ['Sanne', 'Mo', 'Daan', 'Lisa', 'Yusuf', 'Emma', 'Tom', 'Kenji', 'Lucas', 'Aiko', 'Omar', 'Mia', 'Ravi', 'Noor', 'Jonas', 'Ivan', 'Chloe', 'Diego', 'Nina', 'Sam'];
  function demoName(i) { return NAMES[i % 20] + (i >= 20 ? ' ' + String.fromCharCode(65 + (i * 7) % 26) + '.' : ''); }
  function DEF_PARTS(w, m, r, d) { return { win: { on: true, pts: w }, method: { on: m > 0, pts: m || 2 }, round: { on: r > 0, pts: r || 1 }, dec: { on: d > 0, pts: d || 1 } }; }
  var DEMO_JOIN = { 'FW-9PLR': { name: 'Glory Fans NL', comps: ['Glory', 'K-1'], n: 23, parts: [2, 1, 1, 1] }, 'FW-100X': { name: 'UFC Nederland', comps: ['UFC'], n: 100, parts: [1, 0, 0, 0] } };
  var MAX_GROUPS = 3, MAX_MEMBERS = 100, GKEY = 'fightworld-groepen';
  function G() {
    if (S.grp) return S.grp;
    var g = jget(GKEY, null);
    if (!g || !Array.isArray(g.groups)) g = { gi: 0, seg: 'pred', groups: [
      { id: 'g1', name: 'Fight Night Crew', code: 'FW-7K3Q', members: ['me', 'Sanne', 'Mo', 'Daan', 'Lisa'], comps: ['UFC', 'Glory', 'ONE', 'PFL'], parts: DEF_PARTS(3, 2, 2, 1) },
      { id: 'g2', name: 'Office MMA', code: 'FW-M2X8', members: ['me', 'Yusuf', 'Emma', 'Tom'], comps: ['UFC'], parts: DEF_PARTS(1, 0, 0, 0) }], picks: {}, chats: { g1: [['Sanne', 'chatDemo1'], ['Mo', 'chatDemo2']], g2: [] } };
    return (S.grp = g);
  }
  function gsave() { jset(GKEY, S.grp); schedule(); }
  V.groups = function () {
    var g0 = G(), isYear = g0.gi < 0 || !g0.groups.length, gi = isYear ? -1 : Math.min(g0.gi, g0.groups.length - 1), g = gi >= 0 ? g0.groups[gi] : null;
    var P = g ? g.parts : DEF_PARTS(1, 0, 0, 0), comps = g ? g.comps : [], isAdmin = !!g && g.members[0] === 'me';
    function inComps(o) { return comps.some(function (c) { return lc(c) === lc(o); }); }
    var pts = function (n) { return f(t.ptsN, { n: b.num(n) }); };
    var h = '<main class="groups">' + headerTab(t.tabPred, t.predTitle) + '<div class="pad">';
    h += '<div class="grail">' + g0.groups.map(function (x, i) { var onv = i === gi; return '<button class="gchip' + (onv ? ' on' : '') + '" aria-pressed="' + onv + '" data-a="' + on(function () { g0.gi = i; S.gNew = false; S.leaveAsk = false; gsave(); }) + '"><b>' + bd(x.name) + '</b><small>' + esc(b.num(x.members.length)) + '</small></button>'; }).join('') +
      '<button class="gchip' + (isYear ? ' on' : '') + '" data-a="' + on(function () { g0.gi = -1; S.gNew = false; gsave(); }) + '"><b>' + esc(t.yearTitle) + '</b><small>100</small></button>' +
      '<button class="gchip add' + (S.gNew ? ' on' : '') + '" data-a="' + on(function () { if (g0.groups.length >= MAX_GROUPS) { S.gMsg = t.groupLimit; S.gNew = false; } else { S.gNew = !S.gNew; S.gMsg = ''; } schedule(); }) + '"><b>' + esc(t.newGroup) + '</b></button></div>';
    if (S.gMsg && !S.gNew) h += '<p class="err">' + esc(S.gMsg) + '</p>';
    if (S.gNew) {
      h += '<div class="card pad-in form"><label class="r2" for="gname">' + esc(t.groupName) + '</label><input id="gname" class="inp" maxlength="30" placeholder="' + esc(t.myGroup) + '" value="' + esc(S.gName || '') + '" data-i="' + on(function (ev, el) { S.gName = el.value; }) + '">' +
        '<div class="btns"><button class="btn gold" data-a="' + on(function () { if (g0.groups.length >= MAX_GROUPS) { S.gMsg = t.groupLimit; schedule(); return; } var name = (S.gName || '').trim() || t.myGroup; g0.groups.push({ id: 'g' + Date.now().toString(36), name: name, code: 'FW-' + Math.random().toString(36).slice(2, 6).toUpperCase(), members: ['me'], comps: ['UFC'], parts: DEF_PARTS(1, 0, 0, 0) }); g0.gi = g0.groups.length - 1; g0.seg = 'rules'; S.gNew = false; S.gName = ''; b.fx('confirm'); gsave(); }) + '">' + esc(t.create) + '</button><button class="btn ghost" data-a="' + on(function () { S.gNew = false; S.gMsg = ''; schedule(); }) + '">' + esc(t.cancel) + '</button></div>' +
        '<p class="r2">' + esc(t.newGroupNote) + '</p><h3 class="sh-h">' + esc(t.joinTitle) + '</h3><div class="inrow"><input id="gcode" class="inp" placeholder="' + esc(t.joinPh) + '" autocapitalize="characters" value="' + esc(S.gCode || '') + '" data-i="' + on(function (ev, el) { S.gCode = el.value; }) + '"><button class="btn gold" data-a="' + on(function () {
          var code = (S.gCode || '').trim().toUpperCase(), J = DEMO_JOIN[code];
          if (g0.groups.length >= MAX_GROUPS) S.gMsg = t.groupLimit; else if (g0.groups.some(function (x) { return x.code === code; })) S.gMsg = t.joinAlready; else if (!J) S.gMsg = t.joinUnknown; else if (J.n >= MAX_MEMBERS) S.gMsg = t.joinFull;
          else { var mem = []; for (var i = 0; i < J.n; i++) mem.push(demoName(i + 3)); mem.push('me'); g0.groups.push({ id: 'j' + code, name: J.name, code: code, members: mem, comps: J.comps, parts: DEF_PARTS.apply(null, J.parts) }); g0.gi = g0.groups.length - 1; g0.seg = 'pred'; S.gNew = false; S.gMsg = ''; S.gCode = ''; b.fx('confirm'); gsave(); return; }
          b.fx('error'); schedule();
        }) + '">' + esc(t.join) + '</button></div>' + (S.gMsg ? '<p class="err">' + esc(S.gMsg) + '</p>' : '') + '</div>';
    }
    if (isYear) return h + yearBoard() + '<p class="foot">' + esc(t.noMoney) + ' ' + esc(t.protoNote) + '</p></div></main>';
    if (!g) return h + '<div class="empty"><p>' + esc(t.noGroups) + '</p></div></div></main>';
    var segs = [['pred', t.segPick], ['stand', t.segStand], ['chat', t.segChat], ['rules', t.segRules], ['members', t.segMembers]];
    h += '<div class="seg scroll">' + segs.map(function (x) { var onv = g0.seg === x[0]; return '<button class="' + (onv ? 'on' : '') + '" aria-pressed="' + onv + '" data-a="' + on(function () { g0.seg = x[0]; S.leaveAsk = false; gsave(); }) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>';
    var seg = g0.seg;
    var maxPts = P.win.pts + (P.method.on ? P.method.pts + Math.max(P.round.on ? P.round.pts : 0, P.dec.on ? P.dec.pts : 0) : 0);
    if (seg === 'pred') {
      var now = Date.now(), from = addD(b.today, -2);
      var EV = b.allEvents().filter(function (e) { return e.date >= from && b.orgOn(e.org); }).map(function (e) { var E = evTime(e); return { e: e, ms: E ? E.ms : Date.parse(e.date + 'T00:00:00Z') }; }).sort(function (x, y) { return x.ms - y.ms; }).slice(0, 8).map(function (x) {
        var e = x.e; return { id: e.id, e: e, ms: x.ms, locked: now >= x.ms, fights: (b.card(e.id) || []).filter(function (fx) { return fx.sec === 'main' && !fx.tbd; }) };
      });
      var best = EV.filter(function (e) { return !e.locked && e.fights.length && inComps(e.e.org); })[0] || EV.filter(function (e) { return !e.locked; })[0] || EV[0];
      var ev = EV.filter(function (e) { return e.id === S.gEv; })[0] || best;
      if (!ev) return h + '<div class="empty"><p>' + esc(t.grpNoUpcoming) + '</p></div></div></main>';
      h += '<div class="evrail">' + EV.map(function (e) { var onv = e.id === ev.id, oc = b.oc(e.e.org); return '<button class="evchip' + (onv ? ' on' : '') + '" style="--oc:' + oc + '" aria-pressed="' + onv + '" data-a="' + on(function () { S.gEv = e.id; schedule(); }) + '"><i class="dotc"></i><span><b>' + bd(e.e.short || b.shortT(e.e.title)) + '</b><small>' + esc(b.dayShort(e.e.date)) + '</small></span></button>'; }).join('') + '</div>';
      var inC = inComps(ev.e.org);
      var tf; try { tf = new Intl.DateTimeFormat(b.loc, { timeZone: b.userTz, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (er) { tf = null; }
      h += '<p class="muted sm">' + esc(f(t.maxPts, { n: b.num(maxPts) })) + ' · ' + esc(t.predOneNote) + '</p>';
      if (!inC || !ev.fights.length || ev.locked) {
        h += '<div class="card pad-in"><p class="muted">' + esc(!inC ? f(t.noComp, { o: orgName(ev.e.org) }) : !ev.fights.length ? t.noCardOpen : t.evLocked) + '</p></div>';
      }
      if (inC && ev.fights.length) {
        var done = 0, liveN = 0;
        var METH = [['KO', 'KO/TKO'], ['SUB', t.mSub], ['DEC', t.mDec]], DECS = [['UNAN', t.dUnan], ['SPLIT', t.dSplit]];
        var fh = ev.fights.map(function (fx) {
          var cx = fx.status === 'cx', D = fx.disc && fx.disc !== 'Gemengd' ? fx.disc : (ev.e.disc === 'Gemengd' ? 'MMA' : ev.e.disc), R = fx.rounds || (D === 'MMA' ? 5 : 3), pk = ev.id + '/' + fx.id, p = g0.picks[pk] || {};
          if (!cx) { liveN++; if (p.w) done++; }
          var lock = ev.locked || cx;
          function setPick(patch) { if (lock) return; var np = Object.assign({}, g0.picks[pk] || {}, patch); g0.picks[pk] = np; b.fx('select'); gsave(); }
          function opts(list, field, curv) { return '<div class="opts">' + list.map(function (o) { var onv = curv === o[0]; return '<button class="opt' + (onv ? ' on' : '') + '" aria-pressed="' + onv + '"' + (lock ? ' disabled' : '') + ' data-a="' + on(function () { var pt = {}; pt[field] = o[0]; setPick(pt); }) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>'; }
          var mOk = P.method.on && !!p.w;
          var last = function (n) { return n.split(' ').slice(-1)[0]; };
          var mine = p.w ? [last(p.w === 'a' ? fx.a : fx.b), p.m ? (METH.filter(function (m) { return m[0] === p.m; })[0] || ['', ''])[1] : '', (p.m === 'KO' || p.m === 'SUB') && p.r ? f(t.roundN, { n: b.num(p.r) }) : '', p.m === 'DEC' && p.d ? (p.d === 'UNAN' ? t.dUnan : t.dSplit) : ''].filter(Boolean).join(' · ') : '';
          return '<div class="pk' + (cx ? ' cx' : '') + '"><div class="fx-cls">' + bd(b.clsD(fx.cls, D)) + (fx.rounds ? ' · ' + esc(f(t.roundsN, { n: b.num(fx.rounds) })) : '') + '</div>' +
            (cx ? '<p class="muted">' + esc(t.cxFight) + '</p>' : '<div class="pk-ab"><button class="pick' + (p.w === 'a' ? ' on' : '') + '" aria-pressed="' + (p.w === 'a') + '"' + (lock ? ' disabled' : '') + ' data-a="' + on(function () { setPick({ w: 'a' }); }) + '">' + flag(b.flc(fx.a)) + nm(fx.a) + '</button><span class="vs">' + esc(t.vs) + '</span><button class="pick' + (p.w === 'b' ? ' on' : '') + '" aria-pressed="' + (p.w === 'b') + '"' + (lock ? ' disabled' : '') + ' data-a="' + on(function () { setPick({ w: 'b' }); }) + '">' + flag(b.flc(fx.b)) + nm(fx.b) + '</button></div>' +
              (mOk ? '<div class="r2">' + esc(t.method) + '</div>' + opts(METH, 'm', p.m) : '') +
              (mOk && P.round.on && (p.m === 'KO' || p.m === 'SUB') ? '<div class="r2">' + esc(t.round) + '</div>' + opts(Array.apply(null, { length: R }).map(function (_, i) { return [i + 1, b.num(i + 1)]; }), 'r', p.r) : '') +
              (mOk && P.dec.on && p.m === 'DEC' ? '<div class="r2">' + esc(t.decType) + '</div>' + opts(DECS, 'd', p.d) : '') +
              '<div class="pk-me">' + (mine ? ic('check', 14) + esc(f(t.yourPick, { p: mine })) : esc(t.noPick)) + '<span>' + esc(pts(maxPts)) + '</span></div>') + '</div>';
        }).join('');
        h += (ev.locked ? '' : '<p class="lockl">' + ic('lock', 14) + esc((tf ? f(t.locksAtT, { d: b.cap(tf.format(new Date(ev.ms))) }) : '') + ' · ' + f(t.predDone, { a: b.num(done), b: b.num(liveN) })) + '</p>') + fh;
      }
    } else if (seg === 'stand') {
      var RES = b.results().filter(function (r) { return inComps(r.org); });
      var outcome = function (fx) { var A = fx[1], W = fx[3], blk = fx[5], rnd = fx[6]; var w = aWon(A, W) ? 'a' : 'b'; var m = /^(KO|TKO)$/.test(blk) ? 'KO' : blk === 'SUB' ? 'SUB' : 'DEC'; return [w, m, rnd || 0, blk === '3-0' ? 'UNAN' : blk === '2-1' ? 'SPLIT' : null]; };
      var guess = function (who, k, o) { var hh = hash(who + '|' + k); var w = hh % 5 < 3 ? o[0] : (o[0] === 'a' ? 'b' : 'a'); var m = (hh >> 3) % 2 ? o[1] : ['KO', 'SUB', 'DEC'][(hh >> 5) % 3]; return [w, m, (hh >> 7) % 2 ? o[2] : 1 + (hh >> 9) % 3, (hh >> 11) % 2 ? o[3] : ((hh >> 12) % 2 ? 'UNAN' : 'SPLIT')]; };
      var score = function (who) { var tot = 0, ok = 0, n = 0; RES.forEach(function (r) { r.fights.forEach(function (fx, i) { var o = outcome(fx), q = guess(who, r.id + i, o); n++; if (q[0] !== o[0]) return; ok++; tot += P.win.pts; if (!P.method.on || q[1] !== o[1]) return; tot += P.method.pts; if ((o[1] === 'KO' || o[1] === 'SUB') && P.round.on && o[2] && q[2] === o[2]) tot += P.round.pts; if (o[1] === 'DEC' && P.dec.on && o[3] && q[3] === o[3]) tot += P.dec.pts; }); }); return { tot: tot, ok: ok, n: n }; };
      var stand = g.members.map(function (m) { var sc = score(m); return { m: m, tot: sc.tot, ok: sc.ok, n: sc.n }; }).sort(function (x, y) { return y.tot - x.tot || y.ok - x.ok; });
      h += '<div class="board">' + stand.map(function (x, i) { return '<div class="br' + (x.m === 'me' ? ' me' : '') + (i < 3 ? ' p' + (i + 1) : '') + '"><span class="pos">' + esc(b.num(i + 1)) + '</span><span class="who"><b>' + bd(x.m === 'me' ? t.you : x.m) + '</b><small>' + esc(f(t.correctOf, { a: b.num(x.ok), b: b.num(x.n) })) + '</small></span><span class="pts">' + esc(pts(x.tot)) + '</span></div>'; }).join('') + '</div>';
      h += '<p class="foot">' + esc(RES.length ? f(t.updatedAfter, { e: RES.slice(0, 4).map(function (r) { return r.title; }).join(', ') }) : f(t.noComp, { o: comps.length ? comps.map(orgName).join('/') : 'UFC/Glory' })) + '</p>';
    } else if (seg === 'chat') {
      var msgs = g0.chats[g.id] || [], demo = { chatDemo1: t.chatDemo1, chatDemo2: t.chatDemo2 };
      h += '<div class="chat" id="fw-chat">' + msgs.map(function (m) { var me = m[0] === 'me'; return '<div class="msg' + (me ? ' me' : '') + '"><small>' + bd(me ? t.you : m[0]) + '</small><span>' + bd(demo[m[1]] || m[1]) + '</span></div>'; }).join('') + '</div>';
      var send = function () { var el = document.getElementById('chatin'); var x = (el && el.value || '').trim(); if (!x) return; g0.chats[g.id] = (g0.chats[g.id] || []).concat([['me', x]]); S.chatDraft = ''; b.fx('confirm'); gsave(); setTimeout(function () { var c = document.getElementById('fw-chat'); if (c) c.scrollTop = c.scrollHeight; var i = document.getElementById('chatin'); if (i) i.focus(); }, 30); };
      h += '<div class="chatbar"><input id="chatin" class="inp" maxlength="300" placeholder="' + esc(t.chatPh) + '" aria-label="' + esc(t.chatPh) + '" value="' + esc(S.chatDraft || '') + '" data-i="' + on(function (ev, el) { S.chatDraft = el.value; }) + '" data-k="' + on(send) + '"><button class="btn gold ib2" aria-label="' + esc(t.chatSend) + '" data-a="' + on(send) + '">' + ic('send', 20) + '</button></div>';
    } else if (seg === 'rules') {
      var COMPS = b.orgOrder.filter(function (o) { return ['Riyadh Season', 'Matchroom', 'Queensberry', 'BKFC'].indexOf(o) < 0; }).map(function (o) { return [o, o]; }).concat([['Overig', t.dBox], ['BKFC', 'BKFC']]);
      var upd = function (fn) { if (!isAdmin) return; fn(g); gsave(); };
      h += '<p class="muted sm">' + esc(isAdmin ? t.adminNote : t.rulesReadOnly) + '</p><h3 class="sh-h">' + esc(t.compTitle) + '</h3><div class="chips">' + COMPS.map(function (c) { var onv = comps.indexOf(c[0]) >= 0; return '<button class="chip' + (onv ? ' on' : '') + '" aria-pressed="' + onv + '"' + (isAdmin ? '' : ' disabled') + ' data-a="' + on(function () { upd(function (x) { x.comps = onv ? x.comps.filter(function (z) { return z !== c[0]; }) : x.comps.concat([c[0]]); }); }) + '">' + bd(c[1]) + '</button>'; }).join('') + '</div>';
      h += '<h3 class="sh-h">' + esc(t.partsTitle) + '</h3><div class="card list">' + [['win', t.pWinner, t.pWinnerSub], ['method', t.pMethod, t.partSub], ['round', t.pRound, t.partSub], ['dec', t.pDec, t.partSub]].map(function (d) {
        var q = P[d[0]];
        return '<div class="row"><div><div class="r1">' + esc(d[1]) + '</div><div class="r2">' + esc(d[2]) + '</div></div><div class="stepper"><button aria-label="' + esc(t.ptsLess) + '"' + (isAdmin ? '' : ' disabled') + ' data-a="' + on(function () { upd(function (x) { x.parts[d[0]].pts = Math.max(1, q.pts - 1); }); }) + '">−</button><b>' + esc(pts(q.pts)) + '</b><button aria-label="' + esc(t.ptsMore) + '"' + (isAdmin ? '' : ' disabled') + ' data-a="' + on(function () { upd(function (x) { x.parts[d[0]].pts = Math.min(10, q.pts + 1); }); }) + '">+</button></div>' +
          tgl(q.on, function () { if (d[0] !== 'win') upd(function (x) { x.parts[d[0]].on = !q.on; }); }, d[1], !isAdmin || d[0] === 'win') + '</div>';
      }).join('') + '</div><p class="foot">' + esc(t.noMoney) + '</p>';
    } else if (seg === 'members') {
      h += '<div class="card pad-in invite"><div class="r2">' + esc(t.inviteCode) + '</div><div class="code" dir="ltr">' + esc(g.code) + '</div><p class="r2">' + esc(t.inviteHelp) + '</p><button class="btn gold" data-a="' + on(function (ev, el) {
        var txt = 'FightWorld · ' + g.name + ' · ' + g.code;
        try { navigator.clipboard.writeText(txt).then(function () { el.textContent = t.linkCopied; }, function () { el.textContent = g.code; }); } catch (e) { el.textContent = g.code; }
      }) + '">' + esc(t.shareLink) + '</button></div>';
      h += sec(t.segMembers, '<span class="muted sm">' + esc(f(t.membersMax, { n: b.num(g.members.length) })) + '</span>') + '<div class="card list">' + g.members.slice(0, 100).map(function (m, i) { var n0 = m === 'me' ? t.you : m; return '<div class="row"><span class="av">' + esc(n0.slice(0, 1).toUpperCase()) + '</span><div class="r1">' + bd(n0) + '</div>' + (i === 0 ? '<span class="pill">' + esc(t.admin) + '</span>' : '') + '</div>'; }).join('') + '</div>';
      h += '<button class="btn ghost danger wide" data-a="' + on(function () { if (!S.leaveAsk) { S.leaveAsk = true; schedule(); return; } g0.groups.splice(gi, 1); g0.gi = g0.groups.length ? 0 : -1; g0.seg = 'pred'; S.leaveAsk = false; gsave(); }) + '">' + esc(S.leaveAsk ? t.leaveConfirm : t.leave) + '</button>';
    }
    return h + '<p class="foot">' + esc(t.protoNote) + '</p></div></main>';
  };
  function yearBoard() {
    var closeOf = function (y) { var ds = b.allEvents().map(function (e) { return e.date; }).filter(function (d) { return d.slice(0, 4) === String(y); }).sort(); return addD(ds.length ? ds[ds.length - 1] : y + '-12-31', 7); };
    var ty = +b.today.slice(0, 4), season = b.today <= closeOf(ty - 1) ? ty - 1 : ty, yr = S.gYr || season, curY = yr === season;
    var users = []; for (var i = 0; i < 100; i++) users.push({ id: 'u' + i, name: demoName(i), vis: i % 5 === 3 ? 'none' : (i % 4 === 1 ? 'groups' : 'all'), shared: i % 3 === 0 });
    users.splice(13, 0, { id: 'me', name: t.you, vis: b.profVis(), shared: true, me: true }); users.length = 100;
    var yk = (yr - 2000) % 7 + 1;
    var board = users.map(function (u, i) { return Object.assign({}, u, { pts: Math.max(0, (curY ? 640 : 1100) - Math.round(i * (curY ? 6.2 : 10.5)) + ((i * yk * 5) % 11)) }); }).sort(function (x, y) { return y.pts - x.pts; }).map(function (u, i) { return Object.assign(u, { rank: i + 1, acc: Math.round(u.pts / (curY ? 8 : 12)) }); });
    S._board = board;
    var h = '<div class="chips">' + [season, season - 1, season - 2].map(function (y) { var onv = y === yr; return '<button class="chip' + (onv ? ' on' : '') + '" aria-pressed="' + onv + '" data-a="' + on(function () { S.gYr = y; schedule(); }) + '">' + esc(f(t.seasonLabel, { y: String(y) })) + '</button>'; }).join('') + '</div>';
    h += '<p class="muted sm">' + esc(curY ? f(t.yearNote, { d: b.dayShort(closeOf(yr)) }) : f(t.seasonClosed, { y: String(yr), d: b.dateYear(closeOf(yr)) })) + '</p>';
    h += '<div class="board">' + board.map(function (u) { return '<button class="br' + (u.me ? ' me' : '') + (u.rank <= 3 ? ' p' + u.rank : '') + '" data-a="' + on(function () { S.prof = u.id; S.modal = 'prof'; schedule(); }) + '"><span class="pos">' + esc(b.num(u.rank)) + '</span><span class="who"><b>' + bd(u.me ? t.you : u.name) + '</b></span><span class="pts">' + esc(b.num(u.pts)) + '</span></button>'; }).join('') + '</div>';
    return h;
  }
  function profSheet() {
    var u = (S._board || []).filter(function (x) { return x.id === S.prof; })[0]; if (!u) return '';
    var see = u.me || u.vis === 'all' || (u.vis === 'groups' && u.shared);
    var body = see ? '<div class="stats">' + [[t.profRank, '#' + b.num(u.rank)], [t.profScore, b.num(u.pts)], [t.profAcc, b.num(u.acc)]].map(function (s) { return '<div class="stat"><span>' + esc(s[0]) + '</span><b>' + esc(s[1]) + '</b></div>'; }).join('') + '</div>' : '<p class="muted">' + ic('lock', 16) + esc(t.profHidden) + '</p>';
    if (u.me) body += '<p class="muted sm">' + esc(f(t.profVisLine, { v: { all: t.visAll, groups: t.visGroups, none: t.visNone }[b.profVis()] || t.visGroups })) + '</p>';
    return sheet(u.me ? t.you : u.name, body);
  }

  // ---------- vensters (sheets) ----------
  function sheet(title, body) {
    return '<div class="scrim" data-a="' + on(closeModal) + '"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="sh-grab"></div><div class="sh-top"><h2>' + esc(title) + '</h2><button class="ib" aria-label="' + esc(t.close) + '" data-a="' + on(closeModal) + '">' + ic('x') + '</button></div><div class="sh-body">' + body + '</div></div>';
  }
  function closeModal() { S.modal = null; schedule(); }
  function langSheet() {
    return sheet(t.langTitle, '<div class="langs">' + b.langs.map(function (L) { return '<button class="lg' + (L.isOn ? ' on' : '') + '" lang="' + L.lang + '" dir="' + L.dir + '" aria-pressed="' + L.on + '" data-a="' + on(function () { L.pick(); S.modal = null; schedule(); }) + '"><b>' + esc(L.native) + '</b><small>' + esc(L.eng) + '</small>' + (L.isOn ? ic('check', 18) : '') + '</button>'; }).join('') + '</div><p class="foot">' + esc(t.langNote) + '</p>');
  }
  function ageSheet() {
    return '<div class="scrim"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(bx.ageTitle) + '"><div class="sh-top"><h2>' + esc(bx.ageTitle) + '</h2></div><div class="sh-body"><p>' + esc(t.ageBody) + '</p><label class="r2" for="ageyr">' + esc(t.birthYear) + '</label>' +
      '<select id="ageyr" class="sel wide" data-c="' + on(function (ev, el) { bx.agePick(el.value); }) + '"><option value="">' + esc(t.chooseYear) + '</option>' + bx.betYears.map(function (y) { return '<option value="' + y.v + '"' + (y.v === S.ageYear ? ' selected' : '') + '>' + y.label + '</option>'; }).join('') + '</select>' +
      '<div class="sh-foot"><button class="btn ghost" data-a="' + on(function () { bx.ageClose(); }) + '">' + esc(t.notNow) + '</button><button class="btn gold"' + (S.ageYear ? '' : ' disabled') + ' data-a="' + on(function () { bx.ageConfirm(); }) + '">' + esc(t.ageConfirm) + '</button></div><p class="rg">' + esc(bx.betRg) + '</p></div></div>';
  }
  function sheets() {
    if (S.ageSheet) return ageSheet();
    if (S.modal === 'lang') return langSheet();
    if (S.modal === 'filter' && S.view === 'cal') return filterSheet();
    if (S.modal === 'prof' && S.view === 'groups') return profSheet();
    return '';
  }

  // ---------- aftellen ----------
  function tickCountdowns() {
    var els = document.querySelectorAll('[data-cd]'), now = Date.now();
    for (var i = 0; i < els.length; i++) {
      var el = els[i], ms = +el.getAttribute('data-cd'), v = el.querySelector('.cd-v'), l = el.querySelector('.cd-l'); if (!v) continue;
      var d = ms - now;
      if (d <= 0) { l.textContent = ''; v.innerHTML = '<b class="cd-live">' + esc(el.getAttribute('data-day') <= b.today ? t.cdLive : '') + '</b>'; continue; }
      var dd = Math.floor(d / 864e5), hh = Math.floor(d / 36e5) % 24, mm = Math.floor(d / 6e4) % 60, ss = Math.floor(d / 1e3) % 60;
      var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
      v.innerHTML = '<span dir="ltr">' + (dd ? '<b>' + dd + '</b><i>' + esc(t.cdD) + '</i>' : '') + '<b>' + p2(hh) + '</b><i>' + esc(t.cdH) + '</i><b>' + p2(mm) + '</b><i>' + esc(t.cdM) + '</i><b>' + p2(ss) + '</b><i>' + esc(t.cdS) + '</i></span>';
    }
  }
  setInterval(function () { if (!document.hidden && t) tickCountdowns(); }, 1000);

  // ---------- gebeurtenissen ----------
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-a]') : null;
    if (!el || el.disabled) return;
    var fn = H[el.getAttribute('data-a')];
    if (fn) { if (el.tagName === 'BUTTON' || el.getAttribute('role') === 'link') e.preventDefault(); fn(e, el); }
  });
  document.addEventListener('keydown', function (e) {
    var el = e.target;
    if (e.key === 'Enter' && el.getAttribute && el.getAttribute('data-k') && !e.isComposing) { e.preventDefault(); var fk = H[el.getAttribute('data-k')]; if (fk) fk(e, el); return; }
    if ((e.key === 'Enter' || e.key === ' ') && el.getAttribute && el.getAttribute('role') === 'link' && el.getAttribute('data-a')) { e.preventDefault(); var fn = H[el.getAttribute('data-a')]; if (fn) fn(e, el); }
    if (e.key === 'Escape' && (S.modal || S.ageSheet)) { if (S.ageSheet) bx.ageClose(); else closeModal(); }
  });
  document.addEventListener('input', function (e) { var el = e.target, k = el.getAttribute && el.getAttribute('data-i'); if (k && H[k]) H[k](e, el); });
  document.addEventListener('change', function (e) { var el = e.target, k = el.getAttribute && el.getAttribute('data-c'); if (k && H[k]) H[k](e, el); });
  document.addEventListener('error', function (e) { var el = e.target; if (el && el.tagName === 'IMG') { el.classList.add('broken'); } }, true);

  // ---------- start ----------
  FW.mount(comp); FWB.mount(comp);
  depth = (history.state && history.state.d) || 0;
  try { history.replaceState({ d: depth }, '', '#' + cur()); } catch (e) {}
  S.view = cur();
  render();
  var m0 = document.querySelector('main'); if (m0) m0.classList.add('enter');
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude|anthropic/.test(location.hostname)) {
    try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {}
  }
})();
