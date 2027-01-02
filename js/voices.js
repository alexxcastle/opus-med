// Voci della squadra: audio registrati, abbinati al testo che compare a schermo.
// Il testo resta sempre: la voce è un'aggiunta. Una battuta senza audio resta solo scritta.

// tecniche doppiate, per operazione
const RECORDED = { cabg: ['on'] };
const KEY = 'opusmed-v1-voices';
const GAIN = 1.7;          // le voci passano dal volume generale (0,5): così restano sopra pompa e aspiratore
const LATE = 5;            // secondi dopo i quali una battuta in coda non serve più
const HINT_GAP = 14;       // lo stesso suggerimento non si ripete a voce prima di tanti secondi

// i numeri cambiano a ogni partita: contano solo le parole
export const lineKey = (who, text) => `${who}|${text.replace(/\d+(?:[.:]\d+)?/g, '#')}`;
export const hasVoices = proc => !!RECORDED[proc?.id]?.includes(proc.technique);

export class Voices {
  constructor(snd) {
    this.snd = snd; this.lines = null; this.dir = ''; this.cur = null; this.queue = []; this.said = new Map(); this.turn = 0;
    try { this.off = localStorage.getItem(KEY) === '0'; } catch { this.off = false; }
  }

  set(on) {
    this.off = !on; if (!on) this.stop(); else if (this.proc) this.load(this.proc);
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* noop */ }
  }

  // prepara gli audio dell'operazione; con le voci spente non scarica nulla
  load(proc) {
    this.stop(); this.said.clear(); this.proc = proc;
    if (this.off || !hasVoices(proc)) { this.lines = null; this.dir = ''; return; }
    const dir = `assets/voices/${proc.id}/`; if (this.dir === dir) return;
    this.dir = dir; this.lines = null;
    this.ready = fetch(dir + 'lines.json').then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then(list => {
      if (this.dir !== dir) return;
      // src: battuta gia' registrata per un'altra operazione, stesso file
      this.lines = new Map(list.map(l => [lineKey(l.who, l.text), { ...l, url: l.src ? `assets/voices/${l.src}.mp3` : dir + l.id + '.mp3' }]));
      this.fill([...this.lines.values()].sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0)));
    }).catch(() => { if (this.dir === dir) { this.dir = ''; this.lines = null; } });
  }

  // scarica in anticipo, quattro alla volta, prima le emergenze
  fill(list) { const next = () => { const l = list.shift(); if (l) this.bytes(l).catch(() => {}).then(next); }; for (let i = 0; i < 4; i++) next(); }
  bytes(l) { return l.data ??= fetch(l.url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).catch(e => { l.data = null; throw e; }); }

  // hold(secondi): il testo a schermo resta almeno quanto la voce
  say(who, text, hold) {
    if (this.off || !this.dir || !this.snd.a) return;
    const at = performance.now(), turn = this.turn;
    Promise.resolve(this.ready).then(() => {
      const l = this.lines?.get(lineKey(who, text)); if (!l || this.off || turn !== this.turn) return;
      if (l.hint) {   // suggerimenti: mai in coda, mai a ripetizione
        if (this.cur || this.queue.length || at - (this.said.get(l.id) ?? -1e9) < HINT_GAP * 1000) return;
        this.said.set(l.id, at);
      }
      if (l.urgent && !this.cur?.l.urgent) { this.queue = this.queue.filter(q => q.l.urgent); this.cut(); }
      this.queue.push({ l, at, hold }); this.next();
    });
  }

  async next() {
    if (this.cur) return;
    const q = this.queue.shift(); if (!q) return;
    if (performance.now() - q.at > LATE * 1000 && !q.l.urgent) return this.next();
    this.cur = q;
    try {
      const A = this.snd.a, buf = await A.decodeAudioData((await this.bytes(q.l)).slice(0));
      if (this.cur !== q) return;
      const s = A.createBufferSource(), g = A.createGain(); s.buffer = buf; g.gain.value = GAIN; s.connect(g).connect(this.snd.m);
      s.onended = () => { if (this.cur === q) { this.cur = null; this.next(); } };
      q.s = s; q.g = g; s.start(); q.hold?.(buf.duration + 1.2);
    } catch { if (this.cur === q) { this.cur = null; this.next(); } }
  }

  cut() {
    const q = this.cur; this.cur = null; if (!q?.s) return;
    const t = this.snd.a.currentTime; q.g.gain.setTargetAtTime(0, t, .03); q.s.stop(t + .15);
  }

  stop() { this.turn++; this.queue = []; this.cut(); }
}
