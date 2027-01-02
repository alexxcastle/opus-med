// Avvisi "nuova operazione": cancellazione (anche con il pulsante della posta) e invio riservato al proprietario.
import crypto from 'node:crypto';
import { NOTIFY_TO, currentUser, fail, line, ownerId, sameSite, text } from './_forum-store.js';
import { alertMail, change, deliver, findToken, importOld, load, remove, tellOwner, today } from './_alerts.js';

const SIZE = 20;                                                  // email per chiamata: la pagina ripete finche' ne restano
const DAY_MAX = Number(process.env.ALERTS_PER_DAY) || 80;         // Resend gratuito: 100 al giorno, il resto serve ai codici del forum
const due = d => d.open ? d.subs.filter(s => s.on && s.on <= d.open.at && s.last !== d.open.id) : [];
const usedToday = d => d.day?.d === today() ? d.day.n : 0;
const isOwner = async req => { const u = await currentUser(req); return !!u && u.id === await ownerId(); };
const state = d => ({ ready: d.subs.filter(s => s.on).length, waiting: d.subs.filter(s => !s.on).length, open: d.open && { subject: d.open.subject, body: d.open.body, sent: d.open.n, left: due(d).length }, sent: d.sent.slice(0, 10), today: usedToday(d), max: DAY_MAX });

const WHY = {
  daily_quota_exceeded: 'Resend reached its daily limit. It resets at midnight UTC.',
  monthly_quota_exceeded: 'Resend reached its monthly limit.',
  no_key: 'RESEND_API_KEY is missing on Vercel.',
};

const ACTIONS = {
  // Solo per i link di conferma gia' spediti: dal 2 gennaio 2027 l'iscrizione vale subito. Dopo una settimana si puo' togliere.
  async confirm(b) {
    const s = findToken(await load(), b.t);
    if (!s || (!s.on && Date.now() - s.at > 7 * 864e5)) throw fail(404, 'This link is no longer valid. Please sign up again from the hub.');
    if (s.on) return { ok: true };
    const first = await change(d => { const x = d.subs.find(x => x.id === s.id); if (!x || x.on) return false; x.on = Date.now(); return true; });
    if (first) await tellOwner(s);
    return { ok: true };
  },

  async stop(b) { await remove(b.t); return { ok: true }; },       // stessa risposta se l'indirizzo era gia' stato tolto

  async test(b) {
    if (!NOTIFY_TO) throw fail(503, 'NOTIFY_EMAIL is missing on Vercel.');
    const r = await deliver([alertMail(draft(b), null)]);
    if (!r.ok) throw fail(502, WHY[r.why] || 'The email could not be sent. Please try again.');
    return { ok: true };
  },

  async close() { return change(d => { if (d.open) close(d); return state(d); }); },   // rinuncia a chi non l'ha ancora ricevuto

  // Un gruppo per chiamata. Il testo resta fisso finche' non l'hanno ricevuto tutti; chi l'ha gia' avuto viene saltato.
  async send(b) {
    const step = await change(d => {
      if (!d.open) { const v = draft(b); if (!d.subs.some(s => s.on)) throw fail(409, 'Nobody is on the list yet.'); d.open = { id: crypto.randomBytes(6).toString('hex'), ...v, at: Date.now(), n: 0 }; }
      const todo = due(d), room = DAY_MAX - usedToday(d);
      if (!todo.length) { close(d); return { done: state(d) }; }
      if (room <= 0) return { wait: state(d) };
      const kept = todo.filter(s => d.open.batch?.includes(s.id)), pick = kept.length ? kept : todo.slice(0, Math.min(SIZE, room));
      d.open.batch = pick.map(s => s.id);
      return { issue: d.open, pick };
    });
    if (step.done) return step.done;
    if (step.wait) return { ...step.wait, stop: `Today's ${DAY_MAX} alerts have been sent. Continue after midnight UTC: nobody gets it twice.` };
    const { issue, pick } = step, ids = pick.map(s => s.id);
    const r = await deliver(pick.map(s => alertMail(issue, s)), `alert/${issue.id}/${crypto.createHash('sha256').update(ids.join()).digest('hex').slice(0, 32)}`);
    if (!r.ok) return { ...state(await load()), stop: `${WHY[r.why] || 'Sending stopped because of an error.'} Continue later: nobody gets it twice.` };
    return change(d => {
      if (d.open?.id !== issue.id) return state(d);
      let n = 0; for (const s of d.subs) if (ids.includes(s.id) && s.last !== issue.id) { s.last = issue.id; n++; }
      d.day = { d: today(), n: usedToday(d) + n }; d.open.n += n; delete d.open.batch;
      if (!due(d).length) close(d);
      return state(d);
    });
  },
};
function close(d) { d.sent.unshift({ subject: d.open.subject, at: d.open.at, n: d.open.n }); d.sent.length = Math.min(d.sent.length, 50); d.open = null; }
function draft(b) {
  const subject = line(b.subject, 120), body = text(b.body, 4000);
  if (subject.length < 4) throw fail(400, 'Please write a subject.');
  if (body.length < 10) throw fail(400, 'Please write a message.');
  return { subject, body };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      if (req.query?.u) { res.setHeader('Location', `/alerts#u=${encodeURIComponent(req.query.u)}`); return res.status(302).end(); }   // aprire il link non cancella: serve il pulsante
      if (!await isOwner(req)) return res.status(403).json({ error: 'Only for the owner.' });
      await importOld();
      return res.status(200).json(state(await load()));
    }
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'Method not allowed' }); }
    if (!sameSite(req)) throw fail(403, 'Request not allowed.');
    if (req.query?.u) return res.status(200).json(await ACTIONS.stop({ t: req.query.u }));   // pulsante "Annulla iscrizione" di Gmail e simili
    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
    if (!b || typeof b !== 'object' || !Object.hasOwn(ACTIONS, b.action)) throw fail(400, 'Invalid request.');
    if (['send', 'test', 'close'].includes(b.action) && !await isOwner(req)) throw fail(403, 'Only for the owner.');
    return res.status(200).json(await ACTIONS[b.action](b));
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    console.error('[opus-med/api/alerts]', e);
    return res.status(500).json({ error: 'This is temporarily unavailable. Please try again in a moment.' });
  }
}
