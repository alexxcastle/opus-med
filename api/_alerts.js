// Avvisi "nuova operazione": elenco degli iscritti in un solo JSON privato, iscrizione immediata, cancellazione vera.
// Il segreto nel link (k) sta solo nell'elenco e nell'email di quella persona, quindi non serve alcun accesso.
import { del, get, list } from '@vercel/blob';
import crypto from 'node:crypto';
import { NOTIFY_TO, read, same, update } from './_forum-store.js';

export const LIST = 'hub/alerts.json';
export const NONE = { subs: [], open: null, sent: [], day: null };
const SITE = 'https://opusmed.app', WAIT = 7 * 864e5;
const FROM = () => process.env.RESEND_ALERTS_FROM || 'Opus Med <alerts@opusmed.app>';
export const today = () => new Date().toISOString().slice(0, 10);   // Resend azzera il conto a mezzanotte UTC
export const change = fn => update(LIST, NONE, d => { d.subs = d.subs.filter(s => s.on || Date.now() - s.at < WAIT); return fn(d); });
export const load = async () => (await read(LIST, NONE)).data;

const entry = (e, at, c, on = null) => ({ id: crypto.randomBytes(6).toString('hex'), k: crypto.randomBytes(16).toString('hex'), e, at, c, on });
const token = s => `${s.id}.${s.k}`;
const stopHeaders = s => ({ 'List-Unsubscribe': `<${SITE}/api/alerts?u=${s ? token(s) : 'test'}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
export function findToken(d, t) {
  const [id, k] = String(t ?? '').split('.'), s = d.subs.find(x => x.id === id);
  return s && same(s.k, k) ? s : null;
}

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rich = s => esc(s).replace(/https:\/\/[^\s<]+[^\s<.,;:!?)]/g, u => `<a href="${u}" style="color:#0d1117;font-weight:600">${u}</a>`);
const page = (title, body, foot) => `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:560px;padding:24px;background:#ffffff;color:#0d1117;font-size:16px;line-height:1.55"><h1 style="margin:0 0 14px;font-size:22px;line-height:1.25">${esc(title)}</h1><div style="white-space:pre-wrap">${body}</div><p style="margin:24px 0 0;padding-top:14px;border-top:1px solid #e5e7eb;font-size:13px;color:#55606d">${foot}</p></div>`;

// Una chiamata a Resend. Con piu' messaggi usa l'invio a gruppi; la chiave evita che un nuovo tentativo spedisca due volte.
export async function deliver(mails, key) {
  if (!process.env.RESEND_API_KEY) return { ok: false, why: 'no_key' };
  try {
    const r = await fetch(`https://api.resend.com/emails${mails.length > 1 || key ? '/batch' : ''}`, {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) },
      body: JSON.stringify(mails.length > 1 || key ? mails : mails[0]),
    });
    if (r.ok) return { ok: true };
    const why = (await r.json().catch(() => ({}))).name || `http_${r.status}`;
    console.warn('[opus-med/alerts] Resend HTTP', r.status, why); return { ok: false, why };
  } catch (e) { console.warn('[opus-med/alerts] email failed:', e?.name); return { ok: false, why: 'network' }; }
}

// Iscrizione: vale subito, senza conferma. L'email di benvenuto serve a uscire con un clic se l'indirizzo l'ha scritto qualcun altro.
// La risposta e' la stessa per chi era gia' iscritto, e un'email non partita non annulla l'iscrizione.
export async function subscribe(email, country) {
  const { s, fresh } = await change(d => {
    let s = d.subs.find(x => x.e === email);
    if (s?.on) return { s, fresh: false };
    if (!s) d.subs.push(s = entry(email, Date.now(), country));
    s.on = Date.now();
    return { s, fresh: true };
  });
  const link = `${SITE}/alerts#u=${token(s)}`;
  const [subject, first] = fresh ? ['You are on the Opus Med list', 'You will get one email when a new operation comes out on Opus Med. There is nothing to confirm.']
    : ['You already get Opus Med alerts', 'This address is already on the list. You will get one email when a new operation comes out.'];
  const body = `${first}\n\nTo stop the alerts, open this link:\n${link}`, foot = 'You get this email because someone entered this address on opusmed.app/hub. If it was not you, use the link above and we will delete the address.';
  const welcome = { from: FROM(), to: [email], subject, text: `${body}\n\n${foot}\n`, html: page(subject, rich(body), esc(foot)), headers: stopHeaders(s) };
  await Promise.all([deliver([welcome]), fresh && tellOwner(s)]);
}

export const tellOwner = s => NOTIFY_TO ? deliver([{
  from: process.env.RESEND_FROM_EMAIL || 'Opus Med Hub <onboarding@resend.dev>', to: [NOTIFY_TO],
  subject: `[Opus Med Hub] New release alert subscriber: ${s.e}`,
  text: `${s.e} signed up for the alerts for new operations.\nCountry: ${s.c || 'unknown'}\n\nWrite to everyone on the list: ${SITE}/alerts\n`,
}]) : null;

export function alertMail(issue, s) {
  const t = s ? token(s) : 'test', stop = `${SITE}/alerts#u=${t}`;
  const foot = 'You get this email because you asked opusmed.app to tell you about new operations.';
  return {
    from: FROM(), to: [s ? s.e : NOTIFY_TO], subject: (s ? '' : '[Test] ') + issue.subject,
    text: `${issue.body}\n\n--\n${foot}\nUnsubscribe: ${stop}\n`,
    html: page(issue.subject, rich(issue.body), `${foot} <a href="${stop}" style="color:#55606d">Unsubscribe</a>`),
    headers: stopHeaders(s),
  };
}

// Via l'indirizzo, compresi i file delle iscrizioni di prima.
export async function remove(t) {
  const s = findToken(await load(), t); if (!s) return false;
  if (s.old?.length) await del(s.old);
  await change(d => { d.subs = d.subs.filter(x => x.id !== s.id); }); return true;
}

// Le iscrizioni di prima stavano in un file ciascuna: entrano nell'elenco gia' valide, perche' l'avviso era stato chiesto e promesso.
export async function importOld() {
  const have = new Set((await load()).subs.flatMap(s => s.old || [])), fresh = []; let cursor;
  do { const r = await list({ prefix: 'subscribers/', cursor, limit: 1000 }); fresh.push(...r.blobs.map(b => b.pathname).filter(p => !have.has(p))); cursor = r.hasMore ? r.cursor : null; } while (cursor);
  const rows = [];
  for (let i = 0; i < fresh.length; i += 10) rows.push(...await Promise.all(fresh.slice(i, i + 10).map(async p => {
    const f = await get(p, { access: 'private', useCache: false }); if (!f) return null;
    try { const v = JSON.parse(await new Response(f.stream).text()); return v.email ? { p, v } : null; } catch { return null; }
  })));
  const good = rows.filter(Boolean); if (!good.length) return;
  await change(d => {
    for (const { p, v } of good) {
      const at = Date.parse(v.createdAt) || Date.now(), e = String(v.email).toLowerCase();
      let s = d.subs.find(x => x.e === e); if (!s) d.subs.push(s = entry(e, at, v.country || null));
      s.on ||= at; if (!(s.old ||= []).includes(p)) s.old.push(p);
    }
  });
}
