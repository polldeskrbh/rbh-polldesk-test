/* dashboard.js — totals by AC. Officers see their own area, also offline (saved copy). */
window.PD = window.PD || {}; PD.views = PD.views || {};

PD.views.dashboard = function (v) {
  const { esc, num, tile } = PD.ui;
  const app = PD.app;
  const officer = app.me.kind === 'officer';

  if (officer) {
    if (app.boot && app.boot.dashboard) draw(app.boot.dashboard, app.boot.savedAt);
    else v.innerHTML = navigator.onLine ? '<p class="muted">Loading…</p>' : '<div class="msg info">No saved copy on this phone yet. Open the app once where there is network.</div>';
    return;                                   // app.refreshBoot() redraws when fresh data arrives
  }
  v.innerHTML = '<p class="muted">Loading dashboard…</p>';
  PD.api.call('dashboard').then((d) => draw(d)).catch((e) => app.handle(v, e));

  function draw(d, savedAt) {
    const t = d.total;
    let h = '<div class="tiles">' + tile(t.ps, 'Polling stations') + tile(num(t.electors), 'Electors') +
      tile(t.sector + ' / ' + t.ps, 'PS with sector') + tile(t.so + ' / ' + t.ps, 'PS with approved SO') +
      tile((t.field || 0) + ' / ' + t.ps, 'PS with field GPS reading') +
      (d.officers ? tile(d.officers.PENDING, 'Registrations pending') + tile(d.officers.APPROVED, 'Officers approved') : '') + '</div>';
    h += '<div class="card"><h2>By assembly constituency</h2><div class="wrap"><table class="t"><tr><th>AC</th><th class="num">PS</th><th class="num">Electors</th><th class="num">With sector</th><th class="num">With SO</th><th class="num">Field GPS</th></tr>' +
      d.acs.map((r) => '<tr><td>' + esc(r.ac + '-' + r.name) + '</td><td class="num">' + r.ps + '</td><td class="num">' + num(r.electors) + '</td><td class="num">' + r.sector + '</td><td class="num">' + r.so + '</td><td class="num">' + (r.field || 0) + '</td></tr>').join('') +
      '<tr><th>Total</th><th class="num">' + t.ps + '</th><th class="num">' + num(t.electors) + '</th><th class="num">' + t.sector + '</th><th class="num">' + t.so + '</th><th class="num">' + (t.field || 0) + '</th></tr></table></div></div>';
    if (d.special) {
      h += '<div class="card"><h2>From the CEO database</h2><div class="tiles">' +
        tile(d.special.webcast, 'Web-casting marked') + tile(d.special.p2, 'P-2 polling stations') + tile(d.special.shadow, 'Shadow area') +
        tile(d.special.nonMotorable, 'Non-motorable') + tile(d.special.borderAssam, 'Bordering Assam') +
        Object.keys(d.categories).map((k) => tile(d.categories[k], 'Category ' + k)).join('') + '</div></div>';
    }
    if (officer && !t.ps) h += '<div class="msg info">No polling stations are linked to you yet. The Election Office assigns them when your sector/zone is set.</div>';
    h += '<p class="muted">' + (savedAt ? 'Saved copy from ' + esc(PD.ui.when(savedAt)) + (navigator.onLine ? '' : ' (offline)') : 'As on ' + esc(d.today)) + '</p>';
    v.innerHTML = h;
  }
};
