/**
 * SMIAS PLU TNBTS — Dashboard Monitoring (backend Google Apps Script) · v2.5.2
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
 * v2.5.2: sinkron folder KAK juga memindah versi lama (berkas berawalan kode yang sama, lebih lama dari
 *         KAK yang ditautkan) ke subfolder Arsip KAK, agar folder utama hanya berisi KAK terbaru.
 * v2.5: unggah dokumen checklist (aksi uploadDoc → folder Pengaturan > folder_dok),
 *       draf laporan kegiatan (aksi laporan → Google Doc), sheet Lokasi untuk peta,
 *       fungsi harian() = email pengingat tenggat + sinkron Google Calendar.
 *       Jalankan pasangPemicu() SEKALI dari editor untuk mengaktifkan harian() tiap pagi.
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
  var lk = sheet_('Lokasi', LOK_HEAD);
  if (lk.getLastRow() < 2) lk.getRange(2, 1, DEFAULT_LOKASI.length, LOK_HEAD.length).setValues(DEFAULT_LOKASI);
  DEFAULT_SETTINGS_V25.forEach(function (r) { if (settings_()[r[0]] === undefined) setSetting_(r[0], r[1], r[2]); });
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
    if (req.action === 'uploadDoc') return json_(uploadDoc_(req, cfg));
    if (req.action === 'laporan') return json_(laporan_(req, cfg));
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
  for (var k in s) if (k !== 'pin_tim' && k.indexOf('email') !== 0) settings[k] = s[k];
  return {
    settings: settings,
    kegiatan: rows_('Kegiatan'),
    rab: rows_('RAB'),
    checklist: rows_('Checklist'),
    libur: rows_('Libur').map(function (r) { return String(r.tanggal); }),
    indikator: rows_('Indikator'),
    isu: rows_('Isu'),
    lokasi: rows_('Lokasi')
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
  var latest = {}, semua = {};
  if (folder) {
    var files = folder.getFiles();
    while (files.hasNext()) {
      var f = files.next(), m = KODE_RE.exec(f.getName());
      if (!m || !rows[m[1]] || !KAK_MIME.test(f.getMimeType())) continue;
      (semua[m[1]] = semua[m[1]] || []).push(f);
      if (!latest[m[1]] || f.getLastUpdated() > latest[m[1]].getLastUpdated()) latest[m[1]] = f;
    }
  }
  Object.keys(rows).forEach(function (kode) {
    var row = rows[kode], i = row - 2, curId = fileId_(urls[i][0]), cand = latest[kode], cur = null;
    if (curId) { try { cur = DriveApp.getFileById(curId); } catch (e) { cur = null; } }
    var aktif = cur;
    if (cand && (!cur || (cand.getId() !== curId && cand.getLastUpdated() > cur.getLastUpdated()))) {
      if (cur && folder) { try { cur.moveTo(arsip_(folder)); } catch (e) {} }
      setKak_(kc, row, cand, 'folder Drive');
      aktif = cand;
    } else if (cur) {
      var u = Utilities.formatDate(cur.getLastUpdated(), TZ, 'yyyy-MM-dd HH:mm');
      if (u !== String(upds[i][0]).trim()) kc.sh.getRange(row, kc.col.kak_diperbarui).setValue(u);
    }
    // versi lama berawalan kode yang sama (bukan KAK aktif, tidak lebih baru) → Arsip KAK
    if (aktif && folder && semua[kode]) {
      semua[kode].forEach(function (g) {
        if (g.getId() === aktif.getId() || g.getLastUpdated() > aktif.getLastUpdated()) return;
        try { g.moveTo(arsip_(folder)); } catch (e) { Logger.log('Arsip ' + g.getName() + ': ' + e); }
      });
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

/* ======================= v2.5: PENGATURAN TAMBAHAN ======================= */

var DEFAULT_SETTINGS_V25 = [
  ['url_dashboard', 'https://smias-tnbts.github.io/dashboard/', 'Alamat dashboard (dipakai di email pengingat)'],
  ['folder_dok', '', 'ID folder Drive dokumen kegiatan (kosong = dibuat otomatis di samping folder KAK)'],
  ['template_laporan', '', 'Opsional: ID Google Doc templat laporan, pakai {{kode}}, {{nama}}, {{tanggal}}, {{lokasi}}, {{peserta}}, {{capaian}}, {{kendala}}, {{realisasi}}'],
  ['pengingat_aktif', 'Ya', 'Ya/Tidak: email pengingat tenggat SOP tiap pagi hari kerja'],
  ['pengingat_hari', '3', 'Tenggat yang diingatkan: sudah lewat atau jatuh dalam N hari ke depan'],
  ['email_rekap', '', 'Email penerima rekap lengkap (pisahkan dengan koma)'],
  ['email:Project Landscape Coordinator', '', 'Email PIC (kunci = email:<nama peran seperti di kolom PIC>)'],
  ['email:Field Project Officer', '', ''],
  ['email:Masyarakat Adat Expert', '', ''],
  ['email:Technical Assistant', '', ''],
  ['email:GS', '', ''],
  ['kalender_aktif', 'Ya', 'Ya/Tidak: sinkron jadwal & tenggat ke Google Calendar tiap pagi'],
  ['kalender_id', '', 'Diisi otomatis saat kalender "SMIAS TNBTS" dibuat; bagikan kalender itu ke tim dari Google Calendar']
];

function setSetting_(key, val, note) {
  var sh = sheet_('Pengaturan', ['kunci', 'nilai', 'keterangan']);
  var n = sh.getLastRow() - 1;
  var ks = n > 0 ? sh.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return String(r[0]).trim(); }) : [];
  var i = ks.indexOf(key);
  if (i < 0) sh.appendRow([key, val, note || '']); else sh.getRange(i + 2, 2).setValue(val);
}

/* ======================= v2.5: LOKASI (PETA) ======================= */

var LOK_HEAD = ['nama', 'alias', 'lat', 'lng', 'jenis', 'keterangan'];
/* Koordinat perkiraan; koreksi langsung di sheet Lokasi bila perlu. alias dipisah koma, dicocokkan dengan teks kolom lokasi kegiatan. */
var DEFAULT_LOKASI = [
  ['Ranu Pani', 'ranupani, ranu pani, ranunpani', -8.0164, 112.9449, 'desa', 'perkiraan'],
  ['Ngadas', 'ngadas', -8.0160, 112.8790, 'desa', 'perkiraan'],
  ['Ngadisari', 'ngadisari', -7.9310, 112.9850, 'desa', 'perkiraan'],
  ['Cemoro Lawang (Seksi I)', 'cemoro lawang, cemorolawang', -7.9290, 112.9670, 'kantor', 'perkiraan'],
  ['Wonokitri', 'wonokitri', -7.8990, 112.8980, 'desa', 'perkiraan'],
  ['Kaldera Bromo', 'kaldera, lautan pasir', -7.9470, 112.9420, 'tapak', 'perkiraan'],
  ['Oro-oro Ombo', 'oro oro ombo, oro-oro ombo, oro ombo', -8.0500, 112.9320, 'tapak', 'perkiraan'],
  ['Ranu Darungan', 'darungan', -8.1700, 112.9450, 'tapak', 'perkiraan'],
  ['Pronojiwo', 'pronojiwo', -8.2050, 112.9350, 'desa', 'perkiraan'],
  ['Kantor Balai Besar TNBTS', 'balai besar tnbts, kantor balai', -7.9356, 112.6512, 'kantor', 'perkiraan'],
  ['Malang', 'malang', -7.9797, 112.6304, 'kabupaten', 'pusat kota, perkiraan'],
  ['Lumajang', 'lumajang', -8.1335, 113.2240, 'kabupaten', 'pusat kota, perkiraan'],
  ['Probolinggo', 'probolinggo', -7.7543, 113.2159, 'kabupaten', 'pusat kota, perkiraan'],
  ['Pasuruan', 'pasuruan', -7.6453, 112.9075, 'kabupaten', 'pusat kota, perkiraan']
];

/* ======================= v2.5: DOKUMEN CHECKLIST ======================= */

var BAD_EXT = /\.(exe|bat|cmd|com|msi|scr|js|vbs|ps1|sh|jar|apk|html?)$/i;

function folderById_(v) { var m = /[-\w]{25,}/.exec(String(v || '')); if (!m) return null; try { return DriveApp.getFolderById(m[0]); } catch (e) { return null; } }

function sub_(parent, name) { var it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }

/** Folder induk dokumen kegiatan. Dibuat otomatis di samping folder KAK bila folder_dok kosong. */
function dokRoot_(cfg) {
  var f = folderById_(cfg.folder_dok);
  if (f) return f;
  var kak = kakFolder_(), parent = null;
  if (kak) { var ps = kak.getParents(); if (ps.hasNext()) parent = ps.next(); }
  f = (parent || DriveApp.getRootFolder()).createFolder('Dokumen Kegiatan ' + (cfg.tahun || '2027'));
  setSetting_('folder_dok', f.getId(), 'ID folder Drive dokumen kegiatan (dibuat otomatis)');
  return f;
}

/** Folder per kegiatan (diawali kode) lalu per pelaksanaan. */
function pelFolder_(cfg, id, label) {
  var kode = String(id).split('_')[0];
  var root = dokRoot_(cfg), kf = null, it = root.getFolders();
  while (it.hasNext()) { var x = it.next(); if (x.getName().indexOf(kode + ' ') === 0 || x.getName() === kode) { kf = x; break; } }
  if (!kf) {
    var nama = '';
    try { var rs = rows_('Kegiatan'); for (var i = 0; i < rs.length; i++) if (String(rs[i].kode).trim() === kode) { nama = String(rs[i].nama || ''); break; } } catch (e) {}
    kf = root.createFolder((kode + ' ' + nama.replace(/[\\/:*?"<>|]+/g, ' ')).trim().slice(0, 120));
  }
  return sub_(kf, (id + ' ' + String(label || '').replace(/[\\/:*?"<>|]+/g, ' ')).trim().slice(0, 80));
}

/** Unggah dokumen dari item checklist: { id, k, label, name, mime, data(base64), by } */
function uploadDoc_(req, cfg) {
  var id = String(req.id || ''), k = String(req.k || '');
  var name = String(req.name || '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 180);
  if (!/^[\d.]+_[A-Za-z0-9]+$/.test(id) || !/^[a-z0-9_]+$/i.test(k) || !name || !req.data) return { error: 'bad_request' };
  if (BAD_EXT.test(name)) return { error: 'tipe', message: 'Jenis berkas ini tidak diizinkan' };
  var bytes = Utilities.base64Decode(String(req.data));
  if (bytes.length > 15 * 1024 * 1024) return { error: 'besar', message: 'Maksimal 15 MB per berkas' };
  var folder = pelFolder_(cfg, id, req.label);
  var file = folder.createFile(Utilities.newBlob(bytes, String(req.mime || 'application/octet-stream'), '[' + k + '] ' + name));
  file.setDescription('Diunggah dari dashboard oleh ' + String(req.by || '-') + ' · ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'));
  return { ok: true, url: file.getUrl(), folder: folder.getUrl() };
}

/* ======================= v2.5: DRAF LAPORAN ======================= */

/** Membuat Google Doc laporan dari isian pelaksanaan. req.d dikirim dashboard. */
function laporan_(req, cfg) {
  var d = req.d || {}, id = String(d.id || '');
  if (!/^[\d.]+_[A-Za-z0-9]+$/.test(id)) return { error: 'bad_request' };
  var t = function (v) { return String(v == null ? '' : v).slice(0, 5000); };
  var rp = function (n) { return 'Rp ' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var folder = pelFolder_(cfg, id, d.bulan);
  var title = 'Laporan ' + t(d.kode) + ' ' + t(d.bulan) + ' - ' + t(d.nama).slice(0, 80);
  var peserta = (Number(d.l) || 0) + (Number(d.p) || 0);
  var tanggal = d.mulai ? (t(d.mulai) + (d.selesai && d.selesai !== d.mulai ? ' s.d. ' + t(d.selesai) : '')) : '[lengkapi tanggal]';
  var real = (d.rab || []).map(function (r) { return t(r.akun) + ': ' + rp(r.real); }).join('\n');
  var tpl = folderFile_(cfg.template_laporan), doc;
  if (tpl) {
    var copy = tpl.makeCopy(title, folder);
    doc = DocumentApp.openById(copy.getId());
    var map = { kode: d.kode, nama: d.nama, bulan: d.bulan, tanggal: tanggal, lokasi: d.lokasi, pic: d.pic, mekanisme: d.mek, output: d.output, target: d.target,
      peserta: peserta + ' orang (L ' + (Number(d.l) || 0) + ', P ' + (Number(d.p) || 0) + ')', capaian: d.cap || '[lengkapi]', kendala: d.cat || '-',
      pagu: rp(d.pagu), realisasi: rp(d.real), realisasi_mak: real || '-', disusun: d.by };
    for (var k in map) doc.getBody().replaceText('\\{\\{' + k + '\\}\\}', t(map[k]));
  } else {
    doc = DocumentApp.create(title);
    var b = doc.getBody(), H = DocumentApp.ParagraphHeading;
    b.appendParagraph('LAPORAN KEGIATAN').setHeading(H.TITLE).setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    b.appendParagraph(t(d.nama)).setHeading(H.SUBTITLE).setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    b.appendParagraph('Proyek SMIAS (GCP/INS/805/GFF) · PLU TNBTS · ' + t(cfg.tahun || '2027')).setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    b.appendTable([
      ['Kode kegiatan', t(d.kode)], ['Output', t(d.output)], ['Waktu pelaksanaan', tanggal], ['Lokasi', t(d.lokasi) || '[lengkapi]'],
      ['PIC', t(d.pic)], ['Mekanisme', t(d.mek)], ['Peserta', peserta + ' orang (laki-laki ' + (Number(d.l) || 0) + ', perempuan ' + (Number(d.p) || 0) + ')']
    ]);
    b.appendParagraph('1. Latar belakang dan tujuan').setHeading(H.HEADING2);
    b.appendParagraph('Target capaian: ' + (t(d.target) || '[lengkapi]'));
    b.appendParagraph('[Uraikan latar belakang singkat sesuai KAK.]');
    b.appendParagraph('2. Pelaksanaan kegiatan').setHeading(H.HEADING2);
    b.appendParagraph('[Uraikan rangkaian acara, narasumber, dan pihak yang terlibat.]');
    b.appendParagraph('3. Hasil dan capaian').setHeading(H.HEADING2);
    b.appendParagraph(t(d.cap) || '[lengkapi]');
    b.appendParagraph('4. Kendala dan tindak lanjut').setHeading(H.HEADING2);
    b.appendParagraph(t(d.cat) || '-');
    b.appendParagraph('5. Realisasi anggaran').setHeading(H.HEADING2);
    var rows = [['Uraian', 'Jumlah']];
    (d.rab || []).forEach(function (r) { if (Number(r.real)) rows.push([t(r.akun), rp(r.real)]); });
    rows.push(['Pagu termin', rp(d.pagu)], ['Total realisasi / SPJ', rp(d.real)], ['Uang muka diterima', rp(d.um)]);
    b.appendTable(rows);
    b.appendParagraph('6. Lampiran dokumen').setHeading(H.HEADING2);
    (d.docs || []).forEach(function (x) {
      var p = b.appendListItem((x.ok ? '✓ ' : '☐ ') + t(x.nm));
      if (x.ln && /^https:\/\//.test(x.ln)) { p.appendText(' — tautan'); var tx = p.editAsText(); var n = tx.getText().length; tx.setLinkUrl(n - 6, n - 1, x.ln); }
    });
    b.appendParagraph('');
    b.appendParagraph('Disusun oleh: ' + (t(d.by) || '........................') + '\nTanggal: ' + Utilities.formatDate(new Date(), TZ, 'd MMMM yyyy'));
    doc.saveAndClose();
    DriveApp.getFileById(doc.getId()).moveTo(folder);
  }
  return { ok: true, url: doc.getUrl ? doc.getUrl() : DriveApp.getFileById(doc.getId()).getUrl() };
}

function folderFile_(v) { var m = /[-\w]{25,}/.exec(String(v || '')); if (!m) return null; try { return DriveApp.getFileById(m[0]); } catch (e) { return null; } }

/* ======================= v2.5: TUGAS HARIAN (PENGINGAT + KALENDER) ======================= */

/** Jalankan SEKALI dari editor: memasang pemicu harian() tiap pagi ±06.00 WIB, lalu langsung menjalankannya. */
function pasangPemicu() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'harian') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('harian').timeBased().everyDays(1).atHour(6).inTimezone(TZ).create();
  harian();
}

function harian() {
  var cfg = settings_();
  var ctx = ctx_(cfg);
  var dow = new Date(ctx.today * 864e5).getUTCDay();
  if (!/^(tidak|no|0)$/i.test(cfg.pengingat_aktif || '') && dow > 0 && dow < 6) { try { pengingat_(ctx, cfg); } catch (e) { Logger.log('Pengingat: ' + e); } }
  if (!/^(tidak|no|0)$/i.test(cfg.kalender_aktif || '')) { try { kalender_(ctx, cfg); } catch (e) { Logger.log('Kalender: ' + e); } }
}

var BLN_ = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
var yes_ = function (v) { return /^(ya|y|yes|true|1)$/i.test(String(v == null ? '' : v).trim()); };
var num_ = function (v) { var n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; };
/* Tanggal sebagai nomor hari UTC agar tidak terpengaruh zona waktu skrip. */
function dn_(y, m, d) { return Math.floor(Date.UTC(y, m, d) / 864e5); }
function pdn_(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? dn_(+m[1], +m[2] - 1, +m[3]) : null; }
function ymd_(n) { var d = new Date(n * 864e5); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }
function fdn_(n) { var d = new Date(n * 864e5); return d.getUTCDate() + ' ' + BLN_[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }

/** Membangun daftar pelaksanaan + status + tenggat (logika sama dengan app.js). */
function ctx_(cfg) {
  var year = num_(cfg.tahun) || 2027;
  var R = { kak: num_(cfg.tenggat_kak_hari) || 14, um: num_(cfg.tenggat_um_hk) || 10, spj: num_(cfg.tenggat_spj_hk) || 7, lap: num_(cfg.tenggat_lap_hk) || 14 };
  var libur = {}; rows_('Libur').forEach(function (r) { libur[String(r.tanggal)] = 1; });
  var ck = rows_('Checklist').filter(function (r) { return String(r.aktif).trim() === '' || yes_(r.aktif); });
  var all = ck.map(function (r) { return String(r.kode).trim(); });
  var req = ck.filter(function (r) { return yes_(r.syarat_selesai); }).map(function (r) { return String(r.kode).trim(); });
  if (!req.length) req = ck.filter(function (r) { return num_(r.tahap) === 4; }).map(function (r) { return String(r.kode).trim(); });
  var today = pdn_(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'));
  var addHK = function (n, k) { var s = k < 0 ? -1 : 1, c = Math.abs(k); while (c > 0) { n += s; var w = new Date(n * 864e5).getUTCDay(); if (w && w < 6 && !libur[ymd_(n)]) c--; } return n; };
  var recs = {};
  var d = ss_().getSheetByName('Data');
  if (d && d.getLastRow() > 1) d.getRange(2, 1, d.getLastRow() - 1, 2).getValues().forEach(function (r) { try { recs[String(r[0])] = JSON.parse(r[1]); } catch (e) {} });
  var keg = {}, list = [];
  rows_('Kegiatan').forEach(function (k) {
    var kode = String(k.kode).trim(); keg[kode] = k;
    BLN_.forEach(function (b, m) { if (num_(k[b]) > 0) list.push({ id: kode + '_' + ('0' + (m + 1)).slice(-2), kode: kode, m0: m }); });
  });
  Object.keys(recs).forEach(function (id) { var i = (recs[id] || {}).i || {}; if (i.x && !i.del && keg[i.kode]) list.push({ id: id, kode: i.kode, m0: num_(i.m), x: 1 }); });
  var runs = list.map(function (p) {
    var r = recs[p.id] || { i: {}, d: {} }, i = r.i || {}, dd = r.d || {};
    var dv = function (k) { return (dd[k] || {}).v || 0; };
    var m = (i.m != null && i.m !== '') ? num_(i.m) : p.m0;
    var mu = pdn_(i.mulai), se = pdn_(i.selesai) || mu, st;
    if (i.st === 'batal') st = 'batal'; else if (i.st === 'tunda') st = 'tunda';
    else if (req.length && req.every(function (k) { return dv(k) > 0; })) st = 'selesai';
    else if (se != null && today > se) st = 'pelaporan'; else if (mu != null && today >= mu) st = 'berjalan';
    else if (all.some(function (k) { return dv(k) > 0; })) st = 'persiapan'; else st = 'belum';
    var est = mu == null, start = mu != null ? mu : dn_(year, m, 1), end = se != null ? se : start;
    var dl = [
      { k: 'kak', nm: 'KAK & RAB ke PMU/FO', due: start - R.kak, done: dv('kak') > 0 && dv('rab') > 0, est: est },
      { k: 'um', nm: 'Pengajuan uang muka ke FO', due: addHK(start, -R.um), done: dv('um') > 0, est: est },
      { k: 'spj', nm: 'SPJ keuangan ke FO', due: addHK(end, R.spj), done: dv('spj') > 0, est: est, post: 1 },
      { k: 'lap', nm: 'Laporan kegiatan', due: addHK(end, R.lap), done: dv('lap') > 0, est: est, post: 1 }];
    var k = keg[p.kode];
    return { id: p.id, kode: p.kode, nama: String(k.nama || ''), pic: String(k.pic || '').trim(), lokasi: String(i.lok || k.lokasi || ''), m: m, mu: mu, se: se, st: st, dl: dl };
  });
  return { year: year, today: today, runs: runs };
}

/** Email pengingat: tenggat lewat atau dalam N hari. Rekap lengkap ke email_rekap, ringkasan per PIC ke email:<peran>. */
function pengingat_(ctx, cfg) {
  var H = num_(cfg.pengingat_hari) || 3, items = [];
  ctx.runs.forEach(function (p) {
    if (p.st === 'batal' || p.st === 'selesai' || p.st === 'tunda') return;
    p.dl.forEach(function (d) { if (d.done || (d.post && d.est)) return; var n = d.due - ctx.today; if (n <= H) items.push({ p: p, d: d, n: n }); });
    if (p.mu == null && dn_(ctx.year, p.m + 1, 0) < ctx.today) items.push({ p: p, d: { nm: 'Tanggal pelaksanaan belum diisi', due: dn_(ctx.year, p.m + 1, 0), est: true }, n: -1 });
  });
  if (!items.length) return;
  items.sort(function (a, b) { return a.n - b.n; });
  var url = String(cfg.url_dashboard || 'https://smias-tnbts.github.io/dashboard/').replace(/#.*$/, '');
  var roles = Object.keys(cfg).filter(function (k) { return k.indexOf('email:') === 0 && String(cfg[k]).indexOf('@') > 0; });
  var esc = function (v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var html = function (list, who) {
    var late = list.filter(function (x) { return x.n < 0; }), soon = list.filter(function (x) { return x.n >= 0; });
    var row = function (x) { return '<tr><td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;white-space:nowrap;color:' + (x.n < 0 ? '#b42318' : '#b54708') + '"><b>' + (x.n < 0 ? (x.d.est && x.d.nm.indexOf('Tanggal') === 0 ? 'Isi data' : (-x.n) + ' hr lewat') : x.n === 0 ? 'Hari ini' : x.n + ' hari lagi') + '</b></td><td style="padding:6px 8px;border-bottom:1px solid #e5e7eb"><b>' + esc(x.d.nm) + '</b><br><span style="color:#667085">' + esc(x.p.kode) + ' · ' + esc(x.p.nama.slice(0, 90)) + ' · ' + BLN_[x.p.m] + ' · tenggat ' + fdn_(x.d.due) + (x.d.est ? ' (perkiraan)' : '') + '</span><br><a href="' + url + '#p=' + encodeURIComponent(x.p.id) + '">Buka checklist</a></td></tr>'; };
    return '<div style="font-family:Arial,sans-serif;font-size:14px;color:#101828;max-width:680px">' +
      '<p>Selamat pagi' + (who ? ' ' + esc(who) : '') + ', berikut tenggat SOP kegiatan SMIAS PLU TNBTS yang perlu ditindaklanjuti:</p>' +
      (late.length ? '<h3 style="color:#b42318;margin:16px 0 6px">Sudah lewat tenggat (' + late.length + ')</h3><table style="border-collapse:collapse;width:100%">' + late.map(row).join('') + '</table>' : '') +
      (soon.length ? '<h3 style="color:#b54708;margin:16px 0 6px">Jatuh tempo dalam ' + H + ' hari (' + soon.length + ')</h3><table style="border-collapse:collapse;width:100%">' + soon.map(row).join('') + '</table>' : '') +
      '<p style="margin-top:18px"><a href="' + url + '#tugas" style="background:#1f5c3a;color:#fff;padding:9px 14px;border-radius:8px;text-decoration:none">Buka Tugas saya di dashboard</a></p>' +
      '<p style="color:#667085;font-size:12px">Email otomatis dari dashboard SMIAS TNBTS. Atur penerima di sheet Pengaturan (email_rekap, email:&lt;peran&gt;) atau matikan dengan pengingat_aktif = Tidak.</p></div>';
  };
  var subj = function (list) { var l = list.filter(function (x) { return x.n < 0; }).length; return '[SMIAS TNBTS] ' + (l ? l + ' tenggat lewat, ' : '') + (list.length - l) + ' tenggat dalam ' + H + ' hari'; };
  var sent = {};
  var rekap = String(cfg.email_rekap || '').split(/[,;\s]+/).filter(function (e) { return e.indexOf('@') > 0; });
  if (rekap.length) { MailApp.sendEmail({ to: rekap.join(','), subject: subj(items) + ' · rekap', htmlBody: html(items, ''), name: 'Dashboard SMIAS TNBTS' }); rekap.forEach(function (e) { sent[e.toLowerCase()] = 1; }); }
  roles.forEach(function (key) {
    var role = key.slice(6).trim().toLowerCase(); if (!role) return;
    var mine = items.filter(function (x) { return x.p.pic.toLowerCase().indexOf(role) >= 0; });
    var to = String(cfg[key]).split(/[,;\s]+/).filter(function (e) { return e.indexOf('@') > 0 && !sent[e.toLowerCase()]; });
    if (!mine.length || !to.length) return;
    MailApp.sendEmail({ to: to.join(','), subject: subj(mine), htmlBody: html(mine, key.slice(6).trim()), name: 'Dashboard SMIAS TNBTS' });
  });
}

/** Sinkron Google Calendar "SMIAS TNBTS <tahun>": pelaksanaan bertanggal + tenggat SOP yang belum selesai (digabung per hari). */
function kalender_(ctx, cfg) {
  var cal = null;
  if (cfg.kalender_id) { try { cal = CalendarApp.getCalendarById(cfg.kalender_id); } catch (e) { cal = null; } }
  if (!cal) {
    cal = CalendarApp.createCalendar('SMIAS TNBTS ' + ctx.year, { timeZone: TZ, color: CalendarApp.Color.GREEN, summary: 'Jadwal kegiatan & tenggat SOP SMIAS PLU TNBTS (otomatis dari dashboard)' });
    setSetting_('kalender_id', cal.getId(), 'Diisi otomatis; bagikan kalender ini ke tim dari Google Calendar');
  }
  var url = String(cfg.url_dashboard || '').replace(/#.*$/, '');
  var want = {};
  var lbl = { kak: 'KAK & RAB', um: 'Uang muka', spj: 'SPJ', lap: 'Laporan' };
  var grp = {}, plan = {};
  ctx.runs.forEach(function (p) {
    if (p.st === 'batal') return;
    if (p.mu != null) want['run:' + p.id] = { t: '[' + p.kode + '] ' + p.nama.slice(0, 90) + (p.st === 'selesai' ? ' ✓' : ''), a: p.mu, b: (p.se != null ? p.se : p.mu) + 1,
      d: 'PIC: ' + p.pic + '\nLokasi: ' + p.lokasi + '\nStatus: ' + p.st + (url ? '\n' + url + '#p=' + encodeURIComponent(p.id) : '') };
    if (p.mu == null && p.st !== 'selesai') (plan[p.m] = plan[p.m] || []).push(p);
    if (p.st === 'selesai' || p.st === 'tunda') return;
    p.dl.forEach(function (d) { if (d.done || (d.post && d.est)) return; var key = 'due:' + ymd_(d.due) + ':' + d.k; (grp[key] = grp[key] || { due: d.due, k: d.k, est: d.est, ps: [] }).ps.push(p); });
  });
  /* Rencana bulanan: pelaksanaan yang tanggalnya belum diisi digabung jadi satu acara sebulan penuh. */
  Object.keys(plan).forEach(function (m) {
    var ps = plan[m]; m = +m;
    want['plan:' + ctx.year + '-' + m] = { t: '📅 Rencana ' + BLN_[m] + ' ' + ctx.year + ' · ' + ps.length + ' kegiatan (tanggal belum diisi)', a: dn_(ctx.year, m, 1), b: dn_(ctx.year, m + 1, 1),
      d: 'Tanggal pasti belum diisi di dashboard. Setelah diisi, kegiatan muncul sebagai acara tersendiri.\n\n' + ps.map(function (p) { return '• ' + p.kode + ' ' + p.nama.slice(0, 80) + ' — ' + p.pic + (p.st === 'tunda' ? ' (ditunda)' : ''); }).join('\n') + (url ? '\n\n' + url + '#kegiatan' : '') };
  });
  Object.keys(grp).forEach(function (key) {
    var g = grp[key], codes = g.ps.map(function (p) { return p.kode; });
    want[key] = { t: '⏰ ' + lbl[g.k] + ' · ' + (codes.length > 3 ? codes.length + ' kegiatan' : codes.join(', ')) + (g.est ? ' (perkiraan)' : ''), a: g.due, b: g.due + 1,
      d: g.ps.map(function (p) { return p.kode + ' ' + p.nama.slice(0, 80) + ' (' + BLN_[p.m] + ')'; }).join('\n') + (url ? '\n' + url + '#tugas' : '') };
  });
  var sh = sheet_('_kalender', ['kunci', 'event_id', 'sig']);
  var n = sh.getLastRow() - 1, have = {};
  if (n > 0) sh.getRange(2, 1, n, 3).getValues().forEach(function (r) { if (r[0]) have[r[0]] = { id: r[1], sig: r[2] }; });
  var out = [], start = Date.now();
  Object.keys(have).forEach(function (k) { if (!want[k]) { try { cal.getEventById(have[k].id).deleteEvent(); } catch (e) {} delete have[k]; } });
  Object.keys(want).forEach(function (k) {
    var w = want[k], sig = w.t + '|' + w.a + '|' + w.b + '|' + w.d;
    if (have[k] && have[k].sig === sig) { out.push([k, have[k].id, sig]); return; }
    if (Date.now() - start > 280000) { if (have[k]) out.push([k, have[k].id, have[k].sig]); return; } // sisanya besok
    if (have[k]) { try { cal.getEventById(have[k].id).deleteEvent(); } catch (e) {} }
    var ev = cal.createAllDayEvent(w.t, Utilities.parseDate(ymd_(w.a), TZ, 'yyyy-MM-dd'), Utilities.parseDate(ymd_(w.b), TZ, 'yyyy-MM-dd'), { description: w.d });
    out.push([k, ev.getId(), sig]);
  });
  sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 3).clearContent();
  if (out.length) sh.getRange(2, 1, out.length, 3).setValues(out);
  try { sh.hideSheet(); } catch (e) {}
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
