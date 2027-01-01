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

  // Mobile hamburger menu toggle
  const navBtn = document.getElementById('navToggleBtn');
  const mobileMenu = document.getElementById('mobileMenu');
  if (navBtn && mobileMenu) {
    navBtn.addEventListener('click', () => {
      const open = mobileMenu.hidden;
      mobileMenu.hidden = !open;
      navBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    mobileMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileMenu.hidden = true;
        navBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Video showcase tab switcher (TikTok vs Instagram Reels)
  const tabTiktok = document.getElementById('tabTiktok');
  const tabIg = document.getElementById('tabIg');
  const gridTiktok = document.getElementById('gridTiktok');
  const gridIg = document.getElementById('gridInstagram');
  if (tabTiktok && tabIg && gridTiktok && gridIg) {
    function setVideoTab(mode) {
      const isTk = mode === 'tiktok';
      tabTiktok.setAttribute('aria-selected', isTk ? 'true' : 'false');
      tabIg.setAttribute('aria-selected', isTk ? 'false' : 'true');
      gridTiktok.hidden = !isTk;
      gridIg.hidden = isTk;
    }
    tabTiktok.addEventListener('click', () => setVideoTab('tiktok'));
    tabIg.addEventListener('click', () => setVideoTab('instagram'));
  }

  // Clicking any class card pre-selects that exact BSC class in the form
  document.querySelectorAll('[data-select-paket]').forEach((link) => {
    link.addEventListener('click', () => {
      const val = link.dataset.selectPaket;
      const sel = document.getElementById('regPaket');
      if (sel) sel.value = val;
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
    const paket = document.getElementById('regPaket').value;

    if (!nama || !wali || !no_wa) {
      statusEl.textContent = 'Mohon lengkapi nama siswa, wali murid, dan nomor WhatsApp.';
      statusEl.className = 'reg-status reg-status--err';
      return;
    }

    const kelasMap = {
      Basic: 'Basic',
      Pemula: 'Pemula',
      'Prestasi Fun': 'Fun',
      'Prestasi Champion': 'Prestasi',
      Private: 'Private'
    };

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
          kelas: kelasMap[paket] || 'Basic',
          sisa_pertemuan: 0,
          catatan: `Daftar web: ${paket}`
        })
      });
      const json = await res.json();
      if (!res.ok || json.ok === false) {
        throw new Error(json.error || 'Gagal menyimpan');
      }
      statusEl.textContent = `Pendaftaran ${nama} (${paket}) tersimpan di Portal Admin. Pengurus akan menghubungi via WhatsApp.`;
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
