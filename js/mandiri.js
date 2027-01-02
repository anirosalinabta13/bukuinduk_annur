/*
 * mandiri.js — input data mandiri mahasiswa (publik, tanpa login Google).
 * Masuk dengan NIM + tanggal lahir, atau isi sebagai data baru.
 * Isian dikirim ke Apps Script SINAYA (aksi mandiri.*) dan menunggu pemeriksaan admin.
 * Tidak ada rahasia di berkas ini.
 */
(function () {
  'use strict';
  const URL_GAS = (window.APP_CONFIG && window.APP_CONFIG.GAS_URL) || '';
  const MAKS = 2 * 1024 * 1024;
  const UNIT = (new URLSearchParams(location.search).get('unit') || '').toUpperCase();
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  const esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const tgl = function (s) { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Number(m[3]) + ' ' + BULAN[m[2] - 1] + ' ' + m[1] : (s || '-'); };
  const lokal = {
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* mode privat */ } },
    get: function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
  };

  let INFO = null, sesi = null;            // sesi: { token, baru, nim, isian, berkasAda }
  let isian = {}, langkah = 0;
  const berkas = {};
  const kunciDraf = function () { return 'mandiri_draf_' + INFO.unit + '_' + (sesi && !sesi.baru ? sesi.nim : 'baru'); };

  // ---------- Komunikasi ----------
  const tunda = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  async function panggil(action, data, coba) {
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(URL_GAS) || /ISI_ID/.test(URL_GAS)) throw new Error('Alamat server belum diatur di js/config.js.');
    let res;
    try { res = await fetch(URL_GAS, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, data: data || {} }) }); }
    catch (e) {
      if ((coba || 0) < 2) { await tunda(1500); return panggil(action, data, (coba || 0) + 1); }
      throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.');
    }
    const j = await res.json();
    if (!j.success) {
      if (j.code === 'SERVER_BUSY' && (coba || 0) < 3) { await tunda(2500); return panggil(action, data, (coba || 0) + 1); }
      const e = new Error(j.message || 'Terjadi kesalahan.'); e.kode = j.code; throw e;
    }
    return j.data;
  }
  async function proses(btn, teks, fn) {
    if (btn.disabled) return;
    const asli = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="putar"></span> ' + esc(teks);
    try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = asli; }
  }
  function tampil(v) {
    ['v-muat', 'v-galat', 'v-masuk', 'v-form', 'v-sukses'].forEach(function (id) { $('#' + id).hidden = id !== v; });
    $('#b-keluar').hidden = v !== 'v-form';
    window.scrollTo(0, 0);
  }

  // ---------- Masuk ----------
  function gambarMasuk() {
    const i = INFO;
    document.title = 'Input Data Mandiri — ' + i.singkat;
    $('#nama-unit').textContent = i.nama_unit;
    $('#f-nama').textContent = i.nama_yayasan;
    if (i.logo) $('#logo').src = i.logo;
    $('#judul-orang').textContent = i.istilah.orang + ' ' + i.singkat;
    $('#pesan-unit').textContent = i.pesan;
    $$('.x-nomor').forEach(function (e) { e.textContent = i.istilah.nomor; });
    const chip = $('#chip'); chip.classList.toggle('tutup', !i.buka);
    $('span', chip).textContent = i.buka ? 'Pengisian dibuka' : 'Pengisian ditutup';
    $('#tutup-info').hidden = i.buka;
    $('#tutup-info').textContent = 'Input mandiri sedang ditutup. Hubungi admin ' + i.singkat + '.';
    $('#b-masuk').disabled = !i.buka; $('#b-baru').disabled = !i.buka;
    const akhir = lokal.get('mandiri_nim_' + i.unit);
    if (akhir) $('#m-nim').value = akhir;
  }

  function mulaiForm(s) {
    sesi = s;
    const draf = lokal.get(kunciDraf());
    isian = Object.assign({}, s.data || {}, draf && draf._versi === 1 ? draf : {});
    if (!isian.kode_prov && INFO.prov_default) { isian.kode_prov = INFO.prov_default; isian.kode_kab = isian.kode_kab || INFO.kab_default; }
    if (s.baru && !isian.tahun_masuk) isian.tahun_masuk = String(new Date().getFullYear());
    Object.keys(berkas).forEach(function (k) { delete berkas[k]; });
    langkah = 0;
    tampil('v-form'); gambarStatus(); gambarLangkah();
  }

  function gambarStatus() {
    const w = $('#status-isian'), i = sesi.isian;
    if (!i) { w.innerHTML = sesi.baru ? '<div class="info-status Menunggu" style="background:var(--emas-muda)"><span>ℹ</span><span>Anda mengisi sebagai <b>data baru</b>. Admin akan mencocokkan dengan data kampus sebelum menyimpan.</span></div>' : ''; return; }
    const teks = { Menunggu: 'Isian Anda tanggal ' + tgl(String(i.diajukan_pada).slice(0, 10)) + ' <b>sedang menunggu pemeriksaan admin</b>. Bila dikirim lagi, isian lama diganti.',
      Ditolak: 'Isian terakhir <b>ditolak</b>' + (i.catatan ? ': ' + esc(i.catatan) : '.') + ' Silakan perbaiki lalu kirim ulang.',
      Disetujui: 'Isian terakhir <b>sudah disetujui</b> dan tersimpan. Anda boleh memperbarui lagi bila ada perubahan.' }[i.status] || '';
    w.innerHTML = teks ? '<div class="info-status ' + esc(i.status) + '"><span>' + ({ Menunggu: '⏳', Ditolak: '✕', Disetujui: '✓' }[i.status] || '') + '</span><span>' + teks + '</span></div>' : '';
  }

  // ---------- Formulir ----------
  const LANGKAH = [
    { judul: 'Data diri', ket: 'Tulis sesuai ijazah / akta kelahiran.', isi: htmlDiri },
    { judul: 'Alamat asal', ket: 'Pilih wilayah bertingkat sampai desa, lalu tulis jalan atau dusun.', isi: htmlAlamat },
    { judul: 'Orang tua / wali', ket: 'Nomor orang tua dipakai pondok untuk menghubungi keluarga.', isi: htmlOrtu },
    { judul: 'Berkas & kirim', ket: 'Unggah berkas bila ada (opsional), periksa ringkasan, lalu kirim.', isi: htmlBerkas }
  ];

  function f(o) {
    const v = isian[o.nama] == null ? '' : isian[o.nama];
    let input;
    if (o.opsi) input = '<select id="i-' + o.nama + '" name="' + o.nama + '"><option value="">' + esc(o.kosong || '— Pilih —') + '</option>' +
      o.opsi.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>';
    else input = '<input id="i-' + o.nama + '" name="' + o.nama + '" type="' + (o.tipe || 'text') + '" value="' + esc(v) + '"' + (o.attr || '') + (o.kunci ? ' readonly' : '') + '>';
    return '<div class="field' + (o.penuh ? ' penuh' : '') + '" data-f="' + o.nama + '"><label for="i-' + o.nama + '">' + esc(o.label) + (o.wajib ? ' <span class="w">*</span>' : '') + '</label>' + input +
      (o.bantu ? '<span class="bantu">' + esc(o.bantu) + '</span>' : '') + '<span class="pesan" hidden></span></div>';
  }
  function htmlDiri() {
    const nomor = INFO.istilah.nomor;
    return '<div class="grid">' +
      (sesi.baru ? f({ nama: 'nis', label: nomor + ' (bila sudah punya)', attr: ' autocapitalize="characters" maxlength="30"' }) +
        f({ nama: 'tahun_masuk', label: 'Tahun masuk', wajib: true, tipe: 'number', attr: ' inputmode="numeric" min="' + INFO.tahun_min + '" max="' + INFO.tahun_maks + '"' })
        : f({ nama: 'nis', label: nomor, kunci: true, bantu: nomor + ' hanya bisa diubah admin.' }) + '<div></div>') +
      f({ nama: 'nama_lengkap', label: 'Nama lengkap', wajib: true, penuh: true, attr: ' autocomplete="name" maxlength="100"' }) +
      f({ nama: 'jenis_kelamin', label: 'Jenis kelamin', wajib: true, opsi: [['L', 'Laki-laki'], ['P', 'Perempuan']] }) +
      f({ nama: 'nisn', label: 'NISN (opsional)', bantu: '10 digit, dari ijazah SMA/MA.', attr: ' inputmode="numeric" maxlength="10"' }) +
      f({ nama: 'tempat_lahir', label: 'Tempat lahir', wajib: true }) +
      f({ nama: 'tanggal_lahir', label: 'Tanggal lahir', wajib: true, tipe: 'date' }) +
      f({ nama: 'no_hp', label: 'No. HP/WA Anda', wajib: true, tipe: 'tel', bantu: 'Contoh 0812 3456 7890', attr: ' inputmode="tel" autocomplete="tel"' }) +
      f({ nama: 'status_tinggal', label: 'Status tinggal', wajib: true, opsi: [['Mukim', 'Mukim (asrama)'], ['Non Mukim', 'Non Mukim (pulang-pergi)']] }) + '</div>';
  }
  function htmlAlamat() {
    return '<div class="grid">' +
      f({ nama: 'kode_prov', label: 'Provinsi', wajib: true, opsi: [], kosong: 'Memuat…' }) +
      f({ nama: 'kode_kab', label: 'Kabupaten / kota', wajib: true, opsi: [] }) +
      f({ nama: 'kode_kec', label: 'Kecamatan', wajib: true, opsi: [] }) +
      f({ nama: 'kode_desa', label: 'Desa / kelurahan', wajib: true, opsi: [] }) +
      f({ nama: 'alamat_jalan', label: 'Jalan / dusun / nomor rumah', wajib: true, penuh: true, attr: ' autocomplete="street-address" maxlength="150"' }) +
      f({ nama: 'rt', label: 'RT', attr: ' inputmode="numeric" maxlength="3"' }) + f({ nama: 'rw', label: 'RW', attr: ' inputmode="numeric" maxlength="3"' }) + '</div>';
  }
  function htmlOrtu() {
    return '<div class="grid">' +
      f({ nama: 'nama_ayah', label: 'Nama ayah', wajib: true }) + f({ nama: 'nama_ibu', label: 'Nama ibu', wajib: true }) +
      f({ nama: 'nama_wali', label: 'Nama wali (bila ada)' }) +
      f({ nama: 'no_hp_wali', label: 'No. HP/WA orang tua/wali', wajib: true, tipe: 'tel', attr: ' inputmode="tel"' }) + '</div>';
  }
  function htmlBerkas() {
    const ada = (sesi.data && sesi.data.berkas) || {};
    const wil = [isian.nama_desa, isian.nama_kec, isian.nama_kab].filter(Boolean).join(', ');
    return '<div style="display:grid;gap:12px">' + INFO.berkas.map(function (b) {
      const baru = berkas[b.kode];
      return '<div class="unggah' + (baru ? ' ada' : '') + '" data-f="berkas_' + b.kode + '"><div class="ik"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg></div>' +
        '<div class="tx"><b>' + esc(b.label) + '</b><small>' + (baru ? esc(baru.nama) + ' · ' + Math.max(1, Math.round(baru.ukuran / 1024)) + ' KB' : (ada[b.kode] ? '<span class="berkas-ada">✓ Sudah ada di data</span> · unggah untuk mengganti' : 'PDF, JPG, atau PNG · opsional')) + '</small></div>' +
        '<label class="btn btn-kecil' + (baru || ada[b.kode] ? '' : ' btn-utama') + '">' + (baru || ada[b.kode] ? 'Ganti' : 'Pilih') + '<input type="file" class="sr" data-berkas="' + b.kode + '" accept="application/pdf,image/jpeg,image/png"></label></div>';
    }).join('') + '</div>' +
      '<div class="panel" style="margin-top:22px;box-shadow:none"><h3 style="font-size:18px;margin-bottom:12px">Ringkasan</h3><dl class="ringkasan">' +
      [[INFO.istilah.nomor, isian.nis || (sesi.baru ? 'belum ada' : '-')], ['Nama', isian.nama_lengkap], ['Lahir', (isian.tempat_lahir || '-') + ', ' + tgl(isian.tanggal_lahir)],
        ['No. HP/WA', isian.no_hp], ['Status tinggal', isian.status_tinggal], ['Alamat', [isian.alamat_jalan, wil].filter(Boolean).join(', ')],
        ['Orang tua', (isian.nama_ayah || '-') + ' & ' + (isian.nama_ibu || '-')], ['HP orang tua', isian.no_hp_wali]]
        .map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1] || '-') + '</dd>'; }).join('') + '</dl></div>' +
      '<label class="setuju" style="margin-top:16px" data-f="setuju"><input type="checkbox" name="setuju"' + (isian.setuju ? ' checked' : '') + '><span>Saya menyatakan data ini benar dan dapat dipertanggungjawabkan.</span></label>';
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

  function simpanDraf() { const d = Object.assign({ _versi: 1 }, isian); delete d.setuju; delete d.berkas; lokal.set(kunciDraf(), d); }

  function ikatLangkah() {
    const w = $('#isi-langkah');
    $$('input:not([type=file]),select', w).forEach(function (i) {
      if (/^kode_/.test(i.name)) return;                       // wilayah diatur muatWilayah()
      const ev = i.tagName === 'SELECT' || i.type === 'checkbox' ? 'change' : 'input';
      i.addEventListener(ev, function () { isian[i.name] = i.type === 'checkbox' ? i.checked : i.value; simpanDraf(); tandai(i.name, ''); });
    });
    $$('[data-berkas]', w).forEach(function (i) {
      i.addEventListener('change', async function () {
        const file = i.files[0]; if (!file) return;
        try { berkas[i.dataset.berkas] = await siapkanBerkas(file); gambarLangkah(); } catch (e) { tampilGalat(e.message); }
      });
    });
    if (langkah === 1) muatWilayah();
  }

  // Wilayah bertingkat (data wilayah SINAYA)
  const cacheWil = {};
  function ambilWil(level, induk) {
    const k = level + '|' + induk;
    if (!cacheWil[k]) cacheWil[k] = panggil('mandiri.wilayah', { level: level, induk: induk }).catch(function (e) { delete cacheWil[k]; throw e; });
    return cacheWil[k];
  }
  async function isiSelect(nama, level, induk, nilai) {
    const s = $('#i-' + nama); if (!s) return;
    s.disabled = true;
    if (level !== 'prov' && !induk) { s.innerHTML = '<option value="">' + { kab: '— Pilih provinsi dulu —', kec: '— Pilih kabupaten dulu —', desa: '— Pilih kecamatan dulu —' }[level] + '</option>'; return; }
    s.innerHTML = '<option value="">Memuat…</option>';
    let list = [];
    try { list = await ambilWil(level, induk); } catch (e) { s.innerHTML = '<option value="">Gagal memuat — coba lagi</option>'; s.disabled = false; return; }
    if (!s.isConnected) return;
    s.innerHTML = '<option value="">— Pilih —</option>' + list.map(function (x) { return '<option value="' + esc(x.k) + '"' + (x.k === nilai ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('');
    s.disabled = false;
  }
  async function muatWilayah() {
    const urut = [['kode_prov', 'prov', 'nama_prov'], ['kode_kab', 'kab', 'nama_kab'], ['kode_kec', 'kec', 'nama_kec'], ['kode_desa', 'desa', 'nama_desa']];
    await isiSelect('kode_prov', 'prov', '', isian.kode_prov);
    for (let i = 1; i < urut.length; i++) await isiSelect(urut[i][0], urut[i][1], isian[urut[i - 1][0]] || '', isian[urut[i][0]]);
    urut.forEach(function (u, i) {
      const s = $('#i-' + u[0]); if (!s) return;
      if (s.value) isian[u[2]] = s.options[s.selectedIndex].text;
      s.addEventListener('change', function () {
        isian[u[0]] = s.value; isian[u[2]] = s.value ? s.options[s.selectedIndex].text : '';
        for (let j = i + 1; j < urut.length; j++) { isian[urut[j][0]] = ''; isian[urut[j][2]] = ''; }
        simpanDraf(); tandai(u[0], '');
        if (i + 1 < urut.length) { isiSelect(urut[i + 1][0], urut[i + 1][1], s.value, ''); for (let j = i + 2; j < urut.length; j++) isiSelect(urut[j][0], urut[j][1], '', ''); }
      });
    });
  }

  // Berkas: foto dari HP diperkecil agar < 2 MB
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
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error('Gambar tidak dapat dibaca. Coba foto ulang.')); };
      img.src = url;
    });
  }
  async function siapkanBerkas(file) {
    let mime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
    if (['application/pdf', 'image/jpeg', 'image/png'].indexOf(mime) < 0) throw new Error('"' + file.name + '" tidak didukung. Gunakan PDF, JPG, atau PNG.');
    let blob = file;
    if (mime !== 'application/pdf' && file.size > 600 * 1024) {
      blob = await kecilkan(file, 1800, 0.82);
      if (blob.size > MAKS) blob = await kecilkan(file, 1300, 0.65);
      mime = 'image/jpeg';
    }
    if (blob.size > MAKS) throw new Error('"' + file.name + '" lebih dari 2 MB. Perkecil atau pindai ulang.');
    return { nama: file.name, mime: mime, base64: await bacaBase64(blob), ukuran: blob.size };
  }

  // Pemeriksaan per langkah (server tetap memeriksa ulang)
  function tandai(nama, pesan) {
    const w = $('[data-f="' + nama + '"]'); if (!w) return;
    w.classList.toggle('salah', !!pesan);
    const p = $('.pesan', w); if (p) { p.hidden = !pesan; p.textContent = pesan; }
  }
  function tampilGalat(pesan) { const g = $('#galat-form'); g.textContent = pesan; g.hidden = false; g.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  function periksa(i) {
    const s = isian, salah = {}, ada = function (k, n) { return String(s[k] || '').trim().length >= (n || 1); };
    const hp = function (v) { const d = String(v || '').replace(/\D/g, '').replace(/^62/, '').replace(/^0/, ''); return /^8\d{7,12}$/.test(d); };
    if (i === 0) {
      if (sesi.baru && !/^\d{4}$/.test(String(s.tahun_masuk || ''))) salah.tahun_masuk = 'Isi tahun masuk, contoh 2026.';
      if (!ada('nama_lengkap', 3)) salah.nama_lengkap = 'Tulis nama lengkap.';
      if (!s.jenis_kelamin) salah.jenis_kelamin = 'Pilih jenis kelamin.';
      if (s.nisn && !/^\d{10}$/.test(s.nisn)) salah.nisn = 'NISN 10 digit atau kosongkan.';
      if (!ada('tempat_lahir', 2)) salah.tempat_lahir = 'Wajib diisi.';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s.tanggal_lahir || '')) salah.tanggal_lahir = 'Pilih tanggal lahir.';
      if (!hp(s.no_hp)) salah.no_hp = 'Nomor HP/WA tidak valid.';
      if (!s.status_tinggal) salah.status_tinggal = 'Pilih status tinggal.';
    }
    if (i === 1) {
      ['kode_prov', 'kode_kab', 'kode_kec', 'kode_desa'].forEach(function (k) { if (!s[k]) salah[k] = 'Pilih dari daftar.'; });
      if (!ada('alamat_jalan', 3)) salah.alamat_jalan = 'Tulis jalan atau dusun.';
    }
    if (i === 2) {
      if (!ada('nama_ayah', 3)) salah.nama_ayah = 'Wajib diisi.';
      if (!ada('nama_ibu', 3)) salah.nama_ibu = 'Wajib diisi.';
      if (!hp(s.no_hp_wali)) salah.no_hp_wali = 'Nomor HP/WA tidak valid.';
    }
    if (i === 3 && !s.setuju) salah.setuju = 'Centang pernyataan kebenaran data.';
    Object.keys(salah).forEach(function (k) { tandai(k, salah[k]); });
    const n = Object.keys(salah);
    if (n.length) { tampilGalat(n.map(function (k) { return salah[k]; }).join(' ')); const el = $('[data-f="' + n[0] + '"] input, [data-f="' + n[0] + '"] select'); if (el && el.focus) el.focus({ preventScroll: true }); }
    return !n.length;
  }

  async function maju() {
    if (!periksa(langkah)) return;
    if (langkah < LANGKAH.length - 1) { langkah++; gambarLangkah(); return; }
    await proses($('#b-maju'), 'Mengirim… jangan tutup halaman', async function () {
      const kirim = { unit: INFO.unit, situs: $('[name=situs]').value, data: Object.assign({}, isian), berkas: {} };
      delete kirim.data.berkas; delete kirim.data.setuju; delete kirim.data._versi;
      if (sesi.baru) kirim.baru = true; else kirim.token = sesi.token;
      Object.keys(berkas).forEach(function (k) { kirim.berkas[k] = { mime: berkas[k].mime, base64: berkas[k].base64 }; });
      try {
        await panggil('mandiri.kirim', kirim);
        lokal.del(kunciDraf());
        $('#sukses-ket').innerHTML = 'Terima kasih, <b>' + esc(isian.nama_lengkap) + '</b>. Data Anda sudah kami terima dan akan diperiksa admin ' + esc(INFO.singkat) + '.';
        sesi = null; isian = {};
        tampil('v-sukses');
      } catch (e) {
        if (e.kode === 'AUTH') { tampilGalat(e.message); setTimeout(function () { tampil('v-masuk'); $('#galat-masuk').hidden = false; $('#galat-masuk').textContent = 'Sesi habis. Masuk lagi — isian Anda tersimpan di HP ini.'; }, 1600); }
        else tampilGalat(e.message);
      }
    });
  }

  // ---------- Mulai ----------
  async function muatInfo() {
    try {
      const logo = lokal.get('mandiri_logo');
      INFO = await panggil('mandiri.info', { unit: UNIT, tanpa_logo: !!logo });
      if (INFO.logo) lokal.set('mandiri_logo', INFO.logo); else if (logo) INFO.logo = logo;
      gambarMasuk(); tampil('v-masuk');
    } catch (e) {
      $('#v-galat').innerHTML = '<h2 style="margin-bottom:10px">Halaman belum dapat dibuka</h2><p style="color:var(--teks-2)">' + esc(e.message) + '</p><button class="btn btn-utama" onclick="location.reload()">Coba lagi</button>';
      tampil('v-galat');
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('#f-masuk').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const nim = $('#m-nim').value.trim(), t = $('#m-tgl').value, g = $('#galat-masuk');
      g.hidden = true;
      if (!nim || !t) { g.textContent = 'Isi ' + INFO.istilah.nomor + ' dan tanggal lahir.'; g.hidden = false; return; }
      proses($('#b-masuk'), 'Memeriksa…', async function () {
        try {
          const r = await panggil('mandiri.masuk', { unit: INFO.unit, nim: nim, tanggal_lahir: t });
          lokal.set('mandiri_nim_' + INFO.unit, nim);
          mulaiForm({ token: r.token, baru: false, nim: r.data.nis, data: r.data, isian: r.isian });
        } catch (e) { g.textContent = e.message; g.hidden = false; }
      });
    });
    $('#b-baru').addEventListener('click', function () { mulaiForm({ baru: true, data: {}, isian: null }); });
    $('#b-maju').addEventListener('click', maju);
    $('#b-mundur').addEventListener('click', function () { if (langkah) { langkah--; gambarLangkah(); } });
    $('#b-keluar').addEventListener('click', function () { sesi = null; isian = {}; tampil('v-masuk'); });
    $('#ke-awal').addEventListener('click', function (e) { e.preventDefault(); if (!$('#v-form').hidden && !confirm('Kembali ke halaman masuk? Isian tersimpan di HP ini.')) return; sesi = null; tampil('v-masuk'); });
    $('#b-selesai').addEventListener('click', function () { tampil('v-masuk'); });
    window.addEventListener('beforeunload', function (e) { if (!$('#v-form').hidden && Object.keys(berkas).length) { e.preventDefault(); e.returnValue = ''; } });
    muatInfo();
  });
})();
