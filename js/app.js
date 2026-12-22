/*
 * app.js — starts the app, keeps track of who is signed in, draws the header,
 * the menu and the network/outbox bar, and opens the chosen screen.
 *
 * Who keeps what on the phone:
 *   Officers (SO/ZO/BLO): sign-in and their own polling stations are kept, so the
 *     app works offline for up to 7 days; readings go to the outbox.
 *   Office roles: nothing is kept; closing or reloading the page signs out.
 */
window.PD = window.PD || {};

PD.app = (function () {
  const { esc, $, $$ } = PD.ui;
  const app = {
    cfg: { acs: [], officerRoles: {}, officeRoles: {} },
    me: null,           // who is signed in
    boot: null,         // officer's cached data: { dashboard, stations, savedAt }
    tab: 'dash',
    filters: { ac: '', q: '', status: '' }
  };

  /* ---------- start ---------- */
  async function start() {
    registerServiceWorker();
    app.cfg = (await PD.store.get('config')) || app.cfg;
    if (navigator.onLine) {
      try { app.cfg = await PD.api.call('config'); await PD.store.set('config', app.cfg); } catch (e) { /* use the saved copy */ }
    }
    const saved = await PD.store.get('session');            // officers only
    if (saved && saved.token && saved.me && (!saved.me.expires || saved.me.expires > Date.now())) {
      PD.api.setToken(saved.token);
      app.me = saved.me;
      app.boot = await PD.store.get('boot:' + app.me.officerId);
      await PD.sync.setOwner(app.me.officerId);
      render();
      refreshBoot();
      PD.sync.flush();
    } else {
      render();
    }
    PD.sync.onChange(drawNetBar);
    window.addEventListener('online', drawNetBar);
    window.addEventListener('offline', drawNetBar);
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdate(nw);
        });
      });
    }).catch(() => { /* app still works online */ });
    // Reload only when a NEW version takes over (not on the very first install).
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  }
  function showUpdate(worker) {
    const b = document.createElement('div'); b.className = 'update';
    b.innerHTML = 'A new version of the app is ready. <button class="btn sm">Reload</button>';
    b.querySelector('button').onclick = () => worker.postMessage('skipWaiting');
    document.body.appendChild(b);
  }

  /* ---------- sign-in / sign-out ---------- */
  async function signedIn(d) {
    PD.api.setToken(d.token);
    app.me = d.me; app.tab = 'dash'; app.boot = null;
    if (d.me.kind === 'officer') {
      await PD.store.set('session', { token: d.token, me: d.me });
      app.boot = await PD.store.get('boot:' + d.me.officerId);
      await PD.sync.setOwner(d.me.officerId);
      PD.sync.clearNeedLogin();
      await refreshBoot();
      PD.sync.flush();
    } else {
      await PD.sync.setOwner(null);
    }
    render();
  }

  async function signOut(reason) {
    const waiting = PD.sync.state.waiting;
    if (app.me && app.me.kind === 'officer' && waiting && reason !== 'expired') {
      if (!confirm(waiting + ' item(s) are not sent yet. They stay on this phone and are sent the next time you sign in here. Sign out?')) return;
    }
    const token = PD.api.getToken();
    if (token && navigator.onLine && reason !== 'expired') PD.api.call('logout').catch(() => {});
    if (app.me && app.me.kind === 'officer') await PD.store.del('boot:' + app.me.officerId);
    await PD.store.del('session');
    PD.api.setToken(null); app.me = null; app.boot = null;
    await PD.sync.setOwner(null);
    render();
    if (reason === 'expired') PD.ui.msg($('#lmsg'), 'Your sign-in has ended. Please sign in again; anything saved on this phone will then be sent.', 'info');
  }

  /** Handles an error from any screen: an ended sign-in goes back to the sign-in page. */
  function handle(el, e) {
    if (e.expired) return signOut('expired');
    PD.ui.showError(el, e);
  }

  /* ---------- officer's offline copy ---------- */
  async function refreshBoot() {
    if (!app.me || app.me.kind !== 'officer' || !navigator.onLine) return;
    try {
      const b = await PD.api.call('bootstrap');
      app.me = b.me;
      app.boot = { dashboard: b.dashboard, stations: b.stations || [], savedAt: new Date().toISOString() };
      await PD.store.set('boot:' + app.me.officerId, app.boot);
      await PD.store.set('session', { token: PD.api.getToken(), me: app.me });
      if (['dash', 'mine'].indexOf(app.tab) >= 0 && $('#view')) openTab();
    } catch (e) {
      if (e.expired) signOut('expired');
    }
  }
  function afterSync() { refreshBoot(); if (app.tab === 'outbox') openTab(); }

  /* ---------- layout ---------- */
  function header() {
    const me = app.me;
    return '<div class="hdr"><h1>' + esc(app.cfg.short || 'RBH Poll Desk') + '<span class="sub">' + esc(app.cfg.tagline || '') + '</span></h1>' +
      (PD_CONFIG.ENV ? '<span class="env">' + esc(PD_CONFIG.ENV) + '</span>' : '') +
      (me ? '<span class="who">' + esc(me.name) + (me.kind === 'officer' ? ' · ' + esc(me.roleName) : '') + '</span> <button class="btn lt sm" id="out">Sign out</button>' : '') +
      '</div><div id="netbar" class="netbar"></div>';
  }

  function tabsFor() {
    const r = app.me.role, t = [['dash', 'Dashboard']];
    const desk = ['ADMIN', 'OFFICE', 'OBSERVER'].indexOf(r) >= 0;
    if (app.me.kind === 'officer') { t.push(['mine', 'My Polling Stations']); t.push(['outbox', 'Outbox']); }
    if (desk || r === 'TRANSPORT') t.push(['ps', 'Polling Stations']);
    if (desk) t.push(['off', 'Officers']);
    if (r === 'ADMIN') t.push(['audit', 'Audit log']);
    return t;
  }

  function render() {
    const root = $('#app');
    if (!app.me) { root.innerHTML = header() + '<main id="view"></main>'; drawNetBar(); PD.views.login($('#view')); return; }
    const tabs = tabsFor();
    if (!tabs.some((t) => t[0] === app.tab)) app.tab = 'dash';
    root.innerHTML = header() + '<nav class="nav">' + tabs.map((t) =>
      '<button data-tab="' + t[0] + '"' + (app.tab === t[0] ? ' class="on"' : '') + '>' + esc(t[1]) +
      (t[0] === 'outbox' ? ' <span class="count" id="obcount"></span>' : '') + '</button>').join('') + '</nav><main id="view"></main>';
    $('#out').onclick = () => signOut();
    $$('[data-tab]').forEach((b) => { b.onclick = () => { app.tab = b.getAttribute('data-tab'); render(); }; });
    drawNetBar();
    openTab();
  }

  function openTab() {
    const v = $('#view'); if (!v) return;
    const views = { dash: PD.views.dashboard, mine: PD.views.mine, outbox: PD.views.outbox, ps: PD.views.stations, off: PD.views.officers, audit: PD.views.audit };
    (views[app.tab] || PD.views.dashboard)(v);
  }

  /* ---------- network + outbox bar ---------- */
  function drawNetBar() {
    const bar = $('#netbar'); if (!bar) return;
    const s = PD.sync.state, online = navigator.onLine, officer = app.me && app.me.kind === 'officer';
    let h = online ? 'Online' : 'Offline';
    if (!online && officer) h += ' — you can keep working; readings are saved on this phone';
    if (!online && app.me && !officer) h += ' — office screens need the network';
    if (officer) {
      if (s.sending) h += ' · <b>Sending…</b>';
      else if (s.waiting) h += ' · <b>' + s.waiting + ' waiting to send</b>' + (online ? ' <button class="btn sm" id="sendnow">Send now</button>' : '');
      else if (s.lastSync && online) h += ' · all sent';
      if (s.problems) h += ' · <span class="pill bad">' + s.problems + ' need attention</span>';
      if (s.needLogin) h += ' · <b>Sign in again to send</b>';
    }
    if (!app.me && s.others) h += ' · ' + s.others + ' unsent item(s) on this phone — the officer who saved them must sign in here';
    bar.className = 'netbar ' + (online ? 'is-on' : 'is-off');
    bar.innerHTML = '<span class="dot ' + (online ? 'on' : 'off') + '"></span><span>' + h + '</span>';
    const sn = $('#sendnow'); if (sn) sn.onclick = () => PD.sync.flush();
    const c = $('#obcount'); if (c) c.textContent = s.waiting + s.problems ? String(s.waiting + s.problems) : '';
  }

  return Object.assign(app, { start, signedIn, signOut, handle, refreshBoot, afterSync, render });
})();

PD.views = PD.views || {};
document.addEventListener('DOMContentLoaded', () => PD.app.start());
