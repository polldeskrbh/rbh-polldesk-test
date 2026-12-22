/* audit.js — who did what and when (Admin only). */
window.PD = window.PD || {}; PD.views = PD.views || {};

PD.views.audit = function (v) {
  const { esc } = PD.ui;
  v.innerHTML = '<p class="muted">Loading…</p>';
  PD.api.call('auditList').then((rows) => {
    v.innerHTML = '<div class="card wrap"><table class="t"><tr><th>Time</th><th>Who</th><th>Role</th><th>Action</th><th>Target</th><th>Details</th></tr>' +
      rows.map((r) => '<tr><td>' + esc(r.Time) + '</td><td>' + esc(r.Who) + '</td><td>' + esc(r.Role) + '</td><td>' + esc(r.Action) + '</td><td>' + esc(r.Target) + '</td><td>' + esc(r.Details) + '</td></tr>').join('') + '</table></div>';
  }).catch((e) => PD.app.handle(v, e));
};
