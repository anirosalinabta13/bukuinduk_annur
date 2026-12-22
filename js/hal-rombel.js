/* hal-rombel.js — Daftar Rombel, Anggota Rombel, Kenaikan Kelas, Kelulusan */
(function () {
  const esc = UI.esc;

  // ============ DAFTAR ROMBEL ============
  function formKelas(k, unitId) {
    k = k || { unit_id: unitId, is_tingkat_akhir: 'Tidak' };
    const f = UI.el('<form class="form-grid">' +
      UI.field({ nama: 'unit_id', label: 'Unit', tipe: 'select', wajib: true, opsi: App.opsiUnit(false), nilai: k.unit_id, disabled: !!k.kelas_id || App.peran() === 'unit', kosong: false }) +
      UI.field({ nama: 'nama_kelas', label: 'Nama rombel', wajib: true, nilai: k.nama_kelas, placeholder: 'Contoh: VII A' }) +
      UI.field({ nama: 'tingkat', label: 'Tingkat', tipe: 'number', nilai: k.tingkat, placeholder: 'Contoh: 7' }) +
      UI.field({ nama: 'jurusan', label: 'Jurusan', nilai: k.jurusan, placeholder: 'Opsional, contoh: TKJ' }) +
      UI.field({ nama: 'is_tingkat_akhir', label: 'Rombel tingkat akhir (bisa diluluskan)', tipe: 'cek', nilai: k.is_tingkat_akhir === 'Ya', penuh: true }) +
      '</form>');
    UI.modal({
      judul: k.kelas_id ? 'Ubah Rombel' : 'Tambah Rombel', isi: f,
      tombol: [{ label: 'Batal' }, {
        label: 'Simpan', kelas: 'btn-utama', klik: async function () {
          const g = UI.cekWajib(f); if (g) throw new Error(g);
          const d = UI.bacaForm(f);
          d.kelas_id = k.kelas_id || ''; d.unit_id = k.kelas_id ? k.unit_id : (d.unit_id || unitId);
          d.is_tingkat_akhir = d.is_tingkat_akhir ? 'Ya' : 'Tidak';
          await API.kirim('kelas.simpan', d);
          await App.segarkanKelas(); App.rute();
        }
      }]
    });
  }

  async function renderDaftar(el) {
    const unitId = App.unitKerja();
    await App.segarkanBoot();
    const list = (App.boot.kelas || []).filter(function (k) { return !unitId || k.unit_id === unitId; });
    el.innerHTML = '<div class="kepala-hal"><h2>Daftar Rombel ' + (unitId ? '— ' + esc(App.namaUnit(unitId)) : '(semua unit)') + '</h2>' +
      '<button class="btn btn-utama" id="tambah">+ Tambah Rombel</button></div>' +
      '<div class="kartu"><div class="saring"><input type="search" id="cari" placeholder="Cari nama rombel…"><select id="f-status"><option value="Aktif">Aktif</option><option value="Arsip">Arsip</option><option value="">Semua status</option></select></div><div id="tbl"></div></div>';
    const tbl = UI.tabel(UI.$('#tbl', el), {
      data: [], perHalaman: 50,
      kolom: [
        { judul: 'Unit', isi: function (k) { return '<span class="lencana">' + esc(k.unit_id) + '</span>'; } },
        { judul: 'Nama Rombel', isi: function (k) { return '<b>' + esc(k.nama_kelas) + '</b>'; } },
        { judul: 'Tingkat', field: 'tingkat' }, { judul: 'Jurusan', isi: function (k) { return esc(k.jurusan || '-'); } },
        { judul: 'Tingkat Akhir', isi: function (k) { return k.is_tingkat_akhir === 'Ya' ? UI.pil('Ya', 'biru') : '-'; } },
        { judul: 'L', field: 'L', kelas: 'angka-sel' }, { judul: 'P', field: 'P', kelas: 'angka-sel' },
        { judul: 'Jumlah', isi: function (k) { return '<b>' + (k.L + k.P) + '</b>'; }, kelas: 'angka-sel' },
        { judul: 'Status', isi: function (k) { return UI.pil(k.status); } },
        { judul: 'Aksi', isi: function (k) {
          return '<a class="aksi-teks" href="#/rombel/anggota/' + k.kelas_id + '">Anggota</a><button class="aksi-teks" data-ubah="' + k.kelas_id + '">Edit</button>' +
            (k.status === 'Aktif' ? '<button class="aksi-teks merah" data-arsip="' + k.kelas_id + '">Arsipkan</button>' : '<button class="aksi-teks" data-aktif="' + k.kelas_id + '">Aktifkan</button>');
        } }
      ],
      setelah: function (w) {
        UI.$$('[data-ubah]', w).forEach(function (b) { b.addEventListener('click', function () { formKelas(list.find(function (k) { return k.kelas_id === b.dataset.ubah; })); }); });
        UI.$$('[data-arsip],[data-aktif]', w).forEach(function (b) {
          b.addEventListener('click', async function () {
            const id = b.dataset.arsip || b.dataset.aktif;
            const k = list.find(function (x) { return x.kelas_id === id; });
            if (b.dataset.arsip && !(await UI.konfirmasi({ judul: 'Arsipkan rombel', pesan: 'Arsipkan rombel ' + k.nama_kelas + '? Rombel tidak dihapus, hanya disembunyikan dari pilihan.' }))) return;
            await UI.proses(b, async function () { await API.kirim('kelas.status', { kelas_id: id, status: b.dataset.arsip ? 'Arsip' : 'Aktif' }); await App.segarkanKelas(); App.rute(); });
          });
        });
      }
    });
    function saring() {
      const q = UI.$('#cari', el).value.toLowerCase(), st = UI.$('#f-status', el).value;
      tbl.setData(list.filter(function (k) { return (!st || k.status === st) && (!q || k.nama_kelas.toLowerCase().indexOf(q) >= 0); }));
    }
    UI.$('#cari', el).addEventListener('input', saring);
    UI.$('#f-status', el).addEventListener('change', saring);
    saring();
    UI.$('#tambah', el).addEventListener('click', function () {
      if (!unitId && App.peran() === 'yayasan' && !App.opsiUnit(false).length) return UI.toast('Belum ada unit.', 'galat');
      formKelas(null, unitId || (App.opsiUnit(false)[0] || [])[0]);
    });
  }

  // ============ ANGGOTA ROMBEL ============
  async function renderAnggota(el, param) {
    const unitId = App.perluUnit(el, 'Anggota Rombel');
    if (!unitId) return;
    const kelasList = App.kelasUnit(unitId);
    let kelasId = param[0] || '';
    if (kelasId && !kelasList.some(function (k) { return k.kelas_id === kelasId; })) kelasId = '';
    const madin = unitId === App.unitMadin();
    el.innerHTML = '<div class="kepala-hal"><h2>Anggota Rombel — ' + esc(App.namaUnit(unitId)) + '</h2><span id="lencana-madin"></span></div>' +
      '<div class="kartu"><div class="kartu-kepala"><select id="pilih-kelas" style="max-width:280px"><option value="">— Pilih rombel —</option>' +
      kelasList.map(function (k) { return '<option value="' + k.kelas_id + '"' + (k.kelas_id === kelasId ? ' selected' : '') + '>' + esc(k.nama_kelas) + '</option>'; }).join('') +
      '</select><div class="spasi"></div><button class="btn btn-utama" id="masukkan" ' + (kelasId ? '' : 'disabled') + '>+ Masukkan Siswa</button>' +
      '<button class="btn" id="unduh" ' + (kelasId ? '' : 'disabled') + '>Unduh Excel</button></div><div id="tbl"></div></div>';
    UI.$('#pilih-kelas', el).addEventListener('change', function (e) { location.hash = '#/rombel/anggota/' + e.target.value; });

    if (madin && kelasList.length) {
      API.ambil('kelas.calon', { kelas_id: kelasList[0].kelas_id }).then(function (c) {
        const n = c.filter(function (x) { return x.status_tinggal === 'Mukim'; }).length;
        const w = UI.$('#lencana-madin', el);
        if (w && n) w.innerHTML = '<span class="pil kuning">' + n + ' santri mukim belum masuk rombel MADIN</span>';
      }).catch(function () {});
    }
    if (!kelasId) {
      UI.$('#tbl', el).innerHTML = '<div class="kosong">' + (kelasList.length ? 'Pilih rombel untuk melihat anggotanya.' : 'Belum ada rombel aktif. Tambahkan di Daftar Rombel.') + '</div>';
      return;
    }
    const anggota = await API.ambil('kelas.anggota', { kelas_id: kelasId });
    UI.tabel(UI.$('#tbl', el), {
      data: anggota, perHalaman: 50, kosong: 'Rombel ini belum memiliki anggota.',
      kolom: [
        { judul: 'NIS', isi: function (a) { return '<span class="num">' + esc(a.nis || '-') + '</span>'; } },
        { judul: 'Nama', isi: function (a) { return '<a href="#/siswa/detail/' + a.siswa_id + '">' + esc(a.nama_lengkap) + '</a>'; } },
        { judul: 'L/P', field: 'jenis_kelamin' },
        { judul: 'Tinggal', isi: function (a) { return UI.pil(a.status_tinggal); } }
      ].concat(madin ? [{ judul: 'Unit Formal', isi: function (a) { return '<span class="lencana">' + esc(a.unit_induk_id) + '</span>'; } }] : []).concat([
        { judul: 'Status', isi: function (a) { return UI.pil(a.status); } },
        { judul: 'Aksi', isi: function (a) { return a.status === 'Aktif' ? '<button class="aksi-teks merah" data-keluar="' + a.anggota_id + '">Keluarkan</button>' : ''; } }
      ]),
      setelah: function (w) {
        UI.$$('[data-keluar]', w).forEach(function (b) {
          b.addEventListener('click', async function () {
            const a = anggota.find(function (x) { return x.anggota_id === b.dataset.keluar; });
            if (!(await UI.konfirmasi({ judul: 'Keluarkan dari rombel', pesan: 'Keluarkan ' + a.nama_lengkap + ' dari rombel ini? Gunakan menu Mutasi bila siswa keluar dari sekolah.', bahaya: true, ok: 'Keluarkan' }))) return;
            await UI.proses(b, async function () { await API.kirim('kelas.keluarkanAnggota', { anggota_id: a.anggota_id }); App.rute(); });
          });
        });
      }
    });
    UI.$('#unduh', el).addEventListener('click', function () {
      UI.unduhExcel('Anggota_' + App.namaKelas(kelasId).replace(/\s+/g, '_') + '.xlsx', anggota,
        [['nis', 'NIS'], ['nisn', 'NISN'], ['nama_lengkap', 'Nama'], ['jenis_kelamin', 'L/P'], ['status_tinggal', 'Tinggal'], ['unit_induk_id', 'Unit Induk'], ['status', 'Status']]);
    });
    UI.$('#masukkan', el).addEventListener('click', function () { modalCalon(kelasId, madin); });
  }

  async function modalCalon(kelasId, madin) {
    const calon = await API.ambil('kelas.calon', { kelas_id: kelasId });
    const unitKelas = ((App.boot.kelas || []).find(function (k) { return k.kelas_id === kelasId; }) || {}).unit_id || App.unitKerja();
    // Server lama (sebelum v2.2) tidak mengirim santri MADIN → beri tahu operator, jangan diam
    const vs = String(API.versiServer || '0').split('.').map(Number);
    const serverLama = (vs[0] || 0) * 100 + (vs[1] || 0) < 202 || (calon.length && !calon.some(function (c) { return 'pindah_induk' in c; }));
    const sendiri = calon.filter(function (c) { return !c.pindah_induk; });
    const dariMadin = calon.filter(function (c) { return c.pindah_induk; });
    function baris(c) {
      return '<tr data-cari="' + esc((c.nama_lengkap + ' ' + (c.nis || '')).toLowerCase()) + '"><td><input type="checkbox" value="' + c.siswa_id + '" data-mukim="' + (c.status_tinggal === 'Mukim' ? 1 : 0) + '"' + (c.pindah_induk ? ' data-pindah="1"' : '') + '></td>' +
        '<td>' + esc(c.nama_lengkap) + '</td><td class="num">' + esc(c.nis || '-') + '</td><td>' + c.jenis_kelamin + '</td><td>' + UI.pil(c.status_tinggal) + '</td>' +
        '<td><span class="lencana' + (c.pindah_induk ? ' oranye' : '') + '">' + esc(c.unit_induk_id) + '</span></td></tr>';
    }
    function tabel(list, kosong) {
      return '<table class="tbl"><thead><tr><th style="width:36px"></th><th>Nama</th><th>NIS</th><th>L/P</th><th>Tinggal</th><th>Unit induk</th></tr></thead><tbody>' +
        (list.length ? list.map(baris).join('') : '<tr><td colspan="6" class="kosong">' + kosong + '</td></tr>') + '</tbody></table>';
    }
    const isi = UI.el('<div><div class="baris mb"><input type="search" id="c-cari" placeholder="Cari nama/NIS…" style="flex:1">' +
      (madin ? '<button class="btn btn-kecil" id="c-mukim">Pilih semua mukim</button>' : '') + '<button class="btn btn-kecil" id="c-semua">Pilih semua' + (madin ? '' : ' siswa ' + esc(unitKelas)) + '</button></div>' +
      '<div style="max-height:55vh;overflow:auto">' +
      (madin
        ? '<div class="muted kecil mb">Santri mukim ditampilkan paling atas. ' + calon.length + ' calon.</div>' + tabel(calon, 'Tidak ada calon anggota.')
        : '<div class="tebal mb">Siswa ' + esc(unitKelas) + ' yang belum punya rombel (' + sendiri.length + ')</div>' + tabel(sendiri, 'Semua siswa ' + esc(unitKelas) + ' sudah punya rombel.') +
          '<div class="tebal mt mb">Santri dengan unit induk MADIN (' + dariMadin.length + ')</div>' +
          '<div class="peringatan biru" style="display:block">Bila dicentang, <b>unit induk santri pindah ke ' + esc(unitKelas) + '</b> (biodatanya kini dikelola ' + esc(unitKelas) +
          '). Keanggotaan rombel MADIN tetap. Admin MADIN mendapat notifikasi.</div>' +
          (serverLama ? '<div class="peringatan merah" style="display:block"><b>Server Apps Script masih versi lama (' + esc(API.versiServer || '?') + ').</b> Santri MADIN belum bisa ditampilkan. ' +
            'Minta admin: ganti Kode.gs &amp; Data.gs, lalu Terapkan → Kelola deployment → ✏️ → <b>Versi baru</b> → Terapkan.</div>' : '') +
          tabel(dariMadin, serverLama ? 'Menunggu server diperbarui.' : 'Tidak ada santri ber-unit induk MADIN yang aktif.')) +
      '</div></div>');
    UI.$('#c-cari', isi).addEventListener('input', function (e) {
      const q = e.target.value.toLowerCase();
      UI.$$('tbody tr[data-cari]', isi).forEach(function (tr) { tr.hidden = q && tr.dataset.cari.indexOf(q) < 0; });
    });
    // "Pilih semua" TIDAK mencentang santri MADIN (pindah unit induk harus dipilih satu per satu)
    UI.$('#c-semua', isi).addEventListener('click', function () { UI.$$('tbody tr:not([hidden]) input:not([data-pindah])', isi).forEach(function (c) { c.checked = true; }); });
    if (madin) UI.$('#c-mukim', isi).addEventListener('click', function () { UI.$$('input[data-mukim="1"]', isi).forEach(function (c) { c.checked = true; }); });
    UI.modal({
      judul: 'Masukkan Siswa ke ' + App.namaKelas(kelasId), lebar: true, isi: isi,
      tombol: [{ label: 'Batal' }, {
        label: 'Masukkan', kelas: 'btn-utama', klik: async function () {
          const dipilih = UI.$$('tbody input:checked', isi);
          if (!dipilih.length) throw new Error('Centang minimal satu siswa.');
          const pindah = dipilih.filter(function (c) { return c.dataset.pindah; });
          if (pindah.length) {
            const nama = pindah.map(function (c) { return c.closest('tr').children[1].textContent; });
            const ok = await UI.konfirmasi({ judul: 'Pindahkan unit induk', ok: 'Ya, masukkan',
              html: 'Unit induk <b>' + pindah.length + ' santri MADIN</b> akan pindah ke <b>' + esc(unitKelas) + '</b>: ' + esc(nama.join(', ')) + '.<br><br>Biodata mereka selanjutnya dikelola admin ' + esc(unitKelas) + '. Keanggotaan rombel MADIN tetap.' });
            if (!ok) return false;
          }
          await API.kirim('kelas.tambahAnggota', { kelas_id: kelasId, siswa_ids: dipilih.map(function (c) { return c.value; }) });
          App.rute();
        }
      }]
    });
  }

  // ============ KENAIKAN & KELULUSAN ============
  function renderAkhir(mode) {
    return async function (el) {
      const judul = mode === 'naik' ? 'Kenaikan Kelas' : 'Kelulusan';
      const unitId = App.perluUnit(el, judul);
      if (!unitId) return;
      await App.segarkanKelas();
      const semuaKelas = App.kelasUnit(unitId);
      const asalList = mode === 'naik' ? semuaKelas : semuaKelas.filter(function (k) { return k.is_tingkat_akhir === 'Ya'; });
      const taLain = (App.boot.ta || []);
      el.innerHTML = '<div class="kepala-hal"><h2>' + judul + ' — ' + esc(App.namaUnit(unitId)) + '</h2></div>' +
        '<div class="peringatan biru">' + (mode === 'naik'
          ? 'Baris lama ditutup (Naik/Tinggal) dan baris baru dibuat di tahun ajaran tujuan, sehingga riwayat tetap terjaga. Cadangan spreadsheet dibuat otomatis sebelum proses.'
          : (unitId === App.unitMadin() ? 'Kelulusan MADIN hanya menutup keanggotaan MADIN; status santri di unit formal tidak berubah.'
            : 'Siswa yang lulus berstatus Lulus; kamar dan keanggotaan MADIN otomatis ditutup. Cadangan spreadsheet dibuat otomatis sebelum proses.')) + '</div>' +
        '<div class="kartu"><div class="kartu-isi"><div class="form-grid" id="f-akhir">' +
        UI.field({ nama: 'kelas_asal', label: 'Rombel asal', tipe: 'select', wajib: true, opsi: asalList.map(function (k) { return [k.kelas_id, k.nama_kelas + ' (' + k.aktif + ' siswa)']; }) }) +
        (mode === 'naik'
          ? UI.field({ nama: 'ta_tujuan', label: 'Tahun ajaran tujuan', tipe: 'select', wajib: true, opsi: taLain.map(function (t) { return [t.ta_id, t.nama + (t.status === 'Aktif' ? ' (aktif)' : '')]; }), bantuan: 'Buat dulu tahun ajaran baru di menu Lembaga bila belum ada.' }) +
            UI.field({ nama: 'kelas_tujuan', label: 'Rombel tujuan (naik)', tipe: 'select', wajib: true, opsi: semuaKelas.map(function (k) { return [k.kelas_id, k.nama_kelas]; }) }) +
            UI.field({ nama: 'kelas_tinggal', label: 'Rombel bagi yang tinggal kelas', tipe: 'select', kosong: 'Sama dengan rombel asal', opsi: semuaKelas.map(function (k) { return [k.kelas_id, k.nama_kelas]; }) })
          : '') +
        '</div>' + (mode === 'lulus' && !asalList.length ? '<div class="peringatan kuning mt">Belum ada rombel bertanda tingkat akhir di unit ini. Tandai di Daftar Rombel → Edit.</div>' : '') +
        '</div></div><div class="kartu" id="kartu-calon" hidden><div class="kartu-kepala"><h3 id="judul-calon"></h3>' +
        '<button class="btn btn-kecil" id="semua-ok">Semua ' + (mode === 'naik' ? 'Naik' : 'Lulus') + '</button></div><div id="tbl-calon"></div>' +
        '<div class="kartu-kaki"><span class="muted kecil spasi" id="ringkas"></span><button class="btn btn-utama" id="proses">Proses ' + judul + '</button></div></div>';

      const f = UI.$('#f-akhir', el);
      let calon = [];
      const hasilOk = mode === 'naik' ? 'Naik' : 'Lulus', hasilTidak = mode === 'naik' ? 'Tinggal' : 'Tidak lulus';
      function ringkas() {
        const dipilih = UI.$$('[data-cek]:checked', el);
        const ok = dipilih.filter(function (c) { return UI.$('[data-hasil="' + c.value + '"]', el).value === 'ok'; }).length;
        UI.$('#ringkas', el).textContent = dipilih.length + ' dipilih: ' + ok + ' ' + hasilOk.toLowerCase() + ', ' + (dipilih.length - ok) + ' ' + hasilTidak.toLowerCase() + '.';
      }
      UI.$('[name=kelas_asal]', f).addEventListener('change', async function (e) {
        const id = e.target.value;
        UI.$('#kartu-calon', el).hidden = !id;
        if (!id) return;
        UI.$('#tbl-calon', el).innerHTML = '<div class="kosong">Memuat…</div>';
        calon = await API.ambil('akhir.calon', { kelas_id: id });
        UI.$('#judul-calon', el).textContent = 'Siswa ' + App.namaKelas(id) + ' (' + calon.length + ')';
        UI.tabel(UI.$('#tbl-calon', el), {
          data: calon, semua: true, kosong: 'Tidak ada siswa aktif di rombel ini.',
          kolom: [
            { judul: '<input type="checkbox" id="cek-semua" checked>', isi: function (c) { return '<input type="checkbox" data-cek value="' + c.anggota_id + '" checked>'; } },
            { judul: 'NIS', isi: function (c) { return '<span class="num">' + esc(c.nis || '-') + '</span>'; } },
            { judul: 'Nama', field: 'nama_lengkap' }, { judul: 'L/P', field: 'jenis_kelamin' },
            { judul: 'Hasil', isi: function (c) { return '<select data-hasil="' + c.anggota_id + '" style="width:140px"><option value="ok">' + hasilOk + '</option><option value="tidak">' + hasilTidak + '</option></select>'; } }
          ]
        });
        UI.$('#cek-semua', el).addEventListener('change', function (ev) { UI.$$('[data-cek]', el).forEach(function (c) { c.checked = ev.target.checked; }); ringkas(); });
        UI.$$('[data-cek],[data-hasil]', el).forEach(function (x) { x.addEventListener('change', ringkas); });
        ringkas();
      });
      UI.$('#semua-ok', el).addEventListener('click', function () { UI.$$('[data-hasil]', el).forEach(function (s) { s.value = 'ok'; }); ringkas(); });

      UI.$('#proses', el).addEventListener('click', async function () {
        const d = UI.bacaForm(f);
        const g = UI.cekWajib(f); if (g) return UI.toast(g, 'galat');
        if (mode === 'naik' && d.kelas_tujuan === d.kelas_asal) return UI.toast('Rombel tujuan tidak boleh sama dengan rombel asal.', 'galat');
        const items = UI.$$('[data-cek]:checked', el).map(function (c) {
          const h = UI.$('[data-hasil="' + c.value + '"]', el).value;
          return { anggota_id: c.value, hasil: h === 'ok' ? hasilOk : 'Tinggal' };
        });
        if (!items.length) return UI.toast('Centang minimal satu siswa.', 'galat');
        const nOk = items.filter(function (i) { return i.hasil === hasilOk; }).length;
        const pesan = mode === 'naik'
          ? 'Proses kenaikan ' + items.length + ' siswa dari ' + App.namaKelas(d.kelas_asal) + ' ke ' + App.namaKelas(d.kelas_tujuan) + ' (TA ' + App.namaTa(d.ta_tujuan) + ')? ' + nOk + ' naik, ' + (items.length - nOk) + ' tinggal kelas.'
          : 'Luluskan ' + nOk + ' siswa dari ' + App.namaKelas(d.kelas_asal) + '? Status mereka menjadi Lulus.';
        if (!(await UI.konfirmasi({ judul: 'Konfirmasi ' + judul, pesan: pesan, ok: 'Ya, proses' }))) return;
        try {
          const hasil = await UI.bertahap({
            judul: judul, items: items, ukuran: 100,
            kerja: function (kel, k) {
              return API.ambil('akhir.proses', { mode: mode, kelas_asal: d.kelas_asal, ta_tujuan: d.ta_tujuan, kelas_tujuan: d.kelas_tujuan, kelas_tinggal: d.kelas_tinggal, items: kel, cadangan: k === 0 });
            }
          });
          const tot = hasil.reduce(function (s, r) { s.Naik += r.Naik; s.Tinggal += r.Tinggal; s.Lulus += r.Lulus; s.dilewati += r.dilewati; return s; }, { Naik: 0, Tinggal: 0, Lulus: 0, dilewati: 0 });
          UI.toast(mode === 'naik' ? 'Selesai: ' + tot.Naik + ' naik, ' + tot.Tinggal + ' tinggal kelas.' : 'Selesai: ' + tot.Lulus + ' siswa lulus.', 'sukses');
          await App.segarkanKelas();
          App.rute();
        } catch (e) { UI.galat(e); }
      });
    };
  }

  const mBoot = function () { return [['boot', {}]]; };
  App.daftar('rombel', { judul: 'Daftar Rombel', peran: App.YU, render: renderDaftar, muat: mBoot });
  App.daftar('rombel/anggota', { judul: 'Anggota Rombel', peran: App.YU, render: renderAnggota,
    muat: function (p) { return p[0] ? [['kelas.anggota', { kelas_id: p[0] }]] : []; } });
  App.daftar('rombel/kenaikan', { judul: 'Kenaikan Kelas', peran: App.YU, render: renderAkhir('naik'), muat: mBoot, diam: false });
  App.daftar('rombel/kelulusan', { judul: 'Kelulusan', peran: App.YU, render: renderAkhir('lulus'), muat: mBoot, diam: false });
})();
