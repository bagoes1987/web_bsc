// Vercel Serverless Auth Endpoint for Belitang Swimming Club Portal Admin
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '').trim();
    const expectedUser = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
    const expectedPass = process.env.ADMIN_PASSWORD || 'bscjuara';

    if (username === expectedUser && password === expectedPass) {
      return res.status(200).json({
        ok: true,
        user: { username: expectedUser, role: 'Pengurus BSC' }
      });
    }
    return res.status(401).json({ ok: false, error: 'Username atau password salah.' });
  } catch (err) {
    return res.status(400).json({ ok: false, error: 'Permintaan tidak valid.' });
  }
};
