/* hal-mandiri.js — antrean isian mandiri mahasiswa/peserta didik: periksa, setujui, tolak */
(function () {
  const esc = UI.esc;
  const WARNA = { Menunggu: 'kuning', Disetujui: 'hijau', Ditolak: 'merah' };
  const saring = { st: 'Menunggu' };
  const urlPublik = function (unit) { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'mandiri.html?unit=' + encodeURIComponent(unit); };

  function kotakTautan(units) {
    if (!units || !units.length) return '';
    return '<div class="kartu"><div class="kartu-kepala"><h3>Tautan untuk mahasiswa</h3></div><div class="kartu-isi" style="display:grid;gap:10px">' +
      units.map(function (u) {
        return '<div class="baris" style="flex-wrap:wrap;gap:8px;align-items:center"><span class="lencana">' + esc(u) + '</span>' +
          '<code class="kecil" style="flex:1;min-width:200px;word-break:break-all">' + esc(urlPublik(u)) + '</code>' +
          '<button class="btn btn-kecil" data-salin="' + esc(urlPublik(u)) + '">Salin</button>' +
          '<a class="btn btn-kecil" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Assalamu\'alaikum. Silakan lengkapi data Anda di SINAYA (masuk dengan NIM dan tanggal lahir): ' + urlPublik(u)) + '">Bagikan WA</a></div>';
      }).join('') + '<div class="kecil muted">Mahasiswa masuk dengan NIM + tanggal lahir. Yang belum terdaftar dapat mengisi sebagai data baru.</div></div></div>';
  }
  function ikatSalin(el) {
    UI.$$('[data-salin]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        (navigator.clipboard ? navigator.clipboard.writeText(b.dataset.salin) : Promise.reject()).then(function () { UI.toast('Tautan disalin.', 'sukses'); }, function () { UI.toast(b.dataset.salin); });
      });
    });
  }

  // ---------- Antrean ----------
  async function renderList(el, param, ctx) {
    const d = await API.ambil('mandiri.list', { status: saring.st });
    if (!ctx.aktif()) return;
    el.innerHTML = '<div class="kepala-hal"><h2>Isian Mandiri</h2>' + (d.buka ? UI.pil('Dibuka', 'hijau') : UI.pil('Ditutup', 'abu')) + '</div>' +
      (d.menunggu ? '<div class="peringatan kuning"><span>⏳</span><span><b>' + d.menunggu + '</b> isian menunggu pemeriksaan.</span></div>' : '') +
      '<div class="kartu"><div class="saring" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
      '<select id="f-st">' + ['Menunggu', 'Disetujui', 'Ditolak', 'Semua'].map(function (s) { return '<option' + (saring.st === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
      '<input type="search" id="f-q" placeholder="Cari nama / NIM…" value="' + esc(saring.q || '') + '"></div><div id="tbl"></div></div>' + kotakTautan(d.units);
    ikatSalin(el);
    const data = function () { const q = (saring.q || '').toLowerCase(); return d.rows.filter(function (r) { return !q || (r.nama + ' ' + r.nim).toLowerCase().indexOf(q) >= 0; }); };
    const t = UI.tabel(UI.$('#tbl', el), {
      data: data(), kosong: saring.st === 'Menunggu' ? 'Tidak ada isian yang menunggu.' : 'Belum ada isian.',
      klikBaris: function (r) { location.hash = '#/mandiri/detail/' + r.isian_id; },
      kolom: [
        { judul: 'Nama', isi: function (r) { return '<b>' + esc(r.nama) + '</b><div class="kecil muted">' + (r.nim ? 'NIM ' + esc(r.nim) : 'belum ada NIM') + ' · ' + esc(r.unit_id) + '</div>'; } },
        { judul: 'Jenis', isi: function (r) { return r.jenis === 'Baru' ? UI.pil('Data baru', 'biru') : UI.pil('Perbarui'); } },
        { judul: 'Diajukan', isi: function (r) { return UI.tgl(String(r.diajukan_pada).slice(0, 10)) + ' <span class="kecil muted">' + String(r.diajukan_pada).slice(11, 16) + '</span>'; } },
        { judul: 'Berkas', isi: function (r) { return r.jml_berkas ? r.jml_berkas + ' berkas' : '-'; } },
        { judul: 'Status', isi: function (r) { return UI.pil(r.status, WARNA[r.status]); } }
      ]
    });
    UI.$('#f-st', el).addEventListener('change', function () { saring.st = this.value; App.rute(); });
    UI.$('#f-q', el).addEventListener('input', function () { saring.q = this.value.trim(); t.setData(data()); });
  }

  // ---------- Detail ----------
  async function renderDetail(el, param, ctx) {
    const r = await API.ambil('mandiri.get', { isian_id: param[0] });
    if (!ctx.aktif()) return;
    const menunggu = r.status === 'Menunggu';
    const baris = function (b) {
      const lama = r.jenis === 'Baru' ? '' : '<td class="' + (b.berubah ? 'mandiri-lama' : '') + '">' + esc(b.lama || '—') + '</td>';
      return '<tr class="' + (b.berubah ? 'mandiri-ubah' : 'mandiri-sama') + '"><td>' + esc(b.label) + '</td>' + lama + '<td>' + (b.berubah ? '<b>' + esc(b.baru || '—') + '</b>' : esc(b.baru || '—')) + '</td></tr>';
    };
    el.innerHTML =
      '<div class="kepala-hal"><div><a href="#/mandiri" class="aksi-teks">← Isian Mandiri</a><h2>' + esc(r.nama) + '</h2>' +
      '<div class="kecil muted">' + (r.jenis === 'Baru' ? 'Data baru' : 'Perbarui data') + ' · ' + esc(r.unit_id) + (r.nim ? ' · NIM ' + esc(r.nim) : '') + ' · diajukan ' + UI.tgl(String(r.diajukan_pada).slice(0, 10)) + ' ' + String(r.diajukan_pada).slice(11, 16) + '</div></div>' + UI.pil(r.status, WARNA[r.status]) + '</div>' +
      (r.catatan ? '<div class="peringatan ' + (r.status === 'Ditolak' ? 'merah' : 'biru') + '">Catatan: ' + esc(r.catatan) + '</div>' : '') +
      (r.status === 'Disetujui' && r.siswa_id ? '<div class="peringatan hijau">Sudah tersimpan ke data siswa. <a href="#/siswa/detail/' + esc(r.siswa_id) + '">Buka data</a></div>' : '') +
      (r.duplikat && r.duplikat.length && menunggu ? '<div class="peringatan kuning"><span>⚠</span><span>Ada data dengan nama & tanggal lahir yang sama di SINAYA. Pilih <b>Gabungkan</b> di bawah agar tidak terjadi data ganda.</span></div>' : '') +
      '<div class="grid-3-1">' +
      '<div class="kartu"><div class="kartu-kepala"><h3>' + (r.jenis === 'Baru' ? 'Data yang diisi' : 'Perubahan data (' + r.jml_berubah + ')') + '</h3>' +
      (r.jenis === 'Baru' ? '' : '<label class="kecil"><input type="checkbox" id="hanya-ubah" checked> Hanya yang berubah</label>') + '</div>' +
      '<div class="tbl-wadah"><table class="tbl mandiri-tbl' + (r.jenis === 'Baru' ? '' : ' hanya-ubah') + '"><thead><tr><th>Data</th>' + (r.jenis === 'Baru' ? '' : '<th>Sekarang</th>') + '<th>' + (r.jenis === 'Baru' ? 'Isian' : 'Usulan') + '</th></tr></thead><tbody>' +
      r.beda.map(baris).join('') + '</tbody></table></div>' +
      (r.jenis !== 'Baru' && !r.jml_berubah ? '<div class="kosong">Tidak ada perubahan data (hanya konfirmasi' + (r.berkas.length ? ' / berkas' : '') + ').</div>' : '') + '</div>' +
      '<div><div class="kartu"><div class="kartu-kepala"><h3>Berkas</h3></div><div class="kartu-isi" style="display:grid;gap:10px">' +
      (r.berkas.length ? r.berkas.map(function (b) {
        return '<div class="baris" style="justify-content:space-between;gap:8px"><span>' + esc(b.label) + (b.sudah_ada ? ' <span class="kecil muted">(mengganti)</span>' : '') + '</span><button class="btn btn-kecil" data-berkas="' + esc(b.kode) + '">Lihat</button></div>';
      }).join('') : '<div class="kecil muted">Tidak ada berkas.</div>') + '</div></div>' +
      (menunggu ? '<div class="kartu"><div class="kartu-kepala"><h3>Keputusan</h3></div><div class="kartu-isi" style="display:grid;gap:12px">' +
        (r.jenis === 'Baru' ? (r.duplikat && r.duplikat.length ? '<div class="field"><label>Simpan sebagai</label>' +
          r.duplikat.map(function (x, i) { return '<label class="kecil"><input type="radio" name="tujuan" value="' + esc(x.siswa_id) + '"' + (i === 0 ? ' checked' : '') + '> Gabungkan ke <b>' + esc(x.nama_lengkap) + '</b> (' + esc(x.unit) + ', ' + esc(x.status_siswa) + ')</label>'; }).join('') +
          '<label class="kecil"><input type="radio" name="tujuan" value=""> Tetap buat data baru</label></div>' : '') +
          UI.field({ nama: 'kelas_id', label: 'Rombel', tipe: 'select', opsi: (r.kelas || []).map(function (k) { return [k.kelas_id, k.nama]; }),
            bantuan: (r.kelas || []).length ? 'Wajib untuk data baru / pindah unit.' : 'Belum ada rombel aktif di ' + r.unit_id + '. Buat di menu Rombel.' }) : '') +
        UI.field({ nama: 'catatan', label: 'Catatan (wajib bila ditolak)', tipe: 'textarea' }) +
        '<div class="baris" style="gap:8px;flex-wrap:wrap"><button class="btn btn-hijau" id="b-setujui" style="flex:1">Setujui & simpan</button><button class="btn btn-bahaya" id="b-tolak" style="flex:1">Tolak</button></div>' +
        '</div></div>' : '') + '</div></div>';

    const hu = UI.$('#hanya-ubah', el);
    if (hu) hu.addEventListener('change', function () { UI.$('.mandiri-tbl', el).classList.toggle('hanya-ubah', hu.checked); });
    UI.$$('[data-berkas]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        UI.proses(b, async function () { const f = await API.ambil('mandiri.berkas', { isian_id: r.isian_id, jenis: b.dataset.berkas }); UI.pratinjau(f, b.parentNode.firstChild.textContent + ' — ' + r.nama); });
      });
    });
    const bS = UI.$('#b-setujui', el), bT = UI.$('#b-tolak', el);
    if (bS) bS.addEventListener('click', function () {
      UI.proses(bS, async function () {
        const kirim = { isian_id: r.isian_id, catatan: (UI.$('[name=catatan]', el) || {}).value || '' };
        const tujuan = UI.$('[name=tujuan]:checked', el);
        if (tujuan && tujuan.value) kirim.hubungkan_id = tujuan.value;
        if (tujuan && !tujuan.value) kirim.abaikan_duplikat = true;
        const k = UI.$('[name=kelas_id]', el); if (k && k.value) kirim.kelas_id = k.value;
        const h = await API.kirim('mandiri.setujui', kirim);
        App.rute();
        return h;
      });
    });
    if (bT) bT.addEventListener('click', function () {
      const c = (UI.$('[name=catatan]', el).value || '').trim();
      if (!c) { UI.toast('Tulis alasan penolakan di kolom catatan. Alasan ini dilihat mahasiswa.', 'galat'); UI.$('[name=catatan]', el).focus(); return; }
      UI.proses(bT, async function () { await API.kirim('mandiri.tolak', { isian_id: r.isian_id, catatan: c }); App.rute(); });
    });
  }

  // ---------- Pengaturan ----------
  async function renderPengaturan(el, param, ctx) {
    const p = await API.ambil('mandiri.pengaturan', {});
    if (!ctx.aktif()) return;
    el.innerHTML = '<div class="kepala-hal"><h2>Pengaturan Isian Mandiri</h2></div>' +
      '<form id="f-atur" class="kartu"><div class="kartu-isi form-grid">' +
      '<label class="penuh ppdb-saklar"><input type="checkbox" name="buka"' + (p.buka ? ' checked' : '') + '> Pengisian dibuka</label>' +
      '<div class="field penuh"><label>Unit yang memakai input mandiri</label><div class="baris" style="flex-wrap:wrap;gap:14px">' +
      p.semua_unit.map(function (u) { return '<label class="kecil"><input type="checkbox" name="unit" value="' + esc(u.kode) + '"' + (p.units.indexOf(u.kode) >= 0 ? ' checked' : '') + '> ' + esc(u.nama) + '</label>'; }).join('') +
      '</div><span class="bantuan kecil muted">Bawaan: STIQ (mahasiswa). Unit lain memakai NIS sebagai nomor masuk.</span></div>' +
      UI.field({ nama: 'pesan', label: 'Pesan di halaman masuk', tipe: 'textarea', nilai: p.pesan, penuh: true }) +
      '</div><div class="kartu-kaki"><button type="submit" class="btn btn-utama" id="b-simpan">Simpan</button></div></form>' + kotakTautan(p.units);
    ikatSalin(el);
    UI.$('#f-atur', el).addEventListener('submit', function (ev) {
      ev.preventDefault();
      const f = ev.currentTarget;
      UI.proses(UI.$('#b-simpan', el), async function () {
        await API.kirim('mandiri.pengaturanSimpan', { buka: UI.$('[name=buka]', f).checked, pesan: UI.$('[name=pesan]', f).value.trim(),
          units: UI.$$('[name=unit]:checked', f).map(function (c) { return c.value; }) });
        App.rute();
      });
    });
  }

  App.daftar('mandiri', { judul: 'Isian Mandiri', peran: App.YU, render: renderList, diam: false });
  App.daftar('mandiri/detail', { judul: 'Periksa Isian', peran: App.YU, render: renderDetail, diam: false });
  App.daftar('mandiri/pengaturan', { judul: 'Pengaturan Isian Mandiri', peran: App.Y, render: renderPengaturan, diam: false });
})();
