/* hal-siswa.js — Daftar, Tambah/Ubah (5 tab), Detail, Import Excel, Mutasi */
(function () {
  const esc = UI.esc;
  const JENIS_BERKAS = [['foto', 'Foto'], ['kk', 'Kartu Keluarga'], ['akta', 'Akta Kelahiran'], ['ijazah', 'Ijazah']];

  function bolehKelola() { return App.adalah('yayasan', 'unit'); }

  // ================= DAFTAR SISWA =================
  async function renderDaftar(el, param) {
    const data = await API.ambil('siswa.list');
    const unitKerja = App.unitKerja();
    const unitDipakai = App.peran() === 'asrama' ? '' : unitKerja;
    const madinKerja = unitDipakai && unitDipakai === App.unitMadin();
    const kab = {}, kec = {}, desa = {};
    data.forEach(function (s) {
      if (s.kode_kab) kab[s.kode_kab] = s.nama_kab;
      if (s.kode_kec) kec[s.kode_kec] = { n: s.nama_kec, i: s.kode_kab };
      if (s.kode_desa) desa[s.kode_desa] = { n: s.nama_desa, i: s.kode_kec };
    });
    const opsi = function (m, fn) { return Object.keys(m).sort(function (a, b) { return String(fn(m[a])).localeCompare(fn(m[b])); }).map(function (k) { return '<option value="' + esc(k) + '">' + esc(fn(m[k])) + '</option>'; }).join(''); };

    el.innerHTML = '<div class="kepala-hal"><h2>Daftar Siswa' + (unitDipakai ? ' — ' + esc(App.namaUnit(unitDipakai)) : App.peran() === 'asrama' ? ' (Santri Mukim)' : '') + '</h2>' +
      (bolehKelola() ? '<a class="btn" href="#/siswa/import">Import Excel</a><a class="btn btn-utama" href="#/siswa/tambah">+ Tambah Siswa</a>' : '') + '</div>' +
      '<div class="kartu"><div class="saring">' +
      '<input type="search" id="f-cari" placeholder="Cari nama / NIS / NISN">' +
      '<select id="f-kelas"><option value="">Semua rombel</option>' + (unitDipakai ? App.kelasUnit(unitDipakai, true).map(function (k) { return '<option value="' + k.kelas_id + '">' + esc(k.nama_kelas) + '</option>'; }).join('') : '') + '</select>' +
      '<select id="f-jk"><option value="">L/P</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></select>' +
      '<select id="f-tinggal"><option value="">Status tinggal</option><option>Mukim</option><option>Non Mukim</option></select>' +
      '<select id="f-status"><option value="Aktif">Aktif</option><option value="Lulus">Lulus</option><option value="Keluar">Keluar</option><option value="Pindah">Pindah</option><option value="">Semua status</option></select>' +
      '<select id="f-kab"><option value="">Kabupaten</option>' + opsi(kab, function (x) { return x; }) + '</select>' +
      '<select id="f-kec"><option value="">Kecamatan</option></select>' +
      '<select id="f-desa"><option value="">Desa</option></select>' +
      '<select id="f-lengkap"><option value="">Kelengkapan data</option><option value="belum">Data belum lengkap</option><option value="rombel">Belum masuk rombel</option><option value="lengkap">Data lengkap</option></select>' +
      '<select id="f-berkas"><option value="">Kelengkapan berkas</option><option value="lengkap">Lengkap (4/4)</option><option value="belum">Belum lengkap</option></select>' +
      '</div><div class="kartu-kepala" style="border-bottom:0;padding-bottom:0"><span class="muted kecil spasi" id="info-jml"></span><button class="btn btn-kecil" id="unduh">Unduh Excel</button></div><div id="tbl"></div></div>';

    const $f = function (id) { return UI.$('#' + id, el); };
    $f('f-kab').addEventListener('change', function () {
      const k = this.value;
      $f('f-kec').innerHTML = '<option value="">Kecamatan</option>' + opsi(Object.keys(kec).filter(function (x) { return kec[x].i === k; }).reduce(function (o, x) { o[x] = kec[x]; return o; }, {}), function (x) { return x.n; });
      $f('f-desa').innerHTML = '<option value="">Desa</option>';
    });
    $f('f-kec').addEventListener('change', function () {
      const k = this.value;
      $f('f-desa').innerHTML = '<option value="">Desa</option>' + opsi(Object.keys(desa).filter(function (x) { return desa[x].i === k; }).reduce(function (o, x) { o[x] = desa[x]; return o; }, {}), function (x) { return x.n; });
    });

    const tbl = UI.tabel(UI.$('#tbl', el), {
      data: [], perHalaman: 25, kosong: 'Tidak ada siswa yang cocok dengan filter.',
      kolom: [
        { judul: 'NIS / NISN', isi: function (s) { return '<span class="num">' + esc(s.nis || '-') + '</span><div class="kecil muted num">' + esc(s.nisn || '') + '</div>'; } },
        { judul: 'Nama', isi: function (s) { return '<a href="#/siswa/detail/' + s.siswa_id + '"><b>' + esc(s.nama_lengkap) + '</b></a><div class="kecil muted">' + (s.tempat_lahir || s.tanggal_lahir ? esc(s.tempat_lahir || '-') + ', ' + UI.tgl(s.tanggal_lahir) : 'TTL belum diisi') + '</div>' +
          ((s.kurang || []).length ? '<span class="pil kuning" title="Belum diisi: ' + esc(s.kurang.join(', ')) + '">Belum lengkap: ' + esc(s.kurang.join(', ')) + '</span>' : ''); } },
        { judul: 'L/P', field: 'jenis_kelamin' },
        { judul: 'Unit', isi: function (s) { return '<span class="lencana">' + esc(s.unit_induk_id) + '</span>'; } },
        { judul: 'Rombel', isi: function (s) { return esc(s.nama_kelas || '-') + (s.madin_kelas ? '<div class="kecil muted">MADIN: ' + esc(s.madin_kelas) + '</div>' : ''); } },
        { judul: 'Tinggal', isi: function (s) { return UI.pil(s.status_tinggal) + (s.kamar ? '<div class="kecil muted">' + esc(s.kamar) + '</div>' : ''); } },
        { judul: 'Status', isi: function (s) { return UI.pil(s.status_siswa); } },
        { judul: 'Berkas', isi: function (s) { return '<span class="pil ' + (s.berkas >= 4 ? 'hijau' : s.berkas ? 'kuning' : 'abu') + '">' + s.berkas + '/4</span>'; } },
        { judul: 'Aksi', isi: function (s) {
          const boleh = App.peran() === 'yayasan' || (App.peran() === 'unit' && s.unit_induk_id === App.profil.unit_id);
          return '<a class="aksi-teks" href="#/siswa/detail/' + s.siswa_id + '">Detail</a>' +
            (boleh ? '<a class="aksi-teks" href="#/siswa/ubah/' + s.siswa_id + '">Edit</a>' + (s.status_siswa === 'Aktif' ? '<button class="aksi-teks merah" data-mutasi="' + s.siswa_id + '">Mutasi</button>' : '') : '');
        } }
      ],
      setelah: function (w, d) {
        UI.$$('[data-mutasi]', w).forEach(function (b) { b.addEventListener('click', function () { modalMutasi(d.find(function (s) { return s.siswa_id === b.dataset.mutasi; })); }); });
      }
    });

    let hasil = [];
    function saring() {
      const q = $f('f-cari').value.toLowerCase().trim(), kls = $f('f-kelas').value, jk = $f('f-jk').value, tg = $f('f-tinggal').value,
        st = $f('f-status').value, kb = $f('f-kab').value, kc = $f('f-kec').value, ds = $f('f-desa').value, bk = $f('f-berkas').value, lk = $f('f-lengkap').value;
      hasil = data.filter(function (s) {
        if (unitDipakai && !madinKerja && s.unit_induk_id !== unitDipakai) return false;
        if (madinKerja && !(s.unit_induk_id === unitDipakai || s.madin_kelas_id)) return false;
        if (q && (s.nama_lengkap + ' ' + s.nis + ' ' + s.nisn).toLowerCase().indexOf(q) < 0) return false;
        if (kls && s.kelas_id !== kls && s.madin_kelas_id !== kls) return false;
        if (jk && s.jenis_kelamin !== jk) return false;
        if (tg && s.status_tinggal !== tg) return false;
        if (st && s.status_siswa !== st) return false;
        if (kb && s.kode_kab !== kb) return false;
        if (kc && s.kode_kec !== kc) return false;
        if (ds && s.kode_desa !== ds) return false;
        const kr = s.kurang || [];
        if (lk === 'belum' && !kr.length) return false;
        if (lk === 'rombel' && kr.indexOf('rombel') < 0) return false;
        if (lk === 'lengkap' && kr.length) return false;
        if (bk === 'lengkap' && s.berkas < 4) return false;
        if (bk === 'belum' && s.berkas >= 4) return false;
        return true;
      }).sort(function (a, b) { return a.nama_lengkap.localeCompare(b.nama_lengkap); });
      tbl.setData(hasil);
      $f('info-jml').textContent = UI.angka(hasil.length) + ' siswa · L ' + hasil.filter(function (s) { return s.jenis_kelamin === 'L'; }).length + ' · P ' + hasil.filter(function (s) { return s.jenis_kelamin === 'P'; }).length;
    }
    UI.$$('.saring input, .saring select', el).forEach(function (i) { i.addEventListener(i.tagName === 'INPUT' ? 'input' : 'change', saring); });
    if (param && param[0] === 'belum-lengkap') $f('f-lengkap').value = 'belum';
    const qAwal = window.CariCepat ? CariCepat.ambilAwal('siswa') : '';
    if (qAwal) $f('f-cari').value = qAwal;
    saring();

    $f('unduh').addEventListener('click', function () {
      UI.unduhExcel('Data_Siswa_' + (unitDipakai || 'Semua') + '_' + UI.hariIni() + '.xlsx', hasil.map(function (s) {
        return Object.assign({}, s, { jk: s.jenis_kelamin === 'P' ? 'P' : 'L', unit: App.namaUnit(s.unit_induk_id), data_kurang: (s.kurang || []).join(', ') });
      }), [['nis', 'NIS'], ['nisn', 'NISN'], ['nama_lengkap', 'Nama Lengkap'], ['jk', 'L/P'], ['tempat_lahir', 'Tempat Lahir'], ['tanggal_lahir', 'Tanggal Lahir'],
        ['unit', 'Unit'], ['nama_kelas', 'Rombel'], ['madin_kelas', 'Rombel MADIN'], ['status_tinggal', 'Status Tinggal'], ['kamar', 'Kamar'], ['status_siswa', 'Status'], ['data_kurang', 'Data Belum Diisi'],
        ['tahun_masuk', 'Tahun Masuk'], ['nama_ayah', 'Nama Ayah'], ['nama_ibu', 'Nama Ibu'], ['nama_wali', 'Nama Wali'], ['no_hp_wali', 'No. HP Wali'],
        ['alamat_jalan', 'Jalan/Dusun'], ['rt', 'RT'], ['rw', 'RW'], ['nama_desa', 'Desa'], ['nama_kec', 'Kecamatan'], ['nama_kab', 'Kabupaten'], ['nama_prov', 'Provinsi']], 'Siswa');
    });
  }

  // ================= FORMULIR 5 TAB =================
  async function renderForm(el, param) {
    const id = param[0] || '';
    let s = {};
    if (id) s = await API.ambil('siswa.get', { siswa_id: id });
    if (id && !s.boleh_ubah) throw new Error('Anda hanya dapat mengubah siswa dari unit Anda sendiri.');
    const baru = !id;
    let unitId = s.unit_induk_id || App.unitKerja();
    if (baru && !unitId) { unitId = App.perluUnit(el, 'Tambah Siswa'); if (!unitId) return; }
    const unitOpsi = App.opsiUnit(false);

    el.innerHTML = '<div class="remah"><a href="#/siswa">Peserta Didik</a> › ' + (baru ? 'Tambah Siswa' : 'Ubah ' + esc(s.nama_lengkap)) + '</div>' +
      '<div class="kepala-hal"><h2>' + (baru ? 'Tambah Siswa' : 'Ubah Data Siswa') + '</h2></div>' +
      '<div id="dup"></div><div class="kartu" id="kartu-form"><div id="tab-wadah"></div><form id="fs" autocomplete="off"><div class="kartu-isi">' +
      // Tab 1
      '<section data-sec="pribadi" class="form-grid">' +
      UI.field({ nama: 'nama_lengkap', label: 'Nama lengkap', wajib: true, nilai: s.nama_lengkap, penuh: true }) +
      UI.field({ nama: 'nis', label: 'NIS', nilai: s.nis, attr: ' inputmode="numeric"' }) +
      UI.field({ nama: 'nisn', label: 'NISN', nilai: s.nisn, attr: ' inputmode="numeric" maxlength="10" pattern="\\d{10}"', bantuan: '10 digit angka (opsional)' }) +
      UI.field({ nama: 'jenis_kelamin', label: 'Jenis kelamin', tipe: 'select', wajib: true, opsi: [['L', 'Laki-laki'], ['P', 'Perempuan']], nilai: s.jenis_kelamin }) +
      UI.field({ nama: 'tempat_lahir', label: 'Tempat lahir', wajib: true, nilai: s.tempat_lahir }) +
      UI.field({ nama: 'tanggal_lahir', label: 'Tanggal lahir', tipe: 'date', wajib: true, nilai: s.tanggal_lahir }) +
      UI.field({ nama: 'tahun_masuk', label: 'Tahun masuk', tipe: 'number', wajib: true, nilai: s.tahun_masuk || new Date().getFullYear(), attr: ' min="1990" max="2100"' }) +
      '</section>' +
      // Tab 2
      '<section data-sec="ortu" class="form-grid" hidden>' +
      UI.field({ nama: 'nama_ayah', label: 'Nama ayah', nilai: s.nama_ayah }) +
      UI.field({ nama: 'nama_ibu', label: 'Nama ibu', nilai: s.nama_ibu }) +
      UI.field({ nama: 'nama_wali', label: 'Nama wali', nilai: s.nama_wali, bantuan: 'Kosongkan bila wali adalah orang tua' }) +
      UI.field({ nama: 'no_hp_wali', label: 'No. HP wali', tipe: 'tel', wajib: true, nilai: s.no_hp_wali, placeholder: '08xxxxxxxxxx' }) +
      UI.field({ nama: 'no_hp', label: 'No. HP/WA peserta didik (opsional)', tipe: 'tel', nilai: s.no_hp, placeholder: '08xxxxxxxxxx', bantuan: 'Terutama untuk mahasiswa STIQ.' }) +
      '</section>' +
      // Tab 3
      '<section data-sec="alamat" hidden><div class="form-grid" id="alamat-wadah"></div><div class="form-grid mt">' +
      UI.field({ nama: 'alamat_jalan', label: 'Jalan / dusun', nilai: s.alamat_jalan, penuh: true }) +
      UI.field({ nama: 'rt', label: 'RT', nilai: s.rt, attr: ' maxlength="3" inputmode="numeric"' }) +
      UI.field({ nama: 'rw', label: 'RW', nilai: s.rw, attr: ' maxlength="3" inputmode="numeric"' }) +
      '</div></section>' +
      // Tab 4
      '<section data-sec="rombel" class="form-grid" hidden>' +
      UI.field({ nama: 'unit_induk_id', label: 'Unit induk', tipe: 'select', wajib: true, kosong: false, opsi: baru ? unitOpsi : [[s.unit_induk_id, App.namaUnit(s.unit_induk_id)]], nilai: unitId, disabled: !baru || App.peran() === 'unit', bantuan: baru ? 'Unit pemilik biodata siswa' : 'Untuk pindah unit gunakan Mutasi' }) +
      UI.field({ nama: 'kelas_id', label: 'Rombel', tipe: 'select', wajib: true, opsi: [], nilai: s.kelas_id }) +
      UI.field({ nama: 'status_tinggal', label: 'Status tinggal', tipe: 'select', wajib: true, opsi: ['Mukim', 'Non Mukim'], nilai: s.status_tinggal, bantuan: 'Santri mukim wajib punya kamar dan rombel MADIN' }) +
      (s.status_siswa && s.status_siswa !== 'Aktif' ? '<div class="peringatan kuning penuh">Status siswa ' + esc(s.status_siswa) + ': rombel tidak diubah.</div>' : '') +
      '</section>' +
      // Tab 5
      '<section data-sec="berkas" hidden><div id="berkas-wadah"></div></section>' +
      '</div><div class="kartu-kaki"><a class="btn" href="' + (baru ? '#/siswa' : '#/siswa/detail/' + id) + '">Batal</a><button type="submit" class="btn btn-utama" id="simpan">Simpan</button></div></form></div>';

    const form = UI.$('#fs', el);
    const tabList = [{ id: 'pribadi', label: 'Data Pribadi' }, { id: 'ortu', label: 'Orang Tua/Wali' }, { id: 'alamat', label: 'Alamat' }, { id: 'rombel', label: 'Rombel & Tempat Tinggal' }, { id: 'berkas', label: 'Berkas' }]
      .map(function (t) { t.nomor = true; return t; });
    const tab = UI.tabs(UI.$('#tab-wadah', el), tabList, location.hash.indexOf('tab=berkas') > 0 ? 'berkas' : 'pribadi', function (t) {
      UI.$$('section[data-sec]', form).forEach(function (sec) { sec.hidden = sec.dataset.sec !== t; });
      UI.$('#simpan', el).hidden = t === 'berkas';
    });
    const alamat = UI.alamat(UI.$('#alamat-wadah', el), s, { wajib: true });

    function isiKelas() {
      const u = UI.$('[name=unit_induk_id]', form).value;
      const sel = UI.$('[name=kelas_id]', form);
      sel.innerHTML = '<option value="">— Pilih —</option>' + App.kelasUnit(u).map(function (k) { return '<option value="' + k.kelas_id + '"' + (k.kelas_id === s.kelas_id ? ' selected' : '') + '>' + esc(k.nama_kelas) + '</option>'; }).join('');
      if (s.status_siswa && s.status_siswa !== 'Aktif') { sel.disabled = true; sel.removeAttribute('data-wajib'); }
    }
    isiKelas();
    UI.$('[name=unit_induk_id]', form).addEventListener('change', isiKelas);

    // Berkas (hanya setelah tersimpan)
    if (baru) UI.$('#berkas-wadah', el).innerHTML = '<div class="peringatan biru">Simpan data siswa terlebih dahulu, lalu unggah berkas (foto, KK, akta, ijazah) di tab ini.</div>';
    else panelBerkas(UI.$('#berkas-wadah', el), 'siswa', s.siswa_id, JENIS_BERKAS, s, true);

    // Cegah data ganda
    let hubungkan = '', abaikan = false;
    async function cekDup() {
      if (!baru) return;
      const d = UI.bacaForm(form);
      if (!(d.nisn && d.nisn.length === 10) && !(d.nama_lengkap && d.tanggal_lahir)) return;
      const list = await API.ambil('siswa.cekDuplikat', { nama_lengkap: d.nama_lengkap, tanggal_lahir: d.tanggal_lahir, nisn: d.nisn }).catch(function () { return []; });
      const w = UI.$('#dup', el);
      if (!w) return;
      if (!list.length) { w.innerHTML = ''; hubungkan = ''; return; }
      const unitTujuan = UI.$('[name=unit_induk_id]', form).value;
      const keMadin = unitTujuan === App.unitMadin();
      w.innerHTML = '<div class="peringatan kuning" style="display:block"><b>Kemungkinan data ganda.</b> Ditemukan data dengan nama + tanggal lahir atau NISN yang sama:' +
        '<table class="tbl-mini mt-s">' + list.map(function (x) {
          const terkunci = x.aktif_formal && !keMadin && x.unit_induk_id !== unitTujuan;
          return '<tr><td><b>' + esc(x.nama_lengkap) + '</b> · ' + UI.tgl(x.tanggal_lahir) + (x.nisn ? ' · NISN ' + esc(x.nisn) : '') + '</td><td>' + esc(x.unit) + ' ' + UI.pil(x.status_siswa) + '</td><td class="kanan">' +
            (terkunci ? '<span class="kecil">Masih aktif di ' + esc(x.unit) + ' — perlu mutasi/kelulusan dulu</span>'
              : '<button type="button" class="btn btn-kecil btn-navy" data-hub="' + x.siswa_id + '">Hubungkan ke data tersebut</button>') + '</td></tr>';
        }).join('') + '</table><label class="cek mt-s"><input type="checkbox" id="abaikan-dup"> Ini orang yang berbeda — tetap simpan sebagai data baru</label></div>';
      UI.$$('[data-hub]', w).forEach(function (b) {
        b.addEventListener('click', function () {
          hubungkan = b.dataset.hub;
          UI.$$('[data-hub]', w).forEach(function (x) { x.textContent = x === b ? '✓ Akan dihubungkan' : 'Hubungkan ke data tersebut'; });
          UI.toast('Klik Simpan untuk menghubungkan data ke unit ' + App.namaUnit(unitTujuan) + '.', 'info');
        });
      });
      UI.$('#abaikan-dup', w).addEventListener('change', function (e) { abaikan = e.target.checked; if (abaikan) hubungkan = ''; });
    }
    ['nama_lengkap', 'tanggal_lahir', 'nisn'].forEach(function (n) { UI.$('[name=' + n + ']', form).addEventListener('change', cekDup); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      UI.proses(UI.$('#simpan', el), async function () {
        // Validasi per tab — pindah ke tab yang bermasalah
        for (let i = 0; i < tabList.length; i++) {
          const sec = UI.$('section[data-sec="' + tabList[i].id + '"]', form);
          const g = UI.cekWajib(sec);
          if (g) { tab.pilih(tabList[i].id); throw new Error(g); }
        }
        const d = UI.bacaForm(form);
        if (d.nisn && !/^\d{10}$/.test(d.nisn)) { tab.pilih('pribadi'); throw new Error('NISN harus 10 digit angka.'); }
        Object.assign(d, alamat.nilai());
        if (!d.kode_desa) { tab.pilih('alamat'); throw new Error('Alamat wajib dipilih sampai desa/kelurahan.'); }
        d.unit_induk_id = UI.$('[name=unit_induk_id]', form).value;
        if (!baru) d.siswa_id = id;
        if (hubungkan) d.hubungkan_id = hubungkan;
        if (abaikan) d.abaikan_duplikat = true;
        const r = await API.kirim('siswa.simpan', d);
        if (baru && !hubungkan) location.hash = '#/siswa/ubah/' + r.siswa_id + '?tab=berkas';
        else location.hash = '#/siswa/detail/' + r.siswa_id;
      });
    });
  }

  // ================= PANEL BERKAS =================
  function panelBerkas(wadah, pemilik, idPemilik, jenisList, data, bolehUbah) {
    function render() {
      wadah.innerHTML = '<p class="muted kecil" style="margin-top:0">PDF atau JPG, maksimal 2 MB. Foto dikompres otomatis. Berkas disimpan privat di Google Drive yayasan.</p><div class="berkas-grid">' +
        jenisList.map(function (j) {
          const ada = !!data[j[0] + '_file_id'];
          return '<div class="berkas-kotak' + (ada ? ' ada' : '') + '"><div class="nm">' + j[1] + '</div><div class="mb kecil">' + (ada ? UI.pil('Sudah diunggah', 'hijau') : UI.pil('Belum', 'abu')) + '</div><div class="baris" style="justify-content:center">' +
            (ada ? '<button type="button" class="btn btn-kecil" data-lihat="' + j[0] + '">Lihat</button>' : '') +
            (bolehUbah ? '<button type="button" class="btn btn-kecil btn-utama" data-unggah="' + j[0] + '">' + (ada ? 'Ganti' : 'Unggah') + '</button>' : '') +
            (bolehUbah && ada ? '<button type="button" class="btn btn-kecil" data-hapus="' + j[0] + '">Hapus</button>' : '') + '</div></div>';
        }).join('') + '</div>';
      UI.$$('[data-lihat]', wadah).forEach(function (b) {
        b.addEventListener('click', function () {
          UI.proses(b, async function () { const f = await API.ambil('berkas.lihat', { pemilik: pemilik, id: idPemilik, jenis: b.dataset.lihat }); UI.pratinjau(f); });
        });
      });
      UI.$$('[data-unggah]', wadah).forEach(function (b) {
        b.addEventListener('click', async function () {
          const file = await UI.pilihBerkas(b.dataset.unggah === 'foto' ? 'image/jpeg,image/png' : 'application/pdf,image/jpeg,image/png');
          if (!file) return;
          UI.proses(b, async function () {
            const f = await UI.bacaBerkas(file, { maks: 2 * 1024 * 1024, sisi: b.dataset.unggah === 'foto' ? 800 : 1600 });
            const r = await API.kirim('berkas.unggah', { pemilik: pemilik, id: idPemilik, jenis: b.dataset.unggah, nama: f.nama, mime: f.mime, base64: f.base64 });
            data[b.dataset.unggah + '_file_id'] = r.file_id;
            render();
          });
        });
      });
      UI.$$('[data-hapus]', wadah).forEach(function (b) {
        b.addEventListener('click', async function () {
          if (!(await UI.konfirmasi({ judul: 'Hapus berkas', pesan: 'Hapus berkas ini?', bahaya: true, ok: 'Hapus' }))) return;
          UI.proses(b, async function () {
            await API.kirim('berkas.hapus', { pemilik: pemilik, id: idPemilik, jenis: b.dataset.hapus });
            data[b.dataset.hapus + '_file_id'] = '';
            render();
          });
        });
      });
    }
    render();
  }
  window.PanelBerkas = panelBerkas;

  // ================= DETAIL SISWA =================
  async function renderDetail(el, param) {
    const s = await API.ambil('siswa.get', { siswa_id: param[0] });
    const boleh = s.boleh_ubah;
    const dl = function (rows) { return '<dl class="detail">' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + (r[2] ? r[1] : esc(r[1] || '-')) + '</dd>'; }).join('') + '</dl>'; };
    el.innerHTML = '<div class="remah"><a href="#/siswa">Peserta Didik</a> › Detail</div>' +
      '<div class="kepala-hal"><h2>' + esc(s.nama_lengkap) + ' ' + UI.pil(s.status_siswa) + ' ' + UI.pil(s.status_tinggal) + '</h2>' +
      (boleh ? '<a class="btn" href="#/siswa/ubah/' + s.siswa_id + '">Ubah</a>' + (s.status_siswa === 'Aktif' ? '<button class="btn btn-bahaya" id="mutasi">Mutasi</button>' : '') +
        '<button class="btn btn-navy" id="cetak">Cetak Lembar Buku Induk (PDF)</button>' : '') + '</div>' +
      ((s.kurang || []).length ? '<div class="peringatan kuning"><span>⚠</span><span>Data belum lengkap: <b>' + esc(s.kurang.join(', ')) + '</b>.' +
        (s.kurang.indexOf('rombel') >= 0 ? ' Siswa belum terhitung di rekap & BAP sampai masuk rombel.' : '') + '</span>' +
        (boleh ? '<a href="#/siswa/ubah/' + s.siswa_id + '">Lengkapi</a>' : '') + '</div>' : '') +
      '<div class="kartu"><div id="tab-wadah"></div><div class="kartu-isi" id="isi-tab"></div></div>';
    const riwayat = function () {
      return '<div class="sub tebal mb">Riwayat Rombel</div><table class="tbl"><thead><tr><th>Unit</th><th>TA</th><th>Rombel</th><th>Status</th><th>Mulai</th><th>Selesai</th></tr></thead><tbody>' +
        (s.riwayat_rombel.length ? s.riwayat_rombel.map(function (r) { return '<tr><td>' + esc(r.unit) + '</td><td>' + esc(r.ta) + '</td><td>' + esc(r.kelas) + '</td><td>' + UI.pil(r.status) + '</td><td>' + UI.tgl(r.tgl_mulai) + '</td><td>' + (r.tgl_selesai ? UI.tgl(r.tgl_selesai) : '-') + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="kosong">-</td></tr>') +
        '</tbody></table><div class="tebal mb mt">Riwayat Kamar</div><table class="tbl"><thead><tr><th>Gedung</th><th>Kamar</th><th>Masuk</th><th>Keluar</th><th>Status</th></tr></thead><tbody>' +
        (s.riwayat_kamar.length ? s.riwayat_kamar.map(function (r) { return '<tr><td>' + esc(r.gedung) + '</td><td>' + esc(r.kamar) + '</td><td>' + UI.tgl(r.tgl_masuk) + '</td><td>' + (r.tgl_keluar ? UI.tgl(r.tgl_keluar) : '-') + '</td><td>' + UI.pil(r.status) + '</td></tr>'; }).join('') : '<tr><td colspan="5" class="kosong">-</td></tr>') +
        '</tbody></table><div class="tebal mb mt">Riwayat Mutasi</div><table class="tbl"><thead><tr><th>Jenis</th><th>Tanggal</th><th>Alasan</th><th>Tujuan</th><th>No. Surat</th><th>Status</th></tr></thead><tbody>' +
        (s.riwayat_mutasi.length ? s.riwayat_mutasi.map(function (r) { return '<tr><td>' + UI.pil(r.jenis) + '</td><td>' + UI.tgl(r.tanggal) + '</td><td>' + esc(r.alasan) + '</td><td>' + esc(r.sekolah_tujuan || '-') + '</td><td>' + esc(r.no_surat || '-') + '</td><td>' + UI.pil(r.status) + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="kosong">-</td></tr>') +
        '</tbody></table>';
    };
    const isi = {
      pribadi: function () { return dl([['Nama lengkap', s.nama_lengkap], ['NIS', s.nis], ['NISN', s.nisn], ['Jenis kelamin', s.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'], ['Tempat, tanggal lahir', s.tempat_lahir + ', ' + UI.tgl(s.tanggal_lahir)], ['Tahun masuk', s.tahun_masuk], ['ID sistem', s.siswa_id]]); },
      ortu: function () { return dl([['Nama ayah', s.nama_ayah], ['Nama ibu', s.nama_ibu], ['Nama wali', s.nama_wali], ['No. HP wali', s.no_hp_wali]].concat(s.no_hp ? [['No. HP/WA peserta didik', s.no_hp]] : [])); },
      alamat: function () { return dl([['Jalan / dusun', s.alamat_jalan], ['RT / RW', (s.rt || '-') + ' / ' + (s.rw || '-')], ['Desa/Kelurahan', s.nama_desa], ['Kecamatan', s.nama_kec], ['Kabupaten/Kota', s.nama_kab], ['Provinsi', s.nama_prov]]); },
      rombel: function () {
        const madin = s.riwayat_rombel.filter(function (r) { return r.status === 'Aktif' && r.unit_id !== s.unit_induk_id; });
        const kamar = s.riwayat_kamar.find(function (r) { return r.status === 'Aktif'; });
        return dl([['Unit induk', App.namaUnit(s.unit_induk_id)], ['Rombel', s.kelas_id ? App.namaKelas(s.kelas_id) : '-'],
          ['Rombel lain (MADIN)', madin.map(function (r) { return r.unit + ' · ' + r.kelas; }).join(', ')], ['Status tinggal', UI.pil(s.status_tinggal), true],
          ['Kamar', kamar ? kamar.gedung + ' · ' + kamar.kamar : '-'], ['Status siswa', UI.pil(s.status_siswa), true]]);
      },
      berkas: null, riwayat: riwayat
    };
    UI.tabs(UI.$('#tab-wadah', el), [{ id: 'pribadi', label: 'Data Pribadi' }, { id: 'ortu', label: 'Orang Tua/Wali' }, { id: 'alamat', label: 'Alamat' }, { id: 'rombel', label: 'Rombel & Tinggal' }, { id: 'berkas', label: 'Berkas' }, { id: 'riwayat', label: 'Riwayat' }],
      'pribadi', function (t) {
        const w = UI.$('#isi-tab', el);
        if (t === 'berkas') panelBerkas(w, 'siswa', s.siswa_id, JENIS_BERKAS, s, boleh);
        else w.innerHTML = isi[t]();
      });
    if (boleh) {
      UI.$('#cetak', el).addEventListener('click', function () {
        UI.proses(UI.$('#cetak', el), async function () { const f = await API.ambil('siswa.cetak', { siswa_id: s.siswa_id }); UI.pratinjau(f, 'Lembar Buku Induk — ' + s.nama_lengkap); });
      });
      const m = UI.$('#mutasi', el);
      if (m) m.addEventListener('click', function () { modalMutasi(s); });
    }
  }

  // ================= MUTASI =================
  function modalMutasi(s) {
    const f = UI.el('<form class="form-grid">' +
      '<div class="penuh peringatan kuning" style="display:block">Mutasi <b>' + esc(s.nama_lengkap) + '</b> akan menutup rombel, keanggotaan MADIN, dan kamar secara otomatis.</div>' +
      UI.field({ nama: 'jenis', label: 'Jenis mutasi', tipe: 'select', wajib: true, opsi: ['Keluar', 'Pindah'] }) +
      UI.field({ nama: 'tanggal', label: 'Tanggal', tipe: 'date', wajib: true, nilai: UI.hariIni() }) +
      UI.field({ nama: 'alasan', label: 'Alasan', tipe: 'textarea', wajib: true, penuh: true }) +
      UI.field({ nama: 'sekolah_tujuan', label: 'Sekolah tujuan (wajib untuk Pindah)' }) +
      UI.field({ nama: 'no_surat', label: 'No. surat' }) + '</form>');
    UI.modal({
      judul: 'Catat Mutasi', isi: f,
      tombol: [{ label: 'Batal' }, {
        label: 'Simpan Mutasi', kelas: 'btn-bahaya', klik: async function () {
          const g = UI.cekWajib(f); if (g) throw new Error(g);
          const d = UI.bacaForm(f); d.siswa_id = s.siswa_id;
          if (d.jenis === 'Pindah' && !d.sekolah_tujuan) throw new Error('Sekolah tujuan wajib diisi untuk mutasi Pindah.');
          await API.kirim('mutasi.simpan', d);
          App.rute();
        }
      }]
    });
  }

  async function renderMutasi(el) {
    const list = await API.ambil('mutasi.list');
    const unitId = App.unitKerja();
    const y = App.adalah('yayasan');
    el.innerHTML = '<div class="kepala-hal"><h2>Mutasi Peserta Didik</h2><button class="btn btn-utama" id="catat">+ Catat Mutasi</button></div>' +
      '<div class="kartu"><div class="saring"><input type="search" id="cari" placeholder="Cari nama/NIS"><select id="f-jenis"><option value="">Semua jenis</option><option>Keluar</option><option>Pindah</option><option>Lulus</option></select>' +
      '<select id="f-status"><option value="">Semua status</option><option>Berlaku</option><option>Dibatalkan</option></select></div><div id="tbl"></div></div>';
    const tbl = UI.tabel(UI.$('#tbl', el), {
      data: [], kosong: 'Belum ada mutasi.',
      kolom: [
        { judul: 'Tanggal', isi: function (m) { return UI.tgl(m.tanggal); } },
        { judul: 'Nama', isi: function (m) { return '<a href="#/siswa/detail/' + m.siswa_id + '">' + esc(m.nama) + '</a><div class="kecil muted num">' + esc(m.nis) + '</div>'; } },
        { judul: 'Unit', isi: function (m) { return '<span class="lencana">' + esc(m.unit) + '</span>'; } },
        { judul: 'Jenis', isi: function (m) { return UI.pil(m.jenis); } },
        { judul: 'Alasan / Tujuan', isi: function (m) { return esc(m.alasan) + (m.sekolah_tujuan ? '<div class="kecil muted">→ ' + esc(m.sekolah_tujuan) + '</div>' : ''); } },
        { judul: 'No. Surat', isi: function (m) { return esc(m.no_surat || '-'); } },
        { judul: 'Status', isi: function (m) { return UI.pil(m.status); } },
        { judul: 'Aksi', isi: function (m) { return y && m.status === 'Berlaku' ? '<button class="aksi-teks merah" data-batal="' + m.mutasi_id + '">Batalkan</button>' : ''; } }
      ],
      setelah: function (w, d) {
        UI.$$('[data-batal]', w).forEach(function (b) {
          b.addEventListener('click', async function () {
            const m = d.find(function (x) { return x.mutasi_id === b.dataset.batal; });
            if (!(await UI.konfirmasi({ judul: 'Batalkan mutasi', pesan: 'Batalkan mutasi ' + m.jenis + ' untuk ' + m.nama + '? Keanggotaan rombel, MADIN, dan kamar akan dipulihkan.', ok: 'Batalkan mutasi', bahaya: true }))) return;
            await UI.proses(b, async function () { await API.kirim('mutasi.batal', { mutasi_id: m.mutasi_id }); App.rute(); });
          });
        });
      }
    });
    function saring() {
      const q = UI.$('#cari', el).value.toLowerCase(), j = UI.$('#f-jenis', el).value, st = UI.$('#f-status', el).value;
      tbl.setData(list.filter(function (m) {
        return (!unitId || m.unit_id === unitId) && (!j || m.jenis === j) && (!st || m.status === st) && (!q || (m.nama + ' ' + m.nis).toLowerCase().indexOf(q) >= 0);
      }));
    }
    UI.$$('.saring input, .saring select', el).forEach(function (i) { i.addEventListener('input', saring); });
    saring();
    UI.$('#catat', el).addEventListener('click', async function () {
      const semua = await API.ambil('siswa.list');
      const aktif = semua.filter(function (s) { return s.status_siswa === 'Aktif' && (App.peran() === 'yayasan' || s.unit_induk_id === App.profil.unit_id) && (!unitId || s.unit_induk_id === unitId); });
      const isi = UI.el('<div><input type="search" placeholder="Ketik nama atau NIS siswa…" id="cari-s"><div id="hasil-s" class="mt-s" style="max-height:50vh;overflow:auto"></div></div>');
      const m = UI.modal({ judul: 'Pilih Siswa', isi: isi, tombol: [{ label: 'Tutup' }] });
      UI.$('#cari-s', isi).addEventListener('input', function (e) {
        const q = e.target.value.toLowerCase();
        const h = q.length < 2 ? [] : aktif.filter(function (s) { return (s.nama_lengkap + ' ' + s.nis).toLowerCase().indexOf(q) >= 0; }).slice(0, 20);
        UI.$('#hasil-s', isi).innerHTML = h.map(function (s) {
          return '<div class="baris antara" style="padding:8px 0;border-bottom:1px solid var(--garis)"><div><b>' + esc(s.nama_lengkap) + '</b><div class="kecil muted">' + esc(s.unit_induk_id) + ' · ' + esc(s.nama_kelas || '-') + '</div></div><button class="btn btn-kecil" data-pilih="' + s.siswa_id + '">Pilih</button></div>';
        }).join('') || (q.length >= 2 ? '<div class="kosong">Tidak ditemukan.</div>' : '');
        UI.$$('[data-pilih]', isi).forEach(function (b) { b.addEventListener('click', function () { m.tutup(); modalMutasi(aktif.find(function (s) { return s.siswa_id === b.dataset.pilih; })); }); });
      });
      UI.$('#cari-s', isi).focus();
    });
  }

  // ================= IMPORT EXCEL =================
  // Lima kolom pertama = wajib (NISN wajib hanya untuk SMP/MA/SMK). Sisanya boleh kosong & dilengkapi kemudian.
  const KOLOM_SISWA = ['nama_lengkap', 'jenis_kelamin', 'tahun_masuk', 'status_tinggal', 'nisn', 'nis', 'nama_rombel', 'tempat_lahir', 'tanggal_lahir',
    'no_hp_wali', 'nama_ayah', 'nama_ibu', 'nama_wali', 'alamat_jalan', 'rt', 'rw', 'nama_desa', 'nama_kecamatan', 'nama_kabupaten', 'kode_desa'];
  const UNIT_WAJIB_NISN = ['SMP', 'MA', 'SMK'];

  function halImport(jenis) {
    return async function (el) {
      const judul = jenis === 'guru' ? 'Import Guru' : 'Import Siswa';
      const unitId = App.perluUnit(el, judul);
      if (!unitId) return;
      const kolom = jenis === 'guru' ? window.KOLOM_IMPORT_GURU : KOLOM_SISWA;
      el.innerHTML = '<div class="kepala-hal"><h2>' + judul + ' — ' + esc(App.namaUnit(unitId)) + '</h2></div>' +
        '<div class="kartu"><div class="kartu-isi"><ol style="margin:0;padding-left:18px;line-height:2">' +
        '<li>Unduh template, isi data mulai baris ke-2 (maks. 500 baris). <button class="btn btn-kecil" id="tpl">Unduh Template</button></li>' +
        '<li>Pilih file .xlsx yang sudah diisi. <button class="btn btn-kecil btn-navy" id="pilih">Pilih File Excel</button> <span id="nm-file" class="muted kecil"></span></li>' +
        '<li>Periksa hasil validasi, lalu proses baris yang Siap/Peringatan.</li></ol>' +
        (jenis === 'guru' ? '<p class="muted kecil">Guru yang sudah ada di data yayasan (email/no. WA sama) cukup didaftarkan ke unit ini.</p>'
          : '<div class="peringatan biru" style="display:block"><b>Kolom wajib:</b> nama_lengkap, jenis_kelamin, tahun_masuk, status_tinggal' +
            (UNIT_WAJIB_NISN.indexOf(unitId) >= 0 ? ', <b>nisn</b>' : ' (nisn boleh kosong untuk ' + esc(unitId) + ')') +
            '.<br>Kolom lain boleh kosong dan dilengkapi kemudian lewat <b>Edit</b>, atau import ulang file yang sama (dicocokkan dengan NISN/NIS; sel kosong tidak menghapus data lama).<br>' +
            'Siswa tanpa rombel belum terhitung di rekap & BAP — masukkan lewat <b>Rombel → Anggota Rombel → + Masukkan Siswa</b>.</div>') +
        '</div></div><div id="hasil"></div>';
      UI.$('#tpl', el).addEventListener('click', function () {
        if (jenis === 'guru') return window.TemplateGuru();
        const rombel = App.kelasUnit(unitId)[0];
        UI.unduhTemplate('Template_Import_Siswa_' + unitId + '.xlsx', KOLOM_SISWA,
          [['Ahmad Fauzi', 'L', '2025', 'Mukim', '0123456789', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
            ['Siti Aminah', 'P', '2025', 'Non Mukim', '0123456790', '2025002', rombel ? rombel.nama_kelas : 'VII A', 'Kampar', '2012-05-21', '081234567890', 'Budi', 'Aisyah', '', 'Jl. Melati', '001', '002', 'Tebing Suluh', 'Bangkinang', 'Kampar', '']],
          [['Kolom', 'Status', 'Keterangan'],
            ['nama_lengkap', 'WAJIB', 'Nama lengkap tanpa gelar'],
            ['jenis_kelamin', 'WAJIB', 'L atau P'],
            ['tahun_masuk', 'WAJIB', '4 angka, contoh 2025'],
            ['status_tinggal', 'WAJIB', 'Mukim atau Non Mukim (dipakai SITARA untuk kategori & tagihan)'],
            ['nisn', 'WAJIB untuk SMP, MA, SMK', '10 digit. Opsional untuk RA, STIQ, MADIN. Kunci pencocokan saat import ulang'],
            ['nis', 'Opsional', 'Kunci pencocokan bila NISN kosong'],
            ['nama_rombel', 'Opsional', 'Harus sama persis dengan nama rombel di aplikasi. Kosong = masukkan rombel nanti'],
            ['tempat_lahir, tanggal_lahir', 'Opsional', 'Tanggal: 2012-05-21 atau 21/05/2012'],
            ['no_hp_wali', 'Opsional (disarankan)', 'Dipakai SITARA sebagai kontak & pengenal wali'],
            ['nama_desa, nama_kecamatan, nama_kabupaten', 'Opsional', 'Dicocokkan otomatis dengan data wilayah resmi'],
            ['kode_desa', 'Opsional', 'Kode Kemendagri, mis. 14.06.01.2001 (lebih akurat)'],
            ['Catatan', '', 'Sel kosong tidak menghapus data lama saat import ulang. Lengkapi sisanya lewat tombol Edit.']]);
      });
      UI.$('#pilih', el).addEventListener('click', async function () {
        const file = await UI.pilihBerkas('.xlsx,.xls');
        if (!file) return;
        UI.$('#nm-file', el).textContent = file.name;
        UI.proses(UI.$('#pilih', el), async function () {
          let rows = await UI.bacaExcel(file);
          if (!rows.length) throw new Error('File kosong atau baris pertama bukan judul kolom.');
          if (rows.length > 500) throw new Error('File berisi ' + rows.length + ' baris. Maksimal 500 baris per import.');
          const kurang = kolom.slice(0, 1).filter(function (k) { return !(k in rows[0]); });
          if (kurang.length) throw new Error('Kolom "' + kurang[0] + '" tidak ditemukan. Gunakan template terbaru.');
          rows = rows.map(function (r) { if (r.nisn && /^\d{7,9}$/.test(r.nisn)) r.nisn = r.nisn.padStart(10, '0'); return r; });
          const val = await API.ambil('import.validasi', { jenis: jenis, unit_id: unitId, rows: rows });
          tampilValidasi(UI.$('#hasil', el), val, jenis, unitId);
        });
      });
    };
  }

  function tampilValidasi(w, val, jenis, unitId) {
    const siap = val.filter(function (v) { return v.status !== 'Gagal'; });
    const gagal = val.filter(function (v) { return v.status === 'Gagal'; });
    w.innerHTML = '<div class="kartu"><div class="kartu-kepala"><h3>Pratinjau Validasi</h3>' +
      UI.pil(val.filter(function (v) { return v.status === 'Siap'; }).length + ' Siap', 'hijau') + UI.pil(val.filter(function (v) { return v.status === 'Peringatan'; }).length + ' Peringatan', 'kuning') + UI.pil(gagal.length + ' Gagal', 'merah') +
      '</div><div id="tbl-val"></div><div class="kartu-kaki">' + (gagal.length ? '<button class="btn" id="unduh-gagal">Unduh Baris Gagal</button>' : '') +
      '<button class="btn btn-utama" id="proses-imp"' + (siap.length ? '' : ' disabled') + '>Proses ' + siap.length + ' Baris Valid</button></div></div>';
    UI.tabel(UI.$('#tbl-val', w), {
      data: val, perHalaman: 50, nomor: false,
      kolom: [{ judul: 'Baris', field: 'baris' }, { judul: 'Nama', field: 'nama' }, { judul: 'Status', isi: function (v) { return UI.pil(v.status); } },
        { judul: 'Aksi', isi: function (v) { return esc(v.aksi); } }, { judul: 'Keterangan', isi: function (v) { return '<span class="kecil">' + esc(v.alasan || '-') + '</span>'; } }]
    });
    function unduhGagal(list) {
      UI.unduhExcel('Baris_Gagal_Import_' + jenis + '.xlsx', list, [['baris', 'Baris di file'], ['nama', 'Nama'], ['alasan', 'Alasan']]);
    }
    if (gagal.length) UI.$('#unduh-gagal', w).addEventListener('click', function () { unduhGagal(gagal); });
    UI.$('#proses-imp', w).addEventListener('click', async function () {
      if (!(await UI.konfirmasi({ judul: 'Proses import', pesan: 'Simpan ' + siap.length + ' baris ke database ' + App.namaUnit(unitId) + '?' }))) return;
      try {
        const hasil = await UI.bertahap({
          judul: 'Import ' + (jenis === 'guru' ? 'guru' : 'siswa'), items: siap, ukuran: 100,
          kerja: function (kel) { return API.ambil('import.proses', { jenis: jenis, unit_id: unitId, rows: kel }); }
        });
        const ok = hasil.reduce(function (s, r) { return s + r.berhasil; }, 0);
        const g2 = [].concat.apply([], hasil.map(function (r) { return r.gagal; })).concat(gagal.map(function (v) { return { baris: v.baris, nama: v.nama, alasan: v.alasan }; }));
        w.innerHTML = '<div class="kartu"><div class="kartu-isi"><div class="peringatan hijau">' + ok + ' baris berhasil disimpan.</div>' +
          (g2.length ? '<div class="peringatan merah">' + g2.length + ' baris gagal. <a href="javascript:void 0" id="ug">Unduh baris gagal</a></div>' : '') +
          '<a class="btn btn-utama" href="#/' + (jenis === 'guru' ? 'guru' : 'siswa') + '">Lihat Daftar</a></div></div>';
        if (g2.length) UI.$('#ug', w).addEventListener('click', function () { unduhGagal(g2); });
        if (jenis === 'siswa') UI.toast('Import selesai: ' + ok + ' siswa.', 'sukses');
      } catch (e) { UI.galat(e); }
    });
  }
  window.HalImport = halImport;

  const mSiswa = function (p) { return p[0] ? [['siswa.get', { siswa_id: p[0] }]] : []; };
  App.daftar('siswa', { judul: 'Daftar Siswa', peran: App.YUA, render: renderDaftar, muat: function () { return [['siswa.list', {}]]; } });
  App.daftar('siswa/tambah', { judul: 'Tambah Siswa', peran: App.YU, render: renderForm, diam: false });
  App.daftar('siswa/ubah', { judul: 'Ubah Siswa', peran: App.YU, render: renderForm, muat: mSiswa, diam: false });
  App.daftar('siswa/detail', { judul: 'Detail Siswa', peran: App.YUA, render: renderDetail, muat: mSiswa });
  App.daftar('siswa/import', { judul: 'Import Siswa', peran: App.YU, render: halImport('siswa'), diam: false });
  App.daftar('siswa/mutasi', { judul: 'Mutasi', peran: App.YU, render: renderMutasi, muat: function () { return [['mutasi.list', {}]]; } });
})();
