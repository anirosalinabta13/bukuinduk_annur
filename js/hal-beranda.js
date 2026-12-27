/* hal-beranda.js — Beranda (dashboard) admin & pengurus asrama */
(function () {
  const esc = UI.esc;

  function kartuAngka(list) {
    return '<div class="angka-grid">' + list.map(function (a) {
      return '<div class="angka' + (a[2] ? ' oranye' : '') + '"><div class="lbl">' + esc(a[0]) + '</div><div class="nil">' + UI.angka(a[1]) + '</div></div>';
    }).join('') + '</div>';
  }

  function peringatan(list) {
    return (list || []).map(function (p) {
      return '<div class="peringatan ' + p.jenis + '"><span>⚠</span><span>' + esc(p.teks) + '</span>' + (p.tautan ? '<a href="' + p.tautan + '">Tindak lanjuti</a>' : '') + '</div>';
    }).join('');
  }

  async function renderAsrama(el) {
    const d = await API.ambil('dashboard.get', {});
    el.innerHTML = '<div class="kepala-hal"><h2>Beranda Asrama</h2></div>' + peringatan(d.peringatan) +
      '<div class="angka-grid" style="grid-template-columns:repeat(4,1fr)">' +
      [['Total Kamar', d.kartu.kamar], ['Kapasitas', d.kartu.kapasitas], ['Terisi', d.kartu.terisi, 1], ['Belum Ditempatkan', d.kartu.belum, 1]].map(function (a) {
        return '<div class="angka' + (a[2] ? ' oranye' : '') + '"><div class="lbl">' + a[0] + '</div><div class="nil">' + UI.angka(a[1]) + '</div></div>';
      }).join('') + '</div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Rekap per Gedung</h3><a class="btn btn-kecil btn-utama" href="#/asrama/penempatan">Penempatan Santri</a></div><div id="tbl-gedung"></div></div>';
    UI.tabel(UI.$('#tbl-gedung', el), {
      data: d.per_gedung, semua: true, kosong: 'Belum ada gedung. Tambahkan di menu Asrama → Gedung & Kamar.',
      kolom: [
        { judul: 'Gedung', field: 'gedung' }, { judul: 'Jenis', isi: function (r) { return UI.pil(r.jenis, r.jenis === 'Putri' ? 'biru' : 'navy'); } },
        { judul: 'Kamar', field: 'kamar', kelas: 'angka-sel' }, { judul: 'Kapasitas', field: 'kapasitas', kelas: 'angka-sel' },
        { judul: 'Terisi', field: 'terisi', kelas: 'angka-sel' }, { judul: 'Sisa', field: 'sisa', kelas: 'angka-sel' },
        { judul: 'Penuh', kelas: 'angka-sel', isi: function (r) { return r.penuh ? UI.pil(r.penuh, 'merah') : '0'; } }
      ]
    });
  }

  async function render(el, param, ctx) {
    if (App.peran() === 'asrama') return renderAsrama(el);
    const unitId = App.unitKerja();
    const d = await API.ambil('dashboard.get', payloadBeranda());
    if (!ctx.aktif()) return;
    const arsip = App.state.ta_id !== App.taAktif();
    const judulRekap = unitId ? 'Rekap per Rombel — ' + App.namaUnit(unitId) : 'Rekap per Unit';
    el.innerHTML =
      '<div class="kepala-hal"><h2>Beranda ' + (unitId ? esc(App.namaUnit(unitId)) : 'Yayasan') + '</h2>' +
      '<span class="pil ' + (arsip ? 'abu' : 'hijau') + '">TA ' + esc(App.namaTa(App.state.ta_id)) + (arsip ? ' · arsip' : ' · aktif') + '</span></div>' +
      (arsip ? '<div class="peringatan biru">Anda melihat arsip tahun ajaran ' + esc(App.namaTa(App.state.ta_id)) + '. Status mukim mengikuti data siswa saat ini.</div>' : peringatan(d.peringatan)) +
      kartuAngka([['Total Peserta Didik', d.kartu.total], ['Mukim', d.kartu.mukim, 1], ['Non Mukim', d.kartu.non_mukim], ['Putra', d.kartu.L], ['Putri', d.kartu.P], ['Total GTK', d.kartu.gtk, 1]]) +
      '<div class="grid-3-1">' +
      '<div class="kartu"><div class="kartu-kepala"><h3>' + esc(judulRekap) + '</h3><button class="btn btn-kecil" id="unduh-rekap">Unduh Excel</button></div><div id="tbl-rekap"></div>' +
      (!unitId ? '<div class="kartu-isi muted kecil" style="padding-top:0">Baris total menghitung setiap siswa satu kali, walau tercatat di unit formal dan MADIN.</div>' : '') + '</div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Mukim vs Non Mukim</h3></div><div class="kartu-isi">' + UI.grafikBatang(d.rekap) + '</div></div>' +
      '</div>' +
      '<div class="grid-3-1">' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Rekap Wilayah Asal</h3><span id="remah-wil" class="kecil"></span><button class="btn btn-kecil" id="unduh-wil">Unduh Excel</button></div><div id="tbl-wil"></div></div>' +
      '<div class="kartu"><div class="kartu-kepala"><h3>Status BAP</h3><a href="#/bap" class="aksi-teks">Buka</a></div><div class="kartu-isi" id="status-bap"></div></div>' +
      '</div>';

    // Rekap unit/rombel
    const t = d.total;
    UI.tabel(UI.$('#tbl-rekap', el), {
      data: d.rekap, semua: true, kosong: 'Belum ada data pada tahun ajaran ini.',
      kolom: [
        { judul: unitId ? 'Rombel' : 'Unit', field: 'label' },
        { judul: 'L', field: 'L', kelas: 'angka-sel' }, { judul: 'P', field: 'P', kelas: 'angka-sel' },
        { judul: 'Mukim', field: 'mukim', kelas: 'angka-sel' }, { judul: 'Non Mukim', field: 'non_mukim', kelas: 'angka-sel' },
        { judul: 'Jumlah', isi: function (r) { return '<b>' + UI.angka(r.jumlah) + '</b>'; }, kelas: 'angka-sel' }
      ],
      kaki: function () {
        return '<tr><td></td><td>TOTAL' + (unitId ? '' : ' (unik)') + '</td><td class="angka-sel">' + t.L + '</td><td class="angka-sel">' + t.P + '</td><td class="angka-sel">' + t.mukim +
          '</td><td class="angka-sel">' + t.non_mukim + '</td><td class="angka-sel">' + t.jumlah + '</td></tr>';
      }
    });
    UI.$('#unduh-rekap', el).addEventListener('click', function () {
      const rows = d.rekap.concat([{ label: 'TOTAL', L: t.L, P: t.P, mukim: t.mukim, non_mukim: t.non_mukim, jumlah: t.jumlah }]);
      UI.unduhExcel('Rekap_' + (unitId || 'Yayasan') + '_' + App.namaTa(App.state.ta_id).replace('/', '-') + '.xlsx', rows,
        [['label', unitId ? 'Rombel' : 'Unit'], ['L', 'L'], ['P', 'P'], ['mukim', 'Mukim'], ['non_mukim', 'Non Mukim'], ['jumlah', 'Jumlah']]);
    });

    // Rekap wilayah dengan penelusuran Kab → Kec → Desa
    const jejak = [];
    const tblWil = UI.tabel(UI.$('#tbl-wil', el), { data: [], kolom: [], perHalaman: 15 });
    function agregat() {
      const lv = jejak.length === 0 ? 'kab' : jejak.length === 1 ? 'kec' : 'desa';
      const m = {};
      d.wilayah.forEach(function (w) {
        if (jejak[0] && w.kode_kab !== jejak[0].kode) return;
        if (jejak[1] && w.kode_kec !== jejak[1].kode) return;
        const k = w['kode_' + lv], n = w['nama_' + lv];
        const r = m[k] = m[k] || { kode: k, nama: n, L: 0, P: 0 };
        r.L += w.L; r.P += w.P;
      });
      const rows = Object.keys(m).map(function (k) { const r = m[k]; r.jumlah = r.L + r.P; return r; }).sort(function (a, b) { return b.jumlah - a.jumlah; });
      const total = rows.reduce(function (s, r) { return s + r.jumlah; }, 0) || 1;
      rows.forEach(function (r) { r.persen = (r.jumlah * 100 / total).toFixed(1); });
      return { lv: lv, rows: rows };
    }
    function tampilWil() {
      const a = agregat();
      const judulLv = { kab: 'Kabupaten/Kota', kec: 'Kecamatan', desa: 'Desa/Kelurahan' }[a.lv];
      UI.$('#remah-wil', el).innerHTML = '<a href="javascript:void 0" data-j="0">Semua</a>' + jejak.map(function (j, i) { return ' › <a href="javascript:void 0" data-j="' + (i + 1) + '">' + esc(j.nama) + '</a>'; }).join('');
      UI.$$('#remah-wil a', el).forEach(function (x) { x.addEventListener('click', function () { jejak.length = Number(x.dataset.j); tampilWil(); }); });
      const opsi = {
        data: a.rows, perHalaman: 15, kosong: 'Belum ada data alamat.',
        kolom: [
          { judul: judulLv, isi: function (r) { return a.lv !== 'desa' ? '<a href="javascript:void 0">' + esc(r.nama) + ' ›</a>' : esc(r.nama); } },
          { judul: 'L', field: 'L', kelas: 'angka-sel' }, { judul: 'P', field: 'P', kelas: 'angka-sel' },
          { judul: 'Jumlah', field: 'jumlah', kelas: 'angka-sel' }, { judul: '%', field: 'persen', kelas: 'angka-sel' }
        ],
        klikBaris: a.lv === 'desa' ? null : function (r) { jejak.push({ kode: r.kode, nama: r.nama }); tampilWil(); }
      };
      UI.tabel(UI.$('#tbl-wil', el), opsi);
      UI.$('#unduh-wil', el).onclick = function () {
        UI.unduhExcel('Rekap_Wilayah_' + judulLv.replace('/', '-') + '.xlsx', a.rows, [['nama', judulLv], ['L', 'L'], ['P', 'P'], ['jumlah', 'Jumlah'], ['persen', '%']]);
      };
    }
    void tblWil;
    tampilWil();

    // Status BAP
    const sb = UI.$('#status-bap', el);
    if (!d.bap) sb.innerHTML = '<div class="muted">Belum ada periode BAP.</div>';
    else sb.innerHTML = '<div class="tebal mb">' + esc(d.bap.periode.nama_periode) + ' ' + UI.pil(d.bap.periode.status) + '</div>' +
      '<table class="tbl-mini">' + d.bap.unit.map(function (b) { return '<tr><td>' + esc(b.unit) + '</td><td class="kanan">' + UI.pil(b.status) + '</td></tr>'; }).join('') + '</table>';
  }

  /** Payload dibakukan agar kuncinya sama dengan yang dibawa pulang saat login (ta_id '' = TA aktif). */
  function payloadBeranda() {
    if (App.peran() === 'asrama') return {};
    return { ta_id: App.state.ta_id === App.taAktif() ? '' : App.state.ta_id, unit_id: App.peran() === 'yayasan' ? App.state.unit_id : '' };
  }

  App.daftar('beranda', { judul: 'Beranda', peran: App.YUA, render: render, muat: function () { return [['dashboard.get', payloadBeranda()]]; } });
})();
