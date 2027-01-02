/*
 * sw.js — service worker SINAYA (aplikasi terpasang / PWA).
 * - Hanya berkas tampilan (HTML, CSS, JS, gambar) dari situs ini yang disimpan.
 * - Data dari Apps Script, login Google, dan situs lain TIDAK pernah disimpan di sini.
 * - Selalu coba ambil versi terbaru dari internet dulu; salinan simpanan hanya dipakai
 *   bila sedang tidak ada sinyal. Jadi setiap pembaruan (git push) langsung sampai.
 */
const VERSI = 'sinaya-v10';
const KERANGKA = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/config.js', 'js/api.js', 'js/ui.js', 'js/app.js', 'js/hal-beranda.js', 'js/hal-lembaga.js', 'js/hal-rombel.js',
  'js/hal-siswa.js', 'js/hal-guru.js', 'js/hal-asrama.js', 'js/hal-bap.js', 'js/hal-pengaturan.js', 'js/hal-musyrif.js', 'js/hal-ppdb.js', 'js/hal-mandiri.js', 'mandiri.html', 'js/mandiri.js', 'js/cari.js', 'ppdb.html', 'js/ppdb.js',
  'img/sinaya-96.png', 'img/sinaya-192.png', 'img/sinaya-logo.png', 'img/favicon-32.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) {
    return Promise.all(KERANGKA.map(function (u) { return c.add(u).catch(function () { /* lewati yang gagal */ }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSI; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  const r = e.request;
  if (r.method !== 'GET') return;                                   // POST ke Apps Script: lewat langsung
  const url = new URL(r.url);
  if (url.origin !== self.location.origin) return;                  // Google, CDN, dll: lewat langsung
  e.respondWith(
    fetch(r).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        const salin = res.clone();
        caches.open(VERSI).then(function (c) { c.put(r, salin); });
      }
      return res;
    }).catch(function () {
      return caches.match(r, { ignoreSearch: true }).then(function (m) {
        return m || (r.mode === 'navigate' ? caches.match('index.html') : Response.error());
      });
    })
  );
});
