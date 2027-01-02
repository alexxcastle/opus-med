// Interfaccia multi-procedura Opus Med: monitor, tavolo, ordini, schede, referto.
import * as THREE from 'three';
import { CASES } from './procedures/index.js';
import { TOOLS } from './tools.js';
import { COMPLICATIONS, applies, ratesOf } from './scenarios.js';
import { hm, low } from './game.js';
import { sfx } from './sfx.js';
const $ = i => document.getElementById(i), el = (t, x, c) => { const e = document.createElement(t); if (x !== undefined) e.textContent = x; if (c) e.className = c; return e; };

// finestra "Sources and credits": serve anche sui telefoni, dove la sala operatoria non viene caricata
export function fillSources(proc) {
  // Rebuild medical sources bibliography
  $('s_l').replaceChildren();
  for (const k in proc.SRC) {
    const li = el('li'), a = el('a', proc.SRC[k].n); a.href = proc.SRC[k].u; a.target = '_blank'; a.rel = 'noopener';
    li.append(a); $('s_l').append(li);
  }
  // Quanto spesso capitano davvero le emergenze di questo caso, con la fonte di ogni numero
  $('s_inc').replaceChildren();
  for (const c of COMPLICATIONS) if (applies(c, proc.id, proc.technique)) for (const r of ratesOf(c, proc.id, proc.technique)) {
    const li = el('li', `${r.label || c.short}, ${r.txt}. ${r.what}. `);
    if (r.url) { const a = el('a', r.by); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; li.append(a); }
    $('s_inc').append(li);
  }
  const st = $('s_case');
  if (st) st.textContent = `${proc.code} — ${proc.title}`;
}

const clamp01 = v => Math.max(0, Math.min(1, v));
export class UI {
  constructor(icons) {
    this.icons = icons; this.ov = $('ov'); this.g = this.ov.getContext('2d'); this.msgs = []; this.anc = null;
    this.proc = CASES[0];
    $('card').onclick = () => { sfx.tab(); $('card').classList.toggle('open'); };
    this.size(); addEventListener('resize', () => this.size());
    $('flow').oninput = e => { this.game.setFlow(+e.target.value); this.flowTxt(); };
    addEventListener('pointerdown', e => { if (!$('pop').hidden && !$('pop').contains(e.target) && !e.target.dataset?.w) this.close(); }, true);
    addEventListener('keydown', e => { if (e.key === 'Escape') this.close(); });
    this.setProc(this.proc);
  }

  setProc(proc) {
    this.proc = proc;
    // Rebuild team order buttons
    $('who').replaceChildren();
    for (const [w] of proc.ORDERS) {
      const b = el('button', w); b.type = 'button'; b.dataset.w = w; b.setAttribute('aria-expanded', 'false');
      b.onclick = () => { sfx.click(); this.open(w, b); }; $('who').append(b);
    }
    // Rebuild camera view buttons
    $('views').replaceChildren();
    for (const [k, t] of proc.VIEWS) {
      const b = el('button', t); b.type = 'button'; b.dataset.v = k;
      b.onclick = () => { sfx.tab(); this.game.look(k); b.blur(); }; $('views').append(b);
    }
    // Rebuild phase progress bar & optional Start-from dropdown
    $('pha_s').replaceChildren();
    $('pha_s').style.gridTemplateColumns = `repeat(${proc.PHASES.length}, 1fr)`;
    const fromEl = $('from');
    if (fromEl) fromEl.replaceChildren();
    proc.PHASES.forEach((p, i) => {
      const l = el('li'); l.title = p; $('pha_s').append(l);
      if (fromEl) { const o = el('option', p); o.value = i; fromEl.append(o); }
    });
    fillSources(proc);
    const cv = $('l_cvp'); if (cv) cv.textContent = proc.chan?.label || 'CVP';
    this.tk = null;
  }

  size() { const d = Math.min(devicePixelRatio || 1, 2); this.W = innerWidth; this.H = innerHeight; this.ov.width = this.W * d; this.ov.height = this.H * d; this.g.setTransform(d, 0, 0, d, 0, 0); }

  begin(game) {
    this.game = game; clearTimeout(this.ft); document.body.classList.remove('menu');
    $('say').replaceChildren(); this.wean(false); this.close(); $('ban').className = ''; this.update(game);
    const proc = this.proc;
    if (!game.st.from && !Object.keys(game.st.done).length) {
      this.phase(proc.PHASES[0]);
      const intro = proc.intro || (proc.id === 'cabg'
        ? 'Patient is asleep, 75 kg, critical proximal LAD and RCA stenoses. Ready whenever you are.'
        : 'Patient is asleep, 75 kilos. Whenever you want.');
      this.say('Anesthesia', intro);
    }
    if (!this.told) {
      this.told = 1;
      this.say('First assistant', document.body.classList.contains('touch')
        ? 'Drag the field to aim, or press and slide the Use joystick to move the instrument while acting. Two fingers to zoom.'
        : 'Move the hand with the mouse, press and hold to act. Shift steadies the tremor, the wheel zooms, the right button moves the view.', 16000);
    }
  }

  update(G) {
    const st = G.st, proc = this.proc, n = G.nxt, guide = st.mode === 'guida' || (n && G.helpId === n.id), card = $('card');
    card.hidden = !guide || !n || G.x.wean;
    $('help').hidden = guide; $('b_rep').hidden = !card.hidden;      // la segnalazione sta nella scheda; senza scheda, sotto l'aiuto
    document.body.classList.toggle('prim', !guide);
    const op = proc.viewsOpen ? proc.viewsOpen(G.D) : 'pericardio' in st.done && !('chiudi' in st.done);
    $('views').hidden = guide || st.bench || !op;
    for (const b of $('views').children) {
      b.setAttribute('aria-pressed', b.dataset.v === G.camW);
      b.hidden = b.dataset.v === 'chest' || (b.dataset.v === 'well' && !('espianto' in st.done)) || (b.dataset.v === 'roof' && 'espianto' in st.done) || (b.dataset.v === 'well' && 'an_la' in st.done);
    }
    if (n) {
      $('c_t').textContent = n.t;
      const parts = n.pts ? [(st.part[n.id] || []).filter(Boolean).length, G.w.targets(n.pts).length] : n.rim ? [st.bites[n.id]?.length || 0, n.n] : null;
      $('c_h').textContent = n.how + (parts && parts[1] > 1 && parts[0] ? ` ${parts[0]} of ${parts[1]} done.` : '');
      $('c_w').textContent = n.why;
      // ogni passo ha una fonte pubblicata; alcuni ne hanno due
      [['c_s', n.src], ['c_s2', n.src2]].forEach(([id, k], i) => {
        const s = proc.SRC[k], a = $(id); a.hidden = !s;
        if (s) { a.textContent = (i ? 'Also: ' : 'Source: ') + s.n; a.href = s.u; }
      });
    }
    const tb = $('tray');
    if (this.tk !== G.tray.join()) {
      this.tk = G.tray.join();
      tb.replaceChildren(...G.tray.map((k, i) => {
        const b = el('button'); b.type = 'button'; b.dataset.k = k;
        const c = document.createElement('canvas'); c.width = c.height = 136; c.getContext('2d').drawImage(this.icons[k], 0, 0, 136, 136);
        b.append(c, el('span', TOOLS[k].n)); b.title = `${TOOLS[k].n} (${i + 1})`;
        b.onclick = () => { sfx.select(); G.setTool(k); b.blur(); }; return b;
      }));
    }
    const want = guide && n?.tool && !n.tool.includes(G.tool) ? n.tool[0] : null;
    for (const b of tb.children) { b.setAttribute('aria-pressed', b.dataset.k === G.tool); b.classList.toggle('cue', b.dataset.k === want); }
    if (want !== this.want) { this.want = want; if (want) { const b = [...tb.children].find(q => q.dataset.k === want); if (b) tb.scrollLeft = b.offsetLeft - tb.clientWidth / 2 + 40; } }
    this.ordK = guide && n?.order && !G.x.wean ? n : null;
    for (const b of $('who').children) b.classList.toggle('cue', this.ordK?.who === b.dataset.w);
    const cnt = proc.PHASES.map(() => [0, 0]);
    for (const a of proc.ACTIONS) {
      if (a.crisis) continue;
      if (a.iff && !(a.iff === 'hasPFO' && st.pfo)) continue;   // le tecniche alternative sono gia' risolte in proc.ACTIONS
      cnt[a.ph][1]++; if (a.id in st.done) cnt[a.ph][0]++;
    }
    [...$('pha_s').children].forEach((l, i) => l.style.setProperty('--p', (cnt[i][1] ? cnt[i][0] / cnt[i][1] : 0) * 100 + '%'));
    $('pha_t').textContent = proc.PHASES[G.phase] || '';
    const bb = $('bench'); bb.hidden = !G.benchOk || st.mode === 'guida'; bb.textContent = st.bench ? 'Back to the field' : 'Go to back table';
    const cardEl = $('card');
    cardEl.classList.toggle('crisis', !!(n && n.crisis));
  }

  // --- ordini
  open(w, b) {
    if (this.anc === b) return this.close();
    this.close(); const p = $('pop'), G = this.game, proc = this.proc;
    this.anc = b; b.setAttribute('aria-expanded', 'true');
    const base = proc.ORDERS.find(o => o[0] === w)?.[1] || [];
    const dyn = (proc.CRISIS_ORDERS?.[w] || [])
      .filter(([, , ck]) => Array.isArray(ck) ? ck.some(k => G.st.crises?.[k] === 'active') : G.st.crises?.[ck] === 'active')
      .map(([k, t]) => [k, t, true]);
    const it = [...dyn, ...base.map(([k, t]) => [k, t, false])];
    p.replaceChildren(...it.map(([k, t, isCr]) => {
      const q = el('button', t, isCr ? 'pop-crisis' : undefined); q.type = 'button';
      const L = proc.ACTIONS.filter(a => a.order === k && (!a.crisis || G.live(a) || a.id in G.st.done));
      const dn = L.length > 0 && L.every(a => a.id in G.st.done);
      if (dn) { q.dataset.d = 1; q.append(el('span', 'done')); }
      if (this.ordK?.order === k) q.classList.add('cue');
      q.onclick = () => { sfx.select(); this.close(); G.order(k); }; return q;
    }));
    this.at(b);
  }
  doses(a) {
    const p = $('pop'), b = [...$('who').children].find(q => q.dataset.w === a.who);
    this.anc = b;
    const prompt = a.id === 'vena_ok' ? 'How do you want it?' : ['inotropi', 'cplegia', 'cr_rv_drug', 'cr_atro', 'cr_op_press', 'cr_bp', 'cr_vent', 'cr_sz_drug'].includes(a.id) ? 'With what?' : a.id === 'lento' ? 'How should it be set?' : a.id === 'caldo' ? 'How warm?' : a.opt.some(([t]) => /\d/.test(t)) ? 'How much?' : 'What do you choose?';
    p.replaceChildren(el('p', prompt), ...a.opt.map(([t], i) => {
      const q = el('button', t); q.type = 'button'; q.onclick = () => { sfx.select(); this.close(); this.game.order(a.order, i); }; return q;
    }));
    this.at(b);
  }
  at(b) { const p = $('pop'), r = b.getBoundingClientRect(); p.hidden = false; const h = p.offsetHeight; p.style.left = Math.min(Math.max(10, r.left), innerWidth - p.offsetWidth - 10) + 'px'; p.style.top = Math.max(10, r.top - h - 8) + 'px'; (p.querySelector('.cue') || p.querySelector('button:not([data-d])'))?.focus({ preventScroll: true }); }
  close() { $('pop').hidden = true; this.anc?.setAttribute('aria-expanded', 'false'); this.anc = null; }

  // --- messaggi
  say(w, t, ms = 7500) { const s = $('say'), p = el('p'); p.append(el('b', w), document.createTextNode(t)); [...s.children].forEach(c => c.classList.add('old')); s.append(p); while (s.children.length > 3) s.firstChild.remove(); let end = performance.now() + ms, id = setTimeout(() => p.remove(), ms);
    this.voices?.say(w, t, sec => { const till = performance.now() + sec * 1000; if (till > end) { end = till; clearTimeout(id); id = setTimeout(() => p.remove(), sec * 1000); } }); }
  banner(cls, t, m, ms) { const b = $('ban'); b.className = cls; b.replaceChildren(el('b', t), document.createTextNode(m || '')); void b.offsetWidth; b.classList.add('on'); clearTimeout(this.bt); this.bt = setTimeout(() => b.classList.remove('on'), ms); }
  phase(t) { this.banner('ph', t, '', 1900); }
  fail(f, a, m) {
    if (f.sev < 3) { this.banner(f.sev === 2 ? '' : 'warn', f.t, m, 5200 + m.length * 22); return; }
    this.voices?.stop(); this.wean(false); $('f_t').textContent = f.t; $('f_m').textContent = m;
    $('f_r').textContent = (typeof f.out === 'string' ? f.out + ' ' : f.out ? '' : 'The patient died on the table. ') + 'Your next attempt starts right before the mistake.';   // out: 1 = esito grave gia' spiegato nel messaggio
    clearTimeout(this.ft); this.ft = setTimeout(() => $('d_fail').showModal(), 2600);
  }
  done() {}
  tick(t, ok) { const k = $('tick'), p = this.tipXY || [0, 0]; k.textContent = t; k.style.transform = `translate(${p[0] + 40}px,${p[1] - 20}px)`; k.style.color = ok ? '#fff' : '#ffb3a8'; k.classList.remove('on'); void k.offsetWidth; k.classList.add('on'); }
  wean(on) { $('wean').hidden = !on; if (on) { $('flow').value = 5; this.flowTxt(); $('card').hidden = true; $('b_rep').hidden = false; } }
  weanSet(v) { $('flow').value = v; this.flowTxt(); }
  flowTxt() { $('flow_v').textContent = (+$('flow').value).toFixed(1) + ' L/min'; }
  weanTick(G) {
    const o = G.x.over, t = o > .3 ? 'Venous pressure is too high. Give some flow back.' : o > .12 ? 'The ventricles are filling up. Wait.' : G.x.flow > .1 ? 'Holding up well. You can go lower.' : 'Almost off. Hold it there.';
    if (this.wt !== t) $('wean_t').textContent = this.wt = t;
  }

  // --- numeri
  nums(G, t) {
    if (t - (this.nt || 0) < .25) return; this.nt = t;
    const p = G.ph, proc = this.proc, S = (i, v) => { if ($(i).textContent !== v) $(i).textContent = v; };
    S('v_hr', p.rh === 'vf' ? 'VF' : p.hr < 8 ? '0' : String(Math.round(p.hr)));
    S('v_bp', p.amp * (1 - p.flow / 5) > .05 ? `${p.sbp}/${p.dbp}` : String(Math.round(p.map)));
    S('v_cvp', p.chan === 'eeg' ? Math.round((p.eeg ?? 1) * 100) + '%' : p.chan === 'flow' ? String(Math.round(p.graft || 0)) : p.chan === 'leg' || p.chan === 'co2' ? String(Math.round(p[p.chan] || 0)) : String(Math.round(p.cvp)));
    S('v_sp', String(Math.round(p.spo2)));
    S('v_t', p.temp.toFixed(1));
    S('v_act', String(Math.round(p.act)));

    const D = G.D, i = G.st.isch, re = D('unclamp'), c = $('clk');
    if (proc.clock) {
      const k = proc.clock, on = D(k.from), off = D(k.to);
      S('clk_l', !on ? k.wait : off ? k.end : k.run);
      S('clk_t', on ? hm(i) : '0:00');
      $('clk_b').style.width = (on ? Math.min(100, i / k.full * 100) : 0) + '%';
      c.classList.toggle('hot', on && !off && i > k.hot);
    } else if (proc.clockMode === 'xclamp') {
      const clamped = D('clamp');
      S('clk_l', !clamped ? 'Aortic cross-clamp' : re && !D('svezza') ? 'Reperfusion' : re ? 'Total cross-clamp' : 'Cross-clamp time');
      S('clk_t', !clamped ? '0:00' : re && !D('svezza') ? hm(G.st.perf) : hm(i));
      $('clk_b').style.width = (!clamped ? 0 : re && !D('svezza') ? Math.min(100, G.st.perf / 15 * 100) : Math.min(100, i / 90 * 100)) + '%';
      c.classList.toggle('hot', clamped && !re && i > 75);
    } else {
      S('clk_l', !D('organo') ? 'Heart on its way' : re && !D('svezza') ? 'Reperfusion' : re ? 'Total ischemia' : 'Heart ischemia');
      S('clk_t', !D('organo') ? '4:00' : re && !D('svezza') ? hm(G.st.perf) : hm(i));
      $('clk_b').style.width = (!D('organo') ? 0 : re && !D('svezza') ? Math.min(100, G.st.perf / G.perfNeed() * 100) : Math.min(100, i / 2.4)) + '%';
      c.classList.toggle('hot', D('organo') && !re && i > 215);
    }
  }

  // --- segni sul campo
  draw(G) {
    const g = this.g, W = this.W, H = this.H, cam = G.stage.cam; g.clearRect(0, 0, W, H); if (!G.run || !G.hpT) return;
    const P = v => { const q = v.clone().project(cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; };
    const st = G.st, a = G.focus, guide = st.mode === 'guida' || G.helpId === a?.id, pul = .5 + .5 * Math.sin(G.t * 4.5);
    const ring = (p, r, w, al = 1) => { g.globalAlpha = al; g.lineWidth = w + 2.5; g.strokeStyle = '#03161dcc'; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.stroke(); g.lineWidth = w; g.strokeStyle = '#fff'; g.stroke(); g.globalAlpha = 1; };
    const dot = (p, r, al = 1) => { g.globalAlpha = al; g.fillStyle = '#03161dcc'; g.beginPath(); g.arc(p[0], p[1], r + 1.4, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); g.globalAlpha = 1; };
    if (a && G.avail(a) && a.tool?.includes(G.tool)) {
      if (guide && a.pts) G.pts().forEach(v => { const p = P(v); ring(p, 13 + pul * 5, 2.2); dot(p, 2.4); });
      if (guide && a.path) {
        const V = G.pathView(a), f = st.tr[a.id] || 0, q = V.pts.map(P);
        const k = V.cum.findIndex(c => c / V.L >= f - 1e-6), r = q.slice(Math.max(0, k)), gap = a.deep ? a.deep.gap + 1 : -1;
        g.setLineDash([9, 8]); g.lineCap = 'round';
        for (const [w, c] of [[5, '#03161db0'], [2.4, '#fff']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); r.forEach((p, i) => g[i && i + Math.max(0, k) !== gap ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); }
        g.setLineDash([]); if (r[0]) ring(r[0], 11 + pul * 4, 2.4); const e = r[r.length - 1]; if (e) dot(e, 4);
      }
      if (a.rim) {
        const B = G.w.bites(a.rim, a.n), n = st.bites[a.id]?.length || 0;
        B.forEach((b, i) => { if (i > n) dot(P(b.w), 1.8, guide ? .75 : .35); });
        if (guide && B[n]) {
          const p = P(B[n].w); ring(p, 11 + pul * 4, 2.4);
          if (n < a.n - 1) {
            const q = P(B[n + 1].w), an = Math.atan2(q[1] - p[1], q[0] - p[0]);
            g.fillStyle = '#fff'; g.save(); g.translate(p[0] + Math.cos(an) * 25, p[1] + Math.sin(an) * 25); g.rotate(an);
            g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -5); g.lineTo(-4, 5); g.fill(); g.restore();
          }
        }
      }
      if (guide && a.at && !G.hold) { const p = P(new THREE.Vector3(...a.at)); ring(p, 22 + pul * 7, 2.6); }
    }
    const tp = this.tipXY = P(G.hpT), dg = G.drag, h = G.hold || (dg?.a.deep && !dg.out && st.deep == null ? { k: 'deep', a: dg.a, g: dg.g || 0 } : null); dot(tp, 2.2, .9);
    if (G.steady) { g.lineWidth = 3; g.strokeStyle = '#ffffffb0'; g.beginPath(); g.arc(tp[0], tp[1], 17, -Math.PI / 2, -Math.PI / 2 + G.breath * 6.283); g.stroke(); }
    if (a?.adv && G.avail(a) && a.tool.includes(G.tool)) { this.#sonda(G, a, P); return; }
    if (dg?.a.dive) { this.#dive(G, dg, tp); return; }
    if (h) {
      const win = h.k === 'stitch' ? [.52, .86, 1.12] : h.k === 'deep' ? [.45, 1, 1.2] : h.k === 'crank' ? [.3, .84, 1] : h.k === 'drill' && h.a.hand && guide ? [.88, 1.0, 1.12] : null;
      const A0 = Math.PI * .8, A1 = Math.PI * 2.2, R = 38, mx = win ? win[2] : 1, an = v => A0 + (A1 - A0) * Math.min(1, v / mx);
      const arc = (x, y, w, c) => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.arc(tp[0], tp[1], R, x, y); g.stroke(); };
      g.lineCap = 'butt'; arc(A0 - .05, A1 + .05, 13, '#03161dd0');
      if (win) {
        arc(A0, an(win[0]), 7, '#ffffff40'); arc(an(win[0]), an(win[1]), 7, '#fff'); arc(an(win[1]), A1, 7, '#ff5a48');
        const t = an(h.g); g.lineWidth = 4; g.strokeStyle = h.g > win[1] ? '#ff5a48' : '#fff';
        g.beginPath(); g.moveTo(tp[0] + Math.cos(t) * 24, tp[1] + Math.sin(t) * 24); g.lineTo(tp[0] + Math.cos(t) * 50, tp[1] + Math.sin(t) * 50); g.stroke();
      } else if (h.k !== 'drill' || !h.a.hand) arc(A0, an(h.g), 7, h.tl > 1 ? '#ff5a48' : '#fff');
    }
  }

  // sonda che avanza: le due linee di mira si incrociano dove va tenuta; accanto, la scala della profondita'
  #sonda(G, a, P) {
    const g = this.g, v = a.adv, c = G.w.targets(a.pts)[0]; if (!c) return; const T = P(c), m = G.stage.cam.matrixWorld.elements, e = P(c.clone().add({ x: m[0] * v.e, y: m[1] * v.e, z: m[2] * v.e })), R = Math.max(12, Math.hypot(e[0] - T[0], e[1] - T[1])), h = G.hold?.k === 'adv' ? G.hold : null, bad = h && h.e > 1, far = Math.hypot(this.tipXY[0] - T[0], this.tipXY[1] - T[1]) > R * 6; if (far && !h) return;
    const line = (x0, y0, x1, y1, w, s) => { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }, txt = (s, x, y, al = 'center') => { g.font = '600 12px system-ui, sans-serif'; g.textAlign = al; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#03161dd8'; g.strokeText(s, x, y); g.fillStyle = '#fff'; g.fillText(s, x, y); };
    g.lineCap = 'round'; const L = R + 46; for (const [w, s] of [[4, '#03161db0'], [1.6, '#ffffffd0']]) { line(T[0] - L, T[1], T[0] - R, T[1], w, s); line(T[0] + R, T[1], T[0] + L, T[1], w, s); line(T[0], T[1] - L, T[0], T[1] - R, w, s); line(T[0], T[1] + R, T[0], T[1] + L, w, s); }
    for (const [w, s] of [[5, '#03161dcc'], [2.4, bad ? '#ff5a48' : '#fff']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.arc(T[0], T[1], R, 0, 7); g.stroke(); }
    if (v.axes) { txt(v.axes[0], T[0], T[1] - L - 11); txt(v.axes[1], T[0] - L - 8, T[1], 'right'); }
    const H = 190, x = T[0] + L + 34, y = T[1] - H / 2, f = v.from || 0, Y = d => y + H * clamp01((d - f) / (v.len - f)), d = f + (v.len - f) * (G.st.tr[a.id] || 0), bar = (a0, b0, w, s) => line(x, Y(a0), x, Y(b0), w, s); g.lineCap = 'butt';
    line(x, y - 5, x, y + H + 5, 17, '#03161dd0'); bar(f, v.win[0], 9, '#ffffff3c'); if (v.pop) bar(v.pop, v.win[0], 9, '#8fd8ff90'); bar(v.win[0], v.win[1], 9, '#fff'); bar(v.win[1], v.len, 9, '#ff5a48'); line(x - 13, Y(d), x + 13, Y(d), 7, '#03161d'); line(x - 12, Y(d), x + 12, Y(d), 3.4, bad ? '#ff5a48' : '#fff');
    for (const n of v.win) txt(`${n} ${v.unit}`, x + 18, Y(n), 'left'); if (h) txt(d.toFixed(1), x - 18, Y(d), 'right');
  }
  // punta sotto la pelle: quanto e' profonda
  #dive(G, d, tp) {
    const g = this.g, H = 84, x = tp[0] - 58, y = tp[1] - H / 2, k = Math.min(1, d.dp || 0), line = (y0, y1, w, s) => { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }; g.lineCap = 'butt';
    line(y - 5, y + H + 5, 17, '#03161dd0'); line(y, y + H * .55, 9, '#fff'); line(y + H * .55, y + H, 9, '#ff5a48'); const q = y + H * k; g.lineWidth = 7; g.strokeStyle = '#03161d'; g.beginPath(); g.moveTo(x - 13, q); g.lineTo(x + 13, q); g.stroke(); g.lineWidth = 3.4; g.strokeStyle = k > .55 ? '#ff5a48' : '#fff'; g.beginPath(); g.moveTo(x - 12, q); g.lineTo(x + 12, q); g.stroke();
    g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center'; for (const [s, yy] of [['skin', y - 15], ['ribs', y + H + 16]]) { g.lineWidth = 4; g.strokeStyle = '#03161dd8'; g.strokeText(s, x, yy); g.fillStyle = '#fff'; g.fillText(s, x, yy); }
  }

  end(r) {
    const s = r.score, proc = this.proc, T = proc.endTitles;
    $('e_t').textContent = s >= 88 ? T[0] : s >= 70 ? T[1] : s >= 50 ? T[2] : T[3];
    const crTxt = r.crisesTotal ? ` · ${r.crisesHandled}/${r.crisesTotal} emergencies resolved` : '';
    $('e_s').textContent = `${s} points out of 100, as ${r.mode === 'guida' ? 'resident' : 'chief surgeon'}${r.tech ? ` · ${r.tech}` : ''} · ${r.scenarioLabel || 'Basic'}${crTxt}${r.from ? `, starting from “${proc.PHASES[r.from]}”` : ''}.`;
    $('e_d').replaceChildren(...[
      [proc.clockMetricLabel, r.isch],
      ['Precision', r.prec + '%'],
      ['Simulated time', r.clock],
      ['Blood lost', r.blood.toLocaleString('en-US') + ' mL'],
      ['Complications', r.comp],
      ['Patients lost', r.dead],
    ].map(([k, v]) => { const d = el('div'); d.append(el('dt', k), el('dd', String(v))); return d; }));
    $('e_u').replaceChildren(...r.sut.map(([n, v]) => {
      const d = el('div'), i = el('i'), u = el('u'); u.style.width = v + '%'; if (v < 65) u.className = 'b'; i.append(u);
      d.append(el('span', n.replace(/ anastomosis$/, '')), i, el('b', v + '%')); return d;
    }));
    $('e_u').previousElementSibling.hidden = !r.sut.length;
    $('e_w').textContent = r.worst.length ? 'To review: ' + r.worst.map(low).join(', ') + '.' : 'No serious complications.'; if (r.note) $('e_w').textContent += ' ' + r.note;
    this.shareTxt = `${proc.shareVerb(r.from)}\n${proc.clockMetricLabel} ${r.isch}, precision ${r.prec}%, complications ${r.comp}, patients lost ${r.dead}.\n${s} points out of 100 as ${r.mode === 'guida' ? 'a resident' : 'chief surgeon'}.\nhttps://opusmed.app/?case=${proc.id}`;
    // record salvato nel browser e operazione consigliata: li prepara main.js a fine intervento
    $('e_r').textContent = r.saved || ''; $('e_r').hidden = !r.saved;
    $('e_n').hidden = !r.next;
    if (r.next) $('e_n').replaceChildren(el('small', 'Next'), el('b', r.next.label), el('span', r.next.why));
    $('d_end').showModal();
  }
}

// icone del tavolo, rese dai modelli
export function icons(stage, hand) {
  const r = stage.r, N = 136, out = {}, sc = new THREE.Scene(); sc.environment = stage.scene.environment; sc.environmentIntensity = .9; const L = new THREE.DirectionalLight(0xffffff, 1.6); L.position.set(-3, 6, 9); sc.add(L); const fl = v => { for (const k in hand.tools) hand.tools[k].traverse(o => { if (o.material?.un?.uFillT) o.material.un.uFillT.value = v; }); }; fl(1); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200), rt = new THREE.WebGLRenderTarget(N, N, { samples: 4, colorSpace: THREE.NoColorSpace }), px = new Uint8Array(N * N * 4), was = r.getClearAlpha(); r.setClearColor(0, 0);
  for (const k in TOOLS) {
    const g = new THREE.Group(); let c = new THREE.Vector3(0, 7.6, 0), h = 6.3, rot = -.72; if (k === 'mano') { hand.set('mano'); g.add(hand.root); hand.root.position.set(0, 0, 0); hand.root.quaternion.identity(); c.set(0, 6, 0); h = 9.5; rot = .1; } else if (k === 'divaricatore') { for (const n of ['l', 'r', 'bar', 'crank']) { const o = hand.src['retractor_' + n].clone(); o.position.x = n === 'l' ? -5 : n === 'r' ? 5 : n === 'crank' ? -6 : 0; if (n === 'crank') o.position.z = 12.4; g.add(o); } g.rotation.x = Math.PI / 2; c.set(0, -2.5, 0); h = 11.5; rot = 0; } else g.add(hand.tools[k]);
    if (/can|vent|drain/.test(k)) { c.y = 4.6; h = 5; } if (k === 'sega') { c.set(0, 6.5, 0); h = 7.6; } if (/^l(grasp|knife|sprd|hook)$/.test(k)) { c.set(0, 1.25, 0); h = 1.75; } if (k === 'piastre') { c.y = 8.6; h = 9.6; } if (k === 'trapano') { c.set(2, 13.4, 0); h = 10.8; } if (k === 'perfora') { c.set(0, 7.4, 0); h = 6.4; } if (k === 'fisio') { c.y = 9.4; h = 7.4; } if (TOOLS[k].ico) [c.y, h] = TOOLS[k].ico; const p = new THREE.Group(); p.add(g); if (k !== 'divaricatore') { p.rotation.z = rot; c.applyAxisAngle(new THREE.Vector3(0, 0, 1), rot); } sc.add(p); cam.left = cam.bottom = -h; cam.right = cam.top = h; cam.updateProjectionMatrix(); cam.position.set(c.x, c.y, 60); cam.lookAt(c.x, c.y, 0); r.setRenderTarget(rt); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, N, N, px); sc.remove(p); const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N); for (let y = 0; y < N; y++) for (let i = 0; i < N; i++) { const s = ((N - 1 - y) * N + i) * 4, d = (y * N + i) * 4; for (let q = 0; q < 3; q++) im.data[d + q] = 255 * Math.pow(px[s + q] / 255, 1 / 2.2); im.data[d + 3] = px[s + 3]; } x.putImageData(im, 0, 0); out[k] = cv; if (k === 'mano') stage.scene.add(hand.root);
  }
  fl(0); r.setRenderTarget(null); r.setClearColor(0, was); rt.dispose(); return out;
}
