
const API_URL = "https://script.google.com/macros/s/AKfycbyqtaPpfQcLw19k_nQTHmYHK6n0F4QlQhYOvb0a9YBskBPMXSXyJSLagBxp-MJMWAJt/exec";

  // Jembatan otomatis agar semua panggilan google.script.run berjalan via fetch API
  window.google = {
    script: {
      run: (function() {
        function createRunner(successCb, failureCb) {
          return new Proxy({}, {
            get: function(_, prop) {
              if (prop === 'withSuccessHandler') {
                return function(cb) { return createRunner(cb, failureCb); };
              }
              if (prop === 'withFailureHandler') {
                return function(cb) { return createRunner(successCb, cb); };
              }
              return function() {
                var args = Array.prototype.slice.call(arguments);
                var reqPromise;

                if (prop === 'getInitialData') {
                  reqPromise = fetch(API_URL + '?action=init').then(r => r.json());
                } else if (prop === 'getRiwayatInputAktif') {
                  reqPromise = fetch(API_URL + '?action=riwayat').then(r => r.json());
                } else if (prop === 'getLogoBase64') {
                  reqPromise = fetch(API_URL + '?action=logo').then(r => r.json()).then(d => d.logo);
                } else {
                  var payload = { action: prop };
                  if (prop === 'simpanPenilaian') payload = { action: 'simpanPenilaian', data: args[0] };
                  else if (prop === 'prosesNaikPangkat') payload = { action: 'naikPangkat', nip: args[0], gol: args[1], pangkat: args[2], tmt: args[3] };
                  else if (prop === 'tambahGuruBaru') payload = { action: 'guruBaru', data: args[0] };
                  else if (prop === 'generatePDFPAK') payload = { action: 'cetakPdf', params: args[0] };

                  reqPromise = fetch(API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(payload)
                  }).then(r => r.json());
                }

                reqPromise
                  .then(function(res) { if (successCb) successCb(res); })
                  .catch(function(err) { if (failureCb) failureCb(err); else console.error(err); });
              };
            }
          });
        }
        return createRunner(null, null);
      })()
    }
  };

  var dataGuruGlobal = [];
  var riwayatInputGlobal = [];

  // 1. Panggil logo dari Google Drive
  google.script.run.withSuccessHandler(function(base64Url) {
    document.getElementById('logoSekolah').src = base64Url;
  }).getLogoBase64();

  // 2. Muat riwayat input aktif saat halaman pertama dibuka
  function muatRiwayatInput() {
    google.script.run.withSuccessHandler(function(list) {
      riwayatInputGlobal = list || [];
      cekStatusInput();
    }).getRiwayatInputAktif();
  }
  muatRiwayatInput();

  function bukaTab(tabId, btn) {
    var cards = document.querySelectorAll('.card');
    for (var i = 0; i < cards.length; i++) { cards[i].classList.remove('active'); }
    var btns = document.querySelectorAll('.tab-btn');
    for (var j = 0; j < btns.length; j++) { btns[j].classList.remove('active'); }
    document.getElementById(tabId).classList.add('active');
    btn.classList.add('active');
    if (tabId === 'tab-naik') {
    setGolonganOtomatis();
  }
  }

  function loadData() {
    var tbody = document.getElementById('tbodyGuru');
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Sedang mengambil data...</td></tr>';
    google.script.run.withSuccessHandler(function(res) {
      dataGuruGlobal = res.guruList || [];
      renderTabel(dataGuruGlobal);
      isiDropdownGuru(dataGuruGlobal);
    }).withFailureHandler(function(err) {
      tbody.innerHTML = '<tr><td colspan="6" style="color:red;">Error: ' + err.message + '</td></tr>';
    }).getInitialData();
  }

  function renderTabel(list) {
    var tbody = document.getElementById('tbodyGuru');
    tbody.innerHTML = '';
    if (!list || list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Belum ada data guru.</td></tr>';
      return;
    }
    for (var i = 0; i < list.length; i++) {
      var g = list[i];
      var tr = document.createElement('tr');
      
      var td1 = document.createElement('td');
      var bNama = document.createElement('strong');
      bNama.textContent = g.nama;
      var br1 = document.createElement('br');
      var smNip = document.createElement('small');
      smNip.style.color = '#666';
      smNip.textContent = 'NIP. ' + g.nip;
      td1.appendChild(bNama); td1.appendChild(br1); td1.appendChild(smNip);
      
      var td2 = document.createElement('td');
      var txGol = document.createTextNode(g.golongan);
      var br2 = document.createElement('br');
      var smJen = document.createElement('small');
      smJen.style.color = '#666';
      smJen.textContent = g.jenjang;
      td2.appendChild(txGol); td2.appendChild(br2); td2.appendChild(smJen);
      
      var td3 = document.createElement('td');
      td3.style.fontWeight = 'bold';
      td3.style.color = '#0d6efd';
      td3.textContent = g.totalAk.toLocaleString('id-ID');
      
      var td4 = document.createElement('td');
      td4.textContent = g.minPangkat;
      
      var td5 = document.createElement('td');
      var sp = document.createElement('span');
      var siap = g.totalAk >= g.minPangkat;
      sp.className = siap ? 'badge badge-ok' : 'badge badge-no';
      sp.textContent = siap ? 'Memenuhi Syarat (+' + g.selisihPangkat.toFixed(2) + ')' : 'Kurang ' + Math.abs(g.selisihPangkat).toFixed(2);
      td5.appendChild(sp);
      
      var td6 = document.createElement('td');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-dark';
      btn.textContent = 'Cetak PDF';
      btn.setAttribute('data-nip', g.nip);
      btn.setAttribute('data-nama', g.nama);
      btn.onclick = function() {
        bukaModalCetak(this.getAttribute('data-nip'), this.getAttribute('data-nama'));
      };
      td6.appendChild(btn);

      tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
      tr.appendChild(td4); tr.appendChild(td5); tr.appendChild(td6);
      tbody.appendChild(tr);
    }
  }

  function isiDropdownGuru(list) {
  var sel1 = document.getElementById('pilihGuruInput');
  var sel2 = document.getElementById('pilihGuruNaik');
  
  // 1. Simpan pilihan guru yang sedang aktif sebelum daftar di-reset
  var nipTerpilih1 = sel1.value;
  var nipTerpilih2 = sel2.value;

  sel1.innerHTML = ''; 
  sel2.innerHTML = '';

  for (var i = 0; i < list.length; i++) {
    var g = list[i];
    var opt1 = document.createElement('option');
    opt1.value = g.nip; opt1.textContent = g.nama + ' (' + g.golongan + ')';
    sel1.appendChild(opt1);

    var opt2 = document.createElement('option');
    opt2.value = g.nip; opt2.textContent = g.nama + ' (' + g.golongan + ')';
    sel2.appendChild(opt2);
  }

  // 2. Kembalikan pilihan guru sebelumnya jika masih ada di daftar
  if (nipTerpilih1) sel1.value = nipTerpilih1;
  if (nipTerpilih2) sel2.value = nipTerpilih2;

  // 3. Cek apakah guru yang terpilih sudah diinputkan atau belum
  cekStatusInput();
  
}
function cekStatusInput() {
  var nip = document.getElementById('pilihGuruInput').value;
  var tahun = document.getElementById('tahunInput').value.trim();
  var periode = document.getElementById('periodeInput').value.trim().toLowerCase();
  var btn = document.getElementById('btnSimpanNilai');

  if (!nip || !btn) return;

  var sudahAda = false;
  for (var i = 0; i < riwayatInputGlobal.length; i++) {
    var item = riwayatInputGlobal[i];
    if (item.nip === nip && item.tahun === tahun && item.periode === periode) {
      sudahAda = true;
      break;
    }
  }

  if (sudahAda) {
    btn.disabled = true;
    btn.textContent = 'Sudah Diinputkan';
    btn.style.background = '#6c757d'; // Warna abu-abu tanda terkunci
    btn.style.cursor = 'not-allowed';
  } else {
    btn.disabled = false;
    btn.textContent = 'Simpan & Hitung Angka Kredit';
    btn.style.background = '#0d6efd'; // Kembali biru normal
    btn.style.cursor = 'pointer';
  }
}
  function filterTabel() {
    var q = document.getElementById('cariGuru').value.toLowerCase();
    var filtered = dataGuruGlobal.filter(function(g) { return g.nama.toLowerCase().indexOf(q) !== -1 || g.nip.indexOf(q) !== -1; });
    renderTabel(filtered);
  }

  function ubahPeriodeOtomatis() {
  var bln = document.getElementById('bulanInput').value;
  var mapPeriode = {
    '12': 'Januari s.d Desember',
    '9':  'Januari s.d September',
    '6':  'Januari s.d Juni',
    '5':  'Agustus s.d Desember',
    '4':  'September s.d Desember',
    '3':  'Januari s.d Maret',
    '2':  'Januari s.d Februari',
    '1':  'Januari'
  };
  if (mapPeriode[bln]) {
    document.getElementById('periodeInput').value = mapPeriode[bln];
  }
}
  function submitPenilaian(e) {
  e.preventDefault();
  var btn = document.getElementById('btnSimpanNilai');
  btn.disabled = true; 
  btn.textContent = 'Menyimpan...';

  var form = {
    nip: document.getElementById('pilihGuruInput').value,
    tahun: document.getElementById('tahunInput').value,
    jumlahBulan: document.getElementById('bulanInput').value,
    periode: document.getElementById('periodeInput').value,
    predikat: document.getElementById('predikatInput').value
  };

  google.script.run.withSuccessHandler(function(res) {
    if (res.success === false) {
      alert(res.message);
      cekStatusInput();
      return;
    }

    alert('Berhasil disimpan! Angka kredit didapat: ' + res.akDidapat);
    
    // Langsung tambahkan ke memori riwayat lokal agar tombol langsung terkunci
    riwayatInputGlobal.push({
      nip: form.nip.trim(),
      tahun: form.tahun.toString().trim(),
      periode: form.periode.toString().trim().toLowerCase()
    });

    cekStatusInput(); // Langsung ubah tombol menjadi "Sudah Diinputkan"
    loadData();       // Muat ulang tabel monitoring (nama guru tetap bertahan)
  }).simpanPenilaian(form);
}
function setGolonganOtomatis() {
  var selectGuru = document.getElementById('pilihGuruNaik');
  var selectGol = document.getElementById('golBaru');
  if (!selectGuru || !selectGol || selectGuru.selectedIndex < 0) return;

  var teksGuru = selectGuru.options[selectGuru.selectedIndex].text;
  var urutanGol = ['III/a', 'III/b', 'III/c', 'III/d', 'IV/a', 'IV/b', 'IV/c', 'IV/d', 'IV/e'];
  var golSekarang = '';

  for (var i = 0; i < urutanGol.length; i++) {
    if (teksGuru.indexOf('(' + urutanGol[i] + ')') !== -1) {
      golSekarang = urutanGol[i];
      break;
    }
  }

  var idx = urutanGol.indexOf(golSekarang);
  var golTarget = (idx !== -1 && idx + 1 < urutanGol.length) ? urutanGol[idx + 1] : '';

  for (var j = 0; j < selectGol.options.length; j++) {
    if (selectGol.options[j].value === golTarget) {
      selectGol.value = golTarget;
      selectGol.options[j].disabled = false;
    } else {
      selectGol.options[j].disabled = true; // Kunci opsi lain agar tidak bisa turun pangkat/lompat
    }
  }
}

    function submitNaikPangkat(e) {
    e.preventDefault();
    if (!confirm('Yakin memproses pembaruan pangkat guru ini? (Saldo AK hanya akan direset ke 0 jika naik jenjang jabatan)')) return;
    var gol = document.getElementById('golBaru').value;
    var mapPangkat = { 
      'III/b':'PENATA MUDA TK.I', 
      'III/c':'PENATA', 
      'III/d':'PENATA TK.I', 
      'IV/a':'PEMBINA', 
      'IV/b':'PEMBINA TK.I', 
      'IV/c':'PEMBINA UTAMA MUDA', 
      'IV/d':'PEMBINA UTAMA MADYA' 
    };
    google.script.run.withSuccessHandler(function(res) {
      if (res && res.naikJenjang) {
        alert('Pangkat & Jenjang berhasil diperbarui! Riwayat lama diarsipkan dan saldo AK direset ke 0.');
      } else {
        alert('Pangkat & Golongan berhasil diperbarui! Karena masih dalam jenjang yang sama, saldo AK sebelumnya tetap dipertahankan.');
      }
      loadData();
    }).prosesNaikPangkat(document.getElementById('pilihGuruNaik').value, gol, mapPangkat[gol], document.getElementById('tmtBaru').value);
  }

  function submitGuruBaru(e) {
    e.preventDefault();
    var gol = document.getElementById('gGol').value;
    var mapPangkat = { 'III/a':'PENATA MUDA', 'III/b':'PENATA MUDA TK.I', 'III/c':'PENATA', 'III/d':'PENATA TK.I', 'IV/a':'PEMBINA', 'IV/b':'PEMBINA TK.I', 'IV/c':'PEMBINA UTAMA MUDA' };
    var data = {
      nip: document.getElementById('gNip').value,
      nama: document.getElementById('gNama').value,
      karpeg: document.getElementById('gKarpeg').value,
      ttl: document.getElementById('gTtl').value,
      jk: document.getElementById('gJk').value,
      pangkat: mapPangkat[gol],
      golongan: gol,
      tmtGol: document.getElementById('gTmt').value,
      jabatan: document.getElementById('gJabatan').value,
      akAwal: document.getElementById('gAkAwal').value
    };
    google.script.run.withSuccessHandler(function() {
      alert('Guru baru berhasil ditambahkan!');
      e.target.reset();
      loadData();
    }).tambahGuruBaru(data);
  }

  function bukaModalCetak(nip, nama) {
    document.getElementById('cetakNip').value = nip;
    document.getElementById('cetakNama').textContent = nama;
    document.getElementById('hasilPdfBox').style.display = 'none';
    document.getElementById('modalCetak').style.display = 'flex';
  }

  function tutupModal() {
    document.getElementById('modalCetak').style.display = 'none';
  }

  function prosesCetakPdf() {
    var btn = document.getElementById('btnGeneratePdf');
    btn.disabled = true; btn.textContent = 'Sedang menyusun 3 halaman PDF...';
    var params = {
      nip: document.getElementById('cetakNip').value,
      nomorAwal: document.getElementById('cetakNomor').value,
      tanggalPak: document.getElementById('cetakTanggal').value,
      periodeSurat: document.getElementById('cetakPeriode').value,
      tahunBatas: document.getElementById('cetakTahunBatas').value,
      jenisTtd: document.querySelector('input[name="jenisTtd"]:checked').value
    };
    google.script.run.withSuccessHandler(function(res) {
      btn.disabled = false; btn.textContent = 'Buat & Unduh PDF 3 Halaman';
      var box = document.getElementById('hasilPdfBox');
      box.style.display = 'block';
      box.innerHTML = '';
      var b = document.createElement('strong'); b.textContent = 'PDF berhasil dibuat! ';
      var a1 = document.createElement('a'); a1.href = res.downloadUrl; a1.target = '_blank'; a1.textContent = 'Download PDF';
      var sp = document.createTextNode(' | ');
      var a2 = document.createElement('a'); a2.href = res.url; a2.target = '_blank'; a2.textContent = 'Lihat di Drive';
      box.appendChild(b); box.appendChild(a1); box.appendChild(sp); box.appendChild(a2);
    }).withFailureHandler(function(err) {
      btn.disabled = false; btn.textContent = 'Buat & Unduh PDF 3 Halaman';
      alert('Terjadi kesalahan: ' + err.message);
    }).generatePDFPAK(params);
  }

  document.getElementById('cetakTanggal').valueAsDate = new Date();
  loadData();
