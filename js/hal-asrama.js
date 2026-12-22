/* hal-asrama.js — Gedung & Kamar, Penempatan Santri */
(function () {
  const esc = UI.esc;

  function formGedung(g) {
    g = g || { jenis: 'Putra', status: 'Aktif' };
    const f = UI.el('<form class="form-grid">' +
      UI.field({ nama: 'nama_gedung', label: 'Nama gedung', wajib: true, nilai: g.nama_gedung, penuh: true }) +
      UI.field({ nama: 'jenis', label: 'Jenis', tipe: 'select', wajib: true, kosong: false, opsi: ['Putra', 'Putri'], nilai: g.jenis }) +
      UI.field({ nama: 'status', label: 'Status', tipe: 'select', kosong: false, opsi: ['Aktif', 'Nonaktif'], nilai: g.status }) +
      UI.field({ nama: 'keterangan', label: 'Keterangan', tipe: 'textarea', nilai: g.keterangan, penuh: true }) + '</form>');
    UI.modal({
      judul: g.asrama_id ? 'Ubah Gedung' : 'Tambah Gedung', isi: f,
      tombol: [{ label: 'Batal' }, { label: 'Simpan', kelas: 'btn-utama', klik: async function () {
        const e = UI.cekWajib(f); if (e) throw new Error(e);
        const d = UI.bacaForm(f); d.asrama_id = g.asrama_id || '';
        await API.kirim('asrama.simpanGedung', d); App.rute();
      } }]
    });
  }

  function formKamar(k, gedung) {
    k = k || { status: 'Aktif', asrama_id: (gedung[0] || {}).asrama_id };
    const f = UI.el('<form class="form-grid">' +
      UI.field({ nama: 'asrama_id', label: 'Gedung', tipe: 'select', wajib: true, opsi: gedung.map(function (g) { return [g.asrama_id, g.nama_gedung + ' (' + g.jenis + ')']; }), nilai: k.asrama_id }) +
      UI.field({ nama: 'nama_kamar', label: 'Nama kamar', wajib: true, nilai: k.nama_kamar }) +
      UI.field({ nama: 'kapasitas', label: 'Kapasitas', tipe: 'number', wajib: true, nilai: k.kapasitas, attr: ' min="1" max="200"' }) +
      UI.field({ nama: 'nama_musyrif', label: 'Nama musyrif/pembimbing kamar', nilai: k.nama_musyrif }) +
      UI.field({ nama: 'email_musyrif', label: 'Gmail musyrif (untuk masuk aplikasi)', tipe: 'email', nilai: k.email_musyrif, penuh: true, bantuan: 'Musyrif otomatis bisa masuk dan melihat santri kamar ini. Satu musyrif boleh membina beberapa kamar. Kosongkan bila tidak perlu akun.' }) +
      UI.field({ nama: 'status', label: 'Status', tipe: 'select', kosong: false, opsi: ['Aktif', 'Nonaktif'], nilai: k.status }) + '</form>');
    UI.modal({
      judul: k.kamar_id ? 'Ubah Kamar' : 'Tambah Kamar', isi: f,
      tombol: [{ label: 'Batal' }, { label: 'Simpan', kelas: 'btn-utama', klik: async function () {
        const e = UI.cekWajib(f); if (e) throw new Error(e);
        const d = UI.bacaForm(f); d.kamar_id = k.kamar_id || '';
        await API.kirim('asrama.simpanKamar', d); App.rute();
      } }]
    });
  }

  function modalPenghuni(k, data) {
    const g = data.gedung.find(function (x) { return x.asrama_id === k.asrama_id; }) || {};
    const lain = data.kamar.filter(function (x) { return x.kamar_id !== k.kamar_id && x.status === 'Aktif' && x.terisi < x.kapasitas && (data.gedung.find(function (y) { return y.asrama_id === x.asrama_id; }) || {}).jenis === g.jenis; });
    const isi = UI.el('<div>' + (k.penghuni.length ? '<table class="tbl"><thead><tr><th>Nama</th><th>Unit</th><th>Rombel</th><th>Masuk</th><th>Aksi</th></tr></thead><tbody>' + k.penghuni.map(function (p) {
      return '<tr><td>' + esc(p.nama_lengkap) + '</td><td><span class="lencana">' + esc(p.unit) + '</span></td><td>' + esc(p.kelas || '-') + '</td><td>' + UI.tgl(p.tgl_masuk) + '</td><td>' +
        '<select data-pindah="' + p.siswa_id + '" style="width:150px;height:30px"><option value="">Pindah ke…</option>' + lain.map(function (x) { return '<option value="' + x.kamar_id + '">' + esc(x.nama_kamar) + ' (sisa ' + (x.kapasitas - x.terisi) + ')</option>'; }).join('') + '</select> ' +
        '<button class="aksi-teks merah" data-keluar="' + p.penempatan_id + '">Keluarkan</button></td></tr>';
    }).join('') + '</tbody></table>' : '<div class="kosong">Kamar masih kosong.</div>') + '</div>');
    const m = UI.modal({ judul: 'Penghuni ' + k.nama_kamar + ' (' + k.terisi + '/' + k.kapasitas + ')', lebar: true, isi: isi });
    UI.$$('[data-pindah]', isi).forEach(function (s) {
      s.addEventListener('change', async function () {
        if (!s.value) return;
        try { await API.kirim('asrama.tempatkan', { kamar_id: s.value, siswa_ids: [s.dataset.pindah] }); m.tutup(); App.rute(); } catch (e) { UI.galat(e); s.value = ''; }
      });
    });
    UI.$$('[data-keluar]', isi).forEach(function (b) {
      b.addEventListener('click', async function () {
        if (!(await UI.konfirmasi({ judul: 'Keluarkan dari kamar', pesan: 'Keluarkan santri ini dari kamar? Ia akan kembali ke daftar belum ditempatkan.', bahaya: true, ok: 'Keluarkan' }))) return;
        await UI.proses(b, async function () { await API.kirim('asrama.keluarkan', { penempatan_id: b.dataset.keluar }); m.tutup(); App.rute(); });
      });
    });
  }

  async function renderKamar(el) {
    const d = await API.ambil('asrama.data');
    const namaG = {};
    d.gedung.forEach(function (g) { namaG[g.asrama_id] = g; });
    el.innerHTML = '<div class="kepala-hal"><h2>Gedung & Kamar</h2><button class="btn" id="t-gedung">+ Tambah Gedung</button><button class="btn btn-utama" id="t-kamar">+ Tambah Kamar</button></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Gedung</h3></div><div id="tbl-g"></div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Kamar</h3><select id="f-g" style="max-width:220px"><option value="">Semua gedung</option>' +
      d.gedung.map(function (g) { return '<option value="' + g.asrama_id + '">' + esc(g.nama_gedung) + '</option>'; }).join('') + '</select></div><div id="tbl-k"></div></div>';
    UI.tabel(UI.$('#tbl-g', el), {
      data: d.gedung, semua: true, kosong: 'Belum ada gedung.',
      kolom: [{ judul: 'Nama Gedung', isi: function (g) { return '<b>' + esc(g.nama_gedung) + '</b>'; } },
        { judul: 'Jenis', isi: function (g) { return UI.pil(g.jenis, g.jenis === 'Putri' ? 'biru' : 'navy'); } },
        { judul: 'Kamar', isi: function (g) { return d.kamar.filter(function (k) { return k.asrama_id === g.asrama_id; }).length; }, kelas: 'angka-sel' },
        { judul: 'Keterangan', isi: function (g) { return esc(g.keterangan || '-'); } },
        { judul: 'Status', isi: function (g) { return UI.pil(g.status); } },
        { judul: 'Aksi', isi: function (g) { return '<button class="aksi-teks" data-eg="' + g.asrama_id + '">Edit</button>'; } }],
      setelah: function (w) { UI.$$('[data-eg]', w).forEach(function (b) { b.addEventListener('click', function () { formGedung(namaG[b.dataset.eg]); }); }); }
    });
    const tblK = UI.tabel(UI.$('#tbl-k', el), {
      data: [], perHalaman: 50, kosong: 'Belum ada kamar.',
      kolom: [{ judul: 'Gedung', isi: function (k) { return esc((namaG[k.asrama_id] || {}).nama_gedung || '-'); } },
        { judul: 'Kamar', isi: function (k) { return '<b>' + esc(k.nama_kamar) + '</b>'; } },
        { judul: 'Kapasitas', field: 'kapasitas', kelas: 'angka-sel' }, { judul: 'Terisi', field: 'terisi', kelas: 'angka-sel' },
        { judul: 'Sisa', isi: function (k) { const s = k.kapasitas - k.terisi; return s <= 0 ? UI.pil('Penuh') : s; }, kelas: 'angka-sel' },
        { judul: 'Musyrif', isi: function (k) { return esc(k.nama_musyrif || '-') + (k.email_musyrif ? '<div class="kecil muted">' + esc(k.email_musyrif) + ' ' + UI.pil('Akun aktif', 'hijau') + '</div>' : ''); } },
        { judul: 'Status', isi: function (k) { return UI.pil(k.status); } },
        { judul: 'Aksi', isi: function (k) { return '<button class="aksi-teks" data-ph="' + k.kamar_id + '">Penghuni</button><button class="aksi-teks" data-ek="' + k.kamar_id + '">Edit</button>'; } }],
      setelah: function (w) {
        UI.$$('[data-ek]', w).forEach(function (b) { b.addEventListener('click', function () { formKamar(d.kamar.find(function (k) { return k.kamar_id === b.dataset.ek; }), d.gedung.filter(function (g) { return g.status === 'Aktif'; })); }); });
        UI.$$('[data-ph]', w).forEach(function (b) { b.addEventListener('click', function () { modalPenghuni(d.kamar.find(function (k) { return k.kamar_id === b.dataset.ph; }), d); }); });
      }
    });
    function saring() { const g = UI.$('#f-g', el).value; tblK.setData(d.kamar.filter(function (k) { return !g || k.asrama_id === g; })); }
    UI.$('#f-g', el).addEventListener('change', saring);
    saring();
    UI.$('#t-gedung', el).addEventListener('click', function () { formGedung(null); });
    UI.$('#t-kamar', el).addEventListener('click', function () {
      const aktif = d.gedung.filter(function (g) { return g.status === 'Aktif'; });
      if (!aktif.length) return UI.toast('Tambahkan gedung terlebih dahulu.', 'galat');
      formKamar(null, aktif);
    });
  }

  async function renderPenempatan(el) {
    const d = await API.ambil('asrama.data');
    const gedung = {};
    d.gedung.forEach(function (g) { gedung[g.asrama_id] = g; });
    el.innerHTML = '<div class="kepala-hal"><h2>Penempatan Santri</h2><span class="pil kuning">' + d.belum.length + ' belum ditempatkan</span></div>' +
      '<div class="peringatan biru">Santri harus berstatus Mukim dan Aktif; jenis kelamin harus sesuai jenis gedung; kamar tidak boleh melebihi kapasitas. Untuk pindah atau mengeluarkan santri, buka menu Gedung & Kamar → Penghuni.</div>' +
      '<div class="grid-3-1"><div class="kartu"><div class="saring"><input type="search" id="cari" placeholder="Cari nama"><select id="f-jk"><option value="">L/P</option><option value="L">Putra</option><option value="P">Putri</option></select>' +
      '<select id="f-unit"><option value="">Semua unit</option>' + App.unitAktif().map(function (u) { return '<option value="' + u.unit_id + '">' + esc(u.nama_singkat) + '</option>'; }).join('') + '</select></div>' +
      '<div class="kartu-kepala" style="border-bottom:0"><label class="cek"><input type="checkbox" id="cek-semua"> Pilih semua yang tampil</label><span class="spasi"></span><span id="jml-pilih" class="muted kecil">0 dipilih</span></div><div id="tbl"></div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Kamar Tujuan</h3></div><div class="kartu-isi"><select id="kamar"><option value="">— Pilih kamar —</option></select>' +
      '<div id="info-kamar" class="mt-s kecil muted"></div><button class="btn btn-utama btn-penuh mt" id="tempatkan">Tempatkan</button></div></div></div>';
    const dipilih = {};
    const tbl = UI.tabel(UI.$('#tbl', el), {
      data: [], perHalaman: 50, kosong: 'Semua santri mukim sudah ditempatkan. 👍',
      kolom: [{ judul: '', isi: function (s) { return '<input type="checkbox" data-s="' + s.siswa_id + '"' + (dipilih[s.siswa_id] ? ' checked' : '') + '>'; } },
        { judul: 'Nama', isi: function (s) { return '<b>' + esc(s.nama_lengkap) + '</b>'; } }, { judul: 'L/P', field: 'jenis_kelamin' },
        { judul: 'Unit', isi: function (s) { return '<span class="lencana">' + esc(s.unit) + '</span>'; } }, { judul: 'Rombel', isi: function (s) { return esc(s.kelas || '-'); } }],
      setelah: function (w) {
        UI.$$('[data-s]', w).forEach(function (c) { c.addEventListener('change', function () { if (c.checked) dipilih[c.dataset.s] = true; else delete dipilih[c.dataset.s]; perbarui(); }); });
      }
    });
    let tampil = [];
    function saring() {
      const q = UI.$('#cari', el).value.toLowerCase(), jk = UI.$('#f-jk', el).value, u = UI.$('#f-unit', el).value;
      tampil = d.belum.filter(function (s) { return (!q || s.nama_lengkap.toLowerCase().indexOf(q) >= 0) && (!jk || s.jenis_kelamin === jk) && (!u || s.unit === u); });
      tbl.setData(tampil);
    }
    function perbarui() {
      const ids = Object.keys(dipilih);
      UI.$('#jml-pilih', el).textContent = ids.length + ' dipilih';
      const jkSet = {};
      ids.forEach(function (id) { const s = d.belum.find(function (x) { return x.siswa_id === id; }); if (s) jkSet[s.jenis_kelamin] = true; });
      const jk = Object.keys(jkSet);
      const jenis = jk.length === 1 ? (jk[0] === 'P' ? 'Putri' : 'Putra') : '';
      const sel = UI.$('#kamar', el), lama = sel.value;
      sel.innerHTML = '<option value="">— Pilih kamar —</option>' + d.kamar.filter(function (k) {
        const g = gedung[k.asrama_id] || {};
        return k.status === 'Aktif' && g.status === 'Aktif' && (!jenis || g.jenis === jenis);
      }).map(function (k) {
        const g = gedung[k.asrama_id], sisa = k.kapasitas - k.terisi;
        return '<option value="' + k.kamar_id + '"' + (sisa <= 0 ? ' disabled' : '') + (k.kamar_id === lama ? ' selected' : '') + '>' + esc(g.nama_gedung + ' · ' + k.nama_kamar) + ' — sisa ' + Math.max(sisa, 0) + (sisa <= 0 ? ' (Penuh)' : '') + '</option>';
      }).join('');
      UI.$('#info-kamar', el).textContent = jk.length > 1 ? 'Pilihan berisi putra dan putri — pilih satu jenis saja.' : (jenis ? 'Menampilkan kamar gedung ' + jenis + '.' : '');
    }
    UI.$$('.saring input, .saring select', el).forEach(function (i) { i.addEventListener('input', saring); });
    UI.$('#cek-semua', el).addEventListener('change', function (e) {
      tampil.forEach(function (s) { if (e.target.checked) dipilih[s.siswa_id] = true; else delete dipilih[s.siswa_id]; });
      tbl.render(); perbarui();
    });
    saring(); perbarui();
    UI.$('#tempatkan', el).addEventListener('click', function () {
      UI.proses(UI.$('#tempatkan', el), async function () {
        const ids = Object.keys(dipilih), kamar = UI.$('#kamar', el).value;
        if (!ids.length) throw new Error('Centang santri yang akan ditempatkan.');
        if (!kamar) throw new Error('Pilih kamar tujuan.');
        const k = d.kamar.find(function (x) { return x.kamar_id === kamar; });
        if (ids.length > k.kapasitas - k.terisi) throw new Error('Sisa kamar ' + (k.kapasitas - k.terisi) + ', sedangkan yang dipilih ' + ids.length + ' santri.');
        await API.kirim('asrama.tempatkan', { kamar_id: kamar, siswa_ids: ids });
        App.rute();
      });
    });
  }

  const mAsrama = function () { return [['asrama.data', {}]]; };
  App.daftar('asrama', { judul: 'Gedung & Kamar', peran: App.YA, render: renderKamar, muat: mAsrama });
  App.daftar('asrama/penempatan', { judul: 'Penempatan Santri', peran: App.YA, render: renderPenempatan, muat: mAsrama, diam: false });
})();
