const { isConfigured, sbFetch, getSeedDB } = require('./_supabase');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isConfigured()) {
    const db = getSeedDB();
    return res.status(200).json({
      ok: true,
      mode: 'vercel-demo',
      label: 'Online (Mode Data Awal — Hubungkan Supabase untuk Simpan Permanen)',
      counts: {
        students: (db.students || []).length,
        invoices: (db.invoices || []).length,
        attendance: (db.attendance || []).length
      }
    });
  }
  try {
    const [students, invoices, attendance] = await Promise.all([
      sbFetch('students', { query: 'select=id' }),
      sbFetch('invoices', { query: 'select=inv_number' }),
      sbFetch('attendance', { query: 'select=id' })
    ]);
    return res.status(200).json({
      ok: true,
      mode: 'supabase',
      label: 'Supabase Cloud (Online)',
      counts: {
        students: Array.isArray(students) ? students.length : 0,
        invoices: Array.isArray(invoices) ? invoices.length : 0,
        attendance: Array.isArray(attendance) ? attendance.length : 0
      }
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
