// Vercel serverless function. For each completed selection:
//  1) emails the team inbox (NOTIFY_TO): time, organisation, role, email, products      (RESEND_API_KEY)
//  2) if the visitor gave an email AND RESEND_FROM is set: emails them a thank-you note + their selection PDF
//  3) if GITHUB_TOKEN + DATA_REPO are set: appends one row to a CSV (opens in Excel) in a PRIVATE GitHub repo
// Env vars (Vercel): RESEND_API_KEY, NOTIFY_TO (team inbox), RESEND_FROM (verified sender, for the visitor email),
//   REPLY_TO (where visitor replies go), PUBLIC_URL (logo in the email),
//   GITHUB_TOKEN, DATA_REPO ("owner/repo", private), DATA_PATH (default data/visitors.csv)
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => String(s == null ? '' : s).replace(/[\r\n]+/g, ' ').trim().slice(0, n);
const csvCell = v => { v = String(v == null ? '' : v); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
const HEAD = ['Time (IST)', 'Organisation', 'Role', 'Email', 'Liked', 'Products'];

async function appendCsv(row) {
  const token = process.env.GITHUB_TOKEN, repo = process.env.DATA_REPO;
  const path = process.env.DATA_PATH || 'data/visitors.csv';
  const api = 'https://api.github.com/repos/' + repo + '/contents/' + path.split('/').map(encodeURIComponent).join('/');
  const H = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'User-Agent': 'orgatec-finder', 'X-GitHub-Api-Version': '2022-11-28' };
  const line = row.map(csvCell).join(',') + '\r\n';
  for (let i = 0; i < 6; i++) {                       // retries cover two visitors finishing at the same moment
    const g = await fetch(api, { headers: H });
    let old = '﻿' + HEAD.map(csvCell).join(',') + '\r\n', sha;
    if (g.ok) { const j = await g.json(); sha = j.sha; old = Buffer.from(j.content || '', 'base64').toString('utf8'); }
    else if (g.status !== 404) return 'github-' + g.status;
    const body = { message: 'visitor ' + row[0], content: Buffer.from(old + line, 'utf8').toString('base64'), ...(sha ? { sha } : {}) };
    const p = await fetch(api, { method: 'PUT', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (p.ok) return 'ok';
    if (p.status !== 409 && p.status !== 422) return 'github-' + p.status;
    await new Promise(r => setTimeout(r, 300 + Math.random() * 500));
  }
  return 'github-busy';
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false, error: 'method' }); }
  const key = process.env.RESEND_API_KEY;
  if (!key) return res.status(500).json({ ok: false, error: 'not-configured' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (_) { return res.status(400).json({ ok: false, error: 'bad-json' }); } }
  b = b || {};
  const products = (Array.isArray(b.products) ? b.products : []).slice(0, 60).map(x => clip(x, 60)).filter(Boolean);
  if (!products.length) return res.status(400).json({ ok: false, error: 'empty' });
  const org = clip(b.org, 80), role = clip(b.role, 40);
  const email = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/.test(String(b.email || '').trim()) ? String(b.email).trim().slice(0, 120) : '';
  const pdf = typeof b.pdf === 'string' && /^[A-Za-z0-9+/=]+$/.test(b.pdf) && b.pdf.length < 6e6 ? b.pdf : '';

  const TO = process.env.NOTIFY_TO || '';
  const REPLY = process.env.REPLY_TO || '';
  const FROM = process.env.RESEND_FROM || 'Haworth Selector <onboarding@resend.dev>';
  const SITE = (process.env.PUBLIC_URL || 'https://orgatec2026.vercel.app').replace(/\/$/, '');
  const now = new Date();
  const ist = now.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) + ' IST';
  const stamp = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now).replace(',', '');
  const send = payload => fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const out = { ok: true, team: 'skipped', visitor: 'skipped', data: 'skipped' };

  // 3) GitHub CSV (runs alongside the emails)
  const dataP = (process.env.GITHUB_TOKEN && process.env.DATA_REPO)
    ? appendCsv([stamp, org, role, email, products.length, products.join(', ')]).catch(() => 'failed') : Promise.resolve('skipped');

  // 1) team email
  if (TO) {
    const rows = [['Time', ist], ['Organisation', org || '-'], ['Role', role || '-'], ['Email', email || '-']];
    const text = 'Orgatec India 2026 - new visitor\n\n' + rows.map(r => r[0] + ': ' + r[1]).join('\n') +
      '\n\nProducts chosen (' + products.length + '):\n' + products.map((p, i) => (i + 1) + '. ' + p).join('\n') + '\n';
    const html = '<div style="font-family:Arial,Helvetica,sans-serif;color:#141414;max-width:520px">' +
      '<h2 style="margin:0 0 14px;font-weight:500">Orgatec India 2026 - new visitor</h2>' +
      '<table style="border-collapse:collapse;font-size:15px">' + rows.map(r => '<tr><td style="padding:5px 20px 5px 0;color:#999">' + esc(r[0]) + '</td><td style="padding:5px 0"><b style="font-weight:500">' + esc(r[1]) + '</b></td></tr>').join('') + '</table>' +
      '<h3 style="margin:22px 0 8px;font-weight:500;font-size:16px">Products chosen (' + products.length + ')</h3>' +
      '<ol style="margin:0;padding-left:22px;font-size:15px;line-height:1.7">' + products.map(p => '<li>' + esc(p) + '</li>').join('') + '</ol></div>';
    try {
      const r = await send({ from: FROM, to: [TO], subject: 'Orgatec lead: ' + (org || 'Visitor') + (role ? ' (' + role + ')' : ''), html, text, ...(email ? { reply_to: email } : {}) });
      out.team = r.ok ? 'sent' : 'failed-' + r.status;
    } catch (_) { out.team = 'failed'; }
  }

  // 2) visitor email with the PDF (needs a verified sender, i.e. RESEND_FROM)
  if (email && process.env.RESEND_FROM) {
    const P1 = 'We loved hosting you at Haworth’s Orgatec India 2026 showcase. Thank you for taking the time to visit us and to explore our range.';
    const P2 = 'We hope our sensory experience and products gave you fresh insights and design ideas for your future projects. Your personal selection is attached as a PDF for easy reference.';
    const P3 = 'If you would like samples, specifications or a conversation about a project, simply reply to this email and our team will be glad to help.';
    const vtext = 'Hi,\n\n' + P1 + '\n\n' + P2 + '\n\n' + P3 + '\n\nWarm regards,\nTeam Haworth India\n';
    const p = 'style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#2b2b2b"';
    const vhtml = '<div style="background:#f4f4f4;padding:28px 12px;font-family:Arial,Helvetica,sans-serif"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:6px;overflow:hidden">' +
      '<div style="padding:30px 36px 6px"><img src="' + SITE + '/img/haworth-logo-black.png" alt="HAWORTH" width="170" style="display:block;border:0;height:auto"></div>' +
      '<div style="padding:18px 36px 8px"><p ' + p + '>Hi,</p><p ' + p + '>' + esc(P1) + '</p><p ' + p + '>' + esc(P2) + '</p><p ' + p + '>' + esc(P3) + '</p>' +
      '<p style="margin:26px 0 0;font-size:16px;line-height:1.5;color:#2b2b2b">Warm regards,<br><b style="font-weight:600">Team Haworth India</b></p></div>' +
      '<div style="padding:22px 36px 28px;font-size:12px;color:#999">Haworth India &nbsp;|&nbsp; Orgatec India 2026</div></div></div>';
    try {
      await new Promise(r => setTimeout(r, 600));       // stay under Resend's 2 requests/second
      const v = await send({ from: FROM, to: [email], subject: 'Haworth | Your Selection', html: vhtml, text: vtext, ...(REPLY ? { reply_to: REPLY } : {}),
        ...(pdf ? { attachments: [{ filename: 'Haworth-Your-Selection.pdf', content: pdf }] } : {}) });
      out.visitor = v.ok ? (pdf ? 'sent-with-pdf' : 'sent-no-pdf') : 'failed-' + v.status;
    } catch (_) { out.visitor = 'failed'; }
  }
  out.data = await dataP;
  return res.status(200).json(out);
};
