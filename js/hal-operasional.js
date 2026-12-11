/**
 * hal-operasional.js — Dashboard, Pesanan & verifikasi bayar, Batch PO, Produk & stok,
 * Penerimaan & QC, Alokasi, Pengiriman, Retur.
 */
var BULAN_ID = function (ym) { var p = String(ym).split('-'); return BLN[+p[1] - 1] + ' ' + String(p[0]).slice(2); };
/** Progres batch: terhadap minimal order bila diisi, terhadap kuota bila ada, selain itu cukup jumlah terpesan. */
function progresBatch(terpesan, b) {
  var moq = +b.moq || 0, kuota = +b.kuota || 0, acuan = moq || kuota;
  return { acuan: acuan, persen: acuan ? Math.min(100, Math.round(terpesan / acuan * 100)) : 0, tercapai: moq > 0 && terpesan >= moq, moq: moq,
    teks: moq ? 'Minimal order ' + moq + ' pcs' + (kuota ? ' · kuota ' + kuota : '') : kuota ? 'Kuota ' + kuota + ' pcs' : 'Tanpa minimal order' };
}
function barProgres(g, kelas) { return g.acuan ? '<div class="progres ' + (kelas || '') + ' ' + (g.tercapai ? 'sage' : '') + '"><i style="width:' + g.persen + '%"></i></div>' : ''; }
var STATUS_BATCH = ['Buka', 'Tutup', 'Produksi', 'Siap Kirim', 'Selesai'];
var WARNA_STATUS_BATCH = { 'Buka': '#B5176F', 'Tutup': '#C08A2A', 'Produksi': '#2F78B5', 'Siap Kirim': '#56704F', 'Selesai': '#6E6669', 'Batal': '#B3261E' };

// ================= DASHBOARD =================
halaman('dashboard', {
  judul: 'Dashboard', muat: function () { return [['dash.data', {}]]; },
  render: function (c) {
    return Q('dash.data', {}).then(function (d) {
      var k = d.kpi, modal = bolehModal(), s = c.hst; s.rentang = s.rentang || 'bulan';
      var jam = new Date().getHours(), salam = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
      var op = d.operasional || {};
      var tugas = [['menunggu_verifikasi', 'Bukti bayar menunggu verifikasi', '#/pesanan?tab=Menunggu', 'receipt'], ['siap_kemas', 'Pesanan siap dikemas', '#/kirim', 'package'], ['dikemas', 'Paket menunggu input resi', '#/kirim?tab=dikemas', 'truck'], ['po_dikirim', 'Kiriman produsen menunggu QC', '#/qc', 'package-check']];
      c.el.innerHTML = KH('Assalamu\'alaikum, ' + String(saya().nama || '').split(' ')[0], salam + '. Ringkasan bisnis Thafana per ' + tgl(hariIniStr()) + '.', '<a class="btn sek kecil" href="index.html" target="_blank" rel="noopener">' + ikon('store', 's') + ' Lihat toko</a>') +
        '<div class="grid-kpi">' +
        kpi('Omzet bulan ini', rp(k.omzet), ubahPersen(k.omzet_ubah), 'trending-up', Grafik.spark(d.tren_hari.map(function (x) { return x.omzet; }))) +
        kpi('Pesanan aktif', angka(k.pesanan_aktif), k.ready + ' ready · ' + k.po + ' PO', 'shopping-bag') +
        kpi('Piutang pelanggan', rp(k.piutang), k.n_piutang + ' pesanan belum lunas', 'hand-coins') +
        (modal ? kpi('Laba kotor bulan ini', rp(k.laba), 'Margin ' + String(k.margin).replace('.', ',') + '% · ' + (ubahPersen(k.laba_ubah) || ''), 'banknote') : '') +
        (modal ? kpi('Hutang ke produsen', rp(k.hutang), k.hutang_tempo3 ? '<span class="turun">' + k.hutang_tempo3 + ' PO jatuh tempo ≤ 3 hari</span>' : 'Tidak ada yang mendesak', 'landmark') : '') + '</div>' +
        '<div class="grid-dua"><div class="kartu"><div class="kartu-kepala"><div><h3 class="judul-kartu">Tren Omzet' + (modal ? ' & Laba Kotor' : '') + '</h3><div class="sub-kartu">' + (s.rentang === 'bulan' ? '6 bulan terakhir' : '30 hari terakhir') + ', tanpa pesanan batal</div></div>' +
        '<div class="tab-pil" style="margin:0"><button data-rentang="bulan" class="' + (s.rentang === 'bulan' ? 'aktif' : '') + '">6 Bulan</button><button data-rentang="hari" class="' + (s.rentang === 'hari' ? 'aktif' : '') + '">30 Hari</button></div></div><div id="g-tren"></div></div>' +
        '<div class="kartu"><h3 class="judul-kartu">Perlu Tindakan</h3><div class="sub-kartu">Pekerjaan operasional hari ini</div><div class="daftar-kecil">' +
        tugas.map(function (t) { var n = op[t[0]] || 0; return '<div><span class="ik-bulat" style="width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:' + (n ? 'var(--pink)' : 'var(--krem)') + ';color:var(--primer)">' + ikon(t[3], 's') + '</span><span style="flex:1">' + t[1] + '</span><b class="' + (n ? 'primer' : 'redup') + '">' + n + '</b><a class="btn hantu kecil ikon" href="' + t[2] + '" aria-label="Buka">' + ikon('chevron-right', 's') + '</a></div>'; }).join('') + '</div></div></div>' +
        '<div class="grid-dua mt16"><div class="kartu"><h3 class="judul-kartu">Batch PO Berjalan</h3><div class="sub-kartu">Pesanan masuk per batch pre-order</div>' +
        (d.batch.length ? '<div class="daftar-kecil">' + d.batch.map(function (b) { var g = progresBatch(b.terpesan, b); return '<div style="display:block"><div class="baris antara"><a href="#/batch?id=' + esc(b.id) + '"><b>' + esc(b.nama) + '</b></a>' + lencana(b.status) + '</div><div class="baris antara kecil redup mt8"><span><b>' + b.terpesan + ' pcs</b> · ' + g.teks + '</span><span>' + (b.status === 'Buka' ? 'Tutup ' + sisaWaktu(b.tutup) : b.estimasi ? 'Kirim ' + tglPendek(b.estimasi) : '') + '</span></div>' + barProgres(g, 'mt8') + '</div>'; }).join('') + '</div>' : kosong('Tidak ada batch berjalan', 'Buka batch PO baru dari menu Batch PO.', 'calendar-clock')) + '</div>' +
        '<div class="kartu"><h3 class="judul-kartu">Mitra Teratas</h3><div class="sub-kartu">Omzet bulan ini</div><div id="g-mitra"></div></div></div>' +
        (modal ? '<div class="grid-dua mt16"><div class="kartu"><h3 class="judul-kartu">Arus Kas Bulanan</h3><div class="sub-kartu">Uang masuk dari pelanggan dibanding pembayaran ke produsen</div><div id="g-kas"></div></div>' +
          '<div class="kartu"><h3 class="judul-kartu">Jatuh Tempo Produsen</h3><div class="sub-kartu">Tagihan PO yang belum lunas</div>' +
          (d.jatuh_tempo && d.jatuh_tempo.length ? '<div class="daftar-kecil">' + d.jatuh_tempo.map(function (j) { return '<div><span style="flex:1"><b>' + esc(j.produsen || j.id) + '</b><span class="kecil redup" style="display:block">' + esc(j.id) + ' · ' + tgl(j.jatuh_tempo) + '</span></span><span class="kanan"><b>' + rp(j.sisa) + '</b><span class="kecil ' + (j.hari <= 3 ? 'turun' : 'redup') + '" style="display:block">' + (j.hari < 0 ? 'Lewat ' + (-j.hari) + ' hari' : j.hari === 0 ? 'Hari ini' : j.hari + ' hari lagi') + '</span></span></div>'; }).join('') + '</div><a class="btn sek kecil mt8" href="#/hutang">Kelola pembayaran produsen</a>' : kosong('Tidak ada tagihan', 'Semua PO produsen sudah lunas.', 'circle-check')) + '</div></div>' : '');
      c.on('click', '[data-rentang]', function (e, b) { s.rentang = b.getAttribute('data-rentang'); c.muatUlang(); });
      c.gambar = function () {
        var t = s.rentang === 'bulan' ? d.tren_bulan : d.tren_hari, lbl = t.map(function (x) { return s.rentang === 'bulan' ? BULAN_ID(x.bulan) : tglPendek(x.hari); });
        var seri = [{ nama: 'Omzet', data: t.map(function (x) { return x.omzet; }) }]; if (modal) seri.push({ nama: 'Laba kotor', data: t.map(function (x) { return x.laba || 0; }) });
        Grafik.garis($('#g-tren', c.el), { label: lbl, seri: seri, format: rp, judul: 'Tren omzet' });
        Grafik.hbar($('#g-mitra', c.el), { baris: (d.top_mitra || []).map(function (m) { return { label: m.nama, sub: m.tipe + ' · ' + m.level, nilai: m.omzet }; }), format: rpSingkat });
        if (modal && $('#g-kas', c.el)) { if (d.arus_kas.some(function (a) { return a.masuk || a.keluar; })) Grafik.batang($('#g-kas', c.el), { label: d.arus_kas.map(function (a) { return BULAN_ID(a.bulan); }), seri: [{ nama: 'Masuk (DP & pelunasan)', data: d.arus_kas.map(function (a) { return a.masuk; }) }, { nama: 'Keluar ke produsen', data: d.arus_kas.map(function (a) { return a.keluar; }) }], format: rp }); else $('#g-kas', c.el).innerHTML = kosong('Belum ada transaksi', '', 'wallet'); }
      };
    });
  },
  setelah: function (c) { if (c.gambar) c.gambar(); }
});

// ================= PESANAN =================
var TAB_PESANAN = [['Semua', 'Semua'], ['Menunggu', 'Menunggu Verifikasi'], ['Baru', 'Baru'], ['Diproses', 'Diproses'], ['Dikemas', 'Dikemas'], ['Dikirim', 'Dikirim'], ['Selesai', 'Selesai'], ['Batal', 'Batal']];
halaman('pesanan', {
  judul: 'Pesanan & Verifikasi Bayar', muat: function () { return [['pesanan.list', { tab: 'Semua' }]]; },
  render: function (c) {
    var s = c.hst; if (c.q.tab) s.tab = c.q.tab; s.tab = s.tab || (BOOT.badge.pesanan ? 'Menunggu' : 'Semua'); s.q = s.q || ''; s.kanal = s.kanal || '';
    return Q('pesanan.list', { tab: 'Semua' }).then(function (d) {
      var saring = function () {
        var q = s.q.toLowerCase();
        return d.baris.filter(function (x) {
          if (s.tab === 'Menunggu' && !x.menunggu) return false;
          if (s.tab !== 'Semua' && s.tab !== 'Menunggu' && x.status !== s.tab) return false;
          if (s.kanal && x.kanal !== s.kanal) return false;
          return !q || (x.id + ' ' + x.nama + ' ' + x.hp + ' ' + x.batch).toLowerCase().indexOf(q) >= 0;
        });
      };
      var kolom = [
        { l: 'ID Pesanan', k: 'id', f: function (x) { return '<b>' + esc(x.id) + '</b><span class="kecil redup">' + tgl(x.tanggal, true) + '</span>'; } },
        { l: 'Pelanggan', k: 'nama', f: function (x) { return esc(x.nama) + '<span class="kecil redup">' + esc(x.hp) + (x.kota ? ' · ' + esc(x.kota) : '') + '</span>'; } },
        { l: 'Kanal', k: 'kanal', f: function (x) { return '<span class="lencana">' + esc(x.kanal) + '</span>'; } },
        { l: 'Batch', k: 'batch', f: function (x) { return x.batch ? '<span class="lencana l-po">' + esc(x.batch) + '</span>' : '<span class="lencana l-ready">Ready</span>'; } },
        { l: 'Total', k: 'total', rp: true, f: function (x) { return '<b>' + rp(x.total) + '</b>' + (x.dibayar && x.dibayar < x.total ? '<span class="kecil redup">dibayar ' + rp(x.dibayar) + '</span>' : ''); } },
        { l: 'Pembayaran', k: 'status_bayar', f: function (x) { return lencana(x.status_bayar) + (x.menunggu ? ' <span class="lencana l-menunggu">' + x.menunggu + ' bukti</span>' : ''); } },
        { l: 'Status', k: 'status', f: function (x) { return lencana(x.status); } }
      ];
      Ekspor.daftar('pesanan', function () { return { nama: 'pesanan', judul: 'Daftar Pesanan (' + s.tab + ')', kolom: [{ l: 'ID', k: 'id' }, { l: 'Tanggal', k: 'tanggal' }, { l: 'Nama', k: 'nama' }, { l: 'HP', k: 'hp' }, { l: 'Kota', k: 'kota' }, { l: 'Kanal', k: 'kanal' }, { l: 'Batch', k: 'batch' }, { l: 'Total', k: 'total', rp: true }, { l: 'Dibayar', k: 'dibayar', rp: true }, { l: 'Status Bayar', k: 'status_bayar' }, { l: 'Status', k: 'status' }, { l: 'Kurir', k: 'kurir' }, { l: 'Resi', k: 'resi' }], baris: saring() }; });
      c.el.innerHTML = KH('Pesanan', 'Verifikasi bukti transfer, pantau status, dan input pesanan dari WhatsApp.', Ekspor.tombol('pesanan') + (adalah('OWNER', 'ADMIN') ? '<button class="btn kecil" id="b-input-wa">' + ikon('plus', 's') + ' Input Pesanan WA</button>' : '')) +
        tabPil(TAB_PESANAN.map(function (t) { return [t[0], t[1], d.hitung[t[0]] || 0]; }), s.tab) +
        '<div class="bilah-alat"><label class="cari">' + ikon('search', 's') + '<input class="inp" id="p-cari" placeholder="Cari ID, nama, nomor WA, batch" value="' + esc(s.q) + '"></label>' +
        '<select class="inp" id="p-kanal"><option value="">Semua kanal</option>' + ['Web', 'WA', 'Reseller', 'Marketer'].map(function (k) { return '<option' + (s.kanal === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select><span class="spasi"></span><span class="kecil redup" id="p-jumlah"></span></div><div id="p-tabel"></div>';
      var tampil = function () { var b = saring(); $('#p-jumlah', c.el).textContent = b.length + ' pesanan'; $('#p-tabel', c.el).innerHTML = tabel(kolom, b, { id: 'id', kosong: ['Tidak ada pesanan', s.tab === 'Menunggu' ? 'Semua bukti transfer sudah diverifikasi. Alhamdulillah.' : 'Coba ubah filter atau kata kunci.', 'receipt'] }); };
      tampil();
      c.on('click', '[data-tab]', function (e, b) { s.tab = b.getAttribute('data-tab'); $$('.tab-pil button', c.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); tampil(); });
      $('#p-cari', c.el).addEventListener('input', debounce(function (e) { s.q = e.target.value.trim(); tampil(); }, 150));
      $('#p-kanal', c.el).onchange = function (e) { s.kanal = e.target.value; tampil(); };
      c.on('click', 'tr[data-id]', function (e, tr) { bukaPesanan(tr.getAttribute('data-id'), c); });
      if ($('#b-input-wa', c.el)) $('#b-input-wa', c.el).onclick = function () { formPesananWA(c); };
      if (c.q.id && !c.diam) bukaPesanan(c.q.id, c);
    });
  }
});
function bukaPesanan(id, c) {
  Laci.buka({ judul: 'Pesanan ' + id, siap: function (L) {
    var muat = function () {
      T('pesanan.detail', { id: id }).then(function (d) {
        var p = d.pesanan, sisa = Math.max(0, +p.total - +p.dibayar), boleh = adalah('OWNER', 'ADMIN'), verif = adalah('OWNER', 'ADMIN', 'KEUANGAN');
        L.isi.innerHTML = '<div class="baris wrap mb16">' + lencana(p.status) + lencana(p.status_bayar) + '<span class="lencana">' + esc(p.kanal) + '</span>' + (d.mitra ? '<span class="lencana l-primer">' + esc(d.mitra.tipe + ': ' + d.mitra.nama + ' (' + d.mitra.kode + ')') + '</span>' : '') + '</div>' +
          '<div class="blok"><h4>Pelanggan</h4><dl class="dl"><dt>Nama</dt><dd>' + esc(p.nama) + '</dd><dt>WhatsApp</dt><dd><a href="' + waUrl(p.hp, 'Assalamu\'alaikum ' + p.nama + ', terkait pesanan ' + p.id + ' di Thafana Syar\'i.') + '" target="_blank" rel="noopener">' + esc(p.hp) + '</a></dd><dt>Alamat</dt><dd>' + esc(p.alamat) + (p.kota ? ', ' + esc(p.kota) : '') + '</dd><dt>Kurir</dt><dd>' + esc(p.kurir || '-') + (p.resi ? ' · ' + esc(p.resi) : '') + '</dd>' + (p.catatan ? '<dt>Catatan</dt><dd>' + esc(p.catatan) + '</dd>' : '') + '</dl></div>' +
          '<div class="blok"><h4>Item</h4>' + d.item.map(function (i) { return '<div class="baris antara kecil" style="padding:4px 0"><span>' + esc(i.nama) + ' <span class="redup">' + esc(i.ukuran + ' · ' + i.warna) + ' ×' + i.qty + '</span>' + (i.batch_id ? ' <span class="lencana l-po">' + esc(i.batch_id) + '</span>' : '') + (i.batch_id ? ' <span class="redup">alokasi ' + i.qty_alokasi + '/' + i.qty + '</span>' : '') + '</span><b>' + rp(i.subtotal) + '</b></div>'; }).join('') +
          '<div class="ornamen" style="margin:10px 0"></div><dl class="dl"><dt>Subtotal</dt><dd>' + rp(p.subtotal) + '</dd>' + (+p.diskon ? '<dt>Diskon ' + esc(p.voucher || '') + '</dt><dd>-' + rp(p.diskon) + '</dd>' : '') + '<dt>Ongkir</dt><dd>' + rp(p.ongkir) + '</dd><dt><b>Total</b></dt><dd><b>' + rp(p.total) + '</b></dd><dt>Skema</dt><dd>' + esc(p.mode_bayar) + (p.mode_bayar === 'DP' ? ' (DP ' + rp(p.wajib_dp) + ')' : '') + '</dd><dt>Dibayar</dt><dd class="sukses">' + rp(p.dibayar) + '</dd><dt>Sisa</dt><dd class="primer">' + rp(sisa) + '</dd>' +
          (bolehModal() ? '<dt>HPP</dt><dd>' + rp(d.item.reduce(function (a, i) { return a + (i.modal || 0) * i.qty; }, 0)) + '</dd>' : '') + '</dl></div>' +
          '<div class="blok"><div class="baris antara mb8"><h4 style="margin:0">Pembayaran</h4>' + (p.status !== 'Batal' && sisa > 0 && verif ? '<button class="btn sek kecil" data-catat-bayar>' + ikon('upload', 's') + ' Catat pembayaran</button>' : '') + '</div>' +
          (d.bayar.length ? d.bayar.map(function (b) {
            return '<div class="bukti-kartu"><div class="bukti-img" data-bukti="' + esc(b.bukti_id) + '">' + (b.bukti_id ? ikon('image', 'l') + '<span class="mini">Lihat bukti</span>' : ikon('image')) + '</div><div><div class="baris antara"><b>' + esc(b.jenis) + ' · ' + esc(b.metode) + '</b>' + lencana(b.status) + '</div>' +
              '<div class="kecil redup">' + tgl(b.waktu, true) + (b.no_kwitansi ? ' · ' + esc(b.no_kwitansi) : '') + (b.diverifikasi_oleh ? ' · oleh ' + esc(b.diverifikasi_oleh) : '') + '</div>' +
              (b.status === 'Menunggu' && verif ? '<div class="fld mt8" style="margin-bottom:8px"><label class="kecil">Nominal diterima (cek mutasi)</label><input class="inp" data-rp inputmode="numeric" data-nominal="' + esc(b.id) + '" value="' + angka(b.nominal) + '"></div><div class="baris"><button class="btn sukses kecil" data-terima="' + esc(b.id) + '">' + ikon('circle-check', 's') + ' Verifikasi</button><button class="btn bahaya-garis kecil" data-tolak="' + esc(b.id) + '">' + ikon('circle-x', 's') + ' Tolak</button></div>' : '<div class="tebal mt8">' + rp(b.nominal) + '</div>') +
              (b.catatan ? '<div class="kecil redup mt8">' + esc(b.catatan) + '</div>' : '') + '</div></div>';
          }).join('') : '<p class="kecil redup">Belum ada pembayaran.</p>') + '</div>' +
          (d.komisi.length ? '<div class="blok"><h4>Komisi mitra</h4>' + d.komisi.map(function (k) { return '<div class="baris antara kecil"><span>' + esc(k.id) + ' · ' + k.persen + '% dari ' + rp(k.dasar) + '</span><span>' + rp(k.nominal) + ' ' + lencana(k.status) + '</span></div>'; }).join('') + '</div>' : '');
        L.setKaki('<a class="btn hantu kecil" href="' + linkInvoice(p.id, d.sig) + '" target="_blank" rel="noopener">' + ikon('file-text', 's') + ' Invoice</a><button class="btn hantu kecil" data-salin-inv>' + ikon('link', 's') + ' Salin link invoice</button>' +
          (boleh && p.status !== 'Batal' && p.status !== 'Selesai' ? '<button class="btn hantu kecil" data-ubah>' + ikon('pencil', 's') + ' Ubah</button><button class="btn bahaya-garis kecil" data-batal>' + ikon('ban', 's') + ' Batalkan</button>' : '') +
          '<a class="btn wa kecil" target="_blank" rel="noopener" href="' + waUrl(p.hp, 'Assalamu\'alaikum ' + p.nama + ', berikut invoice pesanan ' + p.id + ': ' + d.link) + '">' + ikon('message-circle', 's') + ' Kirim WA</a>');
        var selesai = function (pesan) { toast(pesan); muat(); Router.tampilkan({ diam: true }); setelahTulisPanel(); };
        $$('[data-bukti]', L.el).forEach(function (x) { x.onclick = function () { if (x.getAttribute('data-bukti')) lihatBukti(x.getAttribute('data-bukti')); }; });
        $$('[data-terima]', L.el).forEach(function (b) { b.onclick = function () { var id2 = b.getAttribute('data-terima'), n = Number($('[data-nominal="' + id2 + '"]', L.el).value.replace(/\D/g, '')); tombolMuat(b, T('pesanan.verifikasi', { pembayaran_id: id2, terima: true, nominal: n })).then(function () { selesai('Pembayaran terverifikasi. Kwitansi & notifikasi WA dibuat.'); }, galat); }; });
        $$('[data-tolak]', L.el).forEach(function (b) { b.onclick = function () { bukaForm({ judul: 'Tolak bukti pembayaran', ukuran: 'sempit', label: 'Tolak', fields: [{ n: 'catatan', l: 'Alasan penolakan (dikirim ke pelanggan)', t: 'textarea', wajib: true, penuh: true, ph: 'Contoh: nominal belum masuk ke rekening kami' }], simpan: function (f) { return T('pesanan.verifikasi', { pembayaran_id: b.getAttribute('data-tolak'), terima: false, catatan: f.catatan }).then(function () { selesai('Bukti ditolak, pelanggan diberi tahu.'); }); } }); }; });
        $('[data-salin-inv]', L.el).onclick = function () { salin(d.link, 'Link invoice'); };
        var cb = $('[data-catat-bayar]', L.el); if (cb) cb.onclick = function () { catatBayarAdmin(p, d.sig, sisa, selesai); };
        var ub = $('[data-ubah]', L.el); if (ub) ub.onclick = function () { bukaForm({ judul: 'Ubah data pesanan', data: p, fields: [{ n: 'nama', l: 'Nama', wajib: true }, { n: 'hp', l: 'WhatsApp', wajib: true }, { n: 'alamat', l: 'Alamat', t: 'textarea', penuh: true }, { n: 'kota', l: 'Kota' }, { n: 'kurir', l: 'Kurir' }, { n: 'ongkir', l: 'Ongkir', t: 'rp', bantu: 'Mengubah ongkir akan menghitung ulang total.' }, { n: 'catatan', l: 'Catatan', t: 'textarea', penuh: true }], simpan: function (f) { return T('pesanan.ubah', Object.assign({ id: p.id }, f)).then(function () { selesai('Data pesanan diperbarui.'); }); } }); };
        var bt = $('[data-batal]', L.el); if (bt) bt.onclick = function () { bukaForm({ judul: 'Batalkan pesanan ' + p.id, ukuran: 'sempit', label: 'Batalkan Pesanan', info: '<p class="kecil">Stok barang Ready dikembalikan dan komisi mitra dibatalkan. Pengembalian dana (bila ada) dilakukan manual.</p>', fields: [{ n: 'alasan', l: 'Alasan', t: 'textarea', wajib: true, penuh: true }], simpan: function (f) { return T('pesanan.batal', { id: p.id, alasan: f.alasan }).then(function () { selesai('Pesanan dibatalkan.'); }); } }); };
      }, function (e) { L.isi.innerHTML = kosong('Gagal memuat', e.message, 'circle-alert'); });
    };
    muat();
  } });
}
function catatBayarAdmin(p, sig, sisa, selesai) {
  var dataUrl = '';
  var m = bukaForm({ judul: 'Catat pembayaran ' + p.id, ukuran: 'sempit', label: 'Simpan Pembayaran', info: '<p class="kecil redup">Untuk transfer yang dikirim pelanggan lewat WhatsApp. Setelah disimpan, verifikasi di daftar pembayaran.</p><div class="dropzone mb16" id="dz-admin">' + ikon('camera', 'l') + '<div class="kecil mt8">Unggah foto bukti transfer</div></div>',
    fields: [{ n: 'nominal', l: 'Nominal', t: 'rp', wajib: true, penuh: true, awal: sisa }, { n: 'metode', l: 'Metode', t: 'select', opsi: ['Transfer', 'Tunai', 'QRIS'], penuh: true }],
    siap: function (mm) { pasangDropzone($('#dz-admin', mm.el), function (u) { dataUrl = u; }); },
    simpan: function (f) { if (!dataUrl) { toast('Unggah foto bukti dulu.', 'peringatan'); return Promise.reject(null); } return T('bayar.unggah', { id: p.id, sig: sig, data_url: dataUrl, nominal: f.nominal, metode: f.metode }, { batasMs: 90000 }).then(function () { selesai('Pembayaran dicatat, menunggu verifikasi.'); }); } });
  return m;
}
function formPesananWA(c) {
  Q('produk.list').then(function (produk) {
    var opsiVarian = [];
    produk.filter(function (p) { return p.aktif; }).forEach(function (p) { p.varian.filter(function (v) { return v.aktif; }).forEach(function (v) { opsiVarian.push([v.id, p.nama + ' · ' + v.ukuran + ' · ' + v.warna + (p.tipe === 'PO' ? ' (PO)' : ' (stok ' + v.stok + ')'), p.harga]); }); });
    var baris = [{ varian_id: '', qty: 1 }];
    var ongkir = []; try { ongkir = (BOOT.toko && BOOT.toko.ongkir) || []; } catch (e) { }
    var gambarItem = function (el) {
      el.innerHTML = '<table class="tabel matriks-varian"><thead><tr><th>Produk & varian</th><th style="width:90px">Qty</th><th style="width:40px"></th></tr></thead><tbody>' + baris.map(function (b, i) {
        return '<tr><td><select class="inp mini" data-v="' + i + '"><option value="">Pilih varian…</option>' + opsiVarian.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === b.varian_id ? ' selected' : '') + '>' + esc(o[1]) + ' · ' + rp(o[2]) + '</option>'; }).join('') + '</select></td><td><input class="inp mini" type="number" min="1" data-q="' + i + '" value="' + b.qty + '"></td><td><button type="button" class="btn hantu ikon kecil" data-h="' + i + '">' + ikon('trash-2', 's') + '</button></td></tr>';
      }).join('') + '</tbody></table><button type="button" class="btn hantu kecil mt8" data-tambah-item>' + ikon('plus', 's') + ' Tambah item</button>';
    };
    bukaForm({ judul: 'Input pesanan dari WhatsApp', label: 'Buat Pesanan',
      fields: [{ t: 'seksi', l: 'Pelanggan' }, { n: 'nama', l: 'Nama', wajib: true }, { n: 'hp', l: 'Nomor WhatsApp', wajib: true, ph: '08xxxxxxxxxx' }, { n: 'alamat', l: 'Alamat lengkap', t: 'textarea', wajib: true, penuh: true }, { n: 'kota', l: 'Kota' },
        { n: 'kurir', l: 'Kurir', wajib: true, ph: 'JNE REG' }, { n: 'ongkir', l: 'Ongkir', t: 'rp', awal: 0 }, { n: 'mode_bayar', l: 'Skema bayar (bila ada PO)', t: 'select', opsi: [['DP', 'DP'], ['Lunas', 'Lunas']] }, { n: 'voucher', l: 'Kode voucher' }, { n: 'catatan', l: 'Catatan', penuh: true },
        { t: 'seksi', l: 'Item pesanan' }, { t: 'html', html: '<div id="item-wa"></div>' }],
      siap: function (m) {
        var el = $('#item-wa', m.el); gambarItem(el);
        el.addEventListener('change', function (e) { var t = e.target; if (t.dataset.v) baris[+t.dataset.v].varian_id = t.value; if (t.dataset.q) baris[+t.dataset.q].qty = Math.max(1, +t.value || 1); });
        el.addEventListener('click', function (e) { var t = e.target.closest('button'); if (!t) return; if (t.hasAttribute('data-tambah-item')) { baris.push({ varian_id: '', qty: 1 }); gambarItem(el); } if (t.dataset.h) { baris.splice(+t.dataset.h, 1); if (!baris.length) baris.push({ varian_id: '', qty: 1 }); gambarItem(el); } });
      },
      simpan: function (f) {
        var items = baris.filter(function (b) { return b.varian_id; });
        if (!items.length) { toast('Pilih minimal satu varian.', 'peringatan'); return Promise.reject(null); }
        f.items = items;
        return T('pesanan.inputWA', f).then(function (r) { toast('Pesanan ' + r.id + ' dibuat. Total ' + rp(r.total) + ', bayar sekarang ' + rp(r.wajib) + '.'); Router.tampilkan({ diam: true }); setTimeout(function () { bukaPesanan(r.id, c); }, 400); });
      } });
  }, galat);
}

// ================= BATCH PO =================
halaman('batch', {
  judul: 'Batch PO', muat: function () { return [['batch.list', {}]]; },
  render: function (c) {
    return Promise.all([Q('batch.list', {}), Q('produk.list')]).then(function (h) {
      var daftar = h[0], produk = h[1], s = c.hst; s.batal = !!s.batal;
      var kol = STATUS_BATCH.concat(s.batal ? ['Batal'] : []);
      c.el.innerHTML = KH('Batch PO', 'Satu batch = satu periode pre-order per produk untuk pelanggan. PO ke produsen dibuat dari rekap kebutuhan semua pesanan di menu PO Produsen.', '<label class="cek kecil"><input type="checkbox" id="b-tampil-batal"' + (s.batal ? ' checked' : '') + '> Tampilkan batch batal</label>' + (adalah('OWNER', 'ADMIN') ? '<button class="btn kecil" id="b-batch-baru">' + ikon('plus', 's') + ' Buka Batch Baru</button>' : '')) +
        '<div class="kanban">' + kol.map(function (st) {
          var isi = daftar.filter(function (b) { return b.status === st; });
          return '<div class="kolom-kanban"><h4><span class="titik" style="width:8px;height:8px;border-radius:50%;display:inline-block;background:' + WARNA_STATUS_BATCH[st] + '"></span>' + st + '<b>' + isi.length + '</b></h4>' +
            isi.map(function (b) { var g = progresBatch(b.terpesan, b);
              return '<div class="kartu-batch" data-batch="' + esc(b.id) + '"><div class="baris" style="align-items:flex-start">' + fotoKecil(b.foto) + '<div style="min-width:0"><div class="mini redup">' + esc(b.id) + '</div><b style="font-size:13.5px;line-height:1.3;display:block">' + esc(b.nama) + '</b><div class="kecil redup">' + tglPendek(b.tgl_buka) + ' – ' + tglPendek(b.tgl_tutup) + '</div></div></div>' +
                '<div class="baris antara kecil mt8"><span>' + g.teks + '</span><b class="' + (g.tercapai ? 'sukses' : '') + '">' + b.terpesan + ' pcs</b></div>' + barProgres(g, 'mt8') +
                (st === 'Buka' ? '<div class="kecil mt8 ' + (g.moq && b.terpesan < g.moq ? 'turun' : 'redup') + '">' + ikon('timer', 's') + ' ' + sisaWaktu(b.tgl_tutup) + (g.moq && b.terpesan < g.moq ? ' · kurang ' + (g.moq - b.terpesan) : '') + '</div>' : '') + '</div>';
            }).join('') + (isi.length ? '' : '<p class="kecil redup tengah" style="padding:16px 0">Kosong</p>') + '</div>';
        }).join('') + '</div>';
      $('#b-tampil-batal', c.el).onchange = function (e) { s.batal = e.target.checked; c.muatUlang(); };
      c.on('click', '[data-batch]', function (e, k) { bukaBatch(k.getAttribute('data-batch'), c, daftar); });
      var bb = $('#b-batch-baru', c.el); if (bb) bb.onclick = function () { formBatch(null, produk, c); };
      if (c.q.id && !c.diam) bukaBatch(c.q.id, c, daftar);
    });
  }
});
function formBatch(b, produk, c) {
  Q('produsen.list').then(function (prd) {
    var poProduk = produk.filter(function (p) { return p.tipe === 'PO'; });
    if (!b && !poProduk.length) return toast('Belum ada produk bertipe PO. Tambahkan di menu Produk & Stok.', 'peringatan');
    bukaForm({ judul: b ? 'Ubah batch ' + b.id : 'Buka batch PO baru', data: b || { tgl_buka: hariIniStr(), tgl_tutup: hariIniStr(10) + ' 23:59', dp_persen: 50, moq: 0, kuota: 0, estimasi_kirim: hariIniStr(35) },
      fields: [{ n: 'produk_id', l: 'Produk PO', t: 'select', wajib: true, opsi: poProduk.map(function (p) { return [p.id, p.nama]; }), kosong: 'Pilih produk', attr: b ? ' disabled' : '' }, { n: 'nama', l: 'Nama batch', ph: 'Contoh: Aisyah Set — Batch 2' },
        { n: 'tgl_buka', l: 'Tanggal buka', t: 'date' }, { n: 'tgl_tutup', l: 'Ditutup pada', t: 'datetime', wajib: true }, { n: 'kuota', l: 'Kuota maksimal (pcs)', t: 'num', wajib: true, bantu: 'Isi 0 bila tanpa batas.' }, { n: 'moq', l: 'Minimal order (opsional)', t: 'num', bantu: 'Biarkan 0 bila tanpa minimal order.' },
        { n: 'dp_persen', l: 'DP (%)', t: 'num' }, { n: 'estimasi_kirim', l: 'Estimasi kirim ke pelanggan', t: 'date' }, { n: 'produsen_id', l: 'Produsen', t: 'select', kosong: 'Pilih produsen', opsi: prd.map(function (x) { return [x.id, x.nama]; }) }, { n: 'catatan', l: 'Catatan internal', penuh: true }],
      simpan: function (d) { if (b) { d.id = b.id; d.produk_id = b.produk_id; } return T('batch.simpan', d).then(function (r) { toast('Batch ' + r.id + ' disimpan.'); Router.tampilkan({ diam: true }); setelahTulisPanel(); }); } });
  }, galat);
}
function bukaBatch(id, c, daftar) {
  Laci.buka({ judul: 'Batch ' + id, siap: function (L) {
    var muat = function () {
      T('batch.rekap', { id: id }).then(function (r) {
        var b = r.batch, boleh = adalah('OWNER', 'ADMIN'), g = progresBatch(r.total, b);
        L.setJudul(b.nama);
        L.isi.innerHTML = '<div class="baris wrap mb16">' + lencana(b.status) + '<span class="lencana">' + esc(b.id) + '</span>' + (g.moq ? '<span class="lencana ' + (r.moq_tercapai ? 'l-sukses' : 'l-menunggu') + '">' + (r.moq_tercapai ? 'Minimal order tercapai' : 'Minimal order belum tercapai') + '</span>' : '') + '</div>' +
          '<div class="grid-kpi" style="grid-template-columns:repeat(3,1fr)">' + kpi('Terpesan', r.total + ' pcs', g.acuan ? g.teks : 'tanpa minimal order') + kpi('Pesanan', r.jumlah_pesanan, 'pelanggan') + kpi(b.status === 'Buka' ? 'Ditutup' : 'Estimasi kirim', b.status === 'Buka' ? sisaWaktu(b.tgl_tutup) : tgl(b.estimasi_kirim), b.status === 'Buka' ? tgl(b.tgl_tutup, true) : '') + '</div>' +
          barProgres(g, 'mb16') +
          '<div class="blok"><h4>Rekap per varian</h4><table class="tabel"><thead><tr><th>Ukuran</th><th>Warna</th><th class="kanan">Qty</th><th class="kanan">Teralokasi</th></tr></thead><tbody>' + r.baris.map(function (x) { return '<tr><td>' + esc(x.ukuran) + '</td><td>' + esc(x.warna) + '</td><td class="kanan"><b>' + x.qty + '</b></td><td class="kanan">' + x.teralokasi + '</td></tr>'; }).join('') + '</tbody><tfoot><tr><td colspan="2">Total</td><td class="kanan">' + r.total + '</td><td></td></tr></tfoot></table></div>' +
          (r.po.length ? '<div class="blok"><h4>PO produsen</h4>' + r.po.map(function (x) { return '<div class="baris antara kecil"><a href="#/po?id=' + esc(x.id) + '">' + esc(x.id) + '</a>' + lencana(x.status) + '</div>'; }).join('') + '</div>' : '') +
          '<div class="blok"><h4>Pesanan dalam batch</h4>' + (r.pesanan.length ? r.pesanan.map(function (x) { return '<div class="baris antara kecil" style="padding:4px 0"><a href="#/pesanan?id=' + esc(x.id) + '">' + esc(x.id) + '</a><span style="flex:1;margin-left:8px">' + esc(x.nama) + '</span><span>' + rp(x.dibayar) + ' / ' + rp(x.total) + ' ' + lencana(x.status_bayar) + '</span></div>'; }).join('') : '<p class="kecil redup">Belum ada pesanan.</p>') + '</div>';
        var kaki = '';
        if (boleh) {
          if (b.status === 'Buka') kaki += '<button class="btn hantu kecil" data-a="ubah">' + ikon('pencil', 's') + ' Ubah</button><button class="btn sek kecil" data-a="perpanjang">' + ikon('calendar', 's') + ' Perpanjang</button><button class="btn kecil" data-a="tutup">' + ikon('lock', 's') + ' Tutup Batch</button>';
          if (b.status === 'Tutup') kaki += '<button class="btn bahaya-garis kecil" data-a="batalkan">' + ikon('ban', 's') + ' Batalkan & refund</button><button class="btn sek kecil" data-a="perpanjang">' + ikon('calendar', 's') + ' Buka lagi</button><a class="btn sek kecil" href="#/po?lihat=kebutuhan">' + ikon('list-checks', 's') + ' Kebutuhan PO</a><button class="btn kecil" data-a="Produksi">Tandai Produksi</button>';
          if (b.status === 'Produksi') kaki += '<button class="btn sek kecil" data-a="Siap Kirim">Tandai Siap Kirim</button>';
          if (b.status === 'Siap Kirim') kaki += '<a class="btn sek kecil" href="#/alokasi?batch=' + esc(b.id) + '">' + ikon('split', 's') + ' Alokasi</a><button class="btn kecil" data-a="Selesai">Tandai Selesai</button>';
        }
        L.setKaki(kaki);
        var ok = function (pesan) { toast(pesan); muat(); Router.tampilkan({ diam: true }); setelahTulisPanel(); };
        $$('[data-a]', L.el).forEach(function (btn) { btn.onclick = function () {
          var a = btn.getAttribute('data-a');
          if (a === 'ubah') return Q('produk.list').then(function (pr) { formBatch(b, pr, c); });
          if (a === 'perpanjang') return bukaForm({ judul: 'Perpanjang batch', ukuran: 'sempit', data: { tgl_tutup: hariIniStr(7) + ' 23:59' }, fields: [{ n: 'tgl_tutup', l: 'Ditutup pada', t: 'datetime', wajib: true, penuh: true }], simpan: function (f) { return T('batch.status', { id: b.id, aksi: 'perpanjang', tgl_tutup: f.tgl_tutup }).then(function () { ok('Batch diperpanjang sampai ' + tgl(f.tgl_tutup, true) + '.'); }); } });
          if (a === 'batalkan') return konfirmasi('Batalkan batch ' + b.id + '?', 'Semua pesanan dalam batch dibatalkan dan pelanggan diberi tahu. DP dikembalikan manual sesuai kebijakan PO.', 'Batalkan Batch', true).then(function (ya) { if (ya) T('batch.status', { id: b.id, aksi: 'batalkan' }).then(function (x) { ok(x.pesanan_dibatalkan + ' pesanan dibatalkan.'); }, galat); });
          if (a === 'tutup') return konfirmasi('Tutup batch ' + b.id + '?', 'Pelanggan tidak bisa memesan lagi di batch ini.', 'Tutup Batch').then(function (ya) {
            if (!ya) return;
            T('batch.status', { id: b.id, aksi: 'tutup' }).then(function (x) {
              ok('Batch ditutup dengan ' + x.total + ' pcs.');
              if (x.moq_kurang) Modal.buka({ judul: 'Minimal order belum tercapai', ukuran: 'sempit', isi: '<div class="kotak-galat">' + ikon('triangle-alert', 's') + '<div>Pesanan baru <b>' + x.total + ' pcs</b> dari minimal order <b>' + x.moq + ' pcs</b>. Pilih tindakan untuk batch ini.</div></div><p class="kecil redup">Anda juga bisa tetap lanjut bila produsen bersedia memproduksi di bawah minimal order.</p>',
                kaki: '<button class="btn abu" data-tutup>Tetap lanjut</button><button class="btn sek" data-m="perpanjang" data-tutup>Perpanjang</button><button class="btn bahaya" data-m="batalkan" data-tutup>Batalkan & Refund</button>',
                siap: function (m) { $$('[data-m]', m.el).forEach(function (z) { z.addEventListener('click', function () { setTimeout(function () { var t = $('[data-a="' + z.getAttribute('data-m') + '"]', L.el); if (t) t.click(); }, 300); }); }); } });
            }, galat);
          });
          T('batch.status', { id: b.id, aksi: a }).then(function () { ok('Status batch: ' + a + '.'); }, galat);
        }; });
      }, function (e) { L.isi.innerHTML = kosong('Gagal memuat', e.message, 'circle-alert'); });
    };
    muat();
  } });
}

// ================= PRODUK & STOK =================
halaman('produk', {
  judul: 'Produk & Stok', muat: function () { return [['produk.list']]; },
  render: function (c) {
    return Q('produk.list').then(function (produk) {
      var s = c.hst; s.q = s.q || ''; s.tipe = s.tipe || ''; var boleh = adalah('OWNER', 'ADMIN');
      var saring = function () { var q = s.q.toLowerCase(); return produk.filter(function (p) { return (!s.tipe || p.tipe === s.tipe) && (!q || (p.nama + ' ' + p.kategori + ' ' + p.id).toLowerCase().indexOf(q) >= 0); }); };
      var kolom = [
        { l: 'Produk', k: 'nama', f: function (p) { return '<div class="baris">' + fotoKecil(p.foto[0]) + '<div><b>' + esc(p.nama) + '</b><span class="kecil redup">' + esc(p.id + ' · ' + p.kategori) + '</span></div></div>'; } },
        { l: 'Tipe', k: 'tipe', f: function (p) { return lencana(p.tipe === 'PO' ? 'PO' : 'Ready') + (p.aktif ? '' : ' <span class="lencana l-batal">Nonaktif</span>'); } },
        { l: 'Harga', k: 'harga', rp: true },
        { l: 'Varian', f: function (p) { return p.varian.length + ' (' + p.ukuran.join('/') + ')'; } },
        { l: 'Stok', k: 'stok', kanan: true, f: function (p) { var tipis = p.varian.filter(function (v) { return v.aktif && v.stok > 0 && v.stok <= 2; }).length; return '<b>' + p.stok + '</b>' + (p.tipe === 'Ready' && tipis ? '<span class="kecil turun">' + tipis + ' varian menipis</span>' : ''); } },
        { l: 'Batch aktif', f: function (p) { return p.batch ? '<a href="#/batch?id=' + esc(p.batch.id) + '">' + esc(p.batch.id) + '</a><span class="kecil redup">' + p.batch.terpesan + ' pcs terpesan' + (p.batch.moq ? ' / min. ' + p.batch.moq : '') + '</span>' : '-'; } }
      ];
      Ekspor.daftar('stok', function () { var b = []; saring().forEach(function (p) { p.varian.forEach(function (v) { b.push({ produk: p.nama, tipe: p.tipe, ukuran: v.ukuran, warna: v.warna, sku: v.sku, stok: v.stok, modal: v.harga_modal, harga: p.harga }); }); }); return { nama: 'stok-produk', judul: 'Stok per Varian', kolom: [{ l: 'Produk', k: 'produk' }, { l: 'Tipe', k: 'tipe' }, { l: 'Ukuran', k: 'ukuran' }, { l: 'Warna', k: 'warna' }, { l: 'SKU', k: 'sku' }, { l: 'Stok', k: 'stok' }, { l: 'Harga jual', k: 'harga', rp: true }].concat(bolehModal() ? [{ l: 'Harga modal', k: 'modal', rp: true }] : []), baris: b }; });
      c.el.innerHTML = KH('Produk & Stok', 'Kelola katalog, foto, varian ukuran-warna, harga, dan stok.', Ekspor.tombol('stok') + (boleh ? '<button class="btn kecil" id="b-produk-baru">' + ikon('plus', 's') + ' Tambah Produk</button>' : '')) +
        '<div class="bilah-alat"><label class="cari">' + ikon('search', 's') + '<input class="inp" id="pr-cari" placeholder="Cari nama, kategori, kode" value="' + esc(s.q) + '"></label><select class="inp" id="pr-tipe"><option value="">Semua tipe</option><option value="PO"' + (s.tipe === 'PO' ? ' selected' : '') + '>Pre-order</option><option value="Ready"' + (s.tipe === 'Ready' ? ' selected' : '') + '>Ready</option></select></div><div id="pr-tabel"></div>';
      var tampil = function () { $('#pr-tabel', c.el).innerHTML = tabel(kolom, saring(), { id: 'id', kosong: ['Belum ada produk', 'Tambahkan produk pertama Anda.', 'shirt'] }); };
      tampil();
      $('#pr-cari', c.el).addEventListener('input', debounce(function (e) { s.q = e.target.value.trim(); tampil(); }, 150));
      $('#pr-tipe', c.el).onchange = function (e) { s.tipe = e.target.value; tampil(); };
      c.on('click', 'tr[data-id]', function (e, tr) { var p = produk.filter(function (x) { return x.id === tr.getAttribute('data-id'); })[0]; if (boleh) formProduk(p); else lihatStok(p); });
      var nb = $('#b-produk-baru', c.el); if (nb) nb.onclick = function () { formProduk(null); };
    });
  }
});
function lihatStok(p) {
  Laci.buka({ judul: p.nama, isi: '<table class="tabel"><thead><tr><th>Ukuran</th><th>Warna</th><th>SKU</th><th class="kanan">Stok</th></tr></thead><tbody>' + p.varian.map(function (v) { return '<tr><td>' + esc(v.ukuran) + '</td><td><span class="swatch" style="display:inline-block;width:12px;height:12px;border-radius:50%;background:' + esc(v.warna_hex || '#eee') + '"></span> ' + esc(v.warna) + '</td><td>' + esc(v.sku) + '</td><td class="kanan"><b>' + v.stok + '</b></td></tr>'; }).join('') + '</tbody></table>' });
}
function formProduk(p) { Q('produsen.list', {}).then(function (prd) { formProdukIsi(p, prd); }, galat); }
function formProdukIsi(p, prd) {
  var modal = bolehModal(), foto = p ? p.foto.slice() : [], varian = p ? p.varian.map(function (v) { return Object.assign({}, v); }) : [];
  var kat = (BOOT.toko.kategori || []).filter(String);
  var gambarFoto = function (el) {
    el.innerHTML = '<div class="foto-daftar">' + foto.map(function (f, i) { return '<div class="foto-item"><img src="' + esc(gambar(f, 300)) + '" alt=""><button type="button" data-hapus-foto="' + i + '" aria-label="Hapus foto">' + ikon('x', 's') + '</button></div>'; }).join('') + '<button type="button" class="foto-tambah" data-tambah-foto aria-label="Tambah foto">' + ikon('camera') + '</button></div><span class="bantu">Foto pertama menjadi sampul. Disimpan di Google Drive, dikompres otomatis.</span>';
  };
  var gambarVarian = function (el) {
    el.innerHTML = '<div class="baris wrap mb8"><input class="inp" style="max-width:220px" id="gen-ukuran" placeholder="Ukuran: S,M,L,XL"><input class="inp" style="max-width:260px" id="gen-warna" placeholder="Warna: Dusty Pink #D8A7B1, Sage #8FA58A"><button type="button" class="btn sek kecil" data-gen>' + ikon('layers', 's') + ' Buat kombinasi</button></div>' +
      (varian.length ? '<div class="tabel-wrap"><table class="tabel matriks-varian"><thead><tr><th>Ukuran</th><th>Warna</th><th>Hex</th><th>Stok</th>' + (modal ? '<th>Harga modal</th>' : '') + '<th>Aktif</th></tr></thead><tbody>' + varian.map(function (v, i) {
        return '<tr><td><input class="inp mini" data-vi="' + i + '" data-k="ukuran" value="' + esc(v.ukuran) + '" style="width:64px"' + (v.id ? ' readonly' : '') + '></td><td><input class="inp mini" data-vi="' + i + '" data-k="warna" value="' + esc(v.warna) + '"' + (v.id ? ' readonly' : '') + '></td><td><input class="inp mini" type="color" data-vi="' + i + '" data-k="warna_hex" value="' + esc(v.warna_hex || '#D8A7B1') + '" style="width:48px;padding:2px"></td>' +
          '<td><input class="inp mini" type="number" min="0" data-vi="' + i + '" data-k="stok" value="' + (v.stok || 0) + '" style="width:80px"></td>' + (modal ? '<td><input class="inp mini" data-rp inputmode="numeric" data-vi="' + i + '" data-k="harga_modal" value="' + angka(v.harga_modal || 0) + '" style="width:110px"></td>' : '') +
          '<td><label class="saklar"><input type="checkbox" data-vi="' + i + '" data-k="aktif"' + (v.aktif !== false ? ' checked' : '') + '><span></span></label></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="kecil redup">Belum ada varian. Isi ukuran dan warna lalu tekan Buat kombinasi.</p>');
  };
  bukaForm({ judul: p ? 'Ubah produk ' + p.id : 'Tambah produk', data: p || { tipe: 'Ready', aktif: true }, label: 'Simpan Produk',
    fields: [{ n: 'nama', l: 'Nama produk', wajib: true, penuh: true }, { n: 'kategori', l: 'Kategori', t: 'select', opsi: kat, wajib: true }, { n: 'tipe', l: 'Tipe jual', t: 'select', opsi: [['Ready', 'Ready (stok siap kirim)'], ['PO', 'Pre-order per batch']] },
      { n: 'produsen_id', l: 'Produsen utama', t: 'select', kosong: 'Belum ditentukan', opsi: prd.filter(function (x) { return benarAktif(x.aktif) || (p && x.id === p.produsen_id); }).map(function (x) { return [x.id, x.nama]; }), bantu: 'Kebutuhan PO produk ini dikelompokkan ke produsen tersebut.' },
      { n: 'harga', l: 'Harga jual', t: 'rp', wajib: true }, { n: 'harga_coret', l: 'Harga coret (opsional)', t: 'rp' }, { n: 'bahan', l: 'Bahan', penuh: true }, { n: 'deskripsi', l: 'Deskripsi', t: 'textarea', penuh: true, baris: 4 },
      { n: 'perawatan', l: 'Perawatan', t: 'textarea', baris: 2 }, { n: 'panduan_ukuran', l: 'Panduan ukuran', t: 'textarea', baris: 2, ph: 'S: LD 96 PB 135 | M: LD 100 PB 138' }, { n: 'aktif', l: 'Tampilkan di toko', t: 'cek', penuh: true },
      { t: 'seksi', l: 'Foto' }, { t: 'html', html: '<div id="pf-foto"></div>' }, { t: 'seksi', l: 'Varian & stok' }, { t: 'html', html: '<div id="pf-varian"></div>' }],
    siap: function (m) {
      var ef = $('#pf-foto', m.el), ev = $('#pf-varian', m.el); gambarFoto(ef); gambarVarian(ev);
      ef.addEventListener('click', function (e) {
        var h = e.target.closest('[data-hapus-foto]'); if (h) { foto.splice(+h.getAttribute('data-hapus-foto'), 1); gambarFoto(ef); return; }
        if (e.target.closest('[data-tambah-foto]')) unggahGambar('produk', $('[name=nama]', m.el).value || 'produk').then(function (id) { foto.push(id); gambarFoto(ef); toast('Foto terunggah.'); }, function (er) { if (er) galat(er); });
      });
      ev.addEventListener('input', function (e) { var t = e.target, i = t.getAttribute('data-vi'); if (i === null) return; var k = t.getAttribute('data-k'); varian[+i][k] = t.type === 'checkbox' ? t.checked : k === 'stok' ? +t.value || 0 : k === 'harga_modal' ? Number(t.value.replace(/\D/g, '')) || 0 : t.value; });
      ev.addEventListener('change', function (e) { var t = e.target; if (t.type === 'checkbox' && t.getAttribute('data-vi') !== null) varian[+t.getAttribute('data-vi')].aktif = t.checked; });
      ev.addEventListener('click', function (e) {
        if (!e.target.closest('[data-gen]')) return;
        var uk = $('#gen-ukuran', m.el).value.split(',').map(function (x) { return x.trim(); }).filter(String);
        var wr = $('#gen-warna', m.el).value.split(',').map(function (x) { var mm = x.trim().match(/^(.*?)\s*(#[0-9a-fA-F]{6})?$/); return { nama: mm[1].trim(), hex: mm[2] || '#D8A7B1' }; }).filter(function (w) { return w.nama; });
        if (!uk.length || !wr.length) return toast('Isi ukuran dan warna, pisahkan dengan koma.', 'peringatan');
        var hm = Math.round((Number(String($('[name=harga]', m.el).value).replace(/\D/g, '')) || 0) * 0.6);
        uk.forEach(function (u) { wr.forEach(function (w) { if (!varian.some(function (v) { return v.ukuran === u && v.warna === w.nama; })) varian.push({ ukuran: u, warna: w.nama, warna_hex: w.hex, stok: 0, harga_modal: hm, aktif: true }); }); });
        gambarVarian(ev);
      });
    },
    simpan: function (d) {
      if (!varian.length) { toast('Tambahkan minimal satu varian.', 'peringatan'); return Promise.reject(null); }
      d.foto = foto; d.varian = varian; d.aktif = !!d.aktif; if (p) d.id = p.id;
      if (!modal) d.varian.forEach(function (v) { delete v.harga_modal; });
      return T('produk.simpan', d).then(function (r) { toast('Produk ' + r.id + ' disimpan.'); Router.tampilkan({ diam: true }); });
    } });
}

// ================= PENERIMAAN & QC =================
halaman('qc', {
  judul: 'Penerimaan Barang & QC', muat: function () { return [['po.list', {}]]; },
  render: function (c) {
    return Q('po.list', {}).then(function (pos) {
      var aktif = pos.filter(function (p) { return ['Terkirim', 'Dikonfirmasi', 'Produksi', 'Dikirim Produsen', 'Diterima Sebagian'].indexOf(p.status) >= 0; });
      var s = c.hst; if (c.q.po) s.po = c.q.po; if (!s.po || !aktif.some(function (p) { return p.id === s.po; })) s.po = (aktif[0] || {}).id || '';
      c.el.innerHTML = KH('Penerimaan Barang & QC', 'Catat barang datang dari produsen, pisahkan yang lolos dan cacat. Stok bertambah otomatis dan pesanan teralokasi.') +
        (aktif.length ? '<div class="kartu mb16"><div class="bilah-alat" style="margin:0"><label class="lbl">Purchase Order</label><select class="inp" id="qc-po" style="min-width:320px">' + aktif.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === s.po ? ' selected' : '') + '>' + esc(p.id + ' — ' + p.produsen + ' (' + p.status + ', ' + p.qty + ' pcs)') + '</option>'; }).join('') + '</select></div></div><div id="qc-isi">' + kerangka('tabel') + '</div>' :
          '<div class="kartu">' + kosong('Tidak ada PO menunggu barang', 'PO yang sudah diterbitkan ke produsen akan muncul di sini.', 'package-check') + '</div>');
      if (!aktif.length) return;
      $('#qc-po', c.el).onchange = function (e) { s.po = e.target.value; tampilQC(c, s.po); };
      tampilQC(c, s.po);
    });
  }
});
function tampilQC(c, poId) {
  var el = $('#qc-isi', c.el);
  Q('po.detail', { id: poId }).then(function (po) {
    if (c.basi()) return;
    var baris = po.item.map(function (i) { return { varian_id: i.varian_id, nama: i.nama, ukuran: i.ukuran, warna: i.warna, qty: i.qty, sudah: i.qty_diterima, lolos_lalu: i.qty_lolos, diterima: Math.max(0, i.qty - i.qty_diterima), cacat: 0, tindakan: 'Retur ke Produsen' }; });
    var render = function () {
      el.innerHTML = '<div class="kartu" style="padding:0"><div class="tabel-wrap"><table class="tabel"><thead><tr><th>Varian</th><th class="kanan">Dipesan</th><th class="kanan">Sudah diterima</th><th style="width:110px">Diterima</th><th style="width:110px">Lolos QC</th><th style="width:100px">Cacat</th><th>Tindakan cacat</th></tr></thead><tbody>' +
        baris.map(function (b, i) { return '<tr><td><b>' + esc(b.nama) + '</b><span class="kecil redup">' + esc(b.ukuran + ' · ' + b.warna) + '</span></td><td class="kanan">' + b.qty + '</td><td class="kanan">' + b.sudah + (b.lolos_lalu < b.sudah ? '<span class="kecil turun">' + (b.sudah - b.lolos_lalu) + ' cacat</span>' : '') + '</td>' +
          '<td><input class="inp mini" type="number" min="0" data-i="' + i + '" data-k="diterima" value="' + b.diterima + '"></td><td><input class="inp mini" type="number" value="' + (b.diterima - b.cacat) + '" readonly tabindex="-1"></td>' +
          '<td class="' + (b.cacat ? 'sel-cacat' : '') + '"><input class="inp mini" type="number" min="0" data-i="' + i + '" data-k="cacat" value="' + b.cacat + '"></td>' +
          '<td><select class="inp mini" data-i="' + i + '" data-k="tindakan"' + (b.cacat ? '' : ' disabled') + '>' + ['Retur ke Produsen', 'Potong Tagihan', 'Jual Diskon'].map(function (t) { return '<option' + (b.tindakan === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></td></tr>'; }).join('') +
        '</tbody></table></div></div><div class="baris wrap mt16"><span class="kecil redup">Status PO: ' + lencana(po.status) + (po.batch_id ? ' · Batch ' + esc(po.batch_id) + ' (alokasi otomatis setelah simpan)' : '') + '</span><span class="spasi"></span><button class="btn" id="qc-simpan">' + ikon('clipboard-check', 's') + ' Simpan Penerimaan</button></div>' +
        (po.terima.length ? '<div class="kartu mt16"><h3 class="judul-kartu">Riwayat penerimaan</h3>' + tabel([{ l: 'Tanggal', k: 'tanggal' }, { l: 'Varian', f: function (r) { var d = po.item.filter(function (x) { return x.varian_id === r.varian_id; })[0] || {}; return esc((d.ukuran || '') + ' · ' + (d.warna || '')); } }, { l: 'Diterima', k: 'qty_diterima', kanan: true }, { l: 'Lolos', k: 'qty_lolos', kanan: true }, { l: 'Cacat', k: 'qty_cacat', kanan: true }, { l: 'Tindakan', k: 'tindakan' }], po.terima) + '</div>' : '');
      $('#qc-simpan', el).onclick = function (e) {
        var item = baris.filter(function (b) { return b.diterima > 0; }).map(function (b) { return { varian_id: b.varian_id, diterima: b.diterima, lolos: b.diterima - b.cacat, cacat: b.cacat, tindakan: b.cacat ? b.tindakan : '' }; });
        if (!item.length) return toast('Isi jumlah barang yang diterima.', 'peringatan');
        if (baris.some(function (b) { return b.cacat > b.diterima; })) return toast('Jumlah cacat melebihi barang diterima.', 'peringatan');
        tombolMuat(e.currentTarget, T('qc.simpan', { po_id: poId, item: item })).then(function (r) {
          toast(r.lengkap ? 'Barang diterima lengkap. Batch siap kirim.' : 'Penerimaan sebagian dicatat.');
          if (r.alokasi) toast(r.alokasi.teralokasi + ' pcs teralokasi ke pesanan' + (r.alokasi.kurang ? ', kurang ' + r.alokasi.kurang + ' pcs' : '') + '.', 'info');
          Router.tampilkan({ diam: true }); setelahTulisPanel();
        }, galat);
      };
    };
    render();
    el.addEventListener('input', function (e) { var t = e.target, i = t.getAttribute('data-i'); if (i === null) return; var k = t.getAttribute('data-k'); baris[+i][k] = k === 'tindakan' ? t.value : Math.max(0, +t.value || 0); if (k !== 'tindakan') { var tr = t.closest('tr'); tr.children[4].firstChild.value = baris[+i].diterima - baris[+i].cacat; tr.children[5].className = baris[+i].cacat ? 'sel-cacat' : ''; $('select', tr).disabled = !baris[+i].cacat; } });
    el.addEventListener('change', function (e) { var t = e.target; if (t.tagName === 'SELECT' && t.getAttribute('data-i') !== null) baris[+t.getAttribute('data-i')].tindakan = t.value; });
  }, function (e) { el.innerHTML = kosong('Gagal memuat PO', e.message, 'circle-alert'); });
}

// ================= ALOKASI =================
halaman('alokasi', {
  judul: 'Alokasi Barang', muat: function () { return [['batch.list', {}]]; },
  render: function (c) {
    return Q('batch.list', {}).then(function (bl) {
      var s = c.hst;
      if (c.q.batch) s.batch = c.q.batch; if (s.batch && !bl.some(function (b) { return b.id === s.batch; })) s.batch = '';
      c.el.innerHTML = KH('Alokasi Barang', 'Barang hasil QC dibagikan ke semua pesanan yang menunggu barang, lintas batch. Prioritas: lunas lebih dulu, lalu urutan pembayaran.') +
        ('<div class="kartu mb16"><div class="bilah-alat" style="margin:0"><label class="lbl" for="al-batch">Tampilkan</label><select class="inp" id="al-batch" style="min-width:280px"><option value="">Semua pesanan yang menunggu barang</option>' + bl.filter(function (b) { return b.status !== 'Batal'; }).map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === s.batch ? ' selected' : '') + '>' + esc(b.id + ' — ' + b.nama + ' (' + b.status + ')') + '</option>'; }).join('') + '</select><span class="spasi"></span><label class="cek kecil"><input type="checkbox" id="al-ingat" checked> Kirim pengingat pelunasan via WA</label><button class="btn kecil" id="al-jalan">' + ikon('split', 's') + ' Jalankan Alokasi</button></div></div><div id="al-isi"></div>');
      var tampil = function () {
        var el = $('#al-isi', c.el); el.innerHTML = kerangka('tabel');
        T('alokasi.lihat', { batch_id: s.batch }).then(function (d) {
          el.innerHTML = '<div class="grid-dua"><div>' + tabel([{ l: 'Pesanan', f: function (x) { return '<a href="#/pesanan?id=' + esc(x.id) + '"><b>' + esc(x.id) + '</b></a><span class="kecil redup">' + esc(x.nama) + ' · ' + tgl(x.tanggal) + '</span>'; } },
            { l: 'Item', f: function (x) { return x.item.map(function (i) { return '<span class="kecil">' + esc(i.nama) + '</span> ' + esc(i.ukuran + '/' + i.warna) + ' <b>' + i.qty_alokasi + '/' + i.qty + '</b>'; }).join('<br>'); } },
            { l: 'Bayar', f: function (x) { return lencana(x.status_bayar) + (x.sisa ? '<span class="kecil redup">sisa ' + rp(x.sisa) + '</span>' : ''); } },
            { l: 'Alokasi', f: function (x) { return x.lengkap ? '<span class="lencana l-sukses">Lengkap</span>' : '<span class="lencana l-menunggu">Menunggu</span>'; } }], d.pesanan, { kosong: ['Tidak ada pesanan', '', 'receipt'] }) + '</div>' +
            '<div class="kartu"><h3 class="judul-kartu">Stok vs kebutuhan</h3><div class="sub-kartu">Stok gudang yang belum terbagi</div>' + tabel([{ l: 'Varian', f: function (x) { return esc(x.ukuran + ' · ' + x.warna) + '<span class="kecil redup">' + esc(x.nama || '') + '</span>'; } }, { l: 'Stok', k: 'stok', kanan: true }, { l: 'Perlu', k: 'perlu', kanan: true, f: function (x) { return '<b class="' + (x.perlu > x.stok ? 'turun' : 'sukses') + '">' + x.perlu + '</b>'; } }], d.stok) + '</div></div>';
        }, function (e) { el.innerHTML = kosong('Gagal memuat', e.message, 'circle-alert'); });
      };
      tampil();
      $('#al-batch', c.el).onchange = function (e) { s.batch = e.target.value; tampil(); };
      $('#al-jalan', c.el).onclick = function (e) { tombolMuat(e.currentTarget, T('alokasi.jalankan', { batch_id: s.batch, ingatkan: $('#al-ingat', c.el).checked })).then(function (r) { toast(r.teralokasi + ' pcs teralokasi' + (r.kurang ? ', kurang ' + r.kurang + ' pcs' : '') + '.'); tampil(); setelahTulisPanel(); }, galat); };
    });
  }
});

// ================= PENGIRIMAN =================
halaman('kirim', {
  judul: 'Pengiriman', muat: function () { return [['kirim.list', {}]]; },
  render: function (c) {
    return Q('kirim.list', {}).then(function (d) {
      var s = c.hst; if (c.q.tab) s.tab = c.q.tab; s.tab = s.tab || 'siap';
      var tabs = [['siap', 'Siap Dikemas', d.siap.length], ['menunggu', 'Menunggu Pelunasan', d.menunggu_pelunasan.length], ['dikemas', 'Dikemas · Input Resi', d.dikemas.length], ['dikirim', 'Dikirim', d.dikirim.length]];
      var sumber = { siap: d.siap, menunggu: d.menunggu_pelunasan, dikemas: d.dikemas, dikirim: d.dikirim };
      var dasar = [{ l: 'Pesanan', f: function (x) { return '<a href="#/pesanan?id=' + esc(x.id) + '"><b>' + esc(x.id) + '</b></a><span class="kecil redup">' + tgl(x.tanggal) + '</span>'; } }, { l: 'Penerima', f: function (x) { return esc(x.nama) + '<span class="kecil redup">' + esc(x.hp) + '</span>'; } }, { l: 'Alamat', f: function (x) { return '<span class="kecil">' + esc(x.alamat) + (x.kota ? ', ' + esc(x.kota) : '') + '</span>'; } }, { l: 'Item', f: function (x) { return '<span class="kecil">' + esc(x.item) + '</span>'; } }];
      var kolom = {
        siap: dasar.concat([{ l: 'Kurir', k: 'kurir' }]),
        menunggu: dasar.concat([{ l: 'Sisa', k: 'sisa', rp: true }, { l: '', f: function (x) { return '<button class="btn sek kecil" data-ingat="' + esc(x.hp) + '">' + ikon('bell', 's') + ' Ingatkan</button>'; } }]),
        dikemas: dasar.concat([{ l: 'Kurir', f: function (x) { return '<select class="inp mini" data-kurir="' + esc(x.id) + '">' + uniqPanel([x.kurir].concat(d.kurir)).map(function (k) { return '<option' + (k === x.kurir ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select>'; } }, { l: 'No. resi', f: function (x) { return '<input class="inp mini" data-resi="' + esc(x.id) + '" placeholder="Nomor resi" value="' + esc(x.resi || '') + '">'; } }]),
        dikirim: dasar.concat([{ l: 'Resi', f: function (x) { return esc(x.kurir) + '<span class="kecil">' + esc(x.resi) + '</span>'; } }, { l: 'Dikirim', f: function (x) { return tgl(x.tgl_kirim); } }])
      };
      var aksi = { siap: '<button class="btn sek kecil" id="k-label">' + ikon('printer', 's') + ' Cetak label</button><button class="btn kecil" id="k-kemas">' + ikon('package', 's') + ' Tandai Dikemas</button>', menunggu: '', dikemas: '<button class="btn sek kecil" id="k-label">' + ikon('printer', 's') + ' Cetak label</button><button class="btn kecil" id="k-resi">' + ikon('truck', 's') + ' Simpan Resi & Kirim WA</button>', dikirim: '<button class="btn kecil" id="k-selesai">' + ikon('circle-check', 's') + ' Tandai Selesai</button>' };
      c.el.innerHTML = KH('Pengiriman', 'Kemas pesanan yang sudah lunas dan teralokasi, input resi, pelanggan otomatis menerima WA berisi link lacak.') + tabPil(tabs, s.tab) +
        '<div class="bilah-alat"><span class="kecil redup">' + sumber[s.tab].length + ' pesanan</span><span class="spasi"></span>' + aksi[s.tab] + '</div>' + tabel(kolom[s.tab], sumber[s.tab], { id: 'id', pilih: s.tab !== 'menunggu', kosong: ['Tidak ada pesanan', s.tab === 'siap' ? 'Pesanan siap kemas muncul setelah lunas dan barang teralokasi.' : '', 'truck'] });
      c.on('click', '[data-tab]', function (e, b) { s.tab = b.getAttribute('data-tab'); c.muatUlang(); });
      c.on('click', 'tr[data-id] td:not(:first-child)', function () { });
      var ok = function (pesan) { toast(pesan); Router.tampilkan({ diam: true }); setelahTulisPanel(); };
      var pil = function () { var x = terpilih(c.el); if (!x.length) toast('Pilih pesanan dulu (centang kotak di kiri).', 'peringatan'); return x; };
      var bk = $('#k-kemas', c.el); if (bk) bk.onclick = function (e) { var ids = pil(); if (ids.length) tombolMuat(e.currentTarget, T('kirim.kemas', { ids: ids })).then(function (r) { ok(r.n + ' pesanan dikemas.'); }, galat); };
      var bs = $('#k-selesai', c.el); if (bs) bs.onclick = function (e) { var ids = pil(); if (ids.length) tombolMuat(e.currentTarget, T('kirim.selesai', { ids: ids })).then(function (r) { ok(r.n + ' pesanan selesai. Komisi mitra siap cair.'); }, galat); };
      var br = $('#k-resi', c.el); if (br) br.onclick = function (e) {
        var item = $$('[data-resi]', c.el).filter(function (i) { return i.value.trim(); }).map(function (i) { var id = i.getAttribute('data-resi'); return { id: id, resi: i.value.trim(), kurir: $('[data-kurir="' + id + '"]', c.el).value }; });
        if (!item.length) return toast('Isi nomor resi minimal satu pesanan.', 'peringatan');
        tombolMuat(e.currentTarget, T('kirim.resi', { item: item })).then(function () { ok(item.length + ' resi disimpan, WA lacak dikirim.'); }, galat);
      };
      var bl = $('#k-label', c.el); if (bl) bl.onclick = function () { var ids = pil(); if (!ids.length) return; cetakLabel(sumber[s.tab].filter(function (x) { return ids.indexOf(x.id) >= 0; })); };
      c.on('click', '[data-ingat]', function (e, b) { tombolMuat(b, T('pelanggan.ingatkan', { hp: b.getAttribute('data-ingat') })).then(function (r) { toast(r.dikirim + ' pengingat pelunasan diantrekan.'); }, galat); });
    });
  }
});
function uniqPanel(a) { var s = {}; return a.filter(function (x) { if (!x || s[x]) return false; s[x] = 1; return true; }); }
function cetakLabel(daftar) {
  Ekspor.cetakHtml('Label Pengiriman', '<style>.lbl{border:1.5px dashed #B5176F;border-radius:10px;padding:12px;margin-bottom:10px;page-break-inside:avoid;display:grid;grid-template-columns:1fr 1fr;gap:12px}.lbl h3{margin:0 0 4px;font-size:15px}.lbl small{color:#6E6669}</style>' +
    daftar.map(function (x) { return '<div class="lbl"><div><small>PENERIMA</small><h3>' + esc(x.nama) + '</h3><div>' + esc(x.hp) + '</div><div>' + esc(x.alamat) + (x.kota ? ', ' + esc(x.kota) : '') + '</div></div><div><small>PENGIRIM</small><h3>Thafana Syar\'i</h3><div>Pesanan <b>' + esc(x.id) + '</b> · ' + esc(x.kurir) + '</div><div style="margin-top:6px"><small>ISI</small><div>' + esc(x.item) + '</div></div></div></div>'; }).join(''), daftar.length + ' paket');
}

// ================= RETUR =================
halaman('retur', {
  judul: 'Retur & Tukar', muat: function () { return [['retur.list', {}]]; },
  render: function (c) {
    return Q('retur.list', {}).then(function (daftar) {
      c.el.innerHTML = KH('Retur & Tukar Ukuran', 'Catat permintaan tukar ukuran atau refund. Stok dan komisi menyesuaikan otomatis saat diselesaikan.', '<button class="btn kecil" id="r-baru">' + ikon('plus', 's') + ' Ajukan Retur</button>') +
        tabel([{ l: 'ID', f: function (r) { return '<b>' + esc(r.id) + '</b><span class="kecil redup">' + tgl(r.tanggal) + '</span>'; } }, { l: 'Pesanan', f: function (r) { return '<a href="#/pesanan?id=' + esc(r.pesanan_id) + '">' + esc(r.pesanan_id) + '</a><span class="kecil redup">' + esc(r.nama) + '</span>'; } },
          { l: 'Produk', f: function (r) { return esc(r.produk) + '<span class="kecil redup">' + esc(r.varian) + (r.varian_baru ? ' → ' + esc(r.varian_baru) : '') + ' ×' + r.qty + '</span>'; } }, { l: 'Jenis', f: function (r) { return '<span class="lencana">' + esc(r.jenis) + '</span>' + (r.nominal_refund ? '<span class="kecil">' + rp(r.nominal_refund) + '</span>' : ''); } },
          { l: 'Alasan', k: 'alasan' }, { l: 'Status', f: function (r) { return lencana(r.status); } },
          { l: '', f: function (r) { return r.status === 'Selesai' || r.status === 'Ditolak' ? '' : '<div class="aksi-baris"><button class="btn sukses kecil" data-selesai="' + esc(r.id) + '">Selesaikan</button> <button class="btn bahaya-garis kecil" data-tolak="' + esc(r.id) + '">Tolak</button></div>'; } }], daftar, { kosong: ['Belum ada retur', 'Semoga pelanggan selalu puas. Aamiin.', 'undo-2'] });
      var ok = function (p) { toast(p); Router.tampilkan({ diam: true }); };
      c.on('click', '[data-selesai]', function (e, b) { konfirmasi('Selesaikan retur?', 'Stok (dan dana untuk refund) akan disesuaikan.', 'Selesaikan').then(function (ya) { if (ya) T('retur.proses', { id: b.getAttribute('data-selesai') }).then(function () { ok('Retur selesai.'); }, galat); }); });
      c.on('click', '[data-tolak]', function (e, b) { bukaForm({ judul: 'Tolak retur', ukuran: 'sempit', label: 'Tolak', fields: [{ n: 'catatan', l: 'Alasan', t: 'textarea', wajib: true, penuh: true }], simpan: function (f) { return T('retur.proses', { id: b.getAttribute('data-tolak'), status: 'Ditolak', catatan: f.catatan }).then(function () { ok('Retur ditolak.'); }); } }); });
      $('#r-baru', c.el).onclick = formRetur;
    });
  }
});
function formRetur() {
  bukaForm({ judul: 'Ajukan retur', ukuran: 'sempit', label: 'Lanjut', fields: [{ n: 'pesanan_id', l: 'ID pesanan', wajib: true, penuh: true, ph: 'TS-2612-0001' }],
    simpan: function (f) {
      return Promise.all([T('pesanan.detail', { id: f.pesanan_id.trim().toUpperCase() }), Q('produk.list')]).then(function (h) {
        var d = h[0], produk = h[1], semuaVar = []; produk.forEach(function (p) { p.varian.forEach(function (v) { semuaVar.push([v.id, p.nama + ' · ' + v.ukuran + ' · ' + v.warna + ' (stok ' + v.stok + ')', p.id]); }); });
        setTimeout(function () {
          bukaForm({ judul: 'Retur ' + d.pesanan.id + ' · ' + d.pesanan.nama, label: 'Ajukan Retur',
            fields: [{ n: 'varian_id', l: 'Item yang diretur', t: 'select', wajib: true, penuh: true, opsi: d.item.map(function (i) { return [i.varian_id, i.nama + ' · ' + i.ukuran + ' · ' + i.warna + ' ×' + i.qty]; }) }, { n: 'qty', l: 'Jumlah', t: 'num', awal: 1, wajib: true },
              { n: 'jenis', l: 'Jenis', t: 'select', opsi: ['Tukar Ukuran', 'Refund'] }, { n: 'varian_baru_id', l: 'Varian pengganti (tukar)', t: 'select', kosong: '— tidak ada —', penuh: true, opsi: semuaVar.map(function (v) { return [v[0], v[1]]; }) }, { n: 'nominal_refund', l: 'Nominal refund', t: 'rp' }, { n: 'alasan', l: 'Alasan', t: 'textarea', penuh: true, wajib: true }],
            simpan: function (r) { r.pesanan_id = d.pesanan.id; return T('retur.simpan', r).then(function (x) { toast('Retur ' + x.id + ' diajukan.'); Router.tampilkan({ diam: true }); }); } });
        }, 250);
      });
    } });
}
