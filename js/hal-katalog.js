/**
 * hal-katalog.js — Produk & Stok, Seri/Koleksi, pembuat varian otomatis, tabel harga per varian,
 * isi cepat, tempel dari Excel/pricelist, duplikat produk, dan komisi mitra per produk.
 */
var PRESET_UKURAN = [['S–XL', 'S, M, L, XL'], ['XS–XXL', 'XS, S, M, L, XL, XXL'], ['S-M / L-XL', 'S-M, L-XL'], ['All Size', 'All Size']];
var PRESET_OPSI = [['Jenis khimar', 'Jenis Khimar', 'FK Standar, FK Jumbo, Khiban Standar, Khiban Jumbo']];
var OPSI_KOMISI = [['', 'Ikuti persen level mitra'], ['Persen', 'Persen dari harga jual'], ['Rupiah', 'Rupiah per pcs'], ['Tanpa', 'Tanpa komisi']];
var POLA_UKURAN = /^(xxs|xs|s|m|l|xl|xxl|xxxl|[2-6]xl|all ?size|allsize|free ?size|jumbo|[smlx]{1,4}\s*-\s*[smlx]{1,4}|\d{1,3}(\s*-\s*\d{1,3})?|\d{1,2}\s*(th|thn|tahun)|kids?\s*\d+)$/i;

function daftarKoma(t) { return uniqTeks(String(t || '').split(/[,;\n]/).map(function (x) { return x.trim(); })); }
function uniqTeks(a) { var s = {}, o = []; a.forEach(function (x) { var k = String(x || '').toLowerCase(); if (x && !s[k]) { s[k] = 1; o.push(x); } }); return o; }
function kunciHarga(uk, op) { return uk + '||' + (op || ''); }
function teksKomisi(tipe, n) { return tipe === 'Persen' && n ? String(n).replace('.', ',') + '%' : tipe === 'Rupiah' && n ? rp(n) + '/pcs' : tipe === 'Tanpa' ? 'Tanpa komisi' : 'Ikuti level'; }
function rentangHarga(p) { return rp(p.harga) + (p.harga_maks > p.harga ? ' – ' + rp(p.harga_maks) : ''); }
/** "FK STANDAR" → "FK Standar"; singkatan pendek (≤3 huruf kapital) dan ukuran tetap. */
function rapikanLabel(t) {
  t = String(t || '').replace(/\s+/g, ' ').trim();
  if (POLA_UKURAN.test(t)) return t.toUpperCase().replace(/\s*-\s*/g, '-').replace(/ALL ?SIZE/, 'All Size').replace(/FREE ?SIZE/, 'Free Size');
  if (t !== t.toUpperCase()) return t;
  return t.split(' ').map(function (w) { return w.length <= 3 && /^[A-Z]+$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase(); }).join(' ');
}
function samaTeks(a, b) { return String(a || '').toLowerCase() === String(b || '').toLowerCase(); }
function cariTeks(list, t) { for (var i = 0; i < list.length; i++) if (samaTeks(list[i], t)) return list[i]; return null; }

// ================= PRODUK & STOK =================
halaman('produk', {
  judul: 'Produk & Stok', muat: function () { return [['produk.list'], ['seri.list']]; },
  render: function (c) {
    var s = c.hst; if (c.q.tab) s.tab = c.q.tab; s.tab = s.tab || 'produk';
    return Promise.all([Q('produk.list'), Q('seri.list')]).then(function (h) {
      var produk = h[0], seri = h[1], boleh = adalah('OWNER', 'ADMIN'), namaSeri = {};
      seri.forEach(function (x) { namaSeri[x.id] = x.nama; });
      s.q = s.q || ''; s.tipe = s.tipe || ''; s.seri = s.seri || '';
      var saring = function () { var q = s.q.toLowerCase(); return produk.filter(function (p) { return (!s.tipe || p.tipe === s.tipe) && (!s.seri || p.seri_id === s.seri) && (!q || (p.nama + ' ' + p.kategori + ' ' + p.id + ' ' + (namaSeri[p.seri_id] || '')).toLowerCase().indexOf(q) >= 0); }); };
      var kolom = [
        { l: 'Produk', k: 'nama', f: function (p) { return '<div class="baris">' + fotoKecil(p.foto[0]) + '<div><b>' + esc(p.nama) + '</b><span class="kecil redup">' + esc(p.id + ' · ' + p.kategori) + (p.seri_id ? ' · ' + esc(namaSeri[p.seri_id] || p.seri_id) : '') + '</span></div></div>'; } },
        { l: 'Tipe', k: 'tipe', f: function (p) { return lencana(p.tipe === 'PO' ? 'PO' : 'Ready') + (p.aktif ? '' : ' <span class="lencana l-batal">Nonaktif</span>'); } },
        { l: 'Harga', k: 'harga', f: function (p) { return '<span class="nowrap">' + rentangHarga(p) + '</span>'; } },
        { l: 'Varian', f: function (p) { var a = p.varian.filter(function (v) { return v.aktif; }); return a.length + ' aktif<span class="kecil redup">' + esc(p.ukuran.join(', ')) + (p.opsi.filter(String).length ? ' × ' + p.opsi.filter(String).length + ' ' + esc((p.label_opsi || 'pilihan').toLowerCase()) : '') + '</span>'; } },
        { l: 'Stok', k: 'stok', kanan: true, f: function (p) { var tipis = p.varian.filter(function (v) { return v.aktif && v.stok > 0 && v.stok <= 2; }).length; return '<b>' + p.stok + '</b>' + (p.tipe === 'Ready' && tipis ? '<span class="kecil turun">' + tipis + ' varian menipis</span>' : ''); } },
        { l: 'Komisi mitra', f: function (p) { return '<span class="kecil nowrap">R: ' + esc(teksKomisi(p.komisi_reseller_tipe, p.komisi_reseller)) + '</span><span class="kecil redup nowrap">M: ' + esc(teksKomisi(p.komisi_marketer_tipe, p.komisi_marketer)) + '</span>'; } },
        { l: 'Batch aktif', f: function (p) { return p.batch ? '<a href="#/batch?id=' + esc(p.batch.id) + '">' + esc(p.batch.id) + '</a><span class="kecil redup">' + p.batch.terpesan + ' pcs terpesan' + (p.batch.moq ? ' / min. ' + p.batch.moq : '') + '</span>' : '-'; } }
      ];
      Ekspor.daftar('stok', function () {
        var b = []; saring().forEach(function (p) { p.varian.forEach(function (v) { b.push({ produk: p.nama, seri: namaSeri[p.seri_id] || '', tipe: p.tipe, ukuran: v.ukuran, opsi: v.opsi, warna: v.warna, sku: v.sku, stok: v.stok, modal: v.harga_modal, harga: v.harga || p.harga_dasar || p.harga, aktif: v.aktif ? 'Ya' : 'Tidak' }); }); });
        return { nama: 'stok-produk', judul: 'Stok & Harga per Varian', kolom: [{ l: 'Produk', k: 'produk' }, { l: 'Seri', k: 'seri' }, { l: 'Tipe', k: 'tipe' }, { l: 'Ukuran', k: 'ukuran' }, { l: 'Pilihan', k: 'opsi' }, { l: 'Warna', k: 'warna' }, { l: 'SKU', k: 'sku' }, { l: 'Stok', k: 'stok' }, { l: 'Harga jual', k: 'harga', rp: true }].concat(bolehModal() ? [{ l: 'Harga modal', k: 'modal', rp: true }] : []).concat([{ l: 'Aktif', k: 'aktif' }]), baris: b };
      });
      var tabs = tabPil([['produk', 'Produk', produk.length], ['seri', 'Seri / Koleksi', seri.length]], s.tab);
      if (s.tab === 'seri') {
        c.el.innerHTML = KH('Produk & Stok', 'Seri mengelompokkan beberapa produk dalam satu koleksi, lengkap dengan foto lookbook dan daftar warnanya.', boleh ? '<button class="btn kecil" id="b-seri-baru">' + ikon('plus', 's') + ' Tambah Seri</button>' : '') + tabs +
          (seri.length ? '<div class="grid-seri">' + seri.map(function (x) {
            return '<button type="button" class="kartu-seri" data-seri="' + esc(x.id) + '"><div class="foto">' + (x.foto[0] ? '<img src="' + esc(gambar(x.foto[0], 500)) + '" alt="" loading="lazy">' : ikon('layers', 'xl')) + '</div><div class="info"><div class="baris antara"><b>' + esc(x.nama) + '</b>' + (x.aktif ? '' : '<span class="lencana l-batal">Nonaktif</span>') + '</div>' +
              '<div class="kecil redup">' + x.jumlah_produk + ' produk · ' + x.warna.length + ' warna</div><div class="swatch-baris">' + x.warna.slice(0, 10).map(function (w) { return '<i title="' + esc(w.nama) + '" style="background:' + esc(w.hex) + '"></i>'; }).join('') + '</div></div></button>';
          }).join('') + '</div>' : '<div class="kartu">' + kosong('Belum ada seri', 'Buat seri (mis. Nagomi Series) agar produk satu koleksi tampil bersama di toko dan berbagi daftar warna.', 'layers', boleh ? '<button class="btn mt16" data-seri-baru>' + ikon('plus', 's') + ' Tambah Seri</button>' : '') + '</div>');
        var bs = $('#b-seri-baru', c.el); if (bs) bs.onclick = function () { formSeri(null); };
        c.on('click', '[data-seri-baru]', function () { formSeri(null); });
        c.on('click', '[data-seri]', function (e, b) { if (!boleh) return; formSeri(seri.filter(function (x) { return x.id === b.getAttribute('data-seri'); })[0]); });
        c.on('click', '[data-tab]', function (e, b) { s.tab = b.getAttribute('data-tab'); Router.tampilkan({ diam: true }); });
        return;
      }
      c.el.innerHTML = KH('Produk & Stok', 'Kelola katalog, seri, varian, harga per varian, komisi mitra, dan stok.', Ekspor.tombol('stok') + (boleh ? '<button class="btn kecil" id="b-produk-baru">' + ikon('plus', 's') + ' Tambah Produk</button>' : '')) + tabs +
        '<div class="bilah-alat"><label class="cari">' + ikon('search', 's') + '<input class="inp" id="pr-cari" placeholder="Cari nama, kategori, seri, kode" value="' + esc(s.q) + '"></label><select class="inp" id="pr-tipe"><option value="">Semua tipe</option><option value="PO"' + (s.tipe === 'PO' ? ' selected' : '') + '>Pre-order</option><option value="Ready"' + (s.tipe === 'Ready' ? ' selected' : '') + '>Ready</option></select>' +
        (seri.length ? '<select class="inp" id="pr-seri"><option value="">Semua seri</option>' + seri.map(function (x) { return '<option value="' + esc(x.id) + '"' + (s.seri === x.id ? ' selected' : '') + '>' + esc(x.nama) + '</option>'; }).join('') + '</select>' : '') + '</div><div id="pr-tabel"></div>';
      var tampil = function () { $('#pr-tabel', c.el).innerHTML = tabel(kolom, saring(), { id: 'id', kosong: ['Belum ada produk', 'Tambahkan produk pertama Anda.', 'shirt'] }); };
      tampil();
      $('#pr-cari', c.el).addEventListener('input', debounce(function (e) { s.q = e.target.value.trim(); tampil(); }, 150));
      $('#pr-tipe', c.el).onchange = function (e) { s.tipe = e.target.value; tampil(); };
      if ($('#pr-seri', c.el)) $('#pr-seri', c.el).onchange = function (e) { s.seri = e.target.value; tampil(); };
      c.on('click', '[data-tab]', function (e, b) { s.tab = b.getAttribute('data-tab'); Router.tampilkan({ diam: true }); });
      c.on('click', 'tr[data-id]', function (e, tr) { var p = produk.filter(function (x) { return x.id === tr.getAttribute('data-id'); })[0]; if (boleh) formProduk(p, seri); else lihatStok(p); });
      var nb = $('#b-produk-baru', c.el); if (nb) nb.onclick = function () { formProduk(null, seri); };
    });
  }
});
function lihatStok(p) {
  var op = p.varian.some(function (v) { return v.opsi; });
  Laci.buka({ judul: p.nama, isi: '<div class="tabel-wrap"><table class="tabel"><thead><tr><th>' + esc(p.label_ukuran || 'Ukuran') + '</th>' + (op ? '<th>' + esc(p.label_opsi || 'Pilihan') + '</th>' : '') + '<th>Warna</th><th>SKU</th><th class="kanan">Stok</th></tr></thead><tbody>' + p.varian.filter(function (v) { return v.aktif; }).map(function (v) {
    return '<tr><td>' + esc(v.ukuran) + '</td>' + (op ? '<td>' + esc(v.opsi) + '</td>' : '') + '<td><span class="swatch-bulat" style="background:' + esc(v.warna_hex || '#eee') + '"></span> ' + esc(v.warna || '-') + '</td><td>' + esc(v.sku) + '</td><td class="kanan"><b>' + v.stok + '</b></td></tr>';
  }).join('') + '</tbody></table></div>' });
}

// ---------- Form Seri ----------
function formSeri(sr) {
  var foto = sr ? sr.foto.slice() : [], warna = sr ? sr.warna.map(function (w) { return { nama: w.nama, hex: w.hex, foto: w.foto || '' }; }) : [];
  var gambarFoto = function (el) {
    el.innerHTML = '<div class="foto-daftar">' + foto.map(function (f, i) { return '<div class="foto-item"><img src="' + esc(gambar(f, 300)) + '" alt=""><button type="button" data-hapus-foto="' + i + '" aria-label="Hapus foto">' + ikon('x', 's') + '</button></div>'; }).join('') +
      '<button type="button" class="foto-tambah" data-tambah-foto aria-label="Tambah foto">' + ikon('camera') + '</button></div><span class="bantu">Foto lookbook seri (maks. 12). Foto pertama menjadi sampul koleksi di toko.</span>';
  };
  var gambarWarna = function (el) {
    el.innerHTML = (warna.length ? '<div class="daftar-warna-seri">' + warna.map(function (w, i) {
      return '<div class="baris-warna"><input type="color" class="inp-warna" data-w="' + i + '" data-k="hex" value="' + esc(w.hex || '#D8A7B1') + '" aria-label="Warna ' + esc(w.nama) + '">' +
        '<input class="inp mini" data-w="' + i + '" data-k="nama" value="' + esc(w.nama) + '" aria-label="Nama warna">' +
        '<button type="button" class="foto-warna" data-wfoto="' + i + '" title="Foto warna ini">' + (w.foto ? '<img src="' + esc(gambar(w.foto, 120)) + '" alt="">' : ikon('camera', 's')) + '</button>' +
        '<button type="button" class="btn hantu ikon kecil" data-whapus="' + i + '" aria-label="Hapus warna">' + ikon('trash-2', 's') + '</button></div>';
    }).join('') + '</div>' : '<p class="kecil redup">Belum ada warna.</p>') +
      '<div class="baris wrap mt8"><input class="inp" id="sw-cepat" placeholder="Tambah sekaligus: Beluga #6E6E6E, Shitake #8B7355" style="flex:1;min-width:220px"><button type="button" class="btn sek kecil" data-wtambah>' + ikon('plus', 's') + ' Tambahkan</button></div>' +
      '<span class="bantu">Kode warna (#hex) opsional, bisa dipilih lewat kotak warna. Foto per warna akan tampil saat pembeli memilih warna tersebut.</span>';
  };
  bukaForm({ judul: sr ? 'Ubah seri ' + sr.nama : 'Tambah seri / koleksi', data: sr || { aktif: true }, label: 'Simpan Seri',
    fields: [{ n: 'nama', l: 'Nama seri', wajib: true, ph: 'mis. Nagomi Series' }, { n: 'aktif', l: 'Tampilkan di toko', t: 'cek' },
      { n: 'deskripsi', l: 'Deskripsi koleksi', t: 'textarea', penuh: true, baris: 3, ph: 'Cerita singkat koleksi, bahan, dan keunggulannya.' },
      { t: 'seksi', l: 'Foto lookbook' }, { t: 'html', html: '<div id="sf-foto"></div>' }, { t: 'seksi', l: 'Warna dalam seri ini' }, { t: 'html', html: '<div id="sf-warna"></div>' }],
    siap: function (m) {
      var ef = $('#sf-foto', m.el), ew = $('#sf-warna', m.el); gambarFoto(ef); gambarWarna(ew);
      ef.addEventListener('click', function (e) {
        var h = e.target.closest('[data-hapus-foto]'); if (h) { foto.splice(+h.getAttribute('data-hapus-foto'), 1); gambarFoto(ef); return; }
        if (e.target.closest('[data-tambah-foto]')) { if (foto.length >= 12) return toast('Maksimal 12 foto.', 'peringatan'); unggahGambar('produk', $('[name=nama]', m.el).value || 'seri').then(function (id) { foto.push(id); gambarFoto(ef); toast('Foto terunggah.'); }, function (er) { if (er) galat(er); }); }
      });
      ew.addEventListener('input', function (e) { var t = e.target, i = t.getAttribute('data-w'); if (i !== null) warna[+i][t.getAttribute('data-k')] = t.value; });
      ew.addEventListener('click', function (e) {
        var t = e.target.closest('button'); if (!t) return;
        if (t.hasAttribute('data-whapus')) { warna.splice(+t.getAttribute('data-whapus'), 1); gambarWarna(ew); }
        else if (t.hasAttribute('data-wfoto')) { var i = +t.getAttribute('data-wfoto'); unggahGambar('produk', 'warna_' + warna[i].nama).then(function (id) { warna[i].foto = id; gambarWarna(ew); }, function (er) { if (er) galat(er); }); }
        else if (t.hasAttribute('data-wtambah')) {
          $('#sw-cepat', m.el).value.split(',').forEach(function (x) {
            var mm = x.trim().match(/^(.*?)\s*(#[0-9a-fA-F]{6})?$/); if (!mm || !mm[1].trim()) return;
            var nama = rapikanLabel(mm[1]); if (!warna.some(function (w) { return samaTeks(w.nama, nama); })) warna.push({ nama: nama, hex: mm[2] || '#D8A7B1', foto: '' });
          });
          gambarWarna(ew);
        }
      });
    },
    simpan: function (d) {
      d.foto = foto; d.warna = warna.filter(function (w) { return w.nama.trim(); }); d.aktif = !!d.aktif; if (sr) d.id = sr.id;
      return T('seri.simpan', d).then(function (r) { toast('Seri ' + d.nama + ' disimpan.'); Router.tampilkan({ diam: true }); return r; });
    } });
}

// ---------- Form Produk ----------
function formProduk(p, seri) {
  Promise.all([Q('produsen.list', {}), seri ? Promise.resolve(seri) : Q('seri.list')]).then(function (h) { formProdukIsi(p, h[0], h[1]); }, galat);
}
/** Salinan produk untuk tombol Duplikat: tanpa kode, stok nol, varian baru. */
function salinProduk(p) {
  var o = JSON.parse(JSON.stringify(p));
  delete o.id; o.nama = p.nama + ' (salinan)'; o.batch = null;
  o.varian = o.varian.map(function (v) { v.id = ''; v.sku = ''; v.stok = 0; return v; });
  return o;
}
/** Baca tempelan dari Excel/pricelist. Mendukung tabel (baris = ukuran, kolom = pilihan) dan daftar (pilihan | ukuran | harga). */
function bacaTempelan(teks) {
  var baris = String(teks || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(String).map(function (l) {
    return l.split(/\t|;|\s*\|\s*|\s{2,}/).map(function (x) { return x.trim(); }).filter(String);
  });
  var adaHarga = function (x) { return /\d[\d.,]{3,}/.test(x) && angkaRp(x) >= 1000; };
  var hasil = { ukuran: [], opsi: [], harga: [] }, kepala = null;
  baris.forEach(function (r) {
    var idxH = []; r.forEach(function (x, i) { if (adaHarga(x)) idxH.push(i); });
    if (!idxH.length) { if (r.length >= 2) kepala = r; return; }
    var label = r.slice(0, idxH[0]).map(rapikanLabel);
    if (idxH.length >= 2) {           // bentuk tabel: kolom = pilihan dari baris judul
      var kol = kepala ? kepala.slice(kepala.length - idxH.length).map(rapikanLabel) : idxH.map(function (x, j) { return 'Pilihan ' + (j + 1); });
      idxH.forEach(function (ix, j) { hasil.harga.push({ ukuran: label[0] || 'All Size', opsi: kol[j] || '', harga: angkaRp(r[ix]) }); });
      return;
    }
    var uk = '', op = '';
    if (label.length >= 2) { if (POLA_UKURAN.test(label[1]) || !POLA_UKURAN.test(label[0])) { op = label[0]; uk = label[1]; } else { uk = label[0]; op = label[1]; } }
    else uk = label[0] || 'All Size';
    hasil.harga.push({ ukuran: uk, opsi: op, harga: angkaRp(r[idxH[0]]) });
  });
  hasil.harga.forEach(function (h) { if (!cariTeks(hasil.ukuran, h.ukuran)) hasil.ukuran.push(h.ukuran); if (h.opsi && !cariTeks(hasil.opsi, h.opsi)) hasil.opsi.push(h.opsi); });
  return hasil;
}
function formProdukIsi(p, prd, seri) {
  var modal = bolehModal(), kat = (BOOT.toko.kategori || []).filter(String), foto = p ? p.foto.slice() : [], baru = !(p && p.id);
  var vs = p ? p.varian : [], aktifSaja = vs.filter(function (v) { return v.aktif !== false; }), sumber = aktifSaja.length ? aktifSaja : vs;
  var st = { label_ukuran: (p && p.label_ukuran) || 'Ukuran', label_opsi: (p && p.label_opsi) || '', ukuran: uniqTeks(sumber.map(function (v) { return v.ukuran; })),
    opsi: uniqTeks(sumber.map(function (v) { return v.opsi || ''; })), warna: [], harga: {}, modal: {}, rinci: {}, lihat: 'jual', seri_id: (p && p.seri_id) || '' };
  sumber.forEach(function (v) { if (v.warna && !st.warna.some(function (w) { return w.nama === v.warna; })) st.warna.push({ nama: v.warna, hex: v.warna_hex || '#D8A7B1' }); });
  vs.forEach(function (v) {
    var k = kunciHarga(v.ukuran, v.opsi);
    if (!st.harga[k]) st.harga[k] = v.harga || (p && (p.harga_dasar || p.harga)) || 0;
    if (modal && !st.modal[k]) st.modal[k] = v.harga_modal || 0;
    st.rinci[k + '||' + (v.warna || '')] = { id: v.id || '', stok: v.stok || 0, aktif: v.aktif !== false, sku: v.sku || '' };
  });
  var seriIni = function () { return seri.filter(function (x) { return x.id === st.seri_id; })[0] || null; };
  var kombinasi = function () {
    var out = [], ops = st.opsi.length ? st.opsi : [''], ws = st.warna.length ? st.warna : [{ nama: '', hex: '' }];
    st.ukuran.forEach(function (u) { ops.forEach(function (o) { ws.forEach(function (w) { out.push({ ukuran: u, opsi: o, warna: w.nama, warna_hex: w.hex, kh: kunciHarga(u, o), kv: kunciHarga(u, o) + '||' + w.nama }); }); }); });
    return out;
  };
  var peta = function () { return st.lihat === 'modal' ? st.modal : st.harga; };

  var gambarFoto = function (el) {
    el.innerHTML = '<div class="foto-daftar">' + foto.map(function (f, i) { return '<div class="foto-item"><img src="' + esc(gambar(f, 300)) + '" alt=""><button type="button" data-hapus-foto="' + i + '" aria-label="Hapus foto">' + ikon('x', 's') + '</button></div>'; }).join('') + '<button type="button" class="foto-tambah" data-tambah-foto aria-label="Tambah foto">' + ikon('camera') + '</button></div><span class="bantu">Foto pertama menjadi sampul. Foto per warna diambil dari Seri bila ada.</span>';
  };
  var gambarPengaturan = function (el) {
    el.innerHTML = '<div class="form-grid">' +
      '<div class="fld"><label>Nama pilihan 1</label><input class="inp" data-cfg="label_ukuran" value="' + esc(st.label_ukuran) + '" placeholder="Ukuran"><span class="bantu">Mis. Ukuran, atau "Jenis" untuk khimar.</span></div>' +
      '<div class="fld"><label>Isi pilihan 1 <span class="wajib">*</span></label><input class="inp" data-cfg="ukuran" value="' + esc(st.ukuran.join(', ')) + '" placeholder="XS, S, M, L, XL, XXL"><div class="preset">' + PRESET_UKURAN.map(function (x) { return '<button type="button" class="chip kecil" data-pre-uk="' + esc(x[1]) + '">' + esc(x[0]) + '</button>'; }).join('') + '</div></div>' +
      '<div class="fld"><label>Nama pilihan 2 (opsional)</label><input class="inp" data-cfg="label_opsi" value="' + esc(st.label_opsi) + '" placeholder="mis. Jenis Khimar"><span class="bantu">Kosongkan bila produk hanya punya satu pilihan.</span></div>' +
      '<div class="fld"><label>Isi pilihan 2</label><input class="inp" data-cfg="opsi" value="' + esc(st.opsi.join(', ')) + '" placeholder="FK Standar, FK Jumbo, Khiban Standar, Khiban Jumbo"><div class="preset">' + PRESET_OPSI.map(function (x, i) { return '<button type="button" class="chip kecil" data-pre-op="' + i + '">' + esc(x[0]) + '</button>'; }).join('') + '</div></div>' +
      '<div class="fld penuh"><label>Warna</label><div id="pv-warna"></div></div></div>';
  };
  var gambarWarna = function (el) {
    var sr = seriIni(), sisa = sr ? sr.warna.filter(function (w) { return !st.warna.some(function (x) { return samaTeks(x.nama, w.nama); }); }) : [];
    el.innerHTML = '<div class="chip-warna-daftar">' + st.warna.map(function (w, i) {
      return '<span class="chip-warna"><input type="color" data-whex="' + i + '" value="' + esc(w.hex || '#D8A7B1') + '" aria-label="Kode warna ' + esc(w.nama) + '"><b>' + esc(w.nama) + '</b><button type="button" data-whapus="' + i + '" aria-label="Hapus ' + esc(w.nama) + '">' + ikon('x', 's') + '</button></span>';
    }).join('') + sisa.map(function (w) { return '<button type="button" class="chip-warna tambah" data-wseri="' + esc(w.nama) + '"><i style="background:' + esc(w.hex) + '"></i>' + ikon('plus', 's') + esc(w.nama) + '</button>'; }).join('') +
      (sisa.length > 1 ? '<button type="button" class="btn hantu kecil" data-wseri-semua>Pakai semua warna seri</button>' : '') + '</div>' +
      '<div class="baris wrap mt8"><input class="inp" id="pv-wbaru" placeholder="Warna lain: Dusty Pink #D8A7B1, Sage" style="flex:1;min-width:200px"><button type="button" class="btn sek kecil" data-wtambah>' + ikon('plus', 's') + ' Tambah warna</button></div>' +
      '<span class="bantu">' + (sr ? 'Klik warna bertanda + untuk mengambil warna dari ' + esc(sr.nama) + '. ' : '') + 'Warna tidak mengubah harga. Kosongkan bila produk hanya satu warna.</span>';
  };
  var gambarHarga = function (el) {
    var ops = st.opsi.length ? st.opsi : [''], pm = peta(), kosongN = 0;
    st.ukuran.forEach(function (u) { ops.forEach(function (o) { if (!(st.harga[kunciHarga(u, o)] > 0)) kosongN++; }); });
    el.innerHTML = (!st.ukuran.length ? '<div class="kotak-info">' + ikon('info', 's') + '<span>Isi pilihan 1 (mis. ukuran) dulu, atau tempel pricelist dari Excel di bawah. Tabel harga terbentuk otomatis.</span></div>' :
      '<div class="baris antara wrap mb8">' + (modal ? '<div class="tab-pil kecil" style="margin:0"><button type="button" data-lihat="jual" class="' + (st.lihat === 'jual' ? 'aktif' : '') + '">Harga jual</button><button type="button" data-lihat="modal" class="' + (st.lihat === 'modal' ? 'aktif' : '') + '">Harga modal</button></div>' : '<b>Harga jual</b>') +
      '<span class="kecil ' + (kosongN ? 'turun' : 'redup') + '">' + (st.ukuran.length * ops.length) + ' harga' + (kosongN ? ' · ' + kosongN + ' harga jual masih kosong' : ' · lengkap') + '</span></div>' +
      '<div class="tabel-wrap"><table class="tabel tabel-harga"><thead><tr><th>' + esc(st.label_ukuran || 'Ukuran') + (st.opsi.length ? ' \\ ' + esc(st.label_opsi || 'Pilihan') : '') + '</th>' + ops.map(function (o) { return '<th>' + esc(o || (st.lihat === 'modal' ? 'Harga modal' : 'Harga jual')) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      st.ukuran.map(function (u) { return '<tr><th>' + esc(u) + '</th>' + ops.map(function (o) { var k = kunciHarga(u, o), v = pm[k]; return '<td><input class="inp mini kanan" inputmode="numeric" data-h="' + esc(k) + '" value="' + (v ? angka(v) : '') + '" placeholder="0" aria-label="Harga ' + esc(u + ' ' + o) + '"></td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>' +
      '<details class="alat-harga"><summary>' + ikon('wand-sparkles', 's') + ' Isi cepat</summary><div class="isi">' +
      (st.opsi.length > 1 ? '<p class="kecil">Isi kolom pertama (<b>' + esc(st.opsi[0]) + '</b>), lalu tentukan selisih kolom lain terhadap kolom pertama:</p><div class="baris wrap">' + st.opsi.slice(1).map(function (o, j) { return '<label class="kecil selisih">' + esc(o) + '<input class="inp mini kanan" data-selisih="' + (j + 1) + '" placeholder="+10.000"></label>'; }).join('') + '<button type="button" class="btn sek kecil" data-isi-selisih>Isi kolom lain</button></div>' : '') +
      '<div class="baris wrap mt8"><span class="kecil">Isi semua sel kosong dengan</span><input class="inp mini kanan" id="pv-isi-semua" inputmode="numeric" placeholder="Rp" style="width:120px"><button type="button" class="btn sek kecil" data-isi-kosong>Isi</button></div></div></details>') +
      '<details class="alat-harga"' + (st.ukuran.length ? '' : ' open') + '><summary>' + ikon('clipboard-paste', 's') + ' Tempel dari Excel / pricelist</summary><div class="isi">' +
      '<textarea class="inp" id="pv-tempel" rows="5" placeholder="Salin kolom dari Excel lalu tempel di sini. Contoh:\nFK Standar\tXS\t878.000\nFK Jumbo\tXS\t888.000"></textarea>' +
      '<span class="bantu">Bisa format daftar (Pilihan · Ukuran · Harga) atau tabel (baris = ukuran, kolom = pilihan, baris judul di atas). Ukuran dan pilihan yang belum ada otomatis ditambahkan.</span>' +
      '<div class="baris wrap mt8"><button type="button" class="btn sek kecil" data-tempel="jual">Baca sebagai harga jual</button>' + (modal ? '<button type="button" class="btn hantu kecil" data-tempel="modal">Baca sebagai harga modal</button>' : '') + '</div></div></details>';
  };
  var gambarDaftar = function (el) {
    var kb = kombinasi(), tipe = ($('[name=tipe]', el.closest('form')) || {}).value || (p && p.tipe) || 'Ready', adaOp = st.opsi.length > 0, adaW = st.warna.length > 0;
    el.innerHTML = '<details class="alat-harga"' + (tipe === 'Ready' && kb.length && kb.length <= 30 ? ' open' : '') + '><summary>' + ikon('list', 's') + ' Daftar varian: <b>' + kb.length + '</b> kombinasi' + (tipe === 'Ready' ? ' · isi stok' : '') + '</summary><div class="isi">' +
      (kb.length ? '<div class="tabel-wrap" style="max-height:360px;overflow:auto"><table class="tabel tabel-varian"><thead><tr><th>' + esc(st.label_ukuran) + '</th>' + (adaOp ? '<th>' + esc(st.label_opsi || 'Pilihan') + '</th>' : '') + (adaW ? '<th>Warna</th>' : '') + '<th class="kanan">Harga</th><th style="width:90px">Stok</th><th>Aktif</th></tr></thead><tbody>' + kb.map(function (x) {
        var r = st.rinci[x.kv] || {};
        return '<tr><td>' + esc(x.ukuran) + '</td>' + (adaOp ? '<td>' + esc(x.opsi) + '</td>' : '') + (adaW ? '<td><span class="swatch-bulat" style="background:' + esc(x.warna_hex) + '"></span> ' + esc(x.warna) + '</td>' : '') + '<td class="kanan kecil">' + (st.harga[x.kh] ? rp(st.harga[x.kh]) : '<span class="turun">kosong</span>') + '</td>' +
          '<td><input class="inp mini" type="number" min="0" data-stok="' + esc(x.kv) + '" value="' + (r.stok || 0) + '"></td><td><label class="saklar"><input type="checkbox" data-aktif="' + esc(x.kv) + '"' + (r.aktif === false ? '' : ' checked') + '><span></span></label></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="kecil redup">Varian muncul setelah pilihan diisi.</p>') + '</div></details>';
  };
  var pv = {}, segar = function (bagian) { if (!pv.harga) return; if (bagian !== 'daftar') gambarHarga(pv.harga); gambarDaftar(pv.daftar); };
  var komisiTampil = function (t, n) { return t === 'Rupiah' ? angka(n) : n ? String(n).replace('.', ',') : ''; };
  var data = p ? Object.assign({}, p, { harga_coret: Number(p.harga_coret) > 0 ? p.harga_coret : '', komisi_reseller: komisiTampil(p.komisi_reseller_tipe, p.komisi_reseller), komisi_marketer: komisiTampil(p.komisi_marketer_tipe, p.komisi_marketer) }) : { tipe: 'Ready', aktif: true, kategori: kat[0] };
  var fields = [{ n: 'nama', l: 'Nama produk', wajib: true, penuh: true, ph: 'mis. Sett Gamis Model 1 Nagomi' }, { n: 'kategori', l: 'Kategori', t: 'select', opsi: kat, wajib: true }, { n: 'tipe', l: 'Tipe jual', t: 'select', opsi: [['Ready', 'Ready (stok siap kirim)'], ['PO', 'Pre-order per batch']] },
    { n: 'seri_id', l: 'Seri / koleksi', t: 'select', kosong: 'Tanpa seri', opsi: seri.filter(function (x) { return x.aktif || (p && x.id === p.seri_id); }).map(function (x) { return [x.id, x.nama]; }), bantu: seri.length ? 'Produk satu seri tampil bersama dan bisa memakai warna seri.' : 'Buat seri di tab Seri / Koleksi.' },
    { n: 'produsen_id', l: 'Produsen utama', t: 'select', kosong: 'Belum ditentukan', opsi: prd.filter(function (x) { return benarAktif(x.aktif) || (p && x.id === p.produsen_id); }).map(function (x) { return [x.id, x.nama]; }), bantu: 'Kebutuhan PO produk ini dikelompokkan ke produsen tersebut.' },
    { n: 'harga_coret', l: 'Harga coret (opsional)', t: 'rp', bantu: 'Ditampilkan dicoret di samping harga termurah.' },
    { t: 'seksi', l: 'Varian & harga' }, { t: 'html', html: '<div id="pv-atur"></div>' }, { t: 'html', html: '<div id="pv-harga"></div>' }, { t: 'html', html: '<div id="pv-daftar"></div>' },
    { t: 'seksi', l: 'Komisi mitra untuk produk ini' },
    { n: 'komisi_reseller_tipe', l: 'Komisi reseller', t: 'select', opsi: OPSI_KOMISI }, { n: 'komisi_reseller', l: 'Nilai komisi reseller', ph: 'mis. 5 (persen) atau 50.000 (rupiah)', attr: ' inputmode="decimal"' },
    { n: 'komisi_marketer_tipe', l: 'Komisi marketer', t: 'select', opsi: OPSI_KOMISI }, { n: 'komisi_marketer', l: 'Nilai komisi marketer', ph: 'mis. 5 (persen) atau 30.000 (rupiah)', attr: ' inputmode="decimal"' },
    { t: 'html', html: '<span class="bantu">Persen dihitung dari harga jual varian yang dibeli (setelah voucher). Rupiah dikali jumlah pcs. "Ikuti level" memakai persen komisi level mitra di menu Mitra &amp; Komisi.</span>' },
    { t: 'seksi', l: 'Foto & informasi' }, { t: 'html', html: '<div id="pf-foto"></div>' },
    { n: 'bahan', l: 'Bahan', penuh: true }, { n: 'deskripsi', l: 'Deskripsi', t: 'textarea', penuh: true, baris: 4 },
    { n: 'perawatan', l: 'Perawatan', t: 'textarea', baris: 2 }, { n: 'panduan_ukuran', l: 'Panduan ukuran', t: 'textarea', baris: 2, ph: 'S: LD 96 PB 135 | M: LD 100 PB 138' }, { n: 'aktif', l: 'Tampilkan di toko', t: 'cek', penuh: true }];
  bukaForm({ judul: baru ? (p ? 'Duplikat produk' : 'Tambah produk') : 'Ubah produk ' + p.id, data: data, label: 'Simpan Produk', fields: fields,
    info: !baru ? '<div class="baris antara wrap mb16 kotak-info"><span class="kecil">' + ikon('info', 's') + ' Kode ' + esc(p.id) + ' · ' + p.varian.filter(function (v) { return v.aktif; }).length + ' varian aktif</span><button type="button" class="btn hantu kecil" data-duplikat>' + ikon('copy', 's') + ' Duplikat produk ini</button></div>' :
      p ? '<div class="kotak-info mb16">' + ikon('copy', 's') + '<span>Salinan dari <b>' + esc(p.nama.replace(/ \(salinan\)$/, '')) + '</b>. Ubah nama, harga, atau pilihan seperlunya lalu simpan. Stok dimulai dari nol.</span></div>' : '',
    siap: function (m) {
      var ef = $('#pf-foto', m.el); pv.atur = $('#pv-atur', m.el); pv.harga = $('#pv-harga', m.el); pv.daftar = $('#pv-daftar', m.el);
      gambarFoto(ef); gambarPengaturan(pv.atur); gambarWarna($('#pv-warna', m.el)); segar();
      var dup = $('[data-duplikat]', m.el); if (dup) dup.onclick = function () { m.tutup(); formProdukIsi(salinProduk(p), prd, seri); };
      ef.addEventListener('click', function (e) {
        var h = e.target.closest('[data-hapus-foto]'); if (h) { foto.splice(+h.getAttribute('data-hapus-foto'), 1); gambarFoto(ef); return; }
        if (e.target.closest('[data-tambah-foto]')) unggahGambar('produk', $('[name=nama]', m.el).value || 'produk').then(function (id) { foto.push(id); gambarFoto(ef); toast('Foto terunggah.'); }, function (er) { if (er) galat(er); });
      });
      var sel = $('[name=seri_id]', m.el);
      sel.addEventListener('change', function () { st.seri_id = sel.value; var sr = seriIni(); if (sr && !st.warna.length) st.warna = sr.warna.map(function (w) { return { nama: w.nama, hex: w.hex }; }); gambarWarna($('#pv-warna', m.el)); segar(); });
      $('[name=tipe]', m.el).addEventListener('change', function () { segar('daftar'); });
      // Pengaturan pilihan
      pv.atur.addEventListener('change', function (e) {
        var t = e.target, k = t.getAttribute('data-cfg'); if (!k) return;
        if (k === 'ukuran' || k === 'opsi') { st[k] = daftarKoma(t.value).map(rapikanLabel); t.value = st[k].join(', '); }
        else st[k] = t.value.trim();
        segar();
      });
      pv.atur.addEventListener('input', function (e) { var t = e.target; if (t.hasAttribute('data-whex')) { st.warna[+t.getAttribute('data-whex')].hex = t.value; } });
      pv.atur.addEventListener('click', function (e) {
        var t = e.target.closest('button'); if (!t) return;
        if (t.hasAttribute('data-pre-uk')) { st.ukuran = daftarKoma(t.getAttribute('data-pre-uk')); $('[data-cfg=ukuran]', m.el).value = st.ukuran.join(', '); segar(); }
        else if (t.hasAttribute('data-pre-op')) { var pr = PRESET_OPSI[+t.getAttribute('data-pre-op')]; st.label_opsi = pr[1]; st.opsi = daftarKoma(pr[2]); $('[data-cfg=label_opsi]', m.el).value = st.label_opsi; $('[data-cfg=opsi]', m.el).value = st.opsi.join(', '); segar(); }
        else if (t.hasAttribute('data-whapus')) { st.warna.splice(+t.getAttribute('data-whapus'), 1); gambarWarna($('#pv-warna', m.el)); segar('daftar'); }
        else if (t.hasAttribute('data-wseri')) { var w = seriIni().warna.filter(function (x) { return x.nama === t.getAttribute('data-wseri'); })[0]; if (w) st.warna.push({ nama: w.nama, hex: w.hex }); gambarWarna($('#pv-warna', m.el)); segar('daftar'); }
        else if (t.hasAttribute('data-wseri-semua')) { seriIni().warna.forEach(function (w) { if (!st.warna.some(function (x) { return samaTeks(x.nama, w.nama); })) st.warna.push({ nama: w.nama, hex: w.hex }); }); gambarWarna($('#pv-warna', m.el)); segar('daftar'); }
        else if (t.hasAttribute('data-wtambah')) {
          $('#pv-wbaru', m.el).value.split(',').forEach(function (x) { var mm = x.trim().match(/^(.*?)\s*(#[0-9a-fA-F]{6})?$/); if (!mm || !mm[1].trim()) return; var nama = rapikanLabel(mm[1]); if (!st.warna.some(function (w) { return samaTeks(w.nama, nama); })) st.warna.push({ nama: nama, hex: mm[2] || '#D8A7B1' }); });
          gambarWarna($('#pv-warna', m.el)); segar('daftar');
        }
      });
      // Tabel harga
      pv.harga.addEventListener('input', function (e) {
        var t = e.target, k = t.getAttribute('data-h'); if (k === null) return;
        var n = angkaRp(t.value); t.value = n ? angka(n) : ''; peta()[k] = n;
      });
      pv.harga.addEventListener('change', function (e) { if (e.target.hasAttribute('data-h')) segar('daftar'); });
      pv.harga.addEventListener('click', function (e) {
        var t = e.target.closest('button'); if (!t) return;
        if (t.hasAttribute('data-lihat')) { st.lihat = t.getAttribute('data-lihat'); segar(); }
        else if (t.hasAttribute('data-isi-selisih')) {
          var pm = peta(), n = 0;
          st.ukuran.forEach(function (u) {
            var dasar = pm[kunciHarga(u, st.opsi[0])]; if (!dasar) return;
            st.opsi.slice(1).forEach(function (o, j) { var inp = $('[data-selisih="' + (j + 1) + '"]', pv.harga), raw = inp ? inp.value.trim() : ''; if (raw === '') return; var sel = angkaRp(raw) * (/^-/.test(raw) ? -1 : 1); pm[kunciHarga(u, o)] = Math.max(0, dasar + sel); n++; });
          });
          toast(n ? n + ' harga terisi.' : 'Isi kolom pertama dan selisihnya dulu.', n ? 'sukses' : 'peringatan'); segar();
        }
        else if (t.hasAttribute('data-isi-kosong')) {
          var nilai = angkaRp($('#pv-isi-semua', pv.harga).value), pm2 = peta(), n2 = 0; if (!nilai) return toast('Isi nominalnya dulu.', 'peringatan');
          st.ukuran.forEach(function (u) { (st.opsi.length ? st.opsi : ['']).forEach(function (o) { var k = kunciHarga(u, o); if (!pm2[k]) { pm2[k] = nilai; n2++; } }); });
          toast(n2 + ' sel terisi.'); segar();
        }
        else if (t.hasAttribute('data-tempel')) {
          var mode = t.getAttribute('data-tempel'), h = bacaTempelan($('#pv-tempel', pv.harga).value);
          if (!h.harga.length) return toast('Tidak ada harga yang terbaca. Pastikan tiap baris berisi pilihan dan harga.', 'peringatan');
          h.ukuran.forEach(function (u) { if (!cariTeks(st.ukuran, u)) st.ukuran.push(u); });
          h.opsi.forEach(function (o) { if (!cariTeks(st.opsi, o)) st.opsi.push(o); });
          if (h.opsi.length && !st.label_opsi) st.label_opsi = 'Pilihan';
          var pm3 = mode === 'modal' ? st.modal : st.harga;
          h.harga.forEach(function (x) { pm3[kunciHarga(cariTeks(st.ukuran, x.ukuran), x.opsi ? cariTeks(st.opsi, x.opsi) : '')] = x.harga; });
          gambarPengaturan(pv.atur); gambarWarna($('#pv-warna', m.el)); st.lihat = mode; segar();
          toast(h.harga.length + ' harga terbaca: ' + h.ukuran.length + ' ' + st.label_ukuran.toLowerCase() + (h.opsi.length ? ' × ' + h.opsi.length + ' ' + (st.label_opsi || 'pilihan').toLowerCase() : '') + '.');
        }
      });
      // Daftar varian
      pv.daftar.addEventListener('input', function (e) { var t = e.target, k = t.getAttribute('data-stok'); if (k === null) return; st.rinci[k] = st.rinci[k] || { aktif: true }; st.rinci[k].stok = Math.max(0, +t.value || 0); });
      pv.daftar.addEventListener('change', function (e) { var t = e.target, k = t.getAttribute('data-aktif'); if (k === null) return; st.rinci[k] = st.rinci[k] || { stok: 0 }; st.rinci[k].aktif = t.checked; });
    },
    simpan: function (d) {
      var kb = kombinasi();
      if (!kb.length) { toast('Isi pilihan 1 (mis. ukuran) terlebih dahulu.', 'peringatan'); return Promise.reject(null); }
      var kosongH = kb.filter(function (x) { var r = st.rinci[x.kv]; return (!r || r.aktif !== false) && !(st.harga[x.kh] > 0); });
      if (kosongH.length) { st.lihat = 'jual'; segar(); toast('Masih ada ' + uniqTeks(kosongH.map(function (x) { return x.kh; })).length + ' harga jual kosong di tabel harga.', 'peringatan'); return Promise.reject(null); }
      d.varian = kb.map(function (x) {
        var r = st.rinci[x.kv] || {}, v = { id: r.id || '', ukuran: x.ukuran, opsi: x.opsi, warna: x.warna, warna_hex: x.warna_hex, stok: r.stok || 0, aktif: r.aktif !== false, sku: r.sku || '', harga: st.harga[x.kh] || 0 };
        if (modal) v.harga_modal = st.modal[x.kh] || 0;
        return v;
      });
      d.varian_lengkap = true; d.foto = foto; d.aktif = !!d.aktif; d.label_ukuran = st.label_ukuran || 'Ukuran'; d.label_opsi = st.opsi.length ? (st.label_opsi || 'Pilihan') : '';
      d.harga = Math.min.apply(null, d.varian.filter(function (v) { return v.aktif; }).map(function (v) { return v.harga; }).concat([Infinity])); if (!isFinite(d.harga)) d.harga = d.varian[0].harga;
      ['reseller', 'marketer'].forEach(function (k) { var t = d['komisi_' + k + '_tipe'], raw = String(d['komisi_' + k] || ''); d['komisi_' + k] = t === 'Rupiah' ? angkaRp(raw) : t === 'Persen' ? Number(raw.replace(',', '.').replace(/[^\d.]/g, '')) || 0 : 0; });
      if (!baru) d.id = p.id;
      return T('produk.simpan', d).then(function (r) { toast('Produk ' + r.id + ' disimpan.'); Router.tampilkan({ diam: true }); });
    } });
}
