/*
 * app.js — router, kerangka aplikasi, menu per peran, notifikasi.
 */
const App = (function () {
  const Y = ['yayasan'], YU = ['yayasan', 'unit'], YUA = ['yayasan', 'unit', 'asrama'], YA = ['yayasan', 'asrama'];
  const PP = ['yayasan', 'unit', 'panitia'];   // PPDB: yayasan, admin unit jenjang PPDB, panitia

  const MENU = [
    { grup: '', item: [['beranda', 'Beranda', YUA]] },
    { grup: 'Lembaga', item: [['lembaga/unit', 'Unit Pendidikan', YU], ['lembaga/ta', 'Tahun Ajaran', YU]] },
    { grup: 'Rombel', item: [['rombel', 'Daftar Rombel', YU], ['rombel/anggota', 'Anggota Rombel', YU], ['rombel/kenaikan', 'Kenaikan Kelas', YU], ['rombel/kelulusan', 'Kelulusan', YU]] },
    { grup: 'Peserta Didik', item: [['siswa', 'Daftar Siswa', YUA], ['siswa/tambah', 'Tambah Siswa', YU], ['siswa/import', 'Import Excel', YU], ['siswa/mutasi', 'Mutasi', YU]] },
    { grup: 'GTK', item: [['guru', 'Daftar Guru', YU], ['guru/daftarkan', 'Daftarkan Guru', YU], ['guru/import', 'Import Guru', YU]] },
    { grup: 'Asrama', item: [['asrama', 'Gedung & Kamar', YA], ['asrama/penempatan', 'Penempatan Santri', YA]] },
    { grup: 'Isian Mandiri', mandiri: true, item: [['mandiri', 'Antrean Isian', YU], ['mandiri/pengaturan', 'Pengaturan', Y]] },
    { grup: 'PPDB', ppdb: true, item: [['ppdb', 'Dashboard PPDB', PP], ['ppdb/pendaftar', 'Pendaftar', PP], ['ppdb/pengaturan', 'Pengaturan PPDB', Y]] },
    { grup: 'BAP', item: [['bap/periode', 'Periode BAP', Y], ['bap', { yayasan: 'Verval BAP', unit: 'BAP Unit Saya' }, YU]] },
    { grup: 'Pengaturan', item: [['pengaturan/pengguna', 'Pengguna', Y], ['pengaturan/identitas', 'Identitas & Kop', Y], ['pengaturan/wilayah', 'Wilayah Default', Y], ['pengaturan/log', 'Log Aktivitas', YU]] }
  ];

  const halaman = {};
  let renderKe = 0;

  const A = {
    boot: null, profil: null,
    state: { ta_id: '', unit_id: '' },
    Y: Y, YU: YU, YUA: YUA, YA: YA, PP: PP,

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
    /** Boot dari lapisan Data: 0 panggilan bila baru saja dibawa pulang oleh simpan/login. */
    segarkanBoot: async function () { A.terapkanBoot(await API.ambil('boot')); },
    segarkanKelas: function () { return A.segarkanBoot(); },

    terapkanBoot: function (b) {
      if (!b) return;
      const lama = A.boot;
      A.boot = b; A.profil = b.profil;
      Data.uid = b.profil.email;
      try { sessionStorage.setItem('boot_' + b.profil.email, JSON.stringify(b)); } catch (e) { /* abaikan */ }
      if (b.profil_guru) Data.isi('profil.get', {}, b.profil_guru);
      try { localStorage.setItem('bi_logo', b.logo || ''); localStorage.setItem('bi_yys', b.pengaturan.NAMA_YAYASAN || ''); } catch (e) { /* abaikan */ }
      if (!A.state.ta_id || !(b.ta || []).some(function (t) { return t.ta_id === A.state.ta_id; })) A.state.ta_id = b.pengaturan.TA_AKTIF;
      if (A.peran() === 'unit') A.state.unit_id = A.profil.unit_id;
      if (!UI.$('#layar-app').hidden || lama) bangunKerangka();
      setNotif(b.notif_baru);
    },

    /** Setelah TULIS: bila boot ikut dibawa pulang, terapkan tanpa panggilan tambahan. */
    bootDariCache: function () {
      const b = Data.lihat('boot', {});
      if (b && b !== A.boot) A.terapkanBoot(b);
    },

    /** Data halaman yang sedang dibuka (dipakai _sesudah & prefetch). */
    muatSaatIni: function () {
      const r = ruteDari(location.hash);
      return r.h && r.h.muat ? r.h.muat(r.param) : [];
    },

    // ---------- Alur utama ----------
    mulai: async function () {
      window.addEventListener('hashchange', function () { A.rute(); });
      ikatTopbar();
      ikatPrefetchNiat();
      if (!API.urlSiap()) {
        return A.keMasuk('Aplikasi belum dikonfigurasi. ' + API.cekUrl(), 'galat', true);
      }
      if (!API.adaSesi()) return A.keMasuk();
      // F5 tanpa menunggu: gambar dari boot & cache tersimpan, lalu segarkan diam-diam
      const email = API.profilTersimpan().email || '';
      Data.uid = email;
      let bootLama = null;
      try { bootLama = JSON.parse(sessionStorage.getItem('boot_' + email) || 'null'); } catch (e) { bootLama = null; }
      if (bootLama && bootLama.profil && bootLama.profil.email === email) {
        Data.pulihkanSesi();
        if (!Data.lihat('boot', {})) Data.isi('boot', {}, bootLama);
        tampilkanApp(bootLama);
        API.ambil('boot').catch(function () { });          // basi → disegarkan di latar; berubah → segarkanDiam()
        return;
      }
      await A.muatBoot();
    },

    keMasuk: async function (pesan, jenis, tanpaTombol) {
      A.boot = null; A.profil = null;
      hentikanPolling();
      document.body.classList.remove('mode-guru');
      UI.$('#layar-muat').hidden = true;
      UI.$('#layar-app').hidden = true;
      UI.$('#layar-masuk').hidden = false;
      UI.$('#modal-wadah').innerHTML = '';
      tampilPesanMasuk(pesan, jenis || 'galat');
      identitasMasuk();
      if (tanpaTombol) return;
      API.hangatkan('masuk');                              // bangunkan server selagi pengguna memilih akun
      const elTombol = UI.$('#tombol-google');
      elTombol.innerHTML = '<div class="pemutar"></div>';
      try {
        const cfg = await API.siapkanTombolGoogle(elTombol, function () { tampilPesanMasuk('Berhasil masuk, memuat data…', 'info'); A.muatBoot(); },
          function (e) { tampilPesanMasuk(e.message, 'galat'); }, [['dashboard.get', { ta_id: '', unit_id: '' }]]);
        if (cfg.namaYayasan) { UI.$('#masuk-yayasan').textContent = cfg.namaYayasan; UI.$('#masuk-kaki').textContent = '© ' + new Date().getFullYear() + ' ' + cfg.namaYayasan; }
        if (cfg.versi) UI.$('#masuk-versi').textContent = 'Versi ' + cfg.versi;
      } catch (e) {
        elTombol.innerHTML = '';
        tampilPesanMasuk(e.message, 'galat');
      }
    },

    muatBoot: async function () {
      UI.$('#layar-masuk').hidden = true;
      UI.$('#layar-muat').hidden = false;
      let b;
      try { b = await API.ambil('boot'); }
      catch (e) { if (e.kode !== 'AUTH') A.keMasuk(e.message, 'galat'); return; }
      tampilkanApp(b);
    },

    keluar: async function () {
      await API.keluar();
      history.replaceState(null, '', location.pathname);
      A.keMasuk('Anda sudah keluar.', 'info');
    },

    /**
     * Router. diam=true: penyegaran latar (tanpa skeleton, posisi gulir & filter tetap).
     * Semua data halaman (h.muat) dikirim bersamaan → digabung jadi 1 'batch'.
     * Halaman dirakit di elemen terpisah lalu ditukar sekali; skeleton hanya bila > 90 ms.
     */
    rute: async function (diam) {
      if (!A.boot) return;
      const r = ruteDari(location.hash);
      let h = r.h;
      if (!h || (h.peran && h.peran.indexOf(A.peran()) < 0)) {
        if (r.hash !== r.bawaan) { location.hash = '#/' + r.bawaan; return; }
        h = null;
      }
      const konten = UI.$('#konten');
      if (!diam) {
        simpanFilter(halamanAktif, konten);
        tandaiMenu(r.kunci);
        UI.$('#sidebar').classList.remove('buka'); UI.$('#tirai').hidden = true;
        UI.$('#panel-notif').hidden = true;
      }
      const filterDiam = diam ? bacaFilter(konten) : null;
      const gulir = window.scrollY;
      const ke = ++renderKe;
      halamanAktif = r.kunci;
      if (!h) { konten.innerHTML = '<div class="kartu"><div class="kosong">Halaman tidak tersedia untuk peran Anda.</div></div>'; return; }
      UI.$('#judul-hal').textContent = typeof h.judul === 'function' ? h.judul() : h.judul;
      document.title = UI.$('#judul-hal').textContent + ' — SINAYA';
      Data.mulaiHalaman();
      (h.muat ? h.muat(r.param) : []).forEach(function (x) { API.ambil(x[0], x[1]).catch(function () { }); });
      const wadah = document.createElement('div');
      wadah.className = 'isi-hal';
      const kerangka = diam ? null : setTimeout(function () { if (ke === renderKe) UI.skeleton(konten); }, 90);
      try {
        await h.render(wadah, r.param, { aktif: function () { return ke === renderKe; } });
        clearTimeout(kerangka);
        if (ke !== renderKe) return;
        konten.replaceChildren(wadah);
        terapkanFilter(konten, diam ? filterDiam : filterTersimpan[r.kunci]);
        window.scrollTo(0, diam ? gulir : 0);
      } catch (e) {
        clearTimeout(kerangka);
        if (ke !== renderKe || e.kode === 'AUTH') return;
        if (diam) return;
        konten.innerHTML = '<div class="kartu"><div class="kartu-isi"><div class="peringatan merah">' + UI.esc(e.message) + '</div>' +
          '<button class="btn" onclick="App.rute()">Coba lagi</button></div></div>';
      }
    },

    /** Dipanggil lapisan Data bila penyegaran latar membawa data berbeda untuk halaman ini. */
    segarkanDiam: function () {
      clearTimeout(tundaDiam);
      tundaDiam = setTimeout(function () {
        if (!A.boot) return;
        const b = Data.lihat('boot', {});
        if (b && Data.hash(b) !== Data.hash(A.boot)) A.terapkanBoot(b);
        const r = ruteDari(location.hash);
        if (!r.h || r.h.diam === false) return;                                  // halaman formulir: jangan diganggu
        if (UI.$('#modal-wadah').children.length) return;                       // ada jendela terbuka
        const fokus = document.activeElement;
        if (fokus && fokus.closest && fokus.closest('#konten') && /INPUT|TEXTAREA/.test(fokus.tagName) && fokus.type !== 'search') return;
        A.rute(true);
      }, 120);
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

  let halamanAktif = '';
  let tundaDiam = null;
  const filterTersimpan = {};

  function ruteDari(hashMentah) {
    const bawaan = A.peran() === 'guru' ? 'profil' : A.peran() === 'musyrif' ? 'kamar-saya' : A.peran() === 'panitia' ? 'ppdb' : 'beranda';
    const hash = String(hashMentah || '').replace(/^#\/?/, '') || bawaan;
    const bag = hash.split('/');
    let kunci = bag[0], param = bag.slice(1);
    if (bag.length > 1 && halaman[bag[0] + '/' + bag[1]]) { kunci = bag[0] + '/' + bag[1]; param = bag.slice(2); }
    param = param.map(function (x) { return String(x).split('?')[0]; });
    return { hash: hash, bawaan: bawaan, kunci: kunci, param: param, h: halaman[kunci] || null };
  }

  /** Nilai filter (kolom di .saring) dibaca/dikembalikan agar kembali ke menu & penyegaran latar tidak mereset filter. */
  function bacaFilter(konten) {
    return UI.$$('.saring [id]', konten).map(function (i) { return [i.id, i.type === 'checkbox' ? i.checked : i.value]; });
  }
  function simpanFilter(kunci, konten) { if (kunci) filterTersimpan[kunci] = bacaFilter(konten); }
  function terapkanFilter(konten, daftar) {
    (daftar || []).forEach(function (x) {
      const i = UI.$('#' + x[0], konten);
      if (!i) return;
      const sekarang = i.type === 'checkbox' ? i.checked : i.value;
      if (sekarang === x[1]) return;
      if (i.type === 'checkbox') i.checked = x[1]; else i.value = x[1];
      i.dispatchEvent(new Event('change', { bubbles: true }));
      i.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  function tampilkanApp(b) {
    A.state.ta_id = '';
    A.terapkanBoot(b);
    A.state.unit_id = A.peran() === 'unit' ? A.profil.unit_id : (A.state.unit_id || '');
    bangunKerangka();
    UI.$('#layar-masuk').hidden = true;
    UI.$('#layar-muat').hidden = true;
    UI.$('#layar-app').hidden = false;
    mulaiPolling();
    A.rute();
    prefetchPeran();
  }

  /** Prefetch saat browser senggang: data 5 menu teratas milik peran. */
  function prefetchPeran() {
    const daftar = [];
    UI.$$('#menu a').slice(0, 6).forEach(function (a) {
      const r = ruteDari(a.getAttribute('href'));
      if (r.h && r.h.muat && (!r.h.peran || r.h.peran.indexOf(A.peran()) >= 0)) Array.prototype.push.apply(daftar, r.h.muat([]));
    });
    Data.prefetch(daftar);
  }

  /** Prefetch niat: kursor masuk / jari menyentuh / fokus pada tautan menu → ambil segera. */
  function ikatPrefetchNiat() {
    const terakhir = {};
    ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        if (!A.boot) return;
        const a = e.target.closest && e.target.closest('a[href^="#/"]');
        if (!a) return;
        const href = a.getAttribute('href');
        if (Date.now() - (terakhir[href] || 0) < 30000) return;
        terakhir[href] = Date.now();
        const r = ruteDari(href);
        if (r.h && r.h.muat && (!r.h.peran || r.h.peran.indexOf(A.peran()) >= 0)) Data.prefetch(r.h.muat(r.param), true);
      }, { passive: true });
    });
  }

  // ---------- Polling adaptif: hanya saat tab terlihat; 60 dtk aktif, 180 dtk bila diam > 2 menit ----------
  let pollTimer = null, aktifTerakhir = Date.now();
  ['mousemove', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { document.addEventListener(ev, function () { aktifTerakhir = Date.now(); }, { passive: true }); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && A.boot) { cekNotif(); jadwalPolling(); } });
  function jadwalPolling() {
    clearTimeout(pollTimer);
    if (!A.boot) return;
    pollTimer = setTimeout(function () {
      if (document.visibilityState === 'visible') cekNotif();
      jadwalPolling();
    }, Date.now() - aktifTerakhir > 120000 ? 180000 : 60000);
  }
  function mulaiPolling() { jadwalPolling(); }
  function hentikanPolling() { clearTimeout(pollTimer); pollTimer = null; }

  /** Logo & nama yayasan dari kunjungan sebelumnya → tampil seketika tanpa menunggu server. */
  function identitasMasuk() {
    let yys = '';
    try { yys = localStorage.getItem('bi_yys') || ''; } catch (e) { /* abaikan */ }
    if (yys) UI.$('#masuk-yayasan').textContent = yys;
    UI.$('#masuk-kaki').textContent = '© ' + new Date().getFullYear() + ' ' + (yys || 'Yayasan Pondok Pesantren An-Nur Tebing Suluh');
  }

  function tampilPesanMasuk(pesan, jenis) {
    const p = UI.$('#pesan-masuk');
    p.hidden = !pesan;
    p.className = 'pesan-masuk ' + (jenis || 'galat');
    p.textContent = pesan || '';
  }

  /** Menu "Pindah aplikasi": SINAYA, SITARA, SIDAYA. Alamat diisi admin di Pengaturan → Identitas. */
  const APLIKASI = [
    ['SINAYA', 'Sistem Induk Data Yayasan', '', 'img/sinaya-96.png'],
    ['SITARA', 'Administrasi keuangan & kesantrian', 'URL_SITARA', '', 'ST', 'oranye'],
    ['SIDAYA', 'Dana & anggaran yayasan', 'URL_SIDAYA', '', 'SD', 'hijau']
  ];
  function bangunPindahAplikasi() {
    const pg = (A.boot && A.boot.pengaturan) || {};
    const ada = APLIKASI.filter(function (a) { return a[2] && /^https:\/\//.test(pg[a[2]] || ''); });
    UI.$('#tombol-aplikasi').hidden = !ada.length;
    if (!ada.length) { UI.$('#panel-aplikasi').hidden = true; return; }
    UI.$('#panel-aplikasi').innerHTML = '<div class="pa-judul">Pindah aplikasi</div>' + APLIKASI.map(function (a) {
      const ini = !a[2], url = ini ? '' : (pg[a[2]] || '');
      if (!ini && !/^https:\/\//.test(url)) return '';
      const ikon = a[3] ? '<img src="' + a[3] + '" alt="">' : '<span class="pa-inisial ' + a[5] + '">' + a[4] + '</span>';
      const isi = ikon + '<span><b>' + a[0] + '</b><small>' + a[1] + (ini ? ' · sedang dibuka' : '') + '</small></span>';
      return ini ? '<div class="pa-item ini">' + isi + '</div>'
        : '<a class="pa-item" href="' + UI.esc(url) + '" target="_blank" rel="noopener">' + isi + '</a>';
    }).join('') + '<div class="pa-kaki">Masuk otomatis memakai akun Google yang sama, bila akun Anda terdaftar di aplikasi itu.</div>';
  }

  function bangunKerangka() {
    const b = A.boot, p = A.profil;
    bangunPindahAplikasi();
    document.body.classList.toggle('mode-guru', p.peran === 'guru' || p.peran === 'musyrif');
    UI.$('#nama-pengguna').textContent = p.nama;
    UI.$('#peran-pengguna').textContent = p.label_peran + (p.unit_id ? ' · ' + A.namaUnit(p.unit_id) : '');
    UI.$('#merek-yayasan').textContent = b.pengaturan.NAMA_YAYASAN || 'Yayasan An-Nur';
    // Menu
    let h = '';
    MENU.forEach(function (g) {
      if (g.ppdb && !(b.ppdb_jenjang || []).length) return;
      if (g.mandiri && p.peran !== 'yayasan' && !(b.mandiri_units || []).length) return;   // unit tanpa input mandiri        // modul PPDB belum dipasang / unit ini bukan jenjang PPDB
      const item = g.item.filter(function (i) { return i[2].indexOf(p.peran) >= 0; });
      if (!item.length) return;
      if (g.grup) h += '<div class="grup">' + g.grup + '</div>';
      item.forEach(function (i) {
        const label = typeof i[1] === 'object' ? i[1][p.peran] : i[1];
        h += '<a href="#/' + i[0] + '" data-menu="' + i[0] + '">' + label + '</a>';
      });
    });
    UI.$('#menu').innerHTML = h;
    bangunNavBawah();
    if (window.CariCepat) CariCepat.siapkan(p.peran);
    aturTombolPasang();
    isiKonteks();
    tandaiMenu(halamanAktif);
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
    const tanpa = p.peran === 'asrama' || p.peran === 'panitia';
    UI.$('.pilih-konteks').style.display = tanpa ? 'none' : '';
    document.body.classList.toggle('tanpa-konteks', tanpa);
  }

  function tandaiMenu(kunci) {
    UI.$$('#menu a').forEach(function (a) { a.classList.toggle('aktif', a.dataset.menu === kunci); });
    tandaiNavBawah(kunci);
  }

  // ---------- Menu bawah (layar HP) ----------
  const IKON = {
    beranda: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    siswa: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.6c2.3.3 3.9 2 4.5 4.9"/>',
    rombel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
    guru: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20c.9-4 3.7-6 7-6s6.1 2 7 6"/><path d="M9.5 14.5L12 17l2.5-2.5"/>',
    kamar: '<path d="M3 18V8M3 14h18v4M21 18v-6a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
    penempatan: '<path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16"/><path d="M9 21v-5h6v5M9 8h.01M15 8h.01M9 12h.01M15 12h.01"/>',
    ppdb: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M12 18v-6M9 15h6"/>',
    pendaftar: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
    lainnya: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'
  };
  const NAV_BAWAH = {
    yayasan: [['beranda', 'Beranda', 'beranda'], ['siswa', 'Siswa', 'siswa'], ['rombel', 'Rombel', 'rombel'], ['guru', 'GTK', 'guru']],
    unit: [['beranda', 'Beranda', 'beranda'], ['siswa', 'Siswa', 'siswa'], ['rombel', 'Rombel', 'rombel'], ['guru', 'GTK', 'guru']],
    panitia: [['ppdb', 'PPDB', 'ppdb'], ['ppdb/pendaftar', 'Pendaftar', 'pendaftar']],
    asrama: [['beranda', 'Beranda', 'beranda'], ['siswa', 'Siswa', 'siswa'], ['asrama', 'Kamar', 'kamar'], ['asrama/penempatan', 'Penempatan', 'penempatan']]
  };
  function bangunNavBawah() {
    const nav = UI.$('#nav-bawah'), daftar = NAV_BAWAH[A.peran()];
    document.body.classList.toggle('ada-nav-bawah', !!daftar);
    if (!daftar) { nav.hidden = true; nav.innerHTML = ''; return; }
    const ikon = function (n) { return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IKON[n] + '</svg>'; };
    nav.innerHTML = daftar.map(function (d) {
      return '<a href="#/' + d[0] + '" data-nav="' + d[0] + '">' + ikon(d[2]) + '<span>' + d[1] + '</span></a>';
    }).join('') + '<button type="button" data-nav="lainnya" id="nav-lainnya">' + ikon('lainnya') + '<span>Lainnya</span></button>';
    nav.hidden = false;
    UI.$('#nav-lainnya').addEventListener('click', function () { UI.$('#sidebar').classList.add('buka'); UI.$('#tirai').hidden = false; });
    tandaiNavBawah(halamanAktif);
  }
  function tandaiNavBawah(kunci) {
    const nav = UI.$('#nav-bawah');
    if (!nav || nav.hidden) return;
    const k = String(kunci || '');
    // Cocokkan halaman ke tombol: 'siswa/detail/..' → Siswa; 'asrama/penempatan' → Penempatan; sisanya → Lainnya.
    let cocok = '';
    UI.$$('a[data-nav]', nav).forEach(function (a) {
      const n = a.dataset.nav;
      if ((k === n || k.indexOf(n + '/') === 0) && n.length > cocok.length) cocok = n;
    });
    if (cocok === 'siswa' && /^siswa\/(import|mutasi)/.test(k)) cocok = '';
    UI.$$('[data-nav]', nav).forEach(function (a) { a.classList.toggle('aktif', a.dataset.nav === (cocok || 'lainnya')); });
  }

  // ---------- Pasang sebagai aplikasi (PWA) ----------
  let tawaranPasang = null;
  const terpasang = function () {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  };
  const iPhone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function aturTombolPasang() {
    const bisa = !terpasang() && !!(tawaranPasang || iPhone);
    const b = UI.$('#tombol-pasang'), ba = UI.$('#tombol-pasang-atas');
    if (b) b.hidden = !bisa;
    // Guru & musyrif tidak punya menu samping → tombol pasang di bilah atas.
    if (ba) ba.hidden = !bisa || !document.body.classList.contains('mode-guru');
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); tawaranPasang = e; aturTombolPasang(); });
  window.addEventListener('appinstalled', function () { tawaranPasang = null; aturTombolPasang(); UI.toast && UI.toast('SINAYA terpasang di layar utama.'); });
  function pasangAplikasi() {
    UI.$('#sidebar').classList.remove('buka'); UI.$('#tirai').hidden = true;
    if (tawaranPasang) {
      tawaranPasang.prompt();
      tawaranPasang.userChoice.finally(function () { tawaranPasang = null; aturTombolPasang(); });
      return;
    }
    UI.modal({
      judul: 'Pasang SINAYA di iPhone',
      isi: '<ol class="langkah-pasang">' +
        '<li>Buka halaman ini di <b>Safari</b>.</li>' +
        '<li>Ketuk tombol <b>Bagikan</b> <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-3px"><path d="M12 3v13"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg> di bawah layar.</li>' +
        '<li>Pilih <b>Tambahkan ke Layar Utama</b>, lalu ketuk <b>Tambah</b>.</li></ol>' +
        '<p class="muted kecil">Setelah itu buka SINAYA dari ikon hijau di layar utama — tampil penuh seperti aplikasi.</p>'
    });
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* tetap jalan tanpa PWA */ }); });
  }

  function ikatTopbar() {
    UI.$('#tombol-burger').addEventListener('click', function () { UI.$('#sidebar').classList.add('buka'); UI.$('#tirai').hidden = false; });
    UI.$('#tirai').addEventListener('click', function () { UI.$('#sidebar').classList.remove('buka'); UI.$('#tirai').hidden = true; });
    UI.$('#tombol-keluar').addEventListener('click', A.keluar);
    UI.$('#tombol-pasang').addEventListener('click', pasangAplikasi);
    UI.$('#tombol-pasang-atas').addEventListener('click', pasangAplikasi);
    UI.$('#pilih-ta').addEventListener('change', function (e) { A.state.ta_id = e.target.value; A.rute(); });
    UI.$('#pilih-unit').addEventListener('change', function (e) { A.state.unit_id = e.target.value; A.rute(); });
    UI.$('#tombol-notif').addEventListener('click', bukaNotif);
    UI.$('#tombol-aplikasi').addEventListener('click', function () { const p = UI.$('#panel-aplikasi'); p.hidden = !p.hidden; UI.$('#panel-notif').hidden = true; });
    UI.$('.pengguna').style.cursor = 'pointer';
    UI.$('.pengguna').addEventListener('click', menuAkun);
    document.addEventListener('click', function (e) {
      const panel = UI.$('#panel-notif');
      if (!panel.hidden && !e.target.closest('#panel-notif') && !e.target.closest('#tombol-notif')) panel.hidden = true;
      const pa = UI.$('#panel-aplikasi');
      if (!pa.hidden && !e.target.closest('#panel-aplikasi') && !e.target.closest('#tombol-aplikasi')) pa.hidden = true;
    });
  }

  function menuAkun() {
    const p = A.profil;
    UI.modal({
      judul: 'Akun Saya',
      isi: '<dl class="detail"><dt>Nama</dt><dd>' + UI.esc(p.nama) + '</dd><dt>Email</dt><dd>' + UI.esc(p.email) + '</dd><dt>Peran</dt><dd>' + UI.esc(p.label_peran) +
        (p.unit_id ? ' · ' + UI.esc(A.namaUnit(p.unit_id)) : '') + '</dd></dl><p class="muted kecil mt">Sesi berlaku 12 jam. Gunakan "Keluar dari semua perangkat" bila Anda lupa keluar di komputer lain.</p>',
      tombol: [
        { label: 'Keluar dari semua perangkat', kelas: 'btn-bahaya', klik: async function () { await API.kirim('auth.keluarSemua', {}, { sesudah: [] }); await A.keluar(); } },
        { label: 'Tutup' }
      ]
    });
  }

  function setNotif(n) {
    const t = UI.$('#jumlah-notif');
    t.hidden = !n; t.textContent = n > 99 ? '99+' : n;
  }

  async function cekNotif() {
    try { const l = (await API.call('notif.list', {}, { diam: true })).data; setNotif(l.filter(function (x) { return !x.dibaca; }).length); } catch (e) { /* abaikan */ }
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

  A.pindahAplikasi = bangunPindahAplikasi;
  return A;
})();
