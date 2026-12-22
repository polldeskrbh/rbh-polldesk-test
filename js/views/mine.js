/*
 * mine.js — an officer's own polling stations, from the copy saved on the phone.
 * Works with no network. "Take field reading" records the GPS position at the PS,
 * the network found there and a note; it goes to the outbox and is sent later.
 */
window.PD = window.PD || {}; PD.views = PD.views || {};

PD.views.mine = async function (v) {
  const { esc, num, $, $$, when } = PD.ui;
  const app = PD.app;
  const stations = (app.boot && app.boot.stations) || [];
  if (!app.boot) { v.innerHTML = navigator.onLine ? '<p class="muted">Loading…</p>' : '<div class="msg info">No saved copy on this phone yet. Open the app once where there is network.</div>'; return; }
  if (!stations.length) { v.innerHTML = '<div class="msg info">No polling stations are linked to you yet.</div>'; return; }

  // Readings still on the phone, by PS
  const pending = {};
  (await PD.sync.mine()).filter((i) => i.action === 'fieldUpdate' && i.status !== 'SENT')
    .forEach((i) => { pending[i.meta.key] = i; });

  v.innerHTML = '<p class="muted">Saved copy from ' + esc(when(app.boot.savedAt)) + '. Tap a PS to see it or take a field reading.</p>' +
    '<div class="card wrap"><table class="t"><tr><th>PS</th><th>Name / building</th><th class="num">Electors</th><th>Field reading</th></tr>' +
    stations.map((p) => {
      const pend = pending[p.PS_Key];
      const status = pend ? PD.ui.statusPill(pend.status) + ' <span class="muted">on phone</span>'
        : (p.SO_Reading_At ? '<span class="pill ok">Sent</span> <span class="muted">' + esc(String(p.SO_Reading_At).slice(0, 10)) + '</span>' : '<span class="muted">—</span>');
      return '<tr class="click" data-key="' + esc(p.PS_Key) + '"><td>' + esc(p.AC_No + '-' + p.PS_No) + '</td><td><b>' + esc(p.PS_Name) + '</b><br><span class="muted">' + esc(p.Building) + '</span></td><td class="num">' + num(p.Electors_Total) + '</td><td>' + status + '</td></tr>';
    }).join('') + '</table></div>';
  $$('tr.click', v).forEach((tr) => { tr.onclick = () => detail(stations.find((p) => p.PS_Key === tr.getAttribute('data-key')), pending[tr.getAttribute('data-key')]); });

  function detail(p, pend) {
    const rows = [['AC', PD.ui.acName(p.AC_No)], ['PS no.', p.PS_No], ['Building', p.Building], ['Electors', num(p.Electors_Total)],
      ['Zone / Sector', (p.Zone_No || '—') + ' / ' + (p.Sector_No || '—')], ['Motorable', PD.ui.yn(p.Motorable)], ['Distance (km)', p.Distance_HQ_Km],
      ['Mobile networks (CEO)', p.Mobile_Networks], ['Shadow area', PD.ui.yn(p.Shadow_Area)],
      ['GPS (CEO database)', p.Lat && p.Lng ? p.Lat + ', ' + p.Lng : '—'],
      ['Last field reading', p.SO_Lat ? p.SO_Lat + ', ' + p.SO_Lng + ' (±' + (p.SO_Accuracy_M || '?') + ' m) · ' + (p.SO_Network || '') + ' · ' + String(p.SO_Reading_At || '').slice(0, 16) : '—']];
    if (pend) rows.push(['Saved on phone', pend.args.lat.toFixed(6) + ', ' + pend.args.lng.toFixed(6) + ' · ' + pend.status + (pend.error ? ' · ' + pend.error : '')]);
    const d = PD.ui.dialog('<h3>' + esc(p.PS_No + ' – ' + p.PS_Name) + '</h3><div class="kv">' +
      rows.map((r) => '<div>' + esc(r[0]) + '</div><div>' + esc(r[1] === '' || r[1] === undefined ? '—' : r[1]) + '</div>').join('') + '</div>' +
      '<hr><h3>Take field reading</h3><p class="muted">Stand at the polling station building. GPS works without mobile network.</p>' +
      '<button class="btn" id="gps">Get my position</button> <span id="gpsout" class="muted"></span>' +
      '<div class="f" style="margin-top:10px"><label>Mobile network at the PS</label><div class="choice">' +
      ['No signal', 'Weak', 'Good'].map((s, i) => '<label><input type="radio" name="sig" value="' + s + '"' + (i === 0 ? ' checked' : '') + '> ' + s + '</label>').join('') +
      '</div><div class="choice">' + ['Airtel', 'Jio', 'BSNL', 'Vi'].map((s) => '<label><input type="checkbox" name="op" value="' + s + '"> ' + s + '</label>').join('') + '</div></div>' +
      '<div class="f"><label>Note (optional)</label><input id="note" maxlength="300" placeholder="e.g. signal only near the church, 200 m uphill"></div>' +
      '<div id="rm"></div><button class="btn" id="save" disabled>Save reading</button> <button class="btn lt" data-close>Close</button>');

    let best = null, watch = null;
    const stop = () => { if (watch !== null) { navigator.geolocation.clearWatch(watch); watch = null; } };
    d.addEventListener('click', (e) => { if (e.target === d || e.target.hasAttribute('data-close')) stop(); });
    $('#gps', d).onclick = () => {
      if (!navigator.geolocation) return PD.ui.msg($('#rm', d), 'This phone/browser cannot give a GPS position.');
      $('#gpsout', d).textContent = 'Finding position… (can take up to a minute outdoors)';
      stop();
      watch = navigator.geolocation.watchPosition((pos) => {
        if (!best || pos.coords.accuracy < best.coords.accuracy) best = pos;
        $('#gpsout', d).textContent = best.coords.latitude.toFixed(6) + ', ' + best.coords.longitude.toFixed(6) + ' · accuracy ±' + Math.round(best.coords.accuracy) + ' m' + (best.coords.accuracy <= 20 ? ' ✓' : ' (wait for a smaller number if you can)');
        $('#save', d).disabled = false;
        if (best.coords.accuracy <= 10) stop();
      }, (err) => { PD.ui.msg($('#rm', d), err.code === 1 ? 'Location permission is off. Allow location for this app in the phone settings.' : 'Could not get a GPS position: ' + err.message); },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 60000 });
      setTimeout(stop, 90000);
    };
    $('#save', d).onclick = async () => {
      if (!best) return;
      stop();
      const sig = ($('input[name=sig]:checked', d) || {}).value || '';
      const ops = $$('input[name=op]:checked', d).map((x) => x.value);
      const args = { key: p.PS_Key, lat: best.coords.latitude, lng: best.coords.longitude, accuracy: Math.round(best.coords.accuracy),
        network: sig + (ops.length ? ': ' + ops.join(', ') : ''), note: $('#note', d).value.trim(), recordedAt: new Date(best.timestamp).toISOString() };
      try {
        await PD.sync.queue('fieldUpdate', args, 'Field reading – PS ' + p.AC_No + '-' + p.PS_No + ' ' + p.PS_Name, { key: p.PS_Key });
        PD.ui.msg($('#rm', d), navigator.onLine ? 'Saved. Sending now…' : 'Saved on this phone. It will be sent automatically when there is network.', 'ok');
        $('#save', d).disabled = true;
        PD.views.mine(v);
      } catch (e) { PD.ui.msg($('#rm', d), e.message); }
    };
  }
};
