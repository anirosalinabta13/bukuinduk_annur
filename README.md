# SINAYA — Sistem Induk Data Yayasan

SINAYA (dulu bernama Buku Induk An-Nur) adalah aplikasi data terpusat siswa/santri dan guru Yayasan Pondok Pesantren An-Nur Tebing Suluh untuk 6 unit: RA, SMP, MA, SMK, STIQ, dan MADIN.

- **Frontend**: HTML/CSS/JS vanilla di GitHub Pages (repositori ini).
- **Backend**: Google Apps Script sebagai REST API JSON (kode `.gs` tidak disimpan di repositori ini).
- **Database & berkas**: Google Sheets + Google Drive milik akun pemilik sistem.
- **Login**: akun Google (Gmail) lewat Google Identity Services.

## Struktur

```
index.html            kerangka halaman
css/style.css         gaya tampilan (navy #0F172A + oranye #F97316)
js/config.js          SATU-SATUNYA file yang diedit: GAS_URL
js/api.js             fetch ke Apps Script, sesi, login Google
js/ui.js              toast, modal, tabel, formulir, alamat, Excel
js/app.js             router, menu per peran, notifikasi
js/hal-*.js           halaman: beranda, lembaga, rombel, siswa, guru, asrama, bap, pengaturan
```

## Keamanan

- Tidak ada rahasia di repositori ini. `config.js` hanya berisi URL Web App (`/exec`), dan Client ID Google diambil dari server.
- Semua permintaan memakai POST `text/plain` dengan token sesi di body.
- Hak akses (Admin Yayasan, Admin Unit, Pengurus Asrama, Guru) diperiksa di server pada setiap permintaan.

## Pembaruan

```
git add .
git commit -m "Keterangan perubahan"
git push
```

Panduan lengkap ada di `PANDUAN-INSTALASI.md`.
