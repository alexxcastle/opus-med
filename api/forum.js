// Mini forum di /hub: argomenti e risposte in un solo JSON privato su Vercel Blob.
// Le scritture sono condizionate all'etag, quindi due messaggi contemporanei non si cancellano.
// Moderazione: ogni messaggio arriva via email con un link firmato per nasconderlo o pubblicarlo.
// Chi inserisce un link resta in attesa di approvazione; gli altri messaggi escono subito.
import { get, put } from '@vercel/blob';
import crypto from 'node:crypto';
import { NOTIFY_TO } from './hub.js';

const KEY = 'forum/forum.json';
const CATS = new Set(['general', 'clinical', 'ideas', 'help']);
const ROLES = new Set(['', 'Surgeon', 'Resident', 'Anesthesia / Nursing', 'Student', 'Educator', 'Curious learner']);
const MAX_THREADS = 500, MAX_REPLIES = 200, WINDOW = 10 * 60e3, PER_WINDOW = 5;
const LINK = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ru|cn|xyz|top|info|app|shop|site|online|link|me|co)\b)/i;
const STAFF = /opus\s*med|alex\s*castle|\b(admin|moderator|staff)\b/i;

const line = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, max);
const text = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const secret = () => process.env.FORUM_SECRET || process.env.BLOB_READ_WRITE_TOKEN || '';
const hmac = (s) => crypto.createHmac('sha256', secret()).update('opus-forum:' + s).digest('hex');
const okSig = (act, id, sig) => {
  const a = Buffer.from(hmac(`${act}:${id}`)), b = Buffer.from(String(sig || ''));
  return !!secret() && a.length === b.length && crypto.timingSafeEqual(a, b);
};
const fail = (status, message) => Object.assign(new Error(message), { status });

async function load() {
  const r = await get(KEY, { access: 'private', useCache: false });
  if (!r) return { data: { threads: [] }, etag: null };
  return { data: JSON.parse(await new Response(r.stream).text()), etag: r.blob.etag?.replace(/^W\//, '') };
}

// legge, applica la modifica e riscrive; se nel frattempo ha scritto qualcun altro, ricomincia
async function change(fn) {
  for (let i = 0; ; i++) {
    const { data, etag } = await load();
    const out = fn(data);
    try {
      await put(KEY, JSON.stringify(data), {
        access: 'private', contentType: 'application/json', addRandomSuffix: false,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : {}),
      });
      return out;
    } catch (e) {
      const clash = e?.constructor?.name === 'BlobPreconditionFailedError' || /precondition|already exists|etag/i.test(e?.message || '');
      if (!clash || i >= 5) throw e;
      await new Promise(r => setTimeout(r, 40 + Math.random() * 160 * (i + 1)));
    }
  }
}

const post = p => ({ id: p.id, name: p.name, role: p.role, body: p.body, at: p.at });
const view = d => d.threads.filter(t => !t.hidden).map(t => {
  const replies = t.replies.filter(r => !r.hidden).map(post);
  return { ...post(t), title: t.title, cat: t.cat, replies, last: replies.at(-1)?.at || t.at };
}).sort((a, b) => b.last - a.last);

const find = (d, id) => { for (const t of d.threads) { if (t.id === id) return t; const r = t.replies.find(x => x.id === id); if (r) return r; } return null; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function mail(p, title, isReply) {
  if (!process.env.RESEND_API_KEY) return;
  const act = p.hidden ? 'show' : 'hide', url = `https://opusmed.app/api/forum?mod=${act}&id=${p.id}&sig=${hmac(`${act}:${p.id}`)}`;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(5000),
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || 'Opus Med Hub <onboarding@resend.dev>', to: [NOTIFY_TO],
        subject: `[Opus Med Forum] ${p.hidden ? 'Needs approval: ' : ''}${isReply ? 'Reply in ' : ''}${title}`,
        text: `${p.name}${p.role ? ` (${p.role})` : ''} wrote:\n\n${p.body}\n\n${p.hidden ? 'This post contains a link, so it is not public yet. Publish it' : 'This post is public. Hide it'}:\n${url}\n`,
      }),
    });
    if (!r.ok) console.warn('[opus-med/api/forum] Resend HTTP', r.status);
  } catch (e) { console.warn('[opus-med/api/forum] email failed:', e?.message); }
}

// Pagina di conferma: aprire il link non cambia nulla, serve premere il pulsante
// (gli antivirus delle caselle email aprono i link da soli).
async function moderate(req, res) {
  const { mod, id, sig } = req.query;
  const page = (status, inner) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('X-Robots-Tag', 'noindex'); return res.status(status).send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Opus Med Forum</title><body style="font:16px/1.5 system-ui;max-width:560px;margin:12vh auto;padding:0 20px;color:#0d1117">${inner}</body></html>`); };
  if (!['hide', 'show'].includes(mod) || !okSig(mod, id, sig)) return page(403, '<h1>Link not valid</h1>');
  if (req.method === 'POST') {
    const found = await change(d => { const p = find(d, id); if (p) p.hidden = mod === 'hide'; return !!p; });
    const undo = mod === 'hide' ? 'show' : 'hide';
    return page(found ? 200 : 404, found ? `<h1>${mod === 'hide' ? 'Post hidden' : 'Post published'}</h1><p><a style="color:#0d1117" href="/api/forum?mod=${undo}&id=${esc(id)}&sig=${hmac(`${undo}:${id}`)}">Undo</a></p>` : '<h1>Post not found</h1>');
  }
  const p = find((await load()).data, id);
  if (!p) return page(404, '<h1>Post not found</h1>');
  return page(200, `<h1>${mod === 'hide' ? 'Hide this post?' : 'Publish this post?'}</h1><p><b>${esc(p.name)}</b></p><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(p.body)}</p><form method="post"><button style="font:inherit;font-weight:700;padding:12px 20px;border:0;border-radius:9px;background:#0d1117;color:#fff">${mod === 'hide' ? 'Hide post' : 'Publish post'}</button></form>`);
}

export default async function handler(req, res) {
  try {
    if (req.query?.mod) return await moderate(req, res);
    if (req.method === 'GET') {
      const { data } = await load();
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ threads: view(data) });
    }
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'Method not allowed' }); }

    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
    if (!b || typeof b !== 'object') throw fail(400, 'Invalid request.');
    if (line(b.website, 100)) return res.status(200).json({ ok: true, pending: true });

    const isReply = !!b.thread, now = Date.now();
    const p = { id: crypto.randomBytes(6).toString('hex'), name: line(b.name, 40), role: ROLES.has(b.role) ? b.role : '', body: text(b.body, 4000), at: now };
    const title = line(b.title, 120);
    if (p.name.length < 2) throw fail(400, 'Please enter a name of at least 2 characters.');
    if (STAFF.test(p.name)) throw fail(400, 'That name is reserved. Please choose another one.');
    if (!isReply && title.length < 4) throw fail(400, 'Please write a title of at least 4 characters.');
    if (p.body.length < 2) throw fail(400, 'Please write a message.');
    if (LINK.test(`${p.name} ${title} ${p.body}`)) p.hidden = true;
    // impronta anonima dell'indirizzo, solo per il limite di frequenza: non esce mai dall'API
    const from = hmac('ip:' + String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0]).slice(0, 16);

    const where = await change(d => {
      d.recent = (d.recent || []).filter(r => now - r[1] < WINDOW);
      if (d.recent.filter(r => r[0] === from).length >= PER_WINDOW) throw fail(429, 'You are posting too fast. Please try again in a few minutes.');
      d.recent.push([from, now]);
      if (isReply) {
        const t = d.threads.find(x => x.id === b.thread && !x.hidden);
        if (!t) throw fail(404, 'This topic is no longer available.');
        if (t.replies.length >= MAX_REPLIES) throw fail(409, 'This topic is full. Please start a new one.');
        t.replies.push(p);
        return t;
      }
      if (d.threads.length >= MAX_THREADS) throw fail(409, 'The forum is full for now. Please reply to an existing topic.');
      const t = { ...p, title, cat: CATS.has(b.cat) ? b.cat : 'general', replies: [] };
      d.threads.push(t);
      return t;
    });
    await mail(p, where.title, isReply);
    return res.status(200).json({ ok: true, pending: !!p.hidden, thread: p.hidden ? null : view({ threads: [where] })[0] });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    console.error('[opus-med/api/forum]', e);
    return res.status(500).json({ error: 'The forum is temporarily unavailable. Please try again in a moment.' });
  }
}
