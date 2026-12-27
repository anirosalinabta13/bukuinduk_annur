/*
 * ui.js — komponen antarmuka: toast, modal, tabel, formulir, tab,
 * alamat bertingkat, Excel (SheetJS), berkas & pratinjau.
 */
const UI = (function () {
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

  function tgl(ymd) {
    const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? Number(m[3]) + ' ' + BULAN[Number(m[2]) - 1] + ' ' + m[1] : (ymd || '-');
  }
  function angka(n) { return Number(n || 0).toLocaleString('id-ID'); }
  function hariIni() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  // ---------- Toast ----------
  function toast(pesan, jenis) {
    const w = $('#toast-wadah');
    const t = el('<div class="toast ' + (jenis || 'info') + '">' + esc(pesan) + '</div>');
    w.appendChild(t);
    setTimeout(function () { t.remove(); }, jenis === 'galat' ? 6500 : 3800);
  }
  function galat(e) { toast((e && e.message) || String(e), 'galat'); }

  // ---------- Pil status ----------
  const WARNA = {
    'Aktif': 'hijau', 'Diterima': 'hijau', 'Dibuka': 'hijau', 'Siap': 'hijau', 'Berlaku': 'hijau', 'Naik': 'hijau',
    'Menunggu Verval': 'kuning', 'Menunggu': 'kuning', 'Peringatan': 'kuning', 'Tinggal': 'kuning',
    'Dikembalikan': 'merah', 'Gagal': 'merah', 'Penuh': 'merah', 'Keluar': 'merah',
    'Draft Dicetak': 'biru', 'Pindah': 'biru', 'Lulus': 'biru', 'Baru': 'biru', 'Perbarui': 'biru',
    'Belum Dicetak': 'abu', 'Nonaktif': 'abu', 'Arsip': 'abu', 'Selesai': 'abu', 'Ditutup': 'abu', 'Dibatalkan': 'abu',
    'Mukim': 'oranye', 'Non Mukim': 'abu'
  };
  function pil(teks, warna) { return teks ? '<span class="pil ' + (warna || WARNA[teks] || 'abu') + '">' + esc(teks) + '</span>' : ''; }

  // ---------- Tombol dengan spinner ----------
  async function proses(btn, fn) {
    if (btn && btn.disabled) return;
    const asli = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="putar"></span> ' + (btn.dataset.proses || 'Memproses…'); }
    try { return await fn(); }
    catch (e) { galat(e); }
    finally { if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = asli; } }
  }

  // ---------- Modal ----------
  function modal(o) {
    const w = $('#modal-wadah');
    const latar = el('<div class="modal-latar"><div class="modal ' + (o.lebar ? 'lebar' : '') + '">' +
      '<div class="modal-kepala"><h3>' + esc(o.judul || '') + '</h3><button class="tutup-x" aria-label="Tutup">×</button></div>' +
      '<div class="modal-isi"></div><div class="modal-kaki"></div></div></div>');
    const isi = $('.modal-isi', latar), kaki = $('.modal-kaki', latar);
    if (typeof o.isi === 'string') isi.innerHTML = o.isi; else if (o.isi) isi.appendChild(o.isi);
    const api = { el: latar, isi: isi, tutup: function () { latar.remove(); if (o.saatTutup) o.saatTutup(); } };
    (o.tombol || [{ label: 'Tutup' }]).forEach(function (t) {
      const b = el('<button class="btn ' + (t.kelas || '') + '">' + esc(t.label) + '</button>');
      b.addEventListener('click', async function () {
        if (!t.klik) return api.tutup();
        let gagal = false;
        const hasil = await proses(b, async function () {
          try { return await t.klik(api); } catch (e) { gagal = true; throw e; }
        });
        if (!gagal && hasil !== false && t.tutup !== false) api.tutup();
      });
      kaki.appendChild(b);
    });
    if (!(o.tombol || [1]).length) kaki.remove();
    $('.tutup-x', latar).addEventListener('click', api.tutup);
    w.appendChild(latar);
    return api;
  }

  function konfirmasi(o) {
    return new Promise(function (ok) {
      let jawab = false;
      modal({
        judul: o.judul || 'Konfirmasi', isi: '<p style="margin:0">' + (o.html || esc(o.pesan || 'Lanjutkan?')) + '</p>',
        saatTutup: function () { ok(jawab); },
        tombol: [{ label: 'Batal' }, { label: o.ok || 'Ya, lanjutkan', kelas: o.bahaya ? 'btn-bahaya' : 'btn-utama', klik: function () { jawab = true; } }]
      });
    });
  }

  // ---------- Tabel berhalaman ----------
  function tabel(wadah, o) {
    let data = o.data || [], hal = 1;
    const per = o.perHalaman || 25;
    function render() {
      const total = data.length, maks = Math.max(1, Math.ceil(total / per));
      if (hal > maks) hal = maks;
      const mulai = (hal - 1) * per, potong = o.semua ? data : data.slice(mulai, mulai + per);
      let h = '<div class="tabel-wadah"><table class="tbl"><thead><tr>' + (o.nomor === false ? '' : '<th style="width:44px">No</th>') +
        o.kolom.map(function (k) { return '<th' + (k.kelas ? ' class="' + k.kelas + '"' : '') + (k.lebar ? ' style="width:' + k.lebar + '"' : '') + '>' + k.judul + '</th>'; }).join('') + '</tr></thead><tbody>';
      if (!total) h += '<tr><td colspan="' + (o.kolom.length + 1) + '" class="kosong">' + esc(o.kosong || 'Belum ada data.') + '</td></tr>';
      potong.forEach(function (r, i) {
        h += '<tr data-i="' + (o.semua ? i : mulai + i) + '"' + (o.klikBaris ? ' class="klik"' : '') + '>' + (o.nomor === false ? '' : '<td class="no">' + ((o.semua ? 0 : mulai) + i + 1) + '</td>') +
          o.kolom.map(function (k) { return '<td' + (k.kelas ? ' class="' + k.kelas + '"' : '') + '>' + (k.isi ? k.isi(r) : esc(r[k.field])) + '</td>'; }).join('') + '</tr>';
      });
      h += '</tbody>' + (o.kaki && total ? '<tfoot>' + o.kaki(data) + '</tfoot>' : '') + '</table></div>';
      if (!o.semua && total > per) {
        h += '<div class="tabel-kaki">Menampilkan ' + (mulai + 1) + '–' + Math.min(mulai + per, total) + ' dari ' + angka(total) + ' data' +
          '<div class="hal"><button class="btn btn-kecil" data-hal="awal"' + (hal === 1 ? ' disabled' : '') + '>«</button>' +
          '<button class="btn btn-kecil" data-hal="mundur"' + (hal === 1 ? ' disabled' : '') + '>‹</button>' +
          '<span style="padding:6px 8px">' + hal + ' / ' + maks + '</span>' +
          '<button class="btn btn-kecil" data-hal="maju"' + (hal === maks ? ' disabled' : '') + '>›</button>' +
          '<button class="btn btn-kecil" data-hal="akhir"' + (hal === maks ? ' disabled' : '') + '>»</button></div></div>';
      } else if (total) {
        h += '<div class="tabel-kaki">Menampilkan ' + (total ? 1 : 0) + '–' + total + ' dari ' + angka(total) + ' data</div>';
      }
      wadah.innerHTML = h;
      $$('[data-hal]', wadah).forEach(function (b) {
        b.addEventListener('click', function () {
          const a = b.dataset.hal;
          hal = a === 'awal' ? 1 : a === 'akhir' ? maks : a === 'maju' ? hal + 1 : hal - 1;
          render();
        });
      });
      if (o.klikBaris) $$('tbody tr[data-i]', wadah).forEach(function (tr) {
        tr.addEventListener('click', function (ev) { if (ev.target.closest('button,a,input,label')) return; o.klikBaris(data[Number(tr.dataset.i)]); });
      });
      if (o.setelah) o.setelah(wadah, data);
    }
    render();
    return { setData: function (d, tetapHal) { data = d; if (!tetapHal) hal = 1; render(); }, data: function () { return data; }, render: render };
  }

  // ---------- Formulir ----------
  function field(f) {
    const id = 'f_' + f.nama + '_' + Math.random().toString(36).slice(2, 7);
    const wajib = f.wajib ? ' <span class="wajib">*</span>' : '';
    const attr = (f.wajib ? ' data-wajib="1"' : '') + (f.disabled ? ' disabled' : '') + (f.readonly ? ' readonly' : '') +
      (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') + (f.attr || '');
    const nilai = f.nilai === undefined || f.nilai === null ? '' : f.nilai;
    let input;
    if (f.tipe === 'select') {
      input = '<select id="' + id + '" name="' + f.nama + '"' + attr + '>' + (f.kosong !== false ? '<option value="">' + esc(f.kosong || '— Pilih —') + '</option>' : '') +
        (f.opsi || []).map(function (o) {
          const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
          return '<option value="' + esc(v) + '"' + (String(v) === String(nilai) ? ' selected' : '') + '>' + esc(l) + '</option>';
        }).join('') + '</select>';
    } else if (f.tipe === 'textarea') {
      input = '<textarea id="' + id + '" name="' + f.nama + '"' + attr + '>' + esc(nilai) + '</textarea>';
    } else if (f.tipe === 'cek') {
      return '<div class="field' + (f.penuh ? ' penuh' : '') + '"><label class="cek"><input type="checkbox" name="' + f.nama + '"' + (nilai ? ' checked' : '') + attr + '> ' + esc(f.label) + '</label>' +
        (f.bantuan ? '<div class="bantuan">' + esc(f.bantuan) + '</div>' : '') + '</div>';
    } else {
      input = '<input id="' + id + '" type="' + (f.tipe || 'text') + '" name="' + f.nama + '" value="' + esc(nilai) + '"' + attr + '>';
    }
    return '<div class="field' + (f.penuh ? ' penuh' : '') + '"><label class="lbl" for="' + id + '">' + esc(f.label) + wajib + '</label>' + input +
      (f.bantuan ? '<div class="bantuan">' + esc(f.bantuan) + '</div>' : '') + '</div>';
  }

  function bacaForm(root) {
    const o = {};
    $$('input[name],select[name],textarea[name]', root).forEach(function (i) {
      if (i.type === 'checkbox') o[i.name] = i.checked;
      else o[i.name] = i.value.trim();
    });
    return o;
  }

  /** Validasi isian wajib; kembalikan pesan galat pertama atau ''. */
  function cekWajib(root) {
    let pesan = '';
    $$('[data-wajib]', root).forEach(function (i) {
      const f = i.closest('.field');
      const kosong = i.type === 'checkbox' ? !i.checked : !i.value.trim();
      if (f) f.classList.toggle('galat', kosong);
      if (kosong && !pesan) {
        const lbl = f ? $('.lbl', f) : null;
        pesan = (lbl ? lbl.textContent.replace('*', '').trim() : i.name) + ' wajib diisi.';
      }
    });
    return pesan;
  }

  // ---------- Tab ----------
  function tabs(wadah, daftar, aktif, saatGanti) {
    const kepala = el('<div class="tab-kepala"></div>');
    daftar.forEach(function (t, i) {
      const b = el('<button type="button" data-tab="' + t.id + '">' + (t.nomor ? '<span class="nomor">' + (i + 1) + '</span>' : '') + esc(t.label) + '</button>');
      b.addEventListener('click', function () { pilih(t.id); });
      kepala.appendChild(b);
    });
    wadah.appendChild(kepala);
    function pilih(id) {
      $$('button', kepala).forEach(function (b) { b.classList.toggle('aktif', b.dataset.tab === id); });
      if (saatGanti) saatGanti(id);
    }
    pilih(aktif || daftar[0].id);
    return { pilih: pilih, kepala: kepala };
  }

  // ---------- Skeleton ----------
  function skeleton(wadah, n) {
    wadah.innerHTML = '<div class="kartu"><div class="kartu-isi">' + new Array(n || 6).fill(0).map(function (_, i) { return '<div class="skel" style="width:' + (60 + (i * 13) % 40) + '%"></div>'; }).join('') + '</div></div>';
  }

  // ---------- Alamat bertingkat (Provinsi → Kab → Kec → Desa) ----------
  const LEVEL = [['prov', 'Provinsi'], ['kab', 'Kabupaten/Kota'], ['kec', 'Kecamatan'], ['desa', 'Desa/Kelurahan']];

  async function wilayah(level, induk) {
    const kunci = 'wil2_' + level + '_' + (induk || '');
    try {
      const c = JSON.parse(localStorage.getItem(kunci) || 'null');
      if (c && c.t > Date.now() - 30 * 864e5) return c.d;
    } catch (e) { /* abaikan */ }
    const d = await API.ambil('wilayah.anak', { level: level, induk: induk || '' });
    try { if (d.length) localStorage.setItem(kunci, JSON.stringify({ t: Date.now(), d: d })); } catch (e) { /* penyimpanan penuh */ }
    return d;
  }

  function alamat(wadah, nilai, opsi) {
    opsi = opsi || {};
    nilai = nilai || {};
    const def = (typeof App !== 'undefined' && App.boot && App.boot.pengaturan) || {};
    const awal = {
      prov: nilai.kode_prov || (nilai.kode_desa ? '' : def.PROV_DEFAULT || ''),
      kab: nilai.kode_kab || (nilai.kode_desa ? '' : def.KAB_DEFAULT || ''),
      kec: nilai.kode_kec || '', desa: nilai.kode_desa || ''
    };
    wadah.innerHTML = LEVEL.map(function (l) {
      return '<div class="field"><label class="lbl">' + l[1] + (opsi.wajib && l[0] === 'desa' ? ' <span class="wajib">*</span>' : '') + '</label>' +
        '<select data-level="' + l[0] + '"' + (opsi.wajib && l[0] === 'desa' ? ' data-wajib="1"' : '') + (opsi.disabled ? ' disabled' : '') + '><option value="">— Pilih —</option></select></div>';
    }).join('');
    const sel = {};
    LEVEL.forEach(function (l) { sel[l[0]] = $('select[data-level="' + l[0] + '"]', wadah); });

    async function isi(level, induk, pilih) {
      const s = sel[level];
      s.innerHTML = '<option value="">Memuat…</option>';
      try {
        const d = level === 'prov' ? await wilayah('prov', '') : (induk ? await wilayah(level, induk) : []);
        s.innerHTML = '<option value="">— Pilih —</option>' + d.map(function (x) { return '<option value="' + esc(x.k) + '"' + (x.k === pilih ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('');
        if (pilih && s.value !== pilih) s.value = '';
      } catch (e) {
        s.innerHTML = '<option value="">Gagal memuat</option>';
        galat(e);
      }
    }
    function kosongkan(dari) {
      const i = LEVEL.findIndex(function (l) { return l[0] === dari; });
      LEVEL.slice(i).forEach(function (l) { sel[l[0]].innerHTML = '<option value="">— Pilih —</option>'; });
    }
    sel.prov.addEventListener('change', function () { kosongkan('kab'); if (sel.prov.value) isi('kab', sel.prov.value, ''); });
    sel.kab.addEventListener('change', function () { kosongkan('kec'); if (sel.kab.value) isi('kec', sel.kab.value, ''); });
    sel.kec.addEventListener('change', function () { kosongkan('desa'); if (sel.kec.value) isi('desa', sel.kec.value, ''); });

    const siap = (async function () {
      // Bila hanya kode desa tersimpan, turunkan kode induk dari format kode (11.01.01.2001)
      if (awal.desa && !awal.kec) {
        const b = awal.desa.split('.');
        awal.prov = b[0]; awal.kab = b.slice(0, 2).join('.'); awal.kec = b.slice(0, 3).join('.');
      }
      await isi('prov', '', awal.prov);
      if (awal.prov) await isi('kab', awal.prov, awal.kab);
      if (awal.kab) await isi('kec', awal.kab, awal.kec);
      if (awal.kec) await isi('desa', awal.kec, awal.desa);
    })();

    return {
      siap: siap,
      nilai: function () {
        const o = {};
        LEVEL.forEach(function (l) {
          const s = sel[l[0]], opt = s.options[s.selectedIndex];
          o['kode_' + l[0]] = s.value;
          o['nama_' + l[0]] = s.value && opt ? opt.textContent : '';
        });
        return o;
      }
    };
  }

  // ---------- Berkas ----------
  function pilihBerkas(accept) {
    return new Promise(function (ok) {
      const i = document.createElement('input');
      i.type = 'file'; i.accept = accept || '';
      i.addEventListener('change', function () { ok(i.files[0] || null); });
      i.click();
    });
  }

  function keBase64(blob) {
    return new Promise(function (ok, gagal) {
      const r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1]); };
      r.onerror = function () { gagal(new Error('Berkas tidak dapat dibaca.')); };
      r.readAsDataURL(blob);
    });
  }

  function kompresGambar(file, maksSisi, kualitas, tipe) {
    return new Promise(function (ok, gagal) {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = function () {
        const s = Math.min(1, maksSisi / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        const ctx = c.getContext('2d');
        if (tipe !== 'image/png') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok(b) : gagal(new Error('Gagal mengompres gambar.')); }, tipe || 'image/jpeg', kualitas || 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Gambar tidak dapat dibaca.')); };
      img.src = url;
    });
  }

  /** Baca berkas → {nama, mime, base64}. Gambar dikompres otomatis. */
  async function bacaBerkas(file, opsi) {
    opsi = opsi || {};
    const maks = opsi.maks || 2 * 1024 * 1024;
    const boleh = opsi.tipe || ['application/pdf', 'image/jpeg', 'image/png'];
    let mime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
    if (boleh.indexOf(mime) < 0) throw new Error('Jenis berkas tidak didukung. Gunakan ' + (opsi.labelTipe || 'PDF atau JPG/PNG') + '.');
    let blob = file;
    if (mime.indexOf('image/') === 0 && opsi.kompres !== false) {
      const tipe = opsi.png ? 'image/png' : 'image/jpeg';
      blob = await kompresGambar(file, opsi.sisi || 1600, 0.82, tipe);
      if (blob.size > maks) blob = await kompresGambar(file, 1200, 0.6, tipe);
      mime = tipe;
    }
    if (blob.size > maks) throw new Error('Ukuran berkas melebihi ' + Math.round(maks / 1048576) + ' MB.');
    return { nama: file.name, mime: mime, base64: await keBase64(blob) };
  }

  function blobDari(b64, mime) {
    const bin = atob(b64), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function unduhBase64(nama, mime, b64) {
    const url = URL.createObjectURL(blobDari(b64, mime));
    const a = document.createElement('a');
    a.href = url; a.download = nama;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function pratinjau(f, judul) {
    const url = URL.createObjectURL(blobDari(f.base64, f.mime));
    const isi = f.mime.indexOf('image/') === 0
      ? '<img class="pratinjau-img" src="' + url + '" alt="pratinjau">'
      : '<iframe class="pratinjau" src="' + url + '" title="pratinjau"></iframe>';
    modal({
      judul: judul || f.nama, lebar: true, isi: isi, saatTutup: function () { URL.revokeObjectURL(url); },
      tombol: [{ label: 'Unduh', kelas: 'btn-navy', tutup: false, klik: function () { unduhBase64(f.nama, f.mime, f.base64); return false; } }, { label: 'Tutup' }]
    });
  }

  // ---------- Excel (SheetJS) ----------
  function cekXlsx() { if (!window.XLSX) throw new Error('Pustaka Excel belum termuat. Muat ulang halaman.'); }

  /** rows: array objek; kolom: [[field, judul]] (opsional) */
  function unduhExcel(namaFile, rows, kolom, namaSheet) {
    cekXlsx();
    const k = kolom || (rows[0] ? Object.keys(rows[0]).map(function (x) { return [x, x]; }) : []);
    const aoa = [k.map(function (x) { return x[1]; })].concat(rows.map(function (r) { return k.map(function (x) { const v = r[x[0]]; return v === null || v === undefined ? '' : v; }); }));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = k.map(function (x) { return { wch: Math.max(10, String(x[1]).length + 2) }; });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, (namaSheet || 'Data').slice(0, 31));
    XLSX.writeFile(wb, namaFile);
  }

  /** Template import: semua sel ditulis sebagai teks agar angka nol di depan aman. */
  function unduhTemplate(namaFile, header, contoh, catatan) {
    cekXlsx();
    const aoa = [header].concat(contoh || []);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    Object.keys(ws).forEach(function (a) { if (a[0] !== '!') { ws[a].t = 's'; ws[a].v = String(ws[a].v); ws[a].z = '@'; } });
    ws['!cols'] = header.map(function (h) { return { wch: Math.max(14, h.length + 2) }; });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    if (catatan) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(catatan), 'Petunjuk');
    XLSX.writeFile(wb, namaFile);
  }

  async function bacaExcel(file) {
    cekXlsx();
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
    if (!aoa.length) return [];
    const head = aoa[0].map(function (h) { return String(h).trim().toLowerCase().replace(/\*/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); });
    const out = [];
    for (let i = 1; i < aoa.length; i++) {
      const r = aoa[i];
      if (!r.some(function (v) { return String(v).trim() !== ''; })) continue;
      const o = { __baris: i + 1 };
      head.forEach(function (h, j) {
        let v = r[j];
        if (v instanceof Date) v = v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
        o[h] = v === null || v === undefined ? '' : String(v).trim();
      });
      out.push(o);
    }
    return out;
  }

  // ---------- Grafik batang bertumpuk (CSS) ----------
  function grafikBatang(rows) {
    const maks = Math.max.apply(null, rows.map(function (r) { return r.mukim + r.non_mukim; }).concat([1]));
    return '<div class="grafik">' + rows.map(function (r) {
      const t = r.mukim + r.non_mukim;
      return '<div class="bar-baris"><div title="' + esc(r.label) + '" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(r.label) + '</div>' +
        '<div class="bar"><span class="s-mukim" style="width:' + (r.mukim / maks * 100) + '%" title="Mukim: ' + r.mukim + '"></span>' +
        '<span class="s-non" style="width:' + (r.non_mukim / maks * 100) + '%" title="Non Mukim: ' + r.non_mukim + '"></span></div>' +
        '<div class="num kanan">' + angka(t) + '</div></div>';
    }).join('') + '<div class="legenda"><span><i style="background:var(--emas)"></i>Mukim</span><span><i style="background:var(--oranye)"></i>Non Mukim</span></div></div>';
  }

  /**
   * Proses bertahap (per kelompok) dengan bilah progres — menghindari batas 6 menit Apps Script.
   * kerja(kelompok, indeksKelompok) → hasil per kelompok.
   */
  async function bertahap(o) {
    const items = o.items, ukuran = o.ukuran || 100;
    const total = items.length, hasil = [];
    const m = modal({ judul: o.judul || 'Memproses…', isi: '<p id="bt-teks">Menyiapkan…</p><div class="progres"><div id="bt-bar" style="width:0%"></div></div><p class="muted kecil mt">Jangan tutup halaman ini sampai selesai.</p>', tombol: [] });
    UI.$('.tutup-x', m.el).hidden = true;
    try {
      for (let i = 0, k = 0; i < total; i += ukuran, k++) {
        UI.$('#bt-teks', m.el).textContent = 'Memproses ' + Math.min(i + ukuran, total) + ' dari ' + total + '…';
        hasil.push(await o.kerja(items.slice(i, i + ukuran), k));
        UI.$('#bt-bar', m.el).style.width = Math.round(Math.min(i + ukuran, total) * 100 / total) + '%';
      }
    } finally { m.tutup(); }
    return hasil;
  }

  // ---------- Penataan layar HP (otomatis untuk semua halaman) ----------
  const HP = window.matchMedia ? window.matchMedia('(max-width: 640px)') : { matches: false };

  /** Tabel yang tidak muat di layar HP → baris jadi kartu "label: isi". */
  function tataTabel(t) {
    const kepala = $$('thead th', t).map(function (th) { return th.textContent.trim(); });
    // Judul kartu = kolom "Nama …" bila ada, selain itu kolom data pertama.
    const iNama = kepala.findIndex(function (k) { return /^nama\b/i.test(k); });
    $$('tbody tr', t).forEach(function (tr) {
      let i = 0, adaJudul = $(':scope > td.judul-kartu', tr) !== null;
      $$(':scope > td', tr).forEach(function (td) {
        const lbl = kepala[i] || '';
        if (!td.hasAttribute('data-label') && lbl && !td.classList.contains('kosong')) td.setAttribute('data-label', lbl);
        if (/^aksi$/i.test(lbl)) td.classList.add('aksi-kartu');
        const cocok = iNama >= 0 ? i === iNama : !td.classList.contains('no');
        if (!adaJudul && cocok && !td.classList.contains('kosong')) { td.classList.add('judul-kartu'); td.removeAttribute('data-label'); adaJudul = true; }
        const teks = td.textContent.trim();
        if ((!teks && !td.querySelector('img,button,input,select,svg')) || teks === '-') td.classList.add('kosong-isi');
        i += Number(td.getAttribute('colspan') || 1);
      });
    });
    // Tabel angka (rekap): tetap tabel, dipadatkan; tidak dijadikan daftar.
    if (t.dataset.angka === undefined) t.dataset.angka = tabelAngka(t) ? '1' : '0';
    if (t.dataset.angka === '1') {
      t.classList.add('tabel-angka'); t.classList.remove('tumpuk');
      const th0 = $('thead th', t);
      if (th0 && /^no$/i.test(th0.textContent.trim())) {
        th0.classList.add('th-no');
        $$('tfoot tr', t).forEach(function (tr) { const d = tr.firstElementChild; if (d && !d.textContent.trim() && !d.getAttribute('colspan')) d.classList.add('no'); });
      }
      return;
    }
    t.classList.remove('tumpuk');
    if (!HP.matches) return;
    const wadah = t.parentElement;
    if (wadah && t.offsetWidth && t.scrollWidth > wadah.clientWidth + 2) { t.classList.add('tumpuk'); $$('tbody tr', t).forEach(jadikanDaftar); }
  }

  /** ≥ 60 % sel (di luar 2 kolom pertama) berisi angka → tabel rekap. */
  function tabelAngka(t) {
    let n = 0, a = 0;
    $$('tbody tr', t).forEach(function (tr) {
      $$(':scope > td', tr).slice(2).forEach(function (td) {
        const x = td.textContent.trim(); if (!x) return; n++;
        if (/^-?[\d.,%]+$/.test(x)) a++;
      });
    });
    return n >= 4 && a / n >= 0.6;
  }

  const SVG_KANAN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const SVG_BAWAH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  /** Teks sel dengan spasi di antara bagian-bagiannya (mis. NIS dan NISN tidak menempel). */
  function teksSel(td) {
    const bagian = [], w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const t = w.currentNode.nodeValue.replace(/\s+/g, ' ').trim(); if (t) bagian.push(t); }
    return bagian.join(' ');
  }
  /** Baris → item daftar: nama + ringkasan 1 baris + ikon detail. */
  function jadikanDaftar(tr) {
    if (tr.dataset.daftar) return;
    const judul = $(':scope > td.judul-kartu', tr);
    if (!judul) return;
    tr.dataset.daftar = '1';
    const ringkas = [];
    $$(':scope > td', tr).forEach(function (td) {
      if (td === judul || td.classList.contains('no') || td.classList.contains('aksi-kartu') || td.classList.contains('kosong-isi')) return;
      const x = teksSel(td);
      if (x && x.length <= 26 && ringkas.length < 4 && ringkas.indexOf(x) < 0) ringkas.push(x);
    });
    if (ringkas.length) judul.appendChild(el('<div class="ringkas">' + esc(ringkas.join(' · ')) + '</div>'));
    // Ikon: ke halaman detail bila ada tautan "Detail", selain itu buka rincian di tempat.
    const lnk = $$('a[href^="#/"]', tr).find(function (a) { return /^detail$/i.test(a.textContent.trim()) || /\/detail\//.test(a.getAttribute('href')); });
    let ikon;
    if (lnk) ikon = el('<a class="ikon-detail" href="' + esc(lnk.getAttribute('href')) + '" aria-label="Lihat detail">' + SVG_KANAN + '</a>');
    else {
      ikon = el('<button type="button" class="ikon-detail buka-tutup" aria-label="Lihat rincian" aria-expanded="false">' + SVG_BAWAH + '</button>');
      ikon.addEventListener('click', function (ev) { ev.stopPropagation(); const b = tr.classList.toggle('terbuka'); ikon.setAttribute('aria-expanded', b ? 'true' : 'false'); });
    }
    judul.appendChild(ikon);
  }

  /** Baris filter berisi > 3 isian → di HP hanya kotak pertama yang tampil, sisanya di balik tombol "Filter". */
  function tataSaring(sr) {
    if (sr.dataset.siap) return;
    const isian = $$(':scope > input, :scope > select', sr);
    if (isian.length <= 3) return;
    sr.dataset.siap = '1';
    sr.classList.add('saring-lipat');
    const tb = el('<button type="button" class="btn saring-tombol" aria-expanded="false">Filter <span class="jml" hidden></span></button>');
    isian[0].insertAdjacentElement('afterend', tb);
    const hitung = function () {
      const n = isian.slice(1).filter(function (x) { return x.tagName === 'SELECT' ? x.value !== '' : x.value.trim() !== ''; }).length;
      const j = $('.jml', tb); j.textContent = n; j.hidden = !n;
    };
    tb.addEventListener('click', function () { const b = sr.classList.toggle('buka'); tb.setAttribute('aria-expanded', b ? 'true' : 'false'); });
    sr.addEventListener('change', hitung); sr.addEventListener('input', hitung);
    hitung();
  }

  let antreTata = 0;
  function tataHp() {
    if (antreTata) return;
    antreTata = requestAnimationFrame(function () {
      antreTata = 0;
      $$('.saring').forEach(tataSaring);
      $$('table.tbl').forEach(tataTabel);
    });
  }
  if (typeof MutationObserver !== 'undefined') {
    const mulai = function () { new MutationObserver(tataHp).observe(document.body, { childList: true, subtree: true }); tataHp(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
    let tunda = 0;
    window.addEventListener('resize', function () { clearTimeout(tunda); tunda = setTimeout(tataHp, 150); });
  }

  return {
    tataHp: tataHp,
    bertahap: bertahap,
    esc: esc, $: $, $$: $$, el: el, tgl: tgl, angka: angka, hariIni: hariIni, toast: toast, galat: galat, pil: pil, proses: proses,
    modal: modal, konfirmasi: konfirmasi, tabel: tabel, field: field, bacaForm: bacaForm, cekWajib: cekWajib, tabs: tabs, skeleton: skeleton,
    alamat: alamat, pilihBerkas: pilihBerkas, bacaBerkas: bacaBerkas, unduhBase64: unduhBase64, pratinjau: pratinjau,
    unduhExcel: unduhExcel, unduhTemplate: unduhTemplate, bacaExcel: bacaExcel, grafikBatang: grafikBatang
  };
})();
