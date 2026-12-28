# Panduan Instalasi — SINAYA (Sistem Induk Data Yayasan)

Panduan ini untuk operator yang belum pernah memakai Apps Script atau GitHub. Ikuti urutannya. Setiap tahap punya tanda "berhasil", jadi jangan lanjut sebelum tanda itu muncul.

**Yang Anda terima:**

| Berkas | Untuk apa |
|---|---|
| `Kode.gs`, `Data.gs`, `Laporan.gs`, `Setup.gs`, `appsscript.json` | Backend. Ditempel ke editor Apps Script (Tahap A) |
| `buku-induk-annur.zip` | Frontend. Diunggah ke GitHub Pages (Tahap C) |
| `PANDUAN-INSTALASI.md` | Panduan ini |

**Yang perlu disiapkan:**
- Satu akun Gmail **pemilik sistem** (sebaiknya akun khusus yayasan, misalnya `bukuinduk.annur@gmail.com`). Semua data dan berkas tersimpan di Google Drive akun ini.
- Email Gmail admin yayasan yang akan memakai aplikasi (boleh sama dengan akun pemilik).
- Komputer dengan Chrome.

---

## Tahap A — Backend di Google Apps Script

Kerjakan seluruh Tahap A sambil masuk memakai **akun pemilik sistem**.

### A1. Buat proyek dan tempel kode
1. Buka https://script.google.com, klik **Proyek baru**.
2. Klik judul "Proyek tanpa judul", ganti menjadi `Buku Induk An-Nur`.
3. File `Kode.gs` sudah ada (isinya `function myFunction`). Hapus semua isinya, lalu tempel isi **Kode.gs**.
4. Klik **+** di samping "File" → **Skrip** → beri nama `Data` (tanpa `.gs`). Tempel isi **Data.gs**.
5. Ulangi untuk `Laporan` dan `Setup`.
6. Tampilkan `appsscript.json`: klik ⚙️ **Setelan proyek** (ikon roda gigi di kiri) → centang **Tampilkan file manifes "appsscript.json" di editor**. Kembali ke **Editor** (ikon `< >`), buka `appsscript.json`, ganti seluruh isinya dengan isi **appsscript.json**.
7. Tekan **Ctrl+S** untuk menyimpan.

✅ Berhasil bila di kiri ada 5 file: `appsscript.json`, `Kode.gs`, `Data.gs`, `Laporan.gs`, `Setup.gs`.

### A2. Isi email admin yayasan pertama
Buka `Setup.gs`. Di bagian atas ada:
```js
const PENGATURAN_AWAL = {
  EMAIL_ADMIN_YAYASAN: '',
```
Isi email Gmail admin yayasan di antara tanda kutip, misalnya `'admin.annur@gmail.com'`. Simpan (Ctrl+S).

> Email bukan rahasia, jadi aman ditulis di sini. Rahasia sesi dibuat otomatis dan disimpan di Script Properties, tidak pernah ditulis di kode.

### A3. Jalankan setup
1. Di bilah atas editor, pilih fungsi **`setupAppEnvironment`** pada menu dropdown, lalu klik **▶ Jalankan**.
2. Muncul "Otorisasi diperlukan" → **Tinjau izin** → pilih akun pemilik.
3. Muncul "Google belum memverifikasi aplikasi ini". Ini normal karena aplikasi Anda sendiri. Klik **Lanjutan** → **Buka Buku Induk An-Nur (tidak aman)** → **Izinkan**.
4. Tunggu sampai Log eksekusi menampilkan `🎉 Setup selesai.`

✅ Berhasil bila di Google Drive muncul folder **Buku Induk An-Nur** berisi `DB_BukuInduk_AnNur`, `REF_Wilayah`, dan folder `Berkas Siswa`, `Berkas Guru`, `BAP`, `Cadangan`, `Aset`.

> Setup aman dijalankan ulang. Fungsi ini hanya menambah yang belum ada, tanpa menimpa data atau rahasia.

### A4. Impor data wilayah resmi (sekali saja)
Pilih fungsi **`importWilayah`** → **▶ Jalankan**. Prosesnya ± 1–3 menit.

✅ Berhasil bila log menampilkan jumlah Provinsi, Kabupaten, Kecamatan, dan Desa (± 84 ribu), diakhiri `🎉 Import wilayah selesai.`

Bila gagal mengunduh: buka spreadsheet `REF_Wilayah` → sheet **Mentah**, tempel kode wilayah di kolom A dan nama di kolom B (mulai baris 2, format kode seperti `14.06.01.2001`), lalu jalankan **`importWilayahDariSheetMentah`**.

### A5. Deploy sebagai Web App
1. Klik **Terapkan** (Deploy) di kanan atas → **Deployment baru**.
2. Klik ikon ⚙️ di samping "Pilih jenis" → **Aplikasi web**.
3. Isi:
   - Deskripsi: `v1`
   - Jalankan sebagai: **Saya** (akun pemilik)
   - Yang memiliki akses: **Siapa saja** (*Anyone*, bukan "Siapa saja yang memiliki Akun Google")
4. Klik **Terapkan**, lalu **salin URL Aplikasi web** (berakhiran `/exec`). Simpan di Notepad.

✅ Berhasil bila URL tersebut dibuka di browser menampilkan teks seperti `{"success":true,"data":{"aplikasi":"Buku Induk An-Nur",...}}`.

> "Siapa saja" aman: semua data tetap dilindungi login Google dan pemeriksaan hak akses di server pada setiap permintaan.

---

## Tahap B — Client ID login Google

Kerjakan dengan akun pemilik sistem. Anda perlu tahu **username GitHub** yang akan dipakai di Tahap C (misalnya `annur-tebingsuluh`), karena alamat situs nanti adalah `https://USERNAME.github.io`.

1. Buka https://console.cloud.google.com → di atas, klik pemilih proyek → **Proyek baru** → nama `Buku Induk An-Nur` → **Buat**. Pastikan proyek itu yang terpilih.
2. Menu ☰ → **APIs & Services** → **OAuth consent screen** (di tampilan baru disebut **Google Auth Platform**). Klik **Get started / Mulai**:
   - Nama aplikasi: `Buku Induk An-Nur`, email dukungan: email pemilik.
   - Audience/Jenis pengguna: **External**.
   - Email kontak: email pemilik → simpan.
3. Di bagian **Audience**, klik **Publish app** (Terbitkan) agar semua Gmail yang terdaftar di aplikasi bisa masuk. Aplikasi ini hanya meminta nama dan email, jadi tidak perlu verifikasi Google.
4. Buka **Clients / Kredensial** → **Create client / Buat kredensial** → **OAuth client ID**:
   - Application type: **Web application**
   - Name: `Buku Induk Web`
   - **Authorized JavaScript origins** → Add URI: `https://USERNAME.github.io` (ganti USERNAME, **tanpa** garis miring dan tanpa nama repo di belakangnya)
   - Authorized redirect URIs: biarkan kosong.
   - Klik **Create**, lalu salin **Client ID** (berakhiran `.apps.googleusercontent.com`).
5. Kembali ke editor Apps Script, buka `Setup.gs`, tempel Client ID di `PENGATURAN_AWAL.GOOGLE_CLIENT_ID` (di antara tanda kutip), simpan, lalu pilih fungsi **`jalankanSetClientId`** → **▶ Jalankan**.

✅ Berhasil bila log menampilkan `✅ GOOGLE_CLIENT_ID disimpan: ...` berisi Client ID Anda. Tidak perlu deploy ulang. Untuk mengecek kapan saja, jalankan `cekClientId`.

> Client ID bukan rahasia (memang dikirim ke browser), tetapi tetap disimpan di Script Properties agar tidak ada ID yang tertulis di kode.

---

## Tahap C — Frontend di GitHub Pages

### C1. Siapkan folder frontend
1. Ekstrak `buku-induk-annur.zip`, misalnya ke `Documents`. Hasilnya folder **`buku-induk-annur`**.
2. Buka folder itu. Isinya harus **langsung** terlihat seperti ini:
   ```
   buku-induk-annur\
   ├── index.html
   ├── README.md
   ├── PANDUAN-INSTALASI.md
   ├── css\
   └── js\
   ```
   **Folder `buku-induk-annur` inilah folder proyek**, tempat semua perintah git dijalankan. Jangan masuk ke `css` atau `js`, dan jangan naik ke `Documents`.
3. Buka `js\config.js` dengan Notepad. Ganti `https://script.google.com/macros/s/ISI_ID_DEPLOYMENT/exec` dengan URL `/exec` dari Tahap A5. Simpan.

### C2. Pasang Git & buat repository
1. **Install Git** (sekali seumur komputer): unduh dari https://git-scm.com/download/win, install dengan pilihan bawaan. Buka **PowerShell**, ketik `git --version`. Bila muncul `git version 2.x`, Git sudah terpasang.
2. **Identitas Git** (sekali seumur komputer):
   ```
   git config --global user.name "Operator Yayasan An-Nur"
   git config --global user.email "email-akun-github@gmail.com"
   ```
3. **Akun GitHub**: daftar di https://github.com bila belum punya. Username menjadi bagian alamat situs (`USERNAME.github.io`), jadi harus sama dengan yang dipakai di Tahap B.
4. **Repository baru**: di github.com klik **+** → **New repository** → nama `buku-induk-annur` → pilih **Public** → **jangan** centang README, .gitignore, atau license → **Create repository**.

> Repository publik aman: isinya hanya tampilan aplikasi dan alamat API. Tidak ada data, kata sandi, atau rahasia di dalamnya.

### C3. Masuk ke folder proyek & periksa isinya
Cara cepat: buka folder `buku-induk-annur` di File Explorer, klik kolom alamat di atas, ketik `powershell`, tekan Enter. PowerShell terbuka tepat di folder itu.

Ketik:
```
dir
```
**Wajib terlihat `index.html` di daftar**, bersama folder `css` dan `js`. Bila yang terlihat justru folder `buku-induk-annur` lagi, masuk dulu dengan `cd buku-induk-annur` lalu `dir` ulang. Git tidak akan memberi peringatan bila foldernya salah; akibatnya situs 404.

### C4. Kirim ke GitHub (satu per satu)
```
git init
git add .
git commit -m "Upload pertama"
git branch -M main
git remote add origin https://github.com/USERNAME/buku-induk-annur.git
git push -u origin main
```
- Ada **titik** di akhir `git add .`
- Saat `git push` diminta **Username**, ketik username GitHub. Saat diminta **Password**, tempel **Personal Access Token**, bukan kata sandi GitHub.
- Saat menempel token, layar **tetap kosong**. Itu normal. Klik kanan untuk menempel, lalu Enter.

**Membuat token** (bila belum punya): buka https://github.com/settings/tokens → **Generate new token (classic)** → Note `git-push` → Expiration `90 days` → centang **repo** → **Generate token** → salin token `ghp_...` (hanya tampil sekali).

✅ Berhasil bila muncul `Writing objects: 100%` dan `* [new branch] main -> main`.

### C5. Aktifkan GitHub Pages
Di halaman repository: **Settings** → **Pages**:
- Source: **Deploy from a branch**
- Branch: **main** · **/ (root)** → **Save**
- Centang **Enforce HTTPS**

Tunggu 1–2 menit, refresh. Muncul *"Your site is live at https://USERNAME.github.io/buku-induk-annur/"*.

✅ Berhasil bila alamat itu menampilkan halaman **Masuk** dengan tombol **Masuk dengan Google**.

---

## Tahap D — Penggunaan pertama

1. Buka alamat situs, klik **Masuk dengan Google**, pilih Gmail admin yayasan (dari Tahap A2).
2. **Lembaga → Unit Pendidikan**: lengkapi nama lengkap, kode lembaga (NPSN/NSM/izin), nama & NIP/NIY kepala, alamat tiap unit.
3. **Lembaga → Tahun Ajaran**: periksa tahun ajaran aktif (dibuat otomatis).
4. **Pengaturan → Identitas & Kop**: nama yayasan, alamat, kota tanda tangan, telepon, unggah logo.
5. **Pengaturan → Wilayah Default**: pilih provinsi & kabupaten paling umum (mis. Riau, Kampar) agar formulir alamat lebih cepat diisi.
6. **Rombel → Daftar Rombel**: buat rombel tiap unit. Tandai rombel kelas terakhir sebagai *tingkat akhir*.
7. **Pengaturan → Pengguna**: tambahkan Gmail admin tiap unit (peran Admin Unit + pilih unit) dan pengurus asrama. **Guru tidak perlu ditambahkan di sini.**
8. **Asrama → Gedung & Kamar**: buat gedung (Putra/Putri) dan kamar beserta kapasitasnya.
9. Admin unit: **Peserta Didik → Import Excel** dan **GTK → Import Guru** untuk data lama (unduh template di halaman itu).

Guru otomatis bisa masuk lewat HP bila email Google di data gurunya cocok, gurunya aktif, dan terdaftar di minimal satu unit. Musyrif otomatis bisa masuk bila Gmail-nya diisi pada kamar (lihat bagian *Akun Musyrif*).

---

## Memperbarui aplikasi

**Frontend** (file di folder `buku-induk-annur`): dari PowerShell di folder itu:
```
git add .
git commit -m "Keterangan perubahan"
git push
```
Tunggu 1–2 menit. Bila halaman masih versi lama, tekan **Ctrl+Shift+R**.

**Backend** (file `.gs`): setelah menempel kode baru dan menyimpan, buka **Terapkan → Kelola deployment** → ikon ✏️ → Versi: **Versi baru** → **Terapkan**. URL `/exec` tetap sama, jadi `config.js` tidak perlu diubah.

---

## Pembaruan v2.1 — mode cepat (turbo)

Versi 2.1 menambahkan cache di server dan di browser. Berpindah menu yang sudah pernah dibuka kini tampil seketika, login cukup satu panggilan ke server, dan setelah menyimpan, data terbaru langsung ikut dibawa pulang.

**Cara memasang (bila sudah memakai v2.0):**
1. Di editor Apps Script, ganti seluruh isi `Kode.gs`, `Data.gs`, `Laporan.gs`, `Setup.gs`, dan `appsscript.json` dengan versi baru. Simpan.
2. Jalankan **`setupAppEnvironment`** sekali lagi. Google akan meminta izin baru (**mengelola pemicu**). Klik **Izinkan**. Log harus menampilkan `✅ Pemicu pemanas cache aktif`. Data dan rahasia tidak berubah.
3. **Terapkan → Kelola deployment → ✏️ → Versi: Versi baru → Terapkan.** URL `/exec` tetap sama.
4. Frontend: timpa isi folder `buku-induk-annur` dengan isi ZIP baru (**kecuali `js/config.js` milik Anda**), lalu `git add .` → `git commit -m "v2.1 mode cepat"` → `git push`.

**Yang perlu diketahui operator:**

| Hal | Penjelasan |
|---|---|
| Perubahan oleh operator lain | Terlihat paling lambat ± 30 detik. Perubahan Anda sendiri selalu langsung terlihat |
| Edit langsung di Google Sheets | Baru terlihat di aplikasi setelah ≤ 1 jam. Agar langsung terlihat, jalankan fungsi **`bersihkanCache`** dari editor Apps Script |
| Pemicu "pemanas" tiap 1 menit | Menjaga cache server tetap siap. Memakai ± 20–30 menit kuota pemicu per hari (batas akun gratis ± 90 menit). Untuk mematikan: ⚙️ Setelan proyek → Properti skrip → tambah `KEEP_WARM` = `off` |
| Data di browser | Disimpan hanya selama tab terbuka (sessionStorage) dan dihapus saat **Keluar** |
| "Server sedang sibuk" | Kini dicoba ulang otomatis; pesan ini jarang terlihat |

---

## Akun Musyrif / Pembimbing Kamar

Musyrif **tidak perlu didaftarkan** di menu Pengguna. Pengurus asrama (atau admin yayasan) cukup mengisi Gmail musyrif pada kamar:

**Asrama → Gedung & Kamar → Edit kamar → "Gmail musyrif"** → Simpan.

Setelah itu musyrif bisa masuk lewat HP dengan Gmail tersebut dan langsung melihat menu **Kamar Saya**:
- Daftar santri di kamar binaannya: nama, unit, rombel, dan rombel MADIN.
- Detail santri: foto, tempat & tanggal lahir, tanggal masuk kamar, alamat, nama orang tua/wali, serta tombol **WhatsApp wali** dan **Telepon wali**.
- Notifikasi saat ada santri baru masuk, pindah, atau keluar dari kamarnya.

| Hal | Aturan |
|---|---|
| Satu musyrif beberapa kamar | Boleh: isi Gmail yang sama di beberapa kamar |
| Hak akses | Hanya **membaca** santri di kamar binaannya. Tidak bisa mengubah data, membuka berkas selain foto, atau melihat santri kamar lain |
| Musyrif yang juga guru | Masuk sebagai musyrif, dan tetap bisa membuka **Profil Saya** untuk melengkapi data gurunya |
| Mencabut akses | Kosongkan Gmail musyrif pada kamar. Akses langsung tertutup di permintaan berikutnya |
| Gmail admin/operator | Tidak boleh dipakai sebagai Gmail musyrif |

**Pemasangan pertama fitur ini:** setelah mengganti berkas `.gs`, jalankan **`setupAppEnvironment`** sekali (menambah kolom `email_musyrif` di sheet Kamar), lalu buat deployment **Versi baru**.

---

## Pemeliharaan & pemulihan

| Keadaan | Yang dilakukan |
|---|---|
| Admin yayasan terkunci / lupa akun | Di editor Apps Script, buka `Setup.gs`, ganti email di fungsi `jalankanTambahAdmin`, lalu jalankan fungsi itu |
| Cek kelengkapan instalasi | Jalankan `cekInstalasi` dan baca log |
| Data yang diedit langsung di Sheets belum muncul | Jalankan `bersihkanCache` |
| Ingin memulihkan data sebelum kenaikan/kelulusan | Buka folder **Cadangan** di Drive. Setiap proses kenaikan/kelulusan membuat salinan spreadsheet otomatis |
| Akun operator hilang/dicuri | Pengaturan → Pengguna → Nonaktifkan. Akses langsung tertutup pada permintaan berikutnya |
| Lupa keluar di komputer lain | Klik nama Anda di pojok kanan atas → **Keluar dari semua perangkat** |

**Penting:**
- Jangan bagikan spreadsheet `DB_BukuInduk_AnNur` atau folder Drive kepada siapa pun. Semua akses lewat aplikasi.
- Jangan mengedit langsung isi spreadsheet kecuali untuk perbaikan darurat; jangan mengubah judul kolom di baris pertama.
- Batasi siapa saja yang menjadi editor proyek Apps Script.
- Proses **Kenaikan Kelas** untuk **semua rombel** di setiap unit sebelum menetapkan tahun ajaran baru sebagai aktif. Siswa yang tidak diproses tetap tercatat di tahun ajaran lama.

---

## Mengatasi masalah

| Yang terlihat | Penyebab & solusi |
|---|---|
| Halaman masuk: "Aplikasi belum dikonfigurasi: isi GAS_URL…" | `js/config.js` belum diisi. Isi URL `/exec`, lalu `git add .` → `git commit -m "isi config"` → `git push` |
| Tombol Google tidak muncul / "Google Client ID belum diatur" | Tahap B5 belum dijalankan |
| `Error 401: invalid_client` / "The OAuth client was not found" | Client ID yang tersimpan salah. Jalankan `cekClientId`, bandingkan dengan Cloud Console, lalu ulangi B5. Client ID yang baru dibuat bisa butuh 5–30 menit untuk aktif |
| Tombol Google muncul tetapi muncul galat `origin_mismatch` | *Authorized JavaScript origin* di Tahap B4 harus persis `https://USERNAME.github.io` (tanpa `/` dan tanpa nama repo) |
| "Email … belum terdaftar" | Tambahkan di Pengaturan → Pengguna, atau untuk guru: pastikan email Google di data guru benar dan guru terdaftar di unit |
| "Respons server tidak dapat dibaca" | Deployment belum diatur "Siapa saja", atau URL di `config.js` salah. Ulangi Tahap A5 |
| Perubahan backend tidak terasa | Belum membuat **Versi baru** di Kelola deployment |
| Situs 404 di GitHub Pages | Buka repository di github.com. Bila `index.html` tidak terlihat langsung di halaman depan, folder yang di-push salah. Ulangi C3–C4 dari folder `buku-induk-annur` dengan `git push -u origin main --force` |
| Tampilan tanpa warna (CSS hilang) | Folder `css` dan `js` tidak ikut. Jangan unggah lewat tombol "Upload files" di web GitHub; selalu lewat `git push` |
| `Password authentication is not supported` | Gunakan Personal Access Token (lihat C4) |
| Dropdown desa kosong | `importWilayah` belum dijalankan (Tahap A4) |
| "Server sedang sibuk" | Banyak operator menyimpan bersamaan. Tunggu beberapa detik, ulangi |

## Memasang SINAYA di HP seperti aplikasi (v2.6)

SINAYA bisa dipasang di layar utama HP. Setelah dipasang, SINAYA terbuka penuh layar tanpa bilah alamat browser, punya ikon hijau sendiri, dan terbuka lebih cepat. Data tetap selalu diambil langsung dari server.

- **Android (Chrome):** buka SINAYA → ketuk **Lainnya** → **Pasang Aplikasi di HP** → **Pasang**. (Chrome kadang juga menawarkan sendiri lewat pesan "Tambahkan ke layar utama".)
- **iPhone (Safari):** buka SINAYA di **Safari** → ketuk **Bagikan** → **Tambahkan ke Layar Utama** → **Tambah**.
- **Guru & musyrif:** ketuk ikon unduh ⤓ di bilah atas.

Syarat: situs dibuka lewat **https** (GitHub Pages dan Vercel sudah otomatis https).

**Pembaruan:** cukup `git push` seperti biasa. Aplikasi yang terpasang selalu mengambil versi terbaru begitu ada sinyal. Tidak perlu memasang ulang.

**Berkas yang terlibat** (wajib ikut ter-upload, di folder utama sejajar `index.html`): `manifest.webmanifest`, `sw.js`, dan folder `img/`.

## PPDB di SINAYA (v2.6)
Halaman pendaftaran publik `ppdb.html` dan menu **PPDB** untuk panitia. Langkah pemasangan dan cara pakai ada di `PANDUAN-PPDB-SINAYA.md`.
