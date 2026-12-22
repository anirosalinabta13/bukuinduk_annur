/* hal-musyrif.js — Kamar Saya: daftar santri binaan untuk musyrif / pembimbing kamar (tampilan HP) */
(function () {
  const esc = UI.esc;

  function nomorWa(hp) {
    let s = String(hp || '').replace(/\D/g, '');
    if (s.indexOf('0') === 0) s = '62' + s.slice(1);
    else if (s.indexOf('8') === 0) s = '62' + s;
    return s.length >= 10 ? s : '';
  }

  function navMusyrif(aktif) {
    if (!App.profil.guru_id) return '';
    return '<div class="tab-kepala mb" style="border:1px solid var(--garis);border-radius:6px">' +
      '<a href="#/kamar-saya" style="flex:1;text-align:center;padding:12px;' + (aktif === 'kamar' ? 'color:var(--oranye-tua);font-weight:600;border-bottom:3px solid var(--oranye)' : 'color:var(--teks-2)') + '">Kamar Saya</a>' +
      '<a href="#/profil" style="flex:1;text-align:center;padding:12px;' + (aktif === 'profil' ? 'color:var(--oranye-tua);font-weight:600;border-bottom:3px solid var(--oranye)' : 'color:var(--teks-2)') + '">Profil Saya</a></div>';
  }
  window.NavMusyrif = navMusyrif;

  function detailSantri(s) {
    const wa = nomorWa(s.no_hp_wali);
    const isi = UI.el('<div>' +
      '<div class="baris" style="align-items:flex-start;gap:14px">' +
      '<div id="foto-santri" class="foto-profil" style="width:84px;height:112px;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--teks-3)">' + (s.ada_foto ? 'Memuat…' : 'Tanpa foto') + '</div>' +
      '<div style="flex:1;min-width:0"><div class="tebal" style="font-size:16px">' + esc(s.nama_lengkap) + '</div>' +
      '<div class="muted kecil">' + esc([s.unit, s.kelas].filter(String).join(' · ') || '-') + (s.madin ? '<br>MADIN · ' + esc(s.madin) : '') + '</div>' +
      '<div class="kecil mt-s">NIS ' + esc(s.nis || '-') + '</div></div></div>' +
      '<dl class="detail mt">' +
      '<dt>Tempat, tgl lahir</dt><dd>' + esc(s.tempat_lahir || '-') + ', ' + UI.tgl(s.tanggal_lahir) + '</dd>' +
      '<dt>Masuk kamar</dt><dd>' + UI.tgl(s.tgl_masuk) + '</dd>' +
      '<dt>Alamat</dt><dd>' + esc(s.alamat || '-') + '</dd>' +
      '<dt>Ayah / Ibu</dt><dd>' + esc(s.nama_ayah || '-') + ' / ' + esc(s.nama_ibu || '-') + '</dd>' +
      '<dt>Wali</dt><dd>' + esc(s.nama_wali || '-') + '</dd>' +
      '<dt>HP wali</dt><dd>' + esc(s.no_hp_wali || '-') + '</dd></dl>' +
      (wa ? '<div class="baris mt"><a class="btn btn-hijau btn-penuh" target="_blank" rel="noopener" href="https://wa.me/' + wa + '">WhatsApp wali</a>' +
        '<a class="btn btn-penuh" href="tel:' + esc(s.no_hp_wali) + '">Telepon wali</a></div>' : '') +
      '</div>');
    UI.modal({ judul: 'Data Santri', isi: isi });
    if (s.ada_foto) {
      API.ambil('berkas.lihat', { pemilik: 'siswa', id: s.siswa_id, jenis: 'foto' }).then(function (f) {
        const w = UI.$('#foto-santri', isi);
        if (w) w.innerHTML = '<img src="data:' + f.mime + ';base64,' + f.base64 + '" alt="Foto ' + esc(s.nama_lengkap) + '" style="width:100%;height:100%;object-fit:cover;border-radius:4px">';
      }).catch(function () { const w = UI.$('#foto-santri', isi); if (w) w.textContent = 'Foto gagal dimuat'; });
    }
  }

  async function render(el) {
    const kamar = await API.ambil('musyrif.kamar');
    const total = kamar.reduce(function (n, k) { return n + k.terisi; }, 0);
    el.innerHTML = navMusyrif('kamar') +
      '<div class="kepala-hal"><h2>Kamar Binaan</h2><span class="pil oranye">' + total + ' santri</span></div>' +
      (kamar.length ? '<div class="kartu"><div class="saring" style="grid-template-columns:1fr"><input type="search" id="cari-santri" placeholder="Cari nama santri…"></div></div>' : '') +
      '<div id="daftar-kamar"></div>';
    const wadah = UI.$('#daftar-kamar', el);
    if (!kamar.length) {
      wadah.innerHTML = '<div class="kartu"><div class="kosong">Belum ada kamar aktif yang tercatat atas email Anda. Hubungi pengurus asrama.</div></div>';
      return;
    }
    const semua = {};
    function gambar(q) {
      q = (q || '').toLowerCase();
      wadah.innerHTML = kamar.map(function (k) {
        const isi = k.penghuni.filter(function (s) { return !q || s.nama_lengkap.toLowerCase().indexOf(q) >= 0; });
        isi.forEach(function (s) { semua[s.siswa_id] = s; });
        return '<div class="kartu"><div class="kartu-kepala"><h3>' + esc(k.nama_kamar) + '<div class="kecil muted" style="font-weight:400">' + esc(k.gedung) + (k.jenis ? ' · ' + esc(k.jenis) : '') + '</div></h3>' +
          '<span class="pil ' + (k.terisi >= k.kapasitas ? 'merah' : 'hijau') + '">' + k.terisi + '/' + k.kapasitas + '</span></div>' +
          (isi.length ? isi.map(function (s) {
            const wa = nomorWa(s.no_hp_wali);
            return '<div class="baris" style="padding:12px 16px;border-bottom:1px solid var(--garis);flex-wrap:nowrap">' +
              '<div style="flex:1;min-width:0;cursor:pointer" data-santri="' + s.siswa_id + '"><div class="tebal">' + esc(s.nama_lengkap) + '</div>' +
              '<div class="kecil muted">' + esc([s.unit, s.kelas].filter(String).join(' · ') || '-') + (s.madin ? ' · MADIN ' + esc(s.madin) : '') + '</div></div>' +
              (wa ? '<a class="tombol-ikon" style="width:44px;height:44px;color:var(--hijau)" target="_blank" rel="noopener" href="https://wa.me/' + wa + '" title="WhatsApp wali" aria-label="WhatsApp wali">' +
                '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z"/></svg></a>' : '') +
              '<button class="tombol-ikon" style="width:44px;height:44px" data-santri="' + s.siswa_id + '" aria-label="Detail">›</button></div>';
          }).join('') : '<div class="kosong">' + (q ? 'Tidak ada yang cocok.' : 'Kamar ini masih kosong.') + '</div>') + '</div>';
      }).join('');
      UI.$$('[data-santri]', wadah).forEach(function (b) { b.addEventListener('click', function () { detailSantri(semua[b.dataset.santri]); }); });
    }
    gambar('');
    UI.$('#cari-santri', el).addEventListener('input', function (e) { gambar(e.target.value); });
  }

  App.daftar('kamar-saya', { judul: 'Kamar Saya', peran: ['musyrif'], render: render, muat: function () { return [['musyrif.kamar', {}]]; } });
})();
