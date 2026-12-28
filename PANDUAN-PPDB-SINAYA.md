# PPDB di dalam SINAYA (v2.7.0)

PPDB sekarang menjadi bagian SINAYA: **satu Apps Script, satu spreadsheet, satu situs**.

- **Halaman publik** `ppdb.html` untuk calon santri. Isinya: info jenjang & kuota, formulir 5 langkah dengan unggah berkas, bukti PDF, dan cek status. Pendaftar tidak perlu login.
- **Menu PPDB** di SINAYA untuk panitia. Isinya: dashboard, daftar pendaftar, detail & berkas, terima/tolak massal, daftar ulang, unduh Excel, dan pengaturan.
- **Daftar ulang = langsung menjadi siswa SINAYA** di unit tujuannya. Pendaftar dengan NISN atau nama + tanggal lahir yang sama tidak digandakan, dan santri mukim tidak dibuat dobel di MADIN. Berkas KK, ijazah, dan foto ikut tersalin.

## 1. Backend (Apps Script SINAYA)
1. Buat berkas baru **`Ppdb`** (atau ganti isinya) (File → New → Script) dan tempel isi `Ppdb.gs`.
2. Ganti isi **`Kode`** dan **`Laporan`** dengan versi baru.
3. Pastikan **`SinkronPPDB`** sudah terpasang, karena daftar ulang memakai aturan di berkas itu.
4. Jalankan **`setupAppEnvironment`** sekali. Fungsi ini membuat sheet `PPDB_Pendaftar` dan aman diulang.
5. **Deploy → Kelola deployment → ✏️ → Versi baru → Deploy.** URL `/exec` tetap sama.
6. Buka URL `/exec`. Yang harus tampil: `"versi":"2.6.0"`.

Tidak ada kunci atau Script Property baru. Berkas pendaftar disimpan di folder **PPDB** di dalam folder Drive SINAYA, tidak dibagikan, dan hanya bisa dibuka panitia lewat aplikasi.

## 2. Frontend (GitHub Pages / Vercel)
Timpa isi repo dengan `sinaya-frontend.zip`, **kecuali `js/config.js` milik Anda**. Berkas baru dan berubah:
`ppdb.html`, `js/ppdb.js`, `js/hal-ppdb.js`, `js/app.js`, `js/hal-pengaturan.js`, `css/style.css`, `index.html`, `sw.js`.

```
git add .
git commit -m "PPDB di SINAYA"
git push
```

Alamat halaman pendaftaran menjadi: `https://USERNAME.github.io/NAMA-REPO/ppdb.html`. Tautan yang tepat juga tampil di menu **PPDB → Dashboard**, lengkap dengan tombol *Salin tautan*.

## 3. Pengaturan pertama (Admin Yayasan)
Buka **PPDB → Pengaturan PPDB**:
- **Tahun ajaran PPDB**. Bawaannya mengikuti TA aktif SINAYA. **Ubah ke tahun santri baru masuk**, misalnya `2027/2028`.
- Gelombang, tanggal tutup, dan pesan saat ditutup.
- **RA** sudah tersedia dengan pilihan **Kelas A (4–5 tahun)** dan **Kelas B (5–6 tahun)**, kuota 20 per kelas, khusus Non Mukim. Untuk RA, Akta Kelahiran wajib, ijazah tidak diminta, dan asal TK/PAUD boleh kosong. Ini diatur oleh centang *RA/PAUD* dan pilihan *Pilihan di formulir: Kelas* pada kartu jenjang. Kalau Anda sudah pernah menyimpan pengaturan PPDB sebelumnya, RA muncul otomatis. Bila tidak dipakai, hapus kartu RA lalu simpan.
- Jenjang & kuota. Kode jenjang harus sama dengan unit di menu Lembaga (SMP, MA, SMK). Jurusan SMK ditulis satu baris per jurusan: `TKJ | Teknik Komputer & Jaringan | 50`.
- **Alamat bawaan formulir**: provinsi terpilih otomatis adalah **Sumatera Selatan**. Kabupaten bawaan bisa ditambahkan, misalnya OKI. Pendaftar tetap memilih bertingkat: provinsi → kabupaten → kecamatan → desa.
- Lokasi & jadwal validasi berkas, WhatsApp sekretariat, dan tautan grup WA per jenjang. Grup WA ini ditampilkan kepada pendaftar yang sudah diterima.

## 4. Siapa yang bisa membuka menu PPDB
| Peran | Yang dilihat |
|---|---|
| Admin Yayasan | Semua jenjang, ditambah Pengaturan PPDB |
| Admin Unit SMP/MA/SMK | Pendaftar jenjangnya sendiri (unit lain tidak melihat menu PPDB) |
| **Panitia PPDB** (peran baru) | Semua jenjang, atau satu unit bila diisi. Tidak bisa membuka data siswa, guru, dan pengaturan lain |

Untuk menambah panitia: **Pengaturan → Pengguna → Tambah**, lalu pilih peran *Panitia PPDB*. Panitia masuk dengan Gmail-nya seperti pengguna lain.

## 5. Alur kerja panitia
1. Pendaftar baru masuk dengan status **Menunggu**, dan panitia mendapat notifikasi di lonceng.
2. Buka detail → periksa berkas (tombol *Lihat*) → **Terima**, atau **Tolak** dengan alasan. Alasan penolakan terlihat oleh pendaftar saat cek status.
   Di daftar pendaftar, beberapa nama bisa dicentang sekaligus.
3. Pendaftar yang **Diterima** melihat lokasi & jadwal validasi saat cek status.
4. Saat validasi berkas asli: pilih pendaftar → **Daftar ulang → siswa**. Hasilnya, siswa langsung tercatat di unit tujuan dan admin unit, MADIN, serta asrama (bila mukim) mendapat notifikasi. NIS dan rombel diisi admin unit seperti biasa.

## Pengamanan halaman publik
Pengamanan yang dipasang:
- Kolom jebakan bot.
- Batas 40 pendaftaran per menit.
- Satu NIK hanya boleh satu pendaftaran per tahun ajaran.
- Kuota diperiksa ulang di server saat menyimpan.
- Cek status wajib memakai nomor registrasi + NIK, dan dikunci 15 menit setelah 10 kali salah.

## Aplikasi PPDB lama (terpisah)
Aplikasi PPDB lama tidak diperlukan lagi untuk pendaftaran baru. Pendaftar yang sudah ada di aplikasi lama **tidak dipindahkan otomatis**. Selesaikan dulu daftar ulang mereka di aplikasi lama; sinkron lama (`SinkronPPDB.gs`) tetap berjalan, lalu arahkan tautan pendaftaran ke `ppdb.html`.
