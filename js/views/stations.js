/* stations.js — all polling stations (office roles; needs the network). */
window.PD = window.PD || {}; PD.views = PD.views || {};

PD.views.stations = function (v) {
  const { esc, num, $, $$, msg, yn } = PD.ui;
  const app = PD.app, f = app.filters;
  const canEdit = ['ADMIN', 'OFFICE'].indexOf(app.me.role) >= 0;
  let rows = [];
  v.innerHTML = '<div class="bar"><select id="fac">' + PD.ui.acOptions(f.ac, 'All ACs') + '</select><input id="fq" placeholder="Search PS name, building, sector…" value="' + esc(f.q) + '"><span class="muted" id="fcount"></span></div><div class="card wrap" id="pst"><p class="muted">Loading…</p></div>';

  function load() { PD.api.call('psList', { ac: f.ac }).then((r) => { rows = r; draw(); }).catch((e) => app.handle($('#pst'), e)); }
  function draw() {
    const q = f.q.toLowerCase();
    const list = rows.filter((p) => !q || [p.PS_Name, p.Building, p.Sector_No, p.Zone_No, p.SO_Name, p.Village_Town].join(' ').toLowerCase().indexOf(q) >= 0);
    $('#fcount').textContent = list.length + ' PS';
    $('#pst').innerHTML = '<table class="t"><tr><th>AC</th><th>PS</th><th>Name / building</th><th class="num">Electors</th><th>Zone</th><th>Sector</th><th>Sector Officer</th><th>Field GPS</th></tr>' +
      list.map((p) => '<tr class="click" data-key="' + esc(p.PS_Key) + '"><td>' + esc(p.AC_No) + '</td><td>' + esc(p.PS_No) + '</td><td><b>' + esc(p.PS_Name) + '</b><br><span class="muted">' + esc(p.Building) + '</span></td><td class="num">' + num(p.Electors_Total) + '</td><td>' + esc(p.Zone_No || '—') + '</td><td>' + esc(p.Sector_No || '—') + '</td><td>' + esc(p.SO_Name || '—') + '</td><td>' + (p.SO_Lat ? '<span class="pill ok">Yes</span>' : '—') + '</td></tr>').join('') + '</table>';
    $$('#pst tr.click').forEach((tr) => { tr.onclick = () => detail(tr.getAttribute('data-key')); });
  }
  $('#fac').onchange = function () { f.ac = this.value; load(); };
  $('#fq').oninput = function () { f.q = this.value; draw(); };
  load();

  function detail(key) {
    PD.api.call('psGet', { key: key }).then((p) => {
      const rows = [['AC', PD.ui.acName(p.AC_No)], ['PS no.', p.PS_No], ['Name', p.PS_Name], ['Building', p.Building], ['Village/Town', p.Village_Town === 'T' ? 'Town' : p.Village_Town === 'V' ? 'Village' : p.Village_Town],
        ['Building type', p.Building_Type], ['Electors (M/F/TG)', [p.Electors_M, p.Electors_F, p.Electors_TG].join(' / ') + ' = ' + num(p.Electors_Total)], ['Category', p.PS_Category],
        ['Zone / Sector', (p.Zone_No || '—') + ' / ' + (p.Sector_No || '—')], ['Zonal Officer', p.ZO_Name || '—'], ['Sector Officer', p.SO_Name || '—'],
        ['Motorable', yn(p.Motorable)], ['Distance (km)', p.Distance_HQ_Km], ['Mobile networks', p.Mobile_Networks], ['Shadow area', yn(p.Shadow_Area)], ['Ground floor', yn(p.Ground_Floor)],
        ['Bordering Assam', yn(p.Border_Assam)], ['Web-casting', yn(p.Webcast)], ['P-2 PS', yn(p.P2_PS)], ['GPS (CEO database)', p.Lat && p.Lng ? p.Lat + ', ' + p.Lng : '—'],
        ['Field reading', p.SO_Lat ? p.SO_Lat + ', ' + p.SO_Lng + ' (±' + (p.SO_Accuracy_M || '?') + ' m) · ' + (p.SO_Network || '') + ' · ' + (p.SO_Reading_By || '') + ' · ' + (p.SO_Reading_At || '') : '—']];
      if (p.Sensitivity !== undefined) rows.push(['Sensitivity (CEO DB)', p.Sensitivity]);
      if (p.BLO_Name !== undefined) rows.push(['BLO', (p.BLO_Name || '—') + (p.BLO_Mobile ? ' · ' + p.BLO_Mobile : '')]);
      let h = '<h3>' + esc(p.PS_No + ' – ' + p.PS_Name) + '</h3><div class="kv">' + rows.map((r) => '<div>' + esc(r[0]) + '</div><div>' + esc(r[1] === '' || r[1] === undefined ? '—' : r[1]) + '</div>').join('') + '</div>';
      if (canEdit) {
        const fld = (k, label) => '<div class="f"><label>' + label + '</label><input data-k="' + k + '" value="' + esc(p[k]) + '"></div>';
        h += '<hr><h3>Edit (office)</h3><div class="grid2">' + fld('Zone_No', 'Zone') + fld('Sector_No', 'Sector') + fld('BLO_Name', 'BLO name') + fld('BLO_Mobile', 'BLO mobile') + fld('Lat', 'Latitude') + fld('Lng', 'Longitude') + '</div>' +
          fld('Building', 'Building') + fld('Remarks', 'Remarks') + '<div id="pm"></div><button class="btn" id="psave">Save</button> ';
      }
      h += '<button class="btn lt" data-close>Close</button>';
      const d = PD.ui.dialog(h);
      const sv = $('#psave', d);
      if (sv) sv.onclick = () => {
        const data = {}; $$('[data-k]', d).forEach((i) => { data[i.getAttribute('data-k')] = i.value; });
        PD.api.call('psSave', { key: key, data: data }).then((r) => { msg($('#pm', d), r.changed ? 'Saved.' : 'No changes.', 'ok'); if (r.changed) load(); }).catch((e) => app.handle($('#pm', d), e));
      };
    }).catch((e) => app.handle($('#pst'), e));
  }
};
