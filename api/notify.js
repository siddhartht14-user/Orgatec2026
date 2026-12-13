// Vercel serverless function. For each completed selection:
//  - if the visitor gave an email: stores the submission (time, organisation, role, email, products with images)
//    in Redis (Upstash, added from the Vercel Storage tab) so the admin dot in the app can list and download it
//  - if NOTIFY_TO is set: emails the team inbox a short lead note (Resend)
// Env vars (Vercel): KV_REST_API_URL + KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN),
//   RESEND_API_KEY + NOTIFY_TO (optional lead email), RESEND_FROM (optional), PUBLIC_URL (default below)
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => String(s == null ? '' : s).replace(/[\r\n]+/g, ' ').trim().slice(0, n);
const redis = () => ({ url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL, token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN });

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false, error: 'method' }); }
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (_) { return res.status(400).json({ ok: false, error: 'bad-json' }); } }
  b = b || {};
  const SITE = (process.env.PUBLIC_URL || 'https://orgatec2026.vercel.app').replace(/\/$/, '');
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 60).map(x => ({
    name: clip(x && x.name, 60), brand: clip(x && x.brand, 60),
    image: /^img\/[A-Za-z0-9._-]+$/.test(String(x && x.image || '')) ? SITE + '/' + x.image : ''
  })).filter(x => x.name);
  if (!items.length) return res.status(400).json({ ok: false, error: 'empty' });
  const org = clip(b.org, 80), role = clip(b.role, 40);
  const email = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/.test(String(b.email || '').trim()) ? String(b.email).trim().slice(0, 120) : '';
  const now = new Date();
  const out = { ok: true, stored: 'skipped', team: 'skipped' };

  // 1) store (only submissions with an email id)
  if (email) {
    const r = redis();
    if (!r.url || !r.token) out.stored = 'not-configured';
    else {
      try {
        const rec = JSON.stringify({ ts: now.toISOString(), org, role, email, items });
        const p = await fetch(r.url, { method: 'POST', headers: { Authorization: 'Bearer ' + r.token, 'Content-Type': 'application/json' }, body: JSON.stringify(['RPUSH', 'finder:subs', rec]) });
        out.stored = p.ok ? 'ok' : 'failed-' + p.status;
      } catch (_) { out.stored = 'failed'; }
    }
  }

  // 2) optional lead email to the team inbox
  const key = process.env.RESEND_API_KEY, TO = process.env.NOTIFY_TO;
  if (key && TO) {
    const ist = now.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) + ' IST';
    const rows = [['Time', ist], ['Organisation', org || '-'], ['Role', role || '-'], ['Email', email || '-']];
    const names = items.map(i => i.name);
    const text = 'Orgatec India 2026 - new visitor\n\n' + rows.map(r => r[0] + ': ' + r[1]).join('\n') + '\n\nProducts chosen (' + names.length + '):\n' + names.map((p, i) => (i + 1) + '. ' + p).join('\n') + '\n';
    const html = '<div style="font-family:Arial,Helvetica,sans-serif;color:#141414;max-width:520px"><h2 style="margin:0 0 14px;font-weight:500">Orgatec India 2026 - new visitor</h2>' +
      '<table style="border-collapse:collapse;font-size:15px">' + rows.map(r => '<tr><td style="padding:5px 20px 5px 0;color:#999">' + esc(r[0]) + '</td><td style="padding:5px 0"><b style="font-weight:500">' + esc(r[1]) + '</b></td></tr>').join('') + '</table>' +
      '<h3 style="margin:22px 0 8px;font-weight:500;font-size:16px">Products chosen (' + names.length + ')</h3><ol style="margin:0;padding-left:22px;font-size:15px;line-height:1.7">' + names.map(p => '<li>' + esc(p) + '</li>').join('') + '</ol></div>';
    try {
      const m = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: process.env.RESEND_FROM || 'Haworth Selector <onboarding@resend.dev>', to: [TO], subject: 'Orgatec lead: ' + (org || 'Visitor') + (role ? ' (' + role + ')' : ''), html, text, ...(email ? { reply_to: email } : {}) }) });
      out.team = m.ok ? 'sent' : 'failed-' + m.status;
    } catch (_) { out.team = 'failed'; }
  }
  return res.status(200).json(out);
};
