/* ui.js — small display helpers shared by all screens. */
window.PD = window.PD || {};

PD.ui = (function () {
  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const num = (n) => Number(n || 0).toLocaleString('en-IN');
  const yn = (v) => (v === '' || v === null || v === undefined ? '—' : (Number(v) === 1 ? 'Yes' : 'No'));

  function msg(el, text, kind) { el.innerHTML = text ? '<div class="msg ' + (kind || 'err') + '">' + esc(text) + '</div>' : ''; }
  function tile(n, label) { return '<div class="tile"><b>' + esc(n) + '</b><span>' + esc(label) + '</span></div>'; }
  function statusPill(s) {
    const k = { APPROVED: 'ok', SENT: 'ok', PENDING: 'warn', WAITING: 'warn', REJECTED: 'bad', DISABLED: 'bad', PROBLEM: 'bad' }[s] || '';
    return '<span class="pill ' + k + '">' + esc(s) + '</span>';
  }
  function acName(no) { const a = (PD.app.cfg.acs || []).find((x) => String(x.no) === String(no)); return a ? a.no + '-' + a.name : no; }
  function acOptions(sel, blank) {
    return (blank ? '<option value="">' + esc(blank) + '</option>' : '') + (PD.app.cfg.acs || []).map((a) =>
      '<option value="' + a.no + '"' + (String(sel) === String(a.no) ? ' selected' : '') + '>' + esc(a.no + '-' + a.name) + '</option>').join('');
  }
  function dialog(html) {
    const o = document.createElement('div'); o.className = 'overlay';
    o.innerHTML = '<div class="dlg">' + html + '</div>';
    o.addEventListener('click', (e) => { if (e.target === o || e.target.hasAttribute('data-close')) o.remove(); });
    document.body.appendChild(o); return o;
  }
  function when(iso) {
    if (!iso) return '';
    const d = new Date(iso); const p = (n) => String(n).padStart(2, '0');
    return p(d.getDate()) + '-' + p(d.getMonth() + 1) + '-' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  /** Shows the error; offline errors are shown as information, not as a fault. */
  function showError(el, e) { msg(el, e.message, e.offline ? 'info' : 'err'); }

  return { esc, $, $$, num, yn, msg, tile, statusPill, acName, acOptions, dialog, when, showError };
})();
