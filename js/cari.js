/*
 * cari.js — kotak cari cepat di bilah atas.
 * Ketik minimal 3 huruf → hasil siswa & guru langsung muncul (tanpa tekan Enter).
 * Kecepatan: tunda 150 ms, hasil disimpan per kata kunci, dan bila kata kunci hanya
 * diperpanjang dari hasil yang sudah lengkap, penyaringan dilakukan di HP tanpa ke server.
 * Hak akses tetap diperiksa server (aksi cari.cepat).
 */
window.CariCepat = (function () {
  'use strict';
  const MIN = 3, TUNDA = 150;
  const simpan = {};          // q → hasil server
  const awal = {};            // kata kunci untuk halaman daftar ('Lihat semua')
  let el = {}, siap = false, urutan = 0, pilihan = -1, daftar = [], timer = null, peranAktif = '';

  const esc = function (s) { return UI.esc(s == null ? '' : s); };
  const norm = function (s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); };

  function tebal(teks, q) {
    const t = String(teks || ''), kata = norm(q).split(' ').filter(Boolean);
    if (!kata.length) return esc(t);
    const re = new RegExp('(' + kata.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'gi');
    return t.split(re).map(function (b, i) { return i % 2 ? '<mark>' + esc(b) + '</mark>' : esc(b); }).join('');
  }

  // Saring hasil lengkap yang sudah ada (kata kunci lebih pendek) tanpa ke server.
  function dariSimpanan(q) {
    for (let n = q.length - 1; n >= MIN; n--) {
      const h = simpan[q.slice(0, n)];
      if (!h) continue;
      if (h.total_siswa > h.siswa.length || h.total_guru > h.guru.length) return null;   // belum lengkap → tanya server
      const kata = q.split(' '), dig = q.replace(/\s/g, '');
      const cocok = function (nama, nomor) {
        const n2 = String(nama || '').toLowerCase();
        return kata.every(function (k) { return n2.indexOf(k) >= 0; }) || nomor.some(function (x) { return x && String(x).toLowerCase().indexOf(dig) === 0; });
      };
      const s = h.siswa.filter(function (x) { return cocok(x.nama, [x.nis, x.nisn]); });
      const g = h.guru.filter(function (x) { return cocok(x.nama, [x.niy]); });
      return { q: q, siswa: s, guru: g, total_siswa: s.length, total_guru: g.length };
    }
    return null;
  }

  function cari(q) {
    clearTimeout(timer);
    q = norm(q);
    if (q.replace(/\s/g, '').length < MIN) {
      tampil(q.length ? { petunjuk: 'Ketik minimal ' + MIN + ' huruf…' } : null);
      return;
    }
    if (simpan[q]) { tampil(simpan[q]); return; }
    const lokal = dariSimpanan(q);
    if (lokal) { simpan[q] = lokal; tampil(lokal); return; }
    if (!el.hasil.hidden && !el.hasil.querySelector('.cari-muat')) el.hasil.classList.add('memuat');
    else tampil({ muat: true });
    const id = ++urutan;
    timer = setTimeout(async function () {
      try {
        const h = await API.ambil('cari.cepat', { q: q });
        simpan[q] = h;
        if (id === urutan && norm(el.input.value) === q) tampil(h);
      } catch (e) {
        if (id === urutan) tampil({ galat: e.message || 'Pencarian gagal.' });
      }
    }, TUNDA);
  }

  function baris(jenis, x, q) {
    if (jenis === 'siswa') {
      const ket = [x.nis ? 'NIS ' + x.nis : (x.nisn ? 'NISN ' + x.nisn : ''), x.unit, x.kelas, x.tinggal === 'Mukim' ? 'Mukim' : ''].filter(String).join(' · ');
      return { href: '#/siswa/detail/' + x.siswa_id, html: '<span class="cari-av ' + (x.jenis_kelamin === 'P' ? 'p' : 'l') + '">' + esc(String(x.nama || '?').charAt(0)) + '</span>' +
        '<span class="cari-tx"><b>' + tebal(x.nama, q) + '</b><small>' + tebal(ket, q) + '</small></span>' + (x.status && x.status !== 'Aktif' ? UI.pil(x.status) : '') };
    }
    const ket = [x.niy ? 'NIY ' + x.niy : '', (x.unit || []).join(', ')].filter(String).join(' · ');
    return { href: '#/guru/detail/' + x.guru_id, html: '<span class="cari-av g">' + esc(String(x.nama || '?').replace(/^[^A-Za-z]*(Ust\.|Ustz\.|Dr\.|H\.|Hj\.)?\s*/i, '').charAt(0) || '?') + '</span>' +
      '<span class="cari-tx"><b>' + tebal(x.nama, q) + '</b><small>' + tebal(ket || 'Guru', q) + '</small></span>' + (x.status && x.status !== 'Aktif' ? UI.pil(x.status) : '') };
  }

  function tampil(h) {
    el.hasil.classList.remove('memuat');
    daftar = []; pilihan = -1;
    if (!h) { el.hasil.hidden = true; el.input.setAttribute('aria-expanded', 'false'); return; }
    let isi = '';
    if (h.petunjuk) isi = '<div class="cari-info">' + esc(h.petunjuk) + '</div>';
    else if (h.muat) isi = '<div class="cari-info cari-muat"><span class="putar"></span> Mencari…</div>';
    else if (h.galat) isi = '<div class="cari-info merah">' + esc(h.galat) + '</div>';
    else {
      const q = h.q;
      const blok = function (judul, jenis, list, total, semua) {
        if (!list.length) return '';
        let s = '<div class="cari-grup">' + judul + ' <span>' + total + '</span></div>';
        list.forEach(function (x) { const b = baris(jenis, x, q); daftar.push(b.href); s += '<a class="cari-item" role="option" id="cari-o' + (daftar.length - 1) + '" href="' + b.href + '">' + b.html + '</a>'; });
        if (total > list.length) { daftar.push(semua); s += '<a class="cari-semua" role="option" data-semua="' + jenis + '" data-q="' + esc(q) + '" id="cari-o' + (daftar.length - 1) + '" href="' + semua + '">Lihat semua ' + total + ' ' + judul.toLowerCase() + ' →</a>'; }
        return s;
      };
      isi = blok('Siswa', 'siswa', h.siswa, h.total_siswa, '#/siswa') + blok('Guru', 'guru', h.guru, h.total_guru, '#/guru');
      if (!isi) isi = '<div class="cari-info">Tidak ada siswa' + (peranAktif === 'asrama' ? '' : ' atau guru') + ' dengan nama “' + esc(q) + '”.</div>';
    }
    el.hasil.innerHTML = isi;
    el.hasil.hidden = false;
    el.input.setAttribute('aria-expanded', 'true');
  }

  function tandai(i) {
    const item = el.hasil.querySelectorAll('[role=option]');
    if (!item.length) return;
    pilihan = (i + item.length) % item.length;
    item.forEach(function (a, n) { a.classList.toggle('aktif', n === pilihan); });
    item[pilihan].scrollIntoView({ block: 'nearest' });
    el.input.setAttribute('aria-activedescendant', item[pilihan].id);
  }

  function buka() {
    el.wadah.classList.add('buka');
    setTimeout(function () { el.input.focus(); }, 10);
    if (norm(el.input.value).length) cari(el.input.value);
  }
  function tutup(kosongkan) {
    el.wadah.classList.remove('buka');
    el.hasil.hidden = true; el.input.setAttribute('aria-expanded', 'false');
    if (kosongkan) el.input.value = '';
    el.input.blur();
  }

  function pasang() {
    el = { wadah: UI.$('#cari-atas'), input: UI.$('#cari-global'), hasil: UI.$('#cari-hasil'), bukaBtn: UI.$('#cari-buka'), tutupBtn: UI.$('#cari-tutup') };
    el.input.addEventListener('input', function () { cari(el.input.value); });
    el.input.addEventListener('focus', function () { if (norm(el.input.value).length) cari(el.input.value); });
    el.input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); tandai(pilihan + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); tandai(pilihan - 1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        const item = el.hasil.querySelectorAll('[role=option]')[pilihan >= 0 ? pilihan : 0];
        if (item) item.click();
      } else if (e.key === 'Escape') { tutup(true); }
    });
    el.hasil.addEventListener('mousedown', function (e) { e.preventDefault(); });   // jangan hilangkan fokus sebelum klik terbaca
    el.hasil.addEventListener('click', function (e) {
      const a = e.target.closest('a'); if (!a) return;
      if (a.dataset.semua) { awal[a.dataset.semua] = a.dataset.q; if (location.hash === a.getAttribute('href')) { e.preventDefault(); tutup(false); App.rute(); return; } }
      tutup(false);
    });
    el.bukaBtn.addEventListener('click', buka);
    el.tutupBtn.addEventListener('click', function () { tutup(true); });
    document.addEventListener('click', function (e) { if (!el.wadah.contains(e.target)) { el.hasil.hidden = true; el.wadah.classList.remove('buka'); } });
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && !el.wadah.hidden && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && !document.querySelector('.modal')) { e.preventDefault(); buka(); }
    });
    window.addEventListener('hashchange', function () { if (!el.hasil.hidden) tutup(false); });
    siap = true;
  }

  return {
    siapkan: function (peran) {
      if (!UI.$('#cari-atas')) return;
      if (!siap) pasang();
      peranAktif = peran;
      const boleh = ['yayasan', 'unit', 'asrama'].indexOf(peran) >= 0;
      el.wadah.hidden = !boleh;
      el.input.placeholder = peran === 'asrama' ? 'Cari santri…' : 'Cari siswa / guru…';
      Object.keys(simpan).forEach(function (k) { delete simpan[k]; });   // ganti pengguna/peran → buang hasil lama
    },
    ambilAwal: function (jenis) { const q = awal[jenis] || ''; delete awal[jenis]; return q; },
    lupakan: function () { Object.keys(simpan).forEach(function (k) { delete simpan[k]; }); }
  };
})();
