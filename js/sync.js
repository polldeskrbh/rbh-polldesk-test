/*
 * sync.js — the outbox. Changes made in a shadow area are saved on the phone and
 * sent when the network returns.
 *
 *   PD.sync.queue('fieldUpdate', args, 'GPS reading – PS 9-3')  → saved at once
 *   PD.sync.flush()  → sends waiting items in the order they were made
 *
 * Sending is tried: when the app opens, when the phone comes back online, when the
 * app is brought to the front, every minute while open, and by "Send now".
 * Each item carries an _opId so the server saves it only once, even if it arrives twice.
 *
 * Item status: WAITING → SENT (kept 7 days as a record) or PROBLEM (the server
 * refused it; the message says why — fix and record again, or delete).
 */
window.PD = window.PD || {};

PD.sync = (function () {
  const KEEP_SENT_DAYS = 7;
  let running = false;
  let owner = null;               // officer ID whose items may be sent now
  const listeners = [];
  let state = { waiting: 0, problems: 0, needLogin: false, lastSync: null, sending: false, others: 0 };

  function newId() {
    return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  }
  function emit() { listeners.forEach((fn) => { try { fn(state); } catch (e) { /* ignore */ } }); }
  function onChange(fn) { listeners.push(fn); fn(state); }

  function setOwner(officerId) { owner = officerId || null; return refreshCounts(); }

  async function refreshCounts() {
    const all = await PD.store.outboxAll();
    state.waiting = all.filter((i) => i.owner === owner && i.status === 'WAITING').length;
    state.problems = all.filter((i) => i.owner === owner && i.status === 'PROBLEM').length;
    state.others = all.filter((i) => i.owner !== owner && i.status !== 'SENT').length;
    emit();
    return state;
  }

  async function queue(action, args, label, meta) {
    if (!owner) throw new Error('Sign in first.');
    const opId = newId();
    const item = {
      opId: opId, action: action, label: label || action, owner: owner, meta: meta || {},
      args: Object.assign({}, args, { _opId: opId, _queuedAt: new Date().toISOString() }),
      status: 'WAITING', createdAt: new Date().toISOString(), tries: 0, error: '', result: null
    };
    await PD.store.outboxPut(item);
    await refreshCounts();
    flush();                       // try straight away; harmless if offline
    return item;
  }

  async function flush() {
    if (running || !owner || !PD.api.getToken()) return state;
    running = true; state.sending = true; state.needLogin = false; emit();
    let sent = 0;
    try {
      const items = (await PD.store.outboxAll()).filter((i) => i.owner === owner && i.status === 'WAITING');
      for (const item of items) {
        item.tries++;
        try {
          item.result = await PD.api.call(item.action, item.args);
          item.status = 'SENT'; item.sentAt = new Date().toISOString(); item.error = '';
          sent++;
        } catch (e) {
          if (e.offline) { item.error = 'Not sent yet: no network'; await PD.store.outboxPut(item); break; }
          if (e.expired) { state.needLogin = true; item.error = 'Sign in again to send'; await PD.store.outboxPut(item); break; }
          item.status = 'PROBLEM'; item.error = e.message;
        }
        await PD.store.outboxPut(item);
      }
      if (navigator.onLine) state.lastSync = new Date().toISOString();
      await pruneSent();
    } finally {
      running = false; state.sending = false;
      await refreshCounts();
    }
    if (sent && PD.app && PD.app.afterSync) PD.app.afterSync(sent);
    if (state.needLogin && PD.app && PD.app.signOut) PD.app.signOut('expired');   // items stay; sent after next sign-in
    return state;
  }

  async function pruneSent() {
    const cutoff = Date.now() - KEEP_SENT_DAYS * 86400000;
    for (const i of await PD.store.outboxAll()) {
      if (i.status === 'SENT' && new Date(i.sentAt).getTime() < cutoff) await PD.store.outboxDel(i.opId);
    }
  }

  async function mine() { return (await PD.store.outboxAll()).filter((i) => i.owner === owner).reverse(); }
  async function remove(opId) { await PD.store.outboxDel(opId); return refreshCounts(); }
  async function retry(opId) {
    const i = (await PD.store.outboxAll()).find((x) => x.opId === opId);
    if (i) { i.status = 'WAITING'; i.error = ''; await PD.store.outboxPut(i); await refreshCounts(); flush(); }
  }
  function clearNeedLogin() { state.needLogin = false; emit(); }

  // Automatic tries
  window.addEventListener('online', () => flush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flush(); });
  setInterval(() => { if (navigator.onLine) flush(); }, 60000);

  return { queue, flush, onChange, setOwner, mine, remove, retry, refreshCounts, clearNeedLogin, get state() { return state; } };
})();
