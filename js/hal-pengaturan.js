/* hal-pengaturan.js — Pengguna, Identitas & Kop, Wilayah Default, Log Aktivitas */
(function () {
  const esc = UI.esc;
  const PERAN = [['yayasan', 'Admin Yayasan'], ['unit', 'Admin Unit'], ['asrama', 'Pengurus Asrama'], ['panitia', 'Panitia PPDB']];

  function formPengguna(u) {
    const baru = !u;
    u = u || { status: 'Aktif', peran: 'unit' };
    const f = UI.el('<form class="form-grid">' +
      UI.field({ nama: 'email', label: 'Email Gmail', tipe: 'email', wajib: true, nilai: u.email, readonly: !baru, penuh: true, bantuan: baru ? 'Akun Google yang dipakai untuk masuk.' : 'Email tidak dapat diubah. Nonaktifkan lalu buat akun baru bila perlu.' }) +
      UI.field({ nama: 'nama', label: 'Nama', wajib: true, nilai: u.nama, penuh: true }) +
      UI.field({ nama: 'peran', label: 'Peran', tipe: 'select', wajib: true, kosong: false, opsi: PERAN, nilai: u.peran }) +
      UI.field({ nama: 'unit_id', label: 'Unit (Admin Unit; Panitia PPDB: kosong = semua jenjang)', tipe: 'select', opsi: App.unitAktif().map(function (x) { return [x.unit_id, x.nama_singkat]; }), nilai: u.unit_id }) +
      UI.field({ nama: 'status', label: 'Status', tipe: 'select', kosong: false, opsi: ['Aktif', 'Nonaktif'], nilai: u.status }) + '</form>');
    const atur = function () { const p = UI.$('[name=peran]', f).value; UI.$('[name=unit_id]', f).disabled = p !== 'unit' && p !== 'panitia'; };
    UI.$('[name=peran]', f).addEventListener('change', atur); atur();
    UI.modal({
      judul: baru ? 'Tambah Pengguna' : 'Ubah Pengguna', isi: f,
      tombol: [{ label: 'Batal' }, { label: 'Simpan', kelas: 'btn-utama', klik: async function () {
        const e = UI.cekWajib(f); if (e) throw new Error(e);
        const d = UI.bacaForm(f); d.baru = baru;
        if (d.peran === 'unit' && !d.unit_id) throw new Error('Pilih unit untuk Admin Unit.');
        await API.kirim('pengguna.simpan', d); App.rute();
      } }]
    });
  }

  async function renderPengguna(el) {
    const list = await API.ambil('pengguna.list');
    el.innerHTML = '<div class="kepala-hal"><h2>Pengguna</h2><button class="btn btn-utama" id="tambah">+ Tambah Pengguna</button></div>' +
      '<div class="peringatan biru">Guru dan musyrif tidak perlu didaftarkan di sini. Guru otomatis bisa masuk bila email Google di data gurunya cocok, aktif, dan terdaftar di minimal satu unit. Musyrif otomatis bisa masuk bila Gmail-nya diisi pada kamar (menu Asrama → Gedung & Kamar → Edit kamar).</div>' +
      '<div class="kartu"><div id="tbl"></div></div>';
    UI.tabel(UI.$('#tbl', el), {
      data: list, kosong: 'Belum ada pengguna.',
      kolom: [{ judul: 'Nama', isi: function (u) { return '<b>' + esc(u.nama) + '</b>'; } }, { judul: 'Email', field: 'email' },
        { judul: 'Peran', isi: function (u) { return esc(u.label_peran); } }, { judul: 'Unit', isi: function (u) { return u.unit_id ? '<span class="lencana">' + esc(u.unit_id) + '</span>' : '-'; } },
        { judul: 'Status', isi: function (u) { return UI.pil(u.status); } },
        { judul: 'Aksi', isi: function (u) { return '<button class="aksi-teks" data-ubah="' + esc(u.email) + '">Edit</button>'; } }],
      setelah: function (w) { UI.$$('[data-ubah]', w).forEach(function (b) { b.addEventListener('click', function () { formPengguna(list.find(function (u) { return u.email === b.dataset.ubah; })); }); }); }
    });
    UI.$('#tambah', el).addEventListener('click', function () { formPengguna(null); });
  }

  async function renderIdentitas(el) {
    const p = await API.ambil('pengaturan.get');
    el.innerHTML = '<div class="kepala-hal"><h2>Identitas & Kop</h2></div><div class="grid-3-1"><div class="kartu"><form class="kartu-isi form-grid" id="f">' +
      UI.field({ nama: 'NAMA_YAYASAN', label: 'Nama yayasan', wajib: true, nilai: p.NAMA_YAYASAN, penuh: true }) +
      UI.field({ nama: 'ALAMAT_YAYASAN', label: 'Alamat yayasan', tipe: 'textarea', nilai: p.ALAMAT_YAYASAN, penuh: true }) +
      UI.field({ nama: 'KOTA_TTD', label: 'Kota untuk tanda tangan', nilai: p.KOTA_TTD, placeholder: 'Contoh: Tebing Suluh' }) +
      UI.field({ nama: 'TELEPON', label: 'Telepon', nilai: p.TELEPON }) +
      '<div class="penuh"><h4 style="margin:8px 0 2px">Aplikasi terhubung</h4><p class="muted kecil" style="margin:0">Alamat halaman SITARA dan SIDAYA (GitHub Pages / Vercel, bukan URL /exec). Bila diisi, tombol <b>Pindah aplikasi</b> muncul di bilah atas.</p></div>' +
      UI.field({ nama: 'URL_SITARA', label: 'Alamat SITARA', nilai: p.URL_SITARA, placeholder: 'https://…', penuh: true }) +
      UI.field({ nama: 'URL_SIDAYA', label: 'Alamat SIDAYA', nilai: p.URL_SIDAYA, placeholder: 'https://…', penuh: true }) +
      '</form><div class="kartu-kaki"><button class="btn btn-utama" id="simpan">Simpan</button></div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Logo</h3></div><div class="kartu-isi tengah">' +
      (p.logo ? '<img src="' + p.logo + '" style="width:120px;height:120px;object-fit:contain;border:1px solid var(--garis);border-radius:6px">' : '<div class="logo-ganti" style="width:120px;height:120px">AN</div>') +
      '<p class="muted kecil">PNG/JPG, otomatis diperkecil menjadi 256 px. Dipakai di kop PDF dan halaman masuk.</p><button class="btn btn-navy" id="logo">Ganti Logo</button></div></div></div>';
    UI.$('#simpan', el).addEventListener('click', function () {
      const f = UI.$('#f', el);
      UI.proses(UI.$('#simpan', el), async function () {
        const e = UI.cekWajib(f); if (e) throw new Error(e);
        await API.kirim('pengaturan.simpan', UI.bacaForm(f)); await App.segarkanBoot(); App.pindahAplikasi && App.pindahAplikasi();
      });
    });
    UI.$('#logo', el).addEventListener('click', async function () {
      const file = await UI.pilihBerkas('image/png,image/jpeg');
      if (!file) return;
      UI.proses(UI.$('#logo', el), async function () {
        const f = await UI.bacaBerkas(file, { tipe: ['image/png', 'image/jpeg'], labelTipe: 'PNG atau JPG', maks: 300 * 1024, sisi: 256, png: file.type === 'image/png' });
        await API.kirim('pengaturan.logo', { mime: f.mime, base64: f.base64 });
        await App.segarkanBoot();
        App.rute();
      });
    });
  }

  async function renderWilayah(el) {
    const p = await API.ambil('pengaturan.get');
    el.innerHTML = '<div class="kepala-hal"><h2>Wilayah Default</h2></div><div class="kartu"><div class="kartu-isi">' +
      '<p class="muted" style="margin-top:0">Provinsi dan kabupaten ini otomatis terpilih saat mengisi alamat siswa/guru baru, sehingga operator cukup memilih kecamatan dan desa.</p>' +
      '<div class="form-grid"><div class="field"><label class="lbl">Provinsi</label><select id="prov"><option value="">Memuat…</option></select></div>' +
      '<div class="field"><label class="lbl">Kabupaten/Kota</label><select id="kab"><option value="">— Pilih —</option></select></div></div></div>' +
      '<div class="kartu-kaki"><button class="btn btn-utama" id="simpan">Simpan</button></div></div>';
    const prov = UI.$('#prov', el), kab = UI.$('#kab', el);
    async function isi(sel, level, induk, pilih) {
      const d = await API.ambil('wilayah.anak', { level: level, induk: induk });
      sel.innerHTML = '<option value="">— Pilih —</option>' + d.map(function (x) { return '<option value="' + esc(x.k) + '"' + (x.k === pilih ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('');
    }
    await isi(prov, 'prov', '', p.PROV_DEFAULT);
    if (!prov.options.length || prov.options.length === 1) {
      UI.$('.kartu-isi', el).insertAdjacentHTML('beforeend', '<div class="peringatan kuning mt">Data wilayah belum diimpor. Jalankan importWilayah() di editor Apps Script.</div>');
    }
    if (p.PROV_DEFAULT) await isi(kab, 'kab', p.PROV_DEFAULT, p.KAB_DEFAULT);
    prov.addEventListener('change', function () { kab.innerHTML = '<option value="">— Pilih —</option>'; if (prov.value) isi(kab, 'kab', prov.value, '').catch(UI.galat); });
    UI.$('#simpan', el).addEventListener('click', function () {
      UI.proses(UI.$('#simpan', el), async function () {
        await API.kirim('pengaturan.simpan', { PROV_DEFAULT: prov.value, KAB_DEFAULT: kab.value });
        await App.segarkanBoot();
      });
    });
  }

  async function renderLog(el) {
    const y = App.adalah('yayasan');
    el.innerHTML = '<div class="kepala-hal"><h2>Log Aktivitas</h2></div><div class="kartu"><div class="saring">' +
      '<input type="search" id="email" placeholder="Email pengguna">' +
      (y ? '<select id="unit"><option value="">Semua unit</option>' + App.unitAktif().map(function (u) { return '<option value="' + u.unit_id + '">' + esc(u.nama_singkat) + '</option>'; }).join('') + '</select>' : '') +
      '<input type="date" id="dari" title="Dari tanggal"><input type="date" id="sampai" title="Sampai tanggal"><button class="btn btn-kecil btn-navy" id="terapkan">Terapkan</button></div><div id="tbl"></div></div>';
    const tbl = UI.tabel(UI.$('#tbl', el), {
      data: [], perHalaman: 50, kosong: 'Tidak ada aktivitas.',
      kolom: [{ judul: 'Waktu', isi: function (r) { return '<span class="num kecil">' + esc(r.waktu) + '</span>'; } },
        { judul: 'Pengguna', isi: function (r) { return esc(r.email) + '<div class="kecil muted">' + esc(r.peran) + (r.unit_id ? ' · ' + esc(r.unit_id) : '') + '</div>'; } },
        { judul: 'Aksi', isi: function (r) { return '<code class="kecil">' + esc(r.aksi) + '</code>'; } },
        { judul: 'Ringkasan', isi: function (r) { return '<span class="kecil">' + esc(r.ringkasan) + '</span>'; } }]
    });
    async function muat() {
      const d = await API.ambil('log.list', { email: UI.$('#email', el).value, unit_id: y ? UI.$('#unit', el).value : '', dari: UI.$('#dari', el).value, sampai: UI.$('#sampai', el).value });
      tbl.setData(d);
    }
    UI.$('#terapkan', el).addEventListener('click', function () { UI.proses(UI.$('#terapkan', el), muat); });
    await muat();
  }

  const mPengguna = function () { return [['pengguna.list', {}]]; }, mAtur = function () { return [['pengaturan.get', {}]]; };
  App.daftar('pengaturan', { judul: 'Pengguna', peran: App.Y, render: renderPengguna, muat: mPengguna });
  App.daftar('pengaturan/pengguna', { judul: 'Pengguna', peran: App.Y, render: renderPengguna, muat: mPengguna });
  App.daftar('pengaturan/identitas', { judul: 'Identitas & Kop', peran: App.Y, render: renderIdentitas, muat: mAtur, diam: false });
  App.daftar('pengaturan/wilayah', { judul: 'Wilayah Default', peran: App.Y, render: renderWilayah, muat: mAtur, diam: false });
  App.daftar('pengaturan/log', { judul: 'Log Aktivitas', peran: App.YU, render: renderLog, diam: false,
    muat: function () { return [['log.list', { email: '', unit_id: '', dari: '', sampai: '' }]]; } });
})();
