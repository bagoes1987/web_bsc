const { isConfigured, sbFetch, getSeedDB } = require('./_supabase');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isConfigured()) {
    const db = getSeedDB();
    db.attendance = db.attendance || [];
    if (req.method === 'GET') {
      return res.status(200).json({ ok: true, data: db.attendance });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const nama = String(body.nama || '').trim().toUpperCase();
      if (!nama) return res.status(400).json({ ok: false, error: 'Nama siswa wajib diisi.' });
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const entry = {
        id: `att-${Date.now()}`,
        student_id: body.studentId || null,
        nama,
        tanggal: body.tanggal || `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
        jam: body.jam || `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
        keterangan: String(body.keterangan || 'Hadir').trim()
      };
      db.attendance.unshift(entry);
      const st = (db.students || []).find((s) => s.id === body.studentId || s.nama.toUpperCase() === nama);
      if (st) {
        st.hadir_bulan_ini = (Number(st.hadir_bulan_ini) || 0) + 1;
        st.sisa_pertemuan = (Number(st.sisa_pertemuan) || 0) - 1;
      }
      return res.status(200).json({ ok: true, data: entry });
    }
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  try {
    if (req.method === 'GET') {
      const rows = await sbFetch('attendance', { query: 'select=*&order=tanggal.desc,jam.desc&limit=200' });
      return res.status(200).json({ ok: true, data: rows || [] });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const nama = String(body.nama || '').trim().toUpperCase();
      if (!nama) return res.status(400).json({ ok: false, error: 'Nama siswa wajib diisi.' });
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const entry = {
        id: `att-${Date.now()}`,
        student_id: body.studentId || null,
        nama,
        tanggal: body.tanggal || `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
        jam: body.jam || `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
        keterangan: String(body.keterangan || 'Hadir').trim()
      };
      await sbFetch('attendance', { method: 'POST', body: entry, prefer: 'return=representation' });
      if (body.studentId) {
        const list = await sbFetch('students', { query: `id=eq.${encodeURIComponent(body.studentId)}` });
        if (Array.isArray(list) && list[0]) {
          const st = list[0];
          await sbFetch('students', {
            method: 'PATCH',
            query: `id=eq.${encodeURIComponent(body.studentId)}`,
            body: {
              hadir_bulan_ini: (Number(st.hadir_bulan_ini) || 0) + 1,
              sisa_pertemuan: (Number(st.sisa_pertemuan) || 0) - 1,
              updated_at: new Date().toISOString()
            }
          });
        }
      }
      return res.status(200).json({ ok: true, data: entry });
    }
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
