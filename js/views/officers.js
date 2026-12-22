/* officers.js — registrations and approved officers (Admin, Election Office, Observer). */
window.PD = window.PD || {}; PD.views = PD.views || {};

PD.views.officers = function (v) {
  const { esc, $, $$, msg, statusPill } = PD.ui;
  const app = PD.app, f = app.filters, role = app.me.role;
  const canEdit = ['ADMIN', 'OFFICE'].indexOf(role) >= 0;
  let list = [];
  v.innerHTML = '<div class="bar"><select id="ost"><option value="">All statuses</option>' + ['PENDING', 'APPROVED', 'DISABLED', 'REJECTED'].map((s) => '<option' + (f.status === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select><select id="oac">' + PD.ui.acOptions(f.ac, 'All ACs') + '</select><span class="muted" id="ocount"></span></div><div id="omsg"></div><div class="card wrap" id="otab"><p class="muted">Loading…</p></div>';
  const om = $('#omsg');

  function load() {
    PD.api.call('officerList', { status: f.status, ac: f.ac }).then((rows) => {
      list = rows;
      $('#ocount').textContent = rows.length + ' officers';
      $('#otab').innerHTML = rows.length ? '<table class="t"><tr><th>Name</th><th>Role</th><th>AC</th><th>Zone / Sector / PS</th><th>Mobile</th><th>Status</th><th class="num">PS</th><th></th></tr>' +
        rows.map((o) => {
          let acts = '';
          if (canEdit && o.Status === 'PENDING') acts = '<button class="btn sm" data-a="approve" data-id="' + esc(o.Officer_ID) + '">Approve</button> <button class="btn sm bad" data-a="reject" data-id="' + esc(o.Officer_ID) + '">Reject</button>';
          else if (canEdit && o.Status === 'APPROVED') acts = '<button class="btn sm lt" data-a="pin" data-id="' + esc(o.Officer_ID) + '">Reset PIN</button> <button class="btn sm lt" data-a="disable" data-id="' + esc(o.Officer_ID) + '">Disable</button>';
          if (role === 'ADMIN') acts += ' <button class="btn sm lt" data-a="edit" data-id="' + esc(o.Officer_ID) + '">Edit</button>';
          return '<tr><td><b>' + esc(o.Name) + '</b><br><span class="muted">' + esc(o.Designation) + '</span>' + (o.Conflict ? '<br><span class="pill warn">Area held by ' + esc(o.Conflict.name) + '</span>' : '') + '</td><td>' + esc(o.Role) + '</td><td>' + esc(o.AC_No) + '</td><td>' + esc([o.Zone_No, o.Sector_No, o.PS_Key].filter(String).join(' / ') || '—') + '</td><td>' + esc(o.Mobile) + '</td><td>' + statusPill(o.Status) + '</td><td class="num">' + o.PS_Count + '</td><td>' + acts + '</td></tr>';
        }).join('') + '</table>' : '<p class="muted">No officers.</p>';
      $$('#otab [data-a]').forEach((b) => { b.onclick = () => act(b.getAttribute('data-a'), b.getAttribute('data-id')); });
    }).catch((e) => app.handle(om, e));
  }

  function act(a, id) {
    const err = (e) => app.handle(om, e);
    if (a === 'approve') {
      const go = (confirmMove) => PD.api.call('officerApprove', { id: id, confirmMove: confirmMove }).then((r) => {
        if (r.needConfirm) { if (confirm(r.message + '\n\nApprove and move?')) go(true); return; }
        msg(om, r.message, 'ok'); load();
      }).catch(err);
      go(false);
    } else if (a === 'reject' || a === 'disable') {
      const reason = prompt(a === 'reject' ? 'Reason for rejecting (optional):' : 'Reason for disabling (optional):', '');
      if (reason === null) return;
      PD.api.call('officerReject', { id: id, reason: reason, disable: a === 'disable' }).then((r) => { msg(om, r.message, 'ok'); load(); }).catch(err);
    } else if (a === 'pin') {
      if (!confirm('Give this officer a new temporary PIN? Their phone will need to sign in again.')) return;
      PD.api.call('officerResetPin', { id: id }).then((r) => { PD.ui.dialog('<h3>New PIN: ' + esc(r.pin) + '</h3><p>' + esc(r.message) + '</p><button class="btn" data-close>Done</button>'); }).catch(err);
    } else if (a === 'edit') {
      edit(list.find((x) => x.Officer_ID === id));
    }
  }

  function edit(o) {
    if (!o) return;
    const cfg = PD.app.cfg;
    const fld = (k, label) => '<div class="f"><label>' + label + '</label><input data-k="' + k + '" value="' + esc(o[k]) + '"></div>';
    const d = PD.ui.dialog('<h3>Edit officer</h3><div class="grid2">' + fld('Name', 'Name') + fld('Designation', 'Designation') + fld('Mobile', 'Mobile') +
      '<div class="f"><label>Role</label><select data-k="Role">' + Object.keys(cfg.officerRoles).map((k) => '<option value="' + k + '"' + (o.Role === k ? ' selected' : '') + '>' + esc(cfg.officerRoles[k]) + '</option>').join('') + '</select></div>' +
      '<div class="f"><label>AC</label><select data-k="AC_No">' + PD.ui.acOptions(o.AC_No) + '</select></div>' + fld('Zone_No', 'Zone') + fld('Sector_No', 'Sector') + fld('PS_Key', 'PS key (BLO, e.g. 9-12)') +
      '</div><div id="em"></div><button class="btn" id="esave">Save</button> <button class="btn lt" data-close>Close</button>');
    $('#esave', d).onclick = () => {
      const data = {}; $$('[data-k]', d).forEach((i) => { data[i.getAttribute('data-k')] = i.value; });
      PD.api.call('officerSave', { id: o.Officer_ID, data: data }).then((r) => { msg($('#em', d), r.changed ? 'Saved.' : 'No changes.', 'ok'); if (r.changed) load(); }).catch((e) => app.handle($('#em', d), e));
    };
  }

  $('#ost').onchange = function () { f.status = this.value; load(); };
  $('#oac').onchange = function () { f.ac = this.value; load(); };
  load();
};
