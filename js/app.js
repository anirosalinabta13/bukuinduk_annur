/*
 * app.js — router, kerangka aplikasi, menu per peran, notifikasi.
 */
const App = (function () {
  const Y = ['yayasan'], YU = ['yayasan', 'unit'], YUA = ['yayasan', 'unit', 'asrama'], YA = ['yayasan', 'asrama'];

  const MENU = [
    { grup: '', item: [['beranda', 'Beranda', YUA]] },
    { grup: 'Lembaga', item: [['lembaga/unit', 'Unit Pendidikan', YU], ['lembaga/ta', 'Tahun Ajaran', YU]] },
    { grup: 'Rombel', item: [['rombel', 'Daftar Rombel', YU], ['rombel/anggota', 'Anggota Rombel', YU], ['rombel/kenaikan', 'Kenaikan Kelas', YU], ['rombel/kelulusan', 'Kelulusan', YU]] },
    { grup: 'Peserta Didik', item: [['siswa', 'Daftar Siswa', YUA], ['siswa/tambah', 'Tambah Siswa', YU], ['siswa/import', 'Import Excel', YU], ['siswa/mutasi', 'Mutasi', YU]] },
    { grup: 'GTK', item: [['guru', 'Daftar Guru', YU], ['guru/daftarkan', 'Daftarkan Guru', YU], ['guru/import', 'Import Guru', YU]] },
    { grup: 'Asrama', item: [['asrama', 'Gedung & Kamar', YA], ['asrama/penempatan', 'Penempatan Santri', YA]] },
    { grup: 'BAP', item: [['bap/periode', 'Periode BAP', Y], ['bap', { yayasan: 'Verval BAP', unit: 'BAP Unit Saya' }, YU]] },
    { grup: 'Pengaturan', item: [['pengaturan/pengguna', 'Pengguna', Y], ['pengaturan/identitas', 'Identitas & Kop', Y], ['pengaturan/wilayah', 'Wilayah Default', Y], ['pengaturan/log', 'Log Aktivitas', YU]] }
  ];

  const halaman = {};
  let renderKe = 0;
  let pengatur = null;

  const A = {
    boot: null, profil: null,
    state: { ta_id: '', unit_id: '' },
    Y: Y, YU: YU, YUA: YUA, YA: YA,

    daftar: function (kunci, def) { halaman[kunci] = def; },
    peran: function () { return A.profil ? A.profil.peran : ''; },
    adalah: function () { return Array.prototype.indexOf.call(arguments, A.peran()) >= 0; },

    // ---------- Helper data boot ----------
    unit: function (id) { return (A.boot.unit || []).find(function (u) { return u.unit_id === id; }) || null; },
    namaUnit: function (id) { const u = A.unit(id); return u ? u.nama_singkat : (id || '-'); },
    unitAktif: function () { return (A.boot.unit || []).filter(function (u) { return u.status !== 'Nonaktif'; }); },
    unitMadin: function () { const u = (A.boot.unit || []).find(function (x) { return x.jenis === 'Nonformal'; }); return u ? u.unit_id : ''; },
    /** Unit yang sedang dikerjakan: admin unit = unitnya; yayasan = pilihan di topbar. */
    unitKerja: function () { return A.peran() === 'unit' ? A.profil.unit_id : A.state.unit_id; },
    opsiUnit: function (semua) {
      const list = A.peran() === 'unit' ? A.unitAktif().filter(function (u) { return u.unit_id === A.profil.unit_id; }) : A.unitAktif();
      return (semua ? [['', 'Semua unit']] : []).concat(list.map(function (u) { return [u.unit_id, u.nama_singkat]; }));
    },
    kelasUnit: function (unitId, semua) {
      return (A.boot.kelas || []).filter(function (k) { return k.unit_id === unitId && (semua || k.status === 'Aktif'); });
    },
    namaKelas: function (id) { const k = (A.boot.kelas || []).find(function (x) { return x.kelas_id === id; }); return k ? k.nama_kelas : '-'; },
    taAktif: function () { return A.boot.pengaturan.TA_AKTIF; },
    namaTa: function (id) { const t = (A.boot.ta || []).find(function (x) { return x.ta_id === id; }); return t ? t.nama : '-'; },
    segarkanKelas: async function () { A.boot.kelas = await API.ambil('kelas.list', {}); },
    segarkanBoot: async function () { A.boot = await API.ambil('boot'); A.profil = A.boot.profil; isiKonteks(); },

    // ---------- Alur utama ----------
    mulai: async function () {
      window.addEventListener('hashchange', function () { A.rute(); });
      ikatTopbar();
      if (!API.urlSiap()) {
        return A.keMasuk('Aplikasi belum dikonfigurasi: isi GAS_URL di js/config.js dengan URL Web App Apps Script (berakhiran /exec).', 'galat', true);
      }
      if (API.adaSesi()) await A.muatBoot();
      else A.keMasuk();
    },

    keMasuk: async function (pesan, jenis, tanpaTombol) {
      A.boot = null; A.profil = null;
      if (pengatur) { clearInterval(pengatur); pengatur = null; }
      document.body.classList.remove('mode-guru');
      UI.$('#layar-muat').hidden = true;
      UI.$('#layar-app').hidden = true;
      UI.$('#layar-masuk').hidden = false;
      UI.$('#modal-wadah').innerHTML = '';
      tampilPesanMasuk(pesan, jenis || 'galat');
      if (tanpaTombol) return;
      const elTombol = UI.$('#tombol-google');
      elTombol.innerHTML = '<div class="pemutar"></div>';
      try {
        const cfg = await API.siapkanTombolGoogle(elTombol, function () { tampilPesanMasuk('Berhasil masuk, memuat data…', 'info'); A.muatBoot(); },
          function (e) { tampilPesanMasuk(e.message, 'galat'); });
        if (cfg.namaYayasan) UI.$('#masuk-yayasan').textContent = cfg.namaYayasan;
      } catch (e) {
        elTombol.innerHTML = '';
        tampilPesanMasuk(e.message, 'galat');
      }
    },

    muatBoot: async function () {
      UI.$('#layar-masuk').hidden = true;
      UI.$('#layar-muat').hidden = false;
      try {
        A.boot = await API.ambil('boot');
      } catch (e) {
        if (e.kode !== 'AUTH') A.keMasuk(e.message, 'galat');
        return;
      }
      A.profil = A.boot.profil;
      A.state.ta_id = A.boot.pengaturan.TA_AKTIF;
      A.state.unit_id = A.peran() === 'unit' ? A.profil.unit_id : '';
      bangunKerangka();
      UI.$('#layar-muat').hidden = true;
      UI.$('#layar-app').hidden = false;
      setNotif(A.boot.notif_baru);
      pengatur = setInterval(cekNotif, 180000);
      A.rute();
    },

    keluar: async function () {
      await API.keluar();
      history.replaceState(null, '', location.pathname);
      A.keMasuk('Anda sudah keluar.', 'info');
    },

    rute: async function () {
      if (!A.boot) return;
      const bawaan = A.peran() === 'guru' ? 'profil' : 'beranda';
      const hash = location.hash.replace(/^#\/?/, '') || bawaan;
      const bag = hash.split('/');
      let kunci = bag[0], param = bag.slice(1);
      if (bag.length > 1 && halaman[bag[0] + '/' + bag[1]]) { kunci = bag[0] + '/' + bag[1]; param = bag.slice(2); }
      let h = halaman[kunci];
      if (!h || (h.peran && h.peran.indexOf(A.peran()) < 0)) {
        if (hash !== bawaan) { location.hash = '#/' + bawaan; return; }
        h = null;
      }
      tandaiMenu(kunci);
      UI.$('#sidebar').classList.remove('buka'); UI.$('#tirai').hidden = true;
      UI.$('#panel-notif').hidden = true;
      const konten = UI.$('#konten');
      const ke = ++renderKe;
      if (!h) { konten.innerHTML = '<div class="kartu"><div class="kosong">Halaman tidak tersedia untuk peran Anda.</div></div>'; return; }
      UI.$('#judul-hal').textContent = typeof h.judul === 'function' ? h.judul() : h.judul;
      document.title = UI.$('#judul-hal').textContent + ' — Buku Induk An-Nur';
      UI.skeleton(konten);
      window.scrollTo(0, 0);
      try {
        await h.render(konten, param, { aktif: function () { return ke === renderKe; } });
      } catch (e) {
        if (ke !== renderKe) return;
        if (e.kode === 'AUTH') return;
        konten.innerHTML = '<div class="kartu"><div class="kartu-isi"><div class="peringatan merah">' + UI.esc(e.message) + '</div>' +
          '<button class="btn" onclick="App.rute()">Coba lagi</button></div></div>';
      }
    },

    ke: function (hash) { if (location.hash === hash) A.rute(); else location.hash = hash; },

    /** Untuk halaman yang wajib satu unit: kembalikan unit_id, atau tampilkan pemilih unit. */
    perluUnit: function (el, judul) {
      const u = A.unitKerja();
      if (u) return u;
      el.innerHTML = '<div class="kepala-hal"><h2>' + UI.esc(judul) + '</h2></div><div class="kartu"><div class="kartu-isi">' +
        '<p>Pilih unit yang akan dikelola:</p><div class="baris">' + A.opsiUnit(false).map(function (o) {
          return '<button class="btn" data-unit="' + o[0] + '">' + UI.esc(o[1]) + '</button>';
        }).join('') + '</div></div></div>';
      UI.$$('[data-unit]', el).forEach(function (b) {
        b.addEventListener('click', function () { A.state.unit_id = b.dataset.unit; isiKonteks(); A.rute(); });
      });
      return '';
    }
  };

  function tampilPesanMasuk(pesan, jenis) {
    const p = UI.$('#pesan-masuk');
    p.hidden = !pesan;
    p.className = 'pesan-masuk ' + (jenis || 'galat');
    p.textContent = pesan || '';
  }

  function bangunKerangka() {
    const b = A.boot, p = A.profil;
    document.body.classList.toggle('mode-guru', p.peran === 'guru');
    UI.$('#nama-pengguna').textContent = p.nama;
    UI.$('#peran-pengguna').textContent = p.label_peran + (p.unit_id ? ' · ' + A.namaUnit(p.unit_id) : '');
    UI.$('#merek-yayasan').textContent = b.pengaturan.NAMA_YAYASAN || 'Yayasan An-Nur';
    UI.$('#merek-logo').innerHTML = b.logo ? '<img src="' + b.logo + '" alt="logo">' : '';
    // Menu
    let h = '';
    MENU.forEach(function (g) {
      const item = g.item.filter(function (i) { return i[2].indexOf(p.peran) >= 0; });
      if (!item.length) return;
      if (g.grup) h += '<div class="grup">' + g.grup + '</div>';
      item.forEach(function (i) {
        const label = typeof i[1] === 'object' ? i[1][p.peran] : i[1];
        h += '<a href="#/' + i[0] + '" data-menu="' + i[0] + '">' + label + '</a>';
      });
    });
    UI.$('#menu').innerHTML = h;
    isiKonteks();
    // Footer status periode BAP
    const per = b.periode;
    UI.$('#footer-bap').innerHTML = per
      ? 'Periode BAP: <b>' + UI.esc(per.nama_periode) + '</b> · ' + UI.pil(per.status) + (per.status === 'Dibuka' ? ' · batas unggah ' + UI.tgl(per.batas_unggah) : '')
      : 'Belum ada periode BAP.';
  }

  function isiKonteks() {
    const p = A.profil;
    const selTa = UI.$('#pilih-ta'), selUnit = UI.$('#pilih-unit');
    selTa.innerHTML = (A.boot.ta || []).map(function (t) {
      return '<option value="' + t.ta_id + '"' + (t.ta_id === A.state.ta_id ? ' selected' : '') + '>' + UI.esc(t.nama) + (t.status === 'Aktif' ? ' (aktif)' : '') + '</option>';
    }).join('');
    selUnit.innerHTML = A.opsiUnit(p.peran === 'yayasan').map(function (o) {
      return '<option value="' + o[0] + '"' + (o[0] === A.state.unit_id ? ' selected' : '') + '>' + UI.esc(o[1]) + '</option>';
    }).join('');
    selUnit.disabled = p.peran !== 'yayasan';
    UI.$('.pilih-konteks').style.display = p.peran === 'asrama' ? 'none' : '';
  }

  function tandaiMenu(kunci) {
    UI.$$('#menu a').forEach(function (a) { a.classList.toggle('aktif', a.dataset.menu === kunci); });
  }

  function ikatTopbar() {
    UI.$('#tombol-burger').addEventListener('click', function () { UI.$('#sidebar').classList.add('buka'); UI.$('#tirai').hidden = false; });
    UI.$('#tirai').addEventListener('click', function () { UI.$('#sidebar').classList.remove('buka'); UI.$('#tirai').hidden = true; });
    UI.$('#tombol-keluar').addEventListener('click', A.keluar);
    UI.$('#pilih-ta').addEventListener('change', function (e) { A.state.ta_id = e.target.value; A.rute(); });
    UI.$('#pilih-unit').addEventListener('change', function (e) { A.state.unit_id = e.target.value; A.rute(); });
    UI.$('#tombol-notif').addEventListener('click', bukaNotif);
    UI.$('.pengguna').style.cursor = 'pointer';
    UI.$('.pengguna').addEventListener('click', menuAkun);
    document.addEventListener('click', function (e) {
      const panel = UI.$('#panel-notif');
      if (!panel.hidden && !e.target.closest('#panel-notif') && !e.target.closest('#tombol-notif')) panel.hidden = true;
    });
  }

  function menuAkun() {
    const p = A.profil;
    UI.modal({
      judul: 'Akun Saya',
      isi: '<dl class="detail"><dt>Nama</dt><dd>' + UI.esc(p.nama) + '</dd><dt>Email</dt><dd>' + UI.esc(p.email) + '</dd><dt>Peran</dt><dd>' + UI.esc(p.label_peran) +
        (p.unit_id ? ' · ' + UI.esc(A.namaUnit(p.unit_id)) : '') + '</dd></dl><p class="muted kecil mt">Sesi berlaku 12 jam. Gunakan "Keluar dari semua perangkat" bila Anda lupa keluar di komputer lain.</p>',
      tombol: [
        { label: 'Keluar dari semua perangkat', kelas: 'btn-bahaya', klik: async function () { await API.kirim('auth.keluarSemua'); await A.keluar(); } },
        { label: 'Tutup' }
      ]
    });
  }

  function setNotif(n) {
    const t = UI.$('#jumlah-notif');
    t.hidden = !n; t.textContent = n > 99 ? '99+' : n;
  }

  async function cekNotif() {
    try { const l = await API.ambil('notif.list'); setNotif(l.filter(function (x) { return !x.dibaca; }).length); } catch (e) { /* abaikan */ }
  }

  async function bukaNotif() {
    const panel = UI.$('#panel-notif');
    if (!panel.hidden) { panel.hidden = true; return; }
    panel.hidden = false;
    panel.innerHTML = '<div class="kosong"><div class="pemutar" style="margin:auto"></div></div>';
    try {
      const list = await API.ambil('notif.list');
      setNotif(list.filter(function (x) { return !x.dibaca; }).length);
      panel.innerHTML = '<div class="kartu-kepala"><h3>Notifikasi</h3><button class="aksi-teks" id="baca-semua">Tandai semua dibaca</button></div>' +
        (list.length ? list.map(function (n) {
          return '<div class="item' + (n.dibaca ? '' : ' baru') + '" data-id="' + n.id + '" data-tautan="' + UI.esc(n.tautan) + '"><b>' + UI.esc(n.judul) + '</b><div>' + UI.esc(n.pesan) + '</div><small>' + UI.esc(n.waktu) + '</small></div>';
        }).join('') : '<div class="kosong">Belum ada notifikasi.</div>');
      UI.$('#baca-semua', panel).addEventListener('click', async function () {
        await API.call('notif.baca', { id: 'semua' }); setNotif(0); panel.hidden = true;
      });
      UI.$$('.item', panel).forEach(function (it) {
        it.addEventListener('click', async function () {
          panel.hidden = true;
          API.call('notif.baca', { id: it.dataset.id }).then(cekNotif).catch(function () {});
          if (it.dataset.tautan) A.ke(it.dataset.tautan);
        });
      });
    } catch (e) { panel.innerHTML = '<div class="kosong">' + UI.esc(e.message) + '</div>'; }
  }

  return A;
})();
