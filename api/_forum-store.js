// Parti comuni di hub e forum: archivio JSON su Vercel Blob, firme, sessione, limite di frequenza.
// Il trattino basso nel nome evita che Vercel ne faccia un indirizzo pubblico.
import { get, put } from '@vercel/blob';
import crypto from 'node:crypto';

// Casella che riceve gli avvisi e che identifica il proprietario nel forum. Vive solo nelle variabili di Vercel (NOTIFY_EMAIL).
export const NOTIFY_TO = String(process.env.NOTIFY_EMAIL || '').trim();
if (!NOTIFY_TO) console.warn('[opus-med] NOTIFY_EMAIL is not set: no notification will be sent');

export const USERS = 'forum/users.json';
export const NO_USERS = { users: [], codes: {}, used: [], hits: [] };
export const LINK = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ru|cn|xyz|top|info|app|shop|site|online|link|me|co)\b)/i;
const COOKIE = 'opusmed_forum', DAYS = 90;

export const line = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, max);
export const text = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
export const fail = (status, message) => Object.assign(new Error(message), { status });

function secret() {
  const s = process.env.FORUM_SECRET || process.env.BLOB_READ_WRITE_TOKEN;
  if (!s) throw new Error('missing signing secret');
  return s;
}
export const hmac = s => crypto.createHmac('sha256', secret()).update('opus-forum:' + s).digest('hex');
export function same(a, b) {
  const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b ?? ''));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Biglietti firmati a scadenza: legano un passo dell'iscrizione al successivo e fanno da sessione.
export function seal(kind, data, ms) {
  const p = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + ms })).toString('base64url');
  return `${p}.${hmac(`${kind}:${p}`)}`;
}
export function open(kind, ticket) {
  const [p, sig] = String(ticket ?? '').split('.');
  if (!p || !same(hmac(`${kind}:${p}`), sig)) return null;
  try { const d = JSON.parse(Buffer.from(p, 'base64url')); return d.exp > Date.now() ? d : null; } catch { return null; }
}

export async function read(key, empty) {
  const r = await get(key, { access: 'private', useCache: false });
  if (!r) return { data: structuredClone(empty), etag: null };
  return { data: JSON.parse(await new Response(r.stream).text()), etag: r.blob.etag?.replace(/^W\//, '') };
}

// legge, applica la modifica e riscrive; se nel frattempo ha scritto qualcun altro, ricomincia
export async function update(key, empty, fn) {
  for (let i = 0; ; i++) {
    const { data, etag } = await read(key, empty);
    const out = fn(data);
    try {
      await put(key, JSON.stringify(data), {
        access: 'private', contentType: 'application/json', addRandomSuffix: false,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : {}),
      });
      return out;
    } catch (e) {
      const clash = e?.constructor?.name === 'BlobPreconditionFailedError' || /precondition|already exists|etag/i.test(e?.message || '');
      if (!clash || i >= 7) throw e;
      await new Promise(r => setTimeout(r, 40 + Math.random() * 160 * (i + 1)));
    }
  }
}

export const mailHash = (d, email) => crypto.createHash('sha256').update(`${d.salt ||= crypto.randomBytes(16).toString('hex')}:${email}`).digest('hex');

// Il proprietario e' chi ha confermato la casella delle notifiche: puo' usare i nomi riservati e compare come "Creator".
export const isOwnerMail = (d, h) => !!h && !!NOTIFY_TO && h === mailHash(d, NOTIFY_TO.toLowerCase());
let owner = null;
export async function ownerId() {
  if (!owner) { const { data } = await read(USERS, NO_USERS); owner = data.users.find(u => isOwnerMail(data, u.mail))?.id || null; }
  return owner;
}

// limite di frequenza: si conserva solo un'impronta, per un'ora
export const HOUR = 36e5;
export function limit(d, key, max, windowMs = HOUR) {
  const now = Date.now();
  d.hits = (d.hits || []).filter(h => now - h[1] < HOUR);
  if (d.hits.filter(h => h[0] === key && now - h[1] < windowMs).length >= max) throw fail(429, 'Too many attempts. Please try again later.');
  d.hits.push([key, now]);
}
export const ipKey = (kind, req) => hmac(`${kind}:${String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0]}`).slice(0, 16);

// Moduli dell'hub: un tetto per visitatore e uno per tutto il sito, cosi' nessuno riempie l'archivio o la casella.
// Le segnalazioni dai passaggi hanno un tetto loro: chi revisiona un'operazione ne manda parecchie di fila.
const HUB_MAX = { subscribe: [5, 40], feedback: [6, 60], upload: [6, 40], step: [30, 80] };
export const hubLimit = (kind, req, email = '') => update('hub/limits.json', { hits: [] }, d => {
  const [each, all] = HUB_MAX[kind];
  limit(d, `all-${kind}`, all); limit(d, ipKey(kind, req), each);
  if (email) limit(d, hmac(`to:${email}`).slice(0, 16), 3);      // nessuno puo' riempire la casella di un altro
});

// le richieste che scrivono devono partire dal sito stesso
export function sameSite(req) {
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch { return false; }
}

const cookie = (v, age) => `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
export const signIn = (res, user) => res.setHeader('Set-Cookie', cookie(seal('session', { id: user.id }, DAYS * 864e5), DAYS * 86400));
export const signOut = res => res.setHeader('Set-Cookie', cookie('', 0));
export async function currentUser(req) {
  const raw = String(req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  const s = raw && open('session', raw.slice(COOKIE.length + 1));
  if (!s) return null;
  return (await read(USERS, NO_USERS)).data.users.find(u => u.id === s.id) || null;
}
