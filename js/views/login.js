/* login.js — Officer sign-in, Office sign-in, Registration. All need the network. */
window.PD = window.PD || {}; PD.views = PD.views || {};

PD.views.login = function (v, mode) {
  const { esc, $, $$, msg } = PD.ui;
  const cfg = PD.app.cfg;
  mode = mode || 'officer';
  v.innerHTML = '<div class="login card"><h2>' + esc(cfg.title || 'RBH Poll Desk') + '</h2>' +
    '<div class="tabs">' + [['officer', 'Officer'], ['office', 'Office'], ['register', 'Register']].map((m) =>
      '<button data-m="' + m[0] + '"' + (mode === m[0] ? ' class="on"' : '') + '>' + m[1] + '</button>').join('') + '</div>' +
    '<div id="lf"></div><div id="lmsg"></div>' +
    (navigator.onLine ? '' : '<div class="msg info">You are offline. Signing in needs the network once; after that officers can work offline.</div>') + '</div>';
  $$('.tabs button', v).forEach((b) => { b.onclick = () => PD.views.login(v, b.getAttribute('data-m')); });
  const lf = $('#lf', v), lm = $('#lmsg', v);
  const fail = (e) => PD.ui.showError(lm, e);

  if (mode === 'office') {
    lf.innerHTML = '<div class="f"><label>Office role</label><select id="orole">' +
      Object.keys(cfg.officeRoles || {}).map((k) => '<option value="' + k + '">' + esc(cfg.officeRoles[k]) + '</option>').join('') + '</select></div>' +
      '<div class="f"><label>Office PIN</label><input id="opin" type="password" inputmode="numeric" autocomplete="off"></div>' +
      '<button class="btn" id="ogo">Sign in</button><p class="muted">Office sign-ins are not kept on this device.</p>';
    $('#ogo').onclick = () => PD.api.call('officeLogin', { role: $('#orole').value, pin: $('#opin').value })
      .then((d) => PD.app.signedIn(d)).catch(fail);
  } else if (mode === 'officer') {
    lf.innerHTML = '<div class="f"><label>Mobile number</label><input id="mob" inputmode="numeric" maxlength="13" autocomplete="tel"></div>' +
      '<div class="f"><label>PIN</label><input id="pin" type="password" inputmode="numeric" autocomplete="off"></div>' +
      '<button class="btn" id="go">Sign in</button><p class="muted">New Sector, Zonal or Booth Level Officer? Use Register.</p>';
    $('#go').onclick = () => PD.api.call('officerLogin', { mobile: $('#mob').value, pin: $('#pin').value })
      .then((d) => PD.app.signedIn(d)).catch(fail);
  } else {
    register(lf, lm);
  }

  function register(lf, lm) {
    lf.innerHTML = '<div class="f"><label>Full name</label><input id="rname"></div>' +
      '<div class="f"><label>Designation</label><input id="rdes" placeholder="e.g. Headmaster, Govt. L.P School"></div>' +
      '<div class="f"><label>Mobile number</label><input id="rmob" inputmode="numeric" maxlength="13"></div>' +
      '<div class="grid2"><div class="f"><label>Role</label><select id="rrole">' + Object.keys(cfg.officerRoles || {}).map((k) => '<option value="' + k + '">' + esc(cfg.officerRoles[k]) + '</option>').join('') + '</select></div>' +
      '<div class="f"><label>Assembly constituency</label><select id="rac">' + PD.ui.acOptions('', 'Choose AC') + '</select></div></div>' +
      '<div id="rarea"></div>' +
      '<div class="grid2"><div class="f"><label>Choose a PIN (4+ digits)</label><input id="rpin" type="password" inputmode="numeric"></div>' +
      '<div class="f"><label>Repeat PIN</label><input id="rpin2" type="password" inputmode="numeric"></div></div>' +
      '<button class="btn" id="rgo">Register</button>';
    let area = null;
    function drawArea() {
      const r = $('#rrole').value, ra = $('#rarea');
      if (!area) { ra.innerHTML = '<p class="muted">Choose your AC to see sectors.</p>'; return; }
      if (r === 'SO') ra.innerHTML = area.sectors.length ? '<div class="f"><label>Sector</label><select id="rsec"><option value="">Choose</option>' + area.sectors.map((s) => '<option value="' + esc(s.no) + '">Sector ' + esc(s.no) + ' (' + s.ps + ' PS)</option>').join('') + '</select></div>' : '<div class="msg info">Sectors for this AC are not set up yet. Please try later.</div>';
      else if (r === 'ZO') ra.innerHTML = area.zones.length ? '<div class="f"><label>Zone</label><select id="rzone"><option value="">Choose</option>' + area.zones.map((z) => '<option>' + esc(z) + '</option>').join('') + '</select></div>' : '<div class="msg info">Zones for this AC are not set up yet. Please try later.</div>';
      else ra.innerHTML = '<div class="f"><label>Polling station</label><select id="rps"><option value="">Choose</option>' + area.stations.map((p) => '<option value="' + esc(p.key) + '">' + esc(p.no + ' – ' + p.name) + '</option>').join('') + '</select></div>';
    }
    $('#rac').onchange = function () { area = null; drawArea(); if (!this.value) return; PD.api.call('sectorsForAc', { ac: this.value }).then((d) => { area = d; drawArea(); }).catch(fail); };
    $('#rrole').onchange = drawArea; drawArea();
    $('#rgo').onclick = () => {
      const val = (id) => { const el = $('#' + id); return el ? el.value : ''; };
      PD.api.call('registerOfficer', { name: val('rname'), designation: val('rdes'), mobile: val('rmob'), role: val('rrole'), ac: val('rac'), sector: val('rsec'), zone: val('rzone'), psKey: val('rps'), pin: val('rpin'), pin2: val('rpin2') })
        .then((d) => { lf.innerHTML = ''; msg(lm, d.message, 'ok'); }).catch(fail);
    };
  }
};
