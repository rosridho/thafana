/**
 * hal-produsen.js — PO ke produsen (draf dari rekap kebutuhan semua pesanan, tanpa batch & minimal order; terbit PDF + tautan konfirmasi),
 * data produsen, dan Pembayaran Produsen (kartu hutang, jatuh tempo, catat bayar + bukti transfer).
 */
var ALUR_PO = ['Draf', 'Terkirim', 'Dikonfirmasi', 'Produksi', 'Dikirim Produsen', 'Diterima Lengkap'];
var TAB_PO = [['Semua', 'Semua'], ['Draf', 'Draf'], ['Terkirim', 'Terkirim'], ['Dikonfirmasi', 'Dikonfirmasi'], ['Produksi', 'Produksi'], ['Dikirim Produsen', 'Dikirim'], ['Diterima', 'Diterima'], ['Batal', 'Batal']];
function benarAktif(v) { return v !== 'Tidak' && v !== false && v !== 'FALSE'; }
function langkahPO(status) {
  if (status === 'Batal') return '<div class="kotak-galat mb16">' + ikon('ban', 's') + '<span>PO ini sudah dibatalkan.</span></div>';
  var idx = status === 'Diterima Sebagian' ? 5 : ALUR_PO.indexOf(status), akhir = status === 'Diterima Lengkap';
  return '<div class="langkah">' + ALUR_PO.map(function (l, i) {
    var cls = i < idx || akhir ? 'selesai' : i === idx ? 'kini' : '';
    return (i ? '<span class="' + (i <= idx ? 'selesai' : '') + '"></span>' : '') + '<div class="' + cls + '"><i>' + (cls === 'selesai' ? '✓' : i + 1) + '</i>' + esc(i === 5 && status === 'Diterima Sebagian' ? 'Diterima Sebagian' : l) + '</div>';
  }).join('') + '</div>';
}
function lencanaTempo(jt, hari, sisa) {
  if (!jt) return '<span class="redup">-</span>';
  if (!sisa) return tgl(jt);
  var h = hari != null ? hari : Math.round((keEpoch(jt) - keEpoch(hariIniStr())) / 864e5);
  var cls = h < 0 ? 'l-batal' : h <= 3 ? 'l-menunggu' : '';
  return tgl(jt) + '<span class="kecil" style="display:block">' + (cls ? '<span class="lencana ' + cls + '">' : '<span class="redup">') + (h < 0 ? 'Lewat ' + (-h) + ' hari' : h === 0 ? 'Hari ini' : 'H-' + h) + '</span></span>';
}

// ================= PO PRODUSEN =================
halaman('po', {
  judul: 'PO Produsen', muat: function () { return [['po.list', {}], ['produsen.list', {}], ['po.kebutuhan', {}]]; },
  render: function (c) {
    var s = c.hst; if (c.q.lihat) s.lihat = c.q.lihat; s.lihat = s.lihat || 'po'; s.tab = s.tab || 'Semua'; s.q = s.q || '';
    return Promise.all([Q('po.list', {}), Q('produsen.list', {}), Q('po.kebutuhan', {})]).then(function (h) {
      var pos = h[0], prods = h[1], kb = (h[2] && h[2].produk) || [], totalButuh = kb.reduce(function (a, g) { return a + g.kebutuhan; }, 0), modal = bolehModal(), boleh = adalah('OWNER', 'ADMIN'), bolehProd = adalah('OWNER', 'ADMIN', 'KEUANGAN');
      var namaProd = {}; prods.forEach(function (p) { namaProd[p.id] = p.nama; });
      var hitung = { Semua: pos.length };
      pos.forEach(function (p) { var k = /^Diterima/.test(p.status) ? 'Diterima' : p.status; hitung[k] = (hitung[k] || 0) + 1; });
      var saring = function () {
        var q = s.q.toLowerCase();
        return pos.filter(function (p) {
          if (s.tab === 'Diterima' ? !/^Diterima/.test(p.status) : s.tab !== 'Semua' && p.status !== s.tab) return false;
          return !q || (p.id + ' ' + p.produsen + ' ' + (p.batch_id || '') + ' ' + (p.produk || []).join(' ')).toLowerCase().indexOf(q) >= 0;
        });
      };
      var kolom = [
        { l: 'Nomor PO', k: 'id', f: function (p) { return '<b>' + esc(p.id) + '</b><span class="kecil redup">' + tgl(p.tanggal) + '</span>'; } },
        { l: 'Produsen', k: 'produsen', f: function (p) { return esc(p.produsen) + (p.waktu_konfirmasi ? '<span class="kecil" style="display:block;color:var(--sage-tua)">' + ikon('circle-check', 's') + ' Dikonfirmasi ' + tglPendek(p.waktu_konfirmasi) + '</span>' : ''); } },
        { l: 'Isi', k: 'produk', f: function (p) { var n = p.produk || []; return (p.batch_id ? '<span class="lencana l-po">Batch ' + esc(p.batch_id) + '</span> ' : '') + '<span class="kecil">' + esc(n.slice(0, 2).join(', ')) + (n.length > 2 ? ' +' + (n.length - 2) + ' lainnya' : '') + '</span>'; } },
        { l: 'Qty', k: 'qty', kanan: true, f: function (p) { return angka(p.qty) + ' pcs'; } }
      ];
      if (modal) kolom.push({ l: 'Total', k: 'total', rp: true, f: function (p) { return '<b>' + rp(p.total - (p.potongan || 0)) + '</b>' + (p.potongan ? '<span class="kecil redup">potongan ' + rp(p.potongan) + '</span>' : ''); } },
        { l: 'Pembayaran', k: 'sisa', f: function (p) { return p.status === 'Draf' || p.status === 'Batal' ? '<span class="redup">-</span>' : !p.sisa ? lencana('Lunas') : '<span class="kecil">Sisa <b>' + rp(p.sisa) + '</b></span><div class="progres mt8" style="height:5px"><i style="width:' + Math.round(p.dibayar / Math.max(1, p.total - (p.potongan || 0)) * 100) + '%"></i></div>'; } },
        { l: 'Jatuh tempo', k: 'jatuh_tempo', f: function (p) { return p.status === 'Draf' || p.status === 'Batal' ? (p.jatuh_tempo ? tgl(p.jatuh_tempo) : '-') : lencanaTempo(p.jatuh_tempo, null, p.sisa); } });
      kolom.push({ l: 'Status', k: 'status', f: function (p) { return lencana(p.status); } });
      Ekspor.daftar('po', function () {
        var k = [{ l: 'Nomor PO', k: 'id' }, { l: 'Tanggal', k: 'tanggal' }, { l: 'Produsen', k: 'produsen' }, { l: 'Produk', k: 'produk_teks' }, { l: 'Qty', k: 'qty' }, { l: 'Status', k: 'status' }, { l: 'Estimasi Selesai', k: 'estimasi_selesai' }, { l: 'Jatuh Tempo', k: 'jatuh_tempo' }];
        if (modal) k.push({ l: 'Total', k: 'total', rp: true }, { l: 'Potongan', k: 'potongan', rp: true }, { l: 'Dibayar', k: 'dibayar', rp: true }, { l: 'Sisa', k: 'sisa', rp: true });
        return { nama: 'po-produsen', judul: 'Daftar PO Produsen (' + s.tab + ')', kolom: k, baris: saring().map(function (p) { return Object.assign({}, p, { produk_teks: (p.produk || []).join(', ') }); }) };
      });
      var kanan = s.lihat === 'produsen' ? (bolehProd ? '<button class="btn kecil" id="b-prod-baru">' + ikon('plus', 's') + ' Tambah Produsen</button>' : '') : (s.lihat === 'po' ? Ekspor.tombol('po') : '') + (boleh ? '<button class="btn kecil" id="b-po-baru">' + ikon('plus', 's') + ' Buat PO</button>' : '');
      c.el.innerHTML = KH('PO Produsen', 'Terbitkan purchase order ke produsen, kirim PDF lewat WhatsApp, dan pantau produksi sampai barang diterima.', kanan) +
        '<div class="tab-pil" style="margin-bottom:12px"><button data-lihat="po" class="' + (s.lihat === 'po' ? 'aktif' : '') + '">' + ikon('file-text', 's') + ' Purchase Order</button><button data-lihat="kebutuhan" class="' + (s.lihat === 'kebutuhan' ? 'aktif' : '') + '">' + ikon('list-checks', 's') + ' Kebutuhan PO' + (totalButuh ? ' <b>' + totalButuh + ' pcs</b>' : '') + '</button><button data-lihat="produsen" class="' + (s.lihat === 'produsen' ? 'aktif' : '') + '">' + ikon('factory', 's') + ' Data Produsen <b>' + prods.length + '</b></button></div><div id="po-isi"></div>';
      var isi = $('#po-isi', c.el);
      var tampilPO = function () {
        isi.innerHTML = tabPil(TAB_PO.map(function (t) { return [t[0], t[1], hitung[t[0]] || 0]; }), s.tab) +
          '<div class="bilah-alat"><label class="cari">' + ikon('search', 's') + '<input class="inp" id="po-cari" placeholder="Cari nomor PO, produsen, produk" value="' + esc(s.q) + '"></label><span class="spasi"></span><span class="kecil redup">' + saring().length + ' PO</span></div>' +
          tabel(kolom, saring(), { id: 'id', kosong: ['Belum ada PO', boleh ? 'Buat PO dari rekap kebutuhan pesanan pelanggan atau untuk isi stok ready.' : 'PO yang diterbitkan akan tampil di sini.', 'file-text'] });
        var ci = $('#po-cari', isi); ci.oninput = debounce(function () { s.q = ci.value; tampilPO(); var x = $('#po-cari', isi); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250);
      };
      var tampilProdusen = function () {
        isi.innerHTML = tabel([
          { l: 'Produsen', k: 'nama', f: function (p) { return '<b>' + esc(p.nama) + '</b><span class="kecil redup">' + esc(p.kontak || '-') + (p.hp ? ' · ' + esc(p.hp) : '') + '</span>'; } },
          { l: 'Lead time', k: 'lead_time', kanan: true, f: function (p) { return p.lead_time ? p.lead_time + ' hari' : '-'; } },
          { l: 'Termin bayar', k: 'termin' },
          { l: 'Rekening', k: 'rekening' },
          { l: 'PO', k: 'id', kanan: true, f: function (p) { return pos.filter(function (x) { return x.produsen_id === p.id; }).length; } },
          { l: 'Status', k: 'aktif', f: function (p) { return lencana(benarAktif(p.aktif) ? 'Aktif' : 'Nonaktif'); } }
        ], prods, { id: 'id', kosong: ['Belum ada produsen', 'Tambahkan konveksi atau pabrik mitra Anda.', 'factory'] });
      };
      var tampilKebutuhan = function () {
        var grup = {}, urut = [], semua = !!s.semuaVarian;
        kb.forEach(function (g) { var k = g.produsen_id || ''; if (!grup[k]) { grup[k] = { nama: k ? (namaProd[k] || g.produsen || k) : 'Belum ada produsen utama', produk: [], butuh: 0 }; urut.push(k); } grup[k].produk.push(g); grup[k].butuh += g.kebutuhan; });
        urut.sort(function (a, b) { return (a ? 0 : 1) - (b ? 0 : 1) || grup[b].butuh - grup[a].butuh; });
        isi.innerHTML = '<div class="kartu mb16 kecil">' + ikon('info', 's') + ' Kebutuhan = pesanan pelanggan yang sudah dibayar (DP/lunas) dan belum dapat barang, dikurangi stok gudang dan barang di PO lain yang belum diterima. Dihitung dari semua batch, tanpa minimal order.</div>' +
          '<div class="bilah-alat"><label class="cek kecil"><input type="checkbox" id="kb-semua"' + (semua ? ' checked' : '') + '> Tampilkan juga varian yang sudah tercukupi</label><span class="spasi"></span><span class="kecil redup">' + totalButuh + ' pcs perlu dipesan</span></div>' +
          (urut.length ? urut.map(function (k) {
            var G = grup[k], baris = [];
            G.produk.forEach(function (g) { g.varian.forEach(function (v) { if (semua || v.kebutuhan > 0 || v.belum_bayar > 0) baris.push({ produk: g.nama, v: v }); }); });
            return '<div class="kartu mb16"><div class="baris antara wrap"><div><h3 class="judul-kartu">' + esc(G.nama) + '</h3><div class="sub-kartu">' + G.produk.length + ' produk · <b>' + G.butuh + ' pcs</b> perlu dipesan</div></div>' +
              (boleh && G.butuh > 0 ? '<button class="btn kecil" data-buat-po="' + esc(k) + '">' + ikon('file-text', 's') + (k ? ' Buat PO ke produsen ini' : ' Buat PO') + '</button>' : '') + '</div>' +
              (!k ? '<p class="kecil redup mt8">Atur <b>Produsen utama</b> di menu Produk &amp; Stok agar produk ini otomatis masuk ke PO produsennya. Untuk sekarang, pilih produsen saat membuat PO.</p>' : '') +
              (baris.length ? '<div class="tabel-wrap mt8"><table class="tabel"><thead><tr><th>Produk</th><th>Varian</th><th class="kanan">Dipesan</th><th class="kanan">Belum bayar</th><th class="kanan">Stok</th><th class="kanan">Di PO aktif</th><th class="kanan">Kebutuhan</th></tr></thead><tbody>' +
                baris.map(function (b) { var v = b.v; return '<tr><td>' + esc(b.produk) + '</td><td>' + esc(v.ukuran) + ' · ' + esc(v.warna) + '</td><td class="kanan">' + v.dipesan + '</td><td class="kanan redup">' + (v.belum_bayar || '-') + '</td><td class="kanan">' + v.stok + '</td><td class="kanan">' + v.dalam_po + '</td><td class="kanan"><b class="' + (v.kebutuhan ? 'primer' : 'sukses') + '">' + v.kebutuhan + '</b></td></tr>'; }).join('') + '</tbody></table></div>'
                : '<p class="kecil redup mt8">Semua pesanan sudah tercukupi stok atau PO yang berjalan.</p>') + '</div>';
          }).join('') : kosong('Belum ada kebutuhan', 'Pesanan pelanggan yang perlu dipesankan ke produsen akan muncul di sini.', 'list-checks'));
        var ks = $('#kb-semua', isi); if (ks) ks.onchange = function () { s.semuaVarian = ks.checked; tampilKebutuhan(); };
      };
      if (s.lihat === 'po') tampilPO(); else if (s.lihat === 'kebutuhan') tampilKebutuhan(); else tampilProdusen();
      c.on('click', '[data-buat-po]', function (e, b) { formPO({ produsen_id: b.getAttribute('data-buat-po') }, c); });
      c.on('click', '[data-lihat]', function (e, b) { s.lihat = b.getAttribute('data-lihat'); c.muatUlang(); });
      c.on('click', '[data-tab]', function (e, b) { s.tab = b.getAttribute('data-tab'); tampilPO(); });
      c.on('click', 'tr[data-id]', function (e, tr) { var id = tr.getAttribute('data-id'); if (s.lihat === 'po') bukaPO(id, c); else if (bolehProd) formProdusen(prods.filter(function (p) { return p.id === id; })[0], c); });
      var bb = $('#b-po-baru', c.el); if (bb) bb.onclick = function () { formPO({}, c); };
      var bp = $('#b-prod-baru', c.el); if (bp) bp.onclick = function () { formProdusen(null, c); };
      if (!c.diam && c.q.id) bukaPO(c.q.id, c);
    });
  }
});

function formProdusen(p, c) {
  p = p || { aktif: 'Ya' };
  bukaForm({ judul: p.id ? 'Ubah produsen' : 'Tambah produsen', data: Object.assign({}, p, { aktif: benarAktif(p.aktif) }), fields: [
    { n: 'nama', l: 'Nama produsen / konveksi', wajib: true, penuh: true, ph: 'Mis. Konveksi Berkah Jaya' },
    { n: 'kontak', l: 'Nama kontak', ph: 'Mis. Bu Siti' }, { n: 'hp', l: 'Nomor WhatsApp', t: 'hp', ph: '08…', bantu: 'PDF PO dan tautan konfirmasi dikirim ke nomor ini.' },
    { n: 'alamat', l: 'Alamat', t: 'textarea', penuh: true, baris: 2 },
    { n: 'rekening', l: 'Rekening pembayaran', penuh: true, ph: 'Mis. BCA 1234567890 a.n. Siti Aminah' },
    { n: 'lead_time', l: 'Lama produksi (hari)', t: 'num' }, { n: 'moq', l: 'Minimal order (opsional)', t: 'num', bantu: 'Hanya catatan, tidak membatasi PO.' },
    { n: 'termin', l: 'Termin pembayaran', penuh: true, ph: 'Mis. DP 30% saat PO, pelunasan sebelum barang dikirim' },
    { n: 'aktif', l: 'Produsen aktif (bisa dipilih saat membuat PO)', t: 'cek', penuh: true }
  ], simpan: function (d) { d.id = p.id || ''; return T('produsen.simpan', d).then(function () { toast('Data produsen tersimpan.'); c.muatUlang(); }); } });
}

/** Editor PO: qty terisi dari rekap kebutuhan semua pesanan (lintas batch, tanpa minimal order); bisa ditambah produk lain untuk stok ready. */
function formPO(o, c) {
  o = o || {};
  var modal = bolehModal();
  Promise.all([Q('produsen.list', {}), Q('produk.list', {})]).then(function (h) {
    var prods = h[0], produk = h[1], po = o.po || {}, pPeta = {}, vPeta = {};
    produk.forEach(function (p) { pPeta[p.id] = p; (p.varian || []).forEach(function (v) { vPeta[v.id] = p; }); });
    var st = { item: [], info: {}, lain: [], dimuat: false };
    if (po.id) st.item = (po.item || []).map(function (it) { var p = vPeta[it.varian_id] || {}; return { varian_id: it.varian_id, produk_id: p.id || '', nama: it.nama || p.nama || '', ukuran: it.ukuran, warna: it.warna, qty: it.qty, harga_modal: it.harga_modal, rekap: false }; });
    var fields = [
      { n: 'produsen_id', l: 'Produsen', t: 'select', wajib: true, kosong: 'Pilih produsen', opsi: prods.filter(function (p) { return benarAktif(p.aktif) || p.id === po.produsen_id; }).map(function (p) { return [p.id, p.nama]; }) },
      { n: 'cadangan', l: 'Cadangan stok (%)', t: 'num', bantu: 'Tambahan di atas kebutuhan untuk stok ready, mis. 10.' },
      { n: 'belum_bayar', l: 'Ikutkan pesanan yang belum dibayar', t: 'cek', penuh: true },
      { t: 'html', html: '<div id="po-item"></div>' },
      { t: 'seksi', l: 'Ketentuan PO' }
    ];
    if (modal) fields.push({ n: 'dp_disepakati', l: 'DP yang disepakati', t: 'rp', bantu: 'Nominal DP ke produsen, bila ada.' });
    fields.push({ n: 'jatuh_tempo', l: 'Jatuh tempo pelunasan', t: 'date' }, { n: 'estimasi_selesai', l: 'Estimasi selesai produksi', t: 'date' },
      { n: 'catatan', l: 'Catatan untuk produsen', t: 'textarea', penuh: true, baris: 3, ph: 'Mis. spesifikasi bahan, label merek, packing per pcs, toleransi ukuran' });
    var m = Modal.buka({ judul: po.id ? 'Ubah draf ' + po.id : 'Buat PO Produsen', ukuran: 'lebar',
      isi: '<form novalidate id="f-po"><p class="kecil redup mb8">Qty terisi otomatis dari pesanan pelanggan semua batch yang belum tercukupi stok gudang maupun PO lain. Tidak ada minimal order; ubah qty sesuai kesepakatan dengan produsen.</p>' +
        formHtml(fields, { produsen_id: po.produsen_id || o.produsen_id || '', cadangan: 0, belum_bayar: false, dp_disepakati: po.dp_disepakati, jatuh_tempo: po.jatuh_tempo, estimasi_selesai: po.estimasi_selesai, catatan: po.catatan }) + '</form>',
      kaki: '<span class="kecil" id="po-total" style="margin-right:auto;align-self:center"></span><button class="btn abu" data-tutup>Batal</button><button class="btn" data-simpan>' + ikon('save', 's') + ' Simpan Draf</button>' });
    var form = $('#f-po', m.el), wadah = $('#po-item', m.el);
    var hitung = function () {
      var q = 0, t = 0; st.item.forEach(function (it) { q += +it.qty || 0; t += (+it.qty || 0) * (+it.harga_modal || 0); });
      $('#po-total', m.el).innerHTML = st.item.length ? '<b>' + angka(q) + ' pcs</b>' + (modal ? ' · Total <b>' + rp(t) + '</b>' : '') : '';
    };
    var strip = '<span class="redup">-</span>';
    var gambar = function () {
      var grup = [], gi = {}, kol = modal ? 7 : 5;
      st.item.forEach(function (it, i) { var k = it.produk_id || it.nama; if (!gi[k]) { gi[k] = { kunci: k, id: it.produk_id, nama: it.nama, baris: [] }; grup.push(gi[k]); } gi[k].baris.push(i); });
      var html = st.item.length ? '<div class="seksi-form">Rincian barang</div><div class="tabel-wrap"><table class="tabel matriks-varian"><thead><tr><th>Varian</th><th class="kanan" title="Pesanan pelanggan yang belum teralokasi">Dipesan</th><th class="kanan">Stok</th><th class="kanan" title="Sudah dipesan di PO lain, belum diterima">Di PO lain</th><th class="kanan" style="width:96px">Qty PO</th>' + (modal ? '<th class="kanan" style="width:130px">Harga modal</th><th class="kanan">Subtotal</th>' : '') + '</tr></thead><tbody>' +
        grup.map(function (g) {
          var pr = pPeta[g.id] || {};
          return '<tr><td colspan="' + kol + '" style="background:var(--krem)"><div class="baris antara"><span><b>' + esc(g.nama) + '</b>' + (g.id && !pr.produsen_id ? ' <span class="lencana l-menunggu">produsen utama belum diatur</span>' : '') + '</span><button type="button" class="btn hantu kecil" data-hapus-produk="' + esc(g.kunci) + '">' + ikon('x', 's') + ' Hapus</button></div></td></tr>' +
            g.baris.map(function (i) {
              var it = st.item[i], inf = st.info[it.varian_id];
              return '<tr><td>' + esc(it.ukuran) + ' · ' + esc(it.warna) + '</td>' +
                '<td class="kanan">' + (inf ? inf.dipesan + (inf.belum_bayar ? '<span class="kecil redup" style="display:block">+' + inf.belum_bayar + ' belum bayar</span>' : '') : strip) + '</td>' +
                '<td class="kanan">' + (inf ? inf.stok : strip) + '</td><td class="kanan">' + (inf ? inf.dalam_po : strip) + '</td>' +
                '<td><input class="inp kanan" data-i="' + i + '" data-f="qty" inputmode="numeric" value="' + (it.qty || 0) + '" aria-label="Qty ' + esc(it.nama + ' ' + it.ukuran + ' ' + it.warna) + '"></td>' +
                (modal ? '<td><input class="inp kanan" data-i="' + i + '" data-f="harga_modal" data-rp inputmode="numeric" value="' + angka(it.harga_modal || 0) + '" aria-label="Harga modal"></td><td class="kanan" data-sub="' + i + '">' + rp((it.qty || 0) * (it.harga_modal || 0)) + '</td>' : '') + '</tr>';
            }).join('');
        }).join('') + '</tbody></table></div>'
        : '<div class="blok kecil redup">' + (!$('[name=produsen_id]', form).value ? 'Pilih produsen untuk memuat kebutuhan dari pesanan pelanggan.' : st.dimuat ? 'Tidak ada kebutuhan untuk produsen ini: semua pesanan sudah tercukupi stok gudang atau PO lain. Tambahkan produk di bawah bila ingin mengisi stok ready.' : 'Memuat…') + '</div>';
      var sisa = produk.filter(function (p) { return !st.item.some(function (it) { return it.produk_id === p.id; }); });
      html += '<div class="baris wrap mt8"><select class="inp" id="po-tambah" style="max-width:320px" aria-label="Tambah produk lain"><option value="">Tambah produk lain (stok ready)…</option>' + sisa.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.nama) + '</option>'; }).join('') + '</select><button type="button" class="btn sek kecil" id="po-tambah-btn">' + ikon('plus', 's') + ' Tambah</button>' +
        (po.id ? '<span class="spasi"></span><button type="button" class="btn hantu kecil" id="po-isi-ulang">' + ikon('refresh-cw', 's') + ' Isi ulang dari kebutuhan</button>' : '') + '</div>';
      if (st.lain.length) html += '<p class="kecil redup mt8">' + ikon('info', 's') + ' Juga perlu dipesan ke produsen lain: ' + st.lain.map(function (x) { return esc(x.nama) + ' (' + esc(x.produsen) + ', ' + x.kebutuhan + ' pcs)'; }).join(', ') + '.</p>';
      wadah.innerHTML = html; hitung();
    };
    var muatRekap = function (isiUlang) {
      var op = { produsen_id: $('[name=produsen_id]', form).value, cadangan_persen: +$('[name=cadangan]', form).value || 0, sertakan_belum_bayar: $('[name=belum_bayar]', form).checked, kecuali_po: po.id || '' };
      if (!op.produsen_id) { st.info = {}; st.lain = []; st.dimuat = false; if (isiUlang) st.item = st.item.filter(function (it) { return !it.rekap; }); return gambar(); }
      wadah.innerHTML = kerangka('tabel');
      T('po.kebutuhan', op).then(function (d) {
        st.info = {}; st.lain = d.lain || [];
        d.produk.forEach(function (g) { g.varian.forEach(function (v) { st.info[v.varian_id] = v; }); });
        if (isiUlang) {
          var manual = st.item.filter(function (it) { return !it.rekap; }), ada = {};
          st.item = [];
          d.produk.forEach(function (g) { g.varian.forEach(function (v) { if (v.qty > 0) { ada[v.varian_id] = 1; st.item.push({ varian_id: v.varian_id, produk_id: g.produk_id, nama: g.nama, ukuran: v.ukuran, warna: v.warna, qty: v.qty, harga_modal: v.harga_modal, rekap: true }); } }); });
          manual.forEach(function (it) { if (!ada[it.varian_id]) st.item.push(it); });
        }
        st.dimuat = true; gambar();
      }, function (e) { wadah.innerHTML = '<div class="kotak-galat">' + ikon('circle-alert', 's') + '<span>' + esc(e.message) + '</span></div>'; });
    };
    $('[name=produsen_id]', form).onchange = function () { muatRekap(!po.id); };
    $('[name=cadangan]', form).onchange = function () { muatRekap(true); };
    $('[name=belum_bayar]', form).onchange = function () { muatRekap(true); };
    wadah.addEventListener('input', function (e) {
      var x = e.target, i = x.getAttribute('data-i'); if (i == null) return;
      st.item[i][x.getAttribute('data-f')] = +String(x.value).replace(/\D/g, '') || 0;
      var sub = $('[data-sub="' + i + '"]', wadah); if (sub) sub.textContent = rp(st.item[i].qty * (st.item[i].harga_modal || 0));
      hitung();
    });
    wadah.addEventListener('click', function (e) {
      var h = e.target.closest('[data-hapus-produk]');
      if (h) { var k = h.getAttribute('data-hapus-produk'); st.item = st.item.filter(function (it) { return (it.produk_id || it.nama) !== k; }); return gambar(); }
      if (e.target.closest('#po-tambah-btn')) {
        var p = pPeta[$('#po-tambah', wadah).value]; if (!p) return toast('Pilih produk dulu.', 'peringatan');
        var vv = (p.varian || []).filter(function (v) { return benarAktif(v.aktif); });
        if (!vv.length) return toast('Produk ini belum punya varian aktif.', 'peringatan');
        vv.forEach(function (v) { var inf = st.info[v.id]; st.item.push({ varian_id: v.id, produk_id: p.id, nama: p.nama, ukuran: labelVar(v), warna: v.warna, qty: inf ? inf.qty : 0, harga_modal: v.harga_modal, rekap: false }); });
        return gambar();
      }
      if (e.target.closest('#po-isi-ulang')) muatRekap(true);
    });
    if ($('[name=produsen_id]', form).value) muatRekap(!po.id); else gambar();
    var btn = $('[data-simpan]', m.el);
    btn.onclick = function () {
      var f = ambilForm(form); tandaiGalat(form, null);
      if (!f.produsen_id) return tandaiGalat(form, { message: 'Pilih produsen.', fields: ['produsen_id'] });
      var item = st.item.filter(function (it) { return +it.qty > 0; }).map(function (it) { var x = { varian_id: it.varian_id, qty: +it.qty }; if (modal) x.harga_modal = +it.harga_modal || 0; return x; });
      if (!item.length) return toast('Isi qty minimal satu varian.', 'peringatan');
      tombolMuat(btn, T('po.simpan', { id: po.id || '', produsen_id: f.produsen_id, batch_id: po.batch_id || '', item: item, dp_disepakati: f.dp_disepakati || 0, jatuh_tempo: f.jatuh_tempo, estimasi_selesai: f.estimasi_selesai, catatan: f.catatan })).then(function (r) {
        m.tutup(); toast('Draf ' + r.id + ' tersimpan. Periksa lalu terbitkan ke produsen.');
        if (location.hash.indexOf('#/po?id=' + r.id) === 0) c.muatUlang(); else Router.ke('#/po?id=' + r.id);
      }, galat);
    };
  }, galat);
}

function bukaPO(id, c) {
  Laci.buka({ judul: 'PO ' + id, siap: function (L) {
    var muat = function () {
      T('po.detail', { id: id }).then(function (p) {
        var modal = bolehModal(), boleh = adalah('OWNER', 'ADMIN'), gudang = adalah('OWNER', 'ADMIN', 'GUDANG'), pr = p.produsen_detail || {};
        var tagih = (p.total || 0) - (p.potongan || 0);
        L.setJudul(p.id + ' · ' + p.produsen);
        L.isi.innerHTML = langkahPO(p.status) +
          '<div class="baris wrap mb16">' + lencana(p.status) + (p.batch_id ? '<a class="lencana l-po" href="#/batch?id=' + esc(p.batch_id) + '">Batch ' + esc(p.batch_id) + '</a>' : '') + (p.waktu_konfirmasi ? '<span class="lencana l-sukses">' + ikon('circle-check', 's') + ' Dikonfirmasi produsen ' + tgl(p.waktu_konfirmasi, true) + '</span>' : p.status === 'Terkirim' ? '<span class="lencana l-menunggu">Menunggu konfirmasi produsen</span>' : '') + '</div>' +
          '<div class="blok"><h4>Produsen</h4><div class="dl"><dt>Nama</dt><dd>' + esc(pr.nama || p.produsen) + '</dd><dt>Kontak</dt><dd>' + esc(pr.kontak || '-') + (pr.hp ? ' · <a href="' + waUrl(pr.hp) + '" target="_blank" rel="noopener">' + esc(pr.hp) + '</a>' : '') + '</dd>' + (modal ? '<dt>Rekening</dt><dd>' + esc(pr.rekening || '-') + '</dd>' : '') + '<dt>Termin</dt><dd>' + esc(pr.termin || '-') + '</dd><dt>Tanggal PO</dt><dd>' + tgl(p.tanggal, true) + '</dd><dt>Estimasi selesai</dt><dd>' + (p.estimasi_selesai ? tgl(p.estimasi_selesai) : '-') + '</dd><dt>Jatuh tempo</dt><dd>' + (p.jatuh_tempo ? tgl(p.jatuh_tempo) : '-') + '</dd></div></div>' +
          '<div class="blok"><h4>Rincian barang (' + angka(p.qty) + ' pcs)</h4><div class="tabel-wrap"><table class="tabel"><thead><tr><th>Varian</th><th class="kanan">Qty</th><th class="kanan">Diterima</th><th class="kanan">Lolos / Cacat</th>' + (modal ? '<th class="kanan">Subtotal</th>' : '') + '</tr></thead><tbody>' +
          p.item.map(function (it) { return '<tr><td>' + esc(it.ukuran) + ' · ' + esc(it.warna) + '<span class="kecil redup">' + esc(it.nama) + '</span></td><td class="kanan"><b>' + it.qty + '</b></td><td class="kanan">' + it.qty_diterima + '</td><td class="kanan">' + it.qty_lolos + ' / <span class="' + (it.qty_cacat ? 'turun' : '') + '">' + it.qty_cacat + '</span></td>' + (modal ? '<td class="kanan">' + rp(it.subtotal) + '<span class="kecil redup">@ ' + rp(it.harga_modal) + '</span></td>' : '') + '</tr>'; }).join('') + '</tbody></table></div></div>' +
          (modal ? '<div class="blok"><h4>Keuangan PO</h4><div class="dl"><dt>Total PO</dt><dd>' + rp(p.total) + '</dd>' + (p.potongan ? '<dt>Potongan barang cacat</dt><dd class="turun">- ' + rp(p.potongan) + '</dd>' : '') + '<dt>DP disepakati</dt><dd>' + rp(p.dp_disepakati) + '</dd><dt>Sudah dibayar</dt><dd>' + rp(p.dibayar) + '</dd><dt><b>Sisa hutang</b></dt><dd><b class="' + (p.sisa ? 'primer' : '') + '">' + rp(p.sisa) + '</b></dd></div>' +
            (p.bayar.length ? '<div class="mt8">' + p.bayar.map(function (b) { return '<div class="baris antara kecil" style="padding:4px 0;border-top:1px dashed var(--garis)"><span>' + tgl(b.tanggal) + ' · ' + esc(b.jenis) + ' · ' + esc(b.metode) + '</span><span><b>' + rp(b.nominal) + '</b>' + (b.bukti_id ? ' <button class="btn hantu kecil" data-bukti="' + esc(b.bukti_id) + '">Bukti</button>' : '') + '</span></div>'; }).join('') + '</div>' : '') + '</div>' : '') +
          (p.terima.length ? '<div class="blok"><h4>Riwayat penerimaan</h4>' + p.terima.map(function (r) { return '<div class="baris antara kecil" style="padding:3px 0"><span>' + tgl(r.tanggal, true) + ' · ' + esc(r.varian_id) + '</span><span>' + r.qty_diterima + ' diterima · ' + r.qty_lolos + ' lolos · ' + r.qty_cacat + ' cacat' + (r.tindakan ? ' (' + esc(r.tindakan) + ')' : '') + '</span></div>'; }).join('') + '</div>' : '') +
          (p.status !== 'Draf' && p.status !== 'Batal' ? '<div class="blok"><h4>Tautan konfirmasi produsen</h4><p class="kecil redup">Produsen membuka tautan ini untuk melihat PO dan menekan tombol konfirmasi. Tautan bertanda tangan digital sehingga tidak bisa dipalsukan.</p><div class="kode-ref mt8"><span style="flex:1">' + esc(p.link_konfirmasi) + '</span><button class="btn hantu ikon kecil" data-a="salin" aria-label="Salin tautan">' + ikon('copy', 's') + '</button></div></div>' : '') +
          (p.catatan ? '<div class="blok"><h4>Catatan</h4><p class="kecil" style="white-space:pre-line">' + esc(p.catatan) + '</p></div>' : '');
        var kaki = '';
        if (p.status === 'Draf' && boleh) kaki = '<button class="btn bahaya-garis kecil" data-a="Batal">' + ikon('ban', 's') + ' Batalkan</button><button class="btn sek kecil" data-a="ubah">' + ikon('pencil', 's') + ' Ubah</button><button class="btn kecil" data-a="terbit">' + ikon('send', 's') + ' Terbitkan & Kirim PDF</button>';
        else if (p.status !== 'Batal') {
          if (p.pdf_id) kaki += '<a class="btn hantu kecil" href="https://drive.google.com/file/d/' + esc(p.pdf_id) + '/view" target="_blank" rel="noopener">' + ikon('file-text', 's') + ' Lihat PDF</a>';
          if (boleh) kaki += '<button class="btn hantu kecil" data-a="ulang">' + ikon('refresh-cw', 's') + ' PDF ulang</button>';
          if (pr.hp) kaki += '<button class="btn hantu kecil" data-a="wa">' + ikon('message-circle', 's') + ' WA produsen</button>';
          if (modal && p.sisa > 0) kaki += '<button class="btn sek kecil" data-a="bayar">' + ikon('landmark', 's') + ' Catat Bayar</button>';
          if (gudang) {
            if (p.status === 'Terkirim') kaki += (boleh ? '<button class="btn bahaya-garis kecil" data-a="Batal">Batalkan</button>' : '') + '<button class="btn kecil" data-a="Dikonfirmasi">Tandai Dikonfirmasi</button>';
            if (p.status === 'Dikonfirmasi') kaki += '<button class="btn kecil" data-a="Produksi">Tandai Produksi</button>';
            if (p.status === 'Produksi') kaki += '<button class="btn kecil" data-a="Dikirim Produsen">' + ikon('truck', 's') + ' Barang Dikirim Produsen</button>';
            if (p.status === 'Dikirim Produsen' || p.status === 'Diterima Sebagian') kaki += '<a class="btn kecil" href="#/qc?po=' + esc(p.id) + '">' + ikon('package-check', 's') + ' Terima & QC</a>';
          }
        }
        L.setKaki(kaki);
        var ok = function (pesan) { toast(pesan); muat(); Router.tampilkan({ diam: true }); setelahTulisPanel(); };
        $$('[data-bukti]', L.el).forEach(function (b) { b.onclick = function () { lihatBukti(b.getAttribute('data-bukti'), 'Bukti bayar ke produsen'); }; });
        $$('[data-a]', L.el).forEach(function (btn) { btn.onclick = function () {
          var a = btn.getAttribute('data-a');
          if (a === 'salin') return salin(p.link_konfirmasi, 'Tautan konfirmasi');
          if (a === 'ubah') { L.tutup(); return formPO({ po: p }, c); }
          if (a === 'bayar') return bayarProdusen(p, pr, function () { ok('Pembayaran ke produsen tercatat.'); });
          if (a === 'wa') return window.open(waUrl(pr.hp, "Assalamu'alaikum " + (pr.kontak || pr.nama) + ',\nBerikut PO *' + p.id + '* dari ' + ((BOOT.toko || {}).nama || "Thafana Syar'i") + ' (' + angka(p.qty) + ' pcs).' + (p.pdf_id ? '\nPDF: https://drive.google.com/file/d/' + p.pdf_id + '/view' : '') + '\nMohon konfirmasi di: ' + p.link_konfirmasi + '\nJazakumullahu khairan.'), '_blank');
          if (a === 'terbit' || a === 'ulang') {
            return konfirmasi(a === 'terbit' ? 'Terbitkan ' + p.id + '?' : 'Buat ulang PDF ' + p.id + '?', a === 'terbit' ? 'PDF PO dibuat di Google Drive dan dikirim ke WhatsApp produsen (bila notifikasi WA aktif). Setelah terbit, isi PO tidak bisa diubah.' : 'PDF lama tetap ada di Drive. PDF baru dibuat dari data PO saat ini.', a === 'terbit' ? 'Terbitkan' : 'Buat Ulang').then(function (ya) {
              if (!ya) return;
              tombolMuat(btn, T('po.terbitkan', { id: p.id, ulang: a === 'ulang' }, { batasMs: 120000 })).then(function (r) {
                ok(a === 'terbit' ? 'PO terbit. PDF siap dikirim ke produsen.' : 'PDF dibuat ulang.');
                Modal.buka({ judul: 'PDF PO siap', ukuran: 'sempit', isi: '<p>PDF <b>' + esc(r.id) + '</b> tersimpan di Google Drive.</p><div class="kode-ref"><span style="flex:1">' + esc(r.pdf_url) + '</span></div>', kaki: '<button class="btn abu" data-tutup>Tutup</button><a class="btn" href="' + esc(r.pdf_url) + '" target="_blank" rel="noopener">' + ikon('file-text', 's') + ' Buka PDF</a>' });
              }, galat);
            });
          }
          var label = { Batal: 'Batalkan PO ini?', Dikonfirmasi: 'Tandai PO dikonfirmasi produsen?', Produksi: 'Tandai PO sedang diproduksi?', 'Dikirim Produsen': 'Tandai barang sudah dikirim produsen?' }[a];
          if (label) konfirmasi(label, a === 'Batal' ? 'PO dibatalkan dan tidak bisa diterbitkan lagi. Buat PO baru bila perlu.' : 'Status PO ' + p.id + ' menjadi "' + a + '".', a === 'Batal' ? 'Batalkan PO' : 'Ya, ubah status', a === 'Batal').then(function (ya) {
            if (ya) T('po.status', { id: p.id, status: a }).then(function () { ok('Status PO: ' + a + '.'); }, galat);
          });
        }; });
      }, function (e) { L.isi.innerHTML = kosong('Gagal memuat PO', e.message, 'circle-alert'); });
    };
    muat();
  } });
}

/** Form catat pembayaran ke produsen (DP/cicilan/pelunasan) + unggah bukti transfer. */
function bayarProdusen(p, pr, selesai) {
  pr = pr || {};
  var bukti = '', tagih = (p.total || 0) - (p.potongan || 0), awal = !p.dibayar && p.dp_disepakati ? Math.min(p.dp_disepakati, p.sisa) : p.sisa;
  bukaForm({ judul: 'Catat pembayaran ' + p.id, ukuran: 'sempit', label: 'Simpan Pembayaran',
    info: '<div class="blok"><div class="dl"><dt>Produsen</dt><dd>' + esc(p.produsen) + '</dd><dt>Rekening</dt><dd>' + esc(pr.rekening || '-') + '</dd><dt>Total tagihan</dt><dd>' + rp(tagih) + '</dd><dt>Sudah dibayar</dt><dd>' + rp(p.dibayar) + '</dd><dt><b>Sisa</b></dt><dd><b class="primer">' + rp(p.sisa) + '</b></dd></div></div>',
    data: { jenis: p.dibayar ? (awal >= p.sisa ? 'Pelunasan' : 'Cicilan') : (p.dp_disepakati && p.dp_disepakati < p.sisa ? 'DP' : 'Pelunasan'), nominal: awal, tanggal: hariIniStr(), metode: 'Transfer' },
    fields: [
      { n: 'jenis', l: 'Jenis pembayaran', t: 'select', opsi: ['DP', 'Cicilan', 'Pelunasan'], wajib: true }, { n: 'nominal', l: 'Nominal', t: 'rp', wajib: true },
      { n: 'tanggal', l: 'Tanggal bayar', t: 'date', wajib: true }, { n: 'metode', l: 'Metode', t: 'select', opsi: ['Transfer', 'Tunai', 'Giro'] },
      { n: 'catatan', l: 'Catatan', t: 'textarea', penuh: true, baris: 2, ph: 'Mis. transfer dari rekening BSI toko' },
      { t: 'html', html: '<div class="fld"><label>Bukti transfer (opsional)</label><div class="baris"><button type="button" class="btn sek kecil" id="bp-pilih">' + ikon('upload', 's') + ' Pilih foto</button><span class="kecil redup" id="bp-nama">Belum ada file</span></div><img id="bp-pratinjau" alt="" style="display:none;max-width:160px;border-radius:10px;margin-top:8px"></div>' }
    ],
    siap: function (m) {
      $('#bp-pilih', m.el).onclick = function () { pilihGambar().then(function (url) { bukti = url; $('#bp-nama', m.el).textContent = 'Foto siap diunggah'; var im = $('#bp-pratinjau', m.el); im.src = url; im.style.display = 'block'; }, galat); };
    },
    simpan: function (d) {
      if (d.nominal <= 0) return Promise.reject({ message: 'Nominal harus lebih dari 0.', fields: ['nominal'] });
      if (d.nominal > p.sisa) return Promise.reject({ message: 'Nominal melebihi sisa hutang (' + rp(p.sisa) + ').', fields: ['nominal'] });
      d.po_id = p.id; if (bukti) d.data_url = bukti;
      return T('hutang.bayar', d, { batasMs: 90000 }).then(function () { if (selesai) selesai(); });
    } });
}

// ================= PEMBAYARAN PRODUSEN (HUTANG) =================
halaman('hutang', {
  judul: 'Pembayaran Produsen', muat: function () { return [['hutang.kartu', {}]]; },
  render: function (c) {
    var s = c.hst; s.tab = s.tab || 'belum'; s.produsen = s.produsen || '';
    var param = s.produsen ? { produsen_id: s.produsen } : {};
    return Q('hutang.kartu', param).then(function (d) {
      var r = d.ringkas, prodMap = {}; d.produsen.forEach(function (p) { prodMap[p.id] = p; });
      var belum = d.po.filter(function (p) { return p.sisa > 0; }), lewat = belum.filter(function (p) { return p.hari != null && p.hari < 0; }), dekat = belum.filter(function (p) { return p.hari != null && p.hari >= 0 && p.hari <= 3; });
      var persen = r.total_po ? Math.round(r.dibayar / r.total_po * 100) : 0;
      var baris = s.tab === 'belum' ? belum : s.tab === 'lunas' ? d.po.filter(function (p) { return !p.sisa; }) : d.po;
      var kolomPO = [
        { l: 'Nomor PO', k: 'id', f: function (p) { return '<b>' + esc(p.id) + '</b><span class="kecil redup">' + tgl(p.tanggal) + ' · ' + angka(p.qty) + ' pcs</span>'; } },
        { l: 'Produsen', k: 'produsen' },
        { l: 'Tagihan', k: 'total', rp: true, f: function (p) { return rp(p.total - p.potongan) + (p.potongan ? '<span class="kecil redup">potongan ' + rp(p.potongan) + '</span>' : ''); } },
        { l: 'Dibayar', k: 'dibayar', rp: true, f: function (p) { var t = Math.max(1, p.total - p.potongan); return rp(p.dibayar) + '<div class="progres mt8" style="height:5px;min-width:90px"><i style="width:' + Math.min(100, Math.round(p.dibayar / t * 100)) + '%"></i></div>'; } },
        { l: 'Sisa', k: 'sisa', rp: true, f: function (p) { return p.sisa ? '<b class="primer">' + rp(p.sisa) + '</b>' : lencana('Lunas'); } },
        { l: 'Jatuh tempo', k: 'jatuh_tempo', f: function (p) { return lencanaTempo(p.jatuh_tempo, p.hari, p.sisa); } },
        { l: 'Status PO', k: 'status', f: function (p) { return lencana(p.status); } },
        { l: '', k: 'id', f: function (p) { return p.sisa ? '<button class="btn sek kecil" data-bayar="' + esc(p.id) + '">Bayar</button>' : ''; } }
      ];
      var kolomRiwayat = [
        { l: 'Tanggal', k: 'tanggal', f: function (b) { return tgl(b.tanggal) + '<span class="kecil redup">' + esc(b.id) + '</span>'; } },
        { l: 'PO', k: 'po_id', f: function (b) { return '<a href="#/po?id=' + esc(b.po_id) + '">' + esc(b.po_id) + '</a>'; } },
        { l: 'Produsen', k: 'produsen_id', f: function (b) { return esc((prodMap[b.produsen_id] || {}).nama || b.produsen_id); } },
        { l: 'Jenis', k: 'jenis', f: function (b) { return '<span class="lencana">' + esc(b.jenis) + '</span>'; } },
        { l: 'Metode', k: 'metode' },
        { l: 'Nominal', k: 'nominal', rp: true, f: function (b) { return '<b>' + rp(b.nominal) + '</b>'; } },
        { l: 'Bukti', k: 'bukti_id', f: function (b) { return b.bukti_id ? '<button class="btn hantu kecil" data-bukti="' + esc(b.bukti_id) + '">' + ikon('image', 's') + ' Lihat</button>' : '<span class="redup">-</span>'; } },
        { l: 'Catatan', k: 'catatan' }
      ];
      Ekspor.daftar('hutang', function () {
        if (s.tab === 'riwayat') return { nama: 'riwayat-bayar-produsen', judul: 'Riwayat Pembayaran ke Produsen', kolom: [{ l: 'Tanggal', k: 'tanggal' }, { l: 'ID', k: 'id' }, { l: 'PO', k: 'po_id' }, { l: 'Produsen', x: function (b) { return (prodMap[b.produsen_id] || {}).nama || b.produsen_id; } }, { l: 'Jenis', k: 'jenis' }, { l: 'Metode', k: 'metode' }, { l: 'Nominal', k: 'nominal', rp: true }, { l: 'Catatan', k: 'catatan' }], baris: d.riwayat };
        return { nama: 'hutang-produsen', judul: 'Kartu Hutang Produsen', sub: 'Sisa hutang ' + rp(r.sisa), kolom: [{ l: 'PO', k: 'id' }, { l: 'Tanggal', k: 'tanggal' }, { l: 'Produsen', k: 'produsen' }, { l: 'Total', k: 'total', rp: true }, { l: 'Potongan', k: 'potongan', rp: true }, { l: 'Dibayar', k: 'dibayar', rp: true }, { l: 'Sisa', k: 'sisa', rp: true }, { l: 'Jatuh Tempo', k: 'jatuh_tempo' }, { l: 'Status', k: 'status' }], baris: baris };
      });
      c.el.innerHTML = KH('Pembayaran ke Produsen', 'Kartu hutang per PO: DP, cicilan, dan pelunasan beserta bukti transfer.', Ekspor.tombol('hutang')) +
        '<div class="grid-kpi">' + kpi('Total tagihan PO', rp(r.total_po), d.po.length + ' PO terbit', 'file-text') + kpi('Sudah dibayar', rp(r.dibayar), persen + '% dari tagihan', 'circle-check') +
        kpi('Sisa hutang', rp(r.sisa), belum.length + ' PO belum lunas', 'landmark') +
        kpi('Jatuh tempo terdekat', r.jatuh_tempo_terdekat ? tgl(r.jatuh_tempo_terdekat) : '-', lewat.length ? '<span class="turun">' + lewat.length + ' PO lewat jatuh tempo</span>' : dekat.length ? '<span class="turun">' + dekat.length + ' PO jatuh tempo ≤ 3 hari</span>' : 'Tidak ada yang mendesak', 'calendar-clock') + '</div>' +
        (lewat.length ? '<div class="kotak-galat mb16">' + ikon('triangle-alert', 's') + '<div><b>' + lewat.length + ' PO melewati jatuh tempo</b> dengan sisa ' + rp(lewat.reduce(function (a, p) { return a + p.sisa; }, 0)) + '. Segera lunasi agar hubungan dengan produsen tetap baik.</div></div>' : '') +
        tabPil([['belum', 'Belum Lunas', belum.length], ['lunas', 'Lunas', d.po.length - belum.length], ['semua', 'Semua PO', d.po.length], ['riwayat', 'Riwayat Pembayaran', d.riwayat.length]], s.tab) +
        '<div class="bilah-alat"><select class="inp" id="h-prod"><option value="">Semua produsen</option>' + d.produsen.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === s.produsen ? ' selected' : '') + '>' + esc(p.nama) + '</option>'; }).join('') + '</select></div>' +
        (s.tab === 'riwayat' ? tabel(kolomRiwayat, d.riwayat, { kosong: ['Belum ada pembayaran', 'Pembayaran ke produsen yang dicatat akan tampil di sini.', 'landmark'] }) : tabel(kolomPO, baris, { id: 'id', kosong: [s.tab === 'belum' ? 'Tidak ada hutang berjalan' : 'Belum ada PO', s.tab === 'belum' ? 'Alhamdulillah, semua PO sudah lunas.' : 'PO yang sudah terbit tampil di sini.', 'landmark'] }));
      c.on('click', '[data-tab]', function (e, b) { s.tab = b.getAttribute('data-tab'); c.muatUlang(); });
      $('#h-prod', c.el).onchange = function (e) { s.produsen = e.target.value; c.muatUlang(); };
      c.on('click', '[data-bukti]', function (e, b) { e.stopPropagation(); lihatBukti(b.getAttribute('data-bukti'), 'Bukti bayar ke produsen'); });
      c.on('click', '[data-bayar]', function (e, b) { e.stopPropagation(); var p = d.po.filter(function (x) { return x.id === b.getAttribute('data-bayar'); })[0]; bayarProdusen(p, prodMap[p.produsen_id], function () { toast('Pembayaran ke produsen tercatat.'); c.muatUlang(); setelahTulisPanel(); }); });
      c.on('click', 'tr[data-id]', function (e, tr) { if (!e.target.closest('button')) bukaPO(tr.getAttribute('data-id'), c); });
    });
  }
});
