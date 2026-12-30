import { put } from '@vercel/blob';
import { metric } from '@vercel/functions';
import crypto from 'node:crypto';

const ALLOWED_ROLES = new Set([
  'attending_surgeon',
  'resident_fellow',
  'anesthesia_perfusion_rn',
  'med_nursing_student',
  'researcher_educator',
  'non_medical',
]);

const ALLOWED_KINDS = new Set(['new_procedure', 'clinical_correction']);

function clean(v, max) {
  return String(v ?? '').trim().slice(0, max);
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

  // Honeypot anti-spam trap: silently succeed for bots
  if (clean(body.website, 100)) {
    return res.status(200).json({ ok: true });
  }

  const type = clean(body.type, 24);
  if (type !== 'subscribe' && type !== 'feedback') {
    return res.status(400).json({ error: 'Unsupported submission type' });
  }

  const now = new Date();
  const datePath = now.toISOString().slice(0, 10);
  const id = crypto.randomBytes(6).toString('hex');
  let record;
  let blobKey;
  let roleTag = 'none';

  if (type === 'subscribe') {
    const email = clean(body.email, 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      metric('opusmed.hub.submission', 1, { type, outcome: 'invalid' });
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    record = {
      id,
      type: 'subscribe',
      email,
      createdAt: now.toISOString(),
      country: req.headers['x-vercel-ip-country'] || null,
    };
    blobKey = `subscribers/${datePath}/${now.getTime()}-${id}.json`;
  } else {
    const kind = ALLOWED_KINDS.has(body.kind) ? body.kind : 'new_procedure';
    const role = clean(body.role, 40);
    if (!ALLOWED_ROLES.has(role)) {
      metric('opusmed.hub.submission', 1, { type, outcome: 'invalid' });
      return res.status(400).json({ error: 'Please select whether you are a clinician, student, or learner.' });
    }
    roleTag = role;
    const topic = clean(body.topic, 160);
    const message = clean(body.message, 3000);
    if (!topic || !message) {
      metric('opusmed.hub.submission', 1, { type, outcome: 'invalid' });
      return res.status(400).json({ error: 'Please fill in both the procedure/topic and details.' });
    }
    record = {
      id,
      type: 'feedback',
      kind,
      role,
      specialty: clean(body.specialty, 120) || null,
      topic,
      message,
      contact: clean(body.contact, 140) || null,
      createdAt: now.toISOString(),
      country: req.headers['x-vercel-ip-country'] || null,
    };
    blobKey = `feedback/${datePath}/${now.getTime()}-${id}.json`;
  }

  try {
    await put(blobKey, JSON.stringify(record, null, 2), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
    });
    metric('opusmed.hub.submission', 1, { type, role: roleTag, outcome: 'success' });
    metric('opusmed.hub.duration_ms', performance.now() - startedAt, { type, outcome: 'success' });
    return res.status(200).json({ ok: true, id });
  } catch (err) {
    console.error('[opus-med/api/hub] blob write failed:', err);
    metric('opusmed.hub.submission', 1, { type, role: roleTag, outcome: 'error' });
    metric('opusmed.hub.duration_ms', performance.now() - startedAt, { type, outcome: 'error' });
    return res.status(500).json({ error: 'Storage temporarily unavailable. Please try again in a moment.' });
  }
}
