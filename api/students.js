const { isConfigured, sbFetch, getSeedDB } = require('./_supabase');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isConfigured()) {
    const db = getSeedDB();
    if (req.method === 'GET') {
      return res.status(200).json({ ok: true, data: db.students || [], coaches: db.coaches || [] });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const nama = String(body.nama || '').trim().toUpperCase();
      if (!nama) return res.status(400).json({ ok: false, error: 'Nama siswa wajib diisi.' });
      const rec = {
        id: body.id || `stu-${Date.now()}`,
        nama,
        wali: String(body.wali || '').trim(),
        no_wa: String(body.no_wa || '').trim(),
        kelas: String(body.kelas || 'Basic').trim(),
        hadir_bulan_ini: Number(body.hadir_bulan_ini) || 0,
        sisa_pertemuan: Number(body.sisa_pertemuan) || 0,
        catatan: String(body.catatan || '').trim()
      };
      const idx = db.students.findIndex((s) => s.id === rec.id);
      if (idx >= 0) db.students[idx] = rec;
      else db.students.unshift(rec);
      return res.status(200).json({ ok: true, data: rec });
    }
    if (req.method === 'DELETE') {
      const id = req.query.id;
      db.students = (db.students || []).filter((s) => s.id !== id);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  try {
    if (req.method === 'GET') {
      const data = await sbFetch('students', { query: 'select=*&order=nama.asc' });
      return res.status(200).json({ ok: true, data });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const nama = String(body.nama || '').trim().toUpperCase();
      if (!nama) return res.status(400).json({ ok: false, error: 'Nama siswa wajib diisi.' });
      const record = {
        id: body.id || `stu-${Date.now()}`,
        nama,
        wali: String(body.wali || '').trim(),
        no_wa: String(body.no_wa || '').trim(),
        kelas: String(body.kelas || 'Basic').trim(),
        hadir_bulan_ini: Number(body.hadir_bulan_ini) || 0,
        sisa_pertemuan: Number(body.sisa_pertemuan) || 0,
        catatan: String(body.catatan || '').trim(),
        updated_at: new Date().toISOString()
      };
      const saved = await sbFetch('students', {
        method: 'POST',
        body: record,
        prefer: 'resolution=merge-duplicates,return=representation'
      });
      return res.status(200).json({ ok: true, data: Array.isArray(saved) ? saved[0] : record });
    }
    if (req.method === 'DELETE') {
      const id = req.query.id;
      if (!id) return res.status(400).json({ ok: false, error: 'Parameter id wajib.' });
      await sbFetch('students', { method: 'DELETE', query: `id=eq.${encodeURIComponent(id)}` });
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
