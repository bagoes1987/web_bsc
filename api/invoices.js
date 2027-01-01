const { isConfigured, sbFetch, getSeedDB } = require('./_supabase');

function toDbInvoice(b) {
  return {
    inv_number: String(b.invNumber || '').trim(),
    student_id: b.studentId || null,
    student_name: String(b.studentName || '').trim(),
    parent_name: String(b.parentName || '').trim(),
    parent_phone: String(b.parentPhone || '').trim(),
    lesson_period: String(b.lessonPeriod || '').trim(),
    inv_date: b.invDate || '',
    inv_due_date: b.invDueDate || '',
    show_due_date: b.showDueDate !== false,
    status: b.status || 'Belum Lunas',
    items: Array.isArray(b.items) ? b.items : [],
    subtotal: Number(b.subtotal) || 0,
    discount: Number(b.discount) || 0,
    grand_total: Number(b.grandTotal) || 0,
    dp_amount: Number(b.dpAmount) || 0,
    balance_due: Number(b.balanceDue) || 0,
    bank_name: b.bankName || 'SeaBank',
    bank_account: b.bankAccount || '901596221990',
    bank_holder: b.bankHolder || 'Arianto',
    bank_name2: b.bankName2 || 'BRI',
    bank_account2: b.bankAccount2 || '015201037660501',
    bank_holder2: b.bankHolder2 || 'Arianto',
    coach_signature: b.coachSignature || 'Pengurus Belitang Swimming Club',
    club_website: b.clubWebsite || 'https://bscokutimur.vercel.app',
    notes: b.notes || '',
    quota_added: Number(b.addQuota) || 0,
    saved_at: new Date().toISOString()
  };
}

function fromDbInvoice(r) {
  return {
    invNumber: r.inv_number,
    studentId: r.student_id,
    studentName: r.student_name,
    parentName: r.parent_name,
    parentPhone: r.parent_phone,
    lessonPeriod: r.lesson_period,
    invDate: r.inv_date,
    invDueDate: r.inv_due_date,
    showDueDate: r.show_due_date !== false,
    status: r.status,
    items: Array.isArray(r.items) ? r.items : [],
    subtotal: Number(r.subtotal) || 0,
    discount: Number(r.discount) || 0,
    grandTotal: Number(r.grand_total) || 0,
    dpAmount: Number(r.dp_amount) || 0,
    balanceDue: Number(r.balance_due) || 0,
    bankName: r.bank_name,
    bankAccount: r.bank_account,
    bankHolder: r.bank_holder,
    bankName2: r.bank_name2,
    bankAccount2: r.bank_account2,
    bankHolder2: r.bank_holder2,
    coachSignature: r.coach_signature,
    clubWebsite: r.club_website,
    notes: r.notes,
    addQuota: Number(r.quota_added) || 0,
    savedAt: r.saved_at
  };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isConfigured()) {
    const db = getSeedDB();
    db.invoices = db.invoices || [];
    if (req.method === 'GET') {
      return res.status(200).json({ ok: true, data: db.invoices });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      if (!body.invNumber) return res.status(400).json({ ok: false, error: 'Nomor invoice wajib diisi.' });
      const rec = { ...body, savedAt: new Date().toISOString() };
      const idx = db.invoices.findIndex((i) => i.invNumber === rec.invNumber);
      if (idx >= 0) db.invoices[idx] = rec;
      else db.invoices.unshift(rec);
      return res.status(200).json({ ok: true, data: rec });
    }
    if (req.method === 'DELETE') {
      const invNumber = req.query.invNumber;
      db.invoices = db.invoices.filter((i) => i.invNumber !== invNumber);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  try {
    if (req.method === 'GET') {
      const rows = await sbFetch('invoices', { query: 'select=*&order=saved_at.desc' });
      return res.status(200).json({ ok: true, data: (rows || []).map(fromDbInvoice) });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      if (!body.invNumber) return res.status(400).json({ ok: false, error: 'Nomor invoice wajib diisi.' });
      const payload = toDbInvoice(body);
      const saved = await sbFetch('invoices', {
        method: 'POST',
        body: payload,
        prefer: 'resolution=merge-duplicates,return=representation'
      });
      return res.status(200).json({ ok: true, data: Array.isArray(saved) && saved[0] ? fromDbInvoice(saved[0]) : body });
    }
    if (req.method === 'DELETE') {
      const invNumber = req.query.invNumber;
      if (!invNumber) return res.status(400).json({ ok: false, error: 'Parameter invNumber wajib.' });
      await sbFetch('invoices', { method: 'DELETE', query: `inv_number=eq.${encodeURIComponent(invNumber)}` });
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
