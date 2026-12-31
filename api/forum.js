// Mini forum di /hub: argomenti e risposte in un solo JSON privato su Vercel Blob.
// Le scritture sono condizionate all'etag, quindi due messaggi contemporanei non si cancellano.
// Moderazione: decide l'AI (vedi _forum-ai.js) prima della pubblicazione. Ogni messaggio arriva comunque via email
// con la decisione e un link firmato per cambiarla. Senza AI: chi inserisce un link resta in attesa, gli altri escono subito.
// Per scrivere serve un account (vedi forum-auth.js): nome e qualifica arrivano da li', mai dal modulo.
import crypto from 'node:crypto';
import { LINK, currentUser, fail, hmac, line, ownerId, read, same, sameSite, text, update } from './_forum-store.js';
import { REASONS, URGENT, judge } from './_forum-ai.js';
import { NOTIFY_TO } from './hub.js';

const KEY = 'forum/forum.json';
const CATS = new Set(['general', 'clinical', 'ideas', 'help']);
const MAX_THREADS = 500, MAX_REPLIES = 200, WINDOW = 10 * 60e3, PER_WINDOW = 5;

const okSig = (act, id, sig) => same(hmac(`${act}:${id}`), sig);
const load = () => read(KEY, { threads: [] });
const change = fn => update(KEY, { threads: [] }, fn);

const post = (p, owner) => ({ id: p.id, name: p.name, role: owner && p.u === owner ? 'Creator' : p.role, body: p.body, at: p.at });
const view = (d, owner) => d.threads.filter(t => !t.hidden).map(t => {
  const replies = t.replies.filter(r => !r.hidden).map(r => post(r, owner));
  return { ...post(t, owner), title: t.title, cat: t.cat, replies, last: replies.at(-1)?.at || t.at };
}).sort((a, b) => b.last - a.last);

const find = (d, id) => { for (const t of d.threads) { if (t.id === id) return t; const r = t.replies.find(x => x.id === id); if (r) return r; } return null; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function mail(p, title, isReply, ai) {
  if (!process.env.RESEND_API_KEY) return;
  const act = p.hidden ? 'show' : 'hide', url = `https://opusmed.app/api/forum?mod=${act}&id=${p.id}&sig=${hmac(`${act}:${p.id}`)}`;
  const why = ai?.decision === 'block' ? `The AI moderator blocked this post (${ai.reason.replace('_', ' ')}). Publish it anyway`
    : ai?.decision === 'urgent' ? 'The AI moderator thinks someone may be in danger. The post is not public and the writer was told to call emergency services. Publish it'
    : ai?.decision === 'review' ? 'The AI moderator is not sure about this post, so it is not public yet. Publish it'
    : p.hidden ? 'The AI moderator did not answer and this post contains a link, so it is not public yet. Publish it'
    : ai ? 'The AI moderator approved this post and it is public. Hide it' : 'The AI moderator did not answer. This post is public. Hide it';
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(5000),
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || 'Opus Med Hub <onboarding@resend.dev>', to: [NOTIFY_TO],
        subject: `[Opus Med Forum] ${ai?.decision === 'urgent' ? 'URGENT, someone may need help: ' : ai?.decision === 'block' ? 'Blocked by AI: ' : p.hidden ? 'Needs approval: ' : ''}${isReply ? 'Reply in ' : ''}${title}`,
        text: `${p.name}${p.role ? ` (${p.role})` : ''} wrote:\n\n${p.body}\n\n${why}:\n${url}\n`,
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
      const [{ data }, owner] = await Promise.all([load(), ownerId()]);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ threads: view(data, owner) });
    }
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'Method not allowed' }); }

    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
    if (!b || typeof b !== 'object') throw fail(400, 'Invalid request.');
    if (line(b.website, 100)) return res.status(200).json({ ok: true, pending: true });

    if (!sameSite(req)) throw fail(403, 'Request not allowed.');
    const user = await currentUser(req);
    if (!user) throw fail(401, 'Please sign in to post.');

    const isReply = !!b.thread, now = Date.now();
    const p = { id: crypto.randomBytes(6).toString('hex'), u: user.id, name: user.name, role: user.role, body: text(b.body, 4000), at: now };
    const title = line(b.title, 120);
    if (!isReply && title.length < 4) throw fail(400, 'Please write a title of at least 4 characters.');
    if (p.body.length < 2) throw fail(400, 'Please write a message.');

    // il posto nel limite di frequenza si prenota prima di chiamare l'AI, cosi' nessuno ne consuma la quota
    const about = await change(d => {
      d.recent = (d.recent || []).filter(r => now - r[1] < WINDOW);
      if (d.recent.filter(r => r[0] === user.id).length >= PER_WINDOW) throw fail(429, 'You are posting too fast. Please try again in a few minutes.');
      const t = isReply ? d.threads.find(x => x.id === b.thread && !x.hidden) : null;
      if (isReply && !t) throw fail(404, 'This topic is no longer available.');
      d.recent.push([user.id, now]);
      return t?.title || title;
    });
    const ai = await judge({ author: p.name, topic: about, kind: isReply ? 'reply' : 'new topic', text: p.body });
    if (ai ? ai.decision !== 'allow' : LINK.test(`${title} ${p.body}`)) p.hidden = true;

    const where = await change(d => {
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
    await mail(p, where.title, isReply, ai);
    return res.status(200).json({ ok: true, pending: !!p.hidden, blocked: ai?.decision === 'block' ? `Your post was not published because ${REASONS[ai.reason]}` : ai?.decision === 'urgent' ? URGENT : undefined, thread: p.hidden ? null : view({ threads: [where] }, await ownerId())[0] });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    console.error('[opus-med/api/forum]', e);
    return res.status(500).json({ error: 'The forum is temporarily unavailable. Please try again in a moment.' });
  }
}
