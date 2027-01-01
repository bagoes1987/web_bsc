const { isConfigured, sbFetch } = require('./_supabase');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isConfigured()) {
    return res.status(200).json({
      ok: true,
      mode: 'vercel-unconfigured',
      label: 'Online (Belum terhubung Supabase)',
      hint: 'Tambahkan SUPABASE_URL dan SUPABASE_ANON_KEY di Vercel Environment Variables.'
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
