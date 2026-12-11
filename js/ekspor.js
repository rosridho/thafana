/**
 * ekspor.js — Unduh tabel sebagai Excel (SpreadsheetML .xls, terbuka di Excel/Google Sheets), CSV,
 * atau PDF (dialog cetak browser dengan kop Thafana). Semua di browser, tanpa beban server.
 * kolom = [{ l: 'Judul', k: 'kunci' | f: fn(baris) → nilai mentah, rp: true }]
 */
var Ekspor = (function () {
  function nilai(c, b) { var v = c.x ? c.x(b) : c.k ? b[c.k] : ''; return v === undefined || v === null ? '' : v; }
  function unduh(isi, nama, tipe) {
    var blob = new Blob([isi], { type: tipe }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function stempel() { var d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
  function xml(s) { return String(s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); }
  function excel(nama, kolom, baris, judul) {
    var x = '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>' +
      '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
      '<Styles><Style ss:ID="h"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#B5176F" ss:Pattern="Solid"/></Style><Style ss:ID="j"><Font ss:Bold="1" ss:Size="14"/></Style><Style ss:ID="rp"><NumberFormat ss:Format="#,##0"/></Style></Styles>' +
      '<Worksheet ss:Name="' + xml(String(judul || nama).slice(0, 30).replace(/[\\\/?*\[\]:]/g, ' ')) + '"><Table>';
    if (judul) x += '<Row><Cell ss:StyleID="j"><Data ss:Type="String">' + xml(judul) + '</Data></Cell></Row><Row><Cell><Data ss:Type="String">Diunduh ' + xml(new Date().toLocaleString('id-ID')) + '</Data></Cell></Row><Row/>';
    x += '<Row>' + kolom.map(function (c) { return '<Cell ss:StyleID="h"><Data ss:Type="String">' + xml(c.l) + '</Data></Cell>'; }).join('') + '</Row>';
    baris.forEach(function (b) {
      x += '<Row>' + kolom.map(function (c) { var v = nilai(c, b), num = typeof v === 'number' && isFinite(v);
        return '<Cell' + (num && c.rp ? ' ss:StyleID="rp"' : '') + '><Data ss:Type="' + (num ? 'Number' : 'String') + '">' + xml(v) + '</Data></Cell>'; }).join('') + '</Row>';
    });
    x += '</Table></Worksheet></Workbook>';
    unduh(x, nama + '-' + stempel() + '.xls', 'application/vnd.ms-excel');
  }
  function csv(nama, kolom, baris) {
    var q = function (v) { v = String(v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var isi = '﻿' + kolom.map(function (c) { return q(c.l); }).join(';') + '\n' + baris.map(function (b) { return kolom.map(function (c) { return q(nilai(c, b)); }).join(';'); }).join('\n');
    unduh(isi, nama + '-' + stempel() + '.csv', 'text/csv;charset=utf-8');
  }
  /** PDF lewat dialog cetak: tabel rapi + kop toko. htmlTambahan opsional (mis. ringkasan). */
  function pdf(judul, kolom, baris, htmlTambahan, sub) {
    var tabel = '<table><thead><tr>' + kolom.map(function (c) { return '<th' + (c.rp ? ' class="k"' : '') + '>' + esc(c.l) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      baris.map(function (b) { return '<tr>' + kolom.map(function (c) { var v = nilai(c, b); return '<td' + (c.rp ? ' class="k"' : '') + '>' + esc(c.rp && typeof v === 'number' ? rp(v) : v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    cetakHtml(judul, (htmlTambahan || '') + tabel, sub);
  }
  function cetakHtml(judul, isi, sub) {
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    var d = f.contentWindow.document;
    d.open(); d.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(judul) + '</title><style>' +
      'body{font-family:Poppins,Segoe UI,Arial,sans-serif;color:#2F2A2C;margin:24px;font-size:11px}h1{font-family:Marcellus,Georgia,serif;font-weight:400;color:#B5176F;margin:0;font-size:22px}' +
      '.kop{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #B5176F;padding-bottom:8px;margin-bottom:14px}.kop small{color:#6E6669}' +
      'table{width:100%;border-collapse:collapse}th{background:#FBF7F1;text-align:left;font-weight:600;border-bottom:1px solid #EADFE3;padding:6px}td{border-bottom:1px solid #EADFE3;padding:6px;vertical-align:top}.k{text-align:right;white-space:nowrap}' +
      '.ringkas{display:flex;gap:12px;margin-bottom:14px;flex-wrap:wrap}.ringkas div{border:1px solid #EADFE3;border-radius:8px;padding:8px 12px}.ringkas b{display:block;font-size:14px}' +
      '@page{margin:12mm}</style></head><body><div class="kop"><div><h1>Thafana Syar\'i</h1><small>Be Syar\'i With Thafana</small></div><div style="text-align:right"><b style="font-size:14px">' + esc(judul) + '</b><br><small>' + esc(sub || ('Dicetak ' + new Date().toLocaleString('id-ID'))) + '</small></div></div>' + isi + '</body></html>');
    d.close();
    setTimeout(function () { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(function () { f.remove(); }, 2000); }, 300);
  }
  /** Tombol unduh standar: Excel + PDF (+ CSV di menu kecil). sumber() → { judul, kolom, baris, nama } */
  function tombol(id) { return '<div class="baris" style="gap:6px"><button class="btn sek kecil" data-ekspor="xls" data-sumber="' + id + '">' + ikon('file-spreadsheet', 's') + ' Excel</button><button class="btn sek kecil" data-ekspor="pdf" data-sumber="' + id + '">' + ikon('printer', 's') + ' PDF</button></div>'; }
  var SUMBER = {};
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ekspor]'); if (!b) return;
    var s = SUMBER[b.getAttribute('data-sumber')]; if (!s) return;
    var o = s(); if (!o.baris.length) return toast('Tidak ada data untuk diunduh.', 'peringatan');
    if (b.getAttribute('data-ekspor') === 'xls') excel(o.nama, o.kolom, o.baris, o.judul); else if (b.getAttribute('data-ekspor') === 'csv') csv(o.nama, o.kolom, o.baris); else pdf(o.judul, o.kolom, o.baris, o.ringkas, o.sub);
  });
  return { excel: excel, csv: csv, pdf: pdf, cetakHtml: cetakHtml, tombol: tombol, daftar: function (id, fn) { SUMBER[id] = fn; } };
})();
