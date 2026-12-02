/*
 * api.js — komunikasi ke Apps Script (fetch JSON), sesi, & login Google.
 * Semua permintaan memakai POST + Content-Type text/plain (tanpa CORS preflight).
 * Token sesi dikirim di body, bukan di URL.
 */
const API = (function () {
  const KUNCI_TOKEN = 'bi_token';
  const KUNCI_PROFIL = 'bi_profil';
  let token = localStorage.getItem(KUNCI_TOKEN) || '';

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

  async function call(action, data, opsi) {
    opsi = opsi || {};
    if (!urlSiap()) throw new Error(cekUrl());
    let res;
    try {
      res = await fetch(gasUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: action, token: token, data: data || {} }),
        redirect: 'follow'
      });
    } catch (e) {
      throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    }
    let json;
    try { json = await res.json(); }
    catch (e) { throw new Error('Respons server tidak dapat dibaca. Pastikan Web App sudah di-deploy dengan akses "Anyone".'); }
    if (!json.success) {
      if (json.code === 'AUTH' && !opsi.tanpaKeluar) {
        hapusSesi();
        if (typeof App !== 'undefined') App.keMasuk(json.message);
      }
      const err = new Error(json.message || 'Terjadi kesalahan.');
      err.kode = json.code;
      throw err;
    }
    return { data: json.data, message: json.message || '' };
  }

  /** Ambil data saja. */
  async function ambil(action, data) { return (await call(action, data)).data; }

  /** Kirim perubahan: tampilkan toast pesan sukses dari server. */
  async function kirim(action, data) {
    const r = await call(action, data);
    if (r.message && typeof UI !== 'undefined') UI.toast(r.message, 'sukses');
    return r.data;
  }

  function simpanSesi(t, profil) {
    token = t;
    localStorage.setItem(KUNCI_TOKEN, t);
    localStorage.setItem(KUNCI_PROFIL, JSON.stringify(profil || {}));
  }
  function hapusSesi() {
    token = '';
    localStorage.removeItem(KUNCI_TOKEN);
    localStorage.removeItem(KUNCI_PROFIL);
  }
  function adaSesi() { return !!token; }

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

  async function siapkanTombolGoogle(elTombol, onBerhasil, onGagal) {
    const cfg = await ambil('auth.config');
    if (!cfg.clientId) throw new Error('Google Client ID belum diatur oleh admin. Jalankan setGoogleClientId() di editor Apps Script.');
    await tungguGoogle();
    google.accounts.id.initialize({
      client_id: cfg.clientId,
      auto_select: false,
      cancel_on_tap_outside: true,
      callback: async function (resp) {
        try {
          const r = await ambil('auth.login', { credential: resp.credential });
          simpanSesi(r.token, r.profil);
          onBerhasil(r.profil);
        } catch (e) { onGagal(e); }
      }
    });
    elTombol.innerHTML = '';
    google.accounts.id.renderButton(elTombol, { theme: 'filled_blue', size: 'large', text: 'signin_with', shape: 'rectangular', locale: 'id', width: 280 });
    return cfg;
  }

  async function keluar() {
    try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) { /* abaikan */ }
    hapusSesi();
  }

  return { call: call, ambil: ambil, kirim: kirim, adaSesi: adaSesi, hapusSesi: hapusSesi, urlSiap: urlSiap, cekUrl: cekUrl, siapkanTombolGoogle: siapkanTombolGoogle, keluar: keluar };
})();
