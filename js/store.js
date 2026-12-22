/*
 * store.js — what the phone keeps when offline, in the browser's IndexedDB.
 *   kv      : small items — app settings from the server, the officer's sign-in,
 *             the officer's own polling stations (never office data)
 *   outbox  : changes waiting to be sent (one row per change)
 */
window.PD = window.PD || {};

PD.store = (function () {
  const DB_NAME = 'rbh-polldesk', DB_VERSION = 1;
  let dbp = null;

  function db() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
        if (!d.objectStoreNames.contains('outbox')) d.createObjectStore('outbox', { keyPath: 'opId' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }

  /** Runs a write and waits until it is safely stored. */
  function tx(store, mode, fn) {
    return db().then((d) => new Promise((resolve, reject) => {
      const t = d.transaction(store, mode);
      fn(t.objectStore(store));
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    }));
  }
  const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  return {
    get: (key) => db().then((d) => reqP(d.transaction('kv').objectStore('kv').get(key))),
    set: (key, val) => tx('kv', 'readwrite', (s) => { s.put(val, key); }),
    del: (key) => tx('kv', 'readwrite', (s) => { s.delete(key); }),
    outboxAll: () => db().then((d) => reqP(d.transaction('outbox').objectStore('outbox').getAll()))
      .then((rows) => rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt))),
    outboxPut: (item) => tx('outbox', 'readwrite', (s) => { s.put(item); }),
    outboxDel: (opId) => tx('outbox', 'readwrite', (s) => { s.delete(opId); })
  };
})();
