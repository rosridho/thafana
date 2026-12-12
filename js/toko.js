/**
 * toko.js — Toko publik Thafana Syar'i: beranda, katalog, detail produk (PO/Ready), keranjang & checkout
 * (DP/Lunas, voucher, kode referral), bayar & unggah bukti, invoice ber-QR (cetak PDF di browser),
 * lacak pesanan, Pojok Dakwah, pendaftaran mitra, verifikasi dokumen, dan konfirmasi PO produsen.
 */
var TOKO = null;   // pengaturan publik dari toko.boot

// ---------------- Penyimpanan lokal ----------------
var Simpan = {
  ambil: function (k, bawaan) { try { var v = JSON.parse(localStorage.getItem('thafana_' + k)); return v == null ? bawaan : v; } catch (e) { return bawaan; } },
  taruh: function (k, v) { try { localStorage.setItem('thafana_' + k, JSON.stringify(v)); } catch (e) { } }
};
var Keranjang = {
  items: Simpan.ambil('keranjang', []),
  simpan: function () { Simpan.taruh('keranjang', this.items); perbaruiJumlah(); },
  jumlah: function () { return this.items.reduce(function (a, i) { return a + i.qty; }, 0); },
  tambah: function (it) {
    var ada = this.items.filter(function (x) { return x.varian_id === it.varian_id; })[0];
    if (ada) ada.qty += it.qty; else this.items.push(it);
    this.simpan();
  },
  ubah: function (vid, qty) { this.items = this.items.map(function (x) { if (x.varian_id === vid) x.qty = qty; return x; }).filter(function (x) { return x.qty > 0; }); this.simpan(); },
  kosongkan: function () { this.items = []; this.simpan(); }
};
function refAktif() { var r = Simpan.ambil('ref', null); return r && r.exp > Date.now() ? r.kode : ''; }
function riwayat() { return Simpan.ambil('pesanan', []); }
function catatRiwayat(o) { var r = riwayat().filter(function (x) { return x.id !== o.id; }); r.unshift(o); Simpan.taruh('pesanan', r.slice(0, 20)); }
function hp62(v) { var s = hp08(v); return s ? '62' + s.slice(1) : ''; }
function waLink(hp, teks) { return 'https://wa.me/' + hp62(hp) + (teks ? '?text=' + encodeURIComponent(teks) : ''); }
function waAdmin(teks) { return TOKO && TOKO.HP_ADMIN ? waLink(TOKO.HP_ADMIN, teks) : '#/beranda'; }
function urlToko() { return (TOKO && TOKO.APP_URL ? TOKO.APP_URL : location.href.split('#')[0].split('?')[0]).replace(/\/?#.*$/, '').replace(/\/?$/, '/'); }

// ---------------- Komponen ----------------
function fotoHtml(src, ik) { return src ? '<img src="' + esc(gambar(src, 600)) + '" alt="" loading="lazy" onerror="this.remove()">' : ikon(ik || 'shirt', 'xl'); }
function hargaHtml(p) {
  var mulai = p.harga_maks > p.harga ? '<span class="mulai">mulai</span> ' : '';
  return mulai + '<span class="harga">' + rp(p.harga_mitra || p.harga) + '</span>' +
    (p.harga_mitra ? '<span class="harga-coret">' + rp(p.harga) + '</span><br><span class="harga-mitra">Harga mitra</span>' : (p.harga_coret > p.harga ? '<span class="harga-coret">' + rp(p.harga_coret) + '</span>' : ''));
}
function seriDari(id) { return ((TOKO && TOKO.seri) || []).filter(function (x) { return x.id === id; })[0] || null; }
function kartuSeri(sr, n) {
  return '<a class="kartu-koleksi" href="#/seri/' + esc(sr.id) + '"><div class="foto">' + fotoHtml(sr.foto[0], 'layers') + '</div><div class="info"><div class="mini" style="letter-spacing:.14em;color:var(--emas)">KOLEKSI</div><h3>' + esc(sr.nama) + '</h3>' +
    '<div class="kecil redup">' + (n ? n + ' produk · ' : '') + sr.warna.length + ' warna</div><div class="swatch-baris">' + sr.warna.slice(0, 8).map(function (w) { return '<i title="' + esc(w.nama) + '" style="background:' + esc(w.hex) + '"></i>'; }).join('') + '</div></div></a>';
}
function lencanaTipe(p) { return p.tipe === 'PO' ? '<span class="lencana l-po">' + (p.batch ? 'PO ' + esc(p.batch.nama || p.batch.id) : 'Pre-Order') + '</span>' : '<span class="lencana l-ready">Ready</span>'; }
function kartuProduk(p) {
  return '<a class="kartu-produk" href="#/produk/' + esc(p.id) + '"><div class="foto">' + fotoHtml(p.foto[0]) + lencanaTipe(p) + '</div>' +
    '<div class="info"><h3>' + esc(p.nama) + '</h3><div class="mt8">' + hargaHtml(p) + '</div>' +
    (p.tipe === 'Ready' && p.stok <= 0 ? '<div class="kecil bahaya mt8">Stok habis</div>' : '') + '</div></a>';
}
/** Info batch untuk pembeli: minimal order hanya tampil bila diisi; selain itu progres terhadap kuota atau cukup jumlah. */
function infoBatch(b) {
  var moq = +b.moq || 0, kuota = +b.kuota || 0, acuan = moq || kuota;
  return { moq: moq, kuota: kuota, acuan: acuan, persen: acuan ? Math.min(100, Math.round(b.terpesan / acuan * 100)) : 0, capai: moq > 0 && b.terpesan >= moq };
}
function kartuPO(p) {
  var b = p.batch, g = infoBatch(b);
  return '<a class="kartu-po" href="#/produk/' + esc(p.id) + '"><div class="foto">' + fotoHtml(p.foto[0]) + '</div><div style="flex:1;min-width:0">' +
    '<span class="chip-waktu">' + ikon('timer', 's') + ' <span data-hitung="' + esc(b.tutup) + '">' + sisaWaktu(b.tutup) + '</span></span>' +
    '<h3 class="mt8">' + esc(p.nama) + '</h3><div class="mt8">' + hargaHtml(p) + '</div>' +
    '<div class="moq-info"><span>Terpesan ' + b.terpesan + (g.moq ? ' dari minimal ' + g.moq : g.kuota ? ' dari kuota ' + g.kuota : ' pcs') + '</span><span>' + (g.capai ? '<b class="sukses">Tercapai</b>' : g.acuan ? g.persen + '%' : '') + '</span></div>' +
    (g.acuan ? '<div class="progres ' + (g.capai ? 'sage' : '') + '"><i style="width:' + g.persen + '%"></i></div>' : '') + '</div></a>';
}
function kosongToko(judul, pesan, ik, href, label) { return kosong(judul, pesan, ik, href ? '<a class="btn mt16" href="' + href + '">' + esc(label) + '</a>' : ''); }
function perbaruiJumlah() {
  var n = Keranjang.jumlah();
  $$('[data-jumlah-keranjang]').forEach(function (el) { el.textContent = n; el.classList.toggle('sembunyi', !n); });
}
function bagikan(judul, url) {
  if (navigator.share) return navigator.share({ title: judul, url: url }).catch(function () { });
  salin(url, 'Tautan');
}

// ---------------- Shell: navigasi ----------------
var NAV = [
  { id: 'beranda', label: 'Beranda', ikon: 'house' },
  { id: 'katalog', label: 'Katalog', ikon: 'shopping-bag' },
  { id: 'dakwah', label: 'Dakwah', ikon: 'book-open' },
  { id: 'lacak', label: 'Lacak', ikon: 'truck' },
  { id: 'keranjang', label: 'Keranjang', ikon: 'shopping-cart' }
];
function pasangShell() {
  $('#tbl-menu').innerHTML = ikon('menu');
  $('#tbl-cari').innerHTML = ikon('search');
  $('.tbl-keranjang-atas .ikon-wadah').innerHTML = ikon('shopping-cart');
  $('#navbawah').innerHTML = NAV.map(function (n) {
    return '<a href="#/' + n.id + '" data-nav="' + n.id + '">' + ikon(n.ikon) + '<span>' + n.label + '</span>' + (n.id === 'keranjang' ? '<b class="titik-jumlah sembunyi" data-jumlah-keranjang></b>' : '') + '</a>';
  }).join('');
  $('#nav-atas').innerHTML = NAV.slice(0, 4).map(function (n) { return '<a href="#/' + n.id + '" data-nav="' + n.id + '">' + (n.id === 'dakwah' ? 'Pojok Dakwah' : n.id === 'lacak' ? 'Lacak Pesanan' : n.label) + '</a>'; }).join('') + '<a href="#/mitra" data-nav="mitra">Jadi Mitra</a>';
  $('#tbl-menu').onclick = bukaMenu;
  perbaruiJumlah();
  Router.saatGanti = function (r) {
    var nav = { produk: 'katalog', bayar: 'keranjang', invoice: 'lacak' }[r.id] || r.id;
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-nav') === nav); });
    document.body.classList.remove('ada-bilah-beli');
  };
}
function bukaMenu() {
  var m = document.createElement('div'); m.className = 'laci-menu';
  var item = [['beranda', 'house', 'Beranda'], ['katalog', 'shopping-bag', 'Katalog Produk'], ['dakwah', 'book-open', 'Pojok Dakwah'], ['lacak', 'truck', 'Lacak Pesanan'], ['keranjang', 'shopping-cart', 'Keranjang'],
    ['mitra', 'handshake', 'Program Mitra'], ['verifikasi', 'shield-check', 'Verifikasi Dokumen']];
  m.innerHTML = '<div><img src="img/logo.jpg" alt="Thafana Syar\'i">' + item.map(function (x) { return '<a href="#/' + x[0] + '">' + ikon(x[1]) + x[2] + '</a>'; }).join('') +
    '<div class="ornamen"></div><a href="' + waAdmin('Assalamu\'alaikum admin Thafana, saya ingin bertanya.') + '" target="_blank" rel="noopener">' + ikon('message-circle') + 'Chat Admin</a>' +
    '<a href="admin.html">' + ikon('lock') + 'Masuk Panel Internal / Mitra</a></div>';
  m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('a')) m.remove(); });
  document.body.appendChild(m);
}
function pasangKaki() {
  $('#kaki-toko').innerHTML = '<span class="merek">Thafana Syar\'i</span><div>' + esc((TOKO && TOKO.TAGLINE) || "Be Syar'i With Thafana") + '</div>' +
    (TOKO && TOKO.ALAMAT_TOKO ? '<div class="mt8">' + esc(TOKO.ALAMAT_TOKO) + '</div>' : '') +
    '<div class="baris mt16" style="justify-content:center;flex-wrap:wrap;gap:16px"><a href="#/mitra">Program Mitra</a><a href="#/verifikasi">Verifikasi Dokumen</a><a href="admin.html">Panel Internal</a></div>' +
    '<div class="mt16 mini">© ' + new Date().getFullYear() + ' Thafana Syar\'i</div>';
}
// Hitung mundur hidup (semua elemen data-hitung)
setInterval(function () { $$('[data-hitung]').forEach(function (el) { el.textContent = sisaWaktu(el.getAttribute('data-hitung')); }); $$('[data-batas]').forEach(function (el) { el.textContent = sisaBatas(+el.getAttribute('data-batas')); }); }, 20000);
function sisaBatas(t) { var ms = t - Date.now(); if (ms <= 0) return 'Lewat batas'; var j = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4); return String(j).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ' jam'; }

// ================= HALAMAN =================

// ---------- Beranda ----------
Router.daftar('beranda', {
  judul: 'Beranda', kerangka: 'grid',
  muat: function () { return [['toko.boot'], ['toko.katalog'], ['dakwah.publik', {}]]; },
  render: function (c) {
    return Promise.all([Q('toko.katalog'), Q('dakwah.publik', {})]).then(function (h) {
      var produk = h[0], dk = h[1], po = produk.filter(function (p) { return p.tipe === 'PO' && p.batch; }), ready = produk.filter(function (p) { return p.tipe === 'Ready'; });
      var kat = (TOKO.KATEGORI || []).filter(String), seriAda = (TOKO.seri || []).filter(function (sr) { return produk.some(function (p) { return p.seri_id === sr.id; }); });
      c.el.innerHTML =
        '<section class="hero"><div class="mini">' + esc(TOKO.TAGLINE || "Be Syar'i With Thafana") + '</div><h1>Anggun dalam syar\'i, tenang dalam taat.</h1>' +
        '<p>Gamis, khimar, dan set syar\'i pilihan. Pesan pre-order per batch dengan DP ringan, atau pilih koleksi siap kirim.</p>' +
        '<div class="baris wrap"><a class="btn" href="#/katalog">' + ikon('shopping-bag', 's') + ' Lihat Katalog</a><a class="btn sek" href="#/mitra">' + ikon('handshake', 's') + ' Gabung Mitra</a></div></section>' +
        (po.length ? '<div class="seksi" style="padding-bottom:0"><div class="seksi-kepala"><h2>PO Sedang Dibuka</h2><a href="#/katalog?tipe=PO">Lihat semua</a></div></div><div class="karusel">' + po.map(kartuPO).join('') + '</div>' : '') +
        (seriAda.length ? '<div class="seksi" style="padding-bottom:0"><div class="seksi-kepala"><h2>Koleksi</h2><a href="#/seri">Lihat semua</a></div></div><div class="karusel">' + seriAda.map(function (sr) { return kartuSeri(sr, produk.filter(function (p) { return p.seri_id === sr.id; }).length); }).join('') + '</div>' : '') +
        (kat.length ? '<div class="seksi" style="padding-bottom:0"><div class="seksi-kepala"><h2>Kategori</h2></div></div><div class="chip-gulir">' + kat.map(function (k) { return '<a class="chip" href="#/katalog?kat=' + encodeURIComponent(k) + '">' + esc(k) + '</a>'; }).join('') + '</div>' : '') +
        '<div class="seksi"><div class="seksi-kepala"><h2>Siap Kirim</h2><a href="#/katalog?tipe=Ready">Lihat semua</a></div>' +
        (ready.length ? '<div class="grid-produk">' + ready.slice(0, 8).map(kartuProduk).join('') + '</div>' : kosong('Belum ada stok siap kirim', 'Nantikan koleksi berikutnya, insyaAllah.', 'package')) + '</div>' +
        (dk[0] ? '<a class="strip-dakwah" href="#/dakwah/' + esc(dk[0].id) + '"><div class="ikon-bulat">' + ikon('book-heart') + '</div><div style="flex:1;min-width:0"><div class="mini sukses tebal">POJOK DAKWAH</div><h3 style="font-family:var(--f-judul);font-weight:400;font-size:18px">' + esc(dk[0].judul) + '</h3><div class="kecil redup">' + esc(dk[0].ringkasan || '') + '</div></div>' + ikon('chevron-right') + '</a>' : '') +
        '<section class="banner-mitra"><div class="mini" style="color:var(--emas);letter-spacing:.14em">PROGRAM KEMITRAAN</div><h2 class="mt8">Jadi Reseller atau Marketer Thafana</h2><p class="mt8">Diskon khusus hingga 20% untuk reseller, atau komisi tiap transaksi dari link Anda sendiri sebagai marketer.</p><a class="btn mt16" href="#/mitra">Daftar Sekarang ' + ikon('arrow-right', 's') + '</a></section>';
    });
  }
});

// ---------- Katalog ----------
Router.daftar('katalog', {
  judul: 'Katalog', kerangka: 'grid',
  muat: function () { return [['toko.katalog']]; },
  render: function (c) {
    var s = c.hst;
    if (c.q.kat) s.kat = c.q.kat; if (c.q.tipe) s.tipe = c.q.tipe; if (c.q.seri) s.seri = c.q.seri;
    s.kat = s.kat || ''; s.tipe = s.tipe || ''; s.seri = s.seri || ''; s.urut = s.urut || 'urut'; s.cari = s.cari || '';
    return Q('toko.katalog').then(function (produk) {
      var kat = (TOKO.KATEGORI || []).filter(String);
      c.el.innerHTML = '<div class="bilah-filter"><label class="cari">' + ikon('search', 's') + '<input class="inp" type="search" id="k-cari" placeholder="Cari gamis, khimar, set..." value="' + esc(s.cari) + '"></label>' +
        '<div class="chip-gulir" id="k-chip">' + [['', 'Semua'], ['PO', 'Pre-Order'], ['Ready', 'Siap Kirim']].map(function (t) { return '<button class="chip' + (s.tipe === t[0] && !s.kat && !s.seri ? ' aktif' : '') + '" data-tipe="' + t[0] + '">' + t[1] + '</button>'; }).join('') +
        (TOKO.seri || []).filter(function (sr) { return produk.some(function (p) { return p.seri_id === sr.id; }); }).map(function (sr) { return '<button class="chip chip-seri' + (s.seri === sr.id ? ' aktif' : '') + '" data-seri="' + esc(sr.id) + '">' + esc(sr.nama) + '</button>'; }).join('') +
        kat.map(function (k) { return '<button class="chip' + (s.kat === k ? ' aktif' : '') + '" data-kat="' + esc(k) + '">' + esc(k) + '</button>'; }).join('') + '</div></div>' +
        '<div class="seksi"><div class="baris antara mb16"><span class="kecil redup" id="k-jumlah"></span><select class="inp" id="k-urut" style="width:auto;height:36px;padding-top:0;padding-bottom:0;font-size:13px">' +
        [['urut', 'Unggulan'], ['murah', 'Harga terendah'], ['mahal', 'Harga tertinggi'], ['nama', 'Nama A-Z']].map(function (o) { return '<option value="' + o[0] + '"' + (s.urut === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
        '</select></div><div id="k-grid"></div></div>';
      var tampil = function () {
        var q = s.cari.toLowerCase(), daftar = produk.filter(function (p) {
          var sr = p.seri_id ? seriDari(p.seri_id) : null; return (!s.tipe || p.tipe === s.tipe) && (!s.kat || p.kategori === s.kat) && (!s.seri || p.seri_id === s.seri) && (!q || (p.nama + ' ' + p.kategori + ' ' + (sr ? sr.nama : '')).toLowerCase().indexOf(q) >= 0);
        });
        if (s.urut === 'murah') daftar.sort(function (a, b) { return a.harga - b.harga; });
        else if (s.urut === 'mahal') daftar.sort(function (a, b) { return b.harga - a.harga; });
        else if (s.urut === 'nama') daftar.sort(function (a, b) { return a.nama.localeCompare(b.nama); });
        $('#k-jumlah', c.el).textContent = daftar.length + ' produk';
        $('#k-grid', c.el).innerHTML = daftar.length ? '<div class="grid-produk">' + daftar.map(kartuProduk).join('') + '</div>' : kosong('Produk tidak ditemukan', 'Coba kata kunci atau kategori lain.', 'search');
      };
      tampil();
      $('#k-cari', c.el).addEventListener('input', debounce(function (e) { s.cari = e.target.value.trim(); tampil(); }, 150));
      $('#k-urut', c.el).onchange = function (e) { s.urut = e.target.value; tampil(); };
      c.on('click', '#k-chip .chip', function (e, b) {
        $$('#k-chip .chip', c.el).forEach(function (x) { x.classList.remove('aktif'); }); b.classList.add('aktif');
        s.kat = b.getAttribute('data-kat') || ''; s.tipe = b.getAttribute('data-tipe') || ''; s.seri = b.getAttribute('data-seri') || ''; tampil();
      });
    });
  },
  setelah: function (c) { if (c.q.cari) { var i = $('#k-cari', c.el); if (i) i.focus(); } }
});

// ---------- Detail produk ----------
Router.daftar('produk', {
  judul: 'Detail Produk', kerangka: 'detail',
  muat: function (r) { return [['toko.produk', { id: r.param }]]; },
  render: function (c) {
    return Q('toko.produk', { id: c.param }).then(function (p) {
      var b = p.batch, pil = { ukuran: '', opsi: '', warna: '', qty: 1 };
      var adaOp = p.varian.some(function (v) { return v.opsi; }), adaW = p.varian.some(function (v) { return v.warna; });
      var warna = [], petaW = {}, fotoW = {};
      (p.seri ? p.seri.warna : []).forEach(function (w) { if (w.foto) fotoW[w.nama] = w.foto; });
      p.varian.forEach(function (v) { if (v.warna && !petaW[v.warna]) { petaW[v.warna] = 1; warna.push({ nama: v.warna, hex: v.warna_hex }); } });
      var ukuran = uniqArr(p.varian.map(function (v) { return v.ukuran; })), opsi = uniqArr(p.varian.map(function (v) { return v.opsi; }).filter(String));
      if (ukuran.length === 1) pil.ukuran = ukuran[0];
      if (opsi.length === 1) pil.opsi = opsi[0];
      if (warna.length === 1) pil.warna = warna[0].nama;
      var foto = (p.foto.length ? p.foto : ['']).slice(), idxFotoW = {};
      warna.forEach(function (w) { if (fotoW[w.nama] && foto.indexOf(fotoW[w.nama]) < 0) { idxFotoW[w.nama] = foto.length; foto.push(fotoW[w.nama]); } });
      var lblUk = p.label_ukuran || 'Ukuran', lblOp = p.label_opsi || 'Pilihan';
      c.el.innerHTML = '<div class="detail-grid"><div class="galeri">' + lencanaTipe(p) + '<div class="galeri-rel" id="g-rel">' + foto.map(function (f) { return '<div class="foto">' + fotoHtml(f) + '</div>'; }).join('') + '</div>' +
        (foto.length > 1 ? '<div class="galeri-titik">' + foto.map(function (f, i) { return '<i class="' + (i ? '' : 'aktif') + '"></i>'; }).join('') + '</div>' : '') + '</div>' +
        '<div><div class="detail-info"><div class="kecil redup">' + esc(p.kategori) + (p.seri ? ' · <a href="#/seri/' + esc(p.seri.id) + '">' + esc(p.seri.nama) + '</a>' : '') + '</div><h1>' + esc(p.nama) + '</h1><div id="p-harga">' + hargaHtml(p) + '</div>' +
        (p.bahan ? '<div class="baris mt16 redup">' + ikon('circle-check', 's') + '<span>Bahan: ' + esc(p.bahan) + '</span></div>' : '') + '</div>' +
        (b ? '<div class="kartu-kuota"><div class="baris antara"><div class="baris">' + ikon('award') + '<b>' + (+b.kuota ? 'Kuota terpesan: ' + b.terpesan + ' dari ' + b.kuota + ' pcs' : 'Sudah dipesan ' + b.terpesan + ' pcs') + '</b></div>' + (+b.moq ? (b.terpesan >= +b.moq ? '<span class="lencana l-sukses">Minimal order tercapai</span>' : '<span class="lencana l-menunggu">Minimal ' + b.moq + ' pcs</span>') : '') + '</div>' +
          (+b.kuota || +b.moq ? '<div class="progres mt8"><i style="width:' + Math.min(100, Math.round(b.terpesan / Math.max(1, +b.kuota || +b.moq) * 100)) + '%"></i></div>' : '') +
          '<div class="kolom mt16 kecil"><div class="baris">' + ikon('timer', 's') + ' PO ditutup dalam <b data-hitung="' + esc(b.tutup) + '">' + sisaWaktu(b.tutup) + '</b> (' + tgl(b.tutup) + ')</div>' +
          (b.estimasi ? '<div class="baris">' + ikon('truck', 's') + ' Estimasi kirim: <b>' + tgl(b.estimasi) + '</b></div>' : '') +
          '<div class="baris">' + ikon('wallet', 's') + ' DP ' + b.dp + '% saat pesan, pelunasan saat barang siap kirim</div></div></div>' : '') +
        '<div class="seksi"><div class="kartu"><div class="baris antara"><h3>Pilih ' + esc(lblUk) + ' <span class="kecil redup" id="p-uk-label"></span></h3>' + (p.panduan_ukuran ? '<button class="btn hantu kecil" id="b-panduan">' + ikon('sliders-horizontal', 's') + ' Panduan Ukuran</button>' : '') + '</div>' +
        '<div class="pilih-ukuran mt16" id="p-ukuran"></div>' +
        (adaOp ? '<h3 class="mt24">Pilih ' + esc(lblOp) + ' <span class="kecil redup" id="p-op-label"></span></h3><div class="pilih-ukuran pilih-opsi mt16" id="p-opsi"></div>' : '') +
        (adaW ? '<h3 class="mt24">Pilihan Warna <span class="kecil redup" id="p-warna-label"></span></h3><div class="pilih-warna mt16" id="p-warna"></div>' : '') +
        '<div class="baris antara mt24"><h3>Jumlah</h3><div class="stepper"><button id="q-kurang" aria-label="Kurangi">' + ikon('minus', 's') + '</button><span id="q-n">1</span><button id="q-tambah" aria-label="Tambah">' + ikon('plus', 's') + '</button></div></div>' +
        '<div class="kecil redup mt8" id="p-stok"></div></div>' +
        (p.deskripsi ? '<div class="kartu mt16"><h3>Deskripsi</h3><p class="teks-isi mt8">' + esc(p.deskripsi) + '</p>' + (p.perawatan ? '<h4 class="mt16">Perawatan</h4><p class="teks-isi mt8 kecil">' + esc(p.perawatan) + '</p>' : '') + '</div>' : '') +
        '<div class="bilah-beli"><button class="btn" id="b-tambah">' + ikon('shopping-bag', 's') + ' Tambah ke Keranjang</button><a class="btn wa ikon" target="_blank" rel="noopener" aria-label="Tanya via WhatsApp" href="' + waAdmin('Assalamu\'alaikum, saya ingin bertanya tentang ' + p.nama + ' (' + p.id + ').') + '">' + ikon('message-circle') + '</a></div>' +
        '</div></div></div>' +
        (p.seri && p.seri_produk && p.seri_produk.length ? '<div class="seksi"><div class="seksi-kepala"><h2>Lengkapi dari ' + esc(p.seri.nama) + '</h2><a href="#/seri/' + esc(p.seri.id) + '">Lihat koleksi</a></div><div class="grid-produk">' + p.seri_produk.slice(0, 8).map(kartuProduk).join('') + '</div></div>' : '') +
        (p.terkait.length ? '<div class="seksi"><div class="seksi-kepala"><h2>Produk Terkait</h2></div><div class="grid-produk">' + p.terkait.map(kartuProduk).join('') + '</div></div>' : '');
      document.body.classList.add('ada-bilah-beli');

      var cocok = function (v, kecuali) { return (kecuali === 'ukuran' || !pil.ukuran || v.ukuran === pil.ukuran) && (kecuali === 'opsi' || !adaOp || !pil.opsi || v.opsi === pil.opsi) && (kecuali === 'warna' || !adaW || !pil.warna || v.warna === pil.warna); };
      var tersedia = function (dim, nilai) { return p.varian.some(function (v) { return v[dim] === nilai && cocok(v, dim) && (p.tipe !== 'Ready' || v.stok > 0); }); };
      var varianDipilih = function () { return p.varian.filter(function (v) { return v.ukuran === pil.ukuran && (!adaOp || v.opsi === pil.opsi) && (!adaW || v.warna === pil.warna); })[0]; };
      var stokMaks = function () { var v = varianDipilih(); return p.tipe === 'PO' ? (b && b.kuota ? Math.max(0, b.kuota - b.terpesan) : 99) : (v ? v.stok : 99); };
      var hargaV = function (v) { return v.harga_mitra || v.harga; };
      var gambarHarga = function () {
        var v = varianDipilih(), el = $('#p-harga', c.el);
        if (v) { el.innerHTML = '<span class="harga">' + rp(hargaV(v)) + '</span>' + (v.harga_mitra ? '<span class="harga-coret">' + rp(v.harga) + '</span><br><span class="harga-mitra">Harga mitra</span>' : (p.harga_coret > v.harga ? '<span class="harga-coret">' + rp(p.harga_coret) + '</span>' : '')); return; }
        var hs = p.varian.filter(function (x) { return cocok(x); }).map(hargaV); if (!hs.length) hs = p.varian.map(hargaV);
        var a = Math.min.apply(null, hs), z = Math.max.apply(null, hs);
        el.innerHTML = '<span class="harga">' + rp(a) + (z > a ? '<span class="harga-sampai"> – ' + rp(z) + '</span>' : '') + '</span>' + (p.harga_mitra ? '<br><span class="harga-mitra">Harga mitra</span>' : '') + (z > a ? '<div class="kecil redup">Harga menyesuaikan pilihan ' + esc(lblUk.toLowerCase()) + (adaOp ? ' dan ' + esc(lblOp.toLowerCase()) : '') + '.</div>' : '');
      };
      var gambarOpsi = function () {
        $('#p-ukuran', c.el).innerHTML = ukuran.map(function (u) { return '<button class="opsi' + (pil.ukuran === u ? ' aktif' : '') + '" data-ukuran="' + esc(u) + '"' + (tersedia('ukuran', u) ? '' : ' disabled') + '>' + esc(u) + '</button>'; }).join('');
        if (adaOp) $('#p-opsi', c.el).innerHTML = opsi.map(function (o) { return '<button class="opsi' + (pil.opsi === o ? ' aktif' : '') + '" data-opsi="' + esc(o) + '"' + (tersedia('opsi', o) ? '' : ' disabled') + '>' + esc(o) + '</button>'; }).join('');
        if (adaW) $('#p-warna', c.el).innerHTML = warna.map(function (w) { return '<button class="opsi' + (pil.warna === w.nama ? ' aktif' : '') + '" data-warna="' + esc(w.nama) + '"' + (tersedia('warna', w.nama) ? '' : ' disabled') + '><span class="swatch" style="background:' + esc(w.hex || '#eee') + '"></span>' + esc(w.nama) + '</button>'; }).join('');
        $('#p-uk-label', c.el).textContent = pil.ukuran ? '· ' + pil.ukuran : '';
        if (adaOp) $('#p-op-label', c.el).textContent = pil.opsi ? '· ' + pil.opsi : '';
        if (adaW) $('#p-warna-label', c.el).textContent = pil.warna ? '· ' + pil.warna : '';
        var v = varianDipilih(), maks = stokMaks();
        if (pil.qty > maks) pil.qty = Math.max(1, maks);
        $('#q-n', c.el).textContent = pil.qty;
        $('#q-tambah', c.el).disabled = pil.qty >= maks; $('#q-kurang', c.el).disabled = pil.qty <= 1;
        var perlu = [!pil.ukuran && lblUk.toLowerCase(), adaOp && !pil.opsi && lblOp.toLowerCase(), adaW && !pil.warna && 'warna'].filter(Boolean);
        $('#p-stok', c.el).textContent = p.tipe === 'PO' ? (b ? 'Sisa kuota batch: ' + (b.kuota ? Math.max(0, b.kuota - b.terpesan) + ' pcs' : 'tanpa batas') : 'Pre-order sedang tidak dibuka.') : (v ? (v.stok > 0 ? 'Stok tersedia: ' + v.stok + ' pcs' : 'Stok habis untuk pilihan ini') : perlu.length ? 'Pilih ' + perlu.join(', ') + ' untuk melihat stok.' : 'Kombinasi ini tidak tersedia.');
        var bisa = p.tipe === 'PO' ? !!b && maks > 0 : true;
        $('#b-tambah', c.el).disabled = !bisa;
        if (!bisa) $('#b-tambah', c.el).innerHTML = p.tipe === 'PO' ? 'Pre-order ditutup' : 'Stok habis';
        gambarHarga();
      };
      gambarOpsi();
      var rel = $('#g-rel', c.el);
      var keFoto = function (i) { if (rel && i >= 0) rel.scrollTo({ left: i * rel.clientWidth, behavior: 'smooth' }); };
      c.on('click', '[data-ukuran]', function (e, t) { pil.ukuran = t.getAttribute('data-ukuran'); gambarOpsi(); });
      c.on('click', '[data-opsi]', function (e, t) { pil.opsi = t.getAttribute('data-opsi'); gambarOpsi(); });
      c.on('click', '[data-warna]', function (e, t) { pil.warna = t.getAttribute('data-warna'); gambarOpsi(); if (idxFotoW[pil.warna] !== undefined) keFoto(idxFotoW[pil.warna]); });
      $('#q-tambah', c.el).onclick = function () { pil.qty++; gambarOpsi(); };
      $('#q-kurang', c.el).onclick = function () { pil.qty = Math.max(1, pil.qty - 1); gambarOpsi(); };
      if ($('#b-panduan', c.el)) $('#b-panduan', c.el).onclick = function () { Modal.buka({ judul: 'Panduan Ukuran', isi: '<p class="teks-isi">' + esc(p.panduan_ukuran) + '</p>' }); };
      if (rel && foto.length > 1) rel.addEventListener('scroll', debounce(function () { var i = Math.round(rel.scrollLeft / rel.clientWidth); $$('.galeri-titik i', c.el).forEach(function (x, j) { x.classList.toggle('aktif', i === j); }); }, 60), { passive: true });
      $('#b-tambah', c.el).onclick = function () {
        if (!pil.ukuran) return toast('Pilih ' + lblUk.toLowerCase() + ' terlebih dahulu.', 'peringatan');
        if (adaOp && !pil.opsi) return toast('Pilih ' + lblOp.toLowerCase() + ' terlebih dahulu.', 'peringatan');
        if (adaW && !pil.warna) return toast('Pilih warna terlebih dahulu.', 'peringatan');
        var v = varianDipilih();
        if (!v) return toast('Kombinasi pilihan ini tidak tersedia.', 'peringatan');
        if (p.tipe === 'Ready' && v.stok < pil.qty) return toast('Stok tidak mencukupi.', 'peringatan');
        Keranjang.tambah({ varian_id: v.id, produk_id: p.id, nama: p.nama, ukuran: labelVar(v), warna: v.warna, harga: hargaV(v), foto: (fotoW[v.warna] || p.foto[0] || ''), tipe: p.tipe, batch: b ? (b.nama || b.id) : '', qty: pil.qty });
        toast(p.nama + ' masuk keranjang.');
        Modal.buka({ judul: 'Masuk keranjang', ukuran: 'sempit', isi: '<div class="baris">' + ikon('circle-check', 'l') + '<div><b>' + esc(p.nama) + '</b><div class="kecil redup">' + esc([labelVar(v), v.warna, pil.qty + ' pcs'].filter(String).join(' · ') + ' · ' + rp(hargaV(v) * pil.qty)) + '</div></div></div>',
          kaki: '<button class="btn abu" data-tutup>Lanjut Belanja</button><a class="btn" href="#/keranjang" data-tutup>Lihat Keranjang</a>' });
      };
    });
  }
});

// ---------- Koleksi / Seri ----------
Router.daftar('seri', {
  judul: function (r) { var sr = r.param ? seriDari(r.param) : null; return sr ? sr.nama : 'Koleksi'; }, kerangka: 'grid',
  muat: function () { return [['toko.katalog']]; },
  render: function (c) {
    return Q('toko.katalog').then(function (produk) {
      var semua = (TOKO.seri || []), sr = c.param ? seriDari(c.param) : null;
      if (!sr) {
        c.el.innerHTML = '<div class="seksi"><div class="seksi-kepala"><h2>Koleksi</h2><span class="kecil redup">' + semua.length + ' seri</span></div>' +
          (semua.length ? '<div class="grid-koleksi">' + semua.map(function (x) { return kartuSeri(x, produk.filter(function (p) { return p.seri_id === x.id; }).length); }).join('') + '</div>' : kosongToko('Belum ada koleksi', 'Nantikan koleksi terbaru kami, insyaAllah.', 'layers', '#/katalog', 'Lihat Katalog')) + '</div>';
        return;
      }
      var daftar = produk.filter(function (p) { return p.seri_id === sr.id; }), hs = daftar.map(function (p) { return p.harga_mitra || p.harga; });
      c.el.innerHTML = '<section class="hero-seri">' + (sr.foto.length ? '<div class="lookbook" id="lb">' + sr.foto.map(function (f) { return '<div class="foto">' + fotoHtml(f, 'layers') + '</div>'; }).join('') + '</div>' : '') +
        '<div class="hero-seri-teks"><div class="mini" style="letter-spacing:.16em;color:var(--emas)">KOLEKSI</div><h1>' + esc(sr.nama) + '</h1>' + (sr.deskripsi ? '<p class="teks-isi">' + esc(sr.deskripsi) + '</p>' : '') +
        '<div class="kecil redup mt8">' + daftar.length + ' produk' + (hs.length ? ' · mulai ' + rp(Math.min.apply(null, hs)) : '') + '</div>' +
        (sr.warna.length ? '<div class="warna-seri mt16">' + sr.warna.map(function (w) { return '<span class="warna-item">' + (w.foto ? '<img src="' + esc(gambar(w.foto, 160)) + '" alt="">' : '<i style="background:' + esc(w.hex) + '"></i>') + '<span>' + esc(w.nama) + '</span></span>'; }).join('') + '</div>' : '') + '</div></section>' +
        '<div class="seksi"><div class="seksi-kepala"><h2>Produk dalam koleksi</h2></div>' + (daftar.length ? '<div class="grid-produk">' + daftar.map(kartuProduk).join('') + '</div>' : kosong('Produk segera hadir', 'Produk koleksi ini sedang disiapkan.', 'shirt')) + '</div>';
    });
  }
});
function uniqArr(a) { var s = {}, o = []; a.forEach(function (x) { if (!s[x]) { s[x] = 1; o.push(x); } }); return o; }

// ---------- Keranjang & checkout ----------
Router.daftar('keranjang', {
  judul: 'Keranjang & Checkout', kerangka: 'detail',
  muat: function () { return [['toko.katalog']]; },
  render: function (c) {
    if (!Keranjang.items.length) { c.el.innerHTML = kosongToko('Keranjang masih kosong', 'Yuk pilih busana syar\'i favorit Anda.', 'shopping-cart', '#/katalog', 'Mulai Belanja'); return; }
    return Q('toko.katalog').then(function (produk) {
      var peta = {}; produk.forEach(function (p) { peta[p.id] = p; });
      // Segarkan harga & status dari katalog terbaru
      var masalah = [];
      Keranjang.items.forEach(function (it) {
        var p = peta[it.produk_id];
        if (!p) { masalah.push(it.nama + ' sudah tidak tersedia'); it.hilang = true; return; }
        it.harga = p.harga_mitra || p.harga; it.tipe = p.tipe; it.hilang = false;
        if (p.tipe === 'PO' && !p.batch) { masalah.push('Pre-order ' + p.nama + ' sudah ditutup'); it.hilang = true; }
        it.dp = p.batch ? p.batch.dp : 0; it.batch = p.batch ? (p.batch.nama || p.batch.id) : '';
      });
      var data = Simpan.ambil('pembeli', {}), st = c.hst;
      st.mode = st.mode || 'DP'; st.voucher = st.voucher || null; st.kurir = st.kurir || data.kurir || ((TOKO.ONGKIR || [])[0] || {}).kurir || '';
      var ref = refAktif();
      var hitung = function () {
        var it = Keranjang.items.filter(function (x) { return !x.hilang; });
        var sub = it.reduce(function (a, x) { return a + x.harga * x.qty; }, 0);
        var adaPO = it.some(function (x) { return x.tipe === 'PO'; });
        var dp = it.reduce(function (a, x) { return Math.max(a, x.tipe === 'PO' ? (x.dp || +TOKO.DP_PERSEN || 50) : 0); }, 0);
        var ok = (TOKO.ONGKIR || []).filter(function (o) { return o.kurir === st.kurir; })[0];
        var ongkir = ok ? +ok.tarif || 0 : 0, diskon = st.voucher ? Math.min(sub, st.voucher.diskon) : 0;
        var total = sub - diskon + ongkir, mode = adaPO && st.mode === 'DP' ? 'DP' : 'Lunas';
        return { sub: sub, adaPO: adaPO, dp: dp, ongkir: ongkir, diskon: diskon, total: total, mode: mode, wajib: mode === 'DP' ? Math.round(total * dp / 100) : total, n: it.length };
      };
      c.el.innerHTML = '<div class="kolom-checkout"><div class="kolom" style="gap:16px">' +
        (masalah.length ? '<div class="kartu krem"><div class="baris bahaya">' + ikon('triangle-alert', 's') + '<b>Perlu diperhatikan</b></div><ul class="kecil" style="margin:8px 0 0 18px;padding:0">' + masalah.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></div>' : '') +
        '<div class="kartu"><div class="baris antara"><h3>Keranjang Anda</h3><button class="btn hantu kecil" id="b-kosongkan">' + ikon('trash-2', 's') + ' Kosongkan</button></div><div id="daftar-item"></div></div>' +
        '<div class="kartu" id="kartu-skema"></div>' +
        '<form class="kartu" id="f-checkout" novalidate><h3 class="mb16">Data Pemesan & Pengiriman</h3>' +
        (ref ? '<div class="ref-aktif">' + ikon('badge-check', 's') + 'Kode referral mitra: <b>' + esc(ref) + '</b><span class="spasi"></span><span class="mini">Aktif</span></div>' : '') +
        '<div class="fld"><label>Nama lengkap <span class="wajib">*</span></label><input class="inp" name="nama" autocomplete="name" placeholder="Contoh: Siti Fatimah" value="' + esc(data.nama || '') + '"></div>' +
        '<div class="fld"><label>Nomor WhatsApp <span class="wajib">*</span></label><input class="inp" name="hp" inputmode="tel" autocomplete="tel" placeholder="08xxxxxxxxxx" value="' + esc(data.hp || '') + '"><span class="bantu">Invoice dan info pesanan dikirim ke nomor ini.</span></div>' +
        '<div class="fld"><label>Alamat lengkap <span class="wajib">*</span></label><textarea class="inp" name="alamat" rows="3" autocomplete="street-address" placeholder="Jalan, RT/RW, kelurahan, kecamatan, kode pos">' + esc(data.alamat || '') + '</textarea></div>' +
        '<div class="fld"><label>Kota / Kabupaten</label><input class="inp" name="kota" autocomplete="address-level2" placeholder="Contoh: Sleman" value="' + esc(data.kota || '') + '"></div>' +
        '<div class="fld"><label>Pilihan kurir <span class="wajib">*</span></label><select class="inp" name="kurir" id="i-kurir">' + (TOKO.ONGKIR || []).map(function (o) { return '<option value="' + esc(o.kurir) + '"' + (o.kurir === st.kurir ? ' selected' : '') + '>' + esc(o.kurir) + ' · ' + (+o.tarif ? rp(o.tarif) : 'Gratis') + (o.etd && o.etd !== '-' ? ' (' + esc(o.etd) + ')' : '') + '</option>'; }).join('') + '</select></div>' +
        '<div class="fld"><label>Kode voucher</label><div class="baris"><input class="inp" name="voucher" id="i-voucher" placeholder="Opsional" style="text-transform:uppercase" value="' + esc(st.voucher ? st.voucher.kode : '') + '"><button type="button" class="btn sek" id="b-voucher">Pakai</button></div><span class="bantu" id="voucher-info">' + (st.voucher ? 'Hemat ' + rp(st.voucher.diskon) + ' (' + esc(st.voucher.label) + ')' : '') + '</span></div>' +
        '<div class="fld"><label>Catatan untuk penjual</label><input class="inp" name="catatan" placeholder="Opsional"></div>' +
        '<label class="cek"><input type="checkbox" name="terima_dakwah" ' + (data.terima_dakwah === false ? '' : 'checked') + '><span>Saya bersedia menerima kiriman dakwah pekanan via WhatsApp</span></label>' +
        '</form></div><div class="kanan-lengket"><div class="kartu"><h3>Ringkasan Pembayaran</h3><div class="mt16" id="ringkasan"></div>' +
        '<button class="btn penuh mt16" id="b-pesan">' + ikon('receipt', 's') + ' Buat Pesanan & Dapatkan Invoice</button>' +
        '<p class="kecil redup mt16" id="kebijakan"></p></div></div></div>';

      var gambar2 = function () {
        var h = hitung();
        $('#daftar-item', c.el).innerHTML = Keranjang.items.map(function (it) {
          return '<div class="item-keranjang"' + (it.hilang ? ' style="opacity:.5"' : '') + '><a class="foto" href="#/produk/' + esc(it.produk_id) + '">' + fotoHtml(it.foto) + '</a><div style="flex:1;min-width:0">' +
            (it.tipe === 'PO' ? '<span class="lencana l-po">PO ' + esc(it.batch || '') + '</span>' : '<span class="lencana l-ready">Ready</span>') +
            '<h4 class="mt8">' + esc(it.nama) + '</h4><div class="kecil redup">' + esc(it.ukuran + ' · ' + it.warna) + '</div>' +
            '<div class="baris antara mt8"><div class="stepper kecil"><button data-kurang="' + esc(it.varian_id) + '" aria-label="Kurangi">' + ikon(it.qty > 1 ? 'minus' : 'trash-2', 's') + '</button><span>' + it.qty + '</span><button data-tambah="' + esc(it.varian_id) + '" aria-label="Tambah">' + ikon('plus', 's') + '</button></div>' +
            '<b class="harga">' + rp(it.harga * it.qty) + '</b></div></div></div>';
        }).join('');
        $('#kartu-skema', c.el).style.display = h.adaPO ? '' : 'none';
        if (h.adaPO) {
          var totalTanpaDp = h.total;
          $('#kartu-skema', c.el).innerHTML = '<div class="baris antara mb16"><h3>Pilih Skema Pembayaran</h3><span class="kecil redup">Wajib pilih 1</span></div>' +
            '<label class="opsi-bayar' + (h.mode === 'DP' ? ' aktif' : '') + '"><input type="radio" name="mode" value="DP"' + (h.mode === 'DP' ? ' checked' : '') + '><div><b>Bayar DP ' + h.dp + '% (' + rp(Math.round(totalTanpaDp * h.dp / 100)) + ')</b><div class="mt8"><span class="lencana l-po">Rekomendasi PO</span></div><div class="kecil redup mt8">Pelunasan dibayar saat produk siap kirim.</div></div></label>' +
            '<label class="opsi-bayar' + (h.mode === 'Lunas' ? ' aktif' : '') + '"><input type="radio" name="mode" value="Lunas"' + (h.mode === 'Lunas' ? ' checked' : '') + '><div><b>Bayar Lunas (' + rp(totalTanpaDp) + ')</b><div class="kecil redup mt8">Langsung lunas tanpa tagihan pelunasan nanti.</div></div></label>';
        }
        $('#ringkasan', c.el).innerHTML =
          '<div class="ringkas-baris"><span class="redup">Subtotal produk</span><span class="rp">' + rp(h.sub) + '</span></div>' +
          '<div class="ringkas-baris"><span class="redup">Diskon voucher</span><span class="rp">' + (h.diskon ? '-' + rp(h.diskon) : rp(0)) + '</span></div>' +
          '<div class="ringkas-baris"><span class="redup">Ongkos kirim</span><span class="rp">' + rp(h.ongkir) + '</span></div>' +
          '<div class="ringkas-baris"><span>Total pesanan</span><span class="rp tebal">' + rp(h.total) + '</span></div>' +
          '<div class="ringkas-baris total"><span>Bayar sekarang<div class="mini redup" style="font-weight:400">' + (h.mode === 'DP' ? 'DP ' + h.dp + '% dari total' : 'Lunas') + '</div></span><span class="rp">' + rp(h.wajib) + '</span></div>' +
          (h.mode === 'DP' ? '<div class="ringkas-baris kecil"><span class="redup">Pelunasan nanti</span><span class="rp">' + rp(h.total - h.wajib) + '</span></div>' : '');
        $('#kebijakan', c.el).textContent = h.adaPO ? (TOKO.KEBIJAKAN_PO || '') : '';
        $('#b-pesan', c.el).disabled = !h.n;
      };
      gambar2();
      var cekVoucher = function (diam) {
        var kode = $('#i-voucher', c.el).value.trim().toUpperCase(), info = $('#voucher-info', c.el);
        if (!kode) { st.voucher = null; info.textContent = ''; gambar2(); return Promise.resolve(); }
        return T('voucher.cek', { kode: kode, subtotal: hitung().sub }, { diam: diam }).then(function (r) {
          if (r.valid) { st.voucher = r; info.innerHTML = '<span class="sukses">' + ikon('circle-check', 's') + ' Hemat ' + rp(r.diskon) + ' (' + esc(r.label) + ')</span>'; }
          else { st.voucher = null; info.innerHTML = '<span class="bahaya">' + esc(r.pesan) + '</span>'; }
          gambar2();
        }, galat);
      };
      var ubahQty = function (vid, d) {
        var it = Keranjang.items.filter(function (x) { return x.varian_id === vid; })[0]; if (!it) return;
        Keranjang.ubah(vid, it.qty + d);
        if (!Keranjang.items.length) return Router.tampilkan();
        gambar2(); if (st.voucher) cekVoucher(true);
      };
      c.on('click', '[data-tambah]', function (e, t) { ubahQty(t.getAttribute('data-tambah'), 1); });
      c.on('click', '[data-kurang]', function (e, t) { ubahQty(t.getAttribute('data-kurang'), -1); });
      c.on('change', 'input[name=mode]', function (e, t) { st.mode = t.value; gambar2(); });
      $('#i-kurir', c.el).onchange = function (e) { st.kurir = e.target.value; gambar2(); };
      $('#b-voucher', c.el).onclick = function (e) { tombolMuat(e.currentTarget, cekVoucher(false)); };
      $('#b-kosongkan', c.el).onclick = function () { konfirmasi('Kosongkan keranjang?', 'Semua produk di keranjang akan dihapus.', 'Kosongkan', true).then(function (ya) { if (ya) { Keranjang.kosongkan(); Router.tampilkan(); } }); };
      $('#b-pesan', c.el).onclick = function (e) {
        var f = $('#f-checkout', c.el), d = ambilForm(f), h = hitung(), btn = e.currentTarget;
        tandaiGalat(f, null);
        if (!d.nama) return tandaiGalat(f, { message: 'Nama wajib diisi.', fields: ['nama'] }), $('[name=nama]', f).focus();
        if (!hpValid(d.hp)) return tandaiGalat(f, { message: 'Nomor WhatsApp tidak valid (contoh 081234567890).', fields: ['hp'] }), $('[name=hp]', f).focus();
        if (d.alamat.length < 10) return tandaiGalat(f, { message: 'Tulis alamat lengkap agar paket sampai.', fields: ['alamat'] }), $('[name=alamat]', f).focus();
        Simpan.taruh('pembeli', { nama: d.nama, hp: d.hp, alamat: d.alamat, kota: d.kota, kurir: d.kurir, terima_dakwah: d.terima_dakwah });
        var payload = { nama: d.nama, hp: d.hp, alamat: d.alamat, kota: d.kota, kurir: d.kurir, catatan: d.catatan, terima_dakwah: d.terima_dakwah,
          voucher: st.voucher ? st.voucher.kode : '', mode_bayar: h.mode, ref: ref,
          items: Keranjang.items.filter(function (x) { return !x.hilang; }).map(function (x) { return { varian_id: x.varian_id, qty: x.qty }; }) };
        tombolMuat(btn, T('toko.checkout', payload)).then(function (r) {
          catatRiwayat({ id: r.id, sig: r.sig, hp: hp08(d.hp), total: r.total, t: Date.now() });
          Keranjang.kosongkan(); c.hst.voucher = null;
          toast('Pesanan ' + r.id + ' berhasil dibuat. Jazakillah khairan!');
          Router.ke('#/bayar/' + r.id + '.' + r.sig);
        }, function (er) { if (er.fields) tandaiGalat(f, er); galat(er); });
      };
    });
  }
});

// ---------- Bayar & unggah bukti ----------
function uraiKode(param) { var i = String(param || '').lastIndexOf('.'); return i > 0 ? { id: param.slice(0, i), sig: param.slice(i + 1) } : { id: param, sig: '' }; }
Router.daftar('bayar', {
  judul: 'Pembayaran', kerangka: 'detail',
  muat: function (r) { var k = uraiKode(r.param); return [['toko.invoice', k]]; },
  render: function (c) {
    var k = uraiKode(c.param);
    return Q('toko.invoice', k, { ttl: 0 }).then(function (inv) {
      var sudahDibayar = inv.dibayar > 0, perluBayar = inv.dibayar > 0 ? inv.sisa : inv.wajib_dp;
      var menunggu = inv.status_bayar === 'Menunggu Verifikasi', lunas = inv.sisa <= 0;
      var batas = !sudahDibayar && inv.status_bayar === 'Belum Bayar' ? (keEpoch(inv.tanggal) + (+TOKO.BATAS_BAYAR_JAM || 24) * 36e5) : 0;
      var rek = (inv.toko.rekening || []).filter(function (r) { return r.nomor; });
      if (inv.status === 'Batal') { c.el.innerHTML = '<div class="pad">' + kosongToko('Pesanan dibatalkan', 'Pesanan ' + inv.id + ' sudah dibatalkan. Hubungi admin bila ada pertanyaan.', 'circle-x', '#/katalog', 'Kembali Belanja') + '</div>'; return; }
      c.el.innerHTML = '<div class="kolom-checkout"><div class="kolom" style="gap:16px">' +
        (lunas ? '<div class="kartu tengah"><div class="sukses-bulat">' + ikon('circle-check', 'l') + '</div><h2>Pesanan sudah lunas</h2><p class="redup mt8">Jazakillah khairan. Pesanan ' + esc(inv.id) + ' akan kami proses sesuai jadwal.</p><a class="btn sek mt16" href="#/invoice/' + esc(inv.id + '.' + inv.sig) + '">' + ikon('file-text', 's') + ' Lihat Invoice</a></div>' :
        '<div class="kartu">' + (batas ? '<div class="batas-waktu mb16">' + ikon('clock', 's') + ' Batas waktu transfer <b data-batas="' + batas + '">' + sisaBatas(batas) + '</b></div>' : '') +
        (menunggu ? '<div class="batas-waktu mb16" style="background:var(--emas-muda);color:#8a6418">' + ikon('hourglass', 's') + ' Bukti sebelumnya sedang diverifikasi admin</div>' : '') +
        '<div class="baris antara"><span class="kecil redup">Rekening tujuan transfer</span><span class="lencana l-sukses">Verifikasi manual cepat</span></div>' +
        '<div class="mt8">' + (rek.length ? rek.map(function (r) { return '<div class="rek"><div style="flex:1"><b>' + esc(r.bank) + '</b><div class="nomor">' + esc(r.nomor) + '</div><div class="kecil redup">a.n. ' + esc(r.atas_nama || '') + '</div></div><button class="btn sek kecil" data-salin="' + esc(String(r.nomor).replace(/\s/g, '')) + '">' + ikon('copy', 's') + ' Salin</button></div>'; }).join('') : '<p class="redup kecil">Nomor rekening belum diatur. Hubungi admin.</p>') + '</div>' +
        '<div class="nominal-transfer"><div style="flex:1"><div class="kecil redup">' + (sudahDibayar ? 'Sisa pelunasan' : inv.mode_bayar === 'DP' ? 'Nominal DP yang harus ditransfer' : 'Nominal yang harus ditransfer') + '</div><div class="rp">' + rp(perluBayar) + '</div></div><button class="btn kecil" data-salin="' + perluBayar + '">' + ikon('copy', 's') + ' Salin</button></div></div>' +
        '<div class="kartu"><h3>Unggah Bukti Transfer</h3><div class="dropzone mt16" id="dz">' + ikon('camera', 'l') + '<div class="mt8">Ketuk untuk unggah foto bukti transfer</div><div class="kecil">JPG/PNG, otomatis dikompres</div></div>' +
        '<div class="fld mt16"><label>Nominal yang ditransfer</label><input class="inp" id="i-nominal" inputmode="numeric" value="' + angka(perluBayar) + '"></div>' +
        '<div class="fld"><label>Transfer dari bank</label><select class="inp" id="i-metode">' + (rek.length ? rek : [{ bank: 'Transfer' }]).map(function (r) { return '<option>' + esc('Transfer ' + r.bank) + '</option>'; }).join('') + '<option>QRIS / E-wallet</option></select></div>' +
        '<button class="btn penuh" id="b-kirim" disabled>' + ikon('upload', 's') + ' Kirim Bukti Pembayaran</button></div>') +
        '</div><div class="kanan-lengket"><div class="kartu"><div class="baris antara"><h3>Pesanan ' + esc(inv.id) + '</h3>' + lencana(inv.status_bayar) + '</div>' +
        '<div class="mt16">' + inv.item.map(function (i) { return '<div class="ringkas-baris"><span>' + esc(i.nama) + ' <span class="redup kecil">' + esc(i.ukuran + '/' + i.warna) + ' ×' + i.qty + '</span></span><span class="rp">' + rp(i.subtotal) + '</span></div>'; }).join('') + '</div>' +
        '<div class="ringkas-baris total"><span>Total</span><span class="rp">' + rp(inv.total) + '</span></div>' +
        '<div class="ringkas-baris kecil"><span class="redup">Sudah dibayar</span><span class="rp">' + rp(inv.dibayar) + '</span></div>' +
        '<div class="ringkas-baris kecil"><span class="redup">Sisa tagihan</span><span class="rp tebal">' + rp(inv.sisa) + '</span></div>' +
        '<div class="kolom mt16"><a class="btn sek penuh" href="#/invoice/' + esc(inv.id + '.' + inv.sig) + '">' + ikon('file-text', 's') + ' Lihat Invoice</a>' +
        '<a class="btn wa penuh" target="_blank" rel="noopener" href="' + waAdmin('Assalamu\'alaikum admin, saya sudah membuat pesanan ' + inv.id + ' sebesar ' + rp(inv.total) + '. Mohon dicek, jazakillah khairan.') + '">' + ikon('message-circle', 's') + ' Konfirmasi via WhatsApp</a></div></div></div></div>';
      c.on('click', '[data-salin]', function (e, t) { salin(t.getAttribute('data-salin'), 'Nomor'); });
      if (lunas) return;
      var dataUrl = '';
      pasangDropzone($('#dz', c.el), function (u) { dataUrl = u; $('#b-kirim', c.el).disabled = false; });
      $('#b-kirim', c.el).onclick = function (e) {
        var nominal = Number($('#i-nominal', c.el).value.replace(/\D/g, ''));
        if (!dataUrl) return toast('Unggah foto bukti transfer dulu.', 'peringatan');
        if (!nominal) return toast('Isi nominal yang ditransfer.', 'peringatan');
        tombolMuat(e.currentTarget, T('bayar.unggah', { id: inv.id, sig: inv.sig, data_url: dataUrl, nominal: nominal, metode: $('#i-metode', c.el).value }, { batasMs: 90000 })).then(function (r) {
          Modal.buka({ judul: 'Bukti diterima', ukuran: 'sempit', isi: '<div class="tengah"><div class="sukses-bulat">' + ikon('circle-check', 'l') + '</div><h3>Pesanan diterima, Jazakillah khairan</h3><p class="redup mt8">' + esc(r.pesan) + '</p><div class="kecil redup">ID Pesanan: <b class="primer">' + esc(inv.id) + '</b></div></div>',
            kaki: '<a class="btn sek" href="#/invoice/' + esc(inv.id + '.' + inv.sig) + '" data-tutup>Lihat Invoice</a><a class="btn" href="#/lacak?id=' + esc(inv.id) + '" data-tutup>Lacak Pesanan</a>' });
          Router.tampilkan({ diam: true });
        }, galat);
      };
    });
  }
});

// ---------- Invoice resmi ber-QR (cetak → PDF) ----------
function qrDataUrl(teks, sel) { try { var q = qrcode(0, 'M'); q.addData(teks); q.make(); return q.createDataURL(sel || 4, 2); } catch (e) { return ''; } }
Router.daftar('invoice', {
  judul: 'Invoice', kerangka: 'detail',
  muat: function (r) { return [['toko.invoice', uraiKode(r.param)]]; },
  render: function (c) {
    var k = uraiKode(c.param);
    return Q('toko.invoice', k).then(function (inv) {
      var cap = inv.status === 'Batal' ? ['batal', 'Dibatalkan'] : inv.sisa <= 0 ? ['lunas', 'Lunas'] : inv.dibayar > 0 ? ['dp', 'DP Diterima'] : inv.status_bayar === 'Menunggu Verifikasi' ? ['dp', 'Menunggu Verifikasi'] : ['belum', 'Belum Bayar'];
      var urlVerif = urlToko() + '#/verifikasi/' + inv.kode_verifikasi;
      c.el.innerHTML = '<div class="pad"><div class="baris wrap mb16 tidak-cetak"><a class="btn hantu kecil" href="javascript:history.back()">' + ikon('arrow-left', 's') + ' Kembali</a><span class="spasi"></span>' +
        (inv.sisa > 0 && inv.status !== 'Batal' ? '<a class="btn sek kecil" href="#/bayar/' + esc(inv.id + '.' + inv.sig) + '">' + ikon('wallet', 's') + ' Bayar</a>' : '') +
        '<button class="btn kecil" id="b-cetak">' + ikon('download', 's') + ' Unduh PDF</button></div>' +
        '<div class="invoice"><div class="inv-kepala"><div><span class="merek">Thafana</span><div class="mini">Be Syar\'i With Thafana</div>' + (inv.toko.alamat ? '<div class="kecil redup mt8">' + esc(inv.toko.alamat) + '</div>' : '') + (inv.toko.hp ? '<div class="kecil redup">WA ' + esc(inv.toko.hp) + '</div>' : '') + '</div>' +
        '<div class="kanan"><div class="mini">Invoice Resmi</div><div class="tebal">INV/' + esc(inv.id) + '</div><div class="kecil redup">' + tgl(inv.tanggal, true) + '</div></div></div>' +
        '<div class="inv-blok"><div class="mini redup">DITAGIHKAN KEPADA</div><div class="tebal">' + esc(inv.nama) + '</div><div class="kecil">' + esc(inv.hp) + '</div><div class="kecil redup">' + esc(inv.alamat) + (inv.kota ? ', ' + esc(inv.kota) : '') + '</div>' +
        '<div class="kecil mt8">Kurir: ' + esc(inv.kurir || '-') + (inv.resi ? ' · Resi ' + esc(inv.resi) : '') + (inv.estimasi ? ' · Estimasi kirim ' + tgl(inv.estimasi) : '') + '</div></div>' +
        '<table class="inv-tabel"><thead><tr><th>Item</th><th class="kanan">Qty</th><th class="kanan">Harga</th><th class="kanan">Subtotal</th></tr></thead><tbody>' +
        inv.item.map(function (i) { return '<tr><td><div>' + esc(i.nama) + '</div><div class="kecil redup">' + esc(i.ukuran + ' · ' + i.warna) + (i.po ? ' · Pre-order' : '') + '</div></td><td class="kanan">' + i.qty + '</td><td class="kanan">' + rp(i.harga) + '</td><td class="kanan">' + rp(i.subtotal) + '</td></tr>'; }).join('') +
        '</tbody></table><div class="baris wrap inv-bawah"><div style="padding-top:16px"><span class="cap ' + cap[0] + '">' + cap[1] + '</span></div><div class="inv-total spasi">' +
        '<div class="ringkas-baris"><span class="redup">Subtotal</span><span class="rp">' + rp(inv.subtotal) + '</span></div>' +
        (inv.diskon ? '<div class="ringkas-baris"><span class="redup">Diskon' + (inv.voucher ? ' (' + esc(inv.voucher) + ')' : '') + '</span><span class="rp">-' + rp(inv.diskon) + '</span></div>' : '') +
        '<div class="ringkas-baris"><span class="redup">Ongkir</span><span class="rp">' + rp(inv.ongkir) + '</span></div>' +
        '<div class="ringkas-baris total"><span>Total</span><span class="rp">' + rp(inv.total) + '</span></div>' +
        '<div class="ringkas-baris"><span class="redup">Dibayar</span><span class="rp sukses">' + rp(inv.dibayar) + '</span></div>' +
        '<div class="ringkas-baris tebal"><span>Sisa tagihan</span><span class="rp primer">' + rp(inv.sisa) + '</span></div></div></div>' +
        (inv.bayar.length ? '<div class="mt16"><div class="mini redup mb8">RIWAYAT PEMBAYARAN</div>' + inv.bayar.map(function (b) { return '<div class="ringkas-baris kecil"><span>' + tgl(b.waktu, true) + ' · ' + esc(b.jenis) + (b.no_kwitansi ? ' · ' + esc(b.no_kwitansi) : '') + '</span><span>' + rp(b.nominal) + ' ' + lencana(b.status) + '</span></div>'; }).join('') + '</div>' : '') +
        '<div class="inv-kaki"><div class="kecil redup" style="max-width:60%">' + ((inv.toko.rekening || []).filter(function (r) { return r.nomor; }).map(function (r) { return esc(r.bank + ' ' + r.nomor + ' a.n. ' + (r.atas_nama || '')); }).join('<br>') || '') +
        '<div class="mt8">Terima kasih telah berbelanja di Thafana Syar\'i. Barakallahu fiikum.</div></div>' +
        '<div class="qr-kotak"><img src="' + qrDataUrl(urlVerif, 4) + '" alt="QR verifikasi"><div>Pindai untuk cek keaslian</div><div class="mini">' + esc(inv.kode_verifikasi) + '</div></div></div></div>' +
        '<div class="baris wrap mt16 tidak-cetak" style="justify-content:center"><a class="btn wa" target="_blank" rel="noopener" href="' + waAdmin('Assalamu\'alaikum, saya ingin konfirmasi invoice ' + inv.id + '.') + '">' + ikon('message-circle', 's') + ' Tanya Admin</a>' +
        '<a class="btn hantu" href="#/lacak?id=' + esc(inv.id) + '">' + ikon('truck', 's') + ' Lacak Pesanan</a></div></div>';
      $('#b-cetak', c.el).onclick = function () { var j = document.title; document.title = 'Invoice-' + inv.id; window.print(); setTimeout(function () { document.title = j; }, 500); };
    });
  }
});

// ---------- Lacak pesanan ----------
Router.daftar('lacak', {
  judul: 'Lacak Pesanan', kerangka: 'detail',
  render: function (c) {
    var r = riwayat(), id = (c.q.id || '').toUpperCase(), cocok = r.filter(function (x) { return x.id === id; })[0];
    var hp = c.q.hp || (cocok && cocok.hp) || (Simpan.ambil('pembeli', {}).hp || '');
    c.el.innerHTML = '<div class="kolom-checkout"><div class="kolom" style="gap:16px"><div><h1>Lacak Pesanan</h1><p class="redup">Pantau status produksi hingga pengiriman pesanan Anda.</p></div>' +
      '<form class="kartu" id="f-lacak"><div class="fld"><label>ID Pesanan</label><label class="cari">' + ikon('receipt', 's') + '<input class="inp" name="id" placeholder="Contoh: TS-2612-0001" value="' + esc(id) + '" style="text-transform:uppercase"></label></div>' +
      '<div class="fld"><label>Nomor WhatsApp</label><label class="cari">' + ikon('phone', 's') + '<input class="inp" name="hp" inputmode="tel" placeholder="08xxxxxxxxxx" value="' + esc(hp) + '"></label></div>' +
      '<button class="btn penuh" type="submit">' + ikon('search', 's') + ' Lacak</button></form><div id="hasil-lacak" class="kolom" style="gap:16px"></div></div>' +
      '<div class="kanan-lengket kolom" style="gap:16px">' + (r.length ? '<div class="kartu"><h3>Pesanan di perangkat ini</h3><div class="riwayat-saya mt8">' + r.slice(0, 6).map(function (x) {
        return '<a href="#/lacak?id=' + esc(x.id) + '">' + ikon('package', 's') + '<span style="flex:1"><b>' + esc(x.id) + '</b><div class="kecil redup">' + rp(x.total) + ' · ' + tgl(new Date(x.t).toISOString().slice(0, 10)) + '</div></span>' + ikon('chevron-right', 's') + '</a>';
      }).join('') + '</div></div>' : '') + '<div id="dakwah-mini"></div></div></div>';
    var f = $('#f-lacak', c.el), hasil = $('#hasil-lacak', c.el);
    var lacak = function (btn) {
      var d = ambilForm(f); if (!d.id || !d.hp) return toast('Isi ID pesanan dan nomor WhatsApp.', 'peringatan');
      hasil.innerHTML = kerangka();
      return tombolMuat(btn, T('pesanan.lacak', { id: d.id.toUpperCase(), hp: d.hp })).then(function (x) {
        catatRiwayat({ id: x.id, sig: x.sig, hp: hp08(d.hp), total: x.total, t: (r.filter(function (y) { return y.id === x.id; })[0] || {}).t || Date.now() });
        var kini = -1; x.langkah.forEach(function (l, i) { if (l.selesai) kini = i; });
        hasil.innerHTML = '<div class="kartu"><div class="baris antara"><div><div class="kecil redup">ID Pesanan</div><h3>' + esc(x.id) + '</h3></div>' + lencana(x.status) + '</div>' +
          '<div class="mt16">' + x.item.map(function (i) { return '<div class="ringkas-baris kecil"><span class="redup">Produk</span><span>' + esc(i.nama) + ' (' + esc(i.warna + ', ' + i.ukuran) + ') ×' + i.qty + '</span></div>'; }).join('') +
          '<div class="ringkas-baris kecil"><span class="redup">Status pembayaran</span>' + lencana(x.status_bayar) + '</div><div class="ringkas-baris kecil"><span class="redup">Sisa tagihan</span><b class="primer">' + rp(x.sisa) + '</b></div></div></div>' +
          (x.status !== 'Batal' ? '<div class="estimasi"><div class="ikon-bulat">' + ikon('calendar-clock') + '</div><div style="flex:1"><div class="kecil redup">Estimasi tanggal kirim</div><h3>' + (x.estimasi ? tgl(x.estimasi) : x.status === 'Dikirim' || x.status === 'Selesai' ? 'Sudah dikirim' : 'Segera setelah siap') + '</h3>' +
            (x.sisa > 0 ? '<p class="kecil mt8">Pelunasan ' + rp(x.sisa) + ' dibayar saat barang siap kirim.</p><a class="btn penuh mt8" href="#/bayar/' + esc(x.id + '.' + x.sig) + '">' + ikon('wallet', 's') + ' Bayar ' + (x.dibayar > 0 ? 'Pelunasan' : 'Sekarang') + '</a>' : '') +
            '</div></div>' : '') +
          '<div class="kartu"><h3 class="mb16">Linimasa Pesanan</h3><ol class="linimasa">' + x.langkah.map(function (l, i) {
            var kls = l.batal ? 'selesai batal' : i < kini ? 'selesai' : i === kini ? (kini === x.langkah.length - 1 ? 'selesai' : 'kini') : '';
            return '<li class="' + kls + '"><span class="bul">' + ikon(l.selesai ? 'check' : 'clock', 's') + '</span><div class="baris antara"><h4>' + esc(l.label) + '</h4>' + (i === kini && kls === 'kini' ? '<span class="lencana l-primer">Saat ini</span>' : l.waktu ? '<span class="kecil redup">' + tgl(l.waktu, true) + '</span>' : !l.selesai ? '<span class="kecil redup">Menunggu</span>' : '') + '</div>' +
              (l.info ? '<div class="baris mt8 kecil"><span class="lencana">' + esc(l.info) + '</span><button class="btn hantu kecil" data-salin-resi="' + esc(x.resi) + '">' + ikon('copy', 's') + ' Salin resi</button></div>' : '') + '</li>';
          }).join('') + '</ol></div>' +
          '<a class="btn sek" href="#/invoice/' + esc(x.id + '.' + x.sig) + '">' + ikon('file-text', 's') + ' Lihat Invoice</a>';
      }, function (er) { hasil.innerHTML = '<div class="kartu">' + kosong('Pesanan tidak ditemukan', er.message, 'search') + '</div>'; });
    };
    f.onsubmit = function (e) { e.preventDefault(); lacak($('button[type=submit]', f)); };
    c.on('click', '[data-salin-resi]', function (e, t) { salin(t.getAttribute('data-salin-resi'), 'Nomor resi'); });
    if (id && hp) lacak($('button[type=submit]', f));
    Q('dakwah.publik', {}).then(function (dk) {
      if (dk[0] && !c.basi()) $('#dakwah-mini', c.el).innerHTML = '<a class="strip-dakwah" style="margin:0" href="#/dakwah/' + esc(dk[0].id) + '"><div class="ikon-bulat">' + ikon('book-heart') + '</div><div style="flex:1;min-width:0"><div class="mini sukses tebal">SAMBIL MENUNGGU · POJOK DAKWAH</div><h3 style="font-family:var(--f-judul);font-weight:400;font-size:17px">' + esc(dk[0].judul) + '</h3></div>' + ikon('chevron-right') + '</a>';
    }, function () { });
  }
});

// ---------- Pojok Dakwah (daftar & detail) ----------
function paragraf(teks) { return String(teks || '').split(/\n\s*\n/).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
Router.daftar('dakwah', {
  judul: function (r) { return r.param ? 'Artikel Dakwah' : 'Pojok Dakwah'; }, kerangka: 'detail',
  muat: function (r) { return r.param ? [['dakwah.baca', { id: r.param }]] : [['dakwah.publik', {}]]; },
  render: function (c) { return c.param ? bacaArtikel(c) : daftarDakwah(c); }
});
function daftarDakwah(c) {
  var s = c.hst; s.kat = s.kat || '';
  return Q('dakwah.publik', {}).then(function (semua) {
    var kat = (TOKO.KATEGORI_DAKWAH || []).filter(String), unggulan = semua.filter(function (d) { return d.arab; })[0] || semua[0];
    var dalil1 = unggulan ? (pecahDalil(unggulan.arab, unggulan.terjemah)[0] || {}) : {};
    c.el.innerHTML = '<div class="kepala-dakwah">' + ikon('book-open') + '<h1>Pojok Dakwah</h1><div class="kecil redup">Ilmu berbasis Al-Qur\'an dan Sunnah</div></div>' +
      '<div class="chip-gulir mt16" id="d-chip">' + [''].concat(kat).map(function (k) { return '<button class="chip' + (s.kat === k ? ' aktif' : '') + '" data-kat="' + esc(k) + '">' + (k ? esc(k) : 'Semua') + '</button>'; }).join('') + '</div>' +
      (unggulan ? '<a class="poster" href="#/dakwah/' + esc(unggulan.id) + '" style="display:block;color:inherit"><div><div class="baris antara"><span class="lencana l-kat">Poster Pilihan</span>' + ikon('book-heart', 's') + '</div><div class="ornamen"></div>' +
        (dalil1.arab ? '<div class="arab arab-poster" dir="rtl" lang="ar">' + esc(dalil1.arab) + '</div>' : '') +
        '<blockquote>' + esc(String(dalil1.terjemah || unggulan.ringkasan || unggulan.judul).replace(/^["“]|["”]$/g, '')) + '</blockquote><div class="kecil redup">' + esc((dalil1.sumber || unggulan.dalil_singkat) ? '— ' + (dalil1.sumber || unggulan.dalil_singkat) + ' · ' : '') + esc(unggulan.kategori) + '</div>' +
        '<div class="ornamen"></div><div class="mini tebal" style="letter-spacing:.1em">THAFANA SYAR\'I · BE SYAR\'I WITH THAFANA</div></div></a>' : '') +
      '<div class="seksi"><div class="seksi-kepala"><h2>Artikel Terbaru</h2><span class="kecil redup" id="d-jumlah"></span></div><div id="d-daftar" class="daftar-artikel"></div></div>';
    var tampil = function () {
      var d = semua.filter(function (x) { return !s.kat || x.kategori === s.kat; });
      $('#d-jumlah', c.el).textContent = d.length + ' artikel';
      $('#d-daftar', c.el).innerHTML = d.length ? d.map(function (x) {
        return '<a class="artikel-item" href="#/dakwah/' + esc(x.id) + '"><div class="foto">' + fotoHtml(x.gambar, 'book-open') + '</div><div style="flex:1;min-width:0"><span class="lencana l-kat">' + esc(x.kategori) + '</span><h3>' + esc(x.judul) + '</h3>' +
          '<div class="kecil redup" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + esc(x.ringkasan || '') + '</div><div class="mini redup mt8">' + x.menit + ' mnt baca · ' + tgl(x.tgl_terbit) + '</div></div></a>';
      }).join('') : kosong('Belum ada artikel', 'Artikel kategori ini segera hadir, insyaAllah.', 'book-open');
    };
    tampil();
    c.on('click', '#d-chip .chip', function (e, b) { $$('#d-chip .chip', c.el).forEach(function (x) { x.classList.remove('aktif'); }); b.classList.add('aktif'); s.kat = b.getAttribute('data-kat'); tampil(); });
  });
}
function bacaArtikel(c) {
  return Promise.all([Q('dakwah.baca', { id: c.param }), Q('toko.katalog').catch(function () { return []; })]).then(function (h) {
    var d = h[0], produk = h[1].slice(0, 4), url = urlToko() + '#/dakwah/' + d.id;
    c.el.innerHTML = '<article class="artikel"><div class="baris wrap"><span class="lencana l-kat">' + esc(d.kategori) + '</span><span class="kecil redup">' + tgl(d.tgl_terbit) + ' · ' + d.menit + ' menit baca</span></div>' +
      '<h1>' + esc(d.judul) + '</h1>' + (d.gambar ? '<div class="foto" style="border-radius:16px;aspect-ratio:16/9;margin-bottom:16px">' + fotoHtml(d.gambar) + '</div>' : '') +
      (d.arab || d.terjemah ? dalilHtml(pecahDalil(d.arab, d.terjemah)) : '') +
      '<div class="isi" lang="id">' + paragraf(d.isi) + '</div>' +
      (d.dalil ? '<div class="blok-dalil"><div class="baris tebal sukses mb8">' + ikon('book-open', 's') + ' Dalil & Sumber</div>' + paragraf(d.dalil) + '</div>' : '') +
      '<div class="kecil redup">Ditulis oleh <b>' + esc(d.penulis || 'Tim Redaksi Thafana') + '</b></div>' + (d.pemeriksa ? '<div class="baris kecil sukses mt8">' + ikon('shield-check', 's') + ' Diperiksa oleh ' + esc(d.pemeriksa) + '</div>' : '') +
      '<div class="baris wrap mt16"><a class="btn wa kecil" id="b-wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(d.judul + '\n\n' + (d.ringkasan || '') + '\n\nBaca: ' + url) + '">' + ikon('share-2', 's') + ' Bagikan ke WhatsApp</a><button class="btn sek kecil" id="b-salin">' + ikon('link', 's') + ' Salin tautan</button></div>' +
      (produk.length ? '<div class="seksi-kepala"><h2>Produk Pilihan</h2><a href="#/katalog">Lihat semua</a></div><div class="grid-produk">' + produk.map(kartuProduk).join('') + '</div>' : '') +
      (d.terkait.length ? '<div class="seksi-kepala"><h2>Artikel Lainnya</h2></div>' + d.terkait.map(function (x) { return '<a class="artikel-item" href="#/dakwah/' + esc(x.id) + '"><div class="foto">' + fotoHtml(x.gambar, 'book-open') + '</div><div><span class="lencana l-kat">' + esc(x.kategori) + '</span><h3>' + esc(x.judul) + '</h3><div class="mini redup">' + x.menit + ' mnt baca</div></div></a>'; }).join('') : '') +
      '</article>';
    var catat = function () { T('dakwah.bagikan', { id: d.id }, { diam: true }).catch(function () { }); };
    $('#b-wa', c.el).addEventListener('click', catat);
    $('#b-salin', c.el).onclick = function () { salin(url, 'Tautan'); catat(); };
  });
}

// ---------- Program mitra ----------
Router.daftar('mitra', {
  judul: 'Program Kemitraan', kerangka: 'detail',
  render: function (c) {
    var st = c.hst; st.tipe = st.tipe || 'Reseller';
    var terdaftar = Simpan.ambil('mitra_daftar', null);
    var kartu = function (tipe, ik, sub, poin) {
      return '<div class="kartu-mitra' + (st.tipe === tipe ? ' aktif' : '') + '" data-tipe="' + tipe + '"><span class="tanda">' + ikon(st.tipe === tipe ? 'circle-check' : 'circle', 's') + '</span><div class="ikon-kotak">' + ikon(ik) + '</div><h3 class="mt8">' + tipe + '</h3><div class="kecil redup">' + sub + '</div>' +
        '<ul>' + poin.map(function (p) { return '<li>' + ikon('check') + '<span>' + p + '</span></li>'; }).join('') + '</ul><div class="baris wrap" style="gap:4px"><span class="lencana l-bronze">Bronze</span><span class="lencana l-silver">Silver</span><span class="lencana l-gold">Gold</span></div></div>';
    };
    c.el.innerHTML = '<div class="pad" style="max-width:760px;margin:0 auto"><div class="tengah"><span class="pil">' + ikon('award', 's') + ' Kemitraan Resmi</span><h1 class="mt16">Program Kemitraan Thafana</h1><p class="redup mt8">Tumbuh bersama Thafana Syar\'i. Pilih jalur kemitraan yang sesuai dengan gaya berjualan Anda dan raih keberkahan rezeki.</p><div class="ornamen"></div></div>' +
      '<div class="pilih-mitra" id="pilih-mitra">' + kartu('Reseller', 'store', 'Beli harga khusus, jual sendiri', ['Diskon khusus hingga 20%', 'Stok siap jual & ikut PO', 'Materi promosi eksklusif']) +
      kartu('Marketer', 'share-2', 'Bagikan link, dapat komisi', ['Tanpa modal & tanpa stok', 'Komisi tiap transaksi', 'Link referral terlacak otomatis']) + '</div>' +
      '<form class="kartu mt16" id="f-mitra" novalidate><h3>Formulir Pendaftaran</h3><p class="kecil redup">Lengkapi data diri dengan benar untuk verifikasi tim kami.</p>' +
      '<div class="fld mt16"><label>Nama lengkap <span class="wajib">*</span></label><input class="inp" name="nama" placeholder="Contoh: Siti Aminah"></div>' +
      '<div class="fld"><label>Nomor WhatsApp <span class="wajib">*</span></label><input class="inp" name="hp" inputmode="tel" placeholder="08xxxxxxxxxx"></div>' +
      '<div class="fld"><label>Email <span class="wajib">*</span></label><input class="inp" name="email" type="email" placeholder="nama@email.com"><span class="bantu">Untuk akun masuk panel mitra setelah disetujui.</span></div>' +
      '<div class="fld"><label>Kota <span class="wajib">*</span></label><input class="inp" name="kota" placeholder="Contoh: Bandung"></div>' +
      '<div class="fld"><label>Nomor rekening bank</label><input class="inp" name="rekening" placeholder="BSI 7123xxxx a.n. Siti Aminah"><span class="bantu">Untuk pencairan komisi.</span></div>' +
      '<button class="btn penuh" type="submit">Daftar Sekarang ' + ikon('arrow-right', 's') + '</button></form>' +
      '<div id="status-mitra" class="mt16">' + (terdaftar ? statusMitra(terdaftar) : '') + '</div>' +
      '<p class="tengah kecil redup mt16">Sudah menjadi mitra? <a href="admin.html">Masuk ke panel mitra</a></p></div>';
    c.on('click', '[data-tipe]', function (e, t) { st.tipe = t.getAttribute('data-tipe'); $$('.kartu-mitra', c.el).forEach(function (k) { var a = k.getAttribute('data-tipe') === st.tipe; k.classList.toggle('aktif', a); $('.tanda', k).innerHTML = ikon(a ? 'circle-check' : 'circle', 's'); }); });
    $('#f-mitra', c.el).onsubmit = function (e) {
      e.preventDefault();
      var f = e.target, d = ambilForm(f); d.tipe = st.tipe; tandaiGalat(f, null);
      var wajib = [['nama', 'Nama wajib diisi.'], ['hp', 'Nomor WhatsApp wajib diisi.'], ['email', 'Email wajib diisi.'], ['kota', 'Kota wajib diisi.']];
      for (var i = 0; i < wajib.length; i++) if (!d[wajib[i][0]]) return tandaiGalat(f, { message: wajib[i][1], fields: [wajib[i][0]] });
      if (!hpValid(d.hp)) return tandaiGalat(f, { message: 'Nomor WhatsApp tidak valid.', fields: ['hp'] });
      tombolMuat($('button[type=submit]', f), T('mitra.daftar', d)).then(function (r) {
        var o = { id: r.id, nama: d.nama, tipe: d.tipe, t: Date.now() }; Simpan.taruh('mitra_daftar', o);
        f.reset(); $('#status-mitra', c.el).innerHTML = statusMitra(o); $('#status-mitra', c.el).scrollIntoView({ behavior: 'smooth' });
        toast('Pendaftaran terkirim. Jazakillah khairan!');
      }, function (er) { if (er.fields) tandaiGalat(f, er); galat(er); });
    };
  }
});
function statusMitra(o) {
  return '<div class="kartu baris" style="align-items:flex-start;gap:14px"><div class="ikon-kotak" style="width:44px;height:44px;border-radius:12px;background:var(--emas-muda);color:#8a6418;display:grid;place-items:center;flex:none">' + ikon('hourglass') + '</div><div><h3>Status Pendaftaran</h3>' +
    '<span class="lencana l-menunggu mt8">Pendaftaran sedang ditinjau</span><p class="kecil redup mt8">' + esc(o.nama) + ' (' + esc(o.tipe) + ', ID ' + esc(o.id) + '). Tim admin Thafana akan menghubungi Anda melalui WhatsApp dalam 1×24 jam kerja setelah verifikasi selesai.</p></div></div>';
}

// ---------- Verifikasi dokumen ----------
Router.daftar('verifikasi', {
  judul: 'Verifikasi Dokumen', kerangka: 'detail',
  render: function (c) {
    var kode = decodeURIComponent(c.param || '');
    c.el.innerHTML = '<div class="pad" style="max-width:640px;margin:0 auto"><div class="tengah"><span class="pil">' + ikon('qr-code', 's') + ' Sistem Keaslian Resmi</span><h1 class="mt16">Verifikasi Dokumen</h1><p class="redup mt8">Pastikan keaslian invoice dan surat PO produsen melalui sistem verifikasi Thafana Syar\'i.</p><div class="ornamen"></div></div>' +
      '<form class="kartu" id="f-verif"><div class="fld"><label>Kode verifikasi</label><input class="inp" name="kode" placeholder="Contoh: INV.TS-2612-0001.ab12cd34ef56" value="' + esc(kode) + '"><span class="bantu">Kode tertera di bawah QR pada invoice atau surat PO.</span></div><button class="btn penuh" type="submit">' + ikon('shield-check', 's') + ' Periksa Keaslian</button></form>' +
      '<div id="hasil-verif" class="mt16"></div></div>';
    var periksa = function (btn) {
      var k = $('[name=kode]', c.el).value.trim(); if (!k) return;
      tombolMuat(btn, T('dokumen.verifikasi', { kode: k })).then(function (r) {
        $('#hasil-verif', c.el).innerHTML = r.valid ?
          '<div class="kartu"><div class="hasil-verif valid"><div class="perisai">' + ikon('shield-check', 'l') + '</div><div style="flex:1"><h2 class="sukses">Dokumen Asli</h2><div class="kecil redup">Terdaftar di sistem resmi</div></div><span class="lencana l-sukses">Terverifikasi</span></div><div class="ornamen"></div>' +
          '<div class="baris-data"><span>' + ikon('file-text', 's') + ' Jenis dokumen</span><span>' + esc(r.jenis) + '</span></div><div class="baris-data"><span>' + ikon('receipt', 's') + ' Nomor</span><span>' + esc(r.nomor) + '</span></div>' +
          '<div class="baris-data"><span>' + ikon('calendar', 's') + ' Tanggal terbit</span><span>' + tgl(r.tanggal) + '</span></div><div class="baris-data"><span>' + ikon('user', 's') + ' Atas nama</span><span>' + esc(r.nama) + '</span></div>' +
          '<div class="baris-data"><span>' + ikon('banknote', 's') + ' Nominal total</span><span class="primer tebal" style="font-size:18px">' + rp(r.nominal) + '</span></div><div class="baris-data"><span>' + ikon('info', 's') + ' Status</span><span>' + lencana(r.status) + '</span></div></div>' :
          '<div class="kartu"><div class="hasil-verif tidak"><div class="perisai">' + ikon('triangle-alert', 'l') + '</div><div style="flex:1"><h2 class="bahaya">Dokumen Tidak Valid</h2><div class="kecil redup">Data tidak cocok atau palsu</div></div><span class="lencana l-batal">Tidak terdaftar</span></div>' +
          '<div class="kartu krem mt16 kecil">Nomor dokumen atau kode QR tidak ditemukan dalam sistem Thafana Syar\'i, atau dokumen telah diubah. Pastikan Anda hanya mempercayai dokumen resmi dari admin kami.</div>' +
          '<a class="btn wa penuh mt16" target="_blank" rel="noopener" href="' + waAdmin('Assalamu\'alaikum admin, saya ingin memastikan keaslian dokumen dengan kode: ' + k) + '">' + ikon('message-circle', 's') + ' Hubungi Admin Resmi</a></div>';
      }, galat);
    };
    $('#f-verif', c.el).onsubmit = function (e) { e.preventDefault(); periksa($('button[type=submit]', e.target)); };
    if (kode) periksa($('button[type=submit]', c.el));
  }
});

// ---------- Konfirmasi PO oleh produsen (tautan dari PDF/WA) ----------
Router.daftar('po', {
  judul: 'Konfirmasi PO', kerangka: 'detail',
  render: function (c) {
    return T('po.publik', { kode: c.param }).then(function (po) {
      c.el.innerHTML = '<div class="pad" style="max-width:760px;margin:0 auto"><div class="tengah"><span class="pil">' + ikon('file-text', 's') + ' Purchase Order</span><h1 class="mt16">Konfirmasi PO Produsen</h1><p class="redup mt8">Kepada <b>' + esc(po.produsen) + '</b>, mohon periksa rincian pesanan dari ' + esc(po.toko.nama) + ' berikut.</p></div>' +
        '<div class="kartu mt16"><div class="baris antara"><div><div class="kecil redup">Nomor PO</div><h3>' + esc(po.id) + '</h3><div class="kecil redup">' + tgl(po.tanggal) + '</div></div>' + lencana(po.status) + '</div>' +
        '<table class="inv-tabel mt16"><thead><tr><th>Item</th><th class="kanan">Qty</th><th class="kanan">Harga</th><th class="kanan">Subtotal</th></tr></thead><tbody>' +
        po.item.map(function (i) { return '<tr><td>' + esc(i.nama) + '<div class="kecil redup">' + esc(i.ukuran + ' · ' + i.warna) + '</div></td><td class="kanan">' + i.qty + '</td><td class="kanan">' + rp(i.harga) + '</td><td class="kanan">' + rp(i.subtotal) + '</td></tr>'; }).join('') +
        '</tbody></table><div class="inv-total"><div class="ringkas-baris total"><span>Total PO</span><span class="rp">' + rp(po.total) + '</span></div>' +
        (po.dp ? '<div class="ringkas-baris"><span class="redup">DP disepakati</span><span class="rp">' + rp(po.dp) + '</span></div>' : '') +
        (po.jatuh_tempo ? '<div class="ringkas-baris"><span class="redup">Jatuh tempo pelunasan</span><span>' + tgl(po.jatuh_tempo) + '</span></div>' : '') +
        (po.estimasi_selesai ? '<div class="ringkas-baris"><span class="redup">Target selesai produksi</span><span>' + tgl(po.estimasi_selesai) + '</span></div>' : '') + '</div>' +
        (po.catatan ? '<div class="kartu krem mt16 kecil"><b>Catatan:</b> ' + esc(po.catatan) + '</div>' : '') + '</div>' +
        '<div class="kartu mt16 tengah" id="kotak-konfirmasi">' + (po.waktu_konfirmasi ? konfirmasiOk(po.waktu_konfirmasi) :
          '<p>Dengan menekan tombol di bawah, Anda menyatakan PO ini diterima dan akan diproduksi sesuai rincian.</p><button class="btn penuh mt8" id="b-konfirmasi">' + ikon('circle-check', 's') + ' Konfirmasi Terima PO</button>') + '</div>' +
        '<div class="baris wrap mt16" style="justify-content:center"><a class="btn wa" target="_blank" rel="noopener" href="' + (po.toko.hp ? waLink(po.toko.hp, 'Assalamu\'alaikum, terkait PO ' + po.id + ':') : '#') + '">' + ikon('message-circle', 's') + ' Hubungi ' + esc(po.toko.nama) + '</a></div></div>';
      var b = $('#b-konfirmasi', c.el);
      if (b) b.onclick = function () { tombolMuat(b, T('po.konfirmasi', { kode: c.param })).then(function (r) { $('#kotak-konfirmasi', c.el).innerHTML = konfirmasiOk(r.waktu); toast('Terima kasih, PO sudah dikonfirmasi.'); }, galat); };
    });
  }
});
function konfirmasiOk(w) { return '<div class="sukses-bulat">' + ikon('circle-check', 'l') + '</div><h3>PO sudah dikonfirmasi</h3><p class="kecil redup mt8">Dikonfirmasi pada ' + tgl(w, true) + '. Jazakumullah khairan.</p>'; }

// ================= MULAI =================
(function mulai() {
  // Kode referral dari link mitra (?ref=KODE) disimpan 30 hari
  var m = location.search.match(/[?&]ref=([A-Za-z0-9\-_]+)/);
  if (m) {
    Simpan.taruh('ref', { kode: m[1].toUpperCase(), exp: Date.now() + 30 * 864e5 });
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { }
    setTimeout(function () { toast('Kode referral ' + m[1].toUpperCase() + ' aktif. Selamat berbelanja!', 'info'); }, 600);
  }
  Sesi.muat();
  Data.pulihkanSesi();
  pasangShell();
  API.hangatkan('toko');
  var wadah = $('#isi');
  wadah.innerHTML = kerangka('grid');
  Q('toko.boot').then(function (b) {
    TOKO = b; pasangKaki();
    Router.mulai(wadah, 'beranda');
    Data.prefetch([['toko.katalog'], ['dakwah.publik', {}]]);
  }, function (e) {
    wadah.innerHTML = kosong('Toko belum dapat dibuka', e.message, 'circle-alert', '<button class="btn sek mt16" onclick="location.reload()">' + ikon('refresh-cw', 's') + ' Muat ulang</button>');
  });
})();
