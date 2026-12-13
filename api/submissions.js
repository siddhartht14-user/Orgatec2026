// Returns every stored submission to the admin dot in the app. Protected by the ADMIN_PIN env var.
const crypto = require('crypto');
const h = s => crypto.createHash('sha256').update(String(s)).digest();
const redis = () => ({ url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL, token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN });

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ ok: false, error: 'method' }); }
  const pin = process.env.ADMIN_PIN;
  if (!pin) return res.status(500).json({ ok: false, error: 'no-admin-pin' });
  const given = String(req.headers['x-admin-pin'] || '');
  if (!crypto.timingSafeEqual(h(given), h(pin))) { await new Promise(r => setTimeout(r, 1200)); return res.status(401).json({ ok: false, error: 'wrong-pin' }); }
  const r = redis();
  if (!r.url || !r.token) return res.status(500).json({ ok: false, error: 'no-storage' });
  try {
    const p = await fetch(r.url, { method: 'POST', headers: { Authorization: 'Bearer ' + r.token, 'Content-Type': 'application/json' }, body: JSON.stringify(['LRANGE', 'finder:subs', 0, -1]) });
    if (!p.ok) return res.status(502).json({ ok: false, error: 'storage-' + p.status });
    const j = await p.json();
    const rows = (j.result || []).map(s => { try { return JSON.parse(s); } catch (_) { return null; } }).filter(Boolean);
    return res.status(200).json({ ok: true, rows });
  } catch (_) { return res.status(502).json({ ok: false, error: 'network' }); }
};
