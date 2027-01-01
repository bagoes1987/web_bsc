const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DB_PATH = path.join(__dirname, 'data', 'database.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

function readDB() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const initial = {
        meta: { club_name: 'Belitang Swimming Club', updated_at: new Date().toISOString() },
        coaches: [],
        students: [],
        invoices: [],
        attendance: []
      };
      fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
      fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch (err) {
    console.error('Failed reading database.json:', err);
    return { meta: {}, coaches: [], students: [], invoices: [], attendance: [] };
  }
}

function writeDB(db) {
  db.meta = db.meta || {};
  db.meta.updated_at = new Date().toISOString();
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_PATH);
}

function sendJSON(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method;

  if (pathname === '/api/auth' && method === 'POST') {
    const body = await parseBody(req);
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '').trim();
    const expectedUser = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
    const expectedPass = process.env.ADMIN_PASSWORD || 'bscjuara';
    if (username === expectedUser && password === expectedPass) {
      return sendJSON(res, 200, { ok: true, user: { username: expectedUser, role: 'Pengurus BSC' } });
    }
    return sendJSON(res, 401, { ok: false, error: 'Username atau password salah.' });
  }

  if (pathname === '/api/health' && method === 'GET') {
    const db = readDB();
    return sendJSON(res, 200, {
      ok: true,
      mode: 'local-json',
      label: 'Database Lokal (Laptop)',
      dbFile: 'data/database.json',
      counts: {
        students: db.students.length,
        invoices: db.invoices.length,
        attendance: db.attendance.length
      },
      updatedAt: db.meta?.updated_at || null
    });
  }

  // --- STUDENTS ---
  if (pathname === '/api/students') {
    const db = readDB();
    if (method === 'GET') {
      return sendJSON(res, 200, { ok: true, data: db.students, coaches: db.coaches || [] });
    }
    if (method === 'POST') {
      const body = await parseBody(req);
      const nama = String(body.nama || '').trim().toUpperCase();
      if (!nama) return sendJSON(res, 400, { ok: false, error: 'Nama siswa wajib diisi.' });
      const existingIdx = body.id ? db.students.findIndex(s => s.id === body.id) : -1;
      const record = {
        id: existingIdx >= 0 ? body.id : `stu-${Date.now()}`,
        nama,
        wali: String(body.wali || '').trim(),
        no_wa: String(body.no_wa || '').trim(),
        kelas: String(body.kelas || 'Reguler').trim(),
        hadir_bulan_ini: Number(body.hadir_bulan_ini) || 0,
        sisa_pertemuan: Number(body.sisa_pertemuan) || 0,
        catatan: String(body.catatan || '').trim()
      };
      if (existingIdx >= 0) {
        db.students[existingIdx] = record;
      } else {
        db.students.unshift(record);
      }
      db.students.sort((a, b) => a.nama.localeCompare(b.nama));
      writeDB(db);
      return sendJSON(res, 200, { ok: true, data: record });
    }
    if (method === 'DELETE') {
      const id = urlObj.searchParams.get('id');
      if (!id) return sendJSON(res, 400, { ok: false, error: 'Parameter id wajib.' });
      db.students = db.students.filter(s => s.id !== id);
      writeDB(db);
      return sendJSON(res, 200, { ok: true });
    }
  }

  // --- INVOICES ---
  if (pathname === '/api/invoices') {
    const db = readDB();
    if (method === 'GET') {
      return sendJSON(res, 200, { ok: true, data: db.invoices });
    }
    if (method === 'POST') {
      const body = await parseBody(req);
      const invNumber = String(body.invNumber || '').trim();
      if (!invNumber) return sendJSON(res, 400, { ok: false, error: 'Nomor invoice wajib diisi.' });
      const record = { ...body, invNumber, savedAt: new Date().toISOString() };
      const idx = db.invoices.findIndex(i => i.invNumber === invNumber);
      const prevStatus = idx >= 0 ? db.invoices[idx].status : null;
      if (idx >= 0) {
        db.invoices[idx] = record;
      } else {
        db.invoices.unshift(record);
      }

      // Optional: if status became Lunas and addQuota > 0 and not yet applied
      const addQuota = Number(body.addQuota) || 0;
      if (record.status === 'Lunas' && addQuota > 0 && prevStatus !== 'Lunas' && !record.quotaApplied) {
        const st = db.students.find(
          s => (body.studentId && s.id === body.studentId) || s.nama.toUpperCase() === String(body.studentName || '').trim().toUpperCase()
        );
        if (st) {
          st.sisa_pertemuan = (Number(st.sisa_pertemuan) || 0) + addQuota;
          record.quotaApplied = true;
          if (idx >= 0) db.invoices[idx] = record;
          else db.invoices[0] = record;
        }
      }

      // Sync parent info back to student record if matched and empty
      const matchedStudent = db.students.find(
        s => (body.studentId && s.id === body.studentId) || s.nama.toUpperCase() === String(body.studentName || '').trim().toUpperCase()
      );
      if (matchedStudent) {
        if (body.parentName && !matchedStudent.wali) matchedStudent.wali = body.parentName;
        if (body.parentPhone && !matchedStudent.no_wa) matchedStudent.no_wa = body.parentPhone;
      }

      writeDB(db);
      return sendJSON(res, 200, { ok: true, data: record });
    }
    if (method === 'DELETE') {
      const invNumber = urlObj.searchParams.get('invNumber');
      if (!invNumber) return sendJSON(res, 400, { ok: false, error: 'Parameter invNumber wajib.' });
      db.invoices = db.invoices.filter(i => i.invNumber !== invNumber);
      writeDB(db);
      return sendJSON(res, 200, { ok: true });
    }
  }

  // --- ATTENDANCE ---
  if (pathname === '/api/attendance') {
    const db = readDB();
    if (method === 'GET') {
      return sendJSON(res, 200, { ok: true, data: db.attendance });
    }
    if (method === 'POST') {
      const body = await parseBody(req);
      const studentId = body.studentId;
      const nama = String(body.nama || '').trim().toUpperCase();
      if (!nama) return sendJSON(res, 400, { ok: false, error: 'Nama siswa wajib diisi.' });
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const tanggal = body.tanggal || `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const jam = body.jam || `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      const entry = {
        id: `att-${Date.now()}`,
        studentId: studentId || null,
        nama,
        tanggal,
        jam,
        keterangan: String(body.keterangan || 'Hadir').trim()
      };
      db.attendance.unshift(entry);
      if (db.attendance.length > 300) db.attendance = db.attendance.slice(0, 300);

      // Update student attendance count and decrement sisa_pertemuan
      const st = db.students.find(s => (studentId && s.id === studentId) || s.nama.toUpperCase() === nama);
      if (st) {
        st.hadir_bulan_ini = (Number(st.hadir_bulan_ini) || 0) + 1;
        st.sisa_pertemuan = (Number(st.sisa_pertemuan) || 0) - 1;
      }

      writeDB(db);
      return sendJSON(res, 200, { ok: true, data: entry, student: st || null });
    }
  }

  return sendJSON(res, 404, { ok: false, error: 'Endpoint tidak ditemukan.' });
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host}`);
    if (urlObj.pathname.startsWith('/api/')) {
      return await handleApi(req, res, urlObj);
    }

    let reqPath = decodeURIComponent(urlObj.pathname);
    if (reqPath === '/') reqPath = '/index.html';
    if (reqPath === '/admin' || reqPath === '/admin/') reqPath = '/admin.html';
    const safePath = path.normalize(reqPath).replace(/^(\.\.[\/\\])+/, '');
    let filePath = path.join(PUBLIC_DIR, safePath);

    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const isCode = ['.html', '.css', '.js', '.json'].includes(ext);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': isCode ? 'no-cache, no-store, must-revalidate' : 'public, max-age=3600'
    });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error(err);
    sendJSON(res, 500, { ok: false, error: err.message || 'Internal Server Error' });
  }
});

server.listen(PORT, () => {
  console.log(`Belitang Swimming Club Web App running at http://localhost:${PORT}`);
  console.log(`Local database file: ${DB_PATH}`);
});
