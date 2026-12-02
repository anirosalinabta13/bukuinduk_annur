/* hal-lembaga.js — Unit Pendidikan & Tahun Ajaran */
(function () {
  const esc = UI.esc;

  function formUnit(u) {
    const baru = !u;
    u = u || { jenis: 'Formal', status: 'Aktif' };
    const f = UI.el('<form class="form-grid">' +
      UI.field({ nama: 'unit_id', label: 'Kode unit', wajib: true, nilai: u.unit_id, readonly: !baru, bantuan: 'Contoh: SMP, MA. Tidak dapat diubah setelah dibuat.' }) +
      UI.field({ nama: 'nama_singkat', label: 'Nama singkat', wajib: true, nilai: u.nama_singkat }) +
      UI.field({ nama: 'nama_lengkap', label: 'Nama lengkap', wajib: true, nilai: u.nama_lengkap, penuh: true }) +
      UI.field({ nama: 'jenis', label: 'Jenis', tipe: 'select', kosong: false, opsi: [['Formal', 'Formal'], ['Nonformal', 'Nonformal (MADIN)']], nilai: u.jenis }) +
      UI.field({ nama: 'kode_lembaga', label: 'Kode lembaga (NPSN/NSM/izin)', nilai: u.kode_lembaga }) +
      UI.field({ nama: 'nama_kepala', label: 'Nama kepala', nilai: u.nama_kepala }) +
      UI.field({ nama: 'nip_kepala', label: 'NIP/NIY kepala', nilai: u.nip_kepala }) +
      UI.field({ nama: 'alamat', label: 'Alamat unit', tipe: 'textarea', nilai: u.alamat, penuh: true }) +
      UI.field({ nama: 'urutan', label: 'Urutan tampil', tipe: 'number', nilai: u.urutan }) +
      UI.field({ nama: 'status', label: 'Status', tipe: 'select', kosong: false, opsi: ['Aktif', 'Nonaktif'], nilai: u.status }) +
      '</form>');
    UI.modal({
      judul: baru ? 'Tambah Unit' : 'Ubah Unit ' + u.nama_singkat, lebar: true, isi: f,
      tombol: [{ label: 'Batal' }, {
        label: 'Simpan', kelas: 'btn-utama', klik: async function () {
          const g = UI.cekWajib(f); if (g) throw new Error(g);
          const d = UI.bacaForm(f); d.baru = baru;
          await API.kirim('unit.simpan', d);
          await App.segarkanBoot(); App.rute();
        }
      }]
    });
  }

  async function renderUnit(el) {
    const list = await API.ambil('unit.list');
    const y = App.adalah('yayasan');
    el.innerHTML = '<div class="kepala-hal"><h2>Unit Pendidikan</h2>' + (y ? '<button class="btn btn-utama" id="tambah">+ Tambah Unit</button>' : '') + '</div>' +
      '<div class="kartu"><div id="tbl"></div></div>';
    UI.tabel(UI.$('#tbl', el), {
      data: list, semua: true,
      kolom: [
        { judul: 'Kode', isi: function (u) { return '<b>' + esc(u.unit_id) + '</b>'; } },
        { judul: 'Nama Lengkap', field: 'nama_lengkap' },
        { judul: 'Jenis', isi: function (u) { return UI.pil(u.jenis, u.jenis === 'Formal' ? 'navy' : 'oranye'); } },
        { judul: 'Kode Lembaga', isi: function (u) { return '<span class="num">' + esc(u.kode_lembaga || '-') + '</span>'; } },
        { judul: 'Kepala', isi: function (u) { return esc(u.nama_kepala || '-') + (u.nip_kepala ? '<div class="kecil muted num">' + esc(u.nip_kepala) + '</div>' : ''); } },
        { judul: 'Status', isi: function (u) { return UI.pil(u.status); } },
        { judul: 'Aksi', isi: function (u) { return y ? '<button class="aksi-teks" data-ubah="' + u.unit_id + '">Edit</button>' : '<span class="muted kecil">Lihat</span>'; } }
      ],
      setelah: function (w) {
        UI.$$('[data-ubah]', w).forEach(function (b) { b.addEventListener('click', function () { formUnit(list.find(function (u) { return u.unit_id === b.dataset.ubah; })); }); });
      }
    });
    if (y) UI.$('#tambah', el).addEventListener('click', function () { formUnit(null); });
  }

  function formTa(t) {
    t = t || {};
    const f = UI.el('<form class="form-grid">' +
      UI.field({ nama: 'nama', label: 'Tahun ajaran', wajib: true, nilai: t.nama, placeholder: '2026/2027', penuh: true }) +
      UI.field({ nama: 'tgl_mulai', label: 'Tanggal mulai', tipe: 'date', nilai: t.tgl_mulai }) +
      UI.field({ nama: 'tgl_selesai', label: 'Tanggal selesai', tipe: 'date', nilai: t.tgl_selesai }) + '</form>');
    UI.modal({
      judul: t.ta_id ? 'Ubah Tahun Ajaran' : 'Tambah Tahun Ajaran', isi: f,
      tombol: [{ label: 'Batal' }, {
        label: 'Simpan', kelas: 'btn-utama', klik: async function () {
          const g = UI.cekWajib(f); if (g) throw new Error(g);
          const d = UI.bacaForm(f); d.ta_id = t.ta_id || '';
          await API.kirim('ta.simpan', d);
          await App.segarkanBoot(); App.rute();
        }
      }]
    });
  }

  async function renderTa(el) {
    const list = await API.ambil('ta.list');
    const y = App.adalah('yayasan');
    el.innerHTML = '<div class="kepala-hal"><h2>Tahun Ajaran</h2>' + (y ? '<button class="btn btn-utama" id="tambah">+ Tambah Tahun Ajaran</button>' : '') + '</div>' +
      '<div class="peringatan biru">Hanya satu tahun ajaran yang aktif. Tahun ajaran lain menjadi arsip dan tetap bisa dilihat di Beranda lewat pilihan TA di bagian atas.</div>' +
      '<div class="kartu"><div id="tbl"></div></div>';
    UI.tabel(UI.$('#tbl', el), {
      data: list, semua: true,
      kolom: [
        { judul: 'Tahun Ajaran', isi: function (t) { return '<b>' + esc(t.nama) + '</b>'; } },
        { judul: 'Mulai', isi: function (t) { return UI.tgl(t.tgl_mulai); } },
        { judul: 'Selesai', isi: function (t) { return UI.tgl(t.tgl_selesai); } },
        { judul: 'Status', isi: function (t) { return UI.pil(t.status); } },
        { judul: 'Aksi', isi: function (t) {
          if (!y) return '';
          return '<button class="aksi-teks" data-ubah="' + t.ta_id + '">Edit</button>' + (t.status !== 'Aktif' ? '<button class="aksi-teks" data-aktif="' + t.ta_id + '">Tetapkan aktif</button>' : '');
        } }
      ],
      setelah: function (w) {
        UI.$$('[data-ubah]', w).forEach(function (b) { b.addEventListener('click', function () { formTa(list.find(function (t) { return t.ta_id === b.dataset.ubah; })); }); });
        UI.$$('[data-aktif]', w).forEach(function (b) {
          b.addEventListener('click', async function () {
            const t = list.find(function (x) { return x.ta_id === b.dataset.aktif; });
            const ok = await UI.konfirmasi({ judul: 'Tetapkan tahun ajaran aktif', pesan: 'Jadikan ' + t.nama + ' sebagai tahun ajaran aktif? Siswa baru dan rombel akan memakai tahun ajaran ini. Pastikan kenaikan kelas sudah diproses ke tahun ajaran ini.' });
            if (!ok) return;
            await UI.proses(b, async function () { await API.kirim('ta.aktifkan', { ta_id: t.ta_id }); App.state.ta_id = t.ta_id; await App.segarkanBoot(); App.rute(); });
          });
        });
      }
    });
    if (y) UI.$('#tambah', el).addEventListener('click', function () { formTa(null); });
  }

  const mUnit = function () { return [['unit.list', {}]]; }, mTa = function () { return [['ta.list', {}]]; };
  App.daftar('lembaga', { judul: 'Unit Pendidikan', peran: App.YU, render: renderUnit, muat: mUnit });
  App.daftar('lembaga/unit', { judul: 'Unit Pendidikan', peran: App.YU, render: renderUnit, muat: mUnit });
  App.daftar('lembaga/ta', { judul: 'Tahun Ajaran', peran: App.YU, render: renderTa, muat: mTa });
})();
