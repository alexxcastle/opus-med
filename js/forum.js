// Mini forum dell'hub: elenco degli argomenti a sinistra, discussione o nuovo argomento a destra.
// Tutto il testo degli utenti entra con textContent, mai come HTML.
import { sfx } from './sfx.js';
import { auth, canPasskey, el, field, openJoin, newPasskey, select } from './forum-join.js';

const CATS = { general: 'General', clinical: 'Clinical', ideas: 'Ideas', help: 'Help' };
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
function ago(t) {
  const s = (t - Date.now()) / 1000;
  for (const [u, n] of [['year', 31536e3], ['month', 2592e3], ['day', 86400], ['hour', 3600], ['minute', 60]]) if (Math.abs(s) >= n) return rtf.format(Math.trunc(s / n), u);
  return 'just now';
}
const count = n => n === 1 ? '1 reply' : `${n} replies`;

export function mountForum({ root, teaser, setHash }) {
  const list = root.querySelector('.fo-list'), main = root.querySelector('.fo-main'), filters = root.querySelector('.fo-filters');
  let threads = null, error = false, cat = 'all', cur = null, seq = 0;
  let user, passkeys = false;      // user: undefined finche' non si sa, null se non iscritto
  const drafts = {};                                // cio' che si stava scrivendo sopravvive all'accesso
  const setUser = u => { user = u; paint(); };
  const join = title => openJoin({ title, passkeys, onUser(u) { setUser(u); main.querySelector('textarea')?.focus(); } });
  auth().then(d => { passkeys = d.passkeys; setUser(d.user); }, () => setUser(null));

  async function load() {
    const n = ++seq;
    try {
      const r = await fetch('/api/forum'); if (!r.ok) throw 0;
      const d = await r.json(); if (n !== seq) return;
      threads = d.threads; error = false;
    } catch { if (n !== seq) return; error = true; }
    paint();
  }

  function paintTeaser() {
    teaser.replaceChildren();
    if (!threads) { teaser.append(el('span', '', error ? 'The forum is not reachable right now.' : 'Loading topics…')); return; }
    if (!threads.length) { teaser.append(el('span', '', 'No topics yet. Start the first one.')); return; }
    for (const t of threads.slice(0, 2)) { const r = el('span', 'tz'); r.append(el('em', '', t.title), el('small', '', count(t.replies.length))); teaser.append(r); }
  }

  function paintList() {
    filters.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
    list.replaceChildren();
    if (!threads) {
      list.append(el('p', 'fo-empty', error ? 'The forum is not reachable right now.' : 'Loading topics…'));
      if (error) { const b = el('button', 'btn', 'Try again'); b.type = 'button'; b.onclick = () => { error = false; paint(); load(); }; list.append(b); }
      return;
    }
    const shown = threads.filter(t => cat === 'all' || t.cat === cat);
    if (!shown.length) list.append(el('p', 'fo-empty', cat === 'all' ? 'No topics yet. Start the first one.' : `No topics in ${CATS[cat]} yet.`));
    for (const t of shown) {
      const b = el('button', 'fo-item'); b.type = 'button'; b.setAttribute('aria-current', String(t.id === cur));
      b.append(el('strong', '', t.title), el('span', '', `${CATS[t.cat] || 'General'} · ${count(t.replies.length)} · ${ago(t.last)}`));
      b.onclick = () => { sfx.tab(); go(t.id); };
      list.append(b);
    }
  }

  function message(p) {
    const a = el('article', 'fo-post'), h = el('header');
    h.append(el('b', '', p.name)); if (p.role) h.append(el('span', '', p.role));
    const tm = el('time', '', ago(p.at)); tm.dateTime = new Date(p.at).toISOString(); tm.title = new Date(p.at).toLocaleString(); h.append(tm);
    a.append(h, el('p', '', p.body)); return a;
  }

  function input(name, max, ph, value = '') { const i = el('input'); i.type = 'text'; i.name = name; i.maxLength = max; i.placeholder = ph; i.value = value; i.required = true; return i; }

  function form(thread) {
    const f = el('form', thread ? 'fo-form' : 'fo-form new'); f.noValidate = true;
    const hp = el('input', 'hp'); hp.name = 'website'; hp.tabIndex = -1; hp.autocomplete = 'off'; hp.setAttribute('aria-hidden', 'true');
    const body = el('textarea'); body.name = 'body'; body.maxLength = 4000; body.required = true; body.placeholder = thread ? 'Write a reply' : 'What would you like to discuss?';
    const dk = thread ? thread.id : 'new', dr = drafts[dk] ||= {}; body.value = dr.body || '';
    f.addEventListener('input', () => { dr.body = body.value; if (!thread) { dr.title = f.elements.title.value; dr.cat = f.elements.cat.value; } });
    f.append(hp);
    if (!thread) {
      const top = el('div', 'fo-two wide');
      top.append(field('Title', input('title', 120, 'For example: when do you place a shunt?', dr.title)), field('Category', select('cat', Object.entries(CATS), dr.cat || (cat === 'all' ? 'general' : cat))));
      f.append(top);
    }
    f.append(field(thread ? 'Your reply' : 'Message', body));
    const row = el('div', 'fo-send'), btn = el('button', 'submit', user ? (thread ? 'Reply' : 'Post topic') : (thread ? 'Sign in to reply' : 'Sign in to post')), msg = el('div', 'status');
    btn.type = 'submit'; msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite');
    row.append(btn, msg); f.append(row, el('p', 'fo-rule', 'Posts are public. Do not share patient data. An AI moderator checks each post before it appears.')); if (user) f.append(account());
    const say = (ok, t) => { msg.className = 'status ' + (ok ? 'ok' : 'err'); msg.textContent = t; };
    f.addEventListener('submit', async e => {
      e.preventDefault(); if (btn.disabled) return;
      if (!user) { sfx.click(); return join('Join the forum'); }
      const v = Object.fromEntries(new FormData(f)); if (thread) v.thread = thread.id;
      if (!thread && v.title.trim().length < 4) { sfx.error(); return say(false, 'Please write a title of at least 4 characters.'); }
      if (v.body.trim().length < 2) { sfx.error(); return say(false, 'Please write a message.'); }
      const label = btn.textContent; btn.disabled = true; btn.textContent = 'Checking…';
      try {
        const r = await fetch('/api/forum', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
        const d = await r.json().catch(() => ({})); if (r.status === 401) { setUser(null); return join('Please sign in again'); } if (!r.ok) throw new Error(d.error || 'Your post could not be sent. Please try again.');
        if (d.blocked) { sfx.error(); return say(false, d.blocked); }   // il testo resta, per correggerlo
        delete drafts[dk];
        sfx.success(); body.value = '';
        if (d.pending || !d.thread) { if (f.elements.title) f.elements.title.value = ''; return say(true, 'Thank you. Your post will appear once it has been checked.'); }
        seq++; threads = [d.thread, ...(threads || []).filter(t => t.id !== d.thread.id)];
        go(d.thread.id); requestAnimationFrame(() => { main.scrollTop = main.scrollHeight; });
      } catch (err) { sfx.error(); say(false, err instanceof TypeError ? 'No connection. Please try again.' : err.message); }
      finally { btn.disabled = false; btn.textContent = label; }
    });
    return f;
  }

  // riga dell'account sotto al modulo
  function account() {
    const a = el('div', 'fo-me'), msg = el('span', 'fo-me-msg'); msg.setAttribute('role', 'status');
    const act = (label, fn) => { const b = el('button', 'txt', label); b.type = 'button'; b.onclick = async () => { sfx.click(); b.disabled = true; try { await fn(); } catch (e) { sfx.error(); msg.textContent = e.message; } finally { b.disabled = false; } }; a.append(b); };
    const who = el('span', '', 'Posting as '); who.append(el('b', '', user.name)); if (user.role) who.append(`, ${user.role}`); a.append(who);
    if (!user.email) act('Add an email', () => openJoin({ title: 'Add an email', link: true, onUser: setUser }));
    if (passkeys && canPasskey() && !user.passkeys) act('Add a passkey', async () => { const d = await newPasskey({}); sfx.success(); setUser(d.user); });
    if (user.role === 'Creator') { const l = el('a', 'txt', 'Release alerts'); l.href = '/alerts'; a.append(l); }   // la pagina ricontrolla chi e'
    act('Sign out', async () => { await auth('out'); setUser(null); });
    a.append(msg); return a;
  }
  function paintMain() {
    root.querySelector('.fo').dataset.view = cur ? 'main' : 'list';
    const key = cur || ''; const t = threads?.find(x => x.id === cur);
    const sign = key + ':' + (t ? t.replies.length : threads ? 'x' : '-') + ':' + (user ? user.name + user.email + user.passkeys : '');
    if (main.dataset.sign === sign) return;               // non cancella ciò che si sta scrivendo
    const top = main.dataset.key === key ? main.scrollTop : 0;
    main.dataset.sign = sign; main.dataset.key = key; main.replaceChildren(); main.scrollTop = 0;
    if (top) requestAnimationFrame(() => { main.scrollTop = top; });
    const back = el('button', 'txt fo-back', 'All topics'); back.type = 'button'; back.onclick = () => { sfx.tab(); go(null); };
    if (cur === 'new') { main.append(back, el('h3', '', 'New topic'), form(null)); return; }
    if (cur && t) { main.append(back, el('h3', '', t.title), message(t), ...t.replies.map(message), form(t)); return; }
    if (cur && threads) { main.append(back, el('p', 'fo-empty', 'This topic is no longer available.')); return; }
    main.append(el('p', 'fo-empty', cur ? 'Loading topic…' : 'Choose a topic, or start a new one.'));
  }
  const paint = () => { paintTeaser(); paintList(); paintMain(); };
  function go(id) { cur = id; setHash(id ? 'forum/' + id : 'forum'); paint(); if (id) main.focus({ preventScroll: true }); }

  for (const [k, v] of [['all', 'All'], ...Object.entries(CATS)]) { const b = el('button', '', v); b.type = 'button'; b.dataset.cat = k; b.onclick = () => { sfx.tab(); cat = k; paintList(); }; filters.append(b); }
  root.querySelector('[data-new]').onclick = () => { sfx.click(); go('new'); main.querySelector('[name=title]')?.focus(); };
  paint(); load();
  return { show(id) { cur = id || null; paint(); load(); } };
}
