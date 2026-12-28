/* hal-ppdb.js — Menu PPDB di SINAYA: dashboard, pendaftar, detail, daftar ulang, pengaturan */
(function () {
  const esc = UI.esc;
  const WARNA_ST = { 'Menunggu': 'kuning', 'Diterima': 'hijau', 'Ditolak': 'merah', 'Daftar Ulang': 'biru' };
  const pilSt = function (s) { return UI.pil(s, WARNA_ST[s]); };
  const urlPublik = function () { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'ppdb.html'; };
  const saring = {};   // filter halaman pendaftar (bertahan saat pindah menu)

  function nomorWa(hp) {
    let s = String(hp || '').replace(/\D/g, '');
    if (s.indexOf('0') === 0) s = '62' + s.slice(1);
    return s.length >= 10 ? s : '';
  }

  function kotakTautan() {
    return '<div class="kartu"><div class="kartu-isi baris" style="flex-wrap:wrap;gap:10px;align-items:center">' +
      '<div style="flex:1;min-width:220px"><div class="tebal">Halaman pendaftaran publik</div><div class="kecil muted" style="word-break:break-all">' + esc(urlPublik()) + '</div></div>' +
      '<button class="btn btn-kecil" id="salin-url">Salin tautan</button><a class="btn btn-kecil btn-utama" target="_blank" rel="noopener" href="' + esc(urlPublik()) + '">Buka</a></div></div>';
  }
  function ikatTautan(el) {
    const b = UI.$('#salin-url', el);
    if (b) b.addEventListener('click', function () {
      (navigator.clipboard ? navigator.clipboard.writeText(urlPublik()) : Promise.reject()).then(function () { UI.toast('Tautan disalin.', 'sukses'); }, function () { UI.toast(urlPublik()); });
    });
  }

  // ---------- Dashboard ----------
  async function renderDashboard(el, param, ctx) {
    const d = await API.ambil('ppdb.statistik', {});
    if (!ctx.aktif()) return;
    const st = {}; d.status.forEach(function (s) { st[s.status] = s.jumlah; });
    const maksH = Math.max.apply(null, d.harian.map(function (h) { return h.jumlah; }).concat([1]));
    el.innerHTML =
      '<div class="kepala-hal"><h2>Dashboard PPDB</h2>' +
      '<span class="pil ' + (d.buka ? 'hijau' : 'abu') + '">' + esc(d.gelombang) + ' · ' + (d.buka ? 'dibuka' + (d.sisa_hari !== null ? ', sisa ' + d.sisa_hari + ' hari' : '') : 'ditutup') + '</span></div>' +
      '<div class="peringatan biru">Tahun ajaran PPDB <b>' + esc(d.tahun_ajaran || '-') + '</b>. Pendaftar yang sudah daftar ulang otomatis menjadi siswa SINAYA.</div>' +
      (d.belum_lengkap ? '<div class="peringatan kuning"><span>⚠</span><span>' + d.belum_lengkap + ' pendaftar berkasnya belum lengkap.</span><a href="#/ppdb/pendaftar">Lihat</a></div>' : '') +
      '<div class="angka-grid">' +
      [['Total Pendaftar', d.total], ['Menunggu', st['Menunggu'] || 0, 1], ['Diterima', st['Diterima'] || 0], ['Daftar Ulang', st['Daftar Ulang'] || 0, 1], ['Ditolak', st['Ditolak'] || 0], ['Mukim', d.kategori.MUKIM || 0]].map(function (a) {
        return '<div class="angka' + (a[2] ? ' oranye' : '') + '"><div class="lbl">' + a[0] + '</div><div class="nil">' + UI.angka(a[1]) + '</div></div>';
      }).join('') + '</div>' +
      '<div class="grid-3-1">' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Kuota per Jenjang</h3><a class="btn btn-kecil btn-utama" href="#/ppdb/pendaftar">Kelola pendaftar</a></div><div id="tbl-jenjang"></div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Pendaftar 14 Hari</h3></div><div class="kartu-isi"><div class="ppdb-harian">' +
      d.harian.map(function (h) {
        return '<div class="ppdb-hari" title="' + esc(UI.tgl(h.tanggal)) + ': ' + h.jumlah + '"><span style="height:' + Math.round(h.jumlah / maksH * 100) + '%"></span><i>' + Number(h.tanggal.slice(8)) + '</i></div>';
      }).join('') + '</div><div class="kecil muted mt-s">Putra ' + (d.jk.L || 0) + ' · Putri ' + (d.jk.P || 0) + ' · Non Mukim ' + (d.kategori.NONMUKIM || 0) + '</div></div></div>' +
      '</div>' + kotakTautan();
    ikatTautan(el);
    UI.tabel(UI.$('#tbl-jenjang', el), {
      data: d.jenjang, semua: true, kosong: 'Belum ada jenjang PPDB.',
      kolom: [
        { judul: 'Jenjang', isi: function (j) { return '<b>' + esc(j.nama) + '</b>' + (j.jurusan.length ? '<div class="kecil muted">' + j.jurusan.map(function (x) { return esc(x.kode) + ' ' + x.jumlah + '/' + x.kuota; }).join(' · ') + '</div>' : ''); } },
        { judul: 'Terisi / Kuota', isi: function (j) {
          const pct = j.kuota ? Math.min(100, Math.round(j.terisi / j.kuota * 100)) : 0;
          return '<div class="ppdb-kuota"><span style="width:' + pct + '%"></span></div><div class="kecil">' + j.terisi + ' / ' + j.kuota + '</div>';
        } },
        { judul: 'Menunggu', field: 'menunggu', kelas: 'angka-sel' }, { judul: 'Diterima', field: 'diterima', kelas: 'angka-sel' },
        { judul: 'Daftar Ulang', field: 'daftar_ulang', kelas: 'angka-sel' }
      ]
    });
  }

  // ---------- Daftar pendaftar ----------
  async function renderPendaftar(el, param, ctx) {
    const d = await API.ambil('ppdb.list', { tahun_ajaran: saring.ta || '' });
    if (!ctx.aktif()) return;
    const ta = saring.ta || d.tahun_ajaran;
    const daftarTa = d.daftar_ta.indexOf(d.tahun_ajaran) < 0 ? [d.tahun_ajaran].concat(d.daftar_ta) : d.daftar_ta;
    el.innerHTML =
      '<div class="kepala-hal"><h2>Pendaftar PPDB</h2><div class="baris"><button class="btn btn-kecil" id="unduh">Unduh Excel</button></div></div>' +
      '<div class="kartu"><div class="saring" style="grid-template-columns:repeat(4,minmax(0,1fr))">' +
      '<select id="f-ta">' + daftarTa.map(function (t) { return '<option' + (t === ta ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' +
      '<select id="f-jen"><option value="">Semua jenjang</option>' + d.jenjang.map(function (j) { return '<option value="' + esc(j.kode) + '"' + (saring.jen === j.kode ? ' selected' : '') + '>' + esc(j.nama) + '</option>'; }).join('') + '</select>' +
      '<select id="f-st"><option value="">Semua status</option>' + ['Menunggu', 'Diterima', 'Ditolak', 'Daftar Ulang'].map(function (s) { return '<option' + (saring.st === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
      '<input type="search" id="f-q" placeholder="Cari nama / no. registrasi…" value="' + esc(saring.q || '') + '"></div></div>' +
      '<div class="ppdb-aksi" id="aksi-massal" hidden><span id="jml-pilih"></span>' +
      '<button class="btn btn-kecil btn-hijau" data-st="Diterima">Terima</button><button class="btn btn-kecil btn-bahaya" data-st="Ditolak">Tolak</button>' +
      '<button class="btn btn-kecil" data-st="Menunggu">Jadikan Menunggu</button><button class="btn btn-kecil btn-utama" id="btn-du">Daftar ulang → siswa</button></div>' +
      '<div class="kartu"><div id="tbl"></div></div>';
    const dipilih = {};
    const saringData = function () {
      saring.ta = UI.$('#f-ta', el).value; saring.jen = UI.$('#f-jen', el).value; saring.st = UI.$('#f-st', el).value; saring.q = UI.$('#f-q', el).value.trim();
      const q = saring.q.toLowerCase();
      return d.rows.filter(function (r) {
        return (!saring.jen || r.jenjang === saring.jen) && (!saring.st || r.status === saring.st) &&
          (!q || (r.nama + ' ' + r.no_reg + ' ' + r.nisn + ' ' + r.asal_sekolah).toLowerCase().indexOf(q) >= 0);
      });
    };
    const aturAksi = function () {
      const n = Object.keys(dipilih).length;
      UI.$('#aksi-massal', el).hidden = !n;
      UI.$('#jml-pilih', el).textContent = n + ' dipilih';
    };
    const t = UI.tabel(UI.$('#tbl', el), {
      data: saringData(), kosong: 'Belum ada pendaftar untuk saringan ini.',
      klikBaris: function (r) { location.hash = '#/ppdb/detail/' + encodeURIComponent(r.no_reg); },
      kolom: [
        { judul: '<input type="checkbox" id="pilih-semua" aria-label="Pilih semua">', lebar: '36px', isi: function (r) { return '<input type="checkbox" class="pilih" data-no="' + esc(r.no_reg) + '"' + (dipilih[r.no_reg] ? ' checked' : '') + ' aria-label="Pilih ' + esc(r.nama) + '">'; } },
        { judul: 'Pendaftar', isi: function (r) { return '<b>' + esc(r.nama) + '</b><div class="kecil muted">' + esc(r.no_reg) + ' · ' + UI.tgl(String(r.tanggal_daftar).slice(0, 10)) + '</div>'; } },
        { judul: 'Jenjang', isi: function (r) { return '<span class="lencana">' + esc(r.jenjang + (r.jurusan ? ' ' + r.jurusan : '')) + '</span>'; } },
        { judul: 'Tinggal', isi: function (r) { return r.kategori === 'MUKIM' ? UI.pil('Mukim') : UI.pil('Non Mukim'); } },
        { judul: 'Asal Sekolah', field: 'asal_sekolah' },
        { judul: 'Berkas', isi: function (r) { return r.berkas_lengkap ? UI.pil('Lengkap', 'hijau') : UI.pil('Kurang', 'kuning'); } },
        { judul: 'Status', isi: function (r) { return pilSt(r.status); } }
      ],
      setelah: function (w) {
        UI.$$('.pilih', w).forEach(function (c) { c.addEventListener('change', function () { if (c.checked) dipilih[c.dataset.no] = 1; else delete dipilih[c.dataset.no]; aturAksi(); }); });
        const ps = UI.$('#pilih-semua', w);
        if (ps) ps.addEventListener('change', function () { UI.$$('.pilih', w).forEach(function (c) { c.checked = ps.checked; if (ps.checked) dipilih[c.dataset.no] = 1; else delete dipilih[c.dataset.no]; }); aturAksi(); });
      }
    });
    ['#f-jen', '#f-st'].forEach(function (s) { UI.$(s, el).addEventListener('change', function () { t.setData(saringData()); }); });
    UI.$('#f-q', el).addEventListener('input', function () { t.setData(saringData()); });
    UI.$('#f-ta', el).addEventListener('change', function () { saring.ta = UI.$('#f-ta', el).value; App.rute(); });
    UI.$$('[data-st]', el).forEach(function (b) {
      b.addEventListener('click', function () { ubahStatus(Object.keys(dipilih), b.dataset.st); });
    });
    UI.$('#btn-du', el).addEventListener('click', function () { daftarUlang(Object.keys(dipilih)); });
    UI.$('#unduh', el).addEventListener('click', function (ev) {
      UI.proses(ev.currentTarget, async function () {
        const l = await API.ambil('ppdb.list', { tahun_ajaran: ta, lengkap: true });
        const rows = l.rows.filter(function (r) { return (!saring.jen || r.jenjang === saring.jen) && (!saring.st || r.status === saring.st); });
        UI.unduhExcel('PPDB_' + ta.replace('/', '-') + '.xlsx', rows.map(function (r) {
          return { 'No. Registrasi': r.no_reg, 'Tanggal Daftar': r.tanggal_daftar, 'Jenjang': r.jenjang, 'Jurusan/Kelas': r.jurusan, 'Tinggal': r.kategori === 'MUKIM' ? 'Mukim' : 'Non Mukim',
            'Nama': r.nama, 'NIK': r.nik, 'NISN': r.nisn, 'Tempat Lahir': r.tempat_lahir, 'Tanggal Lahir': r.tanggal_lahir, 'JK': r.jenis_kelamin,
            'Alamat': [r.alamat_jalan, r.rt ? 'RT ' + r.rt : '', r.rw ? 'RW ' + r.rw : ''].filter(String).join(' '), 'Desa': r.nama_desa, 'Kecamatan': r.nama_kec, 'Kabupaten': r.nama_kab, 'Provinsi': r.nama_prov,
            'Ayah': r.nama_ayah, 'Ibu': r.nama_ibu, 'Pekerjaan': r.pekerjaan_ortu, 'WA Wali': r.no_wa_wali, 'Asal Sekolah': r.asal_sekolah, 'Email': r.email,
            'KK': r.berkas.kk ? 'Ada' : '-', 'KTP': r.berkas.ktp ? 'Ada' : '-', 'Ijazah/SKL': r.berkas.skl ? 'Ada' : '-', 'Akta': r.berkas.akta ? 'Ada' : '-', 'Foto': r.berkas.foto ? 'Ada' : '-',
            'Status': r.status, 'Catatan': r.catatan };
        }), null, 'Pendaftar');
      });
    });
  }

  function ubahStatus(noRegs, status) {
    if (!noRegs.length) return;
    const tolak = status === 'Ditolak';
    const f = UI.el('<form class="form-grid">' +
      '<p class="penuh" style="margin:0">' + noRegs.length + ' pendaftar akan diubah menjadi <b>' + esc(status) + '</b>.' +
      (status === 'Diterima' ? ' Pendaftar dapat melihat jadwal validasi saat cek status.' : '') + '</p>' +
      UI.field({ nama: 'catatan', label: tolak ? 'Alasan penolakan (dilihat pendaftar)' : 'Catatan untuk pendaftar (opsional)', tipe: 'textarea', wajib: tolak, penuh: true }) + '</form>');
    UI.modal({
      judul: 'Ubah Status', isi: f,
      tombol: [{ label: 'Batal' }, { label: 'Simpan', kelas: tolak ? 'btn-bahaya' : 'btn-utama', klik: async function () {
        const e = UI.cekWajib(f); if (e) throw new Error(e);
        await API.kirim('ppdb.status', { no_regs: noRegs, status: status, catatan: UI.bacaForm(f).catatan });
        App.rute();
      } }]
    });
  }

  async function daftarUlang(noRegs) {
    if (!noRegs.length) return;
    const ya = await UI.konfirmasi({ judul: 'Daftar Ulang', ok: 'Jadikan siswa', html: noRegs.length + ' pendaftar berstatus <b>Diterima</b> akan dicatat sebagai siswa SINAYA di unit tujuannya. ' +
      'Data yang sudah ada (NISN atau nama + tanggal lahir sama) diperbarui, tidak digandakan. Lanjutkan?' });
    if (!ya) return;
    const h = await API.kirim('ppdb.daftarUlang', { no_regs: noRegs });
    const gagal = h.hasil.filter(function (x) { return !x.ok; });
    if (gagal.length || h.peringatan.length) {
      UI.modal({ judul: 'Hasil Daftar Ulang', isi: '<div>' +
        (gagal.length ? '<div class="tebal" style="margin-bottom:6px">Tidak diproses (' + gagal.length + ')</div><ul class="kecil">' + gagal.map(function (g) { return '<li><b>' + esc(g.nama) + '</b>: ' + esc(g.pesan) + '</li>'; }).join('') + '</ul>' : '') +
        (h.peringatan.length ? '<div class="tebal mt" style="margin-bottom:6px">Catatan</div><ul class="kecil">' + h.peringatan.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') + '</div>' });
    }
    App.rute();
  }

  // ---------- Detail ----------
  async function renderDetail(el, param, ctx) {
    const r = await API.ambil('ppdb.get', { no_reg: decodeURIComponent(param[0] || '') });
    if (!ctx.aktif()) return;
    const wa = nomorWa(r.no_wa_wali);
    const alamat = [r.alamat_jalan, r.rt ? 'RT ' + r.rt : '', r.rw ? 'RW ' + r.rw : '', r.nama_desa, r.nama_kec, r.nama_kab, r.nama_prov].filter(String).join(', ');
    const dl = function (pasangan) { return '<dl class="detail">' + pasangan.map(function (p) { return '<dt>' + p[0] + '</dt><dd>' + (p[2] ? p[1] : esc(p[1] || '-')) + '</dd>'; }).join('') + '</dl>'; };
    el.innerHTML =
      '<div class="kepala-hal"><div><a href="#/ppdb/pendaftar" class="aksi-teks">← Pendaftar</a><h2>' + esc(r.nama) + '</h2><div class="kecil muted">' + esc(r.no_reg) + ' · ' + esc(r.nama_jenjang) + (r.jurusan ? ' — ' + esc(r.nama_pilihan || r.jurusan) : '') + '</div></div>' + pilSt(r.status) + '</div>' +
      (r.catatan ? '<div class="peringatan ' + (r.status === 'Ditolak' ? 'merah' : 'biru') + '">Catatan: ' + esc(r.catatan) + '</div>' : '') +
      (r.siswa_id ? '<div class="peringatan hijau">Sudah menjadi siswa SINAYA. <a href="#/siswa/detail/' + esc(r.siswa_id) + '">Buka data siswa</a></div>' : '') +
      '<div class="ppdb-tombol">' +
      (r.status !== 'Daftar Ulang' ? '<button class="btn btn-hijau" data-st="Diterima">Terima</button><button class="btn btn-bahaya" data-st="Ditolak">Tolak</button>' + (r.status !== 'Menunggu' ? '<button class="btn" data-st="Menunggu">Jadikan Menunggu</button>' : '') : '') +
      (r.status === 'Diterima' ? '<button class="btn btn-utama" id="btn-du">Daftar ulang → siswa</button>' : '') +
      (wa ? '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/' + wa + '">WhatsApp wali</a>' : '') + '</div>' +
      '<div class="grid-2">' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Calon Peserta Didik</h3></div><div class="kartu-isi">' + dl([
        ['NIK', r.nik], ['NISN', r.nisn], ['Tempat, tgl lahir', (r.tempat_lahir || '-') + ', ' + UI.tgl(r.tanggal_lahir)], ['Jenis kelamin', r.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'],
        ['Status tinggal', r.kategori === 'MUKIM' ? 'Mukim (asrama)' : 'Non Mukim'], ['Asal sekolah', r.asal_sekolah], ['Alamat', alamat], ['Email', r.email],
        ['Tanggal daftar', UI.tgl(String(r.tanggal_daftar).slice(0, 10)) + ' ' + String(r.tanggal_daftar).slice(11, 16)]
      ]) + '</div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Orang Tua / Wali</h3></div><div class="kartu-isi">' + dl([
        ['Nama ayah', r.nama_ayah], ['Nama ibu', r.nama_ibu], ['Pekerjaan', r.pekerjaan_ortu], ['WhatsApp wali', r.no_wa_wali],
        ['Diverifikasi', r.diverifikasi_oleh ? r.diverifikasi_oleh + ' · ' + UI.tgl(String(r.diverifikasi_pada).slice(0, 10)) : '-']
      ]) + '</div>' +
      '<div class="kartu-kepala"><h3>Berkas</h3></div><div class="kartu-isi ppdb-berkas">' +
      Object.keys(r.label_berkas).map(function (k) {
        return '<div class="baris" style="justify-content:space-between;gap:8px"><span>' + esc(r.label_berkas[k]) + '</span>' +
          (r.berkas[k] ? '<button class="btn btn-kecil" data-berkas="' + k + '">Lihat</button>' : UI.pil('Belum ada', 'abu')) + '</div>';
      }).join('') + '</div></div></div>';
    UI.$$('[data-st]', el).forEach(function (b) { b.addEventListener('click', function () { ubahStatus([r.no_reg], b.dataset.st); }); });
    const du = UI.$('#btn-du', el); if (du) du.addEventListener('click', function () { daftarUlang([r.no_reg]); });
    UI.$$('[data-berkas]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        UI.proses(b, async function () { const f = await API.ambil('ppdb.berkas', { no_reg: r.no_reg, jenis: b.dataset.berkas }); UI.pratinjau(f, r.label_berkas[b.dataset.berkas] + ' — ' + r.nama); });
      });
    });
  }

  // ---------- Pengaturan ----------
  async function renderPengaturan(el, param, ctx) {
    const p = await API.ambil('ppdb.pengaturan', {});
    if (!ctx.aktif()) return;
    const opsiUnit = p.unit_formal.map(function (u) { return [u.kode, u.nama]; });
    el.innerHTML = '<div class="kepala-hal"><h2>Pengaturan PPDB</h2></div>' + kotakTautan() +
      '<form id="f-atur">' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Periode</h3></div><div class="kartu-isi form-grid">' +
      '<label class="penuh ppdb-saklar"><input type="checkbox" name="buka"' + (p.buka ? ' checked' : '') + '> Pendaftaran dibuka</label>' +
      UI.field({ nama: 'tahun_ajaran', label: 'Tahun ajaran PPDB', wajib: true, nilai: p.tahun_ajaran, placeholder: '2027/2028' }) +
      UI.field({ nama: 'gelombang', label: 'Gelombang', nilai: p.gelombang }) +
      UI.field({ nama: 'tanggal_tutup', label: 'Tanggal tutup', tipe: 'date', nilai: p.tanggal_tutup, bantuan: 'Kosongkan bila tidak ada batas.' }) +
      UI.field({ nama: 'format', label: 'Format nomor registrasi', nilai: p.format, bantuan: '{YYYY} tahun, {JENJANG} kode, {NNNN} nomor urut.' }) +
      UI.field({ nama: 'pesan_tutup', label: 'Pesan saat ditutup', tipe: 'textarea', nilai: p.pesan_tutup, penuh: true }) + '</div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Jenjang &amp; Kuota</h3><button type="button" class="btn btn-kecil" id="tambah-jen">+ Jenjang</button></div><div class="kartu-isi" id="daftar-jen"></div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Alamat bawaan formulir</h3></div><div class="kartu-isi form-grid">' +
      UI.field({ nama: 'prov_default', label: 'Provinsi terpilih otomatis', tipe: 'select', kosong: '— Tanpa bawaan —', opsi: [], bantuan: 'Pendaftar tetap bisa memilih provinsi lain.' }) +
      UI.field({ nama: 'kab_default', label: 'Kabupaten terpilih otomatis (opsional)', tipe: 'select', kosong: '— Tanpa bawaan —', opsi: [] }) + '</div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Validasi Berkas &amp; Kontak</h3></div><div class="kartu-isi form-grid">' +
      UI.field({ nama: 'lokasi', label: 'Lokasi validasi', nilai: p.lokasi, penuh: true }) +
      UI.field({ nama: 'jadwal', label: 'Jadwal (satu baris: hari | jam)', tipe: 'textarea', penuh: true, nilai: p.jadwal.map(function (j) { return j.hari + ' | ' + j.jam; }).join('\n') }) +
      UI.field({ nama: 'wa', label: 'WhatsApp sekretariat', nilai: p.wa, placeholder: '0812…' }) + '<div></div>' +
      p.jenjang.map(function (j) { return UI.field({ nama: 'grup_' + j.kode, label: 'Tautan grup WA ' + j.kode + ' (setelah diterima)', nilai: (p.wa_grup || {})[j.kode] || '', placeholder: 'https://chat.whatsapp.com/…' }); }).join('') +
      '</div></div>' +
      '<div class="baris" style="justify-content:flex-end"><button type="submit" class="btn btn-utama" id="simpan-atur">Simpan pengaturan</button></div></form>';
    ikatTautan(el);
    // Dropdown wilayah bawaan (provinsi → kabupaten)
    const sProv = UI.$('[name=prov_default]', el), sKab = UI.$('[name=kab_default]', el);
    const isiWil = async function (s, level, induk, nilai) {
      s.innerHTML = '<option value="">Memuat…</option>'; s.disabled = true;
      let list = [];
      try { list = level === 'prov' || induk ? await API.ambil('wilayah.anak', { level: level, induk: induk }) : []; } catch (e) { UI.galat(e); }
      s.innerHTML = '<option value="">— Tanpa bawaan —</option>' + list.map(function (w) { return '<option value="' + esc(w.k) + '"' + (w.k === nilai ? ' selected' : '') + '>' + esc(w.n) + '</option>'; }).join('');
      s.disabled = level !== 'prov' && !induk;
    };
    isiWil(sProv, 'prov', '', p.prov_default).then(function () { return isiWil(sKab, 'kab', p.prov_default, p.kab_default); });
    sProv.addEventListener('change', function () { isiWil(sKab, 'kab', sProv.value, ''); });
    const wadah = UI.$('#daftar-jen', el);
    const barisJen = function (j) {
      const b = UI.el('<div class="ppdb-jen">' +
        '<div class="form-grid">' +
        UI.field({ nama: 'kode', label: 'Unit', tipe: 'select', kosong: false, opsi: opsiUnit, nilai: j.kode }) +
        UI.field({ nama: 'nama', label: 'Nama tampil', nilai: j.nama }) +
        UI.field({ nama: 'kuota', label: 'Kuota', tipe: 'number', nilai: j.kuota }) +
        '<label class="ppdb-saklar" style="align-self:end"><input type="checkbox" name="aktif"' + (j.aktif !== false ? ' checked' : '') + '> Tampil di pendaftaran</label>' +
        UI.field({ nama: 'deskripsi', label: 'Deskripsi singkat', nilai: j.deskripsi, penuh: true }) +
        UI.field({ nama: 'label_pilihan', label: 'Pilihan di formulir', tipe: 'select', kosong: false, opsi: [['Jurusan', 'Jurusan'], ['Kelas', 'Kelas']], nilai: j.label_pilihan || 'Jurusan' }) +
        '<label class="ppdb-saklar" style="align-self:end"><input type="checkbox" name="paud"' + (j.paud ? ' checked' : '') + '> RA/PAUD: akta wajib, tanpa ijazah</label>' +
        UI.field({ nama: 'jurusan', label: 'Jurusan / kelas (opsional, satu baris: KODE | Nama | kuota)', tipe: 'textarea', penuh: true, nilai: (j.jurusan || []).map(function (x) { return x.kode + ' | ' + x.nama + ' | ' + x.kuota; }).join('\n') }) +
        '</div><div class="baris kecil" style="justify-content:space-between;align-items:center">' +
        '<span><label><input type="checkbox" name="k_mukim"' + ((j.kategori || []).indexOf('MUKIM') >= 0 ? ' checked' : '') + '> Mukim</label> &nbsp; <label><input type="checkbox" name="k_non"' + ((j.kategori || []).indexOf('NONMUKIM') >= 0 ? ' checked' : '') + '> Non Mukim</label></span>' +
        '<button type="button" class="btn btn-kecil btn-bahaya" data-hapus>Hapus</button></div></div>');
      UI.$('[data-hapus]', b).addEventListener('click', function () { b.remove(); });
      wadah.appendChild(b);
    };
    p.jenjang.forEach(barisJen);
    UI.$('#tambah-jen', el).addEventListener('click', function () { barisJen({ kode: '', nama: '', kuota: 0, kategori: ['MUKIM', 'NONMUKIM'], jurusan: [], aktif: true }); });
    UI.$('#f-atur', el).addEventListener('submit', function (ev) {
      ev.preventDefault();
      UI.proses(UI.$('#simpan-atur', el), async function () {
        const f = UI.$('#f-atur', el), v = function (n) { return (UI.$('[name=' + n + ']', f) || {}).value || ''; };
        const jenjang = UI.$$('.ppdb-jen', wadah).map(function (b) {
          const g = function (n) { return UI.$('[name=' + n + ']', b); };
          return { kode: g('kode').value, nama: g('nama').value.trim(), label_pilihan: g('label_pilihan').value, paud: g('paud').checked, kuota: Number(g('kuota').value) || 0, deskripsi: g('deskripsi').value.trim(), aktif: g('aktif').checked,
            kategori: [g('k_mukim').checked ? 'MUKIM' : '', g('k_non').checked ? 'NONMUKIM' : ''].filter(String),
            jurusan: g('jurusan').value.split('\n').map(function (x) { const s = x.split('|').map(function (y) { return y.trim(); }); return { kode: s[0], nama: s[1] || s[0], kuota: Number(s[2]) || 0 }; }).filter(function (x) { return x.kode; }) };
        });
        const grup = {}; jenjang.forEach(function (j) { const i = UI.$('[name=grup_' + j.kode + ']', f); if (i) grup[j.kode] = i.value.trim(); });
        await API.kirim('ppdb.pengaturanSimpan', {
          buka: UI.$('[name=buka]', f).checked, tahun_ajaran: v('tahun_ajaran').trim(), gelombang: v('gelombang').trim(), tanggal_tutup: v('tanggal_tutup'),
          format: v('format').trim(), prov_default: sProv.options.length > 1 ? sProv.value : p.prov_default, kab_default: sKab.options.length > 1 ? sKab.value : p.kab_default, pesan_tutup: v('pesan_tutup').trim(), lokasi: v('lokasi').trim(), wa: v('wa').trim(), wa_grup: grup, jenjang: jenjang,
          jadwal: v('jadwal').split('\n').map(function (x) { const s = x.split('|'); return { hari: (s[0] || '').trim(), jam: (s[1] || '').trim() }; }).filter(function (x) { return x.hari; })
        });
        App.rute();
      });
    });
  }

  App.daftar('ppdb', { judul: 'Dashboard PPDB', peran: App.PP, render: renderDashboard, diam: false });
  App.daftar('ppdb/pendaftar', { judul: 'Pendaftar PPDB', peran: App.PP, render: renderPendaftar, diam: false });
  App.daftar('ppdb/detail', { judul: 'Detail Pendaftar', peran: App.PP, render: renderDetail, diam: false });
  App.daftar('ppdb/pengaturan', { judul: 'Pengaturan PPDB', peran: App.Y, render: renderPengaturan, diam: false });
})();
