/*
 * api.js — komunikasi ke Apps Script, sesi, login Google, dan lapisan data (standar gas-scale-turbo2).
 *
 *  API.call   : satu POST text/plain (tanpa preflight CORS), token di body, batas waktu,
 *               ulang otomatis untuk BACA & SERVER_BUSY (aksi TULIS tidak pernah diulang saat jaringan putus).
 *  API.ambil  : BACA. Aksi yang bisa di-cache lewat Data (SWR 30 dtk + dedupe + digabung jadi 1 'batch').
 *  API.kirim  : TULIS. Otomatis membawa pulang data halaman aktif (_sesudah) → layar terbarui tanpa panggilan kedua.
 *  Data       : cache per pengguna di sessionStorage (hilang saat tab ditutup / keluar).
 */
const API = (function () {
  const KUNCI_TOKEN = 'bi_token';
  const KUNCI_PROFIL = 'bi_profil';
  const KUNCI_CFG = 'bi_cfg';
  const KUNCI_KELUAR = 'bi_keluar';   // ditandai saat pengguna menekan Keluar → tidak login otomatis di tab ini
  let token = localStorage.getItem(KUNCI_TOKEN) || '';

  // Aksi BACA: boleh diulang otomatis. CACHE: lewat lapisan Data (SWR + batch).
  const BACA = {};
  const CACHE = {};
  ('auth.config auth.login wilayah.anak siswa.cekDuplikat guru.cari berkas.lihat bap.unduh siswa.cetak import.validasi notif.list').split(' ').forEach(function (a) { BACA[a] = 1; });
  ('boot dashboard.get unit.list ta.list kelas.list kelas.anggota kelas.calon akhir.calon siswa.list siswa.get mutasi.list guru.list guru.get ' +
    'profil.get asrama.data musyrif.kamar bap.periodeList bap.list bap.detail pengguna.list pengaturan.get log.list').split(' ').forEach(function (a) { BACA[a] = 1; CACHE[a] = 1; });
  // Tulis ringan: tidak membuat cache data utama dianggap basi
  const TULIS_RINGAN = { 'notif.baca': 1, 'auth.keluarSemua': 1 };

  /** URL dari config.js, dibersihkan dari spasi/baris baru yang ikut tersalin. */
  function gasUrl() {
    return String((window.APP_CONFIG && window.APP_CONFIG.GAS_URL) || '').replace(/\s+/g, '');
  }

  /** '' bila siap; selain itu alasan yang bisa ditampilkan ke operator. */
  function cekUrl() {
    const u = gasUrl();
    if (!window.APP_CONFIG) return 'File js/config.js tidak termuat (periksa apakah file itu ada di folder js di GitHub).';
    if (!u || u.indexOf('ISI_ID_DEPLOYMENT') >= 0) return 'GAS_URL di js/config.js masih kosong/contoh. Yang terbaca: "' + u + '"';
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(u)) {
      return 'GAS_URL tidak dikenali. Harus diawali https://script.google.com/ dan diakhiri /exec. Yang terbaca: "' + u + '"' +
        (/\/dev$/.test(u) ? ' — ini URL uji (/dev), gunakan URL Aplikasi web dari Deployment (berakhiran /exec).' : '') +
        (/\/edit/.test(u) ? ' — ini alamat editor, bukan URL Aplikasi web.' : '');
    }
    return '';
  }
  function urlSiap() { return !cekUrl(); }

  function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function galat(pesan, kode) { const e = new Error(pesan || 'Terjadi kesalahan.'); e.kode = kode || ''; return e; }

  /** Satu POST mentah + batas waktu + ulang otomatis. Mengembalikan JSON respons apa adanya. */
  async function kirimMentah(req, opsi, coba) {
    const bolehUlang = BACA[req.action] || req.action === 'batch';
    const ctrl = window.AbortController ? new AbortController() : null;
    const batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, opsi.batasMs || (bolehUlang ? 45000 : 120000));
    let json;
    try {
      const res = await fetch(gasUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(req),
        redirect: 'follow',
        signal: ctrl ? ctrl.signal : undefined
      });
      clearTimeout(batas);
      try { json = await res.json(); }
      catch (e) { throw galat('Respons server tidak dapat dibaca. Pastikan Web App sudah di-deploy dengan akses "Anyone".', 'RESPON'); }
    } catch (e) {
      clearTimeout(batas);
      if (e.kode === 'RESPON') throw e;
      if (bolehUlang && coba < 2) { await jeda(600 * (coba + 1)); return kirimMentah(req, opsi, coba + 1); }
      throw galat(e && e.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.', 'JARINGAN');
    }
    if (!json.success && json.code === 'SERVER_BUSY' && coba < 2) { await jeda(700 * (coba + 1)); return kirimMentah(req, opsi, coba + 1); }
    return json;
  }

  function tanganiAuth(json, opsi) {
    if (json && json.code === 'AUTH' && !opsi.tanpaKeluar) {
      hapusSesi();
      if (typeof App !== 'undefined') App.keMasuk(json.message);
    }
  }

  /**
   * Panggilan dasar. opsi: { sesudah:[[aksi,data]…], diam, tanpaKeluar, batasMs }
   * Kembali: { data, message, sesudah }
   */
  async function call(action, data, opsi) {
    opsi = opsi || {};
    if (!urlSiap()) throw galat(cekUrl());
    const payload = Object.assign({}, data || {});
    if (opsi.sesudah && opsi.sesudah.length) payload._sesudah = opsi.sesudah;
    const json = await kirimMentah({ action: action, token: token, data: payload }, opsi, 0);
    if (json.tokenBaru) simpanToken(json.tokenBaru);
    if (typeof json.ms === 'number') API.terakhirMs = json.ms;
    if (json.v) API.versiServer = json.v;
    if (!json.success) { tanganiAuth(json, opsi); throw galat(json.message, json.code); }
    if (!BACA[action] && action !== 'batch' && !TULIS_RINGAN[action]) Data.setelahTulis(opsi.sesudah, json.sesudah);
    return { data: json.data, message: json.message || '', sesudah: json.sesudah || null };
  }

  /** BACA. Aksi yang bisa di-cache lewat Data (SWR); lainnya langsung. opsi.segar = paksa ambil baru. */
  function ambil(action, data, opsi) {
    if (CACHE[action]) return Data.ambil(action, data || {}, opsi);
    return call(action, data, opsi).then(function (r) { return r.data; });
  }

  /** TULIS + toast. Membawa pulang boot + data halaman aktif dalam eksekusi yang sama. */
  async function kirim(action, data, opsi) {
    opsi = opsi || {};
    let sesudah = opsi.sesudah;
    if (sesudah === undefined && typeof App !== 'undefined' && App.muatSaatIni) sesudah = [['boot', {}]].concat(App.muatSaatIni());
    const unik = {}, daftar = (sesudah || []).filter(function (x) { const k = Data.kunci(x[0], x[1]); if (unik[k]) return false; unik[k] = 1; return true; }).slice(0, 6);
    const r = await call(action, data, { sesudah: daftar });
    if (r.message && typeof UI !== 'undefined') UI.toast(r.message, 'sukses');
    if (typeof App !== 'undefined' && App.bootDariCache) App.bootDariCache();
    if (window.CariCepat) CariCepat.lupakan();          // data berubah → hasil cari lama dibuang
    return r.data;
  }

  function simpanToken(t) { token = t; localStorage.setItem(KUNCI_TOKEN, t); }
  function simpanSesi(t, profil) {
    simpanToken(t);
    localStorage.setItem(KUNCI_PROFIL, JSON.stringify(profil || {}));
    Data.uid = (profil && profil.email) || '';
  }
  function hapusSesi() {
    token = '';
    localStorage.removeItem(KUNCI_TOKEN);
    localStorage.removeItem(KUNCI_PROFIL);
    Data.hapusSemua();
  }
  function adaSesi() { return !!token; }
  function profilTersimpan() { try { return JSON.parse(localStorage.getItem(KUNCI_PROFIL) || '{}'); } catch (e) { return {}; } }

  /** Ping ringan (no-cors) agar mesin GAS & cache server bangun selagi pengguna bersiap. Maks. 1×/4 menit. */
  function hangatkan(lingkup) {
    try {
      if (!urlSiap()) return;
      const k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0;
      if (Date.now() - t < 240000) return;
      sessionStorage.setItem(k, String(Date.now()));
      fetch(gasUrl() + '?w=' + encodeURIComponent(lingkup), { mode: 'no-cors' }).catch(function () { });
    } catch (e) { /* abaikan */ }
  }

  // ---------- Login Google (Google Identity Services) ----------
  function tungguGoogle(batas) {
    return new Promise(function (ok, gagal) {
      const mulai = Date.now();
      (function cek() {
        if (window.google && google.accounts && google.accounts.id) return ok();
        if (Date.now() - mulai > (batas || 10000)) return gagal(new Error('Layanan login Google gagal dimuat. Periksa koneksi atau matikan pemblokir iklan.'));
        setTimeout(cek, 150);
      })();
    });
  }

  /** Konfigurasi login disimpan di perangkat → tombol Google tampil tanpa menunggu server. */
  async function ambilConfig() {
    let cfg = null;
    try { cfg = JSON.parse(localStorage.getItem(KUNCI_CFG) || 'null'); } catch (e) { cfg = null; }
    const segar = call('auth.config', {}).then(function (r) { localStorage.setItem(KUNCI_CFG, JSON.stringify(r.data)); return r.data; });
    if (cfg && cfg.clientId) { segar.catch(function () { }); return cfg; }
    return segar;
  }

  /**
   * Login 1 panggilan: auth.login + boot + data beranda dikembalikan sekaligus (_sesudah).
   * sesudahLogin: [[aksi, data]…] dari App (data halaman awal).
   */
  async function siapkanTombolGoogle(elTombol, onBerhasil, onGagal, sesudahLogin) {
    const cfg = await ambilConfig();
    if (!cfg.clientId) throw new Error('Google Client ID belum diatur oleh admin. Jalankan setGoogleClientId() di editor Apps Script.');
    await tungguGoogle();
    let baruKeluar = false;
    try { baruKeluar = sessionStorage.getItem(KUNCI_KELUAR) === '1'; } catch (e) { /* abaikan */ }
    google.accounts.id.initialize({
      client_id: cfg.clientId,
      // Login otomatis: bila browser sudah masuk Gmail yang pernah dipakai di aplikasi ini,
      // Google langsung mengirim identitasnya tanpa klik. Client ID yang sama dipakai SITARA & SIDAYA.
      auto_select: !baruKeluar,
      cancel_on_tap_outside: true,
      use_fedcm_for_prompt: true,
      itp_support: true,
      context: 'signin',
      callback: async function (resp) {
        try {
          try { sessionStorage.removeItem(KUNCI_KELUAR); } catch (e) { /* abaikan */ }
          Data.hapusSemua();
          const minta = [['boot', {}]].concat(sesudahLogin || []);
          const r = await call('auth.login', { credential: resp.credential }, { sesudah: minta });
          simpanSesi(r.data.token, r.data.profil);
          (r.sesudah || []).forEach(function (h, i) { if (h && h.success && minta[i]) Data.isi(minta[i][0], minta[i][1], h.data); });
          onBerhasil(r.data.profil);
        } catch (e) { onGagal(e); }
      }
    });
    elTombol.innerHTML = '';
    google.accounts.id.renderButton(elTombol, { theme: 'filled_blue', size: 'large', text: 'signin_with', shape: 'rectangular', locale: 'id', width: 280 });
    // One Tap: tawaran masuk sekali klik (atau otomatis). Tidak ditampilkan tepat setelah pengguna menekan Keluar.
    if (!baruKeluar) { try { google.accounts.id.prompt(); } catch (e) { /* tombol biasa tetap ada */ } }
    return cfg;
  }

  async function keluar() {
    try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) { /* abaikan */ }
    try { sessionStorage.setItem(KUNCI_KELUAR, '1'); } catch (e) { /* abaikan */ }
    hapusSesi();
  }

  return {
    call: call, ambil: ambil, kirim: kirim, adaSesi: adaSesi, hapusSesi: hapusSesi, urlSiap: urlSiap, cekUrl: cekUrl,
    siapkanTombolGoogle: siapkanTombolGoogle, keluar: keluar, hangatkan: hangatkan, profilTersimpan: profilTersimpan,
    terakhirMs: 0, versiServer: ''
  };
})();

/*
 * Data — cache SWR per pengguna.
 *  - ambil: data dalam cache dikembalikan SEKETIKA; bila > 30 dtk atau ditandai basi, disegarkan di latar.
 *  - setelah TULIS: semua entri wajib diambil baru (kecuali yang baru saja dibawa pulang lewat _sesudah).
 *  - permintaan identik menumpang (dedupe); baca pada tik yang sama digabung jadi 1 'batch' (maks. 10).
 */
const Data = (function () {
  const D = {
    c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000, uid: '',
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },

    ambil: function (a, p, o) {
      o = o || {};
      const k = this.kunci(a, p), e = this.c[k];
      this.dipakai[k] = 1;
      if (e && !o.segar && !e.tulis) {
        if (e.basi || Date.now() - e.t > this.SEGAR) this._jaringan(a, p, k, true);
        return Promise.resolve(e.d);
      }
      return this._jaringan(a, p, k, false);
    },

    isi: function (a, p, d) { this.c[this.kunci(a, p)] = { d: d, t: Date.now(), h: hash(d) }; this.simpanSesi(); },
    lihat: function (a, p) { const e = this.c[this.kunci(a, p)]; return e ? e.d : undefined; },

    _jaringan: function (a, p, k, latar) {
      const self = this, ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      const pr = this._antre(a, p, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;               // hasil latar dari sebelum TULIS: buang
        const lama = self.c[k], h = hash(d);
        self.c[k] = { d: d, t: Date.now(), h: h };
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k] && typeof App !== 'undefined') App.segarkanDiam();
        return d;
      }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
      this.inflight[k] = pr;
      return pr;
    },

    _antre: function (a, p, diam) {
      const self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },

    _kirimAntre: function () {
      const q = this.antre;
      this.antre = null;
      while (q && q.length) {
        const paket = q.splice(0, 10);
        if (paket.length === 1) {
          const j = paket[0];
          API.call(j.a, j.p, { diam: j.diam }).then(function (r) { j.ok(r.data); }, j.gagal);
          continue;
        }
        API.call('batch', { calls: paket.map(function (j) { return { action: j.a, data: j.p }; }) }, { diam: true }).then(function (r) {
          paket.forEach(function (j, i) {
            const h = r.data[i] || {};
            if (h.success) return j.ok(h.data);
            if (h.code === 'AUTH') { API.hapusSesi(); if (typeof App !== 'undefined') App.keMasuk(h.message); }
            const e = new Error(h.message || 'Terjadi kesalahan.'); e.kode = h.code; j.gagal(e);
          });
        }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      }
    },

    /** Dipanggil setelah setiap TULIS. Hasil _sesudah langsung mengisi cache (0 panggilan tambahan). */
    setelahTulis: function (minta, hasil) {
      this.epoch++;
      const c = this.c, self = this;
      Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) {
        const q = minta && minta[i];
        if (r && r.success && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hash(r.data) };
      });
      this.simpanSesi();
    },

    hapusSemua: function () {
      const uid = this.uid;
      this.c = {}; this.inflight = {}; this.epoch++;
      try { if (uid) { sessionStorage.removeItem('swr_' + uid); sessionStorage.removeItem('boot_' + uid); } } catch (e) { /* abaikan */ }
    },

    /** Ambil lebih dulu: saat browser senggang (default) atau segera (niat pengguna). */
    prefetch: function (daftar, segera) {
      const self = this;
      const f = function () {
        (daftar || []).forEach(function (x) {
          const k = self.kunci(x[0], x[1] || {});
          const e = self.c[k];
          if ((!e || e.tulis || Date.now() - e.t > self.SEGAR) && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true);
        });
      };
      if (segera) f();
      else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 });
      else setTimeout(f, 900);
    },

    mulaiHalaman: function () { this.dipakai = {}; },

    /** F5 tidak mulai dari nol: 30 entri terbaru per pengguna di sessionStorage (dipulihkan sebagai basi). */
    simpanSesi: debounce(function () {
      try {
        if (!D.uid) return;
        const o = {};
        Object.keys(D.c).sort(function (a, b) { return D.c[b].t - D.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = D.c[k]; });
        sessionStorage.setItem('swr_' + D.uid, JSON.stringify(o));
      } catch (e) { /* penyimpanan penuh: abaikan */ }
    }, 1200),

    pulihkanSesi: function () {
      try {
        const o = JSON.parse(sessionStorage.getItem('swr_' + this.uid) || '{}');
        const c = this.c;
        Object.keys(o).forEach(function (k) { o[k].basi = true; if (!c[k]) c[k] = o[k]; });
      } catch (e) { /* abaikan */ }
    }
  };

  function hash(d) {
    const s = JSON.stringify(d === undefined ? null : d);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return h;
  }
  function debounce(fn, ms) { let t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }
  D.hash = hash;
  return D;
})();
