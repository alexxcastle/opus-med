// Pagina /alerts: cancellazione dal link nell'email (o conferma, per i link spediti prima del 2 gennaio 2027); per il proprietario, invio dell'avviso.
// Il segreto sta dopo il cancelletto, quindi non arriva nei registri del server ne' nelle statistiche.
const box = document.getElementById('box');
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const people = n => n === 1 ? '1 person' : `${n} people`;
async function api(b) {
  let r; try { r = await fetch('/api/alerts', b ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : {}); } catch { throw new Error('No connection. Please try again.'); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || 'Something went wrong. Please try again.'), { status: r.status });
  return d;
}
const button = (label, cls, fn) => { const b = el('button', cls, label); b.type = 'button'; b.onclick = fn; return b; };
const status = () => { const s = el('div', 'status'); s.setAttribute('role', 'status'); s.say = (ok, t) => { s.className = `status ${ok ? 'ok' : 'err'}`; s.textContent = t; }; return s; };

// Aprire il link non basta: alcuni programmi di posta aprono i link da soli per controllarli.
function ask(title, lead, label, action, t, done) {
  const msg = status(), row = el('div', 'act'), b = button(label, 'submit', async () => {
    b.disabled = true;
    try { await api({ action, t }); box.replaceChildren(el('h1', '', done[0]), el('p', 'lead', done[1])); history.replaceState(null, '', '/alerts'); }
    catch (e) { b.disabled = false; msg.say(false, e.message); }
  });
  row.append(b); box.replaceChildren(el('h1', '', title), el('p', 'lead', lead), row, msg);
}

function closed() {
  const p = el('p', 'lead', 'To get an email when a new operation comes out, sign up on the '), a = el('a', '', 'Community Hub'); a.href = '/hub'; a.style.color = 'inherit';
  p.append(a, '. The links in our emails open this page to unsubscribe.');
  box.replaceChildren(el('h1', '', 'New operation alerts'), p);
}

function compose(d) {
  const f = el('form'), sub = el('input'), body = el('textarea'), msg = status(), row = el('div', 'act');
  sub.type = 'text'; sub.maxLength = 120; sub.placeholder = 'New operation: Aortic valve replacement';
  body.maxLength = 4000; body.placeholder = 'Say what is new, and add the link: https://opusmed.app/?case=…';
  const field = (l, i) => { const w = el('label', 'field', l); w.append(i); return w; };
  const total = d.open ? d.open.left : d.ready, waiting = d.waiting ? ` ${people(d.waiting)} still ${d.waiting === 1 ? 'has' : 'have'} to confirm.` : '';
  const lead = d.open ? `${d.open.sent} sent, ${d.open.left} left. The text is locked until everyone has it.` : `${people(d.ready)} on the list.${waiting}`;
  if (d.open) { sub.value = d.open.subject; body.value = d.open.body; sub.readOnly = body.readOnly = true; }
  const lock = v => row.querySelectorAll('button').forEach(b => { b.disabled = v; });
  const label = () => d.open ? `Continue with ${people(total)}` : `Send to ${people(total)}`;
  let armed = false;
  const disarm = () => { armed = false; go.textContent = label(); };
  const test = button('Send me a test', 'btn', async () => {
    lock(true); try { await api({ action: 'test', subject: sub.value, body: body.value }); msg.say(true, 'Test sent to your address.'); } catch (e) { msg.say(false, e.message); } lock(false); go.disabled = !total;
  });
  const go = button(label(), 'submit', async () => {
    if (!armed) { armed = true; go.textContent = `Yes, email ${people(total)} now`; return; }
    lock(true); go.textContent = 'Sending…';
    try {
      let s; do { s = await api({ action: 'send', subject: sub.value, body: body.value }); if (s.open) msg.say(true, `${s.open.sent} sent, ${s.open.left} left…`); } while (s.open && !s.stop);
      const m = compose(s); if (s.stop) m.say(false, s.stop); else m.say(true, `Sent to ${people(s.sent[0]?.n ?? 0)}.`);
    } catch (e) { msg.say(false, e.message); lock(false); disarm(); }
  });
  go.disabled = !total; f.oninput = disarm; f.onsubmit = e => e.preventDefault();
  row.append(test, go);
  if (d.open) row.append(button('Stop here', 'btn', async () => { lock(true); try { compose(await api({ action: 'close' })); } catch (e) { msg.say(false, e.message); lock(false); } }));
  f.append(field('Subject', sub), field('Message', body), row);
  box.replaceChildren(el('h1', '', 'Write to the list'), el('p', 'lead', lead), f, msg);
  if (d.sent.length) {
    const ul = el('ul', 'log'); for (const s of d.sent) { const li = el('li', '', s.subject); li.append(el('span', '', `${new Date(s.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}, ${people(s.n)}`)); ul.append(li); }
    box.append(el('h2', '', 'Already sent'), ul);
  }
  return msg;
}

function open() {
  const [, kind, t] = location.hash.match(/^#([cu])=([\w.%-]+)$/) || [];
  if (kind === 'c') return ask('Confirm your alerts', 'You will get one email each time a new operation comes out. You can stop at any time.', 'Yes, send me alerts', 'confirm', t, ['You are on the list', 'We will write to you when the next operation comes out.']);
  if (kind === 'u') return ask('Stop the alerts?', 'We will delete your email address from the list.', 'Unsubscribe', 'stop', t, ['You are unsubscribed', 'Your address is no longer on the list.']);
  api().then(compose, e => { if (e.status === 403) return closed(); box.replaceChildren(el('h1', '', 'Alerts'), el('p', 'lead', e.message)); });
}
addEventListener('hashchange', open); open();
