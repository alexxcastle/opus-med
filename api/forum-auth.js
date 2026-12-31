// Iscrizione e accesso al forum: codice a 6 cifre via email oppure passkey, senza password.
// L'email non viene conservata: resta solo la sua impronta, con un sale proprio dell'archivio.
import crypto from 'node:crypto';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { LINK, NO_USERS, USERS, currentUser, fail, hmac, line, open, read, same, sameSite, seal, signIn, signOut, update } from './_forum-store.js';
import { NOTIFY_TO } from './hub.js';

const ROLES = new Set(['', 'Surgeon', 'Resident', 'Anesthesia / Nursing', 'Student', 'Educator', 'Curious learner']);
const STAFF = /opus\s*med|alex\s*castle|\b(admin|administrator|moderator|staff)\b/i;
const MIN = 60e3, HOUR = 60 * MIN, CODE_TTL = 10 * MIN, TRIES = 5, MAX_KEYS = 10;

const users = fn => update(USERS, NO_USERS, fn);
const mailHash = (d, email) => crypto.createHash('sha256').update(`${d.salt ||= crypto.randomBytes(16).toString('hex')}:${email}`).digest('hex');
const nameKey = n => n.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const pub = u => u && { name: u.name, role: u.role, email: !!u.mail, passkeys: u.keys.length };

// Le passkey valgono per un solo dominio: opusmed.app (in locale, localhost).
function site(req) {
  const host = String(req.headers.host || ''), name = host.split(':')[0];
  if (name === 'opusmed.app') return { rpID: name, origin: `https://${name}` };
  if (name === 'localhost' && !process.env.VERCEL) return { rpID: name, origin: `http://${host}` };
  return null;
}
function needSite(req) { const s = site(req); if (!s) throw fail(400, 'Passkeys work only on opusmed.app.'); return s; }

// limite di frequenza: si conserva solo un'impronta, per un'ora
function limit(d, key, max, windowMs = HOUR) {
  const now = Date.now();
  d.hits = (d.hits || []).filter(h => now - h[1] < HOUR);
  if (d.hits.filter(h => h[0] === key && now - h[1] < windowMs).length >= max) throw fail(429, 'Too many attempts. Please try again later.');
  d.hits.push([key, now]);
}
const ipKey = (kind, req) => hmac(`${kind}:${String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0]}`).slice(0, 16);

// I nomi riservati (Opus Med, Alex Castle, admin...) li puo' usare solo chi ha confermato la casella delle notifiche.
function checkName(d, raw, owner = false) {
  const name = line(raw, 30).replace(/\s+/g, ' '), key = nameKey(name);
  if (key.length < 2) throw fail(400, 'Please choose a nickname of at least 2 letters or numbers.');
  if (LINK.test(name) || name.includes('@')) throw fail(400, 'A nickname cannot contain a link or an email address.');
  if (!owner && (STAFF.test(name) || /^(opusmed|alexcastle|admin|moderator)/.test(key))) throw fail(400, 'That nickname is reserved. Please choose another one.');
  if (d.users.some(u => nameKey(u.name) === key)) throw fail(409, 'That nickname is taken. Please choose another one.');
  return name;
}
const newUser = (d, id, name, role, extra) => { const u = { id, name: checkName(d, name, !!extra.mail && extra.mail === mailHash(d, NOTIFY_TO.trim().toLowerCase())), role: ROLES.has(role) ? role : '', at: Date.now(), mail: null, keys: [], ...extra }; d.users.push(u); return u; };

// un biglietto della passkey si usa una volta sola
function once(d, challenge) {
  const now = Date.now(); d.used = (d.used || []).filter(x => x[1] > now);
  if (d.used.some(x => x[0] === challenge)) throw fail(400, 'This request has expired. Please try again.');
  d.used.push([challenge, now + 10 * MIN]);
}

async function sendCode(email, code) {
  if (!process.env.RESEND_API_KEY) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || 'Opus Med <forum@opusmed.app>', to: [email],
        subject: `${code} is your Opus Med code`,
        text: `Your code for the Opus Med forum is ${code}\n\nIt works for 10 minutes. If you did not ask for it, you can ignore this email.\n`,
      }),
    });
    if (!r.ok) console.warn('[opus-med/api/forum-auth] Resend HTTP', r.status);
    return r.ok;
  } catch (e) { console.warn('[opus-med/api/forum-auth] email failed:', e?.name); return false; }
}

const ACTIONS = {
  async out(req, res) { signOut(res); return { user: null }; },

  // 1. manda il codice (risposta identica per chi e' gia' iscritto e chi no)
  async code(req, res, b) {
    const email = line(b.email, 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(400, 'Please enter a valid email address.');
    const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0'), now = Date.now();
    const h = await users(d => {
      const h = mailHash(d, email);
      limit(d, ipKey('code', req), 8); limit(d, h.slice(0, 16), 5);
      for (const k in d.codes) if (d.codes[k].exp < now) delete d.codes[k];
      d.codes[h] = { c: hmac(`code:${h}:${code}`), exp: now + CODE_TTL, n: 0 };
      return h;
    });
    if (!await sendCode(email, code)) {
      await users(d => { delete d.codes[h]; });
      throw fail(503, 'We could not send the email. Please try again later or use a passkey.');
    }
    return { sent: true };
  },

  // 2. controlla il codice: accede, collega l'email all'account aperto, oppure chiede il nickname
  async verify(req, res, b) {
    const email = line(b.email, 254).toLowerCase(), code = String(b.code ?? '').replace(/\D/g, ''), me = await currentUser(req);
    const r = await users(d => {
      const h = mailHash(d, email), c = d.codes[h];
      if (!c || c.exp < Date.now()) return { err: 'This code has expired. Please ask for a new one.' };
      if (!same(c.c, hmac(`code:${h}:${code}`))) {
        if (++c.n >= TRIES) { delete d.codes[h]; return { err: 'Too many wrong codes. Please ask for a new one.' }; }
        return { err: 'That code is not correct. Please check it and try again.' };
      }
      delete d.codes[h];
      const owner = d.users.find(u => u.mail === h);
      if (me && b.link) {
        if (owner && owner.id !== me.id) return { err: 'This email already belongs to another account.' };
        const u = d.users.find(x => x.id === me.id); u.mail = h; return { user: u };
      }
      return owner ? { user: owner } : { h };
    });
    if (r.err) throw fail(400, r.err);
    if (r.user) { signIn(res, r.user); return { user: pub(r.user) }; }
    return { ticket: seal('join', { h: r.h }, 20 * MIN) };
  },

  // 3. crea l'account con l'email appena confermata
  async create(req, res, b) {
    const t = open('join', b.ticket); if (!t) throw fail(400, 'This request has expired. Please start again.');
    const u = await users(d => {
      if (d.users.some(x => x.mail === t.h)) throw fail(409, 'This email already has an account. Please sign in.');
      return newUser(d, crypto.randomBytes(9).toString('hex'), b.name, b.role, { mail: t.h });
    });
    signIn(res, u); return { user: pub(u) };
  },

  // passkey: creazione di un account, o aggiunta a quello aperto
  async 'pk-new-start'(req, res, b) {
    const s = needSite(req), me = await currentUser(req);
    let id, name;
    if (me) {
      if (me.keys.length >= MAX_KEYS) throw fail(409, 'This account already has the maximum number of passkeys.');
      id = me.id; name = me.name;
    } else { name = checkName((await read(USERS, NO_USERS)).data, b.name); id = crypto.randomBytes(9).toString('hex'); }
    const options = await generateRegistrationOptions({
      rpName: 'Opus Med', rpID: s.rpID, userName: name, userDisplayName: name, userID: new Uint8Array(Buffer.from(id)), attestationType: 'none',
      excludeCredentials: (me?.keys || []).map(k => ({ id: k.id, transports: k.t })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
    });
    return { options, ticket: seal('pk-new', { ch: options.challenge, id, name, role: b.role, add: !!me }, 5 * MIN) };
  },
  async 'pk-new'(req, res, b) {
    const s = needSite(req), t = open('pk-new', b.ticket); if (!t) throw fail(400, 'This request has expired. Please try again.');
    const me = await currentUser(req);
    if (t.add && me?.id !== t.id) throw fail(401, 'Please sign in again.');
    const v = await verifyRegistrationResponse({ response: b.response, expectedChallenge: t.ch, expectedOrigin: s.origin, expectedRPID: s.rpID, requireUserVerification: false }).catch(() => null);
    if (!v?.verified) throw fail(400, 'The passkey could not be verified. Please try again.');
    const c = v.registrationInfo.credential, key = { id: c.id, k: Buffer.from(c.publicKey).toString('base64url'), n: c.counter, t: (c.transports || []).slice(0, 6).map(x => line(x, 20)) };
    const u = await users(d => {
      once(d, t.ch);
      if (d.users.some(x => x.keys.some(k => k.id === key.id))) throw fail(409, 'This passkey is already in use.');
      if (t.add) { const u = d.users.find(x => x.id === t.id); u.keys.push(key); return u; }
      limit(d, ipKey('new', req), 5);
      return newUser(d, t.id, t.name, t.role, { keys: [key] });
    });
    signIn(res, u); return { user: pub(u) };
  },

  // passkey: accesso
  async 'pk-in-start'(req) {
    const options = await generateAuthenticationOptions({ rpID: needSite(req).rpID, userVerification: 'preferred' });
    return { options, ticket: seal('pk-in', { ch: options.challenge }, 5 * MIN) };
  },
  async 'pk-in'(req, res, b) {
    const s = needSite(req), t = open('pk-in', b.ticket); if (!t) throw fail(400, 'This request has expired. Please try again.');
    const kid = String(b.response?.id || ''), { data } = await read(USERS, NO_USERS);
    const k = data.users.flatMap(u => u.keys).find(k => k.id === kid);
    if (!k) throw fail(404, 'This passkey is not linked to an account here. Create an account first.');
    const v = await verifyAuthenticationResponse({
      response: b.response, expectedChallenge: t.ch, expectedOrigin: s.origin, expectedRPID: s.rpID, requireUserVerification: false,
      credential: { id: k.id, publicKey: new Uint8Array(Buffer.from(k.k, 'base64url')), counter: k.n, transports: k.t },
    }).catch(() => null);
    if (!v?.verified) throw fail(400, 'The passkey could not be verified. Please try again.');
    const u = await users(d => {
      once(d, t.ch);
      const u = d.users.find(x => x.keys.some(y => y.id === kid)); if (!u) throw fail(404, 'This account no longer exists.');
      u.keys.find(y => y.id === kid).n = v.authenticationInfo.newCounter; return u;
    });
    signIn(res, u); return { user: pub(u) };
  },
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') return res.status(200).json({ user: pub(await currentUser(req)), passkeys: !!site(req) });
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'Method not allowed' }); }
    if (!sameSite(req)) throw fail(403, 'Request not allowed.');
    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
    if (!b || typeof b !== 'object' || !Object.hasOwn(ACTIONS, b.action)) throw fail(400, 'Invalid request.');
    return res.status(200).json(await ACTIONS[b.action](req, res, b));
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    console.error('[opus-med/api/forum-auth]', e);
    return res.status(500).json({ error: 'Sign-in is temporarily unavailable. Please try again in a moment.' });
  }
}
