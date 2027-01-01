(() => {
  'use strict';

  const state = {
    students: [],
    invoices: [],
    attendance: [],
    items: [{ desc: 'Les Pemula (12 Pertemuan)', qty: 1, price: 250000 }],
    selectedStudentId: null,
    dbMode: 'loading'
  };

  // ============================================================
  // HELPERS
  // ============================================================
  const $ = (id) => document.getElementById(id);

  function formatRupiah(n) {
    const val = Number(n) || 0;
    return 'Rp ' + val.toLocaleString('id-ID');
  }

  function formatDateIndo(iso) {
    if (!iso) return '-';
    const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatWhatsAppNumber(raw) {
    let digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) digits = '62' + digits.slice(1);
    else if (digits.startsWith('8')) digits = '62' + digits;
    return digits;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toastEl');
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3000);
  }

  async function apiRequest(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const json = await res.json().catch(() => ({ ok: false, error: 'Respons tidak valid' }));
    if (!res.ok || json.ok === false) {
      throw new Error(json.error || `HTTP ${res.status}`);
    }
    return json;
  }

  // ============================================================
  // NAVIGATION TABS
  // ============================================================
  function switchTab(tabName) {
    const map = {
      dashboard: { btn: 'tabBtnDashboard', view: 'viewDashboard' },
      invoice: { btn: 'tabBtnInvoice', view: 'viewInvoice' },
      history: { btn: 'tabBtnHistory', view: 'viewHistory' },
      students: { btn: 'tabBtnStudents', view: 'viewStudents' }
    };
    Object.entries(map).forEach(([key, cfg]) => {
      const active = key === tabName;
      $(cfg.btn).setAttribute('aria-selected', active ? 'true' : 'false');
      $(cfg.view).hidden = !active;
    });
    if (tabName === 'history') renderHistory();
    if (tabName === 'students') renderStudents();
    if (tabName === 'dashboard') renderDashboard();
    if (tabName === 'invoice') updatePreview();
  }

  // ============================================================
  // LOAD ALL DATA FROM DATABASE API
  // ============================================================
  async function loadAllData() {
    try {
      const [health, stuRes, invRes, attRes] = await Promise.all([
        apiRequest('/api/health'),
        apiRequest('/api/students'),
        apiRequest('/api/invoices'),
        apiRequest('/api/attendance')
      ]);

      state.dbMode = health.mode || 'local-json';
      state.students = Array.isArray(stuRes.data) ? stuRes.data : [];
      state.invoices = Array.isArray(invRes.data) ? invRes.data : [];
      state.attendance = Array.isArray(attRes.data) ? attRes.data : [];

      const pill = $('dbStatusPill');
      pill.textContent = health.label || 'Database Terhubung';
      pill.classList.toggle('db-pill--warn', state.dbMode === 'vercel-unconfigured');
      $('bannerDbMode').textContent = health.label || 'Database Aktif';
      $('bannerDbFile').textContent = health.dbFile
        ? `Tersimpan di ${health.dbFile}`
        : 'Tersinkron ke Supabase Cloud';

      updateBadges();
      renderDashboard();
      renderHistory();
      renderStudents();
      renderAttendanceLog();
    } catch (err) {
      $('dbStatusPill').textContent = 'Database Offline';
      $('dbStatusPill').classList.add('db-pill--warn');
      $('bannerDbMode').textContent = 'Gagal terhubung ke server API';
      showToast('Gagal memuat database: ' + err.message);
    }
  }

  function updateBadges() {
    $('badgeHistoryCount').textContent = state.invoices.length;
    $('badgeStudentCount').textContent = state.students.length;
  }

  // ============================================================
  // VIEW 1: DASHBOARD
  // ============================================================
  function renderDashboard() {
    const needRenewal = state.students
      .filter((s) => (Number(s.sisa_pertemuan) || 0) <= 0)
      .sort((a, b) => (Number(a.sisa_pertemuan) || 0) - (Number(b.sisa_pertemuan) || 0));

    let totalPaid = 0;
    let totalUnpaid = 0;
    state.invoices.forEach((inv) => {
      if (inv.status === 'Lunas') {
        totalPaid += Number(inv.grandTotal) || 0;
      } else if (inv.status === 'DP') {
        totalPaid += Number(inv.dpAmount) || 0;
        totalUnpaid += Number(inv.balanceDue) || 0;
      } else {
        totalUnpaid += Number(inv.grandTotal) || 0;
      }
    });

    $('kpiTotalStudents').textContent = state.students.length;
    $('kpiNeedRenewal').textContent = needRenewal.length;
    $('kpiTotalPaid').textContent = formatRupiah(totalPaid);
    $('kpiTotalUnpaid').textContent = formatRupiah(totalUnpaid);

    const tbody = $('dashRenewalBody');
    if (needRenewal.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center">Semua siswa masih memiliki sisa pertemuan aktif.</td></tr>';
      return;
    }

    tbody.innerHTML = needRenewal
      .slice(0, 12)
      .map((s) => {
        const sisa = Number(s.sisa_pertemuan) || 0;
        return `
          <tr>
            <td><strong>${escapeHtml(s.nama)}</strong></td>
            <td><span class="pill pill--ocean">${escapeHtml(s.kelas || 'Reguler')}</span></td>
            <td class="text-center num">${Number(s.hadir_bulan_ini) || 0}</td>
            <td class="text-center"><span class="pill pill--danger num">${sisa}</span></td>
            <td class="text-right">
              <button type="button" class="btn btn--sm" data-invoice-student="${escapeHtml(s.id)}">Buat Invoice</button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function startInvoiceForStudent(studentId) {
    const stu = state.students.find((s) => s.id === studentId);
    if (!stu) return;
    resetInvoiceForm(false);
    state.selectedStudentId = stu.id;
    $('studentName').value = stu.nama;
    $('parentName').value = stu.wali || '';
    $('parentPhone').value = stu.no_wa || '';
    showSelectedStudentHint(stu);

    // Suggest default package based on official BSC classes
    if (stu.kelas === 'Fun') {
      state.items = [{ desc: 'Prestasi Fun (1 Pertemuan)', qty: 1, price: 25000 }];
      $('addQuota').value = 1;
    } else if (stu.kelas === 'Prestasi') {
      state.items = [{ desc: 'Prestasi Champion (1 Pertemuan)', qty: 1, price: 30000 }];
      $('addQuota').value = 1;
    } else if (stu.kelas === 'Private') {
      state.items = [{ desc: 'Kelas Private (1 Pertemuan)', qty: 1, price: 50000 }];
      $('addQuota').value = 1;
    } else if (stu.kelas === 'Basic') {
      state.items = [{ desc: 'Kelas Basic', qty: 1, price: 250000 }];
      $('addQuota').value = 12;
    } else {
      state.items = [{ desc: 'Kelas Pemula', qty: 1, price: 250000 }];
      $('addQuota').value = 12;
    }
    renderItemInputs();
    updatePreview();
    switchTab('invoice');
    showToast(`Form invoice disiapkan untuk ${stu.nama}`);
  }

  function showSelectedStudentHint(stu) {
    const wrap = $('selectedStudentHint');
    if (!stu) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    $('selectedStudentInfo').textContent = `${stu.nama} (${stu.kelas || 'Reguler'})`;
    $('selectedStudentQuota').textContent = `Sisa saat ini: ${stu.sisa_pertemuan} pertemuan`;
  }

  // ============================================================
  // VIEW 2: INVOICE BUILDER & LIVE A4 PREVIEW
  // ============================================================
  function setDefaultDates() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const due = new Date(now.getTime() + 7 * 86400000);
    const dueStr = `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}`;
    $('invDate').value = today;
    $('invDueDate').value = dueStr;
    $('lessonPeriod').value = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }

  function generateNewInvoiceNumber() {
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const nextSeq = String(state.invoices.length + 1).padStart(3, '0');
    $('invNumber').value = `BSC-${ym}-${nextSeq}`;
    updatePreview();
  }

  function renderItemInputs() {
    const box = $('itemsContainer');
    if (state.items.length === 0) {
      box.innerHTML = '<p class="panel__sub">Belum ada paket dipilih. Klik tombol preset di atas atau Tambah Baris Paket.</p>';
      return;
    }
    box.innerHTML = state.items
      .map(
        (item, idx) => `
        <div class="item-row">
          <input class="input" type="text" data-item-desc="${idx}" value="${escapeHtml(item.desc)}" placeholder="Nama paket les">
          <input class="input num" type="number" min="1" data-item-qty="${idx}" value="${Number(item.qty) || 1}" aria-label="Jumlah">
          <input class="input num" type="number" min="0" step="5000" data-item-price="${idx}" value="${Number(item.price) || 0}" aria-label="Harga">
          <button type="button" class="icon-btn icon-btn--danger" data-item-remove="${idx}" aria-label="Hapus baris">&times;</button>
        </div>
      `
      )
      .join('');
  }

  function collectInvoiceData() {
    const subtotal = state.items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
    const discount = Math.max(0, Number($('discountNominal').value) || 0);
    const grandTotal = Math.max(0, subtotal - discount);
    const status = $('invStatus').value;
    let dpAmount = Math.max(0, Number($('dpAmount').value) || 0);
    if (status === 'Lunas') dpAmount = grandTotal;
    if (status === 'Belum Lunas') dpAmount = 0;
    const balanceDue = status === 'Lunas' ? 0 : Math.max(0, grandTotal - dpAmount);

    return {
      invNumber: $('invNumber').value.trim(),
      studentId: state.selectedStudentId,
      studentName: $('studentName').value.trim(),
      parentName: $('parentName').value.trim(),
      parentPhone: $('parentPhone').value.trim(),
      lessonPeriod: $('lessonPeriod').value.trim(),
      invDate: $('invDate').value,
      invDueDate: $('invDueDate').value,
      showDueDate: $('showDueDate').checked,
      status,
      items: state.items.map((x) => ({ desc: x.desc, qty: Number(x.qty) || 1, price: Number(x.price) || 0 })),
      subtotal,
      discount,
      grandTotal,
      dpAmount,
      balanceDue,
      addQuota: Math.max(0, Number($('addQuota').value) || 0),
      bankName: $('bankName').value.trim(),
      bankAccount: $('bankAccount').value.trim(),
      bankHolder: $('bankHolder').value.trim(),
      bankName2: $('bankName2').value.trim(),
      bankAccount2: $('bankAccount2').value.trim(),
      bankHolder2: $('bankHolder2').value.trim(),
      coachSignature: $('coachSignature').value.trim(),
      notes: $('notes').value.trim()
    };
  }

  function updatePreview() {
    const d = collectInvoiceData();
    $('dpAmountWrap').hidden = d.status !== 'DP';

    $('prevInvNumber').textContent = '#' + (d.invNumber || 'BSC-DRAFT');
    const badge = $('prevStatusBadge');
    badge.textContent = d.status;
    badge.className = 'pill ' + (d.status === 'Lunas' ? 'pill--ok' : d.status === 'DP' ? 'pill--ocean' : 'pill--warn');

    $('prevStudentName').textContent = d.studentName || '-';
    $('prevParentName').textContent = d.parentName || '-';
    $('prevParentPhone').textContent = d.parentPhone || '-';
    $('prevInvDate').textContent = formatDateIndo(d.invDate);
    $('prevSignDate').textContent = formatDateIndo(d.invDate);
    $('prevDueDateRow').hidden = !d.showDueDate;
    $('prevInvDueDate').textContent = formatDateIndo(d.invDueDate);
    $('prevLessonPeriod').textContent = d.lessonPeriod || '-';

    const tbody = $('prevItemsBody');
    if (d.items.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="text-center">Belum ada paket dipilih.</td></tr>';
    } else {
      tbody.innerHTML = d.items
        .map(
          (it) => `
          <tr>
            <td><strong>${escapeHtml(it.desc) || '-'}</strong></td>
            <td class="text-center num">${it.qty}</td>
            <td class="text-right num">${formatRupiah(it.price)}</td>
            <td class="text-right num"><strong>${formatRupiah(it.qty * it.price)}</strong></td>
          </tr>
        `
        )
        .join('');
    }

    $('prevSubtotal').textContent = formatRupiah(d.subtotal);
    $('prevDiscountRow').hidden = d.discount <= 0;
    $('prevDiscountAmount').textContent = '- ' + formatRupiah(d.discount);
    $('prevGrandTotal').textContent = formatRupiah(d.grandTotal);
    $('prevDpRow').hidden = d.status !== 'DP';
    $('prevDpAmount').textContent = '- ' + formatRupiah(d.dpAmount);

    if (d.status === 'Lunas' || d.balanceDue <= 0) {
      $('prevBalanceLabel').textContent = 'Status Tagihan';
      $('prevBalanceAmount').textContent = 'Lunas (Tidak ada tagihan)';
    } else {
      $('prevBalanceLabel').textContent = d.status === 'DP' ? 'Sisa Tagihan' : 'Harus Dibayar';
      $('prevBalanceAmount').textContent = formatRupiah(d.balanceDue);
    }

    $('prevBankName').textContent = d.bankName || '-';
    $('prevBankAccount').textContent = d.bankAccount || '-';
    $('prevBankHolder').textContent = d.bankHolder || '-';
    $('prevBank2Box').hidden = !(d.bankName2 || d.bankAccount2);
    $('prevBankName2').textContent = d.bankName2 || '-';
    $('prevBankAccount2').textContent = d.bankAccount2 || '-';
    $('prevBankHolder2').textContent = d.bankHolder2 || '-';
    $('prevCoachSignature').textContent = d.coachSignature || 'Pengurus Belitang Swimming Club';
    $('prevNotes').textContent = d.notes || '';
  }

  async function saveCurrentInvoice(silent = false) {
    const data = collectInvoiceData();
    if (!data.invNumber) {
      showToast('Nomor invoice wajib diisi.');
      return null;
    }
    if (!data.studentName) {
      showToast('Nama siswa wajib diisi.');
      return null;
    }
    try {
      const res = await apiRequest('/api/invoices', {
        method: 'POST',
        body: JSON.stringify(data)
      });
      await loadAllData();
      if (!silent) showToast(`Invoice #${data.invNumber} tersimpan ke database!`);
      return res.data || data;
    } catch (err) {
      showToast('Gagal menyimpan invoice: ' + err.message);
      return null;
    }
  }

  function buildWhatsAppMessage(d) {
    const lines = d.items.map((it, i) => `${i + 1}. ${it.desc} (${it.qty} x ${formatRupiah(it.price)}) = ${formatRupiah(it.qty * it.price)}`);
    let msg = `*INVOICE PEMBAYARAN LES RENANG*\n*Belitang Swimming Club*\n`;
    msg += `No. Invoice: #${d.invNumber}\nStatus: *${d.status}*\n--------------------------------\n`;
    msg += `Nama Siswa: ${d.studentName || '-'}\nWali Murid: ${d.parentName || '-'}\nPeriode: ${d.lessonPeriod || '-'}\nTanggal: ${formatDateIndo(d.invDate)}\n`;
    if (d.showDueDate && d.invDueDate) msg += `Jatuh Tempo: ${formatDateIndo(d.invDueDate)}\n`;
    msg += `--------------------------------\n*Rincian Paket:*\n${lines.join('\n') || '-'}\n--------------------------------\n`;
    msg += `Subtotal: ${formatRupiah(d.subtotal)}\n`;
    if (d.discount > 0) msg += `Diskon: -${formatRupiah(d.discount)}\n`;
    msg += `*Total Tagihan: ${formatRupiah(d.grandTotal)}*\n`;
    if (d.status === 'DP') msg += `DP Dibayar: ${formatRupiah(d.dpAmount)}\n`;
    msg += d.status === 'Lunas' || d.balanceDue <= 0
      ? `*Status: Lunas (Tidak ada tagihan)*\n`
      : `*Harus Dibayar: ${formatRupiah(d.balanceDue)}*\n`;
    msg += `\n*Transfer Pembayaran:*\n`;
    if (d.bankName || d.bankAccount) msg += `1. ${d.bankName} - ${d.bankAccount} (a.n. ${d.bankHolder})\n`;
    if (d.bankName2 || d.bankAccount2) msg += `2. ${d.bankName2} - ${d.bankAccount2} (a.n. ${d.bankHolder2})\n`;
    if (d.notes) msg += `\nCatatan: ${d.notes}\n`;
    msg += `\nWebsite: https://bscokutimur.vercel.app\nTerima kasih bersama *Belitang Swimming Club — BSC JUARA*!`;
    return msg;
  }

  async function sendWhatsApp(existingData = null) {
    const data = existingData || (await saveCurrentInvoice(true));
    if (!data) return;
    const phone = formatWhatsAppNumber(data.parentPhone);
    const msg = buildWhatsAppMessage(data);
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast(phone ? `Membuka WhatsApp ${phone}` : 'Membuka WhatsApp (pilih kontak manual)');
  }

  function resetInvoiceForm(notify = true) {
    state.selectedStudentId = null;
    $('studentName').value = '';
    $('parentName').value = '';
    $('parentPhone').value = '';
    $('discountNominal').value = '0';
    $('dpAmount').value = '0';
    $('addQuota').value = '0';
    $('invStatus').value = 'Belum Lunas';
    $('showDueDate').checked = true;
    $('selectedStudentHint').hidden = true;
    setDefaultDates();
    generateNewInvoiceNumber();
    state.items = [{ desc: 'Les Pemula (12 Pertemuan)', qty: 1, price: 250000 }];
    renderItemInputs();
    updatePreview();
    if (notify) showToast('Form invoice direset.');
  }

  // ============================================================
  // VIEW 3: HISTORY
  // ============================================================
  function renderHistory() {
    const q = ($('historySearch').value || '').toLowerCase().trim();
    const filterStatus = $('historyFilterStatus').value;
    const filtered = state.invoices.filter((inv) => {
      const okStatus = filterStatus === 'Semua' || inv.status === filterStatus;
      const okQ =
        !q ||
        (inv.invNumber || '').toLowerCase().includes(q) ||
        (inv.studentName || '').toLowerCase().includes(q) ||
        (inv.parentName || '').toLowerCase().includes(q);
      return okStatus && okQ;
    });

    const tbody = $('historyTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center">Belum ada data invoice yang sesuai.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((inv) => {
        const pillCls = inv.status === 'Lunas' ? 'pill--ok' : inv.status === 'DP' ? 'pill--ocean' : 'pill--warn';
        const sisa = inv.status === 'Lunas' ? 0 : inv.status === 'DP' ? Number(inv.balanceDue) || 0 : Number(inv.grandTotal) || 0;
        return `
          <tr>
            <td class="num"><strong>#${escapeHtml(inv.invNumber)}</strong></td>
            <td>
              <strong>${escapeHtml(inv.studentName)}</strong>
              <div class="panel__sub">${escapeHtml(inv.parentName || '-')} (${escapeHtml(inv.parentPhone || '-')})</div>
            </td>
            <td>${formatDateIndo(inv.invDate)}</td>
            <td class="text-right num"><strong>${formatRupiah(inv.grandTotal)}</strong></td>
            <td class="text-right num">${sisa <= 0 ? '<span class="pill pill--ok">Lunas</span>' : formatRupiah(sisa)}</td>
            <td class="text-center"><span class="pill ${pillCls}">${escapeHtml(inv.status)}</span></td>
            <td class="text-right">
              <div class="toolbar" style="justify-content:flex-end;">
                ${inv.status !== 'Lunas' ? `<button type="button" class="btn btn--success btn--sm" data-mark-paid="${escapeHtml(inv.invNumber)}">Lunas</button>` : ''}
                <button type="button" class="btn btn--soft btn--sm" data-resend-wa="${escapeHtml(inv.invNumber)}">WA</button>
                <button type="button" class="btn btn--soft btn--sm" data-edit-inv="${escapeHtml(inv.invNumber)}">Edit</button>
                <button type="button" class="btn btn--danger-soft btn--sm" data-del-inv="${escapeHtml(inv.invNumber)}">Hapus</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  async function markInvoicePaid(invNumber) {
    const inv = state.invoices.find((i) => i.invNumber === invNumber);
    if (!inv) return;
    const updated = { ...inv, status: 'Lunas', dpAmount: inv.grandTotal, balanceDue: 0 };
    try {
      await apiRequest('/api/invoices', { method: 'POST', body: JSON.stringify(updated) });
      await loadAllData();
      showToast(`Invoice #${invNumber} ditandai Lunas.`);
    } catch (err) {
      showToast('Gagal update status: ' + err.message);
    }
  }

  function loadInvoiceIntoForm(invNumber) {
    const inv = state.invoices.find((i) => i.invNumber === invNumber);
    if (!inv) return;
    state.selectedStudentId = inv.studentId || null;
    $('invNumber').value = inv.invNumber || '';
    $('invStatus').value = inv.status || 'Belum Lunas';
    $('invDate').value = inv.invDate || '';
    $('invDueDate').value = inv.invDueDate || '';
    $('showDueDate').checked = inv.showDueDate !== false;
    $('dpAmount').value = inv.dpAmount || 0;
    $('studentName').value = inv.studentName || '';
    $('parentName').value = inv.parentName || '';
    $('parentPhone').value = inv.parentPhone || '';
    $('lessonPeriod').value = inv.lessonPeriod || '';
    $('discountNominal').value = inv.discount || 0;
    $('addQuota').value = inv.addQuota || 0;
    $('bankName').value = inv.bankName || 'SeaBank';
    $('bankAccount').value = inv.bankAccount || '901596221990';
    $('bankHolder').value = inv.bankHolder || 'Arianto';
    $('bankName2').value = inv.bankName2 || 'BRI';
    $('bankAccount2').value = inv.bankAccount2 || '015201037660501';
    $('bankHolder2').value = inv.bankHolder2 || 'Arianto';
    $('coachSignature').value = inv.coachSignature || 'Pengurus Belitang Swimming Club';
    $('notes').value = inv.notes || '';
    state.items = Array.isArray(inv.items) && inv.items.length ? inv.items.map((x) => ({ ...x })) : [];
    renderItemInputs();
    updatePreview();
    switchTab('invoice');
    showToast(`Invoice #${invNumber} dimuat ke form.`);
  }

  async function deleteInvoice(invNumber) {
    try {
      await apiRequest(`/api/invoices?invNumber=${encodeURIComponent(invNumber)}`, { method: 'DELETE' });
      await loadAllData();
      showToast(`Invoice #${invNumber} dihapus dari database.`);
    } catch (err) {
      showToast('Gagal menghapus: ' + err.message);
    }
  }

  function exportCsv() {
    if (state.invoices.length === 0) {
      showToast('Belum ada data invoice untuk diekspor.');
      return;
    }
    const headers = ['No Invoice', 'Tanggal', 'Siswa', 'Wali', 'No WA', 'Periode', 'Status', 'Total', 'DP', 'Sisa'];
    const rows = state.invoices.map((i) =>
      [i.invNumber, i.invDate, i.studentName, i.parentName, i.parentPhone, i.lessonPeriod, i.status, i.grandTotal, i.dpAmount || 0, i.balanceDue || 0]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-invoice-bsc-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Rekap CSV berhasil diunduh.');
  }

  // ============================================================
  // VIEW 4: STUDENTS & ATTENDANCE
  // ============================================================
  function renderStudents() {
    const q = ($('studentSearch').value || '').toLowerCase().trim();
    const cls = $('studentFilterClass').value;
    const filtered = state.students.filter((s) => {
      const okQ = !q || s.nama.toLowerCase().includes(q) || (s.wali || '').toLowerCase().includes(q);
      const okCls =
        cls === 'Semua'
          ? true
          : cls === 'Habis'
          ? (Number(s.sisa_pertemuan) || 0) <= 0
          : (s.kelas || 'Reguler') === cls;
      return okQ && okCls;
    });

    const tbody = $('studentsTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center">Tidak ada siswa yang cocok dengan filter.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((s) => {
        const sisa = Number(s.sisa_pertemuan) || 0;
        const sisaCls = sisa <= 0 ? 'pill--danger' : sisa <= 2 ? 'pill--warn' : 'pill--ok';
        return `
          <tr>
            <td><strong>${escapeHtml(s.nama)}</strong></td>
            <td><span class="pill pill--ocean">${escapeHtml(s.kelas || 'Reguler')}</span></td>
            <td>${escapeHtml(s.wali || '-')} <span class="panel__sub">${escapeHtml(s.no_wa || '')}</span></td>
            <td class="text-center num">${Number(s.hadir_bulan_ini) || 0}</td>
            <td class="text-center"><span class="pill ${sisaCls} num">${sisa}</span></td>
            <td class="text-right">
              <div class="toolbar" style="justify-content:flex-end;">
                <button type="button" class="btn btn--success btn--sm" data-attend-student="${escapeHtml(s.id)}">Hadir</button>
                <button type="button" class="btn btn--sm" data-invoice-student="${escapeHtml(s.id)}">Invoice</button>
                <button type="button" class="btn btn--soft btn--sm" data-edit-student="${escapeHtml(s.id)}">Edit</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderAttendanceLog() {
    const tbody = $('attendanceLogBody');
    if (state.attendance.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="text-center">Belum ada log absensi.</td></tr>';
      return;
    }
    tbody.innerHTML = state.attendance
      .slice(0, 30)
      .map(
        (a) => `
        <tr>
          <td><strong>${escapeHtml(a.nama)}</strong></td>
          <td class="num">${escapeHtml(a.tanggal)}</td>
          <td class="num">${escapeHtml(a.jam)}</td>
          <td>${escapeHtml(a.keterangan || 'Hadir')}</td>
        </tr>
      `
      )
      .join('');
  }

  async function recordAttendance(studentId) {
    const stu = state.students.find((s) => s.id === studentId);
    if (!stu) return;
    try {
      await apiRequest('/api/attendance', {
        method: 'POST',
        body: JSON.stringify({ studentId: stu.id, nama: stu.nama, keterangan: 'Hadir Latihan' })
      });
      await loadAllData();
      showToast(`Absensi ${stu.nama} tercatat. Sisa pertemuan diperbarui.`);
    } catch (err) {
      showToast('Gagal mencatat absensi: ' + err.message);
    }
  }

  function openStudentModal(student = null) {
    $('studentModalTitle').textContent = student ? 'Edit Data Siswa' : 'Tambah Siswa Baru';
    $('stuId').value = student ? student.id : '';
    $('stuNama').value = student ? student.nama : '';
    $('stuKelas').value = student ? student.kelas || 'Reguler' : 'Reguler';
    $('stuSisa').value = student ? student.sisa_pertemuan : 12;
    $('stuWali').value = student ? student.wali || '' : '';
    $('stuWa').value = student ? student.no_wa || '' : '';
    $('studentModal').hidden = false;
    $('stuNama').focus();
  }

  function closeStudentModal() {
    $('studentModal').hidden = true;
  }

  // ============================================================
  // AUTOCOMPLETE SISWA DI FORM INVOICE
  // ============================================================
  function renderStudentAutocomplete(query) {
    const list = $('studentSuggestions');
    const q = (query || '').toLowerCase().trim();
    if (!q) {
      list.hidden = true;
      return;
    }
    const matches = state.students.filter((s) => s.nama.toLowerCase().includes(q)).slice(0, 8);
    if (matches.length === 0) {
      list.hidden = true;
      return;
    }
    list.innerHTML = matches
      .map(
        (s) => `
        <button type="button" class="autocomplete-item" data-pick-student="${escapeHtml(s.id)}">
          <span><strong>${escapeHtml(s.nama)}</strong> (${escapeHtml(s.kelas || 'Reguler')})</span>
          <span class="pill ${Number(s.sisa_pertemuan) <= 0 ? 'pill--danger' : 'pill--ok'} num">Sisa ${s.sisa_pertemuan}</span>
        </button>
      `
      )
      .join('');
    list.hidden = false;
  }

  // ============================================================
  // EVENT BINDING
  // ============================================================
  function bindEvents() {
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    $('brandHomeLink').addEventListener('click', (e) => {
      e.preventDefault();
      switchTab('dashboard');
    });
    $('dashCreateInvoiceBtn').addEventListener('click', () => {
      resetInvoiceForm(false);
      switchTab('invoice');
    });
    $('dashOpenStudentsBtn').addEventListener('click', () => switchTab('students'));
    $('dashViewAllStudentsBtn').addEventListener('click', () => {
      $('studentFilterClass').value = 'Habis';
      switchTab('students');
    });

    // Invoice form inputs
    [
      'invNumber', 'invStatus', 'invDate', 'invDueDate', 'showDueDate', 'dpAmount',
      'studentName', 'parentName', 'parentPhone', 'lessonPeriod', 'discountNominal',
      'addQuota', 'bankName', 'bankAccount', 'bankHolder', 'bankName2', 'bankAccount2',
      'bankHolder2', 'coachSignature', 'notes'
    ].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('input', () => {
        if (id === 'studentName') renderStudentAutocomplete(el.value);
        updatePreview();
      });
      el.addEventListener('change', updatePreview);
    });

    // Autocomplete click
    $('studentSuggestions').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-student]');
      if (!btn) return;
      const stu = state.students.find((s) => s.id === btn.dataset.pickStudent);
      if (stu) {
        state.selectedStudentId = stu.id;
        $('studentName').value = stu.nama;
        if (stu.wali) $('parentName').value = stu.wali;
        if (stu.no_wa) $('parentPhone').value = stu.no_wa;
        showSelectedStudentHint(stu);
        updatePreview();
      }
      $('studentSuggestions').hidden = true;
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.autocomplete-wrap')) {
        $('studentSuggestions').hidden = true;
      }
    });

    // Presets
    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [desc, price, quota] = btn.dataset.preset.split('|');
        state.items.push({ desc, qty: 1, price: Number(price) || 0 });
        $('addQuota').value = (Number($('addQuota').value) || 0) + (Number(quota) || 0);
        renderItemInputs();
        updatePreview();
      });
    });

    $('btnAddItemRow').addEventListener('click', () => {
      state.items.push({ desc: '', qty: 1, price: 0 });
      renderItemInputs();
      updatePreview();
    });

    $('itemsContainer').addEventListener('input', (e) => {
      const t = e.target;
      if (t.dataset.itemDesc !== undefined) state.items[Number(t.dataset.itemDesc)].desc = t.value;
      if (t.dataset.itemQty !== undefined) state.items[Number(t.dataset.itemQty)].qty = Math.max(1, Number(t.value) || 1);
      if (t.dataset.itemPrice !== undefined) state.items[Number(t.dataset.itemPrice)].price = Math.max(0, Number(t.value) || 0);
      updatePreview();
    });

    $('itemsContainer').addEventListener('click', (e) => {
      const rm = e.target.closest('[data-item-remove]');
      if (!rm) return;
      state.items.splice(Number(rm.dataset.itemRemove), 1);
      renderItemInputs();
      updatePreview();
    });

    $('btnGenInvNum').addEventListener('click', generateNewInvoiceNumber);
    $('btnResetForm').addEventListener('click', () => resetInvoiceForm(true));
    $('btnSaveInvoice').addEventListener('click', () => saveCurrentInvoice(false));
    $('btnSendWa').addEventListener('click', () => sendWhatsApp(null));
    $('btnPrintPdf').addEventListener('click', () => window.print());
    $('btnCopyWa').addEventListener('click', async () => {
      const msg = buildWhatsAppMessage(collectInvoiceData());
      try {
        await navigator.clipboard.writeText(msg);
        showToast('Teks tagihan WhatsApp disalin!');
      } catch {
        showToast('Gagal menyalin teks.');
      }
    });

    // History & Dashboard & Students delegated actions
    $('historySearch').addEventListener('input', renderHistory);
    $('historyFilterStatus').addEventListener('change', renderHistory);
    $('btnExportCsv').addEventListener('click', exportCsv);

    $('studentSearch').addEventListener('input', renderStudents);
    $('studentFilterClass').addEventListener('change', renderStudents);
    $('btnOpenAddStudent').addEventListener('click', () => openStudentModal(null));
    $('btnCloseStudentModal').addEventListener('click', closeStudentModal);
    $('btnCancelStudentModal').addEventListener('click', closeStudentModal);

    $('studentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        id: $('stuId').value || undefined,
        nama: $('stuNama').value.trim(),
        kelas: $('stuKelas').value,
        sisa_pertemuan: Number($('stuSisa').value) || 0,
        wali: $('stuWali').value.trim(),
        no_wa: $('stuWa').value.trim()
      };
      try {
        await apiRequest('/api/students', { method: 'POST', body: JSON.stringify(payload) });
        closeStudentModal();
        await loadAllData();
        showToast(`Data siswa ${payload.nama.toUpperCase()} tersimpan!`);
      } catch (err) {
        showToast('Gagal menyimpan siswa: ' + err.message);
      }
    });

    document.body.addEventListener('click', (e) => {
      const invStu = e.target.closest('[data-invoice-student]');
      if (invStu) return startInvoiceForStudent(invStu.dataset.invoiceStudent);

      const attStu = e.target.closest('[data-attend-student]');
      if (attStu) return recordAttendance(attStu.dataset.attendStudent);

      const editStu = e.target.closest('[data-edit-student]');
      if (editStu) {
        const st = state.students.find((s) => s.id === editStu.dataset.editStudent);
        if (st) openStudentModal(st);
        return;
      }

      const paidBtn = e.target.closest('[data-mark-paid]');
      if (paidBtn) return markInvoicePaid(paidBtn.dataset.markPaid);

      const waBtn = e.target.closest('[data-resend-wa]');
      if (waBtn) {
        const inv = state.invoices.find((i) => i.invNumber === waBtn.dataset.resendWa);
        if (inv) sendWhatsApp(inv);
        return;
      }

      const editInv = e.target.closest('[data-edit-inv]');
      if (editInv) return loadInvoiceIntoForm(editInv.dataset.editInv);

      const delInv = e.target.closest('[data-del-inv]');
      if (delInv) return deleteInvoice(delInv.dataset.delInv);
    });
  }

  // ============================================================
  // AUTH GATE (Login / Logout)
  // ============================================================
  const AUTH_KEY = 'bsc_admin_auth_v1';

  function isLoggedIn() {
    try {
      return sessionStorage.getItem(AUTH_KEY) === '1';
    } catch {
      return false;
    }
  }

  function showAdminShell() {
    const gate = $('adminLoginGate');
    const shell = $('adminAppShell');
    if (gate) gate.hidden = true;
    if (shell) shell.hidden = false;
    loadAllData().then(() => {
      generateNewInvoiceNumber();
      updatePreview();
    });
  }

  function showLoginGate() {
    const gate = $('adminLoginGate');
    const shell = $('adminAppShell');
    if (gate) gate.hidden = false;
    if (shell) shell.hidden = true;
  }

  function bindAuth() {
    const form = $('adminLoginForm');
    const errEl = $('loginError');
    const btn = $('loginSubmitBtn');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        errEl.hidden = true;
        btn.disabled = true;
        try {
          await apiRequest('/api/auth', {
            method: 'POST',
            body: JSON.stringify({
              username: $('loginUsername').value.trim(),
              password: $('loginPassword').value
            })
          });
          sessionStorage.setItem(AUTH_KEY, '1');
          $('loginPassword').value = '';
          showAdminShell();
          showToast('Berhasil masuk ke Portal Admin BSC!');
        } catch (err) {
          errEl.textContent = err.message || 'Login gagal.';
          errEl.hidden = false;
        } finally {
          btn.disabled = false;
        }
      });
    }

    const logoutBtn = $('btnAdminLogout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        sessionStorage.removeItem(AUTH_KEY);
        showLoginGate();
        showToast('Anda telah keluar dari Portal Admin.');
      });
    }
  }

  // INIT
  setDefaultDates();
  renderItemInputs();
  bindEvents();
  bindAuth();
  if (isLoggedIn()) {
    showAdminShell();
  } else {
    showLoginGate();
  }
})();
