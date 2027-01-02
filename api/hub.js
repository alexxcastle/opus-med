import { put } from '@vercel/blob';
import { metric } from '@vercel/functions';
import crypto from 'node:crypto';
import { NOTIFY_TO, fail, hubLimit, sameSite } from './_forum-store.js';
import { subscribe } from './_alerts.js';

const ALLOWED_ROLES = new Set([
  'attending_surgeon',
  'resident_fellow',
  'anesthesia_perfusion_rn',
  'med_nursing_student',
  'researcher_educator',
  'non_medical',
]);

const ROLE_NAMES = {
  attending_surgeon: 'Attending Physician / Surgeon',
  resident_fellow: 'Resident / Fellow',
  anesthesia_perfusion_rn: 'Anesthesiologist / Perfusionist / OR Nurse',
  med_nursing_student: 'Medical / Nursing Student',
  researcher_educator: 'Researcher / Medical Educator',
  non_medical: 'Non-medical / Curious Learner',
};
const ALLOWED_KINDS = new Set(['new_procedure', 'clinical_correction']);
const ABOUT = ['Order', 'Tool', 'Technique', 'Dose or value', 'Anatomy', 'Consequence', 'Source'];
const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024; // 50 MB

function clean(v, max) {
  return String(v ?? '').trim().slice(0, max);
}

const line = (v, max) => clean(String(v ?? '').replace(/\s+/g, ' '), max);

// Segnalazione partita da un passaggio dell'operazione: il gioco aggiunge da solo dove ci si trovava
function readStep(v) {
  if (!v || typeof v !== 'object') return null;
  const s = { procedure: line(v.procedure, 120), technique: line(v.technique, 80), step: line(v.step, 160), number: line(v.number, 20), id: line(v.id, 60), tool: line(v.tool, 60), lastDone: line(v.lastDone, 160), lastError: line(v.lastError, 160), mode: line(v.mode, 20), about: ABOUT.filter(a => Array.isArray(v.about) && v.about.includes(a)) };
  return s.procedure ? s : null;
}
const stepRows = s => [
  ['Operation', [s.procedure, s.technique].filter(Boolean).join(' · ')],
  ['Step', [s.number, s.step].filter(Boolean).join(' · ')],
  ['Tool in hand', s.tool], ['Last step done', s.lastDone], ['Last mistake', s.lastError], ['Mode', s.mode], ['About', s.about.join(', ')],
].filter(r => r[1]);

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let n = bytes, i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n >= 10 || i === 0 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
}

async function sendResendNotification(record, blobKey) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) return { sent: false, reason: 'no_key' };
  if (!NOTIFY_TO) return { sent: false, reason: 'no_recipient' };

  const fromAddr = process.env.RESEND_FROM_EMAIL || 'Opus Med Hub <onboarding@resend.dev>';

  let replyTo;
  const step = record.step ? stepRows(record.step) : [];
  const kindLabel = record.step ? 'Step report' : record.kind === 'clinical_correction' ? 'Clinical Correction' : 'New Procedure';
  const role = record.step ? ROLE_NAMES[record.role] : record.role;
  const att = record.attachment;
  if (record.contact && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.contact)) replyTo = record.contact;
  const subject = `[Opus Med Hub] ${kindLabel}: ${record.topic}`;
  const text = [
    `New ${kindLabel} submission from Opus Med Hub`,
    '----------------------------------------',
    `Topic: ${record.topic}`,
    ...step.map(([k, v]) => `${k}: ${v}`),
    `Role: ${role}${record.specialty ? ` (${record.specialty})` : ''}`,
    `Contact: ${record.contact || '—'}`,
    `Country: ${record.country || 'unknown'}`,
    `Time: ${record.createdAt}`,
    att ? `Attachment: ${att.name} (${fmtBytes(att.size)}, ${att.contentType || 'file'}) -> Vercel Blob: ${att.pathname}` : 'Attachment: none',
    '',
    'Details:',
    record.message,
    '',
    `Blob record: ${blobKey}`,
  ].join('\n');
  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:620px;padding:24px;background:#ffffff;color:#0d1117;border:1px solid #e5e7eb;border-radius:12px;">
      <p style="font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#d92d20;margin:0 0 8px;">OPUS MED HUB · ${escHtml(kindLabel.toUpperCase())}</p>
      <h2 style="margin:0 0 14px;font-size:22px;">${escHtml(record.topic)}</h2>
      ${step.map(([k, v]) => `<p style="margin:0 0 6px;font-size:14px;"><strong>${k}:</strong> ${escHtml(v)}</p>`).join('\n      ')}
      <p style="margin:0 0 6px;font-size:14px;"><strong>Role:</strong> ${escHtml(role)}${record.specialty ? ` — ${escHtml(record.specialty)}` : ''}</p>
      <p style="margin:0 0 6px;font-size:14px;"><strong>Contact:</strong> ${escHtml(record.contact || '—')} · <strong>Country:</strong> ${escHtml(record.country || 'unknown')}</p>
      ${att ? `<div style="margin:12px 0;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;"><strong>Attachment:</strong> ${escHtml(att.name)} (${escHtml(fmtBytes(att.size))})<br><span style="color:#64748b;font-size:12px;">Private Blob path: <code>${escHtml(att.pathname)}</code></span></div>` : ''}
      <div style="margin:14px 0 0;padding:14px 16px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;white-space:pre-wrap;font-size:14px;line-height:1.58;color:#111827;">${escHtml(record.message)}</div>
      <p style="margin:14px 0 0;font-size:12px;color:#6b7280;">Archived in Vercel Blob: <code>${escHtml(blobKey)}</code></p>
    </div>`;

  try {
    const emailPayload = { from: fromAddr, to: [NOTIFY_TO], subject, text, html };
    if (replyTo) emailPayload.reply_to = replyTo;
    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(emailPayload),
    });
    if (!emailRes.ok) {
      console.warn('[opus-med/api/hub] Resend HTTP', emailRes.status, await emailRes.text().catch(() => ''));
      metric('opusmed.hub.email', 1, { type: record.type, outcome: 'error' });
      return { sent: false, reason: 'http_' + emailRes.status };
    }
    metric('opusmed.hub.email', 1, { type: record.type, outcome: 'success' });
    return { sent: true };
  } catch (err) {
    console.warn('[opus-med/api/hub] Resend request failed:', err);
    metric('opusmed.hub.email', 1, { type: record.type, outcome: 'error' });
    return { sent: false, reason: 'network' };
  }
}

export default async function handler(req, res) {
  const startedAt = performance.now();

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON payload' });
    }
  }
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Missing request body' });
  }

  if (!sameSite(req)) return res.status(403).json({ error: 'Request not allowed.' });

  // Honeypot anti-spam trap: silently succeed for bots
  if (clean(body.website, 100)) {
    return res.status(200).json({ ok: true });
  }

  const type = clean(body.type, 24);
  if (type !== 'subscribe' && type !== 'feedback' && type !== 'step') {
    return res.status(400).json({ error: 'Unsupported submission type' });
  }

  const now = new Date();
  const datePath = now.toISOString().slice(0, 10);
  const id = crypto.randomBytes(6).toString('hex');
  let record;
  let blobKey;
  let roleTag = 'none';
  let email;

  if (type === 'subscribe') {
    email = clean(body.email, 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      metric('opusmed.hub.submission', 1, { type, outcome: 'invalid' });
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
  } else {
    const step = type === 'step' ? readStep(body.step) : null;
    const kind = step ? 'clinical_correction' : ALLOWED_KINDS.has(body.kind) ? body.kind : 'new_procedure';
    const role = clean(body.role, 40);
    if (!ALLOWED_ROLES.has(role)) {
      metric('opusmed.hub.submission', 1, { type, outcome: 'invalid' });
      return res.status(400).json({ error: 'Please select whether you are a clinician, student, or learner.' });
    }
    roleTag = role;
    const n = step?.number.match(/^\d+/)?.[0];
    const topic = step ? step.procedure + (n ? `, step ${n}` : step.number ? `, ${step.number.toLowerCase()}` : '') : clean(body.topic, 160);
    const message = clean(body.message, step ? 4000 : 15000);
    if (type === 'step' && !step) return res.status(400).json({ error: 'We could not read which step this is about.' });
    if (!topic || !message) {
      metric('opusmed.hub.submission', 1, { type, outcome: 'invalid' });
      return res.status(400).json({ error: 'Please fill in both the procedure/topic and details.' });
    }

    let attachment = null;
    if (!step && body.attachment && typeof body.attachment === 'object') {
      const aPath = clean(body.attachment.pathname, 300);
      const aName = clean(body.attachment.name, 200);
      const aSize = Number(body.attachment.size) || 0;
      const aType = clean(body.attachment.contentType, 120) || 'application/octet-stream';
      const aUrl = clean(body.attachment.url, 500);
      if (aPath.startsWith('attachments/') && !aPath.includes('..') && aSize > 0 && aSize <= MAX_ATTACHMENT_BYTES) {
        attachment = { pathname: aPath, name: aName || aPath.split('/').pop(), size: aSize, contentType: aType, url: aUrl || null };
      }
    }

    record = {
      id,
      type: 'feedback',
      kind,
      role,
      specialty: clean(body.specialty, 120) || null,
      topic,
      message,
      ...(step && { step }),
      contact: clean(body.contact, 140) || null,
      attachment,
      createdAt: now.toISOString(),
      country: req.headers['x-vercel-ip-country'] || null,
    };
    blobKey = `feedback/${datePath}/${now.getTime()}-${id}.json`;
  }

  try {
    await hubLimit(type, req, email);
    if (type === 'subscribe') {
      const mail = await subscribe(email, req.headers['x-vercel-ip-country'] || null);
      metric('opusmed.hub.submission', 1, { type, outcome: mail.ok ? 'success' : 'error' });
      if (!mail.ok) throw fail(503, 'We could not send the confirmation email. Please try again later.');
      return res.status(200).json({ ok: true });
    }
    await put(blobKey, JSON.stringify(record, null, 2), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
    });
    const mail = await sendResendNotification(record, blobKey);
    metric('opusmed.hub.submission', 1, { type, role: roleTag, outcome: 'success' });
    metric('opusmed.hub.duration_ms', performance.now() - startedAt, { type, outcome: 'success' });
    return res.status(200).json({ ok: true, id, emailed: !!mail.sent });
  } catch (err) {
    if (err.status) {
      if (err.status === 429) metric('opusmed.hub.submission', 1, { type, role: roleTag, outcome: 'limited' });
      return res.status(err.status).json({ error: err.message });
    }
    console.error('[opus-med/api/hub] blob write failed:', err);
    metric('opusmed.hub.submission', 1, { type, role: roleTag, outcome: 'error' });
    metric('opusmed.hub.duration_ms', performance.now() - startedAt, { type, outcome: 'error' });
    return res.status(500).json({ error: 'Storage temporarily unavailable. Please try again in a moment.' });
  }
}
