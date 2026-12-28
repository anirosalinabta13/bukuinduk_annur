/* hal-guru.js — GTK: daftar guru, daftarkan, detail bertab, import, dan profil guru (HP) */
(function () {
  const esc = UI.esc;
  const BERKAS_GURU = [['foto', 'Foto'], ['kk', 'Kartu Keluarga'], ['ijazah', 'Ijazah']];
  const PENDIDIKAN = ['SD/MI', 'SMP/MTs', 'SMA/MA/SMK', 'Pesantren', 'D1', 'D2', 'D3', 'D4', 'S1', 'S2', 'S3'];
  const TAB = [{ id: 'biodata', label: 'Biodata' }, { id: 'alamat', label: 'Alamat' }, { id: 'kepegawaian', label: 'Kepegawaian' }, { id: 'rekening', label: 'Rekening' }, { id: 'berkas', label: 'Berkas' }];

  window.KOLOM_IMPORT_GURU = ['niy', 'nama_lengkap', 'gelar_depan', 'gelar_belakang', 'jenis_kelamin', 'no_hp', 'email_google', 'tempat_lahir', 'tanggal_lahir', 'pendidikan_terakhir', 'tmt'];
  window.TemplateGuru = function () {
    UI.unduhTemplate('Template_Import_Guru.xlsx', window.KOLOM_IMPORT_GURU,
      [['NIY.2018.001', 'Muhammad Ali', 'Ust.', 'S.Pd.I', 'L', '081234567890', 'ali.contoh@gmail.com', 'Kampar', '1990-01-15', 'S1', '2018-07-01']],
      [['Kolom', 'Keterangan'], ['niy', 'Nomor Induk Yayasan (opsional, tidak boleh sama antar guru)'], ['nama_lengkap', 'Wajib, tanpa gelar'], ['jenis_kelamin', 'L atau P (wajib)'], ['no_hp', 'No. WA, dipakai untuk mencegah data ganda'],
        ['email_google', 'Email Gmail untuk masuk aplikasi'], ['tanggal_lahir, tmt', 'Format 1990-01-15 atau 15/01/1990']]);
  };

  /** Isi formulir per tab. editable: boleh ubah; admin: tampilkan email & status. */
  function isiTab(tab, g, editable, admin) {
    const ro = !editable;
    if (tab === 'biodata') return '<div class="form-grid">' +
      UI.field({ nama: 'nama_lengkap', label: 'Nama lengkap (tanpa gelar)', wajib: true, nilai: g.nama_lengkap, disabled: ro, penuh: true }) +
      UI.field({ nama: 'gelar_depan', label: 'Gelar depan', nilai: g.gelar_depan, disabled: ro, placeholder: 'Ust., Dr.' }) +
      UI.field({ nama: 'gelar_belakang', label: 'Gelar belakang', nilai: g.gelar_belakang, disabled: ro, placeholder: 'S.Pd.I' }) +
      UI.field({ nama: 'jenis_kelamin', label: 'Jenis kelamin', tipe: 'select', wajib: true, opsi: [['L', 'Laki-laki'], ['P', 'Perempuan']], nilai: g.jenis_kelamin, disabled: ro }) +
      UI.field({ nama: 'no_hp', label: 'No. WA', tipe: 'tel', nilai: g.no_hp, disabled: ro }) +
      UI.field({ nama: 'tempat_lahir', label: 'Tempat lahir', nilai: g.tempat_lahir, disabled: ro }) +
      UI.field({ nama: 'tanggal_lahir', label: 'Tanggal lahir', tipe: 'date', nilai: g.tanggal_lahir, disabled: ro }) +
      (admin ? UI.field({ nama: 'email_google', label: 'Email Google (untuk masuk)', tipe: 'email', nilai: g.email_google, disabled: ro }) +
        UI.field({ nama: 'status', label: 'Status', tipe: 'select', kosong: false, opsi: ['Aktif', 'Nonaktif'], nilai: g.status, disabled: ro })
        : UI.field({ nama: 'email_tampil', label: 'Email Google (hubungi admin untuk mengubah)', nilai: g.email_google, disabled: true })) + '</div>';
    if (tab === 'alamat') return '<div class="form-grid" data-alamat></div><div class="form-grid mt">' +
      UI.field({ nama: 'alamat_jalan', label: 'Jalan / dusun / RT RW', nilai: g.alamat_jalan, disabled: ro, penuh: true }) + '</div>';
    if (tab === 'kepegawaian') return '<div class="form-grid">' +
      UI.field({ nama: 'niy', label: 'NIY (Nomor Induk Yayasan)', nilai: g.niy, disabled: ro || !admin, penuh: true,
        bantuan: admin ? 'Diisi admin. Tidak boleh sama antar guru.' : 'Diisi oleh admin yayasan.' }) +
      UI.field({ nama: 'pendidikan_terakhir', label: 'Pendidikan terakhir', tipe: 'select', opsi: PENDIDIKAN, nilai: g.pendidikan_terakhir, disabled: ro }) +
      UI.field({ nama: 'tmt', label: 'TMT (mulai bertugas)', tipe: 'date', nilai: g.tmt, disabled: ro }) + '</div>';
    if (tab === 'rekening') return '<div class="form-grid">' +
      UI.field({ nama: 'nama_bank', label: 'Nama bank', nilai: g.nama_bank, disabled: ro, placeholder: 'BRI, BSI, …' }) +
      UI.field({ nama: 'no_rekening', label: 'Nomor rekening', nilai: g.no_rekening, disabled: ro, attr: ' inputmode="numeric"' }) +
      UI.field({ nama: 'nama_pemilik_rekening', label: 'Nama pemilik rekening', nilai: g.nama_pemilik_rekening, disabled: ro, penuh: true }) + '</div>';
    return '';
  }

  /** Panel bertab profil guru, dipakai di Detail Guru (admin) & Profil (guru). */
  function panelGuru(wadah, g, o) {
    wadah.innerHTML = '<div class="kartu"><div data-tabw></div><div class="kartu-isi" data-isi></div><div class="kartu-kaki" data-kaki></div></div>';
    const isi = UI.$('[data-isi]', wadah), kaki = UI.$('[data-kaki]', wadah);
    UI.tabs(UI.$('[data-tabw]', wadah), TAB, o.tab || 'biodata', function (t) {
      kaki.innerHTML = '';
      kaki.hidden = true;
      if (t === 'berkas') { window.PanelBerkas(isi, 'guru', g.guru_id, BERKAS_GURU, g, o.editable); return; }
      isi.innerHTML = '<form>' + isiTab(t, g, o.editable, o.admin) + '</form>';
      const form = UI.$('form', isi);
      let alamat = null;
      if (t === 'alamat') alamat = UI.alamat(UI.$('[data-alamat]', isi), g, { disabled: !o.editable });
      if (!o.editable) return;
      kaki.hidden = false;
      kaki.innerHTML = '<button class="btn btn-utama' + (o.mobile ? ' btn-penuh' : '') + '" type="button">Simpan</button>';
      UI.$('button', kaki).addEventListener('click', function () {
        UI.proses(UI.$('button', kaki), async function () {
          const g2 = UI.cekWajib(form); if (g2) throw new Error(g2);
          const d = UI.bacaForm(form);
          delete d.email_tampil;
          if (alamat) Object.assign(d, alamat.nilai());
          const baru = await o.simpan(t, d);
          if (baru) { Object.assign(g, baru); if (o.saatSimpan) o.saatSimpan(g); }
        });
      });
    });
  }

  // ================= DAFTAR GURU =================
  async function renderDaftar(el) {
    const list = await API.ambil('guru.list');
    const unitId = App.unitKerja();
    el.innerHTML = '<div class="kepala-hal"><h2>Daftar Guru' + (unitId ? ' — ' + esc(App.namaUnit(unitId)) : '') + '</h2>' +
      '<a class="btn" href="#/guru/import">Import Excel</a><a class="btn btn-utama" href="#/guru/daftarkan">+ Daftarkan Guru</a></div>' +
      '<div class="kartu"><div class="saring"><input type="search" id="cari" placeholder="Cari nama / NIY / no. WA"><select id="f-jk"><option value="">L/P</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></select>' +
      '<select id="f-status"><option value="Aktif">Aktif</option><option value="Nonaktif">Nonaktif</option><option value="">Semua</option></select>' +
      '<select id="f-lengkap"><option value="">Kelengkapan</option><option value="100">Lengkap 100%</option><option value="kurang">Belum lengkap</option></select></div>' +
      '<div class="kartu-kepala" style="border-bottom:0;padding-bottom:0"><span class="muted kecil spasi" id="info"></span><button class="btn btn-kecil" id="unduh">Unduh Excel</button></div><div id="tbl"></div></div>';
    let hasil = [];
    const tbl = UI.tabel(UI.$('#tbl', el), {
      data: [], kosong: 'Belum ada guru terdaftar.',
      kolom: [
        { judul: 'Nama & Gelar', isi: function (g) { return '<a href="#/guru/detail/' + g.guru_id + '"><b>' + esc(g.nama) + '</b></a><div class="kecil muted">' + (g.niy ? 'NIY ' + esc(g.niy) + ' · ' : '') + esc(g.email_google || 'email belum diisi') + '</div>'; } },
        { judul: 'L/P', field: 'jenis_kelamin' },
        { judul: 'No. WA', isi: function (g) { return '<span class="num">' + esc(g.no_hp || '-') + '</span>'; } },
        { judul: 'Unit Mengajar', isi: function (g) { return g.units.map(function (u) { return '<span class="lencana' + (u === unitId ? ' oranye' : '') + '">' + esc(u) + '</span>'; }).join('') || '-'; } },
        { judul: 'Kelengkapan', isi: function (g) { return '<span class="pil ' + (g.kelengkapan >= 100 ? 'hijau' : g.kelengkapan >= 60 ? 'kuning' : 'merah') + '">' + g.kelengkapan + '%</span>'; } },
        { judul: 'Status', isi: function (g) { return UI.pil(g.status); } },
        { judul: 'Aksi', isi: function (g) {
          return '<a class="aksi-teks" href="#/guru/detail/' + g.guru_id + '">Detail</a>' + (g.gu_id ? '<button class="aksi-teks merah" data-lepas="' + g.gu_id + '">Lepas dari unit</button>' : '');
        } }
      ],
      setelah: function (w, d) {
        UI.$$('[data-lepas]', w).forEach(function (b) {
          b.addEventListener('click', function () { lepas(d.find(function (g) { return g.gu_id === b.dataset.lepas; }).nama, b.dataset.lepas, App.unitKerja(), b); });
        });
      }
    });
    function saring() {
      const q = UI.$('#cari', el).value.toLowerCase(), jk = UI.$('#f-jk', el).value, st = UI.$('#f-status', el).value, lk = UI.$('#f-lengkap', el).value;
      hasil = list.filter(function (g) {
        return (!unitId || g.units.indexOf(unitId) >= 0) && (!jk || g.jenis_kelamin === jk) && (!st || g.status === st) &&
          (!q || (g.nama + ' ' + g.no_hp + ' ' + (g.niy || '')).toLowerCase().indexOf(q) >= 0) && (!lk || (lk === '100' ? g.kelengkapan >= 100 : g.kelengkapan < 100));
      });
      tbl.setData(hasil);
      UI.$('#info', el).textContent = hasil.length + ' guru';
    }
    UI.$$('.saring input, .saring select', el).forEach(function (i) { i.addEventListener('input', saring); });
    const qAwal = window.CariCepat ? CariCepat.ambilAwal('guru') : '';
    if (qAwal) { UI.$('#cari', el).value = qAwal; const fs = UI.$('#f-status', el); if (fs) fs.value = ''; }
    saring();
    UI.$('#unduh', el).addEventListener('click', function () {
      UI.unduhExcel('Data_Guru_' + (unitId || 'Yayasan') + '.xlsx', hasil.map(function (g) { return Object.assign({}, g, { unit: g.units.join(', ') }); }),
        [['niy', 'NIY'], ['nama', 'Nama & Gelar'], ['jenis_kelamin', 'L/P'], ['no_hp', 'No. WA'], ['email_google', 'Email'], ['pendidikan_terakhir', 'Pendidikan'], ['tmt', 'TMT'], ['unit', 'Unit Mengajar'], ['kelengkapan', 'Kelengkapan (%)'], ['status', 'Status']], 'Guru');
    });
  }

  async function lepas(nama, guId, unitId, btn) {
    if (!(await UI.konfirmasi({ judul: 'Lepas guru dari unit', pesan: 'Lepas ' + nama + ' dari ' + App.namaUnit(unitId) + '? Data induk guru tetap tersimpan dan bisa didaftarkan lagi.', bahaya: true, ok: 'Lepas' }))) return;
    await UI.proses(btn, async function () { await API.kirim('guru.lepas', { gu_id: guId }); App.rute(); });
  }

  // ================= DAFTARKAN GURU =================
  async function renderDaftarkan(el) {
    const unitId = App.perluUnit(el, 'Daftarkan Guru');
    if (!unitId) return;
    el.innerHTML = '<div class="kepala-hal"><h2>Daftarkan Guru ke ' + esc(App.namaUnit(unitId)) + '</h2></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>1. Cari di data yayasan</h3></div><div class="kartu-isi"><div class="cari-yayasan"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" id="q" placeholder="Ketik nama, NIY, no. WA, atau email…" autocomplete="off" aria-describedby="q-info"></div><div class="kecil muted mt-s" id="q-info">Hasil muncul otomatis setelah 3 huruf.</div><div id="hasil" class="mt"></div></div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>2. Belum ada? Buat data guru baru</h3></div><form class="kartu-isi form-grid" id="baru">' +
      UI.field({ nama: 'nama_lengkap', label: 'Nama lengkap (tanpa gelar)', wajib: true, penuh: true }) +
      UI.field({ nama: 'jenis_kelamin', label: 'Jenis kelamin', tipe: 'select', wajib: true, opsi: [['L', 'Laki-laki'], ['P', 'Perempuan']] }) +
      UI.field({ nama: 'no_hp', label: 'No. WA', tipe: 'tel', wajib: true }) +
      UI.field({ nama: 'niy', label: 'NIY (opsional)', placeholder: 'Nomor Induk Yayasan' }) +
      UI.field({ nama: 'email_google', label: 'Email Google (Gmail)', tipe: 'email', penuh: true, bantuan: 'Guru otomatis bisa masuk aplikasi dengan email ini untuk melengkapi profilnya.' }) +
      '</form><div class="kartu-kaki"><button class="btn btn-utama" id="simpan-baru">Buat & Daftarkan</button></div></div>';
    let urut = 0, tunda = null;
    async function cari(segera) {
      const q = UI.$('#q', el).value.trim();
      const w = UI.$('#hasil', el), info = UI.$('#q-info', el);
      clearTimeout(tunda);
      if (q.replace(/\s/g, '').length < 3) { urut++; w.innerHTML = ''; info.textContent = q ? 'Ketik minimal 3 huruf…' : 'Hasil muncul otomatis setelah 3 huruf.'; return; }
      info.innerHTML = '<span class="putar"></span> Mencari…';
      const id = ++urut;
      await new Promise(function (ok) { tunda = setTimeout(ok, segera ? 0 : 200); });
      if (id !== urut) return;
      try {
        const list = await API.ambil('guru.cari', { q: q });
        if (id !== urut || !el.isConnected) return;                 // sudah ada ketikan baru
        info.textContent = list.length ? list.length + (list.length >= 20 ? '+ ' : ' ') + 'guru ditemukan di data yayasan.' : '';
        const fNama = UI.$('#baru [name=nama_lengkap]', el);
        if (!list.length && fNama && !fNama.value && !/\d|@/.test(q)) fNama.value = q.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
        w.innerHTML = list.length ? '<table class="tbl"><thead><tr><th>Nama</th><th>L/P</th><th>No. WA</th><th>Unit</th><th></th></tr></thead><tbody>' + list.map(function (g) {
          const sudah = g.units.indexOf(unitId) >= 0;
          return '<tr><td><b>' + esc(g.nama) + '</b>' + (g.niy ? '<div class="kecil muted">NIY ' + esc(g.niy) + '</div>' : '') + '</td><td>' + g.jenis_kelamin + '</td><td class="num">' + esc(g.no_hp) + '</td><td>' + (g.units.map(function (u) { return '<span class="lencana">' + esc(u) + '</span>'; }).join('') || '-') + '</td><td class="kanan">' +
            (sudah ? UI.pil('Sudah terdaftar', 'hijau') : '<button class="btn btn-kecil btn-utama" data-daftar="' + g.guru_id + '">Daftarkan ke ' + esc(App.namaUnit(unitId)) + '</button>') + '</td></tr>';
        }).join('') + '</tbody></table>' : '<div class="kosong">Tidak ditemukan. Buat data guru baru di bawah.</div>';
        UI.$$('[data-daftar]', w).forEach(function (b) {
          b.addEventListener('click', function () { UI.proses(b, async function () { await API.kirim('guru.daftarkan', { guru_id: b.dataset.daftar, unit_id: unitId }); cari(true); }); });
        });
      } catch (e) { if (id === urut) { info.textContent = ''; UI.galat(e); } }
    }
    UI.$('#q', el).addEventListener('input', function () { cari(false); });
    UI.$('#q', el).addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); cari(true); } });
    if (window.matchMedia('(min-width: 761px)').matches) setTimeout(function () { const i = UI.$('#q', el); if (i && i.isConnected) i.focus(); }, 60);   // HP: jangan langsung munculkan keyboard
    UI.$('#simpan-baru', el).addEventListener('click', function () {
      const f = UI.$('#baru', el);
      UI.proses(UI.$('#simpan-baru', el), async function () {
        const g = UI.cekWajib(f); if (g) throw new Error(g);
        const r = await API.kirim('guru.daftarkan', { unit_id: unitId, baru: UI.bacaForm(f) });
        location.hash = '#/guru/detail/' + r.guru_id;
      });
    });
  }

  // ================= DETAIL GURU =================
  async function renderDetail(el, param) {
    const g = await API.ambil('guru.get', { guru_id: param[0] });
    const y = App.adalah('yayasan');
    el.innerHTML = '<div class="remah"><a href="#/guru">GTK</a> › Detail</div><div class="kepala-hal"><h2>' + esc(g.nama) + ' ' + UI.pil(g.status) + '</h2>' + (g.niy ? '<span class="lencana">NIY ' + esc(g.niy) + '</span>' : '') +
      '<span class="pil ' + (g.kelengkapan.persen >= 100 ? 'hijau' : 'kuning') + '">Profil ' + g.kelengkapan.persen + '% lengkap</span></div>' +
      (!y ? '<div class="peringatan biru">Admin unit hanya dapat melihat profil guru. Perubahan dilakukan oleh guru sendiri (lewat HP) atau admin yayasan.</div>' : '') +
      '<div class="grid-3-1"><div id="panel"></div><div><div class="kartu"><div class="kartu-kepala"><h3>Unit Mengajar</h3></div><div class="kartu-isi" id="units"></div></div>' +
      (g.kelengkapan.kurang.length ? '<div class="kartu"><div class="kartu-kepala"><h3>Belum Diisi</h3></div><div class="kartu-isi">' + g.kelengkapan.kurang.map(function (k) { return '<span class="lencana">' + esc(k) + '</span>'; }).join('') + '</div></div>' : '') +
      '</div></div>';
    UI.$('#units', el).innerHTML = '<table class="tbl-mini">' + g.units.map(function (u) {
      const boleh = u.status === 'Aktif' && (y || u.unit_id === App.profil.unit_id);
      return '<tr><td><b>' + esc(u.unit_id) + '</b><div class="kecil muted">sejak ' + UI.tgl(u.tgl_daftar) + (u.tgl_selesai ? ' s.d. ' + UI.tgl(u.tgl_selesai) : '') + '</div></td><td>' + UI.pil(u.status) + '</td><td class="kanan">' +
        (boleh ? '<button class="aksi-teks merah" data-lepas="' + u.gu_id + '" data-unit="' + u.unit_id + '">Lepas</button>' : '') + '</td></tr>';
    }).join('') + '</table>';
    UI.$$('[data-lepas]', el).forEach(function (b) { b.addEventListener('click', function () { lepas(g.nama, b.dataset.lepas, b.dataset.unit, b); }); });
    panelGuru(UI.$('#panel', el), g, {
      editable: y, admin: y,
      simpan: function (tab, d) { return API.kirim('guru.simpan', { guru_id: g.guru_id, tab: tab, data: d }); }
    });
  }

  // ================= PROFIL GURU (HP) =================
  async function renderProfil(el) {
    if (!App.profil.guru_id) { location.hash = App.peran() === 'musyrif' ? '#/kamar-saya' : '#/beranda'; return; }
    const g = await API.ambil('profil.get');
    function kartu() {
      const k = g.kelengkapan;
      return '<div class="kartu"><div class="kartu-isi"><div class="baris antara"><div><div class="muted kecil">Kelengkapan profil</div><div class="persen-besar">' + k.persen + '%</div></div>' +
        '<div class="kanan"><b>' + esc(g.nama) + '</b><div class="muted kecil">' + esc(g.email_google) + '</div></div></div>' +
        '<div class="progres mt-s"><div style="width:' + k.persen + '%"></div></div>' +
        (k.kurang.length ? '<div class="mt-s kecil muted">Belum diisi: ' + k.kurang.map(esc).join(', ') + '</div>' : '<div class="mt-s kecil" style="color:var(--hijau)">Profil Anda sudah lengkap. Terima kasih!</div>') +
        '</div></div><div class="kartu"><div class="kartu-kepala"><h3>Unit Mengajar</h3></div><div class="kartu-isi">' +
        g.units.filter(function (u) { return u.status === 'Aktif'; }).map(function (u) { return '<div style="padding:4px 0"><span class="lencana oranye">' + esc(u.unit_id) + '</span> ' + esc(u.unit) + '</div>'; }).join('') + '</div></div>';
    }
    el.innerHTML = (App.peran() === 'musyrif' && window.NavMusyrif ? window.NavMusyrif('profil') : '') + '<div id="ringkas">' + kartu() + '</div><div id="panel"></div>';
    panelGuru(UI.$('#panel', el), g, {
      editable: true, admin: false, mobile: true,
      simpan: function (tab, d) { return API.kirim('profil.simpan', { tab: tab, data: d }); },
      saatSimpan: function () { UI.$('#ringkas', el).innerHTML = kartu(); }
    });
  }

  App.daftar('guru', { judul: 'Daftar Guru', peran: App.YU, render: renderDaftar, muat: function () { return [['guru.list', {}]]; } });
  App.daftar('guru/daftarkan', { judul: 'Daftarkan Guru', peran: App.YU, render: renderDaftarkan, diam: false });
  App.daftar('guru/detail', { judul: 'Detail Guru', peran: App.YU, render: renderDetail, diam: false, muat: function (p) { return p[0] ? [['guru.get', { guru_id: p[0] }]] : []; } });
  App.daftar('guru/import', { judul: 'Import Guru', peran: App.YU, render: function (el, p, c) { return window.HalImport('guru')(el, p, c); }, diam: false });
  App.daftar('profil', { judul: 'Profil Saya', peran: ['guru', 'musyrif'], render: renderProfil, diam: false, muat: function () { return [['profil.get', {}]]; } });
})();
