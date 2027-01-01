const fs = require('fs');
const path = require('path');

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';

function isConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

let cachedSeed = null;
function getSeedDB() {
  if (!cachedSeed) {
    try {
      const p = path.join(process.cwd(), 'data', 'database.json');
      cachedSeed = JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch {
      cachedSeed = { students: [], invoices: [], attendance: [], coaches: [] };
    }
  }
  return cachedSeed;
}

async function sbFetch(table, { method = 'GET', query = '', body = null, prefer = '' } = {}) {
  const url = `${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${table}${query ? '?' + query : ''}`;
  const headers = {
    apikey: SUPABASE_KEY,
    'Content-Type': 'application/json'
  };
  if (SUPABASE_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_KEY}`;
  }
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (!res.ok) {
    throw new Error(typeof json === 'object' && json?.message ? json.message : `Supabase error ${res.status}`);
  }
  return json;
}

module.exports = { isConfigured, sbFetch, getSeedDB };
