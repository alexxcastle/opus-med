// Operazioni completate e punteggio migliore. Restano solo in questo browser: nessun invio.
// Conta soltanto un'operazione fatta dall'inizio alla fine: chi parte da una fase avanzata non fa record.
const KEY = 'opusmed-v1-log';
const int = (v, max) => Number.isFinite(v) && v > 0 ? Math.min(max, Math.round(v)) : 0;

// Quello che c'e' nel browser puo' essere rovinato o di un'altra versione: si tiene solo cio' che ha senso.
export function clean(v) {
  const n = int(v?.n, 1e6); if (!n) return null;
  const e = { n, best: int(v.best, 100), mode: v.mode === 'primario' ? 'primario' : 'guida', chief: !!v.chief, techs: Array.isArray(v.techs) ? v.techs.filter(t => typeof t === 'string').slice(0, 8) : [] };
  if (typeof v.tech === 'string') e.tech = v.tech;
  return e;
}
// Una voce per operazione: due schede aperte insieme non si cancellano i record a vicenda.
export function readLog(store, cases) {
  const log = {};
  for (const { id } of cases) { let e = null; try { e = clean(JSON.parse(store.get(`${KEY}-${id}`))); } catch { /* voce rovinata: come se non ci fosse */ } if (e) log[id] = e; }
  return log;
}

// Aggiunge un risultato e dice che cosa e' cambiato rispetto a prima.
export function addResult(store, cases, id, r, tech = null) {
  const log = readLog(store, cases), old = log[id];
  if (r.from) return { log, counted: false, first: false, record: false, prev: old?.best ?? null };
  const e = log[id] = old || { n: 0, best: 0, mode: r.mode, chief: false, techs: [] };
  const prev = old ? old.best : null, record = prev === null || r.score > prev;
  e.n++; if (r.mode === 'primario') e.chief = true;
  if (tech && !e.techs.includes(tech)) e.techs.push(tech);
  if (record) { e.best = r.score; e.mode = r.mode; if (tech) e.tech = tech; else delete e.tech; }
  store.set(`${KEY}-${id}`, JSON.stringify(e));
  return { log, counted: true, first: prev === null, record, prev };
}

export const recordLine = x => !x.counted ? 'Started from a later phase, so this result is not saved as a record.'
  : x.first ? 'Operation completed. This is your first saved score.'
  : x.record ? `New best score. Your previous best was ${x.prev}.`
  : `Your best score is still ${x.prev}.`;

/**
 * Che cosa provare dopo. In ordine: rifare un'operazione andata male, farla tutta dall'inizio, una mai fatta
 * (prima quelle della stessa specialita'), l'altra tecnica, il ruolo di primario, infine il punteggio piu' basso.
 */
export function suggest(cases, id, r, log) {
  const i = Math.max(0, cases.findIndex(c => c.id === id)), cur = cases[i], name = c => (c.shortTitle || c.title).replace(/ \(.*\)$/, '');
  if (r.dead || r.score < 70) return {
    id, label: `${name(cur)} again`,
    why: `${r.dead ? 'A patient was lost.' : `You scored ${r.score}.`} ${r.mode === 'primario' ? 'As resident, every step is explained.' : 'Going through it once more fixes the order in mind.'}`,
  };
  if (!log[id]) return { id, label: `${name(cur)} from the first phase`, why: 'You started partway through. The whole operation counts as completed.' };
  const after = [...cases.slice(i + 1), ...cases.slice(0, i)], fresh = after.filter(c => !log[c.id]);
  const next = fresh.find(c => c.specialty === cur.specialty) || fresh[0];
  if (next) return { id: next.id, label: name(next), why: next.specialty === cur.specialty ? `Also ${cur.specialty}, and you have not done it yet.` : `${next.specialty}. You have not done it yet.` };
  const ring = [cur, ...after];
  for (const c of ring) { const t = c.techniques?.find(t => !log[c.id].techs.includes(t.id)); if (t) return { id: c.id, tech: t.id, label: `${name(c)}: ${t.label}`, why: c === cur ? 'Same operation, a technique you have not used yet.' : 'A technique you have not used yet.' }; }
  const hard = ring.find(c => !log[c.id].chief); if (hard) return { id: hard.id, label: `${name(hard)} as chief surgeon`, why: 'You have finished every operation. Now try without hints.' };
  const low = [...ring].sort((a, b) => log[a.id].best - log[b.id].best)[0];
  return { id: low.id, label: `${name(low)} again`, why: `Your lowest best score: ${log[low.id].best} out of 100.` };
}
