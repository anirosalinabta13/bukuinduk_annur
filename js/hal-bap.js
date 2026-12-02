/* hal-bap.js — Periode BAP, BAP Unit Saya, Verval & Periksa */
(function () {
  const esc = UI.esc;

  function formPeriode(p) {
    p = p || {};
    const f = UI.el('<form class="form-grid">' +
      UI.field({ nama: 'nama_periode', label: 'Nama periode', wajib: true, nilai: p.nama_periode, placeholder: 'Contoh: Semester Ganjil 2026/2027', penuh: true }) +
      UI.field({ nama: 'tgl_data', label: 'Tanggal data patokan', tipe: 'date', wajib: true, nilai: p.tgl_data }) +
      UI.field({ nama: 'tgl_buka', label: 'Tanggal buka', tipe: 'date', wajib: true, nilai: p.tgl_buka || UI.hariIni() }) +
      UI.field({ nama: 'batas_unggah', label: 'Batas unggah', tipe: 'date', wajib: true, nilai: p.batas_unggah }) + '</form>');
    UI.modal({
      judul: p.periode_id ? 'Ubah Periode BAP' : 'Buat Periode BAP', isi: f,
      tombol: [{ label: 'Batal' }, { label: p.periode_id ? 'Simpan' : 'Buat & Buka Periode', kelas: 'btn-utama', klik: async function () {
        const e = UI.cekWajib(f); if (e) throw new Error(e);
        const d = UI.bacaForm(f); d.periode_id = p.periode_id || '';
        await API.kirim('bap.periodeSimpan', d);
        await App.segarkanBoot(); App.rute();
      } }]
    });
  }

  async function renderPeriode(el) {
    const list = await API.ambil('bap.periodeList');
    el.innerHTML = '<div class="kepala-hal"><h2>Periode BAP</h2><button class="btn btn-utama" id="baru">+ Buat Periode</button></div>' +
      '<div class="peringatan biru">Saat periode dibuat, setiap unit aktif otomatis mendapat 1 BAP berstatus "Belum Dicetak" dan menerima notifikasi.</div><div class="kartu"><div id="tbl"></div></div>';
    UI.tabel(UI.$('#tbl', el), {
      data: list, kosong: 'Belum ada periode BAP.',
      kolom: [{ judul: 'Periode', isi: function (p) { return '<b>' + esc(p.nama_periode) + '</b>'; } },
        { judul: 'Data Patokan', isi: function (p) { return UI.tgl(p.tgl_data); } }, { judul: 'Dibuka', isi: function (p) { return UI.tgl(p.tgl_buka); } },
        { judul: 'Batas Unggah', isi: function (p) { return UI.tgl(p.batas_unggah); } }, { judul: 'Status', isi: function (p) { return UI.pil(p.status); } },
        { judul: 'Aksi', isi: function (p) {
          return '<a class="aksi-teks" href="#/bap/' + p.periode_id + '">Lihat BAP</a><button class="aksi-teks" data-ubah="' + p.periode_id + '">Edit</button>' +
            '<button class="aksi-teks' + (p.status === 'Dibuka' ? ' merah' : '') + '" data-status="' + p.periode_id + '">' + (p.status === 'Dibuka' ? 'Tutup' : 'Buka') + '</button>';
        } }],
      setelah: function (w) {
        UI.$$('[data-ubah]', w).forEach(function (b) { b.addEventListener('click', function () { formPeriode(list.find(function (p) { return p.periode_id === b.dataset.ubah; })); }); });
        UI.$$('[data-status]', w).forEach(function (b) {
          b.addEventListener('click', async function () {
            const p = list.find(function (x) { return x.periode_id === b.dataset.status; });
            const ke = p.status === 'Dibuka' ? 'Ditutup' : 'Dibuka';
            if (!(await UI.konfirmasi({ judul: (ke === 'Dibuka' ? 'Buka' : 'Tutup') + ' periode', pesan: ke === 'Ditutup' ? 'Setelah ditutup, unit tidak dapat mencetak atau mengunggah BAP.' : 'Buka kembali periode ' + p.nama_periode + '?' }))) return;
            await UI.proses(b, async function () { await API.kirim('bap.periodeStatus', { periode_id: p.periode_id, status: ke }); await App.segarkanBoot(); App.rute(); });
          });
        });
      }
    });
    UI.$('#baru', el).addEventListener('click', function () { formPeriode(null); });
  }

  // ================= DAFTAR BAP (Verval / BAP Unit Saya) =================
  async function renderBap(el, param) {
    const hasil = await Promise.all([API.ambil('bap.periodeList'), API.ambil('bap.list', { periode_id: param[0] || '' })]);
    const periodeList = hasil[0];
    if (!periodeList.length) {
      el.innerHTML = '<div class="kepala-hal"><h2>BAP</h2></div><div class="kartu"><div class="kosong">Belum ada periode BAP.' + (App.adalah('yayasan') ? ' <a href="#/bap/periode">Buat periode</a>.' : ' Tunggu admin yayasan membuka periode.') + '</div></div>';
      return;
    }
    const list = hasil[1];
    const perId = param[0] && periodeList.some(function (p) { return p.periode_id === param[0]; }) ? param[0]
      : (list[0] ? list[0].periode_id : (periodeList.find(function (p) { return p.status === 'Dibuka'; }) || periodeList[0]).periode_id);
    const per = periodeList.find(function (p) { return p.periode_id === perId; });
    const pilihPer = '<select id="pilih-per" style="max-width:280px">' + periodeList.map(function (p) { return '<option value="' + p.periode_id + '"' + (p.periode_id === perId ? ' selected' : '') + '>' + esc(p.nama_periode) + ' (' + p.status + ')</option>'; }).join('') + '</select>';
    if (App.adalah('yayasan')) renderVerval(el, per, list, pilihPer);
    else renderUnitSaya(el, per, list[0], pilihPer);
    UI.$('#pilih-per', el).addEventListener('change', function (e) { location.hash = '#/bap/' + e.target.value; });
  }

  function renderVerval(el, per, list, pilihPer) {
    const hitung = function (s) { return list.filter(function (b) { return b.status === s; }).length; };
    el.innerHTML = '<div class="kepala-hal"><h2>Verval BAP</h2>' + pilihPer + '<button class="btn" id="ingatkan">Ingatkan Unit</button></div>' +
      '<div class="angka-grid" style="grid-template-columns:repeat(5,1fr)">' + [['Belum Dicetak', 0], ['Draft Dicetak', 0], ['Menunggu Verval', 1], ['Diterima', 0], ['Dikembalikan', 1]].map(function (a) {
        return '<div class="angka' + (a[1] ? ' oranye' : '') + '"><div class="lbl">' + a[0] + '</div><div class="nil">' + hitung(a[0]) + '</div></div>';
      }).join('') + '</div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>' + esc(per.nama_periode) + '</h3>' + UI.pil(per.status) + '<span class="muted kecil">Batas unggah ' + UI.tgl(per.batas_unggah) + '</span></div><div id="tbl"></div></div>';
    UI.tabel(UI.$('#tbl', el), {
      data: list, semua: true,
      kolom: [{ judul: 'Unit', isi: function (b) { return '<b>' + esc(b.unit) + '</b>'; } },
        { judul: 'Nomor BAP', isi: function (b) { return '<span class="num kecil">' + esc(b.nomor_bap || '-') + '</span>'; } },
        { judul: 'Total Siswa', isi: function (b) { return b.ada_draft ? UI.angka(b.total) : '-'; }, kelas: 'angka-sel' },
        { judul: 'Dicetak', isi: function (b) { return b.dicetak_pada ? '<span class="kecil">' + esc(b.dicetak_pada) + '</span>' : '-'; } },
        { judul: 'Diunggah', isi: function (b) { return b.diunggah_pada ? '<span class="kecil">' + esc(b.diunggah_pada) + '</span>' : '-'; } },
        { judul: 'Status', isi: function (b) { return UI.pil(b.status); } },
        { judul: 'Aksi', isi: function (b) {
          return (b.ada_ttd ? '<a class="aksi-teks" href="#/bap/periksa/' + b.bap_id + '">' + (b.status === 'Menunggu Verval' ? '<b>Periksa</b>' : 'Lihat') + '</a>' : '') +
            (b.ada_draft ? '<button class="aksi-teks" data-draft="' + b.bap_id + '">Draft PDF</button>' : '');
        } }],
      setelah: function (w) {
        UI.$$('[data-draft]', w).forEach(function (b) {
          b.addEventListener('click', function () { UI.proses(b, async function () { UI.pratinjau(await API.ambil('bap.unduh', { bap_id: b.dataset.draft, jenis: 'draft' })); }); });
        });
      }
    });
    UI.$('#ingatkan', el).addEventListener('click', function () {
      UI.proses(UI.$('#ingatkan', el), function () { return API.kirim('bap.ingatkan', { periode_id: per.periode_id }); });
    });
  }

  function renderUnitSaya(el, per, b, pilihPer) {
    el.innerHTML = '<div class="kepala-hal"><h2>BAP ' + esc(App.namaUnit(App.profil.unit_id)) + '</h2>' + pilihPer + '</div>';
    if (!b) { el.innerHTML += '<div class="kartu"><div class="kosong">Unit Anda tidak memiliki BAP pada periode ini.</div></div>'; return; }
    const buka = per.status === 'Dibuka';
    const bisaCetak = buka && ['Belum Dicetak', 'Draft Dicetak', 'Dikembalikan'].indexOf(b.status) >= 0;
    const bisaUnggah = buka && ['Draft Dicetak', 'Dikembalikan'].indexOf(b.status) >= 0 && b.ada_draft;
    const langkah = function (n, judul, isi, selesai) {
      return '<div class="kartu"><div class="kartu-kepala"><span class="pil ' + (selesai ? 'hijau' : 'abu') + '">' + (selesai ? '✓' : n) + '</span><h3>' + judul + '</h3></div><div class="kartu-isi">' + isi + '</div></div>';
    };
    el.innerHTML += (!buka ? '<div class="peringatan kuning">Periode ini sedang ditutup. Cetak dan unggah tidak tersedia.</div>' : '<div class="peringatan biru">Batas unggah: <b>' + UI.tgl(per.batas_unggah) + '</b>. Data patokan: ' + UI.tgl(per.tgl_data) + '.</div>') +
      (b.status === 'Dikembalikan' ? '<div class="peringatan merah" style="display:block"><b>BAP dikembalikan yayasan.</b><br>Catatan: ' + esc(b.catatan_yayasan || '-') + '<br>Perbaiki data bila perlu, cetak ulang draft, lalu unggah ulang scan.</div>' : '') +
      langkah(1, 'Cetak Draft PDF', '<p class="muted" style="margin-top:0">Angka siswa saat ini disimpan sebagai snapshot dan PDF tersimpan di Drive. Periksa data siswa sebelum mencetak.</p>' +
        '<button class="btn btn-navy" id="cetak"' + (bisaCetak ? '' : ' disabled') + '>' + (b.ada_draft ? 'Cetak Ulang Draft' : 'Cetak Draft PDF') + '</button> ' +
        (b.ada_draft ? '<button class="btn" id="lihat-draft">Lihat Draft</button> <span class="muted kecil">Dicetak ' + esc(b.dicetak_pada) + ' · Nomor ' + esc(b.nomor_bap) + '</span>' : ''), b.ada_draft) +
      langkah(2, 'Unggah Scan Bertanda Tangan', '<p class="muted" style="margin-top:0">Cetak draft, mintakan tanda tangan dan stempel kepala unit, lalu unggah hasil scan/foto (PDF/JPG, maks. 5 MB).</p>' +
        '<button class="btn btn-utama" id="unggah"' + (bisaUnggah ? '' : ' disabled') + '>' + (b.ada_ttd ? 'Unggah Ulang Scan' : 'Unggah Scan') + '</button> ' +
        (b.ada_ttd ? '<button class="btn" id="lihat-ttd">Lihat Scan</button> <span class="muted kecil">Diunggah ' + esc(b.diunggah_pada) + '</span>' : ''), b.ada_ttd && b.status !== 'Dikembalikan') +
      langkah(3, 'Status', '<div style="font-size:16px">' + UI.pil(b.status) + '</div>' + (b.status === 'Diterima' ? '<p class="muted">BAP diterima yayasan pada ' + esc(b.diputuskan_pada) + '. Terima kasih.</p>' : b.status === 'Menunggu Verval' ? '<p class="muted">Menunggu pemeriksaan admin yayasan.</p>' : ''), b.status === 'Diterima');
    UI.$('#cetak', el).addEventListener('click', function () {
      UI.proses(UI.$('#cetak', el), async function () { const f = await API.kirim('bap.cetak', { bap_id: b.bap_id }); UI.unduhBase64(f.nama, f.mime, f.base64); App.rute(); });
    });
    UI.$('#unggah', el).addEventListener('click', async function () {
      const file = await UI.pilihBerkas('application/pdf,image/jpeg,image/png');
      if (!file) return;
      UI.proses(UI.$('#unggah', el), async function () {
        const f = await UI.bacaBerkas(file, { maks: 5 * 1024 * 1024, sisi: 2200 });
        await API.kirim('bap.unggah', { bap_id: b.bap_id, mime: f.mime, base64: f.base64 });
        App.rute();
      });
    });
    [['lihat-draft', 'draft'], ['lihat-ttd', 'ttd']].forEach(function (x) {
      const t = UI.$('#' + x[0], el);
      if (t) t.addEventListener('click', function () { UI.proses(t, async function () { UI.pratinjau(await API.ambil('bap.unduh', { bap_id: b.bap_id, jenis: x[1] })); }); });
    });
  }

  // ================= PERIKSA (Admin Yayasan) =================
  async function renderPeriksa(el, param) {
    const b = await API.ambil('bap.detail', { bap_id: param[0] });
    const sistemPer = {};
    b.sistem.rows.forEach(function (r) { sistemPer[r.kelas_id] = r; });
    const snapPer = {};
    b.snapshot.forEach(function (r) { snapPer[r.kelas_id] = r; });
    const semuaKelas = Object.keys(Object.assign({}, snapPer, sistemPer));
    let beda = 0;
    const baris = semuaKelas.map(function (k) {
      const a = snapPer[k] || {}, s = sistemPer[k] || {};
      const ja = a.jumlah || 0, js = s.jumlah || 0;
      if (ja !== js) beda++;
      return '<tr><td>' + esc(a.rombel || s.rombel) + '</td><td class="angka-sel">' + ja + '</td><td class="angka-sel">' + js + '</td><td>' + (ja === js ? UI.pil('Sama', 'hijau') : UI.pil('Selisih ' + (js - ja), 'kuning')) + '</td></tr>';
    }).join('');
    const menunggu = b.status === 'Menunggu Verval';
    el.innerHTML = '<div class="remah"><a href="#/bap/' + b.periode_id + '">Verval BAP</a> › Periksa</div>' +
      '<div class="kepala-hal"><h2>Periksa BAP ' + esc(b.unit.nama_singkat) + '</h2>' + UI.pil(b.status) + '<span class="muted kecil">' + esc(b.periode.nama_periode) + ' · No. ' + esc(b.nomor_bap) + '</span></div>' +
      '<div class="grid-2"><div class="kartu"><div class="kartu-kepala"><h3>Scan BAP</h3><button class="btn btn-kecil" id="unduh-ttd">Unduh</button><button class="btn btn-kecil" id="lihat-draft">Draft PDF</button></div><div class="kartu-isi" id="scan"><div class="pemutar" style="margin:auto"></div></div></div>' +
      '<div><div class="kartu"><div class="kartu-kepala"><h3>Data di BAP vs Data Sistem</h3></div><div class="tabel-wadah"><table class="tbl"><thead><tr><th>Rombel</th><th class="kanan">Di BAP</th><th class="kanan">Sistem kini</th><th>Hasil</th></tr></thead><tbody>' +
      (baris || '<tr><td colspan="4" class="kosong">-</td></tr>') + '</tbody><tfoot><tr><td>TOTAL</td><td class="angka-sel">' + (b.ringkasan.jumlah || 0) + '</td><td class="angka-sel">' + b.sistem.total.jumlah + '</td><td>' +
      (beda ? UI.pil(beda + ' rombel berbeda', 'kuning') : UI.pil('Cocok', 'hijau')) + '</td></tr></tfoot></table></div>' +
      '<div class="kartu-isi kecil muted">Angka "Di BAP" adalah snapshot saat draft dicetak (' + esc(b.dicetak_pada) + '). Selisih bisa wajar bila ada perubahan data setelahnya.</div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Daftar Periksa</h3></div><div class="kartu-isi" id="cek">' +
      ['Tanda tangan kepala unit ada', 'Stempel unit ada', 'Nomor & periode sesuai', 'Angka pada scan sama dengan snapshot', 'Scan terbaca jelas'].map(function (t) {
        return '<div><label class="cek"><input type="checkbox"' + (menunggu ? '' : ' disabled checked') + '> ' + t + '</label></div>';
      }).join('') +
      '<div class="field mt"><label class="lbl">Catatan untuk unit ' + (menunggu ? '(wajib bila dikembalikan)' : '') + '</label><textarea id="catatan"' + (menunggu ? '' : ' disabled') + '>' + esc(b.catatan_yayasan || '') + '</textarea></div></div>' +
      (menunggu ? '<div class="kartu-kaki"><button class="btn btn-bahaya" id="kembalikan">Kembalikan</button><button class="btn btn-hijau" id="terima">Terima</button></div>' : '') + '</div></div></div>';

    API.ambil('bap.unduh', { bap_id: b.bap_id, jenis: 'ttd' }).then(function (f) {
      const w = UI.$('#scan', el); if (!w) return;
      const blob = new Blob([Uint8Array.from(atob(f.base64), function (c) { return c.charCodeAt(0); })], { type: f.mime });
      const url = URL.createObjectURL(blob);
      w.innerHTML = f.mime.indexOf('image/') === 0 ? '<img class="pratinjau-img" src="' + url + '">' : '<iframe class="pratinjau" src="' + url + '"></iframe>';
      UI.$('#unduh-ttd', el).onclick = function () { UI.unduhBase64(f.nama, f.mime, f.base64); };
    }).catch(function (e) { const w = UI.$('#scan', el); if (w) w.innerHTML = '<div class="kosong">' + esc(e.message) + '</div>'; });
    UI.$('#lihat-draft', el).addEventListener('click', function () {
      UI.proses(UI.$('#lihat-draft', el), async function () { UI.pratinjau(await API.ambil('bap.unduh', { bap_id: b.bap_id, jenis: 'draft' })); });
    });
    if (!menunggu) return;
    UI.$('#terima', el).addEventListener('click', async function () {
      const belum = UI.$$('#cek input[type=checkbox]:not(:checked)', el).length;
      if (belum && !(await UI.konfirmasi({ judul: 'Terima BAP', pesan: belum + ' butir daftar periksa belum dicentang. Tetap terima BAP ini?' }))) return;
      UI.proses(UI.$('#terima', el), async function () {
        await API.kirim('bap.putuskan', { bap_id: b.bap_id, keputusan: 'Diterima', catatan: UI.$('#catatan', el).value });
        location.hash = '#/bap/' + b.periode_id;
      });
    });
    UI.$('#kembalikan', el).addEventListener('click', function () {
      UI.proses(UI.$('#kembalikan', el), async function () {
        const c = UI.$('#catatan', el).value.trim();
        if (!c) { UI.$('#catatan', el).focus(); throw new Error('Catatan wajib diisi saat mengembalikan BAP.'); }
        await API.kirim('bap.putuskan', { bap_id: b.bap_id, keputusan: 'Dikembalikan', catatan: c });
        location.hash = '#/bap/' + b.periode_id;
      });
    });
  }

  App.daftar('bap', { judul: function () { return App.adalah('yayasan') ? 'Verval BAP' : 'BAP Unit Saya'; }, peran: App.YU, render: renderBap,
    muat: function (p) { return [['bap.periodeList', {}], ['bap.list', { periode_id: p[0] || '' }]]; } });
  App.daftar('bap/periode', { judul: 'Periode BAP', peran: App.Y, render: renderPeriode, muat: function () { return [['bap.periodeList', {}]]; } });
  App.daftar('bap/periksa', { judul: 'Periksa BAP', peran: App.Y, render: renderPeriksa, diam: false, muat: function (p) { return [['bap.detail', { bap_id: p[0] }]]; } });
})();
