(() => {
  'use strict';

  // Fetch live student count from database API
  fetch('/api/health')
    .then((r) => r.json())
    .then((d) => {
      if (d && d.ok && d.counts && typeof d.counts.students === 'number') {
        const el = document.getElementById('liveStudentCount');
        if (el) el.textContent = d.counts.students;
      }
    })
    .catch(() => {});

  // Pricing tab switcher
  const tabPaket = document.getElementById('tabPaket');
  const tabHarian = document.getElementById('tabHarian');
  const gridPaket = document.getElementById('gridPaket');
  const gridHarian = document.getElementById('gridHarian');

  function setPriceTab(mode) {
    const isPaket = mode === 'paket';
    tabPaket.setAttribute('aria-selected', isPaket ? 'true' : 'false');
    tabHarian.setAttribute('aria-selected', isPaket ? 'false' : 'true');
    gridPaket.hidden = !isPaket;
    gridHarian.hidden = isPaket;
  }

  tabPaket.addEventListener('click', () => setPriceTab('paket'));
  tabHarian.addEventListener('click', () => setPriceTab('harian'));

  // Clicking any "Pilih Paket" pre-fills the registration dropdown
  document.querySelectorAll('[data-select-paket]').forEach((link) => {
    link.addEventListener('click', () => {
      const val = link.dataset.selectPaket;
      const sel = document.getElementById('regPaket');
      if (sel) sel.value = val;
      const kelas = document.getElementById('regKelas');
      if (kelas) {
        if (val.includes('Fun')) kelas.value = 'Fun';
        else if (val.includes('Privat') || val.includes('Champion')) kelas.value = 'Prestasi';
        else kelas.value = 'Reguler';
      }
    });
  });

  // Registration form -> saves new student directly to /api/students
  const form = document.getElementById('regForm');
  const statusEl = document.getElementById('regStatus');
  const submitBtn = document.getElementById('regSubmitBtn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nama = document.getElementById('regNama').value.trim();
    const wali = document.getElementById('regWali').value.trim();
    const no_wa = document.getElementById('regWa').value.trim();
    const kelas = document.getElementById('regKelas').value;
    const paket = document.getElementById('regPaket').value;

    if (!nama || !wali || !no_wa) {
      statusEl.textContent = 'Mohon lengkapi nama siswa, wali murid, dan nomor WhatsApp.';
      statusEl.className = 'reg-status reg-status--err';
      return;
    }

    submitBtn.disabled = true;
    statusEl.textContent = 'Menyimpan pendaftaran ke database…';
    statusEl.className = 'reg-status';

    try {
      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama,
          wali,
          no_wa,
          kelas,
          sisa_pertemuan: 0,
          catatan: `Daftar web: ${paket}`
        })
      });
      const json = await res.json();
      if (!res.ok || json.ok === false) {
        throw new Error(json.error || 'Gagal menyimpan');
      }
      statusEl.textContent = `Pendaftaran ${nama} berhasil tersimpan di Portal Admin. Pengurus akan menghubungi via WhatsApp.`;
      statusEl.className = 'reg-status';
      form.reset();
    } catch (err) {
      statusEl.textContent = 'Belum terhubung ke database: ' + err.message;
      statusEl.className = 'reg-status reg-status--err';
    } finally {
      submitBtn.disabled = false;
    }
  });
})();
