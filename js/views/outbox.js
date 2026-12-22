/* outbox.js — what is saved on this phone and whether it has been sent. */
window.PD = window.PD || {}; PD.views = PD.views || {};

PD.views.outbox = async function (v) {
  const { esc, $$, when, statusPill } = PD.ui;
  const items = await PD.sync.mine();
  const s = PD.sync.state;
  v.innerHTML = '<div class="bar"><button class="btn" id="obsend"' + (navigator.onLine && s.waiting ? '' : ' disabled') + '>Send now</button>' +
    '<span class="muted">' + (s.lastSync ? 'Last try ' + esc(when(s.lastSync)) : '') + '</span></div>' +
    (items.length ? '<div class="card wrap"><table class="t"><tr><th>Saved</th><th>What</th><th>Status</th><th></th></tr>' +
      items.map((i) => '<tr><td>' + esc(when(i.createdAt)) + '</td><td>' + esc(i.label) +
        (i.error ? '<br><span class="muted">' + esc(i.error) + '</span>' : '') +
        (i.status === 'SENT' && i.result && i.result.applied === false ? '<br><span class="muted">A newer reading was already on the server; this one is kept in the log.</span>' : '') +
        (i.status === 'SENT' && i.result && i.result.distanceFromCeoM !== null && i.result.distanceFromCeoM !== undefined ? '<br><span class="muted">' + esc(i.result.distanceFromCeoM) + ' m from the CEO database point</span>' : '') +
        '</td><td>' + statusPill(i.status) + (i.sentAt ? '<br><span class="muted">' + esc(when(i.sentAt)) + '</span>' : '') + '</td><td>' +
        (i.status === 'PROBLEM' ? '<button class="btn sm lt" data-retry="' + esc(i.opId) + '">Try again</button> <button class="btn sm bad" data-del="' + esc(i.opId) + '">Delete</button>' : '') +
        '</td></tr>').join('') + '</table></div>'
      : '<div class="msg info">Nothing saved on this phone yet.</div>') +
    '<p class="muted">Sent items are listed here for 7 days. Items still waiting stay on this phone until they are sent, even if you close the app.</p>';
  const send = v.querySelector('#obsend');
  if (send) send.onclick = async () => { await PD.sync.flush(); PD.views.outbox(v); };
  $$('[data-retry]', v).forEach((b) => { b.onclick = async () => { await PD.sync.retry(b.getAttribute('data-retry')); PD.views.outbox(v); }; });
  $$('[data-del]', v).forEach((b) => { b.onclick = async () => { if (confirm('Delete this item from the phone? It will not be sent.')) { await PD.sync.remove(b.getAttribute('data-del')); PD.views.outbox(v); } }; });
};
