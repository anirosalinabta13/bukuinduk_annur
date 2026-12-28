/*
 * ppdb.js — halaman pendaftaran santri baru (publik, tanpa login).
 * Bicara ke Apps Script SINAYA yang sama (GAS_URL di js/config.js) lewat aksi ppdb.*.
 * Tidak ada rahasia di berkas ini. Berkas pendaftar dikirim sekali bersama formulir.
 */
(function () {
  'use strict';
  const URL_GAS = (window.APP_CONFIG && window.APP_CONFIG.GAS_URL) || '';
  const KUNCI_DRAF = 'ppdb_draf_v1', KUNCI_AKHIR = 'ppdb_terakhir_v1';
  const MAKS = 2 * 1024 * 1024;
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  const esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const tgl = function (s) { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Number(m[3]) + ' ' + BULAN[m[2] - 1] + ' ' + m[1] : (s || '-'); };
  const simpanLokal = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* mode privat */ } };
  const bacaLokal = function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const hapusLokal = function (k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } };

  let INFO = null;
  const isian = bacaLokal(KUNCI_DRAF) || {};       // data teks formulir (tanpa berkas)
  const berkas = {};                                // { kk: {nama, mime, base64, ukuran} }
  let langkah = 0;

  // ---------- Komunikasi ----------
  async function panggil(action, data, coba) {
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(URL_GAS) || /ISI_ID/.test(URL_GAS)) throw new Error('Alamat server belum diatur di js/config.js.');
    let res;
    try {
      res = await fetch(URL_GAS, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, data: data || {} }) });
    } catch (e) {
      if ((coba || 0) < 2) { await tunda(1500); return panggil(action, data, (coba || 0) + 1); }
      throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.');
    }
    const j = await res.json();
    if (!j.success) {
      if (j.code === 'SERVER_BUSY' && (coba || 0) < 3) { await tunda(2500); return panggil(action, data, (coba || 0) + 1); }
      throw new Error(j.message || 'Terjadi kesalahan.');
    }
    return j.data;
  }
  const tunda = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };

  function toast(pesan) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = pesan; t.setAttribute('role', 'status');
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3500);
  }
  async function proses(btn, teks, fn) {
    if (btn.disabled) return;
    const asli = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="putar"></span> ' + esc(teks);
    try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = asli; }
  }
  function unduh(f) {
    const bin = atob(f.base64), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([arr], { type: f.mime }));
    const a = document.createElement('a'); a.href = url; a.download = f.nama; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }
  const nomorWa = function (hp) { let s = String(hp || '').replace(/\D/g, ''); if (s.indexOf('0') === 0) s = '62' + s.slice(1); return s.length >= 10 ? s : ''; };

  // ---------- Tampilan ----------
  function tampil(v) {
    ['v-muat', 'v-galat', 'v-beranda', 'v-form', 'v-sukses'].forEach(function (id) { $('#' + id).hidden = id !== v; });
    window.scrollTo(0, 0);
  }

  function gambarBeranda() {
    const i = INFO;
    document.title = 'PPDB ' + i.tahun_ajaran + ' — ' + i.nama_instansi;
    $('#nama-instansi').textContent = i.nama_instansi;
    $('#f-nama').textContent = i.nama_instansi;
    $('#f-alamat').textContent = i.alamat || '';
    $('#f-kontak').textContent = [i.telepon ? 'Telp. ' + i.telepon : '', i.wa ? 'WhatsApp ' + i.wa : ''].filter(String).join(' · ');
    if (i.logo) $('#logo').src = i.logo;
    $('#ta-hero').textContent = i.tahun_ajaran;
    const chip = $('#chip-status');
    chip.classList.toggle('tutup', !i.buka);
    $('span', chip).textContent = i.buka ? i.gelombang + ' dibuka' : 'Pendaftaran ditutup';
    $$('[data-daftar]').forEach(function (b) { b.disabled = !i.buka; });
    const sisa = i.jenjang.reduce(function (n, j) { return n + j.sisa; }, 0), terisi = i.jenjang.reduce(function (n, j) { return n + j.terisi; }, 0);
    $('#ringkas').innerHTML = '<h3>' + esc(i.gelombang) + '</h3><div class="kecil muted">Tahun ajaran ' + esc(i.tahun_ajaran) + (i.tanggal_tutup ? ' · ditutup ' + tgl(i.tanggal_tutup) : '') + '</div>' +
      '<div class="hitung"><div>' + (i.buka && i.sisa_hari !== null ? '<b>' + Math.max(0, i.sisa_hari) + '</b><span>hari lagi</span>' : '<b>' + (i.buka ? 'Buka' : 'Tutup') + '</b><span>status</span>') + '</div><div><b>' + terisi + '</b><span>pendaftar</span></div><div><b>' + sisa + '</b><span>kursi tersisa</span></div></div>' +
      (i.buka ? '<button class="btn btn-utama" style="width:100%" data-daftar2>Mulai pendaftaran</button>' : '<div class="tutup-info">' + esc(i.alasan_tutup) + '</div>');
    const b2 = $('[data-daftar2]'); if (b2) b2.addEventListener('click', function () { bukaForm(); });
    $('#daftar-jenjang').innerHTML = i.jenjang.map(function (j) {
      const pct = j.kuota ? Math.min(100, Math.round(j.terisi / j.kuota * 100)) : 0;
      return '<article class="kartu-j"><span class="kode">' + esc(j.kode) + '</span><h3>' + esc(j.nama) + '</h3><p>' + esc(j.deskripsi) + '</p>' +
        (j.jurusan.length ? '<div class="jurusan">' + j.jurusan.map(function (x) { return '<span>' + (j.label_pilihan === 'Kelas' ? esc(x.nama) : esc(x.kode) + ' · ' + esc(x.nama)) + '</span>'; }).join('') + '</div>' : '') +
        '<div><div class="kuota"><span>Kuota ' + j.kuota + '</span><span><b>' + j.sisa + '</b> tersisa</span></div><div class="batang" aria-hidden="true"><span style="width:' + pct + '%"></span></div></div>' +
        '<button class="btn ' + (j.sisa && i.buka ? 'btn-utama' : '') + '" data-jenjang="' + esc(j.kode) + '"' + (!j.sisa || !i.buka ? ' disabled' : '') + '>' + (!j.sisa ? 'Kuota penuh' : 'Daftar ' + esc(j.kode)) + '</button></article>';
    }).join('');
    $$('[data-jenjang]').forEach(function (b) { b.addEventListener('click', function () { isian.jenjang = b.dataset.jenjang; bukaForm(); }); });
    const paud = i.jenjang.filter(function (j) { return j.paud; }).map(function (j) { return j.kode; });
    $('#daftar-berkas').innerHTML = i.berkas.map(function (b) {
      const cat = b.kode === 'skl' && paud.length ? ' <span class="muted">(tidak untuk ' + esc(paud.join('/')) + ')</span>' : b.kode === 'akta' && paud.length ? ' <span class="muted">(wajib untuk ' + esc(paud.join('/')) + ')</span>' : (b.wajib ? '' : ' <span class="muted">(opsional)</span>');
      return '<li class="' + (b.wajib || (b.kode === 'akta' && paud.length) ? '' : 'opsi') + '">' + esc(b.label) + cat + '</li>';
    }).join('');
    $('#jadwal').innerHTML = (i.jadwal || []).map(function (j) { return '<tr><td>' + esc(j.hari) + '</td><td>' + esc(j.jam) + '</td></tr>'; }).join('');
    $('#lokasi').textContent = i.lokasi;
    const wa = nomorWa(i.wa);
    if (wa) { const w = $('#wa-melayang'); w.hidden = false; w.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent('Assalamu\'alaikum, saya ingin bertanya tentang PPDB ' + i.tahun_ajaran + '.'); }
    const akhir = bacaLokal(KUNCI_AKHIR);
    if (akhir) { $('#c-noreg').value = akhir.no_reg || ''; $('#c-nik').value = akhir.nik || ''; }
  }

  // ---------- Formulir bertahap ----------
  const LANGKAH = [
    { judul: 'Pilihan sekolah', ket: 'Pilih jenjang tujuan dan status tinggal calon santri.', isi: htmlPilihan, cek: ['jenjang', 'jurusan', 'kategori'] },
    { judul: 'Data calon santri', ket: 'Tulis sesuai Kartu Keluarga atau akta kelahiran.', isi: htmlSantri, cek: ['nama', 'nik', 'nisn', 'tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'asal_sekolah', 'email'] },
    { judul: 'Alamat tinggal', ket: 'Pilih wilayah dari daftar, lalu tulis nama jalan atau dusun.', isi: htmlAlamat, cek: ['kode_prov', 'kode_kab', 'kode_kec', 'kode_desa', 'alamat_jalan', 'rt', 'rw'] },
    { judul: 'Orang tua / wali', ket: 'Nomor WhatsApp dipakai panitia untuk mengabarkan hasil seleksi.', isi: htmlOrtu, cek: ['nama_ayah', 'nama_ibu', 'pekerjaan_ortu', 'no_wa_wali'] },
    { judul: 'Berkas & kirim', ket: 'Foto atau pindai berkas. Periksa kembali ringkasan sebelum mengirim.', isi: htmlBerkas, cek: [] }
  ];

  function f(o) {
    const v = isian[o.nama] == null ? '' : isian[o.nama];
    const w = o.wajib ? ' <span class="w">*</span>' : '';
    let input;
    if (o.opsi) input = '<select id="i-' + o.nama + '" name="' + o.nama + '"' + (o.wajib ? ' required' : '') + '><option value="">' + esc(o.kosong || '— Pilih —') + '</option>' +
      o.opsi.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>';
    else input = '<input id="i-' + o.nama + '" name="' + o.nama + '" type="' + (o.tipe || 'text') + '" value="' + esc(v) + '"' + (o.wajib ? ' required' : '') + (o.attr || '') + '>';
    return '<div class="field' + (o.penuh ? ' penuh' : '') + '" data-f="' + o.nama + '"><label for="i-' + o.nama + '">' + esc(o.label) + w + '</label>' + input +
      (o.bantu ? '<span class="bantu">' + esc(o.bantu) + '</span>' : '') + '<span class="pesan" hidden></span></div>';
  }

  function htmlPilihan() {
    const jen = INFO.jenjang;
    const j = jen.find(function (x) { return x.kode === isian.jenjang; });
    if (j && (j.kategori || []).length === 1) isian.kategori = j.kategori[0];          // mis. RA: hanya Non Mukim
    else if (j && isian.kategori && (j.kategori || []).indexOf(isian.kategori) < 0) isian.kategori = '';
    return '<div class="field penuh" data-f="jenjang"><label>Jenjang tujuan <span class="w">*</span></label><div class="pilih-kartu">' +
      jen.map(function (x) {
        return '<label><input type="radio" name="jenjang" value="' + esc(x.kode) + '"' + (x.kode === isian.jenjang ? ' checked' : '') + (x.sisa ? '' : ' disabled') + '><span><b>' + esc(x.nama) + '</b><small>' + (x.sisa ? 'sisa ' + x.sisa + ' kursi' : 'kuota penuh') + '</small></span></label>';
      }).join('') + '</div><span class="pesan" hidden></span></div>' +
      (j && j.jurusan.length ? '<div class="field penuh mt" data-f="jurusan" style="margin-top:18px"><label>' + esc(j.label_pilihan || 'Jurusan') + ' <span class="w">*</span></label><div class="pilih-kartu">' +
        j.jurusan.map(function (x) {
          const kls = j.label_pilihan === 'Kelas';
          return '<label><input type="radio" name="jurusan" value="' + esc(x.kode) + '"' + (x.kode === isian.jurusan ? ' checked' : '') + (x.sisa ? '' : ' disabled') + '><span><b>' + esc(kls ? x.nama : x.kode) + '</b><small>' + (kls ? '' : esc(x.nama) + ' · ') + (x.sisa ? 'sisa ' + x.sisa + ' kursi' : 'penuh') + '</small></span></label>';
        }).join('') +
        '</div><span class="pesan" hidden></span></div>' : '') +
      '<div class="field penuh" data-f="kategori" style="margin-top:18px"><label>Status tinggal <span class="w">*</span></label><div class="pilih-kartu">' +
      [['MUKIM', 'Mukim', 'Tinggal di asrama pondok'], ['NONMUKIM', 'Non Mukim', 'Pulang-pergi dari rumah']].filter(function (k) { return !j || (j.kategori || []).indexOf(k[0]) >= 0; }).map(function (k) {
        return '<label><input type="radio" name="kategori" value="' + k[0] + '"' + (isian.kategori === k[0] ? ' checked' : '') + '><span><b>' + k[1] + '</b><small>' + k[2] + '</small></span></label>';
      }).join('') + '</div><span class="pesan" hidden></span></div>';
  }
  function jenjangDipilih() { return INFO.jenjang.find(function (x) { return x.kode === isian.jenjang; }) || {}; }
  function htmlSantri() {
    const j = jenjangDipilih(), jr = (j.jurusan || []).find(function (x) { return x.kode === isian.jurusan; });
    return '<div class="grid">' +
      f({ nama: 'nama', label: 'Nama lengkap', wajib: true, penuh: true, attr: ' autocomplete="name" maxlength="100"' }) +
      f({ nama: 'nik', label: 'NIK', wajib: true, bantu: '16 digit, lihat di Kartu Keluarga.', attr: ' inputmode="numeric" maxlength="16"' }) +
      f({ nama: 'nisn', label: 'NISN', bantu: '10 digit. Kosongkan bila belum punya.', attr: ' inputmode="numeric" maxlength="10"' }) +
      f({ nama: 'tempat_lahir', label: 'Tempat lahir', wajib: true }) +
      f({ nama: 'tanggal_lahir', label: 'Tanggal lahir', wajib: true, tipe: 'date', bantu: j.paud && jr ? 'Pilihan: ' + jr.nama + '.' : '' }) +
      f({ nama: 'jenis_kelamin', label: 'Jenis kelamin', wajib: true, opsi: [['L', 'Laki-laki'], ['P', 'Perempuan']] }) +
      (j.paud ? f({ nama: 'asal_sekolah', label: 'Asal TK/PAUD (opsional)', bantu: 'Kosongkan bila belum pernah sekolah.', attr: ' maxlength="100"' })
        : f({ nama: 'asal_sekolah', label: 'Asal sekolah', wajib: true, attr: ' maxlength="100"' })) +
      f({ nama: 'email', label: 'Email (opsional)', tipe: 'email', penuh: true, attr: ' autocomplete="email"' }) + '</div>';
  }
  function htmlAlamat() {
    return '<div class="grid">' +
      f({ nama: 'kode_prov', label: 'Provinsi', wajib: true, opsi: [], kosong: 'Memuat…' }) +
      f({ nama: 'kode_kab', label: 'Kabupaten / kota', wajib: true, opsi: [] }) +
      f({ nama: 'kode_kec', label: 'Kecamatan', wajib: true, opsi: [] }) +
      f({ nama: 'kode_desa', label: 'Desa / kelurahan', wajib: true, opsi: [] }) +
      f({ nama: 'alamat_jalan', label: 'Jalan / dusun / nomor rumah', wajib: true, penuh: true, attr: ' autocomplete="street-address" maxlength="150"' }) +
      f({ nama: 'rt', label: 'RT', attr: ' inputmode="numeric" maxlength="3"' }) +
      f({ nama: 'rw', label: 'RW', attr: ' inputmode="numeric" maxlength="3"' }) + '</div>';
  }
  function htmlOrtu() {
    return '<div class="grid">' +
      f({ nama: 'nama_ayah', label: 'Nama ayah', wajib: true }) + f({ nama: 'nama_ibu', label: 'Nama ibu', wajib: true }) +
      f({ nama: 'pekerjaan_ortu', label: 'Pekerjaan orang tua' }) +
      f({ nama: 'no_wa_wali', label: 'Nomor WhatsApp wali', wajib: true, tipe: 'tel', bantu: 'Contoh 0812 3456 7890', attr: ' inputmode="tel" autocomplete="tel"' }) + '</div>';
  }
  function htmlBerkas() {
    const j = jenjangDipilih();
    const jr = (j.jurusan || []).find(function (x) { return x.kode === isian.jurusan; });
    const wil = [isian.nama_desa, isian.nama_kec, isian.nama_kab].filter(String).join(', ');
    return '<div style="display:grid;gap:12px">' + (j.berkas || INFO.berkas).map(function (b) {
      const ada = berkas[b.kode];
      return '<div class="unggah' + (ada ? ' ada' : '') + '" data-f="berkas_' + b.kode + '"><div class="ik"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg></div>' +
        '<div class="tx"><b>' + esc(b.label) + (b.wajib ? ' <span style="color:var(--merah)">*</span>' : ' <span class="muted kecil">(opsional)</span>') + '</b><small>' + (ada ? esc(ada.nama) + ' · ' + Math.max(1, Math.round(ada.ukuran / 1024)) + ' KB' : (b.pdf ? 'PDF, JPG, atau PNG' : 'JPG atau PNG')) + '</small></div>' +
        '<label class="btn btn-kecil' + (ada ? '' : ' btn-utama') + '">' + (ada ? 'Ganti' : 'Pilih') + '<input type="file" class="sr" data-berkas="' + b.kode + '" accept="' + (b.pdf ? 'application/pdf,image/jpeg,image/png' : 'image/jpeg,image/png') + '"></label></div>';
    }).join('') + '</div>' +
      '<div class="panel" style="margin-top:22px;box-shadow:none"><h3 style="font-size:18px;margin-bottom:12px">Ringkasan</h3><dl class="ringkasan">' +
      [['Jenjang', (j.nama || '-') + (jr ? ' — ' + jr.nama : '')], ['Status tinggal', isian.kategori === 'MUKIM' ? 'Mukim' : 'Non Mukim'], ['Nama', isian.nama], ['NIK', isian.nik],
        ['Lahir', (isian.tempat_lahir || '-') + ', ' + tgl(isian.tanggal_lahir)], ['Alamat', [isian.alamat_jalan, wil].filter(String).join(', ')], ['Orang tua', (isian.nama_ayah || '-') + ' & ' + (isian.nama_ibu || '-')], ['WhatsApp', isian.no_wa_wali]]
        .map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + esc(r[1] || '-') + '</dd>'; }).join('') + '</dl></div>' +
      '<label class="setuju" style="margin-top:16px"><input type="checkbox" name="setuju"' + (isian.setuju ? ' checked' : '') + '><span>Saya menyatakan data yang diisi benar. Data yang tidak benar dapat membatalkan pendaftaran.</span></label>';
  }

  function bukaForm() {
    if (!INFO.buka) return;
    if (langkah > 0 && !isian.jenjang) langkah = 0;
    tampil('v-form'); gambarLangkah();
  }

  function gambarLangkah() {
    const L = LANGKAH[langkah];
    $('#bar-langkah').innerHTML = LANGKAH.map(function (_, i) { return '<div class="' + (i < langkah ? 'selesai' : i === langkah ? 'aktif' : '') + '"></div>'; }).join('');
    $('#judul-langkah').textContent = L.judul;
    $('#no-langkah').textContent = 'Langkah ' + (langkah + 1) + ' dari ' + LANGKAH.length;
    $('#ket-langkah').textContent = L.ket;
    $('#galat-form').hidden = true;
    $('#isi-langkah').innerHTML = L.isi();
    $('#b-mundur').style.visibility = langkah ? 'visible' : 'hidden';
    $('#b-maju').textContent = langkah === LANGKAH.length - 1 ? 'Kirim' : 'Lanjut';
    ikatLangkah();
    window.scrollTo(0, 0);
  }

  function ikatLangkah() {
    const wadah = $('#isi-langkah');
    $$('input:not([type=file]),select', wadah).forEach(function (i) {
      const ev = i.type === 'radio' || i.tagName === 'SELECT' || i.type === 'checkbox' ? 'change' : 'input';
      i.addEventListener(ev, function () {
        isian[i.name] = i.type === 'checkbox' ? i.checked : i.value;
        if (i.name === 'jenjang') { isian.jurusan = ''; simpanLokal(KUNCI_DRAF, isian); gambarLangkah(); return; }
        if (i.name !== 'setuju') simpanLokal(KUNCI_DRAF, isian);
        tandai(i.name, '');
      });
    });
    $$('[data-berkas]', wadah).forEach(function (i) {
      i.addEventListener('change', async function () {
        const file = i.files[0]; if (!file) return;
        const kode = i.dataset.berkas;
        try {
          berkas[kode] = await siapkanBerkas(file, ((jenjangDipilih().berkas || INFO.berkas).find(function (b) { return b.kode === kode; }) || {}).pdf);
          gambarLangkah();
        } catch (e) { tampilGalat(e.message); }
      });
    });
    if (langkah === 2) muatWilayah();
  }

  // Wilayah berjenjang (memakai daftar wilayah SINAYA)
  const cacheWil = {};
  async function ambilWil(level, induk) {
    const k = level + '|' + induk;
    if (!cacheWil[k]) cacheWil[k] = panggil('ppdb.wilayah', { level: level, induk: induk }).catch(function (e) { delete cacheWil[k]; throw e; });
    return cacheWil[k];
  }
  async function isiSelect(nama, level, induk, nilai) {
    const s = $('#i-' + nama); if (!s) return;
    s.disabled = true; s.innerHTML = '<option value="">Memuat…</option>';
    let list = [];
    if (level !== 'prov' && !induk) { s.innerHTML = '<option value="">' + { kab: '— Pilih provinsi dulu —', kec: '— Pilih kabupaten dulu —', desa: '— Pilih kecamatan dulu —' }[level] + '</option>'; return; }
    try { list = await ambilWil(level, induk); }
    catch (e) { s.innerHTML = '<option value="">Gagal memuat — coba lagi</option>'; s.disabled = false; return; }
    if (!s.isConnected) return;
    s.innerHTML = '<option value="">— Pilih —</option>' + list.map(function (w) { return '<option value="' + esc(w.k) + '"' + (w.k === nilai ? ' selected' : '') + '>' + esc(w.n) + '</option>'; }).join('');
    s.disabled = !list.length && level !== 'prov';
  }
  async function muatWilayah() {
    const urut = [['kode_prov', 'prov', 'nama_prov'], ['kode_kab', 'kab', 'nama_kab'], ['kode_kec', 'kec', 'nama_kec'], ['kode_desa', 'desa', 'nama_desa']];
    if (!isian.kode_prov && !isian.kode_desa && INFO.prov_default) { isian.kode_prov = INFO.prov_default; isian.kode_kab = isian.kode_kab || INFO.kab_default; }
    await isiSelect('kode_prov', 'prov', '', isian.kode_prov);
    for (let i = 1; i < urut.length; i++) await isiSelect(urut[i][0], urut[i][1], isian[urut[i - 1][0]] || '', isian[urut[i][0]]);
    urut.forEach(function (u, i) {
      const s = $('#i-' + u[0]); if (!s) return;
      s.addEventListener('change', function () {
        isian[u[0]] = s.value; isian[u[2]] = s.value ? s.options[s.selectedIndex].text : '';
        for (let j = i + 1; j < urut.length; j++) { isian[urut[j][0]] = ''; isian[urut[j][2]] = ''; }
        simpanLokal(KUNCI_DRAF, isian);
        if (i + 1 < urut.length) {
          isiSelect(urut[i + 1][0], urut[i + 1][1], s.value, '');
          for (let j = i + 2; j < urut.length; j++) isiSelect(urut[j][0], urut[j][1], '', '');
        }
      });
      if (s.value && !isian[u[2]]) isian[u[2]] = s.options[s.selectedIndex].text;
    });
  }

  // Berkas: foto diperkecil di HP agar < 2 MB
  function bacaBase64(blob) { return new Promise(function (ok, no) { const r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = no; r.readAsDataURL(blob); }); }
  function kecilkan(file, sisi, mutu) {
    return new Promise(function (ok, no) {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        const sk = Math.min(1, sisi / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * sk); c.height = Math.round(img.height * sk);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok(b) : no(new Error('Gambar tidak dapat diproses.')); }, 'image/jpeg', mutu);
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error('Berkas gambar tidak dapat dibaca. Coba foto ulang.')); };
      img.src = url;
    });
  }
  async function siapkanBerkas(file, bolehPdf) {
    let mime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
    const boleh = bolehPdf ? ['application/pdf', 'image/jpeg', 'image/png'] : ['image/jpeg', 'image/png'];
    if (boleh.indexOf(mime) < 0) throw new Error('Jenis berkas "' + file.name + '" tidak didukung. Gunakan ' + (bolehPdf ? 'PDF, JPG, atau PNG' : 'JPG atau PNG') + '.');
    let blob = file;
    if (mime !== 'application/pdf' && file.size > 600 * 1024) {
      blob = await kecilkan(file, 1800, 0.82);
      if (blob.size > MAKS) blob = await kecilkan(file, 1300, 0.65);
      mime = 'image/jpeg';
    }
    if (blob.size > MAKS) throw new Error('"' + file.name + '" lebih dari 2 MB. Perkecil atau pindai ulang dengan resolusi lebih rendah.');
    return { nama: file.name, mime: mime, base64: await bacaBase64(blob), ukuran: blob.size };
  }

  // Pemeriksaan per langkah (server tetap memeriksa ulang semuanya)
  function tandai(nama, pesan) {
    const w = $('[data-f="' + nama + '"]'); if (!w) return;
    w.classList.toggle('salah', !!pesan);
    const p = $('.pesan', w); if (p) { p.hidden = !pesan; p.textContent = pesan; }
  }
  function tampilGalat(pesan) { const g = $('#galat-form'); g.textContent = pesan; g.hidden = false; g.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  function periksa(i) {
    const s = isian, salah = {};
    const dig = function (v) { return String(v || '').replace(/\D/g, ''); };
    const j = INFO.jenjang.find(function (x) { return x.kode === s.jenjang; });
    if (i === 0) {
      if (!j) salah.jenjang = 'Pilih jenjang.';
      if (j && j.jurusan.length && !s.jurusan) salah.jurusan = 'Pilih ' + (j.label_pilihan || 'jurusan').toLowerCase() + '.';
      if (!s.kategori) salah.kategori = 'Pilih status tinggal.';
    }
    if (i === 1) {
      if (String(s.nama || '').trim().length < 3) salah.nama = 'Tulis nama lengkap.';
      if (dig(s.nik).length !== 16) salah.nik = 'NIK harus 16 digit.';
      if (s.nisn && dig(s.nisn).length !== 10) salah.nisn = 'NISN harus 10 digit atau dikosongkan.';
      if (String(s.tempat_lahir || '').trim().length < 2) salah.tempat_lahir = 'Wajib diisi.';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s.tanggal_lahir || '')) salah.tanggal_lahir = 'Pilih tanggal lahir.';
      if (!s.jenis_kelamin) salah.jenis_kelamin = 'Pilih jenis kelamin.';
      if (String(s.asal_sekolah || '').trim().length < 3 && !(j && j.paud)) salah.asal_sekolah = 'Wajib diisi.';
      if (s.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)) salah.email = 'Format email tidak valid.';
    }
    if (i === 2) {
      ['kode_prov', 'kode_kab', 'kode_kec', 'kode_desa'].forEach(function (k) { if (!s[k]) salah[k] = 'Pilih dari daftar.'; });
      if (String(s.alamat_jalan || '').trim().length < 5) salah.alamat_jalan = 'Tulis nama jalan atau dusun.';
    }
    if (i === 3) {
      if (String(s.nama_ayah || '').trim().length < 3) salah.nama_ayah = 'Wajib diisi.';
      if (String(s.nama_ibu || '').trim().length < 3) salah.nama_ibu = 'Wajib diisi.';
      const wa = dig(s.no_wa_wali).replace(/^62/, '').replace(/^0/, '');
      if (!/^8\d{7,11}$/.test(wa)) salah.no_wa_wali = 'Nomor WhatsApp tidak valid (contoh 0812 3456 7890).';
    }
    if (i === 4) {
      ((j && j.berkas) || INFO.berkas).forEach(function (b) { if (b.wajib && !berkas[b.kode]) salah['berkas_' + b.kode] = b.label + ' wajib diunggah.'; });
      if (!s.setuju) salah.setuju = 'Centang pernyataan kebenaran data.';
    }
    Object.keys(salah).forEach(function (k) { tandai(k, salah[k]); });
    const n = Object.keys(salah);
    if (n.length) { tampilGalat(n.map(function (k) { return salah[k]; }).join(' ')); const el = $('[data-f="' + n[0] + '"] input, [data-f="' + n[0] + '"] select'); if (el && el.focus) el.focus({ preventScroll: true }); }
    return !n.length;
  }

  async function maju() {
    if (!periksa(langkah)) return;
    if (langkah < LANGKAH.length - 1) { langkah++; gambarLangkah(); return; }
    const b = $('#b-maju');
    await proses(b, 'Mengirim… jangan tutup halaman', async function () {
      try {
        const data = Object.assign({}, isian, { situs: $('[name=situs]').value, setuju: !!isian.setuju, berkas: {} });
        Object.keys(berkas).forEach(function (k) { data.berkas[k] = { mime: berkas[k].mime, base64: berkas[k].base64 }; });
        const h = await panggil('ppdb.daftar', data);
        const akhir = { no_reg: h.no_reg, nik: String(isian.nik).replace(/\D/g, '') };
        simpanLokal(KUNCI_AKHIR, akhir);
        hapusLokal(KUNCI_DRAF);
        Object.keys(isian).forEach(function (k) { delete isian[k]; }); Object.keys(berkas).forEach(function (k) { delete berkas[k]; });
        langkah = 0;
        tampilSukses(h, akhir);
      } catch (e) { tampilGalat(e.message); }
    });
  }

  function tampilSukses(h, akhir) {
    $('#sukses-ket').innerHTML = 'Terima kasih. Pendaftaran <b>' + esc(h.nama) + '</b> ke <b>' + esc(h.jenjang) + (h.jurusan ? ' — ' + esc(h.nama_pilihan || h.jurusan) : '') + '</b> sudah kami terima dan akan diverifikasi panitia.';
    $('#sukses-noreg').textContent = h.no_reg;
    const wa = nomorWa(INFO.wa), bw = $('#b-wa-sukses');
    bw.hidden = !wa;
    if (wa) bw.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent('Assalamu\'alaikum. Saya sudah mendaftar PPDB atas nama ' + h.nama + ' (' + h.jenjang + '), nomor registrasi ' + h.no_reg + '.');
    $('#b-bukti').onclick = function () { const t = this; proses(t, 'Menyiapkan PDF…', async function () { try { unduh(await panggil('ppdb.bukti', akhir)); } catch (e) { toast(e.message); } }); };
    $('#b-salin').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(h.no_reg) : Promise.reject()).then(function () { toast('Nomor registrasi disalin.'); }, function () { toast(h.no_reg); }); };
    tampil('v-sukses');
    muatInfo(true);
  }

  // ---------- Cek status ----------
  function ikatCek() {
    $('#f-cek').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const noReg = $('#c-noreg').value.trim().toUpperCase(), nik = $('#c-nik').value.replace(/\D/g, '');
      const w = $('#hasil-cek');
      if (!noReg || nik.length !== 16) { w.innerHTML = '<div class="galat">Isi nomor registrasi dan NIK 16 digit.</div>'; return; }
      proses($('#b-cek'), 'Memeriksa…', async function () {
        try {
          const r = await panggil('ppdb.cek', { no_reg: noReg, nik: nik });
          simpanLokal(KUNCI_AKHIR, { no_reg: r.no_reg, nik: nik });
          const kls = 'st-' + String(r.status).split(' ')[0];
          const pesan = { 'Menunggu': 'Berkas sedang diperiksa panitia. Silakan cek kembali beberapa hari lagi.', 'Diterima': 'Selamat! Calon santri dinyatakan diterima. Silakan validasi berkas dan daftar ulang sesuai jadwal.',
            'Ditolak': 'Mohon maaf, pendaftaran belum dapat diterima.', 'Daftar Ulang': 'Daftar ulang selesai. Calon santri sudah tercatat sebagai santri.' }[r.status] || '';
          w.innerHTML = '<div style="border-top:1px solid var(--garis);padding-top:16px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><b style="font-size:18px">' + esc(r.nama) + '</b><span class="status ' + kls + '">' + esc(r.status) + '</span></div>' +
            '<div class="kecil muted" style="margin:4px 0 10px">' + esc(r.no_reg) + ' · ' + esc(r.jenjang) + (r.jurusan ? ' — ' + esc(r.nama_pilihan || r.jurusan) : '') + ' · daftar ' + tgl(String(r.tanggal_daftar).slice(0, 10)) + '</div>' +
            '<p style="margin:0 0 10px">' + esc(pesan) + '</p>' + (r.catatan ? '<p class="kecil" style="margin:0 0 10px"><b>Catatan panitia:</b> ' + esc(r.catatan) + '</p>' : '') +
            (r.status === 'Diterima' ? '<div class="kotak" style="padding:14px;margin-bottom:10px"><b>Validasi berkas:</b> ' + esc(r.lokasi) + '<table class="jadwal">' + (r.jadwal || []).map(function (j) { return '<tr><td>' + esc(j.hari) + '</td><td>' + esc(j.jam) + '</td></tr>'; }).join('') + '</table></div>' +
              (r.wa_grup ? '<a class="btn" style="width:100%;margin-bottom:8px" target="_blank" rel="noopener" href="' + esc(r.wa_grup) + '">Gabung grup WhatsApp santri baru</a>' : '') : '') +
            '<button class="btn" style="width:100%" id="b-bukti-cek">Unduh bukti pendaftaran (PDF)</button></div>';
          $('#b-bukti-cek').addEventListener('click', function () { const t = this; proses(t, 'Menyiapkan PDF…', async function () { try { unduh(await panggil('ppdb.bukti', { no_reg: r.no_reg, nik: nik })); } catch (e) { toast(e.message); } }); });
        } catch (e) { w.innerHTML = '<div class="galat">' + esc(e.message) + '</div>'; }
      });
    });
  }

  // ---------- Mulai ----------
  async function muatInfo(diam) {
    try {
      const simpan = bacaLokal('ppdb_logo');
      INFO = await panggil('ppdb.info', { tanpa_logo: !!simpan });
      if (INFO.logo) simpanLokal('ppdb_logo', INFO.logo); else if (simpan) INFO.logo = simpan;
      gambarBeranda();
      if (!diam) tampil('v-beranda');
    } catch (e) {
      if (diam) return;
      $('#v-galat').innerHTML = '<h2 style="margin-bottom:10px">Halaman belum dapat dimuat</h2><p style="color:var(--teks-2)">' + esc(e.message) + '</p><button class="btn btn-utama" onclick="location.reload()">Coba lagi</button>';
      tampil('v-galat');
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    $$('[data-daftar]').forEach(function (b) { b.addEventListener('click', bukaForm); });
    $$('[data-ke="beranda"]').forEach(function (a) {
      a.addEventListener('click', function (ev) {
        const tujuan = a.getAttribute('href');
        if ($('#v-beranda').hidden) { ev.preventDefault(); tampil('v-beranda'); if (tujuan && tujuan.length > 1) setTimeout(function () { const t = $(tujuan); if (t) t.scrollIntoView(); }, 30); }
      });
    });
    $('#b-maju').addEventListener('click', maju);
    $('#b-mundur').addEventListener('click', function () { if (langkah) { langkah--; gambarLangkah(); } });
    window.addEventListener('beforeunload', function (e) { if (!$('#v-form').hidden && Object.keys(berkas).length) { e.preventDefault(); e.returnValue = ''; } });
    ikatCek();
    muatInfo();
  });
})();
