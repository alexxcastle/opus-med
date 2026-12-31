// Iscrizione al forum: email con codice a 6 cifre oppure passkey. Nessuna password.
import { sfx } from './sfx.js';

export const ROLES = ['Surgeon', 'Resident', 'Anesthesia / Nursing', 'Student', 'Educator', 'Curious learner'];
export const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
export const field = (label, input) => { const l = el('label', 'field'); l.append(el('span', '', label), input); return l; };
export function select(name, opts, value) { const s = el('select'); s.name = name; for (const [v, t] of opts) { const o = el('option', '', t); o.value = v; s.append(o); } s.value = value; return s; }

export async function auth(action, data) {
  let r;
  try { r = await fetch('/api/forum-auth', action ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...data }) } : {}); }
  catch { throw new Error('No connection. Please try again.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.');
  return d;
}

const dec = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const enc = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const canPasskey = () => !!(window.PublicKeyCredential && navigator.credentials?.create);
const human = e => new Error(e.name === 'NotAllowedError' || e.name === 'AbortError' ? 'The passkey request was cancelled. You can try again.' : e.name === 'InvalidStateError' ? 'This device already has a passkey for your account.' : 'This device could not use a passkey. Try the email code.');

export async function newPasskey(data) {
  const { options: o, ticket } = await auth('pk-new-start', data);
  let c;
  try { c = await navigator.credentials.create({ publicKey: { ...o, challenge: dec(o.challenge), user: { ...o.user, id: dec(o.user.id) }, excludeCredentials: (o.excludeCredentials || []).map(x => ({ ...x, id: dec(x.id) })) } }); }
  catch (e) { throw human(e); }
  return auth('pk-new', { ticket, response: { id: c.id, rawId: enc(c.rawId), type: c.type, clientExtensionResults: {}, response: { clientDataJSON: enc(c.response.clientDataJSON), attestationObject: enc(c.response.attestationObject), transports: c.response.getTransports?.() || [] } } });
}
async function usePasskey() {
  const { options: o, ticket } = await auth('pk-in-start');
  let c;
  try { c = await navigator.credentials.get({ publicKey: { ...o, challenge: dec(o.challenge), allowCredentials: [] } }); }
  catch (e) { throw human(e); }
  const r = c.response;
  return auth('pk-in', { ticket, response: { id: c.id, rawId: enc(c.rawId), type: c.type, clientExtensionResults: {}, response: { clientDataJSON: enc(r.clientDataJSON), authenticatorData: enc(r.authenticatorData), signature: enc(r.signature), userHandle: r.userHandle ? enc(r.userHandle) : undefined } } });
}

// Popup d'iscrizione e accesso, sopra il forum oscurato. link = collega un'email all'account gia' aperto.
export function openJoin({ title, passkeys, link = false, onUser }) {
  if (document.querySelector('dialog.join')) return;
  const pop = el('dialog', 'join'), box = el('div', 'join-in'), x = el('button', 'join-x', '\u00d7');
  x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => { sfx.click(); pop.close(); };
  pop.setAttribute('aria-labelledby', 'join-h'); pop.append(box, x);
  pop.addEventListener('close', () => pop.remove());
  // Esc chiude solo il popup: il browser puo' raggruppare i dialog e chiudere anche il forum
  pop.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop.close(); } });
  // un clic fuori chiude, ma non se si perderebbe cio' che si e' gia' inserito
  pop.addEventListener('pointerdown', e => { if (e.target === pop && !box.dataset.busy && ![...box.querySelectorAll('input')].some(i => i.value) && box.dataset.step === 'start') pop.close(); });
  const pk = passkeys && canPasskey() && !link;
  let email = '';

  function step(id, head, note, build) {
    box.dataset.step = id; const h = el('h2', '', head); h.id = 'join-h';
    box.replaceChildren(h); if (note) box.append(el('p', 'fo-rule', note));
    const f = el('form'); f.noValidate = true;
    const msg = el('div', 'status'); msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite');
    const say = (ok, t) => { msg.className = 'status ' + (ok ? 'ok' : 'err'); msg.textContent = t; };
    const run = async (btn, busy, fn) => {
      if (box.dataset.busy) return; box.dataset.busy = 1;
      const t = btn.textContent; btn.textContent = busy; btn.disabled = true; msg.className = 'status';
      try { await fn(); } catch (e) { sfx.error(); say(false, e.message); }
      finally { delete box.dataset.busy; btn.disabled = false; btn.textContent = t; }
    };
    build(f, run, say); f.append(msg); box.append(f);
    f.querySelector('input')?.focus();
  }
  const done = d => { sfx.success(); if (pop.open) pop.close(); onUser(d.user); };
  const button = (cls, txt, fn) => { const b = el('button', cls, txt); if (fn) { b.type = 'button'; b.onclick = fn; } else b.type = 'submit'; return b; };

  function start() {
    step('start', title, link ? 'You will be able to sign in with this email too.' : 'New here or coming back, it works the same way. No password.', (f, run) => {
      const i = el('input'); i.type = 'email'; i.name = 'email'; i.autocomplete = 'email'; i.maxLength = 254; i.placeholder = 'you@example.com'; i.value = email;
      const go = button('submit', 'Send code'); f.append(field('Email', i), go);
      f.onsubmit = e => { e.preventDefault(); run(go, 'Sending…', async () => { email = i.value.trim(); await auth('code', { email }); code(); }); };
      if (pk) {
        const r = el('div', 'join-pk'); r.append(el('span', '', 'or'));
        const a = button('btn', 'Sign in with a passkey', () => { sfx.click(); run(a, 'Waiting…', async () => done(await usePasskey())); });
        r.append(a, button('txt', 'New here? Sign up with a passkey', () => { sfx.click(); name(null); })); f.append(r);
      }
    });
  }
  function code() {
    step('code', 'Check your email', `We sent a 6-digit code to ${email}. It works for 10 minutes.`, (f, run, say) => {
      const i = el('input', 'fo-code'); i.type = 'text'; i.name = 'code'; i.inputMode = 'numeric'; i.autocomplete = 'one-time-code'; i.maxLength = 7; i.placeholder = '000000';
      const go = button('submit', 'Continue'); f.append(field('Code', i), go);
      const send = () => run(go, 'Checking…', async () => { const d = await auth('verify', { email, code: i.value, link }); if (d.user) done(d); else name(d.ticket); });
      f.onsubmit = e => { e.preventDefault(); if (i.value.replace(/\D/g, '').length !== 6) { sfx.error(); return say(false, 'Please enter the 6 digits from the email.'); } send(); };
      i.oninput = () => { if (i.value.replace(/\D/g, '').length === 6) send(); };
      const r = el('div', 'fo-alt'), again = button('txt', 'Send a new code', () => run(again, 'Sending…', async () => { await auth('code', { email }); i.value = ''; say(true, 'A new code is on its way.'); }));
      r.append(again, button('txt', 'Change email', start)); f.append(r);
    });
  }
  function name(ticket) {
    step('name', 'Choose your nickname', ticket ? 'This is the only thing other people will see, with your background if you add it.' : 'Your device will then ask you to save the passkey. If you lose it without adding an email, you lose the account.', (f, run) => {
      const i = el('input'); i.type = 'text'; i.name = 'name'; i.maxLength = 30; i.autocomplete = 'nickname'; const s = select('role', [['', 'Prefer not to say'], ...ROLES.map(r => [r, r])], '');
            const go = button('submit', ticket ? 'Join the forum' : 'Create passkey'); const r = el('div', 'fo-alt'); r.append(button('txt', 'Back', start)); f.append(field('Nickname', i), field('Background', s), go, r);
      f.onsubmit = e => { e.preventDefault(); run(go, 'One moment…', async () => done(ticket ? await auth('create', { ticket, name: i.value, role: s.value }) : await newPasskey({ name: i.value, role: s.value }))); };
    });
  }
  document.body.append(pop); pop.showModal(); start();
}
