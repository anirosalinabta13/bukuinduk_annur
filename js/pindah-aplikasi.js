/*
 * pindah-aplikasi.js — tombol "Pindah aplikasi" untuk SITARA dan SIDAYA.
 * (SINAYA sudah punya sendiri; alamatnya diatur di Pengaturan → Identitas.)
 *
 * Pasang:
 *   1. Simpan berkas ini di folder js/ frontend SITARA / SIDAYA.
 *   2. Di index.html, sebelum </body>:
 *        <script src="js/pindah-aplikasi.js"></script>
 *   3. Di bilah atas, tempat tombol akan muncul (mis. di sebelah lonceng notifikasi):
 *        <span id="pindah-aplikasi"></span>
 *   4. Isi alamat di DAFTAR_APLIKASI di bawah, dan setel INI ke nama aplikasi ini.
 *
 * Alamat di sini adalah alamat halaman publik (GitHub Pages / Vercel), bukan rahasia.
 * Jangan isi URL /exec Apps Script, kunci, atau token apa pun di berkas ini.
 */
(function () {
  const INI = 'SITARA';            // ← ganti 'SIDAYA' saat dipasang di SIDAYA
  const DAFTAR_APLIKASI = [
    { nama: 'SINAYA', ket: 'Sistem Induk Data Yayasan',          url: 'https://sinaya.vercel.app/', inisial: 'SN', warna: '#15803D' },
    { nama: 'SITARA', ket: 'Administrasi keuangan & kesantrian', url: 'https://sitara-id.vercel.app/', inisial: 'ST', warna: '#F97316' },
    { nama: 'SIDAYA', ket: 'Dana & anggaran yayasan',            url: 'https://sidaya-id.vercel.app/', inisial: 'SD', warna: '#0F172A' }
  ];

  const css = '' +
    '.pa-tombol{width:38px;height:38px;border:1px solid #E2E8F0;border-radius:8px;background:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:#475569}' +
    '.pa-tombol:hover{background:#F1F5F9}' +
    '.pa-panel{position:fixed;top:60px;right:12px;width:300px;max-width:calc(100vw - 24px);background:#fff;border:1px solid #E2E8F0;border-radius:8px;box-shadow:0 10px 30px rgba(15,23,42,.15);z-index:9999;padding:6px 0;font:13px/1.35 Inter,system-ui,sans-serif;color:#0F172A}' +
    '.pa-panel[hidden]{display:none}' +
    '.pa-judul{padding:8px 14px 6px;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#94A3B8}' +
    '.pa-item{display:flex;align-items:center;gap:12px;padding:10px 14px;color:inherit;text-decoration:none}' +
    'a.pa-item:hover,.pa-item.ini{background:#F1F5F9}' +
    '.pa-ink{width:34px;height:34px;border-radius:8px;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:12px}' +
    '.pa-item small{display:block;color:#475569;font-size:11.5px;margin-top:1px}' +
    '.pa-kaki{padding:8px 14px 6px;font-size:11.5px;color:#94A3B8;border-top:1px solid #E2E8F0;margin-top:4px}';

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function pasang() {
    const wadah = document.getElementById('pindah-aplikasi');
    if (!wadah || wadah.dataset.siap) return;
    wadah.dataset.siap = '1';
    const gaya = document.createElement('style'); gaya.textContent = css; document.head.appendChild(gaya);
    wadah.innerHTML = '<button type="button" class="pa-tombol" aria-label="Pindah aplikasi" title="Pindah aplikasi">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="5" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="19" r="2"/></svg></button>';
    const panel = document.createElement('div');
    panel.className = 'pa-panel'; panel.hidden = true;
    panel.innerHTML = '<div class="pa-judul">Pindah aplikasi</div>' + DAFTAR_APLIKASI.map(function (a) {
      const ini = a.nama === INI;
      if (!ini && !/^https:\/\/[^\s"'<>]+$/.test(a.url)) return '';
      const isi = '<span class="pa-ink" style="background:' + esc(a.warna) + '">' + esc(a.inisial) + '</span><span><b>' + esc(a.nama) + '</b><small>' + esc(a.ket) + (ini ? ' \u00b7 sedang dibuka' : '') + '</small></span>';
      return ini ? '<div class="pa-item ini">' + isi + '</div>' : '<a class="pa-item" href="' + esc(a.url) + '" target="_blank" rel="noopener">' + isi + '</a>';
    }).join('') + '<div class="pa-kaki">Masuk otomatis memakai akun Google yang sama, bila akun Anda terdaftar di aplikasi itu.</div>';
    document.body.appendChild(panel);
    wadah.firstChild.addEventListener('click', function (e) { e.stopPropagation(); panel.hidden = !panel.hidden; });
    document.addEventListener('click', function (e) { if (!panel.hidden && !panel.contains(e.target)) panel.hidden = true; });
  }

  // Bilah atas sering baru dibuat setelah login → pasang begitu wadahnya muncul.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
  new MutationObserver(pasang).observe(document.documentElement, { childList: true, subtree: true });
})();
