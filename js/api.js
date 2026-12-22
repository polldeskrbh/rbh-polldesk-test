/*
 * api.js — the ONLY place that talks to Google.
 * PD.api.call('dashboard', {...}) sends { action, token, args } to the Apps Script
 * web app and returns its data, or throws an error that says why:
 *   err.offline  — no network (or too weak to get an answer)
 *   err.expired  — sign-in has ended; sign in again
 */
window.PD = window.PD || {};

PD.api = (function () {
  let token = null;
  const TIMEOUT_MS = 30000;

  function setToken(t) { token = t || null; }
  function getToken() { return token; }

  function fail(message, extra) { const e = new Error(message); Object.assign(e, extra || {}); return e; }

  async function call(action, args) {
    if (!navigator.onLine) throw fail('No network here. Saved work stays on this phone.', { offline: true });
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    let res;
    try {
      res = await fetch(PD_CONFIG.SCRIPT_URL, {
        method: 'POST',
        // text/plain keeps this a "simple" request, so Apps Script can answer it from another site.
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: action, token: token, args: args || {} }),
        redirect: 'follow',
        signal: ctrl.signal
      });
    } catch (e) {
      throw fail('Could not reach the server (weak or no signal). Try again when the network is better.', { offline: true });
    } finally { clearTimeout(timer); }
    let body;
    try { body = await res.json(); }
    catch (e) { throw fail('The server sent an unexpected reply. Check SCRIPT_URL in config.js.', { offline: !res.ok }); }
    if (body && body.ok) return body.data;
    throw fail(body && body.error || 'Unknown error', { expired: !!(body && body.expired) });
  }

  return { call: call, setToken: setToken, getToken: getToken };
})();
