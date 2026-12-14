/**
 * SMIAS PLU TNBTS — Dashboard Monitoring (backend Google Apps Script) · v2.4
 *
 * Script ini hanya menjadi PENGHUBUNG antara dashboard (GitHub Pages) dan Google Sheet.
 * Tampilan dashboard ada di repositori GitHub; data & pengaturan ada di Sheet.
 *
 * Sheet yang dipakai (dibuat oleh setup()):
 *   Kegiatan    : daftar kegiatan AWP (kode, nama, output, PIC, ..., pagu Jan–Des)
 *   RAB         : rincian anggaran per kegiatan
 *   Checklist   : item checklist dokumen per tahap (1–4)
 *   Pengaturan  : judul, tahun, PIN tim, aturan tenggat, nama output, daftar PIC
 *   Libur       : tanggal libur nasional / cuti bersama (dilewati saat menghitung hari kerja)
 *   Indikator   : indikator Prodoc lanskap (capaian 2027 diperbarui dari dashboard)
 *   Isu         : isu & tindak lanjut (status diperbarui dari dashboard)
 *
 * KAK: tautan di Kegiatan kolom kak_url. Revisi bisa diunggah dari dashboard (aksi uploadKak)
 * atau ditaruh langsung di folder KAK (Pengaturan > folder_kak) dengan nama diawali kode kegiatan,
 * mis. "2.1.1.2.1 SMIAS_KAK_Koordinasi_Januari_2027.docx". Versi lama dipindah ke subfolder "Arsip KAK".
 *   Data        : penyimpanan sinkron (JANGAN diedit manual)
 *   Laporan     : tampilan terbaca, diperbarui otomatis
 *
 * Deploy: Deploy > Manage deployments > Edit > Version: New version
 *         Execute as: Me · Who has access: Anyone
 * Keamanan: setiap permintaan wajib membawa PIN tim (Pengaturan > pin_tim).
 */

var TZ = 'Asia/Jakarta';

/* ======================= SETUP ======================= */

/** Jalankan SEKALI dari editor (pilih "setup" lalu Run). Aman dijalankan ulang: tidak menghapus data. */
function setup() {
  var ss = ss_();
  sheet_('Kegiatan', ['kode', 'nama', 'output', 'pic', 'mekanisme', 'target', 'lokasi',
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']);
  sheet_('RAB', ['kode', 'akun', 'sub_kegiatan', 'uraian', 'rincian', 'harga_satuan', 'jumlah']);
  var ck = sheet_('Checklist', ['tahap', 'kode', 'nama', 'keterangan', 'opsional', 'syarat_selesai', 'aktif']);
  if (ck.getLastRow() < 2) ck.getRange(2, 1, DEFAULT_CHECKLIST.length, 7).setValues(DEFAULT_CHECKLIST);
  var pg = sheet_('Pengaturan', ['kunci', 'nilai', 'keterangan']);
  if (pg.getLastRow() < 2) {
    var pin = String(Math.floor(100000 + Math.random() * 900000));
    var rows = DEFAULT_SETTINGS.map(function (r) { return r[0] === 'pin_tim' ? [r[0], pin, r[2]] : r; });
    pg.getRange(2, 1, rows.length, 3).setValues(rows);
    pg.getRange('B2:B').setNumberFormat('@');
    Logger.log('PIN tim awal: ' + pin + ' (ubah di sheet Pengaturan > pin_tim)');
  }
  sheet_('Libur', ['tanggal', 'keterangan']);
  sheet_('Indikator', IND_HEAD);
  kakCols_();
  renameKak_();
  try { syncKak_(true); } catch (e) { Logger.log('Sinkron folder KAK: ' + e); }
  sheet_('Isu', ISU_HEAD);
  sheet_('Data', ['id', 'json', 'diperbarui_ms', 'oleh']);
  sheet_('Laporan', ['ID']);
  SpreadsheetApp.flush();
  Logger.log('Siap. Spreadsheet: ' + ss.getUrl());
}

var IND_HEAD = ['no', 'outcome', 'indikator', 'satuan', 'baseline', 'target', 'capaian_sd_2026', 'capaian_2027', 'kegiatan_pendukung', 'sumber_verifikasi', 'catatan', 'otomatis', 'diperbarui'];
var ISU_HEAD = ['no', 'kode', 'jenis', 'isu', 'dampak', 'usulan_tindak_lanjut', 'prioritas', 'status', 'ditujukan_ke', 'tindak_lanjut_terakhir', 'diperbarui'];
/** Kolom yang boleh diubah dari dashboard (nama field di record -> nama kolom sheet). */
var MIRROR = {
  ind: { sheet: 'Indikator', head: IND_HEAD, map: { cap: 'capaian_2027', sv: 'sumber_verifikasi', cat: 'catatan' } },
  isu: { sheet: 'Isu', head: ISU_HEAD, map: { kode: 'kode', jenis: 'jenis', isu: 'isu', dampak: 'dampak', usulan: 'usulan_tindak_lanjut', prio: 'prioritas', status: 'status', ke: 'ditujukan_ke', tl: 'tindak_lanjut_terakhir' } }
};

var DEFAULT_CHECKLIST = [
  [1, 'kak', 'KAK disusun', 'Format PMU · diajukan ≤ 2 minggu sebelum kegiatan', 'Tidak', 'Tidak', 'Ya'],
  [1, 'rab', 'RAB terperinci disusun', 'Sesuai AWP/B', 'Tidak', 'Tidak', 'Ya'],
  [1, 'cermat', 'Pencermatan PMU & Finance Officer', 'KAK + RAB dicermati tim PMU', 'Tidak', 'Tidak', 'Ya'],
  [1, 'npc', 'KAK disetujui NPC', '', 'Tidak', 'Tidak', 'Ya'],
  [2, 'um', 'Pengajuan uang muka ke FO', 'Form isian + KAK + RAB · ≤ 10 hari kerja sebelum', 'Tidak', 'Tidak', 'Ya'],
  [2, 'ppd', 'Permohonan penarikan dana disetujui NPC', '', 'Tidak', 'Tidak', 'Ya'],
  [2, 'cair', 'Dana cair dari BPP / PPK', '', 'Tidak', 'Tidak', 'Ya'],
  [2, 'surat', 'Surat undangan / surat tugas', 'Ditandatangani Kepala Balai setelah persetujuan NPC', 'Tidak', 'Tidak', 'Ya'],
  [2, 'fpic', 'Cek safeguard / FPIC (Padiatapa)', 'Bila menyangkut masyarakat adat & lokal', 'Ya', 'Tidak', 'Ya'],
  [3, 'hadir', 'Daftar hadir terpilah gender', '', 'Tidak', 'Tidak', 'Ya'],
  [3, 'foto', 'Dokumentasi foto / video', '', 'Tidak', 'Tidak', 'Ya'],
  [3, 'mom', 'Notulensi / MoM', '', 'Tidak', 'Tidak', 'Ya'],
  [3, 'bast', 'BAST / bukti serah terima', 'Bila ada pengadaan barang/jasa', 'Ya', 'Tidak', 'Ya'],
  [4, 'spj', 'SPJ keuangan disusun', 'Ke FO ≤ 7 hari kerja setelah kegiatan', 'Tidak', 'Ya', 'Ya'],
  [4, 'vfo', 'SPJ diverifikasi Finance Officer', '', 'Tidak', 'Ya', 'Ya'],
  [4, 'sisa', 'Sisa uang muka dikembalikan', 'Ke RPL BP/BPP', 'Ya', 'Tidak', 'Ya'],
  [4, 'lap', 'Laporan kegiatan disusun', '≤ 14 hari kerja setelah kegiatan', 'Tidak', 'Ya', 'Ya'],
  [4, 'me', 'Laporan diperiksa M&E & KM Specialist', '', 'Tidak', 'Ya', 'Ya'],
  [4, 'clr', 'Clearance laporan oleh NPC', '', 'Tidak', 'Ya', 'Ya']
];

var DEFAULT_SETTINGS = [
  ['pin_tim', '', 'PIN yang dimasukkan tim saat pertama membuka dashboard'],
  ['judul', 'SMIAS · PLU TNBTS', 'Judul di kiri atas'],
  ['subjudul', 'Monitoring AWP 2027 · Bromo Tengger Semeru', 'Teks kecil di bawah judul'],
  ['tahun', '2027', 'Tahun AWP yang dipantau'],
  ['nama_tahap_1', 'Administrasi & perencanaan', ''],
  ['nama_tahap_2', 'Pra-kegiatan', ''],
  ['nama_tahap_3', 'Pelaksanaan', ''],
  ['nama_tahap_4', 'Pasca-kegiatan', ''],
  ['tenggat_kak_hari', '14', 'KAK & RAB: hari KALENDER sebelum tanggal mulai'],
  ['tenggat_um_hk', '10', 'Uang muka: hari KERJA sebelum tanggal mulai'],
  ['tenggat_spj_hk', '7', 'SPJ: hari KERJA setelah tanggal selesai'],
  ['tenggat_lap_hk', '14', 'Laporan: hari KERJA setelah tanggal selesai'],
  ['output:2.1', 'Output 2.1.1 · Perencanaan spasial & kajian jalur IAPS', 'Nama output; kunci = 2 angka pertama kode kegiatan'],
  ['output:2.2', 'Output 2.1.2 · Rencana & uji coba pengelolaan IAPS', ''],
  ['output:2.4', 'Output 2.2.1 · Partisipasi masyarakat & swasta', ''],
  ['pic', 'Project Landscape Coordinator; Field Project Officer; Masyarakat Adat Expert; Technical Assistant; GS Specialist', 'Pilihan filter PIC, pisahkan dengan titik koma'],
  ['catatan_kaki', 'GCP/INS/805/GFF · SMIAS · Komponen 2 — lanskap TNBTS', 'Teks di bawah menu kiri'],
  ['folder_kak', '', 'ID atau tautan folder Drive tempat berkas KAK']
];

/* ======================= API ======================= */

function doGet() {
  return json_({ ok: true, app: 'smias-api', v: 2, info: 'Gunakan dashboard di GitHub Pages.' });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return json_({ error: 'bad_request' }); }
  try {
    var cfg = settings_();
    if (!cfg.pin_tim || String(req.pin || '') !== String(cfg.pin_tim)) return json_({ error: 'pin' });
    if (req.action === 'config') return json_(config_(cfg));
    if (req.action === 'since') return json_(getSince_(req.since));
    if (req.action === 'save') return json_(saveRecs_(req.list));
    if (req.action === 'uploadKak') return json_(uploadKak_(req, cfg));
    return json_({ error: 'unknown_action' });
  } catch (err) {
    return json_({ error: 'server', message: String(err && err.message || err) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ======================= KONFIGURASI ======================= */

function settings_() {
  var sh = ss_().getSheetByName('Pengaturan');
  var o = {};
  if (!sh || sh.getLastRow() < 2) return o;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
    if (r[0]) o[String(r[0]).trim()] = String(r[1]).trim();
  });
  return o;
}

function rows_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  var head = v.shift().map(function (h) { return String(h).trim(); });
  return v.filter(function (r) { return String(r[0]).trim() !== ''; }).map(function (r) {
    var o = {};
    head.forEach(function (h, i) {
      var x = r[i];
      if (x instanceof Date) x = Utilities.formatDate(x, TZ, 'yyyy-MM-dd');
      o[h] = x;
    });
    return o;
  });
}

function config_(s) {
  try { syncKak_(false); } catch (e) {}
  var settings = {};
  for (var k in s) if (k !== 'pin_tim') settings[k] = s[k];
  return {
    settings: settings,
    kegiatan: rows_('Kegiatan'),
    rab: rows_('RAB'),
    checklist: rows_('Checklist'),
    libur: rows_('Libur').map(function (r) { return String(r.tanggal); }),
    indikator: rows_('Indikator'),
    isu: rows_('Isu')
  };
}

/* ======================= SINKRON DATA ======================= */

function getSince_(since) {
  since = Number(since) || 0;
  var d = sheet_('Data', ['id', 'json', 'diperbarui_ms', 'oleh']);
  var n = d.getLastRow() - 1, out = [], maxT = since;
  if (n > 0) {
    var vals = d.getRange(2, 1, n, 3).getValues();
    for (var i = 0; i < vals.length; i++) {
      var t = Number(vals[i][2]) || 0;
      if (t > maxT) maxT = t;
      if (t > since && vals[i][0]) {
        try { out.push({ id: String(vals[i][0]), rec: JSON.parse(vals[i][1]), t: t }); } catch (x) {}
      }
    }
  }
  return { recs: out, now: maxT };
}

function saveRecs_(list) {
  if (!list || !list.length) return { recs: [], now: 0 };
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var d = sheet_('Data', ['id', 'json', 'diperbarui_ms', 'oleh']);
    var n = d.getLastRow() - 1, idx = {};
    var vals = n > 0 ? d.getRange(2, 1, n, 4).getValues() : [];
    for (var i = 0; i < vals.length; i++) idx[String(vals[i][0])] = i;
    var out = [], lap = [], now = Date.now();
    list.slice(0, 300).forEach(function (it) {
      if (!it || !/^([\d.]+_[A-Za-z0-9]+|(ind|isu)_[A-Za-z0-9]+)$/.test(String(it.id))) return;
      var id = String(it.id), cur = null;
      if (idx[id] !== undefined) { try { cur = JSON.parse(vals[idx[id]][1]); } catch (x) {} }
      var m = merge_(cur, it.rec);
      var row = [id, JSON.stringify(m), now, String((m.i && m.i.by) || '').slice(0, 80)];
      if (idx[id] !== undefined) vals[idx[id]] = row; else { idx[id] = vals.length; vals.push(row); }
      out.push({ id: id, rec: m, t: now });
      if (it.row && typeof it.row === 'object') lap.push({ id: id, row: it.row });
      if (/^(ind|isu)_/.test(id)) mirror_(id, m.i || {});
    });
    if (vals.length) d.getRange(2, 1, vals.length, 4).setValues(vals);
    writeLaporan_(lap);
    return { recs: out, now: now };
  } finally {
    lock.releaseLock();
  }
}

/** Menulis perubahan indikator/isu kembali ke sheet-nya agar sheet tetap terbaca. */
function mirror_(id, i) {
  var kind = id.slice(0, 3), no = id.slice(4), cfg = MIRROR[kind];
  if (!cfg) return;
  var sh = sheet_(cfg.sheet, cfg.head);
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  var n = sh.getLastRow() - 1;
  var nos = n > 0 ? sh.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return String(r[0]).trim(); }) : [];
  var at = nos.indexOf(no), row;
  if (at < 0) { row = head.map(function () { return ''; }); row[0] = no; at = nos.length; }
  else row = sh.getRange(at + 2, 1, 1, head.length).getValues()[0];
  for (var f in cfg.map) {
    if (i[f] === undefined) continue;
    var c = head.indexOf(cfg.map[f]);
    if (c >= 0) row[c] = String(i[f]).slice(0, 2000);
  }
  var cu = head.indexOf('diperbarui');
  if (cu >= 0) row[cu] = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm') + (i.by ? ' · ' + String(i.by).slice(0, 60) : '');
  sh.getRange(at + 2, 1, 1, head.length).setValues([row]);
}

/* ======================= KAK ======================= */

var KODE_RE = /^(\d+\.\d+\.\d+\.\d+\.\d+)[\s_-]/;
var KAK_MIME = /(msword|wordprocessingml|pdf|google-apps\.document)/;

/** Memastikan kolom kak_url, kak_diperbarui, kak_oleh ada di sheet Kegiatan. Mengembalikan indeks kolom (1-based). */
function kakCols_() {
  var sh = ss_().getSheetByName('Kegiatan');
  var last = Math.max(sh.getLastColumn(), 1);
  var head = sh.getRange(1, 1, 1, last).getValues()[0].map(function (h) { return String(h).trim(); });
  var out = {};
  ['kak_url', 'kak_diperbarui', 'kak_oleh'].forEach(function (k) {
    var i = head.indexOf(k);
    if (i < 0) { head.push(k); i = head.length - 1; sh.getRange(1, i + 1).setValue(k).setFontWeight('bold'); }
    out[k] = i + 1;
  });
  return { sh: sh, col: out };
}

function kakFolder_() {
  var id = String(settings_().folder_kak || '').trim();
  var m = /[-\w]{25,}/.exec(id);
  return m ? DriveApp.getFolderById(m[0]) : null;
}

function arsip_(folder) {
  var it = folder.getFoldersByName('Arsip KAK');
  return it.hasNext() ? it.next() : folder.createFolder('Arsip KAK');
}

function fileId_(url) { var m = /\/d\/([-\w]{25,})/.exec(String(url || '')) || /[?&]id=([-\w]{25,})/.exec(String(url || '')); return m ? m[1] : ''; }

/** Baris Kegiatan: peta kode -> nomor baris (2-based). */
function kegRows_(sh) {
  var n = sh.getLastRow() - 1, map = {};
  if (n < 1) return map;
  sh.getRange(2, 1, n, 1).getDisplayValues().forEach(function (r, i) { var k = String(r[0]).trim(); if (k) map[k] = i + 2; });
  return map;
}

function setKak_(kc, row, file, by) {
  kc.sh.getRange(row, kc.col.kak_url).setValue(file.getUrl());
  kc.sh.getRange(row, kc.col.kak_diperbarui).setValue(Utilities.formatDate(file.getLastUpdated(), TZ, 'yyyy-MM-dd HH:mm'));
  kc.sh.getRange(row, kc.col.kak_oleh).setValue(String(by || '').slice(0, 80));
}

/** Unggah revisi KAK dari dashboard. */
function uploadKak_(req, cfg) {
  var kode = String(req.kode || '').trim();
  var name = String(req.name || '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 180);
  var mime = String(req.mime || '');
  if (!/^\d+(\.\d+){4}$/.test(kode) || !name || !req.data) return { error: 'bad_request' };
  if (!KAK_MIME.test(mime) && !/\.(docx?|pdf)$/i.test(name)) return { error: 'tipe', message: 'Hanya .doc, .docx atau .pdf' };
  var folder = kakFolder_();
  if (!folder) return { error: 'folder', message: 'folder_kak belum diisi di sheet Pengaturan' };
  var bytes = Utilities.base64Decode(String(req.data));
  if (bytes.length > 15 * 1024 * 1024) return { error: 'besar', message: 'Maksimal 15 MB' };
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var kc = kakCols_(), rows = kegRows_(kc.sh), row = rows[kode];
    if (!row) return { error: 'kode', message: 'Kode kegiatan tidak ditemukan' };
    if (name.indexOf(kode) !== 0) name = kode + ' ' + name;
    var file = folder.createFile(Utilities.newBlob(bytes, mime || 'application/octet-stream', name));
    file.setDescription('Diunggah dari dashboard oleh ' + String(req.by || '-') + ' · ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'));
    var oldId = fileId_(kc.sh.getRange(row, kc.col.kak_url).getValue());
    if (oldId && oldId !== file.getId()) { try { DriveApp.getFileById(oldId).moveTo(arsip_(folder)); } catch (e) {} }
    setKak_(kc, row, file, req.by || 'dashboard');
    CacheService.getScriptCache().remove('kakSync');
    return { ok: true, url: file.getUrl(), upd: Utilities.formatDate(file.getLastUpdated(), TZ, 'yyyy-MM-dd HH:mm'), oleh: String(req.by || '') };
  } finally { lock.releaseLock(); }
}

/**
 * Memindai folder KAK: berkas yang namanya diawali kode kegiatan dan lebih baru dari tautan sekarang
 * menjadi tautan KAK baru (versi lama dipindah ke Arsip KAK). Juga memperbarui tanggal revisi
 * bila berkas yang sama diedit atau diunggah versi barunya. Berjalan paling sering tiap 5 menit.
 */
function syncKak_(force) {
  var cache = CacheService.getScriptCache();
  if (!force && cache.get('kakSync')) return;
  cache.put('kakSync', '1', 300);
  var folder = kakFolder_();
  var kc = kakCols_(), rows = kegRows_(kc.sh);
  var n = kc.sh.getLastRow() - 1;
  if (n < 1) return;
  var urls = kc.sh.getRange(2, kc.col.kak_url, n, 1).getValues();
  var upds = kc.sh.getRange(2, kc.col.kak_diperbarui, n, 1).getDisplayValues();
  var latest = {};
  if (folder) {
    var files = folder.getFiles();
    while (files.hasNext()) {
      var f = files.next(), m = KODE_RE.exec(f.getName());
      if (!m || !rows[m[1]] || !KAK_MIME.test(f.getMimeType())) continue;
      if (!latest[m[1]] || f.getLastUpdated() > latest[m[1]].getLastUpdated()) latest[m[1]] = f;
    }
  }
  Object.keys(rows).forEach(function (kode) {
    var row = rows[kode], i = row - 2, curId = fileId_(urls[i][0]), cand = latest[kode], cur = null;
    if (curId) { try { cur = DriveApp.getFileById(curId); } catch (e) { cur = null; } }
    if (cand && (!cur || (cand.getId() !== curId && cand.getLastUpdated() > cur.getLastUpdated()))) {
      if (cur && folder) { try { cur.moveTo(arsip_(folder)); } catch (e) {} }
      setKak_(kc, row, cand, 'folder Drive');
    } else if (cur) {
      var u = Utilities.formatDate(cur.getLastUpdated(), TZ, 'yyyy-MM-dd HH:mm');
      if (u !== String(upds[i][0]).trim()) kc.sh.getRange(row, kc.col.kak_diperbarui).setValue(u);
    }
  });
}

/** Sekali jalan (dari setup): memberi awalan kode pada nama berkas KAK yang sudah ditautkan. */
function renameKak_() {
  var kc = kakCols_(), rows = kegRows_(kc.sh);
  Object.keys(rows).forEach(function (kode) {
    var id = fileId_(kc.sh.getRange(rows[kode], kc.col.kak_url).getValue());
    if (!id) return;
    try {
      var f = DriveApp.getFileById(id);
      if (f.getName().indexOf(kode) !== 0) f.setName(kode + ' ' + f.getName());
    } catch (e) { Logger.log('Tidak bisa mengganti nama ' + kode + ': ' + e); }
  });
}

function merge_(a, b) {
  if (!b || typeof b !== 'object') return a || { i: {}, d: {} };
  if (!a) return { i: b.i || {}, d: b.d || {} };
  var o = { i: ((b.i || {}).t || 0) > ((a.i || {}).t || 0) ? (b.i || {}) : (a.i || {}), d: {} }, k;
  var ad = a.d || {}, bd = b.d || {};
  for (k in ad) o.d[k] = ad[k];
  for (k in bd) if (((bd[k] || {}).t || 0) > ((o.d[k] || {}).t || 0)) o.d[k] = bd[k];
  return o;
}

function writeLaporan_(rows) {
  if (!rows.length) return;
  var l = sheet_('Laporan', ['ID']);
  var keys = Object.keys(rows[0].row), head = ['ID'].concat(keys);
  var cur = l.getRange(1, 1, 1, Math.max(l.getLastColumn(), 1)).getValues()[0];
  if (cur.join('|') !== head.join('|')) {
    var keep = l.getLastRow() > 1 ? l.getRange(2, 1, l.getLastRow() - 1, 1).getValues() : [];
    l.clear();
    l.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e5f1e9');
    l.setFrozenRows(1);
    if (keep.length) l.getRange(2, 1, keep.length, 1).setValues(keep);
  }
  var n = l.getLastRow() - 1;
  var ids = n > 0 ? l.getRange(2, 1, n, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  rows.forEach(function (r) {
    var line = [r.id].concat(keys.map(function (k) { var v = r.row[k]; return v == null ? '' : v; }));
    var at = ids.indexOf(r.id);
    if (at < 0) { at = ids.length; ids.push(r.id); }
    l.getRange(at + 2, 1, 1, line.length).setValues([line]);
  });
}

/* ======================= UTIL ======================= */

function ss_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SS_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { props.deleteProperty('SS_ID'); } }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) ss = SpreadsheetApp.create('SMIAS TNBTS Monitoring AWP 2027');
  props.setProperty('SS_ID', ss.getId());
  return ss;
}

function sheet_(name, head) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e5f1e9');
    sh.setFrozenRows(1);
  }
  return sh;
}
