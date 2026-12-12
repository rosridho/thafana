/**
 * inti.js — Klien API (pola gas-scale-turbo2), lapisan data SWR + batch + dedupe + _sesudah,
 * router hash instan, sesi, dan utilitas UI (toast, modal, format, kompres gambar).
 * Dipakai bersama oleh toko publik (index.html) dan panel internal (admin.html).
 */
var CFG = window.CONFIG || {};

// ---------------- Utilitas ----------------
function $(s, el) { return (el || document).querySelector(s); }
function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function rp(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + 'Rp ' + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function rpSingkat(n) { n = Number(n) || 0; var a = Math.abs(n); return (n < 0 ? '-' : '') + (a >= 1e9 ? (a / 1e9).toFixed(1).replace('.0', '') + ' M' : a >= 1e6 ? (a / 1e6).toFixed(1).replace('.0', '') + ' jt' : a >= 1e3 ? Math.round(a / 1e3) + ' rb' : a); }
/** Label varian: "M · Khiban Jumbo" bila varian punya pilihan kedua. */
function labelVar(v) { return v ? String(v.ukuran || '') + (v.opsi ? ' · ' + v.opsi : '') : ''; }
/** Baca angka rupiah dari teks bebas: "RP 878.000" → 878000, "1.008.000" → 1008000. */
function angkaRp(t) { return Number(String(t || '').replace(/[^\d]/g, '')) || 0; }
function angka(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
var BLN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function keTgl(s) { if (!s) return null; var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/); return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null; }
function tgl(s, jam) { var d = keTgl(s); if (!d) return s || '-'; return d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear() + (jam && String(s).length > 10 ? ' ' + String(s).slice(11, 16) : ''); }
function tglPendek(s) { var d = keTgl(s); return d ? d.getDate() + ' ' + BLN[d.getMonth()] : '-'; }
function hariIniStr(geser) { var d = new Date(); d.setDate(d.getDate() + (geser || 0)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
/** Waktu server selalu WIB (Asia/Jakarta): ubah 'yyyy-MM-dd HH:mm' ke epoch ms agar benar di zona waktu mana pun. */
function keEpoch(s, akhirHari) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/); if (!m) return NaN; var j = m[4] ? +m[4] : (akhirHari ? 23 : 0), n = m[5] ? +m[5] : (akhirHari ? 59 : 0); return Date.UTC(+m[1], +m[2] - 1, +m[3], j - 7, n); }
function sisaWaktu(s) { var t = keEpoch(s, true); if (isNaN(t)) return ''; var ms = t - Date.now(); if (ms <= 0) return 'Ditutup'; var h = Math.floor(ms / 864e5), j = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4); return (h ? h + 'h ' : '') + j + 'j ' + String(m).padStart(2, '0') + 'm'; }
function hp08(v) { var s = String(v || '').replace(/\D/g, ''); if (s.indexOf('62') === 0) s = '0' + s.slice(2); else if (s.charAt(0) === '8') s = '0' + s; return s; }
function hpValid(v) { return /^08\d{8,12}$/.test(hp08(v)); }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function gambar(v, lebar) { if (!v) return ''; v = String(v); if (/^(https?:|data:)/.test(v) || /[\/.]/.test(v)) return v; return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(v) + '&sz=w' + (lebar || 800); }
function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
function lencana(status) {
  var m = { 'Ready': 'l-ready', 'PO': 'l-po', 'Lunas': 'l-lunas', 'Selesai': 'l-selesai', 'Terbit': 'l-lunas', 'Terverifikasi': 'l-lunas', 'Aktif': 'l-sukses', 'Dicairkan': 'l-lunas', 'Diterima Lengkap': 'l-lunas', 'Lolos': 'l-sukses',
    'DP': 'l-dp', 'Menunggu': 'l-menunggu', 'Menunggu Verifikasi': 'l-menunggu', 'Review': 'l-review', 'Tertahan': 'l-menunggu', 'Diajukan': 'l-menunggu', 'Revisi': 'l-menunggu', 'Tutup': 'l-menunggu', 'Diterima Sebagian': 'l-dp',
    'Belum Bayar': 'l-belum', 'Batal': 'l-batal', 'Ditolak': 'l-batal', 'Refund': 'l-batal', 'Gagal': 'l-batal', 'Nonaktif': 'l-batal',
    'Diproses': 'l-proses', 'Dikirim': 'l-kirim', 'Siap Cair': 'l-proses', 'Produksi': 'l-proses', 'Terkirim': 'l-proses', 'Dikonfirmasi': 'l-proses', 'Dikirim Produsen': 'l-proses', 'Siap Kirim': 'l-sukses', 'Dikemas': 'l-proses', 'Buka': 'l-po', 'Antri': 'l-menunggu',
    'Draf': 'l-draf', 'Baru': 'l-primer', 'Bronze': 'l-bronze', 'Silver': 'l-silver', 'Gold': 'l-gold' };
  return '<span class="lencana ' + (m[status] || '') + '">' + esc(status || '-') + '</span>';
}
// ---------------- Dalil: pecah teks Arab & terjemahan per ayat/hadits ----------------
var HURUF_AR = '؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿';
function rapikanSumberDalil(t) { t = String(t || '').replace(/\s+/g, ' ').replace(/^[\s\-–—:;,.]+|[\s\-–—:;,]+$/g, '').trim(); var m = t.match(/^\((.*)\)$/); return m ? m[1].trim() : t; }
function kunciSumberDalil(t) { return String(t || '').split('(')[0].replace(/\s+/g, ' ').replace(/[\s\-–—:;,]+$/, '').trim(); }
/** Teks Arab berisi beberapa dalil yang masing-masing diawali (atau diakhiri) sumbernya, mis. "QS. An-Nur: 31 ... HR. Muslim no. 2128 ...". */
function pecahArab(teks) {
  teks = String(teks || '').trim(); if (!teks) return [];
  if (!new RegExp('[' + HURUF_AR + ']').test(teks)) return [{ sumber: '', arab: teks }];
  var re = new RegExp('[A-Za-z(\\[][^' + HURUF_AR + '\\n]*', 'g'), seg = [], akhir = 0, m;
  while ((m = re.exec(teks))) {
    if (!/[A-Za-z]{2,}/.test(m[0])) continue;
    if (m.index > akhir) seg.push({ t: 'A', s: teks.slice(akhir, m.index) });
    seg.push({ t: 'L', s: m[0] }); akhir = m.index + m[0].length;
  }
  if (akhir < teks.length) seg.push({ t: 'A', s: teks.slice(akhir) });
  var rapi = [];
  seg.forEach(function (x) { if (x.t === 'A' && !x.s.trim() && !/\n/.test(x.s)) return; if (x.t === 'A' && !x.s.trim()) return; var l = rapi[rapi.length - 1]; if (l && l.t === x.t) l.s += ' ' + x.s; else rapi.push({ t: x.t, s: x.s }); });
  var diAkhir = rapi.length && rapi[0].t === 'A', out = [];
  rapi.forEach(function (x, i) {
    if (x.t !== 'A') return;
    var lab = diAkhir ? rapi[i + 1] : rapi[i - 1];
    out.push({ sumber: lab && lab.t === 'L' ? rapikanSumberDalil(lab.s) : '', arab: x.s.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim() });
  });
  return out;
}
function bersihkanTerjemah(t, sumber) {
  t = String(t || '').trim();
  var k = kunciSumberDalil(sumber);
  if (k && t.toLowerCase().indexOf(k.toLowerCase()) === 0) t = t.slice(k.length);
  else { var g = t.match(/^(?:QS|Q\.S|HR|H\.R)\.?\s[^"“\-–—]*?(?=\s[-–—]\s|["“])/i); if (g) t = t.slice(g[0].length); }
  t = t.replace(/^\s*(\([^)]*\))?\s*[-–—:]?\s*/, '');
  var ket = '', m = t.match(/^(terjemah(?:an)?\s+(?:kemenag(?:\s+ri)?|bebas(?:\s+penyusun)?|resmi(?:\s+\S+)?|lpmq|\S+\s+ri)|terj\.\s*\S+)\s*[:.,\-–—]?\s*/i);
  if (m) { ket = m[1].charAt(0).toUpperCase() + m[1].slice(1); t = t.slice(m[0].length); }
  return { terjemah: t.trim(), ket: ket };
}
/** Pasangkan terjemahan ke tiap blok: cocokkan sumbernya, lalu per paragraf, lalu per label QS/HR. */
function pecahDalil(arab, terjemah) {
  var blok = pecahArab(arab), t = String(terjemah || '').trim();
  if (!blok.length) return t ? [{ sumber: '', arab: '', terjemah: t, ket: '' }] : [];
  if (!t) return blok;
  var pasang = function (potong) { potong.forEach(function (x, i) { var b = bersihkanTerjemah(x, blok[i].sumber); blok[i].terjemah = b.terjemah; blok[i].ket = b.ket; }); return blok; };
  if (blok.length === 1) return pasang([t]);
  var low = t.toLowerCase(), pos = [], dari = 0, ok = true;
  blok.forEach(function (b) { var k = kunciSumberDalil(b.sumber).toLowerCase(), i = k ? low.indexOf(k, dari) : -1; if (i < 0) ok = false; else dari = i + k.length; pos.push(i); });
  var iris = function (ps) { return ps.map(function (p0, i) { return t.slice(p0, i + 1 < ps.length ? ps[i + 1] : t.length); }); };
  if (ok) return pasang(iris(pos));
  var par = t.split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(String);
  if (par.length === blok.length) return pasang(par);
  var re = /(^|[\s"”])((?:QS|Q\.S|HR|H\.R)\.?\s)/gi, ps = [], m;
  while ((m = re.exec(t))) ps.push(m.index + m[1].length);
  if (ps.length === blok.length) return pasang(iris(ps));
  blok[blok.length - 1].terjemah = t; return blok;
}
function dalilHtml(blok) {
  return '<div class="dalil-daftar">' + blok.map(function (b) {
    return '<figure class="dalil-blok">' + (b.sumber ? '<figcaption class="dalil-sumber">' + ikon('book-open', 's') + '<span>' + esc(b.sumber) + '</span></figcaption>' : '') +
      (b.arab ? '<p class="arab" dir="rtl" lang="ar">' + esc(b.arab).replace(/\n/g, '<br>') + '</p>' : '') +
      (b.terjemah ? '<p class="terjemah">' + esc(b.terjemah).replace(/\n/g, '<br>') + '</p>' : '') + (b.ket ? '<div class="dalil-ket">' + esc(b.ket) + '</div>' : '') + '</figure>';
  }).join('') + '</div>';
}
function kosong(judul, pesan, ik, tombol) { return '<div class="kosong"><div class="ilus">' + ikon(ik || 'package', 'xl') + '</div><h3>' + esc(judul) + '</h3><p>' + esc(pesan || '') + '</p>' + (tombol || '') + '</div>'; }
function kerangka(jenis) {
  if (jenis === 'grid') return '<div class="grid g2" style="padding:16px">' + [1, 2, 3, 4].map(function () { return '<div><div class="kerangka" style="aspect-ratio:3/4"></div><div class="kerangka mt8" style="height:14px;width:80%"></div><div class="kerangka mt8" style="height:14px;width:50%"></div></div>'; }).join('') + '</div>';
  if (jenis === 'tabel') return '<div class="kartu">' + [1, 2, 3, 4, 5, 6].map(function () { return '<div class="kerangka mb16" style="height:20px"></div>'; }).join('') + '</div>';
  return '<div style="padding:16px"><div class="kerangka" style="height:180px"></div><div class="kerangka mt16" style="height:20px;width:60%"></div><div class="kerangka mt8" style="height:20px;width:40%"></div></div>';
}

// ---------------- Toast, modal, konfirmasi ----------------
function toast(pesan, jenis) {
  var w = $('#toast-wadah'); if (!w) { w = document.createElement('div'); w.id = 'toast-wadah'; document.body.appendChild(w); }
  var t = document.createElement('div'); t.className = 'toast ' + (jenis || 'sukses');
  t.innerHTML = ikon(jenis === 'galat' ? 'circle-alert' : jenis === 'info' ? 'info' : jenis === 'peringatan' ? 'triangle-alert' : 'circle-check', 's') + '<span>' + esc(pesan) + '</span>';
  w.appendChild(t); setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(function () { t.remove(); }, 300); }, jenis === 'galat' ? 5000 : 3200);
}
function galat(e) { toast((e && e.message) || 'Terjadi kesalahan.', 'galat'); }
var Modal = {
  buka: function (o) {
    var lt = document.createElement('div'); lt.className = 'latar';
    lt.innerHTML = '<div class="modal ' + (o.ukuran || '') + '" role="dialog" aria-modal="true"><div class="modal-kepala"><h2>' + esc(o.judul || '') + '</h2><button class="btn hantu ikon kecil" data-tutup aria-label="Tutup">' + ikon('x') + '</button></div><div class="modal-isi">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="modal-kaki">' + o.kaki + '</div>' : '') + '</div>';
    document.body.appendChild(lt); document.body.style.overflow = 'hidden';
    var tutup = function () { lt.remove(); if (!$('.latar')) document.body.style.overflow = ''; if (o.saatTutup) o.saatTutup(); };
    lt.addEventListener('click', function (e) { if (e.target === lt || e.target.closest('[data-tutup]')) tutup(); });
    var m = { el: lt, isi: $('.modal-isi', lt), tutup: tutup };
    if (o.siap) o.siap(m);
    return m;
  }
};
function konfirmasi(judul, pesan, label, bahaya) {
  return new Promise(function (ok) {
    var m = Modal.buka({ judul: judul, ukuran: 'sempit', isi: '<p>' + esc(pesan) + '</p>', kaki: '<button class="btn abu" data-tutup>Batal</button><button class="btn ' + (bahaya ? 'bahaya' : '') + '" data-ya>' + esc(label || 'Ya, lanjutkan') + '</button>', saatTutup: function () { ok(false); } });
    $('[data-ya]', m.el).onclick = function () { m.saatTutup = null; ok(true); m.el.remove(); document.body.style.overflow = ''; };
  });
}
function salin(teks, label) {
  var selesai = function () { toast((label || 'Teks') + ' disalin.'); };
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(teks).then(selesai, function () { salinCadangan(teks, selesai); });
  salinCadangan(teks, selesai);
}
function salinCadangan(teks, cb) { var t = document.createElement('textarea'); t.value = teks; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); cb(); } catch (e) { prompt('Salin teks ini:', teks); } t.remove(); }
function tombolMuat(btn, janji) { if (!btn) return janji; btn.classList.add('memuat'); return janji.then(function (r) { btn.classList.remove('memuat'); return r; }, function (e) { btn.classList.remove('memuat'); throw e; }); }

/** Ambil isian form → objek; data-num = angka. */
function ambilForm(form) {
  var o = {};
  $$('[name]', form).forEach(function (el) {
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else if (el.hasAttribute('data-rp')) o[el.name] = Number(String(el.value).replace(/\D/g, '')) || 0;
    else o[el.name] = el.hasAttribute('data-num') ? Number(String(el.value).replace(',', '.').replace(/[^\d.-]/g, '')) || 0 : el.value.trim();
  });
  return o;
}
function tandaiGalat(form, e) {
  $$('.fld.galat', form).forEach(function (f) { f.classList.remove('galat'); var p = $('.pesan-galat', f); if (p) p.remove(); });
  (e && e.fields || []).forEach(function (n) {
    var el = $('[name="' + n + '"]', form), f = el && el.closest('.fld');
    if (f) { f.classList.add('galat'); f.insertAdjacentHTML('beforeend', '<span class="pesan-galat">' + esc(e.message) + '</span>'); }
  });
}

/** Kompres foto di browser (maks sisi 1280 px, JPEG ±0,8) agar ≤ 1 MB sebelum dikirim. */
function kompresGambar(file, maks, kualitas) {
  maks = maks || 1280; kualitas = kualitas || 0.8;
  return new Promise(function (ok, gagal) {
    if (!file || !/^image\//.test(file.type)) return gagal(new Error('Pilih berkas gambar (JPG/PNG).'));
    var r = new FileReader();
    r.onload = function () {
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        var url = c.toDataURL('image/jpeg', kualitas);
        if (url.length > 1.4e6) url = c.toDataURL('image/jpeg', 0.6);
        ok(url);
      };
      img.onerror = function () { gagal(new Error('Gambar tidak dapat dibaca.')); };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
/** Pasang dropzone pada elemen; panggil cb(dataUrl). */
function pasangDropzone(el, cb) {
  var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none'; el.appendChild(inp);
  var proses = function (f) { kompresGambar(f).then(function (url) { el.innerHTML = '<img src="' + url + '" alt="Pratinjau"><div class="kecil">Ketuk untuk mengganti</div>'; el.appendChild(inp); cb(url); }, galat); };
  el.addEventListener('click', function (e) { if (e.target !== inp) inp.click(); });
  inp.addEventListener('change', function () { if (inp.files[0]) proses(inp.files[0]); });
  el.addEventListener('dragover', function (e) { e.preventDefault(); el.classList.add('aktif'); });
  el.addEventListener('dragleave', function () { el.classList.remove('aktif'); });
  el.addEventListener('drop', function (e) { e.preventDefault(); el.classList.remove('aktif'); if (e.dataTransfer.files[0]) proses(e.dataTransfer.files[0]); });
}

// ---------------- Bilah muat ----------------
var Muat = { n: 0, el: null,
  mulai: function () { this.n++; if (!this.el) { this.el = document.createElement('div'); this.el.id = 'bilah-muat'; document.body.appendChild(this.el); } this.el.classList.add('jalan'); },
  selesai: function () { var s = this; s.n = Math.max(0, s.n - 1); if (!s.n && s.el) { s.el.classList.remove('jalan'); s.el.style.width = '100%'; setTimeout(function () { if (!s.n) { s.el.style.width = '0'; } }, 250); } }
};

// ---------------- Klien API ----------------
var BACA = {};
function aksiBaca(daftar) { daftar.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
aksiBaca('toko.boot toko.katalog toko.produk toko.invoice pesanan.lacak dokumen.verifikasi dakwah.publik dakwah.baca po.publik voucher.cek ' +
  'auth.boot dash.data produk.list seri.list batch.list batch.rekap pesanan.list pesanan.detail berkas.lihat po.list po.detail po.kebutuhan produsen.list hutang.kartu alokasi.lihat kirim.list retur.list ' +
  'pelanggan.list pelanggan.detail mitra.list skema.list komisi.list pencairan.list mitra.beranda mitra.riwayat materi.list dakwah.list pengeluaran.list voucher.list laporan.data ' +
  'setelan.list pengguna.list notif.antrean log.list migrasi.tab migrasi.pindai');
function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
ApiError.prototype = Object.create(Error.prototype);

var Sesi = {
  KUNCI: 'thafana_sesi', token: '', me: null, uid: 'publik',
  muat: function () { try { var o = JSON.parse(localStorage.getItem(this.KUNCI) || 'null'); if (o && o.exp > Date.now()) { this.token = o.token; this.me = o.me; this.uid = o.me.id; } } catch (e) { } API.token = this.token; },
  simpan: function (token, me) { this.token = token; this.me = me; this.uid = me.id; API.token = token; localStorage.setItem(this.KUNCI, JSON.stringify({ token: token, me: me, exp: Date.now() + 12 * 3600e3 })); },
  simpanToken: function (t) { if (!this.me) return; this.simpan(t, this.me); },
  hapus: function () { try { sessionStorage.removeItem('boot_' + this.uid); } catch (e) { } Data.hapusSemua(); localStorage.removeItem(this.KUNCI); this.token = ''; this.me = null; this.uid = 'publik'; API.token = ''; },
  berakhir: function (pesan) { if (!this.token) return; this.hapus(); toast(pesan || 'Sesi berakhir. Silakan masuk kembali.', 'peringatan'); if (window.saatSesiBerakhir) window.saatSesiBerakhir(); },
  bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid) || 'null'); } catch (e) { return null; } },
  simpanBoot: function (b) { try { sessionStorage.setItem('boot_' + this.uid, JSON.stringify(b)); } catch (e) { } }
};

var API = {
  token: '', putus: false, lastMs: 0,
  panggil: function (action, payload, o) {
    o = o || {};
    var self = this, req = { action: action, token: this.token, payload: payload || {} };
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!CFG.GAS_API_URL || /XXXX/.test(CFG.GAS_API_URL)) return Promise.reject(new ApiError('CONFIG', 'Alamat API belum diatur. Isi GAS_API_URL di js/config.js.'));
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
      if (res.ms != null) self.lastMs = res.ms;
      if (res.nq > 0) kurasNotif();
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
        throw new ApiError(er.code, er.message, er.fields);
      }
      if (!BACA[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah);
      return o.lengkap ? res : res.data;
    }, function (err) { if (!o.diam) Muat.selesai(); throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.'); });
  },
  _kirim: function (req, o, coba) {
    var self = this, ctrl = window.AbortController ? new AbortController() : null;
    var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
    var bolehUlang = BACA[req.action] || req.action === 'batch';
    return fetch(CFG.GAS_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons bukan JSON. Periksa URL /exec dan akses "Anyone".'); } })
      .then(function (res) {
        self.putus = false;
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        return res;
      }, function (err) {
        clearTimeout(batas);
        if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        self.putus = true;
        throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons. Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
      });
  },
  hangatkan: function (lingkup) {
    try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000 || !CFG.GAS_API_URL) return;
      sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
  }
};
var kurasNotif = debounce(function () { API.panggil('notif.kuras', {}, { diam: true }).catch(function () { }); }, 600);

// ---------------- Lapisan data: SWR + dedupe + epoch + batch + prefetch ----------------
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
    return this._jaringan(a, p, k, false);
  },
  _jaringan: function (a, p, k, latar) {
    var self = this, ep = this.epoch;
    // Permintaan latar boleh gagal diam-diam (hasil null), tapi pemanggil biasa yang ikut menumpang harus tetap menerima galatnya.
    if (this.inflight[k]) return latar ? this.inflight[k].catch(function () { return null; }) : this.inflight[k];
    var pr = this._antre(a, p, latar).then(function (d) {
      delete self.inflight[k];
      if (ep !== self.epoch && latar) return d;
      var lama = self.c[k], h = hashData(d);
      self.c[k] = { d: d, t: Date.now(), h: h };
      self.simpanSesi();
      if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; throw er; });
    this.inflight[k] = pr; return latar ? pr.catch(function () { return null; }) : pr;
  },
  _antre: function (a, p, diam) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
      self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
    });
  },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
          .then(function (hasil) {
            paket.forEach(function (j, i) {
              var r = hasil[i] || {};
              if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
              if (r.ok) j.ok(r.data);
              else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
            });
          }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil) {
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
    (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
  },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
  prefetch: function (daftar, segera) {
    var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
    if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
  },
  simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o)); } catch (e) { } }, 1200),
  pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
};
function Q(a, p, o) { return Data.ambil(a, p, o); }
function T(a, p, o) { return API.panggil(a, p, o); }

// ---------------- Router hash instan ----------------
var Halaman = {};
var HST = {};          // state filter per halaman
var Router = {
  seq: 0, wadah: null, awal: 'beranda', saatGanti: null,
  daftar: function (id, def) { Halaman[id] = def; },
  urai: function () {
    var h = location.hash.replace(/^#\/?/, ''), qi = h.indexOf('?'), q = {};
    if (qi >= 0) { h.slice(qi + 1).split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); }); h = h.slice(0, qi); }
    var bagian = h.split('/'), id = bagian[0] || this.awal;
    return { id: id, param: bagian.slice(1).join('/'), q: q };
  },
  ke: function (hash) { if (location.hash === hash) this.tampilkan(); else location.hash = hash; },
  tampilkan: function (opsi) {
    opsi = opsi || {};
    var self = this, r = this.urai(), def = Halaman[r.id];
    if (!def) { r = { id: this.awal, param: '', q: {} }; def = Halaman[this.awal]; }
    if (def.bolehkah && !def.bolehkah()) { r = { id: this.awal, param: '', q: {} }; def = Halaman[this.awal]; }
    var seq = ++this.seq, el = document.createElement('div'); el.className = 'isi-hal';
    var basi = function () { return seq !== self.seq; };
    var wadah = this.wadah, diam = !!opsi.diam, ditukar = false;
    var tukar = function () { if (basi() || ditukar) return; ditukar = true; wadah.innerHTML = ''; wadah.appendChild(el); if (!diam) window.scrollTo(0, 0); };
    var tk = diam ? null : setTimeout(function () { if (!ditukar && !basi()) { wadah.innerHTML = kerangka(def.kerangka); } }, 90);
    var ctx = { el: el, id: r.id, param: r.param, q: r.q, basi: basi, diam: diam, hst: (HST[r.id] = HST[r.id] || {}),
      on: function (ev, sel, fn) { el.addEventListener(ev, function (e) { var t = e.target.closest(sel); if (t && el.contains(t)) fn(e, t); }); },
      muatUlang: function () { wadah.style.opacity = '.6'; self.tampilkan({ diam: true }); }
    };
    if (this.saatGanti) this.saatGanti(r, def, diam);
    if (def.judul) document.title = (typeof def.judul === 'function' ? def.judul(r) : def.judul) + ' · ' + (CFG.NAMA_TOKO || "Thafana Syar'i");
    Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
      clearTimeout(tk); wadah.style.opacity = ''; tukar(); if (def.setelah) def.setelah(ctx);
    }, function (e) {
      clearTimeout(tk); wadah.style.opacity = '';
      if (basi()) return;
      el.innerHTML = kosong('Gagal memuat', e.message || 'Terjadi kesalahan.', 'circle-alert', '<button class="btn sek mt16" onclick="Router.muatUlang()">' + ikon('refresh-cw', 's') + ' Coba lagi</button>');
      tukar();
    });
  },
  muatUlang: function () { Data.hapusSemua(); this.tampilkan(); },
  segarkanDiam: debounce(function () { var y = window.scrollY; Router.tampilkan({ diam: true }); setTimeout(function () { window.scrollTo(0, y); }, 50); }, 120),
  mulai: function (wadah, awal) {
    this.wadah = wadah; this.awal = awal || this.awal;
    window.addEventListener('hashchange', function () { Router.tampilkan(); });
    var niat = {};
    ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a) return;
        var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Halaman[id];
        if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
        niat[id] = Date.now(); Data.prefetch(d.muat({ param: a.getAttribute('href').slice(2).split('/').slice(1).join('/'), q: {} }), true);
      }, { passive: true });
    });
    this.tampilkan();
  }
};
