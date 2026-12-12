/**
 * panel.js — Kerangka panel internal: masuk (1 panggilan: login + boot + dashboard lewat _sesudah),
 * sidebar menu sesuai peran, router, dan komponen bersama (tabel, form, laci detail, KPI, unggah foto).
 */
var BOOT = null;
function saya() { return (BOOT && BOOT.me) || {}; }
function peran() { return saya().peran || ''; }
function adalah() { var p = peran(); return Array.prototype.some.call(arguments, function (x) { return x === p; }); }
function bolehModal() { return !!saya().modal; }
function urlToko() { var u = (BOOT && BOOT.toko && BOOT.toko.app_url) || location.href.replace(/admin\.html.*$/, ''); return u.replace(/\/?#.*$/, '').replace(/\/?$/, '/'); }
function linkInvoice(id, sig) { return 'index.html#/invoice/' + id + '.' + sig; }
function waUrl(hp, teks) { var s = hp08(hp); return 'https://wa.me/' + (s ? '62' + s.slice(1) : '') + (teks ? '?text=' + encodeURIComponent(teks) : ''); }
function tglInput(s) { return s ? String(s).slice(0, 10) : ''; }
function tglJamInput(s) { return s ? String(s).slice(0, 16).replace(' ', 'T') : ''; }
function dariJamInput(s) { return s ? String(s).replace('T', ' ').slice(0, 16) : ''; }

// ---------------- Komponen ----------------
function KH(judul, sub, kanan) { return '<div class="kepala-hal"><div><h2>' + esc(judul) + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (kanan ? '<div class="baris wrap">' + kanan + '</div>' : '') + '</div>'; }
function tabPil(daftar, aktif) { return '<div class="tab-pil">' + daftar.map(function (t) { return '<button data-tab="' + esc(t[0]) + '" class="' + (t[0] === aktif ? 'aktif' : '') + '">' + esc(t[1]) + (t[2] != null ? ' <b>' + t[2] + '</b>' : '') + '</button>'; }).join('') + '</div>'; }
function kpi(label, nilai, sub, ik, ekstra) {
  return '<div class="kpi"><div class="kpi-label"><span>' + esc(label) + '</span>' + (ik ? '<span class="ik-bulat">' + ikon(ik, 's') + '</span>' : '') + '</div><div class="kpi-nilai">' + nilai + '</div>' + (sub || ekstra ? '<div class="kpi-sub"><span>' + (sub || '') + '</span>' + (ekstra || '') + '</div>' : '') + '</div>';
}
function ubahPersen(v) { if (v === null || v === undefined || !isFinite(v)) return ''; return '<span class="' + (v >= 0 ? 'naik' : 'turun') + '">' + (v >= 0 ? '▲ ' : '▼ ') + Math.abs(v).toFixed(1).replace('.', ',') + '%</span> vs bulan lalu'; }
function fotoKecil(src) { return '<div class="foto-kecil">' + (src ? '<img src="' + esc(gambar(src, 200)) + '" alt="" loading="lazy" onerror="this.remove()">' : ikon('shirt')) + '</div>'; }
/** kolom: [{l, k, f(baris)→html, x(baris)→mentah, rp, kanan, lebar}] */
function tabel(kolom, baris, o) {
  o = o || {};
  if (!baris.length) return '<div class="kartu">' + kosong((o.kosong || [])[0] || 'Belum ada data', (o.kosong || [])[1] || '', (o.kosong || [])[2] || 'package') + '</div>';
  return '<div class="kartu" style="padding:0"><div class="tabel-wrap"><table class="tabel"><thead><tr>' + (o.pilih ? '<th style="width:36px"><input type="checkbox" data-pilih-semua aria-label="Pilih semua"></th>' : '') +
    kolom.map(function (c) { return '<th' + (c.rp || c.kanan ? ' class="kanan"' : '') + (c.lebar ? ' style="width:' + c.lebar + '"' : '') + '>' + esc(c.l) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    baris.map(function (b) {
      return '<tr' + (o.id ? ' data-id="' + esc(b[o.id]) + '"' : '') + '>' + (o.pilih ? '<td><input type="checkbox" data-pilih="' + esc(b[o.id]) + '" aria-label="Pilih"></td>' : '') +
        kolom.map(function (c) { var v = c.k ? b[c.k] : ''; return '<td' + (c.rp || c.kanan ? ' class="kanan"' : '') + '>' + (c.f ? c.f(b) : c.rp ? rp(v) : esc(v === undefined || v === null || v === '' ? '-' : v)) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody>' + (o.kaki || '') + '</table></div></div>';
}
function terpilih(el) { return $$('[data-pilih]:checked', el).map(function (c) { return c.getAttribute('data-pilih'); }); }
document.addEventListener('change', function (e) { if (e.target.matches && e.target.matches('[data-pilih-semua]')) { var t = e.target.closest('table'); $$('[data-pilih]', t).forEach(function (c) { c.checked = e.target.checked; c.closest('tr').classList.toggle('dipilih', c.checked); }); } else if (e.target.matches && e.target.matches('[data-pilih]')) e.target.closest('tr').classList.toggle('dipilih', e.target.checked); });

// ---------------- Form ----------------
/** field: {n, l, t:'text|num|rp|select|textarea|date|datetime|cek|email|hp|seksi|html|warna', opsi, wajib, bantu, penuh, ph, baris, attr, html} */
function formHtml(fields, d) {
  d = d || {};
  return '<div class="form-grid">' + fields.map(function (f) {
    if (f.t === 'seksi') return '<div class="seksi-form">' + esc(f.l) + '</div>';
    if (f.t === 'html') return '<div class="' + (f.penuh !== false ? 'penuh' : '') + '">' + f.html + '</div>';
    var v = d[f.n] !== undefined && d[f.n] !== null ? d[f.n] : (f.awal !== undefined ? f.awal : ''), inp;
    var at = ' name="' + f.n + '"' + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + (f.attr || '');
    if (f.t === 'select') inp = '<select class="inp"' + at + '>' + (f.kosong ? '<option value="">' + esc(f.kosong) + '</option>' : '') + (f.opsi || []).map(function (o) { var ov = Array.isArray(o) ? o[0] : o, ol = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(ov) + '"' + (String(ov) === String(v) ? ' selected' : '') + '>' + esc(ol) + '</option>'; }).join('') + '</select>';
    else if (f.t === 'textarea') inp = '<textarea class="inp" rows="' + (f.baris || 3) + '"' + at + '>' + esc(v) + '</textarea>';
    else if (f.t === 'cek') return '<div class="fld ' + (f.penuh ? 'penuh' : '') + '"><label class="cek"><input type="checkbox"' + at + (v === true || v === 'Ya' ? ' checked' : '') + '><span>' + esc(f.l) + '</span></label>' + (f.bantu ? '<span class="bantu">' + f.bantu + '</span>' : '') + '</div>';
    else if (f.t === 'rp' || f.t === 'num') inp = '<input class="inp" inputmode="numeric" data-num' + (f.t === 'rp' ? ' data-rp' : '') + at + ' value="' + esc(v === '' ? '' : f.t === 'rp' ? angka(v) : v) + '">';
    else inp = '<input class="inp" type="' + ({ date: 'date', datetime: 'datetime-local', email: 'email', hp: 'tel', warna: 'color' }[f.t] || 'text') + '"' + at + ' value="' + esc(f.t === 'date' ? tglInput(v) : f.t === 'datetime' ? tglJamInput(v) : v) + '">';
    return '<div class="fld ' + (f.penuh ? 'penuh' : '') + '"><label>' + esc(f.l) + (f.wajib ? ' <span class="wajib">*</span>' : '') + '</label>' + inp + (f.bantu ? '<span class="bantu">' + f.bantu + '</span>' : '') + '</div>';
  }).join('') + '</div>';
}
document.addEventListener('input', function (e) { if (e.target.matches && e.target.matches('[data-rp]')) { var n = e.target.value.replace(/\D/g, ''); e.target.value = n ? angka(n) : ''; } });
function bacaForm(el, fields) {
  var d = ambilForm(el);
  (fields || []).forEach(function (f) { if (f.t === 'datetime' && d[f.n]) d[f.n] = dariJamInput(d[f.n]); });
  return d;
}
function cekWajib(el, fields, d) {
  for (var i = 0; i < fields.length; i++) { var f = fields[i]; if (f.wajib && (d[f.n] === '' || d[f.n] === undefined || (f.t === 'rp' || f.t === 'num') && !d[f.n] && d[f.n] !== 0)) { tandaiGalat(el, { message: f.l + ' wajib diisi.', fields: [f.n] }); var x = $('[name="' + f.n + '"]', el); if (x) x.focus(); return false; } }
  return true;
}
/** Modal form standar. o = {judul, fields, data, simpan(d)→Promise, label, ukuran, siap(m), info} */
function bukaForm(o) {
  var m = Modal.buka({ judul: o.judul, ukuran: o.ukuran || 'lebar', isi: (o.info || '') + '<form novalidate>' + formHtml(o.fields, o.data) + '</form>' + (o.bawah || ''),
    kaki: '<button class="btn abu" data-tutup>Batal</button><button class="btn" data-simpan>' + esc(o.label || 'Simpan') + '</button>', siap: o.siap });
  var form = $('form', m.el), btn = $('[data-simpan]', m.el);
  var kirim = function (e) {
    if (e) e.preventDefault();
    var d = bacaForm(form, o.fields); tandaiGalat(form, null);
    if (!cekWajib(form, o.fields, d)) return;
    tombolMuat(btn, Promise.resolve().then(function () { return o.simpan(d, m); })).then(function (r) { if (r !== false) { m.tutup(); } }, function (er) { if (er && er.fields) tandaiGalat(form, er); if (er) galat(er); });
  };
  btn.onclick = kirim; form.onsubmit = kirim;
  return m;
}

// ---------------- Laci (drawer) detail ----------------
var Laci = {
  buka: function (o) {
    var lt = document.createElement('div'); lt.className = 'latar-laci';
    var el = document.createElement('div'); el.className = 'laci'; el.setAttribute('role', 'dialog');
    el.innerHTML = '<div class="laci-kepala"><h2>' + esc(o.judul || '') + '</h2>' + (o.lencana || '') + '<button class="btn hantu ikon kecil" data-tutup-laci aria-label="Tutup">' + ikon('x') + '</button></div><div class="laci-isi">' + (o.isi || kerangka()) + '</div>' + (o.kaki ? '<div class="laci-kaki">' + o.kaki + '</div>' : '');
    document.body.appendChild(lt); document.body.appendChild(el);
    var api = { el: el, isi: $('.laci-isi', el), tutup: function () { lt.remove(); el.remove(); if (o.saatTutup) o.saatTutup(); },
      setKaki: function (h) { var k = $('.laci-kaki', el); if (!k) { k = document.createElement('div'); k.className = 'laci-kaki'; el.appendChild(k); } k.innerHTML = h; k.style.display = h ? '' : 'none'; },
      setJudul: function (j, l) { $('.laci-kepala h2', el).textContent = j; } };
    lt.onclick = api.tutup; $('[data-tutup-laci]', el).onclick = api.tutup;
    if (o.siap) o.siap(api);
    return api;
  }
};
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var l = $$('.laci'); if (l.length && !$('.latar')) { var x = $('[data-tutup-laci]', l[l.length - 1]); if (x) x.click(); } } });

// ---------------- Berkas ----------------
function pilihGambar() {
  return new Promise(function (ok, gagal) {
    var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = function () { if (i.files[0]) kompresGambar(i.files[0]).then(ok, gagal); };
    i.click();
  });
}
function unggahGambar(jenis, nama) { return pilihGambar().then(function (url) { toast('Mengunggah foto…', 'info'); return T('berkas.unggah', { jenis: jenis, data_url: url, nama: nama || jenis }, { batasMs: 90000 }).then(function (r) { return r.id; }); }); }
function lihatBukti(id, judul) {
  var m = Modal.buka({ judul: judul || 'Bukti transfer', isi: kerangka() });
  T('berkas.lihat', { id: id }).then(function (r) { m.isi.innerHTML = '<img src="' + r.data_url + '" alt="Bukti" style="width:100%;border-radius:12px">'; }, function (e) { m.isi.innerHTML = kosong('Gagal memuat bukti', e.message, 'circle-alert'); });
}
function tampilSandi(judul, email, sandi, catatan) {
  Modal.buka({ judul: judul, ukuran: 'sempit', isi: '<p>Berikan data masuk berikut secara pribadi. Sandi ini hanya tampil sekali.</p><div class="dl"><dt>Email</dt><dd>' + esc(email) + '</dd></div><div class="kode-sandi">' + esc(sandi) + '</div>' + (catatan ? '<p class="kecil redup">' + esc(catatan) + '</p>' : ''),
    kaki: '<button class="btn sek" data-salin-sandi>' + ikon('copy', 's') + ' Salin</button><button class="btn" data-tutup>Selesai</button>',
    siap: function (m) { $('[data-salin-sandi]', m.el).onclick = function () { salin('Email: ' + email + '\nSandi: ' + sandi + '\nMasuk: ' + urlToko() + 'admin.html', 'Data masuk'); }; } });
}

// ---------------- Kerangka panel ----------------
var KELOMPOK_MENU = { dashboard: 'Utama', pesanan: 'Penjualan', batch: 'Penjualan', produk: 'Penjualan', po: 'Produsen & Gudang', hutang: 'Produsen & Gudang', qc: 'Produsen & Gudang', alokasi: 'Produsen & Gudang', kirim: 'Produsen & Gudang', retur: 'Produsen & Gudang',
  pelanggan: 'Relasi', mitra: 'Relasi', keuangan: 'Keuangan', laporan: 'Keuangan', dakwah: 'Dakwah', 'beranda-mitra': 'Mitra', 'pesan-mitra': 'Mitra', 'riwayat-mitra': 'Mitra', pengaturan: 'Sistem' };
var Panel = {
  mulai: function () {
    Sesi.muat();
    $('#l-lihat').innerHTML = ikon('eye', 's');
    $('#l-lihat').onclick = function () { var i = $('#l-sandi'); i.type = i.type === 'password' ? 'text' : 'password'; this.innerHTML = ikon(i.type === 'password' ? 'eye' : 'eye-off', 's'); };
    $('#f-login').onsubmit = Panel.masuk;
    window.saatSesiBerakhir = function () { BOOT = null; Panel.tampilLogin(); };
    API.hangatkan('panel');
    if (!Sesi.token) return Panel.tampilLogin();
    Data.pulihkanSesi();
    var b = Sesi.bootTersimpan();
    if (b) { Panel.tampilPanel(b); Q('auth.boot', {}, { paksa: true }).then(function (nb) { BOOT = nb; Sesi.simpanBoot(nb); Panel.gambarMenu(); }, function () { }); }
    else { $('#isi').innerHTML = kerangka(); Q('auth.boot', {}).then(function (nb) { Sesi.simpanBoot(nb); Panel.tampilPanel(nb); }, function () { if (!Sesi.token) return; Panel.tampilLogin(); }); }
  },
  tampilLogin: function () {
    $('#layar-panel').classList.add('sembunyi'); $('#layar-login').classList.remove('sembunyi');
    document.title = 'Masuk · Panel Thafana Syar\'i';
    setTimeout(function () { $('#l-email').focus(); }, 50);
  },
  masuk: function (e) {
    e.preventDefault();
    var d = ambilForm(e.target), g = $('#l-galat'); g.innerHTML = '';
    if (!d.email || !d.sandi) { g.innerHTML = '<div class="kotak-galat">' + ikon('circle-alert', 's') + '<span>Email dan kata sandi wajib diisi.</span></div>'; return; }
    Data.hapusSemua();
    tombolMuat($('#l-masuk'), API.panggil('auth.login', { email: d.email, sandi: d.sandi }, { sesudah: [['auth.boot', {}], ['dash.data', {}]], lengkap: true })).then(function (res) {
      Sesi.simpan(res.data.token, res.data.me);
      var boot = res.sesudah && res.sesudah[0] && res.sesudah[0].ok ? res.sesudah[0].data : null;
      Data.setelahTulis([['auth.boot', {}], ['dash.data', {}]], res.sesudah);
      $('#l-sandi').value = '';
      if (boot) { Sesi.simpanBoot(boot); Panel.tampilPanel(boot); }
      else Q('auth.boot', {}).then(function (b) { Sesi.simpanBoot(b); Panel.tampilPanel(b); });
    }, function (er) {
      g.innerHTML = '<div class="kotak-galat">' + ikon(er.code === 'LOCKED' ? 'shield-alert' : 'circle-alert', 's') + '<div><b>' + (er.code === 'LOCKED' ? 'Akses dibatasi' : 'Gagal masuk') + '</b><div>' + esc(er.message) + '</div></div></div>';
    });
  },
  tampilPanel: function (boot) {
    BOOT = boot;
    $('#layar-login').classList.add('sembunyi'); $('#layar-panel').classList.remove('sembunyi');
    var me = boot.me, inisial = String(me.nama || 'T').replace(/[^A-Za-z ]/g, '').trim().split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase() || 'T';
    $('#sb-avatar').textContent = inisial; $('#tb-avatar').textContent = inisial;
    $('#sb-peran').textContent = me.nama + ' · ' + me.label_peran;
    $('#tb-nama').textContent = me.nama;
    $('#sb-toko').innerHTML = ikon('store', 's') + ' Buka toko online';
    $('#sb-keluar').innerHTML = ikon('log-out', 's') + ' Keluar';
    $('#sb-keluar').onclick = Panel.keluar;
    $('#tb-menu').innerHTML = ikon('menu'); $('#tb-menu').onclick = function () { document.body.classList.toggle('sb-buka'); };
    $('#sb-latar').onclick = function () { document.body.classList.remove('sb-buka'); };
    $('#tb-segar').innerHTML = ikon('refresh-cw', 's'); $('#tb-segar').onclick = function () { Router.muatUlang(); Q('auth.boot', {}, { paksa: true }).then(function (b) { BOOT = b; Sesi.simpanBoot(b); Panel.gambarMenu(); }); };
    $('#tb-akun').onclick = Panel.menuAkun;
    Panel.gambarMenu();
    if (!Router.wadah) {
      Router.saatGanti = function (r, def, diam) {
        $$('#sb-menu a').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-menu') === (def.menu || r.id)); });
        $('#tb-judul').textContent = typeof def.judul === 'function' ? def.judul(r) : def.judul;
        document.body.classList.remove('sb-buka');
        if (!diam) $$('.laci, .latar-laci').forEach(function (x) { x.remove(); });
      };
      Router.mulai($('#isi'), boot.menu[0] ? boot.menu[0].id : 'dashboard');
    } else { Router.awal = boot.menu[0] ? boot.menu[0].id : 'dashboard'; Router.tampilkan(); }
    if (me.darurat) setTimeout(function () { toast('Anda masuk dengan akses darurat. Buat akun Pemilik di Pengaturan → Pengguna.', 'peringatan'); }, 800);
  },
  gambarMenu: function () {
    var kel = '', html = '';
    BOOT.menu.forEach(function (m) {
      var k = KELOMPOK_MENU[m.id] || ''; if (k !== kel && BOOT.menu.length > 6) { html += '<div class="sb-kelompok">' + esc(k) + '</div>'; kel = k; }
      var n = BOOT.badge[m.id];
      html += '<a href="#/' + m.id + '" data-menu="' + m.id + '">' + ikon(m.ikon) + '<span>' + esc(m.label) + '</span>' + (n ? '<b class="titik-jumlah">' + n + '</b>' : '') + '</a>';
    });
    $('#sb-menu').innerHTML = html;
    var r = Router.urai ? Router.urai() : null; if (r) $$('#sb-menu a').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-menu') === ((Halaman[r.id] || {}).menu || r.id)); });
  },
  segarBadge: function () { Q('auth.boot', {}, { paksa: true }).then(function (b) { BOOT = b; Sesi.simpanBoot(b); Panel.gambarMenu(); }, function () { }); },
  menuAkun: function (e) {
    e.stopPropagation();
    var ada = $('.menu-akun'); if (ada) return ada.remove();
    var m = document.createElement('div'); m.className = 'menu-akun';
    m.innerHTML = '<div class="kecil redup" style="padding:8px 10px">' + esc(saya().nama) + '<br>' + esc(saya().id) + '</div>' +
      (saya().darurat ? '' : '<button data-a="sandi">' + ikon('key-round', 's') + ' Ubah kata sandi</button>') +
      '<a href="index.html" target="_blank" rel="noopener">' + ikon('store', 's') + ' Buka toko online</a><button data-a="keluar">' + ikon('log-out', 's') + ' Keluar</button>';
    document.body.appendChild(m);
    var tutup = function () { m.remove(); document.removeEventListener('click', tutup); };
    setTimeout(function () { document.addEventListener('click', tutup); }, 0);
    m.onclick = function (ev) { var b = ev.target.closest('[data-a]'); if (!b) return; tutup(); if (b.getAttribute('data-a') === 'keluar') Panel.keluar(); else Panel.ubahSandi(); };
  },
  ubahSandi: function () {
    bukaForm({ judul: 'Ubah kata sandi', ukuran: 'sempit', label: 'Ubah Sandi', fields: [{ n: 'lama', l: 'Sandi lama', wajib: true, penuh: true, attr: ' type="password" autocomplete="current-password"' }, { n: 'baru', l: 'Sandi baru', wajib: true, penuh: true, bantu: 'Minimal 8 karakter, campuran huruf dan angka.', attr: ' type="password" autocomplete="new-password"' }],
      simpan: function (d) { return T('auth.ubahSandi', d).then(function (r) { toast(r.pesan); Sesi.hapus(); Panel.tampilLogin(); }); } });
    $$('.modal input[name]').forEach(function (i) { i.type = 'password'; });
  },
  keluar: function () { Sesi.hapus(); BOOT = null; $$('.laci, .latar-laci, .latar').forEach(function (x) { x.remove(); }); Panel.tampilLogin(); }
};
/** Daftarkan halaman panel: hanya boleh dibuka bila menunya ada di boot (RBAC tampilan; server tetap memeriksa). */
function halaman(id, def) { def.bolehkah = def.bolehkah || function () { return !!BOOT && BOOT.menu.some(function (m) { return m.id === (def.menu || id); }); }; def.kerangka = def.kerangka || 'tabel'; Router.daftar(id, def); }
/** Rincian komisi per item: "Sett Gamis (M · Khiban Jumbo) ×2 · Rp 50.000/pcs → Rp 100.000". */
function rincianKomisiHtml(r) {
  if (!r || !r.length) return '';
  return '<div class="rincian-komisi">' + r.map(function (x) { return '<div class="baris antara kecil"><span>' + esc(x.nama) + ' <span class="redup">' + esc([x.ukuran, x.warna].filter(String).join(' · ')) + ' ×' + x.qty + ' · ' + esc(x.aturan) + '</span></span><b>' + rp(x.nominal) + '</b></div>'; }).join('') + '</div>';
}
function ringkasAturan(r) { return (r || []).map(function (x) { return x.aturan; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(', '); }
function setelahTulisPanel() { Panel.segarBadge(); }
