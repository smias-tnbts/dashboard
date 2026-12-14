# Catatan untuk Claude — SMIAS PLU TNBTS Dashboard

Pemilik: Alif (FPO SMIAS TNBTS). Bahasa antarmuka & komunikasi: **Bahasa Indonesia**.

## Arsitektur
- Situs statis di GitHub Pages: `index.html` (markup), `style.css`, `app.js` (semua logika, satu blok `{ }`), `config.js` (`apiUrl` Apps Script), `sw.js` (PWA offline, network-first), `manifest.webmanifest`, `vendor/xlsx.mini.min.js` (SheetJS 0.18.5, lokal agar bisa offline).
- Backend: `apps-script/Code.gs` (Apps Script Web App, Execute as Me, akses Anyone). Semua permintaan `POST` body JSON `{pin, action, ...}` tanpa header kustom (hindari preflight CORS). Aksi: `config`, `since`, `save`. PIN dicek terhadap sheet `Pengaturan` → `pin_tim`.
- Perubahan `Code.gs` TIDAK otomatis aktif: pengguna harus menempel ke editor Apps Script lalu Deploy → Manage deployments → Edit → New version. Hindari mengubah Code.gs kecuali perlu; beri tahu pengguna bila perlu redeploy.

## Data (Google Sheet, BUKAN di repo — repo publik)
- `Kegiatan`: kode, nama, output, pic, mekanisme, target, lokasi, Jan..Des (pagu per bulan). Satu pelaksanaan dibuat untuk tiap bulan berpagu > 0; ID pelaksanaan = `kode_MM` (mis. `2.1.1.2.1_01`), tambahan = `kode_x<acak>`.
- `RAB`: kode, akun, sub_kegiatan, uraian, rincian, harga_satuan, jumlah (baris tanpa uraian + sub_kegiatan = judul sub).
- `Checklist`: tahap (1–4), kode, nama, keterangan, opsional, syarat_selesai, aktif. Kode `kak, rab, um, spj, lap` dipakai rumus tenggat; jangan ganti kode yang sudah berisi data.
- `Pengaturan`: kunci/nilai (judul, subjudul, tahun, nama_tahap_1..4, tenggat_*, output:<x.y>, pic, catatan_kaki, pin_tim).
- `Libur`: tanggal (dilewati hitungan hari kerja).
- `Kegiatan` kolom `kak_url`, `kak_diperbarui`, `kak_oleh`: tautan & info revisi KAK (tombol KAK, isi otomatis tautan item checklist `kak`). Revisi KAK: aksi API `uploadKak` (base64, ≤15 MB, .doc/.docx/.pdf) menyimpan berkas ke folder `Pengaturan › folder_kak`, memindah versi lama ke subfolder `Arsip KAK`, lalu memperbarui kolom tersebut. `syncKak_` (tiap ≤5 menit saat config dimuat) memindai folder: berkas yang namanya diawali kode kegiatan dan lebih baru menjadi tautan baru. Butuh Code.gs v2.4 (izin Drive). Kolom `judul_kak` (judul resmi di dokumen KAK) dipakai pencocokan nama berkas pada fitur **Unggah KAK massal** (#kegiatan → tombol; urutan cocok: kode di nama → nomor urut NN = baris ke-NN sheet Kegiatan + kemiripan judul; pengguna memeriksa sebelum unggah; unggah berurutan via `uploadKak`).
- `Indikator` (no, outcome, indikator, satuan, baseline, target, capaian_sd_2026, capaian_2027, kegiatan_pendukung, sumber_verifikasi, catatan, otomatis[peserta_l|peserta_p], diperbarui) & `Isu` (no, kode, jenis, isu, dampak, usulan_tindak_lanjut, prioritas, status, ditujukan_ke, tindak_lanjut_terakhir, diperbarui). Edit dari dashboard disimpan sebagai record `ind_<no>` / `isu_<no>` (isu baru `isu_x<acak>`) lalu ditulis balik ke sheet oleh `mirror_` di Code.gs (butuh Code.gs v2.3).
- `Data` (penyimpanan sinkron, jangan diedit) & `Laporan` (ringkasan terbaca).
- Jangan pernah commit data AWP/RAB/PIN ke repo.

## Halaman (hash route)
`#dashboard`, `#tugas` (langkah berikutnya per pelaksanaan, centang langsung, filter PIC, bagikan WA), `#kegiatan`, `#timeline`, `#rekap` (rekap bulanan, cetak/PDF, WA), `#indikator`, `#isu`, `#keuangan`, `#dokumen`, `#data`. Dashboard memuat `budgetSection` (donat anggaran; kelompok Output/Pelaksana/Akun/Mekanisme/Komponen, ukuran Pagu/Realisasi) dan `frameworkSection` (Outcome → Output; outcome diambil dari nomor 'Output x.y.z' di label output). Kunci Pengaturan opsional: `komponen:<n>`, `outcome:<x.y>`, `lanskap`, `indikator_inti`. Tema: `smias-theme` (auto/light/dark) di localStorage, atribut `data-theme` di `<html>`; warna memakai `light-dark()`.

## Sinkron
Isian disimpan di localStorage (`smias-tnbts-awp2027-v1`), dikirim batch tiap ~1,5 dtk, ditarik tiap 45 dtk. Penggabungan per item berdasarkan timestamp `t` (fungsi `merge` di app.js dan `merge_` di Code.gs harus konsisten).

## Kebiasaan
- Setelah mengubah file aplikasi: naikkan `VERSION` di `sw.js`.
- Uji di Playwright dengan API tiruan sebelum push; cek tampilan desktop (1280px) & HP (390px).
- Escape semua teks dari Sheet/pengguna dengan `esc()`; tautan hanya `https://`.
- Commit kecil dengan pesan Bahasa Indonesia; push langsung ke `main` (situs langsung terbit).
