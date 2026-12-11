/**
 * grafik.js — Grafik SVG ringan tanpa pustaka luar: garis (crosshair + tooltip), batang berkelompok,
 * batang horizontal, dan sparkline. Palet kategori tervalidasi (CVD & kontras) dengan urutan tetap.
 */
var SERI_WARNA = ['#B5176F', '#2F78B5', '#C08A2A', '#6B5BB5'];
var Grafik = (function () {
  var tip;
  function tooltip(html, x, y) {
    if (!tip) { tip = document.createElement('div'); tip.className = 'grafik-tip'; document.body.appendChild(tip); }
    if (!html) { tip.style.display = 'none'; return; }
    tip.innerHTML = html; tip.style.display = 'block';
    var w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, x + 14)) + 'px';
    tip.style.top = Math.max(8, y - h - 12) + window.scrollY + 'px';
  }
  function legenda(seri) {
    if (seri.length < 2) return '';
    return '<div class="grafik-legenda">' + seri.map(function (s, i) { return '<span><i style="background:' + (s.warna || SERI_WARNA[i]) + '"></i>' + esc(s.nama) + '</span>'; }).join('') + '</div>';
  }
  function skala(maks) {
    if (maks <= 0) return { maks: 1, langkah: [0, 1] };
    var p = Math.pow(10, Math.floor(Math.log10(maks))), n = maks / p, t = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10, atas = t * p;
    var l = [0, atas / 4, atas / 2, atas * 3 / 4, atas];
    return { maks: atas, langkah: l };
  }
  function pasang(el, gambar) {
    el.classList.add('grafik');
    var lebarTerakhir = 0;
    var jalan = function () { var w = el.clientWidth; if (!w || w === lebarTerakhir) return; lebarTerakhir = w; gambar(w); };
    if (window.ResizeObserver) { var ro = new ResizeObserver(jalan); ro.observe(el); } else setTimeout(jalan, 50);
    requestAnimationFrame(jalan);
  }
  /** Grafik garis: o = { label:[], seri:[{nama, data:[]}], format, tinggi } */
  function garis(el, o) {
    pasang(el, function (W) {
      var H = o.tinggi || 240, kiri = 52, kanan = 16, atas = 14, bawah = 28, f = o.format || angka;
      var semua = []; o.seri.forEach(function (s) { semua = semua.concat(s.data); });
      var sk = skala(Math.max.apply(null, semua.concat([0]))), n = o.label.length;
      var x = function (i) { return kiri + (n <= 1 ? (W - kiri - kanan) / 2 : i * (W - kiri - kanan) / (n - 1)); };
      var y = function (v) { return atas + (H - atas - bawah) * (1 - v / sk.maks); };
      var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(o.judul || 'Grafik garis') + '">';
      sk.langkah.forEach(function (v) { svg += '<line x1="' + kiri + '" x2="' + (W - kanan) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="g-grid"/><text x="' + (kiri - 8) + '" y="' + (y(v) + 4) + '" class="g-sumbu" text-anchor="end">' + esc(rpSingkat(v)) + '</text>'; });
      var tiap = Math.ceil(n / Math.max(1, Math.floor((W - kiri) / 64)));
      o.label.forEach(function (l, i) { if (i % tiap === 0 || i === n - 1) svg += '<text x="' + x(i) + '" y="' + (H - 8) + '" class="g-sumbu" text-anchor="middle">' + esc(l) + '</text>'; });
      o.seri.forEach(function (s, si) {
        var w = s.warna || SERI_WARNA[si], d = s.data.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
        if (si === 0 && o.area !== false) svg += '<path d="' + d + ' L' + x(n - 1) + ' ' + y(0) + ' L' + x(0) + ' ' + y(0) + 'Z" fill="' + w + '" opacity=".08"/>';
        svg += '<path d="' + d + '" fill="none" stroke="' + w + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
        if (n <= 12) s.data.forEach(function (v, i) { svg += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="4" fill="' + w + '" stroke="#fff" stroke-width="2"/>'; });
      });
      svg += '<line class="g-silang" x1="0" x2="0" y1="' + atas + '" y2="' + (H - bawah) + '" style="display:none"/><rect x="' + kiri + '" y="0" width="' + (W - kiri - kanan) + '" height="' + H + '" fill="transparent" class="g-tangkap"/></svg>';
      el.innerHTML = svg + legenda(o.seri);
      var r = $('.g-tangkap', el), sil = $('.g-silang', el);
      var gerak = function (e) {
        var b = el.querySelector('svg').getBoundingClientRect(), px = (e.touches ? e.touches[0].clientX : e.clientX) - b.left;
        var i = Math.max(0, Math.min(n - 1, Math.round((px - kiri) / ((W - kiri - kanan) / Math.max(1, n - 1)))));
        sil.setAttribute('x1', x(i)); sil.setAttribute('x2', x(i)); sil.style.display = '';
        tooltip('<b>' + esc(o.labelPanjang ? o.labelPanjang[i] : o.label[i]) + '</b>' + o.seri.map(function (s, si) { return '<div><i style="background:' + (s.warna || SERI_WARNA[si]) + '"></i>' + esc(s.nama) + '<b>' + esc(f(s.data[i])) + '</b></div>'; }).join(''), b.left + x(i), b.top + atas + 20);
      };
      r.addEventListener('mousemove', gerak); r.addEventListener('touchmove', gerak, { passive: true });
      r.addEventListener('mouseleave', function () { sil.style.display = 'none'; tooltip(''); });
    });
  }
  /** Batang berkelompok vertikal: o = { label:[], seri:[{nama,data}], format, tinggi } */
  function batang(el, o) {
    pasang(el, function (W) {
      var H = o.tinggi || 240, kiri = 52, kanan = 12, atas = 14, bawah = 30, f = o.format || angka;
      var semua = []; o.seri.forEach(function (s) { semua = semua.concat(s.data); });
      var sk = skala(Math.max.apply(null, semua.concat([0]))), n = o.label.length, m = o.seri.length;
      var grupW = (W - kiri - kanan) / Math.max(1, n), bw = Math.min(36, (grupW * 0.7 - (m - 1) * 2) / m);
      var y = function (v) { return atas + (H - atas - bawah) * (1 - Math.max(0, v) / sk.maks); };
      var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(o.judul || 'Grafik batang') + '">';
      sk.langkah.forEach(function (v) { svg += '<line x1="' + kiri + '" x2="' + (W - kanan) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="g-grid"/><text x="' + (kiri - 8) + '" y="' + (y(v) + 4) + '" class="g-sumbu" text-anchor="end">' + esc(rpSingkat(v)) + '</text>'; });
      o.label.forEach(function (l, i) {
        var gx = kiri + i * grupW + (grupW - (bw * m + (m - 1) * 2)) / 2;
        o.seri.forEach(function (s, si) {
          var v = s.data[i] || 0, bx = gx + si * (bw + 2), by = y(v), bh = Math.max(0, y(0) - by), rr = Math.min(4, bw / 2, bh);
          svg += '<path class="g-batang" data-i="' + i + '" d="M' + bx + ' ' + y(0) + ' V' + (by + rr) + ' Q' + bx + ' ' + by + ' ' + (bx + rr) + ' ' + by + ' H' + (bx + bw - rr) + ' Q' + (bx + bw) + ' ' + by + ' ' + (bx + bw) + ' ' + (by + rr) + ' V' + y(0) + 'Z" fill="' + (s.warna || SERI_WARNA[si]) + '"/>';
        });
        var lb = String(l); if (lb.length > 14) lb = lb.slice(0, 13) + '…';
        svg += '<text x="' + (kiri + i * grupW + grupW / 2) + '" y="' + (H - 10) + '" class="g-sumbu" text-anchor="middle">' + esc(lb) + '</text>';
        svg += '<rect class="g-tangkap" data-i="' + i + '" x="' + (kiri + i * grupW) + '" y="' + atas + '" width="' + grupW + '" height="' + (H - atas - bawah) + '" fill="transparent"/>';
      });
      el.innerHTML = svg + '</svg>' + legenda(o.seri);
      $$('.g-tangkap', el).forEach(function (r) {
        r.addEventListener('mousemove', function (e) { var i = +r.getAttribute('data-i'); tooltip('<b>' + esc(o.label[i]) + '</b>' + o.seri.map(function (s, si) { return '<div><i style="background:' + (s.warna || SERI_WARNA[si]) + '"></i>' + esc(s.nama) + '<b>' + esc(f(s.data[i] || 0)) + '</b></div>'; }).join(''), e.clientX, e.clientY); });
        r.addEventListener('mouseleave', function () { tooltip(''); });
      });
    });
  }
  /** Batang horizontal satu seri dengan label langsung: o = { baris:[{label, nilai, sub}], format, warna } */
  function hbar(el, o) {
    var f = o.format || angka, maks = Math.max.apply(null, o.baris.map(function (b) { return b.nilai; }).concat([1]));
    el.classList.add('grafik');
    el.innerHTML = o.baris.length ? '<div class="hbar">' + o.baris.map(function (b) {
      return '<div class="hbar-baris" title="' + esc(b.label + ': ' + f(b.nilai)) + '"><div class="hbar-label">' + esc(b.label) + (b.sub ? '<span>' + esc(b.sub) + '</span>' : '') + '</div><div class="hbar-rel"><i style="width:' + Math.max(1, b.nilai / maks * 100) + '%;background:' + (o.warna || SERI_WARNA[0]) + '"></i></div><div class="hbar-nilai">' + esc(f(b.nilai)) + '</div></div>';
    }).join('') + '</div>' : '<p class="redup kecil">Belum ada data.</p>';
  }
  /** Sparkline SVG kecil untuk kartu KPI. */
  function spark(data, warna) {
    if (!data || data.length < 2) return '';
    var W = 96, H = 30, mx = Math.max.apply(null, data), mn = Math.min.apply(null, data), rg = mx - mn || 1;
    var d = data.map(function (v, i) { return (i ? 'L' : 'M') + (i * W / (data.length - 1)).toFixed(1) + ' ' + (H - 3 - (v - mn) / rg * (H - 6)).toFixed(1); }).join(' ');
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true"><path d="' + d + '" fill="none" stroke="' + (warna || SERI_WARNA[0]) + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  return { garis: garis, batang: batang, hbar: hbar, spark: spark, tooltip: tooltip };
})();
