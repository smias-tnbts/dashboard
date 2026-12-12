# SMIAS PLU TNBTS · Dashboard Monitoring AWP

Dashboard pemantauan kegiatan Proyek SMIAS (FAO-GEF) di lanskap Taman Nasional Bromo Tengger Semeru:
administrasi, pra-kegiatan, pelaksanaan, dan pasca-kegiatan, termasuk KAK, RAB, surat, SPJ, laporan, tenggat SOP, dan serapan anggaran.

## Cara kerja

| Bagian | Tempat | Siapa yang mengubah |
|---|---|---|
| Tampilan & logika (`index.html`, `style.css`, `app.js`) | Repositori ini → GitHub Pages | Koordinator / Claude |
| Data kegiatan, RAB, checklist, pengaturan, libur | Google Sheet tim (sheet `Kegiatan`, `RAB`, `Checklist`, `Pengaturan`, `Libur`) | Koordinator / Claude lewat konektor Sheets |
| Isian tim (checklist, tanggal, realisasi) | Google Sheet tim (sheet `Data`, ringkasan di `Laporan`) | Tim lewat dashboard |
| Penghubung (API) | Google Apps Script (`apps-script/Code.gs`) | Dipasang sekali |

Repositori ini **tidak menyimpan data proyek**. Semua data dibaca dari Google Sheet setelah pengguna memasukkan PIN tim.

## Pemasangan
1. Tempel `apps-script/Code.gs` ke project Apps Script, jalankan `setup` sekali.
2. Deploy → Web app · Execute as: **Me** · Who has access: **Anyone**. Salin URL `/exec`.
3. Isi `apiUrl` di `config.js` dengan URL tersebut.
4. Settings → Pages → Deploy from branch `main` / root.
5. Bagikan link GitHub Pages dan PIN tim (sheet `Pengaturan` → `pin_tim`).

## Mengubah tampilan
Edit file, naikkan `VERSION` di `sw.js`, lalu commit ke `main`. GitHub Pages memperbarui situs dalam ±1 menit.
