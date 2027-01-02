// Segnalazione di un errore dal passaggio in corso. Operazione, tecnica, passaggio e strumento si compilano da soli: chi segnala scrive solo la nota.
import { TOOLS } from './tools.js';
import { sfx } from './sfx.js';

const $ = i => document.getElementById(i);
export const ROLES = [['attending_surgeon', 'Attending Physician / Surgeon'], ['resident_fellow', 'Resident / Fellow'], ['anesthesia_perfusion_rn', 'Anesthesiologist / Perfusionist / OR Nurse'], ['med_nursing_student', 'Medical / Nursing Student'], ['researcher_educator', 'Researcher / Medical Educator'], ['non_medical', 'Non-medical / Curious Learner']];
const ABOUT = ['Order', 'Tool', 'Technique', 'Dose or value', 'Anatomy', 'Consequence', 'Source'];
const FLAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4h12l-2.5 4.5L17 13H5"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

const LABEL = { c_rep: 'Report an error in this step', b_rep: 'Report an error', f_rep: 'Report an error' };      // scheda, sotto l'aiuto, finestra dell'errore mortale

// Che cosa si sta segnalando. Dopo un errore mortale e' il gesto che lo ha causato, altrimenti il passaggio in corso.
export function stepInfo(G) {
  const st = G.st, proc = G.proc, A = proc.ACTIONS.filter(a => !a.crisis && (!a.iff || (a.iff === 'hasPFO' && st.pfo)));
  const last = st.err.filter(e => e.sev).at(-1), by = id => proc.ACTIONS.find(a => a.id === id);
  const a = (G.dead && by(last?.id)) || G.nxt || null, n = A.indexOf(a) + 1, done = by(Object.keys(st.done).at(-1));
  return {
    id: a?.id || '', procedure: proc.title, technique: proc.techniques?.find(t => t.id === proc.technique)?.label || '',
    step: a?.t || '', number: a?.crisis ? 'Emergency' : n ? `${n} of ${A.length}` : '', tool: TOOLS[G.tool]?.n || '',
    lastDone: done?.t || '', lastError: last?.t || '', mode: st.mode === 'primario' ? 'Chief surgeon' : 'Resident',
    secret: !G.dead && st.mode === 'primario' && G.helpId !== a?.id,      // da primario il nome del passaggio sarebbe un suggerimento
  };
}

export function mountReport({ game, store, key, onPause, onResume }) {
  const d = document.createElement('dialog'); d.id = 'd_rep'; d.setAttribute('aria-labelledby', 'rp_h');
  d.innerHTML = `<form id="rp_f" novalidate><h2 id="rp_h">Report an error in this step</h2><p class="rp-sub">The operation is paused. Nothing is lost.</p>
    <dl class="rp-auto"><dt>Operation</dt><dd id="rp_op"></dd><dt>Step</dt><dd id="rp_st"></dd><dt>Tool in hand</dt><dd id="rp_to"></dd></dl>
    <fieldset><legend>What is wrong? <small>(optional)</small></legend><div class="rp-chips">${ABOUT.map(t => `<label><input type="checkbox" name="about" value="${t}"><span>${t}</span></label>`).join('')}</div></fieldset>
    <label class="rp-l" for="rp_n">Your note</label><textarea id="rp_n" maxlength="4000" placeholder="What would you do differently, and why? A published source helps, if you have one."></textarea>
    <div id="rp_who" class="rp-two"><div><label class="rp-l" for="rp_r">You are</label><select id="rp_r"><option value="" disabled selected>Select your background…</option>${ROLES.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
      <div><label class="rp-l" for="rp_c">Email or X handle <small>(optional)</small></label><input id="rp_c" type="text" maxlength="140" autocomplete="email" placeholder="If you would like a reply"></div></div>
    <p id="rp_as" class="rp-fine" hidden>Sending as <b id="rp_asn"></b> · <button id="rp_ch" type="button" class="alt">Change</button></p>
    <p id="rp_rem" class="rp-fine">We remember these two on this device, so next time you only write the note.</p>
    <p class="rp-fine">Please leave out anything that could identify a patient.</p>
    <p id="rp_m" role="alert" hidden></p>
    <div class="row"><button id="rp_s" type="submit">Send and continue</button><button id="rp_x" type="button" class="alt">Cancel</button></div></form>`;
  document.body.append(d);
  const say = t => { $('rp_m').hidden = !t; $('rp_m').textContent = t || ''; };
  const roleName = v => ROLES.find(r => r[0] === v)?.[1];
  let me = {}; try { me = JSON.parse(store.get(key)) || {}; } catch { me = {}; }
  if (!roleName(me.role)) me = {};
  const who = open => { $('rp_who').hidden = $('rp_rem').hidden = !open; $('rp_as').hidden = open; if (!open) $('rp_asn').textContent = roleName(me.role) + (me.contact ? ', ' + me.contact : ''); };
  const drafts = {};
  let cur = null, from = null, sending = false, late = false;

  const open = btn => {
    const G = game(); if (!G.run && !G.dead || d.open) return;
    cur = stepInfo(G); from = btn; cur.key = cur.procedure + cur.id;
    late = G.dead && !$('d_fail').open;                     // aperta nei secondi tra l'errore mortale e la sua finestra
    onPause(late);
    $('rp_op').textContent = [cur.procedure, cur.technique].filter(Boolean).join(' · ');
    $('rp_st').textContent = cur.secret ? 'Attached. Hidden here so it does not give you a hint.' : [cur.number, cur.step].filter(Boolean).join(' · ') || 'End of the operation';
    $('rp_to').textContent = cur.tool || 'None';
    $('rp_n').value = drafts[cur.key] || ''; d.querySelectorAll('[name=about]').forEach(c => { c.checked = false; });
    $('rp_r').value = me.role || ''; $('rp_c').value = me.contact || ''; who(!me.role); say('');
    d.showModal(); $('rp_n').focus();
  };
  const close = () => { drafts[cur.key] = $('rp_n').value; d.close(); };
  d.addEventListener('close', () => { onResume(late); late = false; });
  d.addEventListener('cancel', e => { if (sending) e.preventDefault(); else drafts[cur.key] = $('rp_n').value; });
  $('rp_x').onclick = () => { if (sending) return; sfx.click(); close(); };
  $('rp_ch').onclick = () => { sfx.click(); who(true); $('rp_r').focus(); };
  d.addEventListener('keydown', e => e.stopPropagation());   // le cifre scritte nella nota non cambiano strumento

  // il bottone premuto conferma l'invio, poi torna com'era
  const label = (b, ok) => { clearTimeout(b.rpT); b.innerHTML = (b.id === 'f_rep' ? '' : ok ? TICK : FLAG) + `<span>${ok ? 'Sent. Thank you.' : LABEL[b.id]}</span>`; if (ok) b.rpT = setTimeout(() => label(b), 4500); };

  $('rp_f').onsubmit = async e => {
    e.preventDefault(); if (sending) return;
    const note = $('rp_n').value.trim(), role = $('rp_r').value, contact = $('rp_c').value.trim();
    if (!note) { sfx.error(); say('Please write a short note first.'); return $('rp_n').focus(); }
    if (!role) { sfx.error(); say('Please select your background.'); return $('rp_r').focus(); }
    sending = true; $('rp_s').disabled = $('rp_x').disabled = true; $('rp_s').textContent = 'Sending…'; say('');
    const { id, key: k, secret, ...step } = cur;
    try {
      const r = await fetch('/api/hub', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'step', role, contact, message: note, step: { ...step, id, about: [...d.querySelectorAll('[name=about]:checked')].map(c => c.value) } }), signal: AbortSignal.timeout?.(20000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw Object.assign(new Error(j.error || ''), { known: !!j.error });
      me = { role, contact }; store.set(key, JSON.stringify(me)); delete drafts[k]; $('rp_n').value = '';
      sfx.success(); d.close(); from && label(from, true);
    } catch (err) { sfx.error(); say((err.known ? err.message : 'Could not send it.') + ' Your note is still here.'); }
    finally { sending = false; $('rp_s').disabled = $('rp_x').disabled = false; $('rp_s').textContent = 'Send and continue'; }
  };

  for (const id in LABEL) {
    const b = $(id); label(b); b.title = LABEL[id];
    b.onclick = e => { e.stopPropagation(); sfx.click(); open(b); };
  }
  return { open, el: d };
}
