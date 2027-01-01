// Shared Supabase REST helper for Vercel Serverless Functions
// Uses native fetch (Node 18+) so zero npm dependencies are required.

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';

function isConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

async function sbFetch(table, { method = 'GET', query = '', body = null, prefer = '' } = {}) {
  const url = `${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${table}${query ? '?' + query : ''}`;
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json'
  };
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

module.exports = { isConfigured, sbFetch };
