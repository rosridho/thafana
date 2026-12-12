/**
 * hal-bisnis.js — Pelanggan (CRM), Mitra & Komisi, Pengeluaran & Voucher, Laporan (13 jenis, grafik + unduh),
 * Pojok Dakwah (tulis, review ustadz, siarkan), dan halaman khusus mitra (beranda, belanja, riwayat).
 */
function jml(b, k) { return b.reduce(function (a, x) { return a + (+x[k] || 0); }, 0); }
function persenTeks(a, b) { return b ? (a / b * 100).toFixed(1).replace('.', ',') + '%' : '-'; }
function saklarHtml(nama, nyala, label) { return '<label class="saklar" title="' + esc(label || '') + '"><input type="checkbox" data-saklar="' + esc(nama) + '"' + (nyala ? ' checked' : '') + ' aria-label="' + esc(label || nama) + '"><span></span></label>'; }

// ================= PELANGGAN =================
halaman('pelanggan', {
  judul: 'Pelanggan', muat: function () { return [['pelanggan.list', {}]]; },
  render: function (c) {
    var s = c.hst; s.q = s.q || ''; s.saring = s.saring || 'semua';
    return Q('pelanggan.list', {}).then(function (daftar) {
      var piutang = jml(daftar, 'piutang'), repeat = daftar.filter(function (x) { return x.jumlah_order >= 2; }).length, dakwah = daftar.filter(function (x) { return x.terima_dakwah === 'Ya'; }).length;
      var saring = function () {
        var q = s.q.toLowerCase();
        return daftar.filter(function (x) {
          if (s.saring === 'piutang' && !x.piutang) return false;
          if (s.saring === 'repeat' && x.jumlah_order < 2) return false;
          if (s.saring === 'dakwah' && x.terima_dakwah !== 'Ya') return false;
          return !q || (x.nama + ' ' + x.hp + ' ' + x.kota).toLowerCase().indexOf(q) >= 0;
        });
      };
      var kolom = [
        { l: 'Pelanggan', k: 'nama', f: function (x) { return '<b>' + esc(x.nama) + '</b><span class="kecil redup">' + esc(x.hp) + '</span>'; } },
        { l: 'Kota', k: 'kota' },
        { l: 'Order', k: 'jumlah_order', kanan: true },
        { l: 'Total belanja', k: 'total_belanja', rp: true },
        { l: 'Piutang', k: 'piutang', rp: true, f: function (x) { return x.piutang ? '<b class="primer">' + rp(x.piutang) + '</b>' : '<span class="redup">-</span>'; } },
        { l: 'Order terakhir', k: 'terakhir_order', f: function (x) { return x.terakhir_order ? tgl(x.terakhir_order) : '-'; } },
        { l: 'Kiriman dakwah', k: 'terima_dakwah', f: function (x) { return saklarHtml(x.id, x.terima_dakwah === 'Ya', 'Terima kiriman dakwah'); } }
      ];
      Ekspor.daftar('pelanggan', function () { return { nama: 'pelanggan', judul: 'Data Pelanggan', kolom: [{ l: 'ID', k: 'id' }, { l: 'Nama', k: 'nama' }, { l: 'HP', k: 'hp' }, { l: 'Kota', k: 'kota' }, { l: 'Jumlah Order', k: 'jumlah_order' }, { l: 'Total Belanja', k: 'total_belanja', rp: true }, { l: 'Piutang', k: 'piutang', rp: true }, { l: 'Order Terakhir', k: 'terakhir_order' }, { l: 'Terima Dakwah', k: 'terima_dakwah' }], baris: saring() }; });
      c.el.innerHTML = KH('Pelanggan', 'Riwayat belanja, piutang, dan langganan kiriman dakwah setiap pelanggan.', Ekspor.tombol('pelanggan')) +
        '<div class="grid-kpi">' + kpi('Total pelanggan', angka(daftar.length), 'tercatat dari pesanan', 'users') + kpi('Pelanggan setia', angka(repeat), persenTeks(repeat, daftar.length) + ' belanja 2 kali atau lebih', 'heart') +
        kpi('Total piutang', rp(piutang), daftar.filter(function (x) { return x.piutang; }).length + ' pelanggan belum lunas', 'hand-coins') + kpi('Langganan dakwah', angka(dakwah), 'bersedia menerima kiriman WA', 'book-heart') + '</div>' +
        tabPil([['semua', 'Semua', daftar.length], ['piutang', 'Berpiutang', daftar.filter(function (x) { return x.piutang; }).length], ['repeat', 'Pelanggan setia', repeat], ['dakwah', 'Langganan dakwah', dakwah]], s.saring) +
        '<div class="bilah-alat"><label class="cari">' + ikon('search', 's') + '<input class="inp" id="pl-cari" placeholder="Cari nama, nomor WA, kota" value="' + esc(s.q) + '"></label><span class="spasi"></span><span class="kecil redup" id="pl-jml"></span></div><div id="pl-tabel"></div>';
      var tampil = function () { var b = saring(); $('#pl-jml', c.el).textContent = b.length + ' pelanggan'; $('#pl-tabel', c.el).innerHTML = tabel(kolom, b.slice(0, 300), { id: 'id', kosong: ['Belum ada pelanggan', 'Pelanggan tercatat otomatis dari pesanan web dan WhatsApp.', 'users'] }) + (b.length > 300 ? '<p class="kecil redup mt8">Menampilkan 300 dari ' + b.length + '. Persempit pencarian atau unduh Excel.</p>' : ''); };
      tampil();
      var ci = $('#pl-cari', c.el); ci.oninput = debounce(function () { s.q = ci.value; tampil(); }, 200);
      c.on('click', '[data-tab]', function (e, b) { s.saring = b.getAttribute('data-tab'); $$('.tab-pil button', c.el).forEach(function (x) { x.classList.toggle('aktif', x === b); }); tampil(); });
      c.on('change', '[data-saklar]', function (e, inp) { T('pelanggan.simpan', { id: inp.getAttribute('data-saklar'), terima_dakwah: inp.checked }).then(function () { toast(inp.checked ? 'Pelanggan berlangganan dakwah.' : 'Langganan dakwah dihentikan.'); }, function (er) { inp.checked = !inp.checked; galat(er); }); });
      c.on('click', 'tr[data-id]', function (e, tr) { if (!e.target.closest('.saklar')) bukaPelanggan(tr.getAttribute('data-id'), c); });
    });
  }
});
function bukaPelanggan(id, c) {
  Laci.buka({ judul: 'Pelanggan', siap: function (L) {
    var muat = function () {
      T('pelanggan.detail', { id: id }).then(function (d) {
        var p = d.pelanggan, ps = d.pesanan, sisa = ps.filter(function (x) { return x.status !== 'Batal'; }).reduce(function (a, x) { return a + Math.max(0, x.total - x.dibayar); }, 0);
        L.setJudul(p.nama);
        L.isi.innerHTML = '<div class="grid-kpi" style="grid-template-columns:repeat(3,1fr)">' + kpi('Order', angka(p.jumlah_order), '') + kpi('Total belanja', 'Rp ' + rpSingkat(p.total_belanja), '') + kpi('Piutang', sisa ? rp(sisa) : '-', '') + '</div>' +
          '<div class="blok"><h4>Data pelanggan</h4><div class="dl"><dt>Nomor WA</dt><dd><a href="' + waUrl(p.hp) + '" target="_blank" rel="noopener">' + esc(p.hp) + '</a></dd><dt>Kota</dt><dd>' + esc(p.kota || '-') + '</dd><dt>Alamat</dt><dd>' + esc(p.alamat || '-') + '</dd><dt>Pelanggan sejak</dt><dd>' + tgl(p.dibuat) + '</dd><dt>Kiriman dakwah</dt><dd>' + (p.terima_dakwah === 'Ya' ? lencana('Aktif') : '<span class="redup">Tidak</span>') + '</dd></div></div>' +
          '<div class="blok"><h4>Riwayat pesanan (' + ps.length + ')</h4>' + (ps.length ? ps.map(function (x) { return '<div class="baris antara kecil" style="padding:5px 0;border-top:1px dashed var(--garis)"><span><a href="#/pesanan?id=' + esc(x.id) + '"><b>' + esc(x.id) + '</b></a><span class="redup" style="display:block">' + tgl(x.tanggal) + '</span></span><span class="kanan">' + rp(x.total) + '<span style="display:block">' + lencana(x.status_bayar) + ' ' + lencana(x.status) + '</span></span></div>'; }).join('') : '<p class="kecil redup">Belum ada pesanan.</p>') + '</div>';
        L.setKaki('<button class="btn hantu kecil" data-a="ubah">' + ikon('pencil', 's') + ' Ubah</button><a class="btn sek kecil" href="' + waUrl(p.hp, "Assalamu'alaikum " + p.nama + ', ') + '" target="_blank" rel="noopener">' + ikon('message-circle', 's') + ' Chat WA</a>' + (sisa ? '<button class="btn kecil" data-a="ingatkan">' + ikon('bell', 's') + ' Ingatkan Pembayaran</button>' : ''));
        var u = $('[data-a=ubah]', L.el); u.onclick = function () { bukaForm({ judul: 'Ubah pelanggan', ukuran: 'sempit', data: { nama: p.nama, kota: p.kota, terima_dakwah: p.terima_dakwah === 'Ya' }, fields: [{ n: 'nama', l: 'Nama', wajib: true, penuh: true }, { n: 'kota', l: 'Kota', penuh: true }, { n: 'terima_dakwah', l: 'Bersedia menerima kiriman dakwah lewat WhatsApp', t: 'cek', penuh: true }], simpan: function (f) { f.id = p.id; return T('pelanggan.simpan', f).then(function () { toast('Data pelanggan tersimpan.'); muat(); Router.tampilkan({ diam: true }); }); } }); };
        var ig = $('[data-a=ingatkan]', L.el); if (ig) ig.onclick = function () {
          tombolMuat(ig, T('pelanggan.ingatkan', { hp: p.hp })).then(function (r) {
            if (r.dikirim) toast(r.dikirim + ' pengingat masuk antrean WhatsApp.');
            else { toast('Notifikasi WA otomatis nonaktif. Membuka WhatsApp untuk kirim manual.', 'info'); window.open(waUrl(p.hp, "Assalamu'alaikum " + p.nama + ',\nMengingatkan sisa pembayaran pesanan di ' + ((BOOT.toko || {}).nama || "Thafana Syar'i") + ' sebesar ' + rp(sisa) + '. Jazakillahu khairan.'), '_blank'); }
          }, galat);
        };
      }, function (e) { L.isi.innerHTML = kosong('Gagal memuat', e.message, 'circle-alert'); });
    };
    muat();
  } });
}

// ================= MITRA & KOMISI =================
halaman('mitra', {
  judul: 'Mitra & Komisi', muat: function () { return [['mitra.list', {}]]; },
  render: function (c) {
    var s = c.hst, owner = adalah('OWNER'), keu = adalah('OWNER', 'KEUANGAN'), adm = adalah('OWNER', 'ADMIN');
    return Q('mitra.list', {}).then(function (daftar) {
      var tunggu = daftar.filter(function (m) { return m.status === 'Menunggu'; }), res = daftar.filter(function (m) { return m.tipe === 'Reseller' && m.status !== 'Menunggu'; }), mkt = daftar.filter(function (m) { return m.tipe === 'Marketer' && m.status !== 'Menunggu'; });
      s.tab = s.tab || (tunggu.length ? 'pendaftar' : 'reseller');
      var tabs = [['pendaftar', 'Pendaftar', tunggu.length], ['reseller', 'Reseller', res.length], ['marketer', 'Marketer', mkt.length], ['komisi', 'Komisi']];
      if (keu) tabs.push(['pencairan', 'Pencairan']);
      tabs.push(['skema', 'Skema Level']); if (adm) tabs.push(['materi', 'Materi Promosi']);
      var aktifM = daftar.filter(function (m) { return m.status === 'Aktif'; });
      c.el.innerHTML = KH('Mitra & Komisi', 'Kelola reseller dan marketer, level, komisi, pencairan, dan materi promosi.', '<span id="mt-kanan"></span>') +
        '<div class="grid-kpi">' + kpi('Mitra aktif', angka(aktifM.length), res.filter(function (m) { return m.status === 'Aktif'; }).length + ' reseller · ' + mkt.filter(function (m) { return m.status === 'Aktif'; }).length + ' marketer', 'handshake') +
        kpi('Omzet mitra bulan ini', rp(jml(daftar, 'omzet_bulan')), 'dari pesanan reseller & referral', 'trending-up') + kpi('Komisi siap cair', rp(jml(daftar, 'siap_cair')), rp(jml(daftar, 'tertahan')) + ' masih tertahan', 'coins') +
        kpi('Pendaftar baru', angka(tunggu.length), tunggu.length ? '<span class="turun">menunggu persetujuan</span>' : 'tidak ada antrean', 'user-plus') + '</div>' +
        tabPil(tabs, s.tab) + '<div id="mt-isi">' + kerangka('tabel') + '</div>';
      var isi = $('#mt-isi', c.el), kanan = $('#mt-kanan', c.el);
      c.on('click', '[data-tab]', function (e, b) { s.tab = b.getAttribute('data-tab'); c.muatUlang(); });
      var kolomMitra = [
        { l: 'Mitra', k: 'nama', f: function (m) { return '<b>' + esc(m.nama) + '</b><span class="kecil redup">' + esc(m.hp) + ' · ' + esc(m.kota || '-') + '</span>'; } },
        { l: 'Kode', k: 'kode', f: function (m) { return m.kode ? '<span class="lencana l-primer">' + esc(m.kode) + '</span>' : '-'; } },
        { l: 'Level', k: 'level', f: function (m) { return lencana(m.level); } },
        { l: 'Omzet bulan ini', k: 'omzet_bulan', rp: true },
        { l: 'Tertahan', k: 'tertahan', rp: true }, { l: 'Siap cair', k: 'siap_cair', rp: true, f: function (m) { return m.siap_cair ? '<b class="primer">' + rp(m.siap_cair) + '</b>' : '-'; } },
        { l: 'Status', k: 'status', f: function (m) { return lencana(m.status); } }
      ];
      if (s.tab === 'pendaftar') {
        isi.innerHTML = tabel([
          { l: 'Pendaftar', k: 'nama', f: function (m) { return '<b>' + esc(m.nama) + '</b><span class="kecil redup">' + esc(m.email || '-') + '</span>'; } },
          { l: 'Tipe', k: 'tipe', f: function (m) { return '<span class="lencana">' + esc(m.tipe) + '</span>'; } },
          { l: 'WhatsApp', k: 'hp' }, { l: 'Kota', k: 'kota' }, { l: 'Rekening', k: 'rekening' },
          { l: 'Mendaftar', k: 'dibuat', f: function (m) { return tgl(m.dibuat, true); } },
          { l: '', k: 'id', f: function (m) { return owner ? '<button class="btn kecil" data-setujui="' + esc(m.id) + '">' + ikon('user-check', 's') + ' Setujui</button> <button class="btn hantu kecil" data-tolak="' + esc(m.id) + '">Tolak</button>' : '<span class="kecil redup">Menunggu Pemilik</span>'; } }
        ], tunggu, { kosong: ['Tidak ada pendaftar baru', 'Calon mitra mendaftar dari halaman Program Mitra di toko.', 'user-plus'] });
        c.on('click', '[data-setujui]', function (e, b) { setujuiMitra(daftar.filter(function (m) { return m.id === b.getAttribute('data-setujui'); })[0], c); });
        c.on('click', '[data-tolak]', function (e, b) { konfirmasi('Tolak pendaftar ini?', 'Status pendaftar menjadi Ditolak. Tindakan ini tidak mengirim pesan otomatis.', 'Tolak', true).then(function (ya) { if (ya) T('mitra.simpan', { id: b.getAttribute('data-tolak'), status: 'Ditolak' }).then(function () { toast('Pendaftar ditolak.'); c.muatUlang(); setelahTulisPanel(); }, galat); }); });
      } else if (s.tab === 'reseller' || s.tab === 'marketer') {
        var b = s.tab === 'reseller' ? res : mkt;
        Ekspor.daftar('mitra', function () { return { nama: s.tab, judul: 'Daftar ' + (s.tab === 'reseller' ? 'Reseller' : 'Marketer'), kolom: [{ l: 'ID', k: 'id' }, { l: 'Nama', k: 'nama' }, { l: 'HP', k: 'hp' }, { l: 'Kota', k: 'kota' }, { l: 'Kode', k: 'kode' }, { l: 'Level', k: 'level' }, { l: 'Rekening', k: 'rekening' }, { l: 'Omzet Bulan Ini', k: 'omzet_bulan', rp: true }, { l: 'Tertahan', k: 'tertahan', rp: true }, { l: 'Siap Cair', k: 'siap_cair', rp: true }, { l: 'Dicairkan', k: 'dicairkan', rp: true }, { l: 'Status', k: 'status' }], baris: b }; });
        kanan.innerHTML = Ekspor.tombol('mitra');
        isi.innerHTML = tabel(kolomMitra, b, { id: 'id', kosong: ['Belum ada ' + s.tab, 'Setujui pendaftar untuk menambah mitra.', 'handshake'] });
        c.on('click', 'tr[data-id]', function (e, tr) { bukaMitra(daftar.filter(function (m) { return m.id === tr.getAttribute('data-id'); })[0], c); });
      } else if (s.tab === 'komisi') {
        s.ks = s.ks || '';
        Q('komisi.list', {}).then(function (kom) {
          if (c.basi()) return;
          var b = kom.filter(function (k) { return !s.ks || k.status === s.ks; });
          var kol = [{ l: 'Tanggal', k: 'dibuat', f: function (k) { return tgl(k.dibuat); } }, { l: 'Mitra', k: 'nama', f: function (k) { return esc(k.nama) + '<span class="kecil redup">' + esc(k.tipe) + '</span>'; } }, { l: 'Pesanan', k: 'pesanan_id', f: function (k) { return '<a href="#/pesanan?id=' + esc(k.pesanan_id) + '">' + esc(k.pesanan_id) + '</a>'; } }, { l: 'Dasar', k: 'dasar', rp: true }, { l: 'Aturan', k: 'persen', f: function (k) { return '<span class="kecil">' + esc(ringkasAturan(k.rincian) || (k.persen + '%')) + '</span>'; } }, { l: 'Komisi', k: 'nominal', rp: true, f: function (k) { return '<b>' + rp(k.nominal) + '</b>'; } }, { l: 'Status', k: 'status', f: function (k) { return lencana(k.status); } }];
          Ekspor.daftar('komisi', function () { return { nama: 'komisi-mitra', judul: 'Komisi Mitra' + (s.ks ? ' (' + s.ks + ')' : ''), kolom: [{ l: 'Tanggal', k: 'dibuat' }, { l: 'Mitra', k: 'nama' }, { l: 'Tipe', k: 'tipe' }, { l: 'Pesanan', k: 'pesanan_id' }, { l: 'Dasar', k: 'dasar', rp: true }, { l: 'Persen', k: 'persen' }, { l: 'Komisi', k: 'nominal', rp: true }, { l: 'Status', k: 'status' }, { l: 'Pencairan', k: 'pencairan_id' }], baris: b }; });
          kanan.innerHTML = Ekspor.tombol('komisi');
          isi.innerHTML = '<div class="kartu mb16 kecil redup">' + ikon('info', 's') + ' Komisi <b>Tertahan</b> sampai pesanan selesai diterima pelanggan, lalu otomatis menjadi <b>Siap Cair</b>. Komisi batal bila pesanan dibatalkan atau diretur refund.</div>' +
            '<div class="bilah-alat"><select class="inp" id="ks"><option value="">Semua status</option>' + ['Tertahan', 'Siap Cair', 'Dicairkan', 'Batal'].map(function (x) { return '<option' + (s.ks === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select><span class="spasi"></span><span class="kecil redup">Total ' + rp(jml(b, 'nominal')) + '</span></div>' +
            tabel(kol, b, { kosong: ['Belum ada komisi', 'Komisi tercatat otomatis dari pesanan reseller dan referral marketer.', 'coins'] });
          $('#ks', isi).onchange = function (e) { s.ks = e.target.value; c.muatUlang(); };
        }, function (e) { isi.innerHTML = kosong('Gagal memuat', e.message, 'circle-alert'); });
      } else if (s.tab === 'pencairan') {
        Q('pencairan.list', {}).then(function (d) {
          if (c.basi()) return;
          isi.innerHTML = '<div class="kartu mb16"><div class="kartu-kepala"><div><h3 class="judul-kartu">Siap dicairkan</h3><div class="sub-kartu">Minimal pencairan ' + rp(d.minimal) + '. Transfer ke rekening mitra, lalu catat di sini.</div></div></div>' +
            (d.kandidat.length ? '<div class="daftar-kecil">' + d.kandidat.map(function (k) { return '<div><span class="ik-bulat" style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--pink);color:var(--primer)">' + ikon('coins', 's') + '</span><span style="flex:1"><b>' + esc(k.nama) + '</b> <span class="lencana">' + esc(k.tipe) + '</span><span class="kecil redup" style="display:block">' + esc(k.rekening || 'Rekening belum diisi') + '</span></span><b>' + rp(k.saldo) + '</b>' + (k.layak && keu ? '<button class="btn kecil" data-cair="' + esc(k.mitra_id) + '">Cairkan</button>' : '<span class="kecil redup">Belum capai minimal</span>') + '</div>'; }).join('') + '</div>' : kosong('Belum ada saldo siap cair', 'Komisi siap cair setelah pesanan selesai.', 'coins')) + '</div>' +
            '<h3 class="mb8">Riwayat pencairan</h3>' + tabel([{ l: 'Tanggal', k: 'tanggal', f: function (x) { return tgl(x.tanggal) + '<span class="kecil redup">' + esc(x.id) + '</span>'; } }, { l: 'Mitra', k: 'nama' }, { l: 'Periode', k: 'periode' }, { l: 'Nominal', k: 'nominal', rp: true }, { l: 'Bukti', k: 'bukti_id', f: function (x) { return x.bukti_id ? '<button class="btn hantu kecil" data-bukti="' + esc(x.bukti_id) + '">Lihat</button>' : '-'; } }], d.riwayat, { kosong: ['Belum ada pencairan', '', 'history'] });
          c.on('click', '[data-bukti]', function (e, b) { lihatBukti(b.getAttribute('data-bukti'), 'Bukti transfer komisi'); });
          c.on('click', '[data-cair]', function (e, b) { var k = d.kandidat.filter(function (x) { return x.mitra_id === b.getAttribute('data-cair'); })[0]; cairkanKomisi(k, c); });
        }, function (e) { isi.innerHTML = kosong('Gagal memuat', e.message, 'circle-alert'); });
      } else if (s.tab === 'skema') {
        Q('skema.list', {}).then(function (sk) { if (!c.basi()) tampilSkema(isi, sk, owner, c); }, function (e) { isi.innerHTML = kosong('Gagal memuat', e.message, 'circle-alert'); });
      } else if (s.tab === 'materi') {
        Promise.all([Q('materi.list', {}), Q('produk.list', {})]).then(function (h) {
          if (c.basi()) return;
          var materi = h[0], produk = h[1];
          kanan.innerHTML = '<button class="btn kecil" id="b-materi">' + ikon('plus', 's') + ' Tambah Materi</button>';
          isi.innerHTML = materi.length ? '<div class="grid-materi">' + materi.map(function (x) { return '<div class="kartu kartu-materi" data-materi="' + esc(x.id) + '"><div class="foto">' + (x.gambar ? '<img src="' + esc(gambar(x.gambar, 500)) + '" alt="" loading="lazy">' : ikon('image', 'xl')) + '</div><div class="baris antara mt8"><b>' + esc(x.judul) + '</b>' + lencana(benarAktif(x.aktif) ? 'Aktif' : 'Nonaktif') + '</div><p class="kecil redup mt8" style="white-space:pre-line;max-height:4.5em;overflow:hidden">' + esc(x.caption) + '</p></div>'; }).join('') + '</div>' : '<div class="kartu">' + kosong('Belum ada materi promosi', 'Unggah foto katalog dan caption siap pakai untuk dibagikan mitra.', 'image') + '</div>';
          $('#b-materi', c.el).onclick = function () { formMateri(null, produk, c); };
          c.on('click', '[data-materi]', function (e, k) { formMateri(materi.filter(function (x) { return x.id === k.getAttribute('data-materi'); })[0], produk, c); });
        }, function (e) { isi.innerHTML = kosong('Gagal memuat', e.message, 'circle-alert'); });
      }
    });
  }
});
function setujuiMitra(m, c) {
  bukaForm({ judul: 'Setujui ' + m.nama, ukuran: 'sempit', label: 'Setujui & Buat Akun', info: '<p class="kecil redup">Akun panel mitra dibuat dengan email <b>' + esc(m.email || '-') + '</b>. Kode referral dipakai di tautan promosi dan checkout.</p>',
    data: { kode: String(m.nama || '').split(/\s+/)[0].toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8) },
    fields: [{ n: 'kode', l: 'Kode referral', penuh: true, bantu: 'Huruf dan angka tanpa spasi, mis. RINA atau SALSA2.' }],
    simpan: function (f) { return T('mitra.setujui', { id: m.id, kode: f.kode }).then(function (r) { c.muatUlang(); setelahTulisPanel(); if (r.sandi_awal) tampilSandi('Akun mitra dibuat', r.email, r.sandi_awal, 'Kode referral: ' + r.kode); else toast('Mitra disetujui dengan kode ' + r.kode + '.'); }); } });
}
function bukaMitra(m, c) {
  Laci.buka({ judul: m.nama, lencana: lencana(m.level), siap: function (L) {
    var owner = adalah('OWNER');
    L.isi.innerHTML = '<div class="baris wrap mb16"><span class="lencana">' + esc(m.tipe) + '</span>' + lencana(m.status) + (m.kode ? '<span class="lencana l-primer">Kode ' + esc(m.kode) + '</span>' : '') + '</div>' +
      '<div class="grid-kpi" style="grid-template-columns:repeat(3,1fr)">' + kpi('Omzet bulan ini', 'Rp ' + rpSingkat(m.omzet_bulan), '') + kpi('Siap cair', 'Rp ' + rpSingkat(m.siap_cair), '') + kpi('Sudah dicairkan', 'Rp ' + rpSingkat(m.dicairkan), '') + '</div>' +
      '<div class="blok"><h4>Data mitra</h4><div class="dl"><dt>WhatsApp</dt><dd><a href="' + waUrl(m.hp) + '" target="_blank" rel="noopener">' + esc(m.hp) + '</a></dd><dt>Email akun</dt><dd>' + esc(m.email || '-') + '</dd><dt>Kota</dt><dd>' + esc(m.kota || '-') + '</dd><dt>Rekening</dt><dd>' + esc(m.rekening || '-') + '</dd><dt>Bergabung</dt><dd>' + tgl(m.dibuat) + '</dd><dt>Komisi tertahan</dt><dd>' + rp(m.tertahan) + '</dd></div></div>' +
      (m.kode ? '<div class="blok"><h4>Tautan referral</h4><div class="kode-ref"><span style="flex:1">' + esc(urlToko() + '?ref=' + m.kode) + '</span><button class="btn hantu ikon kecil" data-salin aria-label="Salin">' + ikon('copy', 's') + '</button></div></div>' : '') +
      '<div class="blok"><h4>Komisi terbaru</h4><div id="mk-kom">' + kerangka('tabel') + '</div></div>';
    var sl = $('[data-salin]', L.el); if (sl) sl.onclick = function () { salin(urlToko() + '?ref=' + m.kode, 'Tautan referral'); };
    T('komisi.list', { mitra_id: m.id }).then(function (k) { $('#mk-kom', L.el).innerHTML = k.length ? k.slice(0, 15).map(function (x) { return '<div class="baris antara kecil" style="padding:4px 0;border-top:1px dashed var(--garis)"><span>' + tgl(x.dibuat) + ' · ' + esc(x.pesanan_id) + '</span><span><b>' + rp(x.nominal) + '</b> ' + lencana(x.status) + '</span></div>'; }).join('') : '<p class="kecil redup">Belum ada komisi.</p>'; }, function () { $('#mk-kom', L.el).innerHTML = ''; });
    if (owner) {
      L.setKaki('<a class="btn hantu kecil" href="' + waUrl(m.hp, "Assalamu'alaikum " + m.nama + ', ') + '" target="_blank" rel="noopener">' + ikon('message-circle', 's') + ' Chat WA</a><button class="btn sek kecil" data-a="ubah">' + ikon('pencil', 's') + ' Ubah Data & Level</button>');
      $('[data-a=ubah]', L.el).onclick = function () {
        Q('skema.list', {}).then(function (sk) {
          var level = sk.filter(function (x) { return x.tipe === m.tipe; }).map(function (x) { return x.level; });
          bukaForm({ judul: 'Ubah ' + m.nama, data: m, fields: [{ n: 'nama', l: 'Nama', wajib: true }, { n: 'hp', l: 'WhatsApp', t: 'hp' }, { n: 'kota', l: 'Kota' }, { n: 'rekening', l: 'Rekening', ph: 'Bank, nomor, atas nama' }, { n: 'level', l: 'Level', t: 'select', opsi: level.length ? level : ['Bronze', 'Silver', 'Gold'], bantu: 'Level naik otomatis tiap awal bulan sesuai omzet. Ubah manual bila perlu.' }, { n: 'status', l: 'Status', t: 'select', opsi: ['Aktif', 'Nonaktif'], bantu: 'Nonaktif menutup akses panel mitra.' }],
            simpan: function (f) { f.id = m.id; return T('mitra.simpan', f).then(function () { toast('Data mitra tersimpan.'); L.tutup(); c.muatUlang(); }); } });
        });
      };
    } else L.setKaki('<a class="btn sek kecil" href="' + waUrl(m.hp, "Assalamu'alaikum " + m.nama + ', ') + '" target="_blank" rel="noopener">' + ikon('message-circle', 's') + ' Chat WA</a>');
  } });
}
function cairkanKomisi(k, c) {
  var bukti = '';
  bukaForm({ judul: 'Cairkan komisi ' + k.nama, ukuran: 'sempit', label: 'Catat Pencairan',
    info: '<div class="blok"><div class="dl"><dt>Saldo siap cair</dt><dd><b class="primer">' + rp(k.saldo) + '</b></dd><dt>Rekening</dt><dd>' + esc(k.rekening || '-') + '</dd></div></div><p class="kecil redup">Seluruh komisi Siap Cair milik mitra ini akan ditandai Dicairkan. Mitra mendapat notifikasi WA bila aktif.</p>',
    data: { periode: BLN_PANJANG[new Date().getMonth()] + ' ' + new Date().getFullYear() },
    fields: [{ n: 'periode', l: 'Periode', penuh: true }, { t: 'html', html: '<div class="fld"><label>Bukti transfer (opsional)</label><div class="baris"><button type="button" class="btn sek kecil" id="ck-pilih">' + ikon('upload', 's') + ' Pilih foto</button><span class="kecil redup" id="ck-nama">Belum ada file</span></div></div>' }],
    siap: function (m) { $('#ck-pilih', m.el).onclick = function () { pilihGambar().then(function (u) { bukti = u; $('#ck-nama', m.el).textContent = 'Foto siap diunggah'; }, galat); }; },
    simpan: function (f) { return T('pencairan.buat', { mitra_id: k.mitra_id, periode: f.periode, data_url: bukti || undefined }, { batasMs: 90000 }).then(function () { toast('Pencairan ' + rp(k.saldo) + ' untuk ' + k.nama + ' tercatat.'); c.muatUlang(); }); } });
}
function tampilSkema(isi, sk, owner, c) {
  var baris = sk.map(function (x) { return Object.assign({}, x); });
  var gambarSkema = function () {
    isi.innerHTML = '<div class="kartu mb16 kecil redup">' + ikon('info', 's') + ' Reseller mendapat <b>diskon</b> dari harga jual saat belanja. Marketer mendapat <b>komisi</b> dari pesanan lewat kode referral. Level ditentukan omzet bulan berjalan.</div>' +
      ['Reseller', 'Marketer'].map(function (tipe) {
        var b = baris.filter(function (x) { return x.tipe === tipe; });
        return '<div class="kartu mb16"><h3 class="judul-kartu">' + tipe + '</h3><div class="tabel-wrap"><table class="tabel matriks-varian"><thead><tr><th>Level</th><th class="kanan">Min. omzet / bulan</th><th class="kanan">Diskon %</th><th class="kanan">Komisi %</th><th class="kanan">Bonus target</th><th class="kanan">Urut</th></tr></thead><tbody>' +
          b.map(function (x) { var i = baris.indexOf(x), inp = function (k, rpk) { return owner ? '<input class="inp kanan" data-sk="' + i + '" data-k="' + k + '" inputmode="numeric"' + (rpk ? ' data-rp' : '') + ' value="' + (rpk ? angka(x[k]) : (x[k] || 0)) + '">' : (rpk ? rp(x[k]) : (x[k] || 0)); };
            return '<tr><td>' + (owner ? '<input class="inp" data-sk="' + i + '" data-k="level" value="' + esc(x.level) + '"' + (x.id ? ' readonly' : '') + '>' : lencana(x.level)) + '</td><td class="kanan">' + inp('min_omzet', 1) + '</td><td class="kanan">' + inp('diskon_persen') + '</td><td class="kanan">' + inp('komisi_persen') + '</td><td class="kanan">' + inp('bonus_target', 1) + '</td><td class="kanan">' + inp('urut') + '</td></tr>'; }).join('') +
          '</tbody></table></div>' + (owner ? '<button class="btn hantu kecil mt8" data-tambah="' + tipe + '">' + ikon('plus', 's') + ' Tambah level</button>' : '') + '</div>';
      }).join('') + (owner ? '<div class="baris"><span class="spasi"></span><button class="btn" id="sk-simpan">' + ikon('save', 's') + ' Simpan Skema</button></div>' : '');
    if (!owner) return;
    $$('[data-tambah]', isi).forEach(function (b) { b.onclick = function () { baris.push({ tipe: b.getAttribute('data-tambah'), level: '', min_omzet: 0, diskon_persen: 0, komisi_persen: 0, bonus_target: 0, urut: baris.length + 1 }); gambarSkema(); }; });
    isi.oninput = function (e) { var x = e.target, i = x.getAttribute('data-sk'); if (i == null) return; var k = x.getAttribute('data-k'); baris[i][k] = k === 'level' ? x.value.trim() : +String(x.value).replace(x.hasAttribute('data-rp') ? /\D/g : /[^\d.]/g, '') || 0; };
    $('#sk-simpan', isi).onclick = function () {
      var kirim = baris.filter(function (x) { return x.level; });
      tombolMuat(this, T('skema.simpan', { baris: kirim })).then(function () { toast('Skema level tersimpan.'); c.muatUlang(); }, galat);
    };
  };
  gambarSkema();
}
function formMateri(x, produk, c) {
  x = x || { aktif: 'Ya' }; var foto = x.gambar || '';
  bukaForm({ judul: x.id ? 'Ubah materi' : 'Tambah materi promosi', data: Object.assign({}, x, { aktif: benarAktif(x.aktif) }), fields: [
    { n: 'judul', l: 'Judul', wajib: true, penuh: true, ph: 'Mis. Katalog Gamis Aisyah Batch 3' },
    { n: 'produk_id', l: 'Produk terkait', t: 'select', kosong: 'Tidak ada', opsi: produk.map(function (p) { return [p.id, p.nama]; }) },
    { n: 'aktif', l: 'Tampil di beranda mitra', t: 'cek' },
    { n: 'caption', l: 'Caption siap salin', t: 'textarea', penuh: true, baris: 6, ph: 'Teks promosi untuk status WA / Instagram. Mitra menambahkan tautan referral sendiri.' },
    { t: 'html', html: '<div class="fld"><label>Gambar</label><div class="baris"><button type="button" class="btn sek kecil" id="mt-foto">' + ikon('upload', 's') + ' Unggah gambar</button><span class="kecil redup" id="mt-status">' + (foto ? 'Gambar terpasang' : 'Belum ada gambar') + '</span></div>' + '<img id="mt-prev" alt="" style="max-width:180px;border-radius:12px;margin-top:8px;' + (foto ? '' : 'display:none') + '" src="' + esc(gambar(foto, 400)) + '"></div>' }
  ], siap: function (m) { $('#mt-foto', m.el).onclick = function () { unggahGambar('materi', 'materi').then(function (id) { foto = id; $('#mt-status', m.el).textContent = 'Gambar terunggah'; var im = $('#mt-prev', m.el); im.src = gambar(id, 400); im.style.display = ''; }, galat); }; },
    simpan: function (d) { d.id = x.id || ''; d.gambar = foto; return T('materi.simpan', d).then(function () { toast('Materi promosi tersimpan.'); c.muatUlang(); }); } });
}

// ================= PENGELUARAN & VOUCHER =================
halaman('keuangan', {
  judul: 'Pengeluaran & Voucher', muat: function () { return [['pengeluaran.list', {}], ['voucher.list', {}]]; },
  render: function (c) {
    var s = c.hst; s.tab = s.tab || 'pengeluaran'; s.dari = s.dari || hariIniStr().slice(0, 8) + '01'; s.sampai = s.sampai || hariIniStr();
    var tulis = adalah('OWNER', 'KEUANGAN');
    c.el.innerHTML = KH('Pengeluaran & Voucher', 'Catat biaya operasional (dibebankan ke batch bila perlu) dan kelola kode voucher diskon.', '<span id="kv-kanan"></span>') +
      tabPil([['pengeluaran', 'Pengeluaran'], ['voucher', 'Voucher Diskon']], s.tab) + '<div id="kv-isi"></div>';
    c.on('click', '[data-tab]', function (e, b) { s.tab = b.getAttribute('data-tab'); c.muatUlang(); });
    var isi = $('#kv-isi', c.el), kanan = $('#kv-kanan', c.el);
    if (s.tab === 'voucher') return Q('voucher.list', {}).then(function (v) {
      kanan.innerHTML = tulis ? '<button class="btn kecil" id="b-vc">' + ikon('plus', 's') + ' Buat Voucher</button>' : '';
      isi.innerHTML = tabel([
        { l: 'Kode', k: 'id', f: function (x) { return '<span class="lencana l-primer" style="font-size:13px">' + esc(x.id) + '</span>'; } },
        { l: 'Diskon', k: 'nilai', f: function (x) { return '<b>' + (x.jenis === 'Persen' ? x.nilai + '%' : rp(x.nilai)) + '</b>'; } },
        { l: 'Min. belanja', k: 'min_belanja', rp: true },
        { l: 'Terpakai', k: 'terpakai', kanan: true, f: function (x) { return x.terpakai + ' / ' + (+x.kuota ? x.kuota : '∞'); } },
        { l: 'Berlaku sampai', k: 'berlaku_sampai', f: function (x) { var habis = x.berlaku_sampai && String(x.berlaku_sampai).slice(0, 10) < hariIniStr(); return x.berlaku_sampai ? tgl(x.berlaku_sampai) + (habis ? ' <span class="lencana l-batal">Kedaluwarsa</span>' : '') : 'Tanpa batas'; } },
        { l: 'Status', k: 'aktif', f: function (x) { return lencana(benarAktif(x.aktif) ? 'Aktif' : 'Nonaktif'); } }
      ], v, { id: 'id', kosong: ['Belum ada voucher', 'Buat kode diskon untuk promo, misalnya THAFANA10.', 'ticket'] });
      var form = function (x) {
        x = x || { jenis: 'Persen', aktif: 'Ya' };
        bukaForm({ judul: x.id ? 'Ubah voucher ' + x.id : 'Buat voucher', data: Object.assign({}, x, { aktif: benarAktif(x.aktif) }), fields: [
          { n: 'id', l: 'Kode voucher', wajib: true, attr: x.id ? ' readonly' : '', bantu: 'Huruf kapital dan angka, mis. RAMADHAN25.' }, { n: 'jenis', l: 'Jenis diskon', t: 'select', opsi: [['Persen', 'Persen (%)'], ['Nominal', 'Nominal (Rp)']] },
          { n: 'nilai', l: 'Nilai diskon', t: 'num', wajib: true, bantu: 'Angka persen atau rupiah sesuai jenis.' }, { n: 'min_belanja', l: 'Minimal belanja', t: 'rp' },
          { n: 'kuota', l: 'Kuota pemakaian', t: 'num', bantu: '0 = tanpa batas.' }, { n: 'berlaku_sampai', l: 'Berlaku sampai', t: 'date' },
          { n: 'aktif', l: 'Voucher aktif', t: 'cek', penuh: true }
        ], simpan: function (d) { return T('voucher.simpan', d).then(function (r) { toast('Voucher ' + r.id + ' tersimpan.'); c.muatUlang(); }); } });
      };
      var b = $('#b-vc', c.el); if (b) b.onclick = function () { form(null); };
      if (tulis) c.on('click', 'tr[data-id]', function (e, tr) { form(v.filter(function (x) { return x.id === tr.getAttribute('data-id'); })[0]); });
    });
    return Promise.all([Q('pengeluaran.list', { dari: s.dari, sampai: s.sampai }), Q('batch.list', {}).catch(function () { return []; })]).then(function (h) {
      var e = h[0], batches = h[1], total = jml(e, 'nominal'), perKat = {};
      e.forEach(function (x) { perKat[x.kategori] = (perKat[x.kategori] || 0) + (+x.nominal || 0); });
      Ekspor.daftar('pengeluaran', function () { return { nama: 'pengeluaran', judul: 'Pengeluaran ' + tgl(s.dari) + ' – ' + tgl(s.sampai), sub: 'Total ' + rp(total), kolom: [{ l: 'Tanggal', k: 'tanggal' }, { l: 'ID', k: 'id' }, { l: 'Kategori', k: 'kategori' }, { l: 'Batch', k: 'batch_id' }, { l: 'Keterangan', k: 'keterangan' }, { l: 'Nominal', k: 'nominal', rp: true }], baris: e }; });
      kanan.innerHTML = Ekspor.tombol('pengeluaran') + (tulis ? '<button class="btn kecil" id="b-exp">' + ikon('plus', 's') + ' Catat Pengeluaran</button>' : '');
      isi.innerHTML = '<div class="bilah-alat"><label class="lbl">Periode</label><input class="inp" type="date" id="kv-dari" value="' + s.dari + '"><span>s.d.</span><input class="inp" type="date" id="kv-sampai" value="' + s.sampai + '"></div>' +
        '<div class="grid-dua"><div>' + tabel([
          { l: 'Tanggal', k: 'tanggal', f: function (x) { return tgl(x.tanggal) + '<span class="kecil redup">' + esc(x.id) + '</span>'; } },
          { l: 'Kategori', k: 'kategori', f: function (x) { return '<span class="lencana">' + esc(x.kategori) + '</span>'; } },
          { l: 'Batch', k: 'batch_id', f: function (x) { return x.batch_id ? esc(x.batch_id) : '<span class="redup">Umum</span>'; } },
          { l: 'Keterangan', k: 'keterangan' }, { l: 'Nominal', k: 'nominal', rp: true, f: function (x) { return '<b>' + rp(x.nominal) + '</b>'; } }
        ], e, { id: 'id', kosong: ['Belum ada pengeluaran', 'Catat biaya packing, iklan, ongkir produsen, dan operasional di sini.', 'wallet'] }) + '</div>' +
        '<div class="kartu"><h3 class="judul-kartu">Per kategori</h3><div class="sub-kartu">Total ' + rp(total) + '</div><div id="g-kat"></div></div></div>';
      var ganti = function () { s.dari = $('#kv-dari', c.el).value; s.sampai = $('#kv-sampai', c.el).value; c.muatUlang(); };
      $('#kv-dari', c.el).onchange = ganti; $('#kv-sampai', c.el).onchange = ganti;
      c.gambar = function () { var g = $('#g-kat', c.el); if (!g) return; var k = Object.keys(perKat).sort(function (a, b) { return perKat[b] - perKat[a]; }); if (!k.length) g.innerHTML = '<p class="kecil redup">Belum ada data.</p>'; else Grafik.hbar(g, { baris: k.map(function (x) { return { label: x, nilai: perKat[x] }; }), format: rpSingkat }); };
      var form = function (x) {
        x = x || { tanggal: hariIniStr() };
        bukaForm({ judul: x.id ? 'Ubah pengeluaran' : 'Catat pengeluaran', data: x, fields: [
          { n: 'tanggal', l: 'Tanggal', t: 'date', wajib: true }, { n: 'kategori', l: 'Kategori', t: 'select', wajib: true, opsi: (BOOT.toko && BOOT.toko.kategori_biaya) || ['Lainnya'] },
          { n: 'nominal', l: 'Nominal', t: 'rp', wajib: true }, { n: 'batch_id', l: 'Bebankan ke batch', t: 'select', kosong: 'Umum (tidak per batch)', opsi: batches.map(function (b) { return [b.id, b.id + ' · ' + b.nama]; }), bantu: 'Masuk perhitungan laba per batch.' },
          { n: 'keterangan', l: 'Keterangan', t: 'textarea', penuh: true, baris: 2 }
        ], bawah: x.id ? '<div class="mt16"><button class="btn bahaya-garis kecil" id="exp-hapus">' + ikon('trash-2', 's') + ' Hapus</button></div>' : '',
          siap: function (m) { var hb = $('#exp-hapus', m.el); if (hb) hb.onclick = function () { konfirmasi('Hapus pengeluaran ini?', x.kategori + ' ' + rp(x.nominal) + ' pada ' + tgl(x.tanggal) + '.', 'Hapus', true).then(function (ya) { if (ya) T('pengeluaran.hapus', { id: x.id }).then(function () { m.tutup(); toast('Pengeluaran dihapus.'); c.muatUlang(); }, galat); }); }; },
          simpan: function (d) { if (d.nominal <= 0) return Promise.reject({ message: 'Nominal harus lebih dari 0.', fields: ['nominal'] }); d.id = x.id || ''; return T('pengeluaran.simpan', d).then(function () { toast('Pengeluaran tercatat.'); c.muatUlang(); }); } });
      };
      var b = $('#b-exp', c.el); if (b) b.onclick = function () { form(null); };
      if (tulis) c.on('click', 'tr[data-id]', function (ev, tr) { form(e.filter(function (x) { return x.id === tr.getAttribute('data-id'); })[0]); });
    });
  },
  setelah: function (c) { if (c.gambar) c.gambar(); }
});

// ================= LAPORAN =================
function lblPeriode(v, satuan) { return satuan === 'bulan' || /^\d{4}-\d{2}$/.test(v) ? BULAN_ID(v) : tglPendek(v); }
function agregat(baris, kunci, nilai) { var m = {}; baris.forEach(function (x) { m[x[kunci]] = (m[x[kunci]] || 0) + (+x[nilai] || 0); }); return Object.keys(m).map(function (k) { return { label: k, nilai: m[k] }; }).sort(function (a, b) { return b.nilai - a.nilai; }); }
var LAPORAN = {
  omzet: { label: 'Omzet & Laba Kotor', ikon: 'trending-up', desk: 'Penjualan bersih (tanpa ongkir), HPP, dan laba kotor per periode.', periode: true,
    kolom: function (d) { return [{ l: d.satuan === 'bulan' ? 'Bulan' : 'Tanggal', k: 'periode', f: function (x) { return lblPeriode(x.periode, d.satuan); } }, { l: 'Pesanan', k: 'pesanan', kanan: true }, { l: 'Omzet', k: 'omzet', rp: true }, { l: 'HPP', k: 'hpp', rp: true }, { l: 'Laba Kotor', k: 'laba_kotor', rp: true }, { l: 'Margin', x: function (x) { return persenTeks(x.laba_kotor, x.omzet); }, f: function (x) { return persenTeks(x.laba_kotor, x.omzet); }, kanan: true }]; },
    ringkas: function (b) { var o = jml(b, 'omzet'), l = jml(b, 'laba_kotor'); return [['Total omzet', rp(o)], ['Jumlah pesanan', angka(jml(b, 'pesanan'))], ['Laba kotor', rp(l)], ['Margin kotor', persenTeks(l, o)]]; },
    grafik: function (el, d) { Grafik.garis(el, { label: d.baris.map(function (x) { return lblPeriode(x.periode, d.satuan); }), seri: [{ nama: 'Omzet', data: d.baris.map(function (x) { return x.omzet; }) }, { nama: 'Laba kotor', data: d.baris.map(function (x) { return x.laba_kotor; }) }], format: rp }); } },
  labarugi: { label: 'Laba Rugi Bulanan', ikon: 'scroll-text', desk: 'Penjualan dikurangi HPP, komisi mitra, dan pengeluaran operasional.', periode: true,
    kolom: function () { return [{ l: 'Bulan', k: 'bulan', f: function (x) { return BULAN_ID(x.bulan); } }, { l: 'Penjualan', k: 'penjualan', rp: true }, { l: 'HPP', k: 'hpp', rp: true }, { l: 'Laba Kotor', k: 'laba_kotor', rp: true }, { l: 'Komisi', k: 'komisi', rp: true }, { l: 'Pengeluaran', k: 'pengeluaran', rp: true }, { l: 'Laba Bersih', k: 'laba_bersih', rp: true, f: function (x) { return '<b class="' + (x.laba_bersih < 0 ? 'turun' : '') + '">' + rp(x.laba_bersih) + '</b>'; } }]; },
    ringkas: function (b) { var p = jml(b, 'penjualan'), lb = jml(b, 'laba_bersih'); return [['Penjualan', rp(p)], ['Laba kotor', rp(jml(b, 'laba_kotor'))], ['Laba bersih', rp(lb)], ['Margin bersih', persenTeks(lb, p)]]; },
    grafik: function (el, d) { Grafik.batang(el, { label: d.baris.map(function (x) { return BULAN_ID(x.bulan); }), seri: [{ nama: 'Penjualan', data: d.baris.map(function (x) { return x.penjualan; }) }, { nama: 'Total biaya (HPP + komisi + pengeluaran)', data: d.baris.map(function (x) { return x.hpp + x.komisi + x.pengeluaran; }) }], format: rp }); } },
  batch: { label: 'Laba per Batch PO', ikon: 'calendar-clock', desk: 'Jumlah terpesan, omzet, HPP, komisi, biaya, dan laba setiap batch.',
    kolom: function () { return [{ l: 'Batch', k: 'batch', f: function (x) { return '<b>' + esc(x.batch) + '</b><span class="kecil redup">' + esc(x.nama) + '</span>'; } }, { l: 'Status', k: 'status', f: function (x) { return lencana(x.status); } }, { l: 'Terpesan', k: 'qty', kanan: true, f: function (x) { return angka(x.qty) + ' pcs' + (x.moq ? '<span class="kecil redup">min. ' + x.moq + (x.tercapai ? ' ' + ikon('circle-check', 's') : '') + '</span>' : ''); } }, { l: 'Omzet', k: 'omzet', rp: true }, { l: 'HPP', k: 'hpp', rp: true }, { l: 'Komisi', k: 'komisi', rp: true }, { l: 'Biaya', k: 'biaya', rp: true }, { l: 'Laba', k: 'laba', rp: true, f: function (x) { return '<b class="' + (x.laba < 0 ? 'turun' : '') + '">' + rp(x.laba) + '</b>'; } }]; },
    ringkas: function (b) { return [['Jumlah batch', angka(b.length)], ['Total terpesan', angka(jml(b, 'qty')) + ' pcs'], ['Total omzet', rp(jml(b, 'omzet'))], ['Total laba', rp(jml(b, 'laba'))]]; },
    grafik: function (el, d) { var b = d.baris.slice(-8); Grafik.batang(el, { label: b.map(function (x) { return x.batch; }), seri: [{ nama: 'Omzet', data: b.map(function (x) { return x.omzet; }) }, { nama: 'Total biaya', data: b.map(function (x) { return x.hpp + x.komisi + x.biaya; }) }], format: rp }); } },
  aruskas: { label: 'Arus Kas Bulanan', ikon: 'banknote', desk: 'Uang masuk dari pelanggan dibanding pembayaran ke produsen, per bulan.',
    kolom: function () { return [{ l: 'Bulan', k: 'bulan', f: function (x) { return '<b>' + BULAN_ID(x.bulan) + '</b>'; } }, { l: 'Masuk', k: 'masuk', rp: true }, { l: 'Keluar', k: 'keluar', rp: true }, { l: 'Selisih', k: 'selisih', rp: true, f: function (x) { return '<b class="' + (x.selisih < 0 ? 'turun' : 'naik') + '">' + rp(x.selisih) + '</b>'; } }]; },
    ringkas: function (b) { return [['Total masuk', rp(jml(b, 'masuk'))], ['Total keluar', rp(jml(b, 'keluar'))], ['Selisih kas', rp(jml(b, 'selisih'))], ['Bulan defisit', b.filter(function (x) { return x.selisih < 0; }).length + ' bulan']]; },
    grafik: function (el, d) { var b = d.baris.slice(-12); Grafik.batang(el, { label: b.map(function (x) { return BULAN_ID(x.bulan); }), seri: [{ nama: 'Masuk dari pelanggan', data: b.map(function (x) { return x.masuk; }) }, { nama: 'Keluar ke produsen', data: b.map(function (x) { return x.keluar; }) }], format: rp }); } },
  kanal: { label: 'Penjualan per Kanal', ikon: 'chart-pie', desk: 'Perbandingan penjualan Web, WhatsApp, Reseller, dan Marketer per bulan.', periode: true,
    kolom: function () { return [{ l: 'Bulan', k: 'bulan', f: function (x) { return BULAN_ID(x.bulan); } }, { l: 'Web', k: 'Web', rp: true }, { l: 'WhatsApp', k: 'WA', rp: true }, { l: 'Reseller', k: 'Reseller', rp: true }, { l: 'Marketer', k: 'Marketer', rp: true }, { l: 'Total', x: function (x) { return x.Web + x.WA + x.Reseller + x.Marketer; }, f: function (x) { return '<b>' + rp(x.Web + x.WA + x.Reseller + x.Marketer) + '</b>'; }, rp: true }]; },
    ringkas: function (b) { var t = jml(b, 'Web') + jml(b, 'WA') + jml(b, 'Reseller') + jml(b, 'Marketer'); return [['Web', rp(jml(b, 'Web')) + ' · ' + persenTeks(jml(b, 'Web'), t)], ['WhatsApp', rp(jml(b, 'WA')) + ' · ' + persenTeks(jml(b, 'WA'), t)], ['Reseller', rp(jml(b, 'Reseller')) + ' · ' + persenTeks(jml(b, 'Reseller'), t)], ['Marketer', rp(jml(b, 'Marketer')) + ' · ' + persenTeks(jml(b, 'Marketer'), t)]]; },
    grafik: function (el, d) { Grafik.batang(el, { label: d.baris.map(function (x) { return BULAN_ID(x.bulan); }), seri: [{ nama: 'Web', data: d.baris.map(function (x) { return x.Web; }) }, { nama: 'WhatsApp', data: d.baris.map(function (x) { return x.WA; }) }, { nama: 'Reseller', data: d.baris.map(function (x) { return x.Reseller; }) }, { nama: 'Marketer', data: d.baris.map(function (x) { return x.Marketer; }) }], format: rp }); } },
  produk: { label: 'Produk Terlaris', ikon: 'shirt', desk: 'Jumlah terjual dan omzet per varian produk.', periode: true,
    kolom: function () { return [{ l: 'Produk', k: 'produk' }, { l: 'Varian', k: 'varian' }, { l: 'Terjual', k: 'qty', kanan: true, f: function (x) { return '<b>' + x.qty + '</b> pcs'; } }, { l: 'Omzet', k: 'omzet', rp: true }]; },
    ringkas: function (b) { var a = agregat(b, 'produk', 'qty'); return [['Total terjual', angka(jml(b, 'qty')) + ' pcs'], ['Omzet produk', rp(jml(b, 'omzet'))], ['Varian terjual', angka(b.length)], ['Terlaris', a[0] ? a[0].label : '-']]; },
    grafik: function (el, d) { Grafik.hbar(el, { baris: agregat(d.baris, 'produk', 'qty').slice(0, 10), format: function (v) { return angka(v) + ' pcs'; } }); } },
  mitra: { label: 'Kinerja Mitra', ikon: 'handshake', desk: 'Omzet dan komisi per reseller dan marketer.', periode: true,
    kolom: function () { return [{ l: 'Mitra', k: 'mitra', f: function (x) { return '<b>' + esc(x.mitra) + '</b><span class="kecil redup">' + esc(x.tipe || '') + ' · ' + esc(x.kota || '-') + '</span>'; } }, { l: 'Level', k: 'level', f: function (x) { return lencana(x.level); } }, { l: 'Pesanan', k: 'pesanan', kanan: true }, { l: 'Omzet', k: 'omzet', rp: true }, { l: 'Komisi', k: 'komisi', rp: true }]; },
    ringkas: function (b) { return [['Mitra berjualan', angka(b.length)], ['Omzet via mitra', rp(jml(b, 'omzet'))], ['Pesanan', angka(jml(b, 'pesanan'))], ['Komisi', rp(jml(b, 'komisi'))]]; },
    grafik: function (el, d) { Grafik.hbar(el, { baris: d.baris.slice(0, 10).map(function (x) { return { label: x.mitra, sub: (x.tipe || '') + ' · ' + (x.level || ''), nilai: x.omzet }; }), format: rpSingkat }); } },
  komisi: { label: 'Komisi Mitra', ikon: 'coins', desk: 'Rincian komisi per pesanan beserta statusnya.', periode: true,
    kolom: function () { return [{ l: 'Tanggal', k: 'tanggal', f: function (x) { return tgl(x.tanggal); } }, { l: 'Mitra', k: 'mitra' }, { l: 'Tipe', k: 'tipe' }, { l: 'Pesanan', k: 'pesanan' }, { l: 'Dasar', k: 'dasar', rp: true }, { l: '%', k: 'persen', kanan: true }, { l: 'Komisi', k: 'nominal', rp: true }, { l: 'Status', k: 'status', f: function (x) { return lencana(x.status); } }]; },
    ringkas: function (b) { var st = function (s) { return rp(jml(b.filter(function (x) { return x.status === s; }), 'nominal')); }; return [['Tertahan', st('Tertahan')], ['Siap cair', st('Siap Cair')], ['Dicairkan', st('Dicairkan')], ['Batal', st('Batal')]]; },
    grafik: function (el, d) { Grafik.hbar(el, { baris: agregat(d.baris.filter(function (x) { return x.status !== 'Batal'; }), 'mitra', 'nominal').slice(0, 10), format: rpSingkat }); } },
  pesanan: { label: 'Rekap Pesanan', ikon: 'receipt', desk: 'Semua pesanan pada periode beserta status bayar dan pengiriman.', periode: true,
    kolom: function () { var k = [{ l: 'ID', k: 'id', f: function (x) { return '<a href="#/pesanan?id=' + esc(x.id) + '"><b>' + esc(x.id) + '</b></a><span class="kecil redup">' + tgl(x.tanggal) + '</span>'; } }, { l: 'Tanggal', k: 'tanggal', hanyaEkspor: true }, { l: 'Pelanggan', k: 'nama' }, { l: 'Kanal', k: 'kanal' }, { l: 'Penjualan', k: 'penjualan', rp: true }, { l: 'Total + ongkir', k: 'total', rp: true }, { l: 'Dibayar', k: 'dibayar', rp: true }, { l: 'Bayar', k: 'status_bayar', f: function (x) { return lencana(x.status_bayar); } }, { l: 'Status', k: 'status', f: function (x) { return lencana(x.status); } }]; if (bolehModal()) k.push({ l: 'HPP', k: 'hpp', rp: true }, { l: 'Laba Kotor', k: 'laba_kotor', rp: true }); return k; },
    ringkas: function (b) { return [['Jumlah pesanan', angka(b.length)], ['Nilai penjualan', rp(jml(b, 'penjualan'))], ['Sudah dibayar', rp(jml(b, 'dibayar'))], ['Belum lunas', b.filter(function (x) { return x.status_bayar !== 'Lunas'; }).length + ' pesanan']]; } },
  piutang: { label: 'Piutang Pelanggan', ikon: 'hand-coins', desk: 'Pesanan yang belum lunas (DP atau belum bayar), diurutkan dari sisa terbesar.',
    kolom: function () { return [{ l: 'ID', k: 'id', f: function (x) { return '<a href="#/pesanan?id=' + esc(x.id) + '"><b>' + esc(x.id) + '</b></a><span class="kecil redup">' + tgl(x.tanggal) + '</span>'; } }, { l: 'Pelanggan', k: 'nama', f: function (x) { return esc(x.nama) + '<span class="kecil redup">' + esc(x.hp) + '</span>'; } }, { l: 'HP', k: 'hp', hanyaEkspor: true }, { l: 'Total', k: 'total', rp: true }, { l: 'Dibayar', k: 'dibayar', rp: true }, { l: 'Sisa', k: 'sisa', rp: true, f: function (x) { return '<b class="primer">' + rp(x.sisa) + '</b>'; } }, { l: 'Status', k: 'status', f: function (x) { return lencana(x.status); } }]; },
    ringkas: function (b) { return [['Total piutang', rp(jml(b, 'sisa'))], ['Pesanan', angka(b.length)], ['Rata-rata sisa', rp(b.length ? jml(b, 'sisa') / b.length : 0)], ['Terbesar', b[0] ? rp(b[0].sisa) : '-']]; } },
  hutang: { label: 'Hutang ke Produsen', ikon: 'landmark', desk: 'Tagihan PO, pembayaran, sisa, dan jatuh tempo.',
    kolom: function () { return [{ l: 'PO', k: 'po', f: function (x) { return '<a href="#/po?id=' + esc(x.po) + '"><b>' + esc(x.po) + '</b></a><span class="kecil redup">' + tgl(x.tanggal) + '</span>'; } }, { l: 'Tanggal', k: 'tanggal', hanyaEkspor: true }, { l: 'Produsen', k: 'produsen' }, { l: 'Total', k: 'total', rp: true }, { l: 'Potongan', k: 'potongan', rp: true }, { l: 'Dibayar', k: 'dibayar', rp: true }, { l: 'Sisa', k: 'sisa', rp: true }, { l: 'Jatuh tempo', k: 'jatuh_tempo', f: function (x) { return lencanaTempo(x.jatuh_tempo, x.hari === '' ? null : x.hari, x.sisa); } }, { l: 'Status', k: 'status', f: function (x) { return lencana(x.status); } }]; },
    ringkas: function (b) { return [['Total tagihan', rp(jml(b, 'total') - jml(b, 'potongan'))], ['Dibayar', rp(jml(b, 'dibayar'))], ['Sisa hutang', rp(jml(b, 'sisa'))], ['Lewat jatuh tempo', b.filter(function (x) { return x.sisa > 0 && x.hari !== '' && x.hari < 0; }).length + ' PO']]; },
    grafik: function (el, d) { Grafik.hbar(el, { baris: agregat(d.baris, 'produsen', 'sisa').filter(function (x) { return x.nilai > 0; }), format: rpSingkat }); } },
  stok: { label: 'Stok & Persediaan', ikon: 'boxes', desk: 'Stok per varian dan barang diterima dari produsen pada periode.', periode: true,
    kolom: function () { var k = [{ l: 'Produk', k: 'produk' }, { l: 'Ukuran', k: 'ukuran' }, { l: 'Warna', k: 'warna' }, { l: 'SKU', k: 'sku' }, { l: 'Stok', k: 'stok', kanan: true, f: function (x) { return x.stok <= 0 ? '<span class="lencana l-batal">Habis</span>' : x.stok <= 3 ? '<b class="turun">' + x.stok + '</b>' : '<b>' + x.stok + '</b>'; } }, { l: 'Diterima periode', k: 'diterima_periode', kanan: true }]; if (bolehModal()) k.push({ l: 'Nilai stok', k: 'nilai_stok', rp: true }); return k; },
    ringkas: function (b) { var r = [['Total stok', angka(jml(b, 'stok')) + ' pcs'], ['Varian habis', b.filter(function (x) { return x.stok <= 0; }).length + ' varian'], ['Diterima periode', angka(jml(b, 'diterima_periode')) + ' pcs']]; if (bolehModal()) r.push(['Nilai persediaan', rp(jml(b, 'nilai_stok'))]); return r; },
    grafik: function (el, d) { Grafik.hbar(el, { baris: agregat(d.baris, 'produk', 'stok'), format: function (v) { return angka(v) + ' pcs'; } }); } },
  dakwah: { label: 'Jangkauan Dakwah', ikon: 'book-heart', desk: 'Artikel terbit, jumlah dibagikan, dan siaran ke pelanggan.',
    kolom: function () { return [{ l: 'Judul', k: 'judul', f: function (x) { return '<b>' + esc(x.judul) + '</b><span class="kecil redup">' + esc(x.kategori) + '</span>'; } }, { l: 'Kategori', k: 'kategori', hanyaEkspor: true }, { l: 'Terbit', k: 'terbit', f: function (x) { return tgl(x.terbit); } }, { l: 'Penulis', k: 'penulis' }, { l: 'Pemeriksa', k: 'pemeriksa' }, { l: 'Dibagikan', k: 'dibagikan', kanan: true }, { l: 'Disiarkan', k: 'disiarkan', f: function (x) { return x.disiarkan && x.disiarkan !== '-' ? tgl(x.disiarkan) : '-'; } }]; },
    ringkas: function (b) { return [['Artikel terbit', angka(b.length)], ['Total dibagikan', angka(jml(b, 'dibagikan')) + ' kali'], ['Sudah disiarkan', b.filter(function (x) { return x.disiarkan && x.disiarkan !== '-'; }).length + ' artikel']]; },
    grafik: function (el, d) { Grafik.hbar(el, { baris: d.baris.slice().sort(function (a, b) { return b.dibagikan - a.dibagikan; }).slice(0, 10).map(function (x) { return { label: x.judul, sub: x.kategori, nilai: x.dibagikan }; }), format: function (v) { return angka(v) + '×'; } }); } }
};
var LAPORAN_PERAN_UI = { omzet: ['OWNER', 'KEUANGAN'], labarugi: ['OWNER', 'KEUANGAN'], batch: ['OWNER', 'KEUANGAN'], aruskas: ['OWNER', 'KEUANGAN'], kanal: ['OWNER', 'KEUANGAN', 'ADMIN'], produk: ['OWNER', 'ADMIN', 'KEUANGAN'], mitra: ['OWNER', 'ADMIN', 'KEUANGAN'], komisi: ['OWNER', 'KEUANGAN'], pesanan: ['OWNER', 'ADMIN', 'KEUANGAN'], piutang: ['OWNER', 'ADMIN', 'KEUANGAN'], hutang: ['OWNER', 'KEUANGAN'], stok: ['OWNER', 'GUDANG', 'ADMIN'], dakwah: ['OWNER', 'USTADZ'] };
halaman('laporan', {
  judul: 'Laporan',
  muat: function () { var j = Object.keys(LAPORAN).filter(function (k) { return LAPORAN_PERAN_UI[k].indexOf(peran()) >= 0; })[0]; return j ? [['laporan.data', { jenis: j, dari: hariIniStr(-89), sampai: hariIniStr() }]] : []; },
  render: function (c) {
    var s = c.hst, daftar = Object.keys(LAPORAN).filter(function (k) { return LAPORAN_PERAN_UI[k].indexOf(peran()) >= 0; });
    if (c.q.jenis && daftar.indexOf(c.q.jenis) >= 0) s.jenis = c.q.jenis;
    if (!s.jenis || daftar.indexOf(s.jenis) < 0) s.jenis = daftar[0];
    s.dari = s.dari || hariIniStr(-89); s.sampai = s.sampai || hariIniStr(); s.cepat = s.cepat || '90';
    var L = LAPORAN[s.jenis], param = { jenis: s.jenis, dari: s.dari, sampai: s.sampai };
    return Q('laporan.data', param).then(function (d) {
      var b = d.baris, kol = L.kolom(d), ringkas = L.ringkas(b), sub = L.periode ? 'Periode ' + tgl(s.dari) + ' – ' + tgl(s.sampai) : 'Posisi per ' + tgl(hariIniStr());
      Ekspor.daftar('laporan', function () { return { nama: 'laporan-' + s.jenis, judul: L.label, sub: sub, kolom: kol, baris: b, ringkas: '<div class="ringkas">' + ringkas.map(function (r) { return '<div>' + esc(r[0]) + '<b>' + esc(r[1]) + '</b></div>'; }).join('') + '</div>' }; });
      c.el.innerHTML = KH('Laporan', 'Grafik dan tabel bisnis yang bisa difilter dan diunduh ke Excel atau PDF.', Ekspor.tombol('laporan')) +
        '<div class="lap-tata"><nav class="lap-menu" aria-label="Jenis laporan">' + daftar.map(function (k) { return '<button data-jenis="' + k + '" class="' + (k === s.jenis ? 'aktif' : '') + '">' + ikon(LAPORAN[k].ikon, 's') + '<span>' + esc(LAPORAN[k].label) + '</span></button>'; }).join('') + '</nav>' +
        '<div><div class="kartu mb16"><div class="kartu-kepala"><div><h3 class="judul-kartu">' + esc(L.label) + '</h3><div class="sub-kartu">' + esc(L.desk) + '</div></div></div>' +
        (L.periode ? '<div class="bilah-alat" style="margin:12px 0 0"><div class="tab-pil" style="margin:0">' + [['30', '30 hari'], ['90', '90 hari'], ['tahun', 'Tahun ini'], ['12b', '12 bulan']].map(function (x) { return '<button data-cepat="' + x[0] + '" class="' + (s.cepat === x[0] ? 'aktif' : '') + '">' + x[1] + '</button>'; }).join('') + '</div><span class="spasi"></span><input class="inp" type="date" id="lp-dari" value="' + s.dari + '" aria-label="Dari tanggal"><span>s.d.</span><input class="inp" type="date" id="lp-sampai" value="' + s.sampai + '" aria-label="Sampai tanggal"></div>' : '<p class="kecil redup mt8">' + esc(sub) + ' (tidak bergantung periode).</p>') + '</div>' +
        '<div class="grid-kpi">' + ringkas.map(function (r) { return kpi(r[0], '<span style="font-size:.82em">' + esc(r[1]) + '</span>', ''); }).join('') + '</div>' +
        (L.grafik ? '<div class="kartu mb16"><div id="lp-grafik"></div></div>' : '') +
        tabel(kol.filter(function (k) { return !k.hanyaEkspor; }), b.slice(0, 500), { kosong: ['Tidak ada data', L.periode ? 'Coba perluas periode laporan.' : 'Belum ada data untuk laporan ini.', L.ikon] }) +
        (b.length > 500 ? '<p class="kecil redup mt8">Menampilkan 500 dari ' + b.length + ' baris. Unduh Excel untuk data lengkap.</p>' : '') + '</div></div>';
      c.gambar = function () { var g = $('#lp-grafik', c.el); if (!g) return; if (!b.length) { g.innerHTML = '<p class="kecil redup">Belum ada data untuk grafik.</p>'; return; } L.grafik(g, d); };
      c.on('click', '[data-jenis]', function (e, x) { s.jenis = x.getAttribute('data-jenis'); c.muatUlang(); });
      c.on('click', '[data-cepat]', function (e, x) {
        var k = s.cepat = x.getAttribute('data-cepat'); s.sampai = hariIniStr();
        s.dari = k === '30' ? hariIniStr(-29) : k === '90' ? hariIniStr(-89) : k === 'tahun' ? hariIniStr().slice(0, 4) + '-01-01' : hariIniStr(-364);
        c.muatUlang();
      });
      var di = $('#lp-dari', c.el); if (di) { var ganti = function () { s.dari = $('#lp-dari', c.el).value; s.sampai = $('#lp-sampai', c.el).value; s.cepat = ''; if (s.dari && s.sampai) c.muatUlang(); }; di.onchange = ganti; $('#lp-sampai', c.el).onchange = ganti; }
    });
  },
  setelah: function (c) { if (c.gambar) c.gambar(); }
});

// ================= POJOK DAKWAH =================
var TAB_DAKWAH = [['Semua', 'Semua'], ['Draf', 'Draf'], ['Review', 'Menunggu Review'], ['Revisi', 'Perlu Revisi'], ['Terbit', 'Terbit']];
halaman('dakwah', {
  judul: 'Pojok Dakwah', muat: function () { return [['dakwah.list', {}]]; },
  render: function (c) {
    var s = c.hst;
    return Q('dakwah.list', {}).then(function (daftar) {
      if (c.param) return editorDakwah(c, c.param === 'baru' ? null : daftar.filter(function (d) { return d.id === c.param; })[0]);
      s.tab = s.tab || (adalah('USTADZ') && daftar.some(function (d) { return d.status === 'Review'; }) ? 'Review' : 'Semua');
      var hitung = { Semua: daftar.length }; daftar.forEach(function (d) { hitung[d.status] = (hitung[d.status] || 0) + 1; });
      var b = daftar.filter(function (d) { return s.tab === 'Semua' || d.status === s.tab; });
      var terbit = daftar.filter(function (d) { return d.status === 'Terbit'; });
      c.el.innerHTML = KH('Pojok Dakwah', adalah('PENULIS') ? 'Tulis artikel berbasis Al-Qur\'an dan Sunnah. Setiap artikel diperiksa ustadz sebelum terbit.' : 'Kelola artikel dakwah: tulis, periksa dalil, terbitkan, dan siarkan ke pelanggan.', '<a class="btn kecil" href="#/dakwah/baru">' + ikon('square-pen', 's') + ' Tulis Artikel</a>') +
        '<div class="grid-kpi">' + kpi('Artikel terbit', angka(terbit.length), 'tampil di toko', 'book-open') + kpi('Menunggu review', angka(hitung.Review || 0), adalah('USTADZ', 'OWNER') && hitung.Review ? '<span class="turun">perlu diperiksa</span>' : 'diperiksa ustadz', 'shield-check') + kpi('Dibagikan pembaca', angka(jml(terbit, 'dibagikan')) + '×', 'lewat WhatsApp & salin tautan', 'share-2') + kpi('Sudah disiarkan', angka(terbit.filter(function (d) { return d.disiarkan; }).length), 'ke pelanggan yang bersedia', 'megaphone') + '</div>' +
        tabPil(TAB_DAKWAH.map(function (t) { return [t[0], t[1], hitung[t[0]] || 0]; }), s.tab) +
        tabel([
          { l: 'Artikel', k: 'judul', f: function (d) { return '<div class="baris" style="align-items:flex-start">' + fotoKecil(d.gambar) + '<div><b>' + esc(d.judul) + '</b><span class="kecil redup" style="display:block">' + esc(d.kategori) + ' · ' + esc(d.dalil_singkat || 'Dalil belum diisi') + '</span></div></div>'; } },
          { l: 'Penulis', k: 'penulis', f: function (d) { return esc(d.penulis || '-') + (d.pemeriksa ? '<span class="kecil redup">diperiksa ' + esc(d.pemeriksa) + '</span>' : ''); } },
          { l: 'Status', k: 'status', f: function (d) { return lencana(d.status) + (d.status === 'Revisi' && d.catatan_review ? '<span class="kecil redup" style="display:block;max-width:220px">' + esc(d.catatan_review) + '</span>' : ''); } },
          { l: 'Terbit', k: 'tgl_terbit', f: function (d) { return d.tgl_terbit ? tgl(d.tgl_terbit) : '-'; } },
          { l: 'Dibagikan', k: 'dibagikan', kanan: true, f: function (d) { return d.status === 'Terbit' ? angka(d.dibagikan || 0) + '×' : '-'; } },
          { l: 'Siaran WA', k: 'disiarkan', f: function (d) { return d.disiarkan ? tgl(d.disiarkan) : '<span class="redup">-</span>'; } }
        ], b, { id: 'id', kosong: ['Belum ada artikel', 'Mulai menulis kajian singkat tentang akhlak, adab, atau fiqih wanita.', 'book-open'] });
      c.on('click', '[data-tab]', function (e, x) { s.tab = x.getAttribute('data-tab'); c.muatUlang(); });
      c.on('click', 'tr[data-id]', function (e, tr) { Router.ke('#/dakwah/' + tr.getAttribute('data-id')); });
    });
  }
});
function pratinjauDakwah(d) {
  return '<div class="mini redup" style="letter-spacing:.12em">PRATINJAU ARTIKEL</div><span class="lencana l-po mt8">' + esc(d.kategori || 'Kategori') + '</span><h2>' + esc(d.judul || 'Judul artikel') + '</h2>' +
    (d.ringkasan ? '<p class="redup kecil">' + esc(d.ringkasan) + '</p>' : '') + (d.gambar ? '<img src="' + esc(gambar(d.gambar, 800)) + '" alt="" style="width:100%;border-radius:12px;margin:8px 0">' : '') +
    (d.arab || d.terjemah ? dalilHtml(pecahDalil(d.arab, d.terjemah)) : '') +
    '<div class="isi" lang="id">' + (d.isi ? paragrafPanel(d.isi) : '<p class="redup">Isi artikel tampil di sini.</p>') + '</div>' +
    (d.dalil ? '<div class="blok-dalil"><b>' + ikon('book-open', 's') + ' Dalil & Sumber</b>' + paragrafPanel(d.dalil) + '</div>' : '<div class="kotak-galat mt16">' + ikon('triangle-alert', 's') + '<span>Dalil & sumber wajib diisi sebelum diajukan ke ustadz.</span></div>');
}
function paragrafPanel(t) { return String(t || '').split(/\n\s*\n/).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join(''); }
function editorDakwah(c, d) {
  d = d || { status: 'Draf', kategori: ((BOOT.toko || {}).kategori_dakwah || [])[0] };
  var reviewer = adalah('OWNER', 'USTADZ'), owner = adalah('OWNER'), kunci = d.status === 'Terbit' && adalah('PENULIS'), foto = d.gambar || '';
  var fields = [
    { n: 'judul', l: 'Judul', wajib: true, penuh: true, ph: 'Mis. Malu adalah Sebagian dari Iman' },
    { n: 'kategori', l: 'Kategori', t: 'select', wajib: true, opsi: (BOOT.toko && BOOT.toko.kategori_dakwah) || ['Akhlak'] },
    { t: 'html', penuh: false, html: '<div class="fld"><label>Gambar sampul</label><div class="baris"><button type="button" class="btn sek kecil" id="dk-foto">' + ikon('image', 's') + ' ' + (foto ? 'Ganti gambar' : 'Unggah gambar') + '</button><span class="kecil redup" id="dk-fstatus">' + (foto ? 'Terpasang' : 'Opsional') + '</span></div></div>' },
    { n: 'ringkasan', l: 'Ringkasan', t: 'textarea', penuh: true, baris: 2, ph: 'Satu-dua kalimat untuk kartu artikel dan pesan WhatsApp.' },
    { n: 'arab', l: 'Teks Arab (ayat/hadits)', t: 'textarea', penuh: true, baris: 5, attr: ' dir="rtl" lang="ar"', bantu: 'Awali tiap ayat/hadits dengan sumbernya, mis. <b>QS. An-Nur: 31</b> lalu teks Arabnya, kemudian <b>HR. Muslim no. 2128</b> dan teksnya. Aplikasi otomatis memisahkan tiap dalil menjadi kotak tersendiri (lihat pratinjau).' },
    { n: 'terjemah', l: 'Terjemahan', t: 'textarea', penuh: true, baris: 4, bantu: 'Urutannya sama dengan teks Arab, masing-masing diawali sumbernya (mis. QS. An-Nur: 31 - Terjemahan Kemenag RI "..."), atau pisahkan tiap terjemahan dengan satu baris kosong.' },
    { n: 'isi', l: 'Isi artikel', t: 'textarea', wajib: true, penuh: true, baris: 12, bantu: 'Pisahkan paragraf dengan satu baris kosong.' },
    { n: 'dalil', l: 'Dalil & Sumber', t: 'textarea', penuh: true, baris: 3, bantu: 'Wajib sebelum diajukan. Sebutkan rujukan, mis. QS. An-Nur: 31; HR. Bukhari no. 6018.' }
  ];
  c.el.innerHTML = KH(d.id ? 'Ubah Artikel' : 'Tulis Artikel', '<a href="#/dakwah">' + ikon('arrow-left', 's') + ' Kembali ke daftar</a>', (d.id ? lencana(d.status) : '')) +
    (d.status === 'Revisi' && d.catatan_review ? '<div class="kotak-galat mb16">' + ikon('message-circle', 's') + '<div><b>Catatan ustadz pemeriksa</b><div>' + esc(d.catatan_review) + '</div></div></div>' : '') +
    (kunci ? '<div class="kartu mb16 kecil">' + ikon('lock', 's') + ' Artikel ini sudah terbit. Perubahan hanya bisa dilakukan Ustadz atau Pemilik.</div>' : '') +
    '<div class="editor-dakwah"><form class="kartu" id="f-dk" novalidate>' + formHtml(fields, d) + '<div class="baris wrap mt16" id="dk-aksi"></div></form><div class="pratinjau" id="dk-pra"></div></div>';
  var form = $('#f-dk', c.el), pra = $('#dk-pra', c.el);
  var baca = function () { var f = ambilForm(form); f.gambar = foto; return f; };
  var segar = function () { pra.innerHTML = pratinjauDakwah(baca()); };
  form.addEventListener('input', debounce(segar, 150)); form.addEventListener('change', segar); segar();
  if (kunci) $$('input,textarea,select', form).forEach(function (x) { x.disabled = true; });
  $('#dk-foto', c.el).onclick = function () { unggahGambar('dakwah', 'dakwah').then(function (id) { foto = id; $('#dk-fstatus', c.el).textContent = 'Terpasang'; segar(); }, galat); };
  var aksi = '';
  if (!kunci) {
    aksi += '<button type="button" class="btn sek" data-a="simpan">' + ikon('save', 's') + ' Simpan Draf</button>';
    if (d.status !== 'Terbit' && d.status !== 'Review') aksi += '<button type="button" class="btn" data-a="ajukan">' + ikon('send', 's') + ' Ajukan ke Ustadz</button>';
    if (reviewer && d.id && d.status === 'Review') aksi += '<button type="button" class="btn hantu" data-a="revisi">' + ikon('message-circle', 's') + ' Minta Revisi</button><button type="button" class="btn" data-a="setujui">' + ikon('shield-check', 's') + ' Setujui & Terbitkan</button>';
    if (reviewer && d.id && d.status === 'Terbit') aksi += '<button type="button" class="btn hantu" data-a="tarik">' + ikon('rotate-ccw', 's') + ' Tarik ke Draf</button>';
  }
  if (owner && d.id && d.status === 'Terbit') aksi += '<button type="button" class="btn" data-a="siarkan">' + ikon('megaphone', 's') + ' Siarkan ke Pelanggan</button>';
  if (d.id && d.status === 'Terbit') aksi += '<a class="btn hantu" href="index.html#/dakwah/' + esc(d.id) + '" target="_blank" rel="noopener">' + ikon('external-link', 's') + ' Lihat di toko</a>';
  $('#dk-aksi', c.el).innerHTML = aksi;
  var simpan = function (ajukan) {
    var f = baca(); tandaiGalat(form, null);
    if (!cekWajib(form, fields.filter(function (x) { return x.n; }), f)) return Promise.reject(null);
    if (ajukan && !f.dalil) { tandaiGalat(form, { message: 'Isi dalil & sumber sebelum mengajukan.', fields: ['dalil'] }); return Promise.reject(null); }
    f.id = d.id || ''; f.ajukan = !!ajukan;
    return T('dakwah.simpan', f);
  };
  c.on('click', '[data-a]', function (e, btn) {
    var a = btn.getAttribute('data-a');
    if (a === 'simpan' || a === 'ajukan') return tombolMuat(btn, simpan(a === 'ajukan')).then(function (r) { toast(a === 'ajukan' ? 'Artikel diajukan ke ustadz pemeriksa.' : 'Draf tersimpan.'); Router.ke('#/dakwah/' + r.id); if (d.id) c.muatUlang(); }, function (er) { if (er) galat(er); });
    if (a === 'setujui') return konfirmasi('Terbitkan artikel ini?', 'Pastikan dalil sudah benar dan sumbernya jelas. Artikel langsung tampil di Pojok Dakwah toko.', 'Terbitkan').then(function (ya) {
      if (ya) tombolMuat(btn, simpan(false).then(function () { return T('dakwah.review', { id: d.id, setujui: true }); })).then(function () { toast('Alhamdulillah, artikel terbit.'); c.muatUlang(); setelahTulisPanel(); }, function (er) { if (er) galat(er); });
    });
    if (a === 'revisi' || a === 'tarik') return bukaForm({ judul: a === 'revisi' ? 'Minta revisi' : 'Tarik artikel ke draf', ukuran: 'sempit', label: a === 'revisi' ? 'Kirim Catatan' : 'Tarik', fields: [{ n: 'catatan', l: 'Catatan untuk penulis', t: 'textarea', baris: 4, penuh: true, wajib: a === 'revisi', ph: 'Mis. mohon lengkapi derajat hadits dan nomor riwayatnya.' }],
      simpan: function (f) { var p = { id: d.id, catatan: f.catatan }; if (a === 'tarik') p.tarik = true; return T('dakwah.review', p).then(function () { toast(a === 'revisi' ? 'Catatan revisi dikirim ke penulis.' : 'Artikel ditarik ke draf.'); c.muatUlang(); setelahTulisPanel(); }); } });
    if (a === 'siarkan') return konfirmasi('Siarkan "' + d.judul + '"?', 'Artikel dikirim lewat WhatsApp ke semua pelanggan yang bersedia menerima dakwah, bertahap sesuai batas kirim per menit.' + (d.disiarkan ? ' Artikel ini sudah pernah disiarkan pada ' + tgl(d.disiarkan) + '.' : ''), 'Siarkan').then(function (ya) {
      if (ya) tombolMuat(btn, T('dakwah.siarkan', { id: d.id })).then(function (r) { toast(r.n ? r.n + ' pesan dakwah masuk antrean WhatsApp.' : 'Belum ada pelanggan penerima, atau notifikasi WA nonaktif.', r.n ? 'sukses' : 'info'); c.muatUlang(); }, galat);
    });
  });
}

// ================= HALAMAN MITRA (RESELLER / MARKETER) =================
halaman('beranda-mitra', {
  judul: 'Beranda Mitra', kerangka: 'detail', muat: function () { return [['mitra.beranda', {}]]; },
  render: function (c) {
    return Q('mitra.beranda', {}).then(function (d) {
      var m = d.mitra, kini = d.level_kini || {}, brk = d.level_berikut, res = m.tipe === 'Reseller';
      var p = brk ? Math.min(100, Math.round(d.omzet_bulan / Math.max(1, brk.min_omzet) * 100)) : 100;
      var link = d.link || (urlToko() + '?ref=' + m.kode);
      c.el.innerHTML = KH('Assalamu\'alaikum, ' + String(m.nama).split(' ')[0], (res ? 'Reseller' : 'Marketer') + ' Thafana Syar\'i · ' + esc(m.kota || '')) +
        '<div class="grid-dua"><div class="kartu-level"><div class="baris antara"><span class="mini" style="letter-spacing:.14em;color:var(--emas)">LEVEL ' + esc(String(m.level || '').toUpperCase()) + '</span>' + ikon('crown') + '</div>' +
        '<div class="mt16 kecil" style="opacity:.8">Omzet bulan ini</div><div style="font-size:30px;font-family:Marcellus,serif">' + rp(d.omzet_bulan) + '</div>' +
        '<div class="kecil mt8" style="opacity:.85">' + (res ? 'Diskon belanja ' + (kini.diskon_persen || 0) + '%' : 'Komisi ' + (kini.komisi_persen || 0) + '% per pesanan') + '</div>' +
        '<div class="progres mt16"><i style="width:' + p + '%"></i></div><div class="kecil mt8" style="opacity:.85">' + (brk ? 'Kurang <b>' + rp(d.kurang) + '</b> lagi untuk naik ke <b>' + esc(brk.level) + '</b> (' + (res ? 'diskon ' + brk.diskon_persen + '%' : 'komisi ' + brk.komisi_persen + '%') + ')' : 'Masya Allah, Anda di level tertinggi.') + '</div></div>' +
        '<div class="kartu"><h3 class="judul-kartu">Saldo komisi</h3><div class="sub-kartu">Minimal pencairan ' + rp(d.min_pencairan) + '</div><div class="grid-kpi mt8" style="grid-template-columns:repeat(3,1fr);margin-bottom:0">' + kpi('Tertahan', 'Rp ' + rpSingkat(d.saldo.tertahan), 'menunggu pesanan selesai') + kpi('Siap cair', 'Rp ' + rpSingkat(d.saldo.siap), d.saldo.siap >= d.min_pencairan ? '<span class="naik">bisa dicairkan</span>' : '') + kpi('Dicairkan', 'Rp ' + rpSingkat(d.saldo.dicairkan), 'total') + '</div></div></div>' +
        '<div class="grid-dua mt16"><div class="kartu"><h3 class="judul-kartu">Tautan & kode referral</h3><div class="sub-kartu">' + (res ? 'Bagikan ke calon pembeli. Belanja untuk pelanggan Anda lewat menu "Pesan untuk Pelanggan".' : 'Setiap pesanan lewat tautan atau kode ini memberi Anda komisi.') + '</div>' +
        '<div class="kode-ref mt8"><span style="flex:1">' + esc(link) + '</span><button class="btn hantu ikon kecil" data-salin="link" aria-label="Salin tautan">' + ikon('copy', 's') + '</button></div><div class="baris mt8"><span class="kecil redup">Kode:</span><b class="primer" style="font-size:18px;letter-spacing:.08em">' + esc(m.kode) + '</b><span class="spasi"></span><a class="btn kecil" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Assalamu\'alaikum, yuk lihat koleksi gamis & khimar syar\'i Thafana. Pakai kode ' + m.kode + ' saat checkout ya.\n' + link) + '">' + ikon('share-2', 's') + ' Bagikan</a></div></div>' +
        '<div class="kartu"><h3 class="judul-kartu">Papan peringkat bulan ini</h3><div class="sub-kartu">10 ' + (res ? 'reseller' : 'marketer') + ' teratas</div><div class="daftar-kecil">' + (d.papan.length ? d.papan.map(function (x, i) { return '<div style="' + (x.saya ? 'background:var(--pink-muda);border-radius:10px;padding:8px' : '') + '"><b style="width:22px;color:' + (i < 3 ? 'var(--emas)' : 'var(--abu)') + '">' + (i + 1) + '</b><span style="flex:1">' + esc(x.nama) + (x.saya ? ' <span class="lencana l-primer">Anda</span>' : '') + '<span class="kecil redup" style="display:block">' + esc(x.kota || '') + ' · ' + esc(x.level) + '</span></span><b>' + rpSingkat(x.omzet) + '</b></div>'; }).join('') : '<p class="kecil redup">Belum ada data bulan ini.</p>') + '</div></div></div>' +
        '<div class="kartu mt16"><h3 class="judul-kartu">Skema level ' + esc(m.tipe) + '</h3><div class="tabel-wrap"><table class="tabel"><thead><tr><th>Level</th><th class="kanan">Min. omzet / bulan</th><th class="kanan">' + (res ? 'Diskon' : 'Komisi') + '</th><th class="kanan">Bonus target</th></tr></thead><tbody>' + d.skema.map(function (x) { return '<tr' + (x.level === m.level ? ' class="dipilih"' : '') + '><td>' + lencana(x.level) + '</td><td class="kanan">' + rp(x.min_omzet) + '</td><td class="kanan"><b>' + (res ? x.diskon_persen : x.komisi_persen) + '%</b></td><td class="kanan">' + (x.bonus_target ? rp(x.bonus_target) : '-') + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
        (d.komisi_produk && d.komisi_produk.length ? '<div class="kartu mt16"><h3 class="judul-kartu">Komisi per produk</h3><div class="sub-kartu">Produk dengan aturan khusus memakai nilainya sendiri; produk lain mengikuti persen level Anda.</div><div class="tabel-wrap" style="max-height:320px;overflow:auto"><table class="tabel"><thead><tr><th>Produk</th><th class="kanan">Komisi</th></tr></thead><tbody>' + d.komisi_produk.map(function (x) { return '<tr><td>' + esc(x.nama) + '</td><td class="kanan"><b>' + esc(x.aturan) + '</b></td></tr>'; }).join('') + '</tbody></table></div></div>' : '') +
        '<h3 class="mt24 mb8">Materi promosi</h3>' + (d.materi.length ? '<div class="grid-materi">' + d.materi.map(function (x) { return '<div class="kartu kartu-materi"><div class="foto">' + (x.gambar ? '<img src="' + esc(gambar(x.gambar, 600)) + '" alt="" loading="lazy">' : ikon('image', 'xl')) + '</div><b class="mt8" style="display:block">' + esc(x.judul) + '</b><p class="kecil redup mt8" style="white-space:pre-line;max-height:6em;overflow:hidden">' + esc(x.caption) + '</p><div class="baris mt8"><button class="btn sek kecil" data-caption="' + esc(x.id) + '">' + ikon('copy', 's') + ' Salin caption</button>' + (x.gambar ? '<a class="btn hantu kecil" href="' + esc(gambar(x.gambar, 1600)) + '" target="_blank" rel="noopener">' + ikon('download', 's') + ' Gambar</a>' : '') + '</div></div>'; }).join('') + '</div>' : '<div class="kartu">' + kosong('Belum ada materi', 'Tim Thafana akan mengunggah materi promosi di sini.', 'image') + '</div>');
      c.on('click', '[data-salin=link]', function () { salin(link, 'Tautan referral'); });
      c.on('click', '[data-caption]', function (e, b) { var x = d.materi.filter(function (y) { return y.id === b.getAttribute('data-caption'); })[0]; salin(x.caption + '\n\nPesan di: ' + link, 'Caption'); });
    });
  }
});
halaman('pesan-mitra', {
  judul: 'Pesan untuk Pelanggan', kerangka: 'grid', muat: function () { return [['toko.katalog']]; },
  render: function (c) {
    return Q('toko.katalog').then(function (produk) {
      c.el.innerHTML = KH('Pesan untuk Pelanggan', 'Belanja dengan harga mitra langsung di toko. Isi nama dan alamat pelanggan Anda saat checkout, lalu bagikan invoicenya.', '<a class="btn kecil" href="index.html#/katalog" target="_blank" rel="noopener">' + ikon('store', 's') + ' Buka Toko</a>') +
        '<div class="kartu mb16"><div class="langkah" style="margin:0"><div class="kini"><i>1</i>Pilih produk di toko</div><span></span><div class="kini"><i>2</i>Isi data pelanggan Anda</div><span></span><div class="kini"><i>3</i>Transfer & unggah bukti</div><span></span><div class="kini"><i>4</i>Bagikan invoice</div></div><p class="kecil redup mt8">Anda sedang masuk sebagai mitra, jadi harga di toko otomatis memakai harga mitra. Pesanan tercatat atas nama Anda di menu Pesanan & Komisi.</p></div>' +
        tabel([
          { l: 'Produk', k: 'nama', f: function (p) { return '<div class="baris">' + fotoKecil(p.foto[0]) + '<div><b>' + esc(p.nama) + '</b><span class="kecil redup" style="display:block">' + esc(p.kategori) + '</span></div></div>'; } },
          { l: 'Tipe', k: 'tipe', f: function (p) { return p.tipe === 'PO' ? '<span class="lencana l-po">PO</span>' + (p.batch ? '<span class="kecil redup" style="display:block">Tutup ' + sisaWaktu(p.batch.tutup) + '</span>' : '') : '<span class="lencana l-ready">Ready · ' + p.stok + ' pcs</span>'; } },
          { l: 'Harga normal', k: 'harga', rp: true, f: function (p) { return '<span class="redup" style="text-decoration:' + (p.harga_mitra ? 'line-through' : 'none') + '">' + (p.harga_maks > p.harga ? 'mulai ' : '') + rp(p.harga) + '</span>'; } },
          { l: 'Harga mitra', k: 'harga_mitra', rp: true, f: function (p) { return p.harga_mitra ? '<b class="primer">' + rp(p.harga_mitra) + '</b><span class="kecil naik">untung ' + rp(p.harga - p.harga_mitra) + '</span>' : '<span class="redup">-</span>'; } },
          { l: 'Komisi', k: 'komisi', f: function (p) { return p.komisi ? '<span class="kecil">' + esc(p.komisi) + '</span>' : '<span class="redup">-</span>'; } },
          { l: '', k: 'id', f: function (p) { return '<a class="btn sek kecil" href="index.html#/produk/' + esc(p.id) + '" target="_blank" rel="noopener">Pesan</a>'; } }
        ], produk, { kosong: ['Belum ada produk', '', 'shirt'] });
    });
  }
});
halaman('riwayat-mitra', {
  judul: 'Pesanan & Komisi', muat: function () { return [['mitra.riwayat', {}]]; },
  render: function (c) {
    var s = c.hst; s.tab = s.tab || 'pesanan';
    return Q('mitra.riwayat', {}).then(function (d) {
      var res = adalah('RESELLER');
      c.el.innerHTML = KH('Pesanan & Komisi', res ? 'Pesanan yang Anda buat untuk pelanggan beserta komisinya.' : 'Pesanan dari tautan atau kode referral Anda. Nama pembeli disamarkan untuk menjaga privasi.') +
        '<div class="grid-kpi">' + kpi('Pesanan', angka(d.pesanan.length), d.pesanan.filter(function (x) { return x.status === 'Selesai'; }).length + ' selesai', 'shopping-bag') + kpi('Komisi tertahan', rp(jml(d.komisi.filter(function (k) { return k.status === 'Tertahan'; }), 'nominal')), '', 'hourglass') + kpi('Siap cair', rp(jml(d.komisi.filter(function (k) { return k.status === 'Siap Cair'; }), 'nominal')), '', 'coins') + kpi('Sudah dicairkan', rp(jml(d.pencairan, 'nominal')), d.pencairan.length + ' kali', 'banknote') + '</div>' +
        tabPil([['pesanan', 'Pesanan', d.pesanan.length], ['komisi', 'Komisi', d.komisi.length], ['pencairan', 'Pencairan', d.pencairan.length]], s.tab) +
        (s.tab === 'pesanan' ? tabel([{ l: 'Pesanan', k: 'id', f: function (x) { return '<b>' + esc(x.id) + '</b><span class="kecil redup">' + tgl(x.tanggal) + '</span>'; } }, { l: 'Pelanggan', k: 'nama' }, { l: 'Total', k: 'total', rp: true }, { l: 'Dibayar', k: 'dibayar', rp: true }, { l: 'Bayar', k: 'status_bayar', f: function (x) { return lencana(x.status_bayar); } }, { l: 'Status', k: 'status', f: function (x) { return lencana(x.status); } }, { l: '', k: 'sig', f: function (x) { return x.sig ? '<a class="btn hantu kecil" href="' + linkInvoice(x.id, x.sig) + '" target="_blank" rel="noopener">' + ikon('receipt', 's') + ' Invoice</a>' : ''; } }], d.pesanan, { kosong: ['Belum ada pesanan', res ? 'Mulai dari menu Pesan untuk Pelanggan.' : 'Bagikan tautan referral Anda dari Beranda Mitra.', 'shopping-bag'] })
          : s.tab === 'komisi' ? tabel([{ l: 'Tanggal', k: 'dibuat', f: function (x) { return tgl(x.dibuat); } }, { l: 'Pesanan', k: 'pesanan_id' }, { l: 'Rincian', k: 'persen', f: function (x) { return x.rincian && x.rincian.length ? rincianKomisiHtml(x.rincian) : '<span class="kecil">' + x.persen + '%</span>'; } }, { l: 'Komisi', k: 'nominal', rp: true }, { l: 'Status', k: 'status', f: function (x) { return lencana(x.status); } }], d.komisi, { kosong: ['Belum ada komisi', '', 'coins'] })
            : tabel([{ l: 'Tanggal', k: 'tanggal', f: function (x) { return tgl(x.tanggal); } }, { l: 'Periode', k: 'periode' }, { l: 'Nominal', k: 'nominal', rp: true }], d.pencairan, { kosong: ['Belum ada pencairan', 'Komisi dicairkan oleh tim keuangan setelah mencapai minimal.', 'banknote'] }));
      c.on('click', '[data-tab]', function (e, b) { s.tab = b.getAttribute('data-tab'); c.muatUlang(); });
    });
  }
});
