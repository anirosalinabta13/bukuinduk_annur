# Input Data Mandiri Mahasiswa (SINAYA v2.9.0)

Mahasiswa STIQ melengkapi datanya sendiri lewat HP. Admin STIQ memeriksa dulu sebelum data tersimpan ke SINAYA.

## Cara kerja
1. Admin membagikan tautan: `https://ALAMAT-SINAYA/mandiri.html?unit=STIQ`. Tautan lengkap ada di menu **Isian Mandiri**, dengan tombol *Salin* dan *Bagikan WA*.
2. Mahasiswa **masuk dengan NIM + tanggal lahir**. Data yang sudah ada langsung terisi, lalu mahasiswa memperbarui:
   - data diri dan No. HP/WA sendiri,
   - alamat bertingkat sampai desa (bawaan Sumatera Selatan),
   - orang tua/wali,
   - berkas: pas foto, KK, akta, ijazah (semuanya opsional, foto dari HP otomatis diperkecil).
3. Mahasiswa yang belum terdaftar atau belum punya NIM memilih **"Isi sebagai data baru"**.
4. Isian masuk **antrean** berstatus *Menunggu*, dan admin STIQ mendapat notifikasi. Data siswa **belum berubah** pada tahap ini.
5. Di **Isian Mandiri → Antrean Isian**, admin membuka isian dan melihat perbandingan *Sekarang* → *Usulan* (hanya yang berubah) serta berkasnya. Lalu:
   - **Setujui & simpan**: data masuk ke SINAYA dan berkas lama diganti.
   - **Tolak**: wajib menulis alasan. Alasan ini dilihat mahasiswa saat masuk lagi.
   - Untuk data baru, admin memilih **rombel**. Bila SINAYA menemukan nama dan tanggal lahir yang sama, admin bisa **menggabungkan** isian ke data itu supaya tidak terjadi data ganda.
6. Kalau mahasiswa mengirim lagi saat isian lamanya masih menunggu, isian lama diganti. Jadi satu orang hanya punya satu antrean.

## Pemasangan
**Apps Script SINAYA**
1. Tambah berkas baru **`Mandiri`** dan tempel isi `Mandiri.gs`.
2. Ganti isi **`Kode`**, **`Data`**, dan **`Laporan`**.
3. Jalankan **`setupAppEnvironment`** sekali. Ini membuat sheet `Isian_Mandiri` dan kolom `no_hp` di sheet Siswa.
4. Buat Deploy versi baru. URL `/exec` harus menampilkan versi `2.9.0`.

Tidak ada kunci atau Script Property baru.

**Frontend**
Timpa repo dengan isi `sinaya-frontend.zip`, **kecuali `js/config.js` milik Anda**, lalu `git push`. Berkas baru: `mandiri.html`, `js/mandiri.js`, `js/hal-mandiri.js`.

## Pengaturan (Admin Yayasan)
Buka **Isian Mandiri → Pengaturan**. Di sana Anda bisa:
- membuka atau menutup pengisian,
- memilih unit yang memakai input mandiri (bawaan **STIQ**; unit lain memakai NIS),
- mengubah pesan di halaman masuk.

## Keamanan
- Mahasiswa hanya bisa membuka datanya sendiri, dan sesinya berlaku 1 jam.
- Percobaan masuk dibatasi: setelah **8 kali salah** untuk satu NIM, NIM itu dikunci 15 menit.
- Data baru tersimpan hanya setelah disetujui admin.
- Admin unit lain tidak melihat antrean STIQ.
- Berkas disimpan privat di folder Drive **Isian Mandiri**. Berkas dari isian yang ditolak dibuang.

## Catatan
Mahasiswa yang tanggal lahirnya belum tercatat di SINAYA tidak bisa masuk dengan NIM. Sarankan mereka memilih **"Isi sebagai data baru"**; admin lalu menggabungkannya ke data yang sudah ada.
