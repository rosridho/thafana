/**
 * hal-sistem.js — Pengaturan (khusus Pemilik): profil toko & aturan PO, rekening & ongkir, notifikasi WhatsApp
 * (saklar, token tersamar, matriks kejadian, template, antrean), pengguna & peran, migrasi data lama, log, sistem.
 * Rahasia (token Fonnte) hanya dikirim ke Script Properties dan tidak pernah ditampilkan utuh.
 */
var HARI_ID = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
var TAB_ATUR = [['toko', 'Toko & Aturan PO', 'store'], ['bayar', 'Rekening & Ongkir', 'credit-card'], ['wa', 'Notifikasi WhatsApp', 'message-circle'], ['pengguna', 'Pengguna & Peran', 'users'], ['migrasi', 'Migrasi Data Lama', 'database'], ['log', 'Log Aktivitas', 'history'], ['sistem', 'Sistem', 'settings']];
halaman('pengaturan', {
  judul: 'Pengaturan', muat: function () { return [['setelan.list', {}]]; },
  render: function (c) {
    var s = c.hst; if (c.q.tab) s.tab = c.q.tab; s.tab = s.tab || 'toko';
    c.el.innerHTML = KH('Pengaturan', 'Profil toko, pembayaran, notifikasi, pengguna, dan pemeliharaan sistem.') +
      '<div class="lap-tata"><nav class="lap-menu" aria-label="Bagian pengaturan">' + TAB_ATUR.map(function (t) { return '<button data-atur="' + t[0] + '" class="' + (t[0] === s.tab ? 'aktif' : '') + '">' + ikon(t[2], 's') + '<span>' + t[1] + '</span></button>'; }).join('') + '</nav><div id="atur-isi">' + kerangka('tabel') + '</div></div>';
    c.on('click', '[data-atur]', function (e, b) { s.tab = b.getAttribute('data-atur'); c.muatUlang(); });
    var isi = $('#atur-isi', c.el);
    var fn = { toko: aturToko, bayar: aturBayar, wa: aturWA, pengguna: aturPengguna, migrasi: aturMigrasi, log: aturLog, sistem: aturSistem }[s.tab];
    return fn(isi, c);
  }
});
function nilaiSetelan(d) { var o = {}; d.setelan.forEach(function (x) { o[x.id] = x.nilai; }); return o; }
function simpanSetelan(nilai, pesan, c) { return T('setelan.simpan', { nilai: nilai }).then(function () { toast(pesan || 'Pengaturan tersimpan.'); Panel.segarBadge(); if (c) c.muatUlang(); }); }

function aturToko(isi, c) {
  return Q('setelan.list', {}).then(function (d) {
    var v = nilaiSetelan(d), jd = String(v.JADWAL_DAKWAH || '5|6').split('|');
    var f = [
      { t: 'seksi', l: 'Profil toko' },
      { n: 'NAMA_TOKO', l: 'Nama toko', wajib: true }, { n: 'TAGLINE', l: 'Slogan' },
      { n: 'ALAMAT_TOKO', l: 'Alamat toko', t: 'textarea', penuh: true, baris: 2, bantu: 'Tampil di invoice, PDF PO, dan label pengiriman.' },
      { n: 'HP_ADMIN', l: 'WA admin (penerima notifikasi pesanan)', t: 'hp', ph: '08…' }, { n: 'HP_OWNER', l: 'WA pemilik (pengingat jatuh tempo)', t: 'hp', ph: '08…' },
      { n: 'APP_URL', l: 'Alamat toko online', penuh: true, ph: 'https://username.github.io/thafana/', bantu: 'Dipakai untuk tautan invoice, lacak, referral, dan konfirmasi PO di pesan WhatsApp. Akhiri dengan garis miring.' },
      { t: 'seksi', l: 'Aturan pesanan & PO' },
      { n: 'DP_PERSEN', l: 'DP bawaan produk PO (%)', t: 'num' }, { n: 'BATAS_BAYAR_JAM', l: 'Batas transfer setelah checkout (jam)', t: 'num' },
      { n: 'BATAS_PELUNASAN_HARI', l: 'Batas pelunasan setelah barang siap (hari)', t: 'num' }, { n: 'AUTO_SELESAI_HARI', l: 'Pesanan dikirim otomatis selesai setelah (hari)', t: 'num' },
      { n: 'KEBIJAKAN_PO', l: 'Kebijakan PO di halaman checkout', t: 'textarea', penuh: true, baris: 3 },
      { t: 'seksi', l: 'Kategori & program' },
      { n: 'KATEGORI', l: 'Kategori produk', penuh: true, bantu: 'Pisahkan dengan koma.' }, { n: 'KATEGORI_DAKWAH', l: 'Kategori dakwah', penuh: true }, { n: 'KATEGORI_BIAYA', l: 'Kategori pengeluaran', penuh: true },
      { n: 'MIN_PENCAIRAN', l: 'Minimal pencairan komisi', t: 'rp' },
      { n: 'jd_hari', l: 'Jadwal siaran dakwah: hari', t: 'select', opsi: HARI_ID.map(function (h, i) { return [String(i), h]; }) },
      { n: 'jd_jam', l: 'Jam siaran (WIB)', t: 'select', opsi: Array.apply(null, Array(24)).map(function (_, i) { return [String(i), String(i).padStart(2, '0') + '.00']; }), bantu: 'Artikel terbit terbaru yang belum disiarkan dikirim otomatis pada jadwal ini.' }
    ];
    isi.innerHTML = '<form class="kartu" id="f-toko" novalidate>' + formHtml(f, Object.assign({}, v, { jd_hari: jd[0], jd_jam: jd[1] })) + '<div class="baris mt16"><span class="spasi"></span><button class="btn" id="b-simpan-toko">' + ikon('save', 's') + ' Simpan Pengaturan</button></div></form>';
    var form = $('#f-toko', isi);
    form.onsubmit = function (e) {
      e.preventDefault();
      var x = ambilForm(form); tandaiGalat(form, null);
      if (!cekWajib(form, f.filter(function (y) { return y.n; }), x)) return;
      if (x.APP_URL && !/^https?:\/\//.test(x.APP_URL)) return tandaiGalat(form, { message: 'Awali dengan https://', fields: ['APP_URL'] });
      if (x.APP_URL && !/\/$/.test(x.APP_URL)) x.APP_URL += '/';
      x.JADWAL_DAKWAH = x.jd_hari + '|' + x.jd_jam; delete x.jd_hari; delete x.jd_jam;
      ['KATEGORI', 'KATEGORI_DAKWAH', 'KATEGORI_BIAYA'].forEach(function (k) { x[k] = x[k].split(',').map(function (s) { return s.trim(); }).filter(String).join(','); });
      tombolMuat($('#b-simpan-toko', isi), simpanSetelan(x, 'Pengaturan toko tersimpan.', c)).catch(function (er) { if (er.fields) tandaiGalat(form, er); galat(er); });
    };
  });
}

function aturBayar(isi, c) {
  return Q('setelan.list', {}).then(function (d) {
    var v = nilaiSetelan(d), rek = [], ong = [];
    try { rek = JSON.parse(v.REKENING || '[]'); } catch (e) { }
    try { ong = JSON.parse(v.ONGKIR || '[]'); } catch (e) { }
    var gambar = function () {
      isi.innerHTML = '<div class="kartu mb16"><h3 class="judul-kartu">Rekening pembayaran</h3><div class="sub-kartu">Tampil di halaman bayar dan invoice pelanggan.</div><div class="tabel-wrap mt8"><table class="tabel matriks-varian"><thead><tr><th>Bank</th><th>Nomor rekening</th><th>Atas nama</th><th></th></tr></thead><tbody>' +
        rek.map(function (r, i) { return '<tr><td><input class="inp" data-rek="' + i + '" data-k="bank" value="' + esc(r.bank) + '" placeholder="BSI"></td><td><input class="inp" data-rek="' + i + '" data-k="nomor" value="' + esc(r.nomor) + '" inputmode="numeric"></td><td><input class="inp" data-rek="' + i + '" data-k="atas_nama" value="' + esc(r.atas_nama) + '"></td><td><button class="btn hantu ikon kecil" data-hapus-rek="' + i + '" aria-label="Hapus">' + ikon('trash-2', 's') + '</button></td></tr>'; }).join('') +
        '</tbody></table></div><button class="btn hantu kecil mt8" id="b-tambah-rek">' + ikon('plus', 's') + ' Tambah rekening</button></div>' +
        '<div class="kartu mb16"><h3 class="judul-kartu">Pilihan kurir & ongkir</h3><div class="sub-kartu">Tarif rata per pesanan. Admin bisa menyesuaikan ongkir per pesanan bila perlu.</div><div class="tabel-wrap mt8"><table class="tabel matriks-varian"><thead><tr><th>Kurir / layanan</th><th class="kanan">Tarif</th><th>Estimasi</th><th></th></tr></thead><tbody>' +
        ong.map(function (o, i) { return '<tr><td><input class="inp" data-ong="' + i + '" data-k="kurir" value="' + esc(o.kurir) + '" placeholder="JNE REG"></td><td><input class="inp kanan" data-ong="' + i + '" data-k="tarif" data-rp value="' + angka(o.tarif) + '" inputmode="numeric"></td><td><input class="inp" data-ong="' + i + '" data-k="etd" value="' + esc(o.etd) + '" placeholder="2-3 hari"></td><td><button class="btn hantu ikon kecil" data-hapus-ong="' + i + '" aria-label="Hapus">' + ikon('trash-2', 's') + '</button></td></tr>'; }).join('') +
        '</tbody></table></div><button class="btn hantu kecil mt8" id="b-tambah-ong">' + ikon('plus', 's') + ' Tambah kurir</button></div>' +
        '<div class="baris"><span class="spasi"></span><button class="btn" id="b-simpan-bayar">' + ikon('save', 's') + ' Simpan</button></div>';
      $('#b-tambah-rek', isi).onclick = function () { rek.push({ bank: '', nomor: '', atas_nama: '' }); gambar(); };
      $('#b-tambah-ong', isi).onclick = function () { ong.push({ kurir: '', tarif: 0, etd: '' }); gambar(); };
      $$('[data-hapus-rek]', isi).forEach(function (b) { b.onclick = function () { rek.splice(+b.getAttribute('data-hapus-rek'), 1); gambar(); }; });
      $$('[data-hapus-ong]', isi).forEach(function (b) { b.onclick = function () { ong.splice(+b.getAttribute('data-hapus-ong'), 1); gambar(); }; });
      $('#b-simpan-bayar', isi).onclick = function () {
        var r = rek.filter(function (x) { return x.bank && x.nomor; }), o = ong.filter(function (x) { return x.kurir; });
        if (!r.length) return toast('Isi minimal satu rekening.', 'peringatan');
        tombolMuat(this, simpanSetelan({ REKENING: r, ONGKIR: o }, 'Rekening & ongkir tersimpan.', c)).catch(galat);
      };
    };
    isi.oninput = function (e) {
      var x = e.target, i = x.getAttribute('data-rek'), j = x.getAttribute('data-ong'), k = x.getAttribute('data-k');
      if (i != null) rek[i][k] = x.value.trim();
      if (j != null) ong[j][k] = k === 'tarif' ? +x.value.replace(/\D/g, '') || 0 : x.value.trim();
    };
    gambar();
  });
}

function aturWA(isi, c) {
  return Promise.all([Q('setelan.list', {}), Q('notif.antrean', {})]).then(function (h) {
    var d = h[0], a = h[1], v = nilaiSetelan(d), aktif = v.NOTIF_WA_AKTIF === 'Ya', tok = d.rahasia.filter(function (r) { return r.id === 'FONNTE_TOKEN'; })[0] || {};
    isi.innerHTML = '<div class="kartu mb16"><div class="baris antara"><div><h3 class="judul-kartu">WhatsApp otomatis</h3><div class="sub-kartu">Notifikasi pesanan, pembayaran, resi, PO produsen, dan siaran dakwah lewat Fonnte.</div></div>' + saklarHtml('NOTIF_WA_AKTIF', aktif, 'Saklar utama WhatsApp') + '</div>' +
      '<div class="rahasia-baris"><span class="ik-bulat" style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--krem)">' + ikon('key-round', 's') + '</span><div style="flex:1"><b>Token API Fonnte</b><div class="kecil redup">' + (tok.ada ? 'Tersimpan aman di Script Properties: <code>' + esc(tok.tersamar) + '</code>' : 'Belum diisi. Ambil dari dashboard fonnte.com → Device → Token.') + '</div></div>' +
      '<button class="btn sek kecil" id="b-token">' + ikon('pencil', 's') + ' ' + (tok.ada ? 'Ganti' : 'Isi token') + '</button>' + (tok.ada ? '<button class="btn hantu kecil" id="b-token-hapus">Hapus</button>' : '') + '</div>' +
      '<div class="rahasia-baris"><span class="ik-bulat" style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--krem)">' + ikon('timer', 's') + '</span><div style="flex:1"><b>Batas kirim per menit</b><div class="kecil redup">Mencegah nomor diblokir WhatsApp. Disarankan 10–20.</div></div><input class="inp" style="width:90px" id="wa-pm" inputmode="numeric" value="' + esc(v.NOTIF_PER_MENIT || 20) + '"><button class="btn hantu kecil" id="b-pm">Simpan</button></div>' +
      '<div class="rahasia-baris" style="border:0"><span class="ik-bulat" style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--krem)">' + ikon('send', 's') + '</span><div style="flex:1"><b>Uji kirim</b><div class="kecil redup">Kirim pesan percobaan langsung (tanpa antrean).</div></div><input class="inp" style="width:170px" id="wa-uji" placeholder="08…" value="' + esc(v.HP_ADMIN || '') + '"><button class="btn sek kecil" id="b-uji"' + (tok.ada ? '' : ' disabled') + '>Kirim Tes</button></div></div>' +
      '<div class="kartu mb16"><h3 class="judul-kartu">Kejadian & template pesan</h3><div class="sub-kartu">Matikan kejadian yang tidak perlu. Variabel dalam kurung kurawal, mis. {nama}, {id}, {link}, diisi otomatis.</div><div class="daftar-kecil mt8">' +
      a.events.map(function (ev) { return '<div><span style="flex:1"><b>' + esc(ev.label) + '</b><span class="kecil redup" style="display:block">' + esc(ev.id) + (ev.template ? ' · template diubah' : '') + '</span></span><button class="btn hantu kecil" data-tpl="' + esc(ev.id) + '">' + ikon('pencil', 's') + ' Template</button>' + saklarHtml('EV_' + ev.id, ev.aktif, ev.label) + '</div>'; }).join('') + '</div></div>' +
      '<div class="kartu"><div class="baris antara"><div><h3 class="judul-kartu">Antrean pesan</h3><div class="sub-kartu">Diproses bertahap oleh pemicu tiap menit. 100 pesan terakhir.</div></div><button class="btn sek kecil" id="b-ulang"' + (a.hitung.Gagal ? '' : ' disabled') + '>' + ikon('rotate-ccw', 's') + ' Kirim ulang yang gagal</button></div>' +
      '<div class="grid-kpi mt8" style="grid-template-columns:repeat(4,1fr)">' + kpi('Antri', angka(a.hitung.Antri || 0), '') + kpi('Diproses', angka(a.hitung.Proses || 0), '') + kpi('Terkirim', angka(a.hitung.Terkirim || 0), '') + kpi('Gagal', angka(a.hitung.Gagal || 0), '') + '</div>' +
      tabel([{ l: 'Waktu', k: 'dibuat', f: function (r) { return tgl(r.dibuat, true); } }, { l: 'Tujuan', k: 'tujuan', f: function (r) { return esc(r.nama || '-') + '<span class="kecil redup">' + esc(r.tujuan) + '</span>'; } }, { l: 'Kejadian', k: 'event' }, { l: 'Pesan', k: 'pesan', f: function (r) { return '<span class="kecil" style="display:block;max-width:320px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + esc(r.pesan) + '">' + esc(r.pesan) + '</span>'; } }, { l: 'Status', k: 'status', f: function (r) { return lencana(r.status) + (r.respon && r.status === 'Gagal' ? '<span class="kecil redup" style="display:block">' + esc(String(r.respon).slice(0, 60)) + '</span>' : ''); } }], a.baris, { kosong: ['Antrean kosong', aktif ? 'Pesan otomatis akan tampil di sini.' : 'Nyalakan saklar WhatsApp untuk mulai mengirim.', 'message-circle'] }) + '</div>';
    var matriks = Object.assign({}, d.matriks || {});
    c.on('change', '[data-saklar]', function (e, inp) {
      var n = inp.getAttribute('data-saklar'), nilai = {};
      if (n === 'NOTIF_WA_AKTIF') { if (inp.checked && !tok.ada) { inp.checked = false; return toast('Isi token Fonnte terlebih dahulu.', 'peringatan'); } nilai.NOTIF_WA_AKTIF = inp.checked ? 'Ya' : 'Tidak'; }
      else { matriks[n.slice(3)] = inp.checked; nilai.NOTIF_MATRIKS = matriks; }
      T('setelan.simpan', { nilai: nilai }).then(function () { toast(n === 'NOTIF_WA_AKTIF' ? (inp.checked ? 'WhatsApp otomatis aktif.' : 'WhatsApp otomatis dimatikan.') : 'Kejadian ' + (inp.checked ? 'diaktifkan' : 'dimatikan') + '.'); }, function (er) { inp.checked = !inp.checked; galat(er); });
    });
    $('#b-token', isi).onclick = function () {
      bukaForm({ judul: 'Token API Fonnte', ukuran: 'sempit', label: 'Simpan Token', info: '<p class="kecil redup">Token disimpan di Script Properties, bukan di spreadsheet atau kode. Setelah disimpan, token hanya tampil tersamar.</p>',
        fields: [{ n: 'nilai', l: 'Token', wajib: true, penuh: true, attr: ' type="password" autocomplete="off" spellcheck="false"' }],
        simpan: function (f) { return T('rahasia.simpan', { kunci: 'FONNTE_TOKEN', nilai: f.nilai }).then(function () { toast('Token Fonnte tersimpan aman.'); c.muatUlang(); }); } });
    };
    var hb = $('#b-token-hapus', isi); if (hb) hb.onclick = function () { konfirmasi('Hapus token Fonnte?', 'WhatsApp otomatis berhenti mengirim sampai token baru diisi.', 'Hapus Token', true).then(function (ya) { if (ya) T('rahasia.simpan', { kunci: 'FONNTE_TOKEN', nilai: '__HAPUS__' }).then(function () { toast('Token dihapus.'); c.muatUlang(); }, galat); }); };
    $('#b-pm', isi).onclick = function () { var n = +$('#wa-pm', isi).value || 0; if (n < 1 || n > 60) return toast('Isi angka 1 sampai 60.', 'peringatan'); tombolMuat(this, simpanSetelan({ NOTIF_PER_MENIT: String(n) }, 'Batas kirim tersimpan.')).catch(galat); };
    $('#b-uji', isi).onclick = function () { tombolMuat(this, T('notif.uji', { hp: $('#wa-uji', isi).value })).then(function () { toast('Pesan tes terkirim. Cek WhatsApp tujuan.'); }, galat); };
    $('#b-ulang', isi).onclick = function () { tombolMuat(this, T('notif.ulangGagal', {})).then(function (r) { toast(r.n + ' pesan dijadwalkan ulang.'); c.muatUlang(); }, galat); };
    c.on('click', '[data-tpl]', function (e, b) {
      var ev = a.events.filter(function (x) { return x.id === b.getAttribute('data-tpl'); })[0];
      bukaForm({ judul: 'Template: ' + ev.label, label: 'Simpan Template', data: { tpl: ev.template || ev.bawaan },
        fields: [{ n: 'tpl', l: 'Isi pesan', t: 'textarea', baris: 8, penuh: true, wajib: true, bantu: 'Gunakan *teks* untuk tebal. Kosongkan lalu simpan untuk kembali ke bawaan.' }],
        bawah: '<div class="blok mt16"><h4>Template bawaan</h4><p class="kecil" style="white-space:pre-line">' + esc(ev.bawaan) + '</p></div>',
        simpan: function (f) { var n = {}; n['TPL_' + ev.id] = f.tpl.trim() === ev.bawaan.trim() ? '' : f.tpl; return simpanSetelan(n, 'Template tersimpan.', c); } });
    });
  });
}

function aturPengguna(isi, c) {
  return Promise.all([Q('pengguna.list', {}), Q('mitra.list', {}).catch(function () { return []; })]).then(function (h) {
    var daftar = h[0], mitra = h[1].filter(function (m) { return m.status === 'Aktif'; }), labelPeran = (BOOT && BOOT.peran) || {};
    var opsiPeran = Object.keys(labelPeran).map(function (k) { return [k, labelPeran[k]]; });
    isi.innerHTML = '<div class="kartu mb16"><div class="baris antara"><div><h3 class="judul-kartu">Pengguna panel</h3><div class="sub-kartu">Akun mitra dibuat otomatis saat pendaftar disetujui. Sandi tidak pernah disimpan dalam bentuk asli.</div></div><button class="btn kecil" id="b-user">' + ikon('user-plus', 's') + ' Tambah Pengguna</button></div></div>' +
      tabel([
        { l: 'Pengguna', k: 'nama', f: function (u) { return '<b>' + esc(u.nama) + '</b><span class="kecil redup">' + esc(u.id) + '</span>'; } },
        { l: 'Peran', k: 'peran', f: function (u) { return '<span class="lencana ' + (u.peran === 'OWNER' ? 'l-primer' : '') + '">' + esc(u.label_peran || u.peran) + '</span>' + (u.mitra_id ? '<span class="kecil redup" style="display:block">' + esc(u.mitra_id) + '</span>' : ''); } },
        { l: 'Login terakhir', k: 'login_terakhir', f: function (u) { return u.login_terakhir ? tgl(u.login_terakhir, true) : '<span class="redup">Belum pernah</span>'; } },
        { l: 'Status', k: 'status', f: function (u) { return lencana(u.status); } },
        { l: '', k: 'id', f: function (u) { return '<button class="btn hantu kecil" data-reset="' + esc(u.id) + '">' + ikon('key-round', 's') + ' Reset sandi</button>'; } }
      ], daftar, { id: 'id', kosong: ['Belum ada pengguna', '', 'users'] }) +
      '<div class="kartu mt16"><h3 class="judul-kartu">Hak akses per peran</h3><div class="tabel-wrap mt8"><table class="tabel"><thead><tr><th>Peran</th><th>Bisa membuka</th></tr></thead><tbody>' +
      [['OWNER', 'Semua menu, termasuk harga modal, laba, hutang produsen, dan pengaturan'], ['ADMIN', 'Pesanan & verifikasi bayar, batch, produk, PO, QC, alokasi, kirim, retur, pelanggan, mitra (tanpa harga modal)'], ['GUDANG', 'Dashboard operasional, batch, produk & stok, PO (status), QC, alokasi, pengiriman, retur, laporan stok'], ['KEUANGAN', 'Dashboard, pesanan & verifikasi bayar, PO & pembayaran produsen, komisi & pencairan, pengeluaran, laporan keuangan'], ['PENULIS', 'Menulis artikel dakwah sendiri dan mengajukan review'], ['USTADZ', 'Memeriksa dalil, menerbitkan atau meminta revisi artikel, laporan dakwah'], ['RESELLER', 'Beranda mitra, belanja harga mitra, riwayat pesanan & komisi'], ['MARKETER', 'Beranda mitra, tautan referral, riwayat komisi']].map(function (r) { return '<tr><td><b>' + esc(labelPeran[r[0]] || r[0]) + '</b></td><td class="kecil">' + r[1] + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    var form = function (u) {
      var baru = !u; u = u || { peran: 'ADMIN', status: 'Aktif' };
      bukaForm({ judul: baru ? 'Tambah pengguna' : 'Ubah ' + u.nama, data: u, label: baru ? 'Buat Akun' : 'Simpan', fields: [
        { n: 'id', l: 'Email (untuk masuk)', t: 'email', wajib: true, attr: baru ? '' : ' readonly' }, { n: 'nama', l: 'Nama', wajib: true },
        { n: 'peran', l: 'Peran', t: 'select', opsi: opsiPeran, wajib: true }, { n: 'status', l: 'Status', t: 'select', opsi: ['Aktif', 'Nonaktif'], bantu: 'Mengubah peran atau menonaktifkan akan mengeluarkan pengguna dari semua perangkat.' },
        { n: 'mitra_id', l: 'Hubungkan ke data mitra', t: 'select', kosong: 'Tidak ada', opsi: mitra.map(function (m) { return [m.id, m.nama + ' (' + m.tipe + ')']; }), bantu: 'Wajib untuk peran Reseller/Marketer.' }
      ], simpan: function (d) {
        if ((d.peran === 'RESELLER' || d.peran === 'MARKETER') && !d.mitra_id) return Promise.reject({ message: 'Pilih data mitra untuk peran ini.', fields: ['mitra_id'] });
        if (!baru && u.id === saya().id && (d.peran !== 'OWNER' || d.status !== 'Aktif')) return Promise.reject({ message: 'Anda tidak bisa menurunkan atau menonaktifkan akun sendiri.', fields: ['peran'] });
        return T('pengguna.simpan', d).then(function (r) { c.muatUlang(); if (r.sandi_awal) tampilSandi('Akun dibuat', d.id, r.sandi_awal, 'Minta pengguna mengganti sandi setelah masuk pertama.'); else toast('Pengguna tersimpan.'); });
      } });
    };
    $('#b-user', isi).onclick = function () { form(null); };
    c.on('click', 'tr[data-id]', function (e, tr) { if (!e.target.closest('button')) form(daftar.filter(function (u) { return u.id === tr.getAttribute('data-id'); })[0]); });
    c.on('click', '[data-reset]', function (e, b) {
      var id = b.getAttribute('data-reset');
      konfirmasi('Reset sandi ' + id + '?', 'Sandi baru dibuat acak dan pengguna dikeluarkan dari semua perangkat.', 'Reset Sandi').then(function (ya) { if (ya) T('pengguna.resetSandi', { id: id }).then(function (r) { tampilSandi('Sandi baru', id, r.sandi_awal, 'Sandi lama tidak berlaku lagi.'); }, galat); });
    });
  });
}

function aturMigrasi(isi, c) {
  var st = c.hst.migrasi = c.hst.migrasi || { sumber: '', info: null, hasil: {} };
  var gambar = function () {
    isi.innerHTML = '<div class="kartu mb16"><h3 class="judul-kartu">Impor dari spreadsheet lama</h3><div class="sub-kartu">Spreadsheet lama hanya dibaca, tidak pernah diubah. Kolom dicocokkan dari nama header. Jalankan <b>Pindai</b> dulu untuk melihat hasilnya tanpa menulis apa pun. Aman diulang: data yang sama tidak terduplikasi.</div>' +
      '<div class="bilah-alat mt8" style="margin-bottom:0"><input class="inp" style="flex:1;min-width:260px" id="mg-sumber" placeholder="Tempel URL atau ID Google Sheets lama" value="' + esc(st.sumber) + '"><button class="btn sek kecil" id="b-mg-baca">' + ikon('database', 's') + ' Baca Tab</button></div></div>' +
      (st.info ? '<div class="kartu"><h3 class="judul-kartu">' + esc(st.info.nama) + '</h3><div class="sub-kartu">Pilih tujuan untuk tiap tab yang ingin diimpor.</div><div class="tabel-wrap mt8"><table class="tabel"><thead><tr><th>Tab lama</th><th class="kanan">Baris</th><th>Header</th><th>Impor ke</th><th></th></tr></thead><tbody>' +
        st.info.tab.map(function (t, i) { var r = st.hasil[t.nama]; return '<tr><td><b>' + esc(t.nama) + '</b></td><td class="kanan">' + t.baris + '</td><td class="kecil redup" style="max-width:260px">' + esc(t.header.slice(0, 8).join(', ')) + (t.header.length > 8 ? '…' : '') + '</td><td><select class="inp" data-mg-target="' + i + '"><option value="">Lewati</option>' + st.info.target.map(function (x) { return '<option' + (t.target === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></td><td class="aksi"><button class="btn hantu kecil" data-mg="pindai" data-i="' + i + '"' + (t.target ? '' : ' disabled') + '>Pindai</button><button class="btn sek kecil" data-mg="jalankan" data-i="' + i + '"' + (t.target && r && r.mode === 'pindai' ? '' : ' disabled') + '>Jalankan</button>' +
          (r ? '<div class="kecil mt8">' + (r.mode === 'jalankan' ? '<b style="color:var(--sage-tua)">Selesai:</b> ' : 'Pindai: ') + r.tambah + ' baru · ' + r.ubah + ' diperbarui · ' + r.lewati + ' dilewati</div>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : '');
    $('#b-mg-baca', isi).onclick = function () {
      st.sumber = $('#mg-sumber', isi).value.trim(); if (!st.sumber) return toast('Tempel URL spreadsheet lama.', 'peringatan');
      tombolMuat(this, T('migrasi.tab', { sumber: st.sumber }, { batasMs: 60000 })).then(function (r) {
        r.tab.forEach(function (t) { var n = t.nama.toLowerCase(); t.target = r.target.filter(function (x) { return n.indexOf(x.toLowerCase()) >= 0 || (x === 'Pelanggan' && /customer|pembeli|konsumen/.test(n)) || (x === 'Mitra' && /reseller|agen/.test(n)) || (x === 'Produsen' && /konveksi|supplier|vendor/.test(n)); })[0] || ''; });
        st.info = r; st.hasil = {}; gambar();
      }, galat);
    };
    $$('[data-mg-target]', isi).forEach(function (s) { s.onchange = function () { st.info.tab[+s.getAttribute('data-mg-target')].target = s.value; delete st.hasil[st.info.tab[+s.getAttribute('data-mg-target')].nama]; gambar(); }; });
    $$('[data-mg]', isi).forEach(function (b) { b.onclick = function () {
      var t = st.info.tab[+b.getAttribute('data-i')], mode = b.getAttribute('data-mg'), p = { sumber: st.sumber, tab: t.nama, target: t.target };
      var jalan = function () { tombolMuat(b, T(mode === 'pindai' ? 'migrasi.pindai' : 'migrasi.jalankan', p, { batasMs: 300000 })).then(function (r) { r.mode = mode; st.hasil[t.nama] = r; toast(mode === 'pindai' ? 'Pindai selesai. Periksa hasilnya lalu jalankan.' : 'Impor ' + t.nama + ' selesai.'); gambar(); }, galat); };
      if (mode === 'jalankan') konfirmasi('Impor tab ' + t.nama + ' ke ' + t.target + '?', 'Data baru ditambahkan dan data yang cocok diperbarui. Spreadsheet lama tidak diubah.', 'Jalankan Impor').then(function (ya) { if (ya) jalan(); }); else jalan();
    }; });
  };
  gambar();
  return Promise.resolve();
}

function aturLog(isi, c) {
  var s = c.hst; s.logq = s.logq || '';
  return Q('log.list', { q: s.logq }).then(function (log) {
    Ekspor.daftar('log', function () { return { nama: 'log-aktivitas', judul: 'Log Aktivitas', kolom: [{ l: 'Waktu', k: 'waktu' }, { l: 'Pengguna', k: 'pengguna' }, { l: 'Aksi', k: 'aksi' }, { l: 'Referensi', k: 'ref' }, { l: 'Data', k: 'data' }], baris: log }; });
    isi.innerHTML = '<div class="bilah-alat"><label class="cari">' + ikon('search', 's') + '<input class="inp" id="log-q" placeholder="Cari aksi, pengguna, atau nomor referensi" value="' + esc(s.logq) + '"></label><span class="spasi"></span>' + Ekspor.tombol('log') + '</div>' +
      tabel([{ l: 'Waktu', k: 'waktu', f: function (l) { return tgl(l.waktu, true); } }, { l: 'Pengguna', k: 'pengguna' }, { l: 'Aksi', k: 'aksi', f: function (l) { return '<code>' + esc(l.aksi) + '</code>'; } }, { l: 'Referensi', k: 'ref' }, { l: 'Data', k: 'data', f: function (l) { return '<span class="kecil redup" style="display:block;max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(l.data) + '">' + esc(l.data) + '</span>'; } }], log, { kosong: ['Belum ada aktivitas', 'Perubahan penting tercatat otomatis di sini. Rahasia tidak pernah ikut tercatat.', 'history'] }) +
      '<p class="kecil redup mt8">Menampilkan 300 aktivitas terakhir.</p>';
    var q = $('#log-q', isi); q.onchange = function () { s.logq = q.value.trim(); c.muatUlang(); };
  });
}

function aturSistem(isi, c) {
  return Q('setelan.list', {}).then(function (d) {
    isi.innerHTML = '<div class="kartu mb16"><h3 class="judul-kartu">Informasi sistem</h3><div class="dl mt8"><dt>Versi aplikasi</dt><dd>' + esc(d.versi) + '</dd><dt>Alamat API</dt><dd class="kecil">' + esc(String(CFG.GAS_API_URL || '').replace(/(macros\/s\/.{6}).+(.{4}\/exec)/, '$1…$2')) + '</dd><dt>Waktu respons terakhir</dt><dd>' + (API.lastMs ? API.lastMs + ' ms (server)' : '-') + '</dd><dt>Masuk sebagai</dt><dd>' + esc(saya().nama + ' · ' + saya().label_peran) + '</dd></div></div>' +
      '<div class="kartu mb16"><div class="rahasia-baris"><span class="ik-bulat" style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--krem)">' + ikon('refresh-cw', 's') + '</span><div style="flex:1"><b>Bersihkan cache server</b><div class="kecil redup">Pakai setelah mengubah data langsung di Google Sheets agar aplikasi membaca data terbaru.</div></div><button class="btn sek kecil" id="b-cache">Bersihkan Cache</button></div>' +
      '<div class="rahasia-baris" style="border:0"><span class="ik-bulat" style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--krem)">' + ikon('trash-2', 's') + '</span><div style="flex:1"><b>Hapus data tersimpan di browser ini</b><div class="kecil redup">Menghapus cache tampilan dan keluar dari panel di perangkat ini.</div></div><button class="btn hantu kecil" id="b-lokal">Hapus & Keluar</button></div></div>' +
      '<div class="kartu"><h3 class="judul-kartu">Pemeliharaan dari editor Apps Script</h3><div class="sub-kartu">Beberapa tindakan sensitif sengaja hanya bisa dijalankan pemilik dari editor Apps Script, bukan dari panel.</div><div class="tabel-wrap mt8"><table class="tabel"><thead><tr><th>Fungsi</th><th>Kegunaan</th></tr></thead><tbody>' +
      [['pasangPemicu', 'Memasang pemicu otomatis: kirim antrean WA tiap menit, tutup batch & pengingat harian, siaran dakwah terjadwal.'], ['rotasiSecretSesi', 'Mengganti kunci tanda tangan sesi. Semua pengguna harus masuk ulang. Pakai bila ada kecurigaan kebocoran.'], ['resetAksesDarurat', 'Membuat kode akses darurat baru (dicatat di log eksekusi) bila semua akun Pemilik terkunci.'], ['bersihkanCache', 'Sama seperti tombol di atas.'], ['isiContohData', 'Mengisi contoh produk, batch, artikel, dan voucher untuk uji coba. Jangan dijalankan di toko yang sudah berjalan.']].map(function (r) { return '<tr><td><code>' + r[0] + '()</code></td><td class="kecil">' + r[1] + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    $('#b-cache', isi).onclick = function () { tombolMuat(this, T('cache.bersihkan', {})).then(function () { Data.hapusSemua(); toast('Cache server dibersihkan.'); }, galat); };
    $('#b-lokal', isi).onclick = function () { konfirmasi('Hapus data browser?', 'Anda akan keluar dari panel di perangkat ini.', 'Hapus & Keluar').then(function (ya) { if (!ya) return; try { sessionStorage.clear(); } catch (e) { } Panel.keluar(); }); };
  });
}
