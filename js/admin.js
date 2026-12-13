// Admin dot (bottom-right). Tap -> enter PIN -> see every stored submission -> Download Excel.
(function () {
  var css = '#adot{position:fixed;right:max(0px,env(safe-area-inset-right));bottom:max(0px,env(safe-area-inset-bottom));width:28px;height:28px;z-index:101;background:none;border:0;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '#adot::after{content:"";position:absolute;right:8px;bottom:8px;width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.3)}' +
    '#adm{position:fixed;inset:0;z-index:300;background:#121212;color:#fff;font-family:Poppins,system-ui,sans-serif;display:none;flex-direction:column}#adm.on{display:flex}' +
    '#adm .ah{display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid #2a2a2a}#adm .ah b{font-weight:500;font-size:17px;flex:1}' +
    '#adm button{font:inherit;color:#fff;background:#2b2b2b;border:1px solid #3a3a3a;border-radius:999px;padding:9px 18px;font-size:14px;cursor:pointer}#adm button.pri{background:#fff;color:#111;border-color:#fff}' +
    '#adm .pin{margin:auto;display:flex;flex-direction:column;gap:12px;width:min(300px,86vw)}#adm input{font:inherit;font-size:16px;color:#fff;background:#1d1d1d;border:1px solid #3a3a3a;border-radius:10px;padding:12px 14px;outline:0}' +
    '#adm .msg{font-size:13px;color:#e08a8a;min-height:18px}#adm .bar{display:flex;gap:10px;align-items:center;padding:12px 18px;flex-wrap:wrap;color:#9a9a9a;font-size:13px}' +
    '#adm .list{flex:1;overflow:auto;padding:0 18px 24px;-webkit-overflow-scrolling:touch}#adm .row{border-bottom:1px solid #262626;padding:12px 0;font-size:14px;line-height:1.5}' +
    '#adm .row .t{color:#9a9a9a;font-size:12px}#adm .row .e{color:#ffb15c}#adm .row .p{color:#bdbdbd;font-size:13px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var dot = document.createElement('button'); dot.id = 'adot'; dot.setAttribute('aria-label', 'Admin'); document.body.appendChild(dot);
  var box = document.createElement('div'); box.id = 'adm';
  box.innerHTML = '<div class="ah"><b>Submissions</b><button id="adx">Close</button></div>' +
    '<div class="pin" id="adpin"><input id="adpw" type="password" placeholder="PIN" autocomplete="off"><button class="pri" id="adgo">Unlock</button><div class="msg" id="admsg"></div></div>' +
    '<div class="bar" id="adbar" style="display:none"><span id="adn"></span><span style="flex:1"></span><button id="adrf">Refresh</button><button class="pri" id="addl">Download Excel</button></div>' +
    '<div class="list" id="adlist" style="display:none"></div>';
  document.body.appendChild(box);
  var $ = function (i) { return document.getElementById(i); }, pin = '', rows = [];

  function ist(ts) { return new Date(Date.parse(ts) + 19800000); }            // wall-clock IST held in a UTC Date
  function dstr(d) { return d.getUTCDate() + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function tstr(d) { return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }

  function show() {
    var l = $('adlist'); l.textContent = '';
    $('adn').textContent = rows.length + ' submission' + (rows.length === 1 ? '' : 's') + ' with an email id';
    rows.slice().reverse().forEach(function (r) {
      var d = ist(r.ts), el = document.createElement('div'); el.className = 'row';
      var a = document.createElement('div'); a.className = 't'; a.textContent = dstr(d) + '  ' + tstr(d) + ' IST';
      var b = document.createElement('div'); b.textContent = (r.org || '-') + '  ·  ' + (r.role || '-');
      var c = document.createElement('div'); c.className = 'e'; c.textContent = r.email;
      var p = document.createElement('div'); p.className = 'p'; p.textContent = r.items.length + ' liked: ' + r.items.map(function (i) { return i.name; }).join(', ');
      [a, b, c, p].forEach(function (x) { el.appendChild(x); }); l.appendChild(el);
    });
  }
  function load() {
    $('admsg').textContent = '';
    return fetch('/api/submissions', { headers: { 'x-admin-pin': pin }, cache: 'no-store' }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j }; });
    }).then(function (x) {
      if (x.s === 401) { $('admsg').textContent = 'Wrong PIN'; return false; }
      if (!x.j.ok) { $('admsg').textContent = x.j.error === 'no-admin-pin' ? 'ADMIN_PIN is not set in Vercel yet' : x.j.error === 'no-storage' ? 'Storage is not connected in Vercel yet' : 'Could not load (' + (x.j.error || x.s) + ')'; return false; }
      rows = (x.j.rows || []).map(function (r) { r.items = r.items || []; return r; });
      $('adpin').style.display = 'none'; $('adbar').style.display = 'flex'; $('adlist').style.display = 'block'; show(); return true;
    }).catch(function () { $('admsg').textContent = 'No connection'; return false; });
  }
  function open() { box.classList.add('on'); if (!pin) { $('adpw').value = ''; setTimeout(function () { $('adpw').focus(); }, 50); } }
  function close() { box.classList.remove('on'); pin = ''; rows = []; $('adpin').style.display = 'flex'; $('adbar').style.display = 'none'; $('adlist').style.display = 'none'; $('admsg').textContent = ''; }
  dot.onclick = open; $('adx').onclick = close;
  $('adgo').onclick = function () { pin = $('adpw').value; if (pin) load().then(function (ok) { if (!ok) pin = ''; }); };
  $('adpw').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('adgo').click(); e.stopPropagation(); });
  $('adrf').onclick = load;

  function loadXlsx(cb) {
    if (window.XLSX) return cb();
    var s = document.createElement('script'); s.src = 'js/xlsx.mini.min.js'; s.onload = cb; s.onerror = function () { $('admsg').textContent = 'Could not load the Excel library'; alert('Could not load the Excel library'); }; document.head.appendChild(s);
  }
  $('addl').onclick = function () {
    if (!rows.length) { alert('No submissions yet'); return; }
    loadXlsx(function () {
      var X = window.XLSX, v = [['Date', 'Time (IST)', 'Organisation', 'Role', 'Email', 'Liked', 'Products', 'Product images']], p = [['Date', 'Time (IST)', 'Organisation', 'Role', 'Email', 'Product', 'Brand', 'Image']];
      rows.forEach(function (r) {
        var d = ist(r.ts), serial = d.getTime() / 86400000 + 25569, day = Math.floor(serial), tm = serial - day;
        v.push([day, tm, r.org, r.role, r.email, r.items.length, r.items.map(function (i) { return i.name; }).join('; '), r.items.map(function (i) { return i.image; }).filter(Boolean).join('; ')]);
        r.items.forEach(function (i) { p.push([day, tm, r.org, r.role, r.email, i.name, i.brand, i.image]); });
      });
      function sheet(a, widths) {
        var ws = X.utils.aoa_to_sheet(a), n = a.length;
        for (var i = 2; i <= n; i++) { var c1 = ws['A' + i], c2 = ws['B' + i]; if (c1) c1.z = 'dd-mmm-yyyy'; if (c2) c2.z = 'hh:mm'; }
        ws['!cols'] = widths.map(function (w) { return { wch: w }; });
        ws['!autofilter'] = { ref: 'A1:' + String.fromCharCode(64 + a[0].length) + n };
        return ws;
      }
      var wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, sheet(v, [13, 11, 26, 22, 32, 7, 60, 60]), 'Visitors');
      X.utils.book_append_sheet(wb, sheet(p, [13, 11, 26, 22, 32, 26, 22, 60]), 'Products');
      var t = new Date(Date.now() + 19800000), name = 'Finder-submissions-' + t.getUTCFullYear() + '-' + ('0' + (t.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + t.getUTCDate()).slice(-2) + '.xlsx';
      X.writeFile(wb, name);
    });
  };
})();
