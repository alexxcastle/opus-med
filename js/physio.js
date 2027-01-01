// Fisiologia simulata, monitor multiparametrico e audio di sala (multi-procedura: cardiochirurgia e chirurgia vascolare).
const G = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), to = (v, t, r, dt) => v + (t - v) * (1 - Math.exp(-r * dt));

export class Physio {
  constructor() {
    this.procId = 'heart-transplant'; this.coolTemp = 32;
    this.hr = 94; this.map = 61; this.cvp = 19; this.spo2 = 96; this.temp = 36.4; this.act = 118;
    this.ph = 0; this.t = 0; this.flow = 0; this.sys = 0; this.atr = 0; this.vf = 0; this.amp = .38;
    this.apnea = 0; this.dip = 0; this.beats = 0; this.fade = 1; this.rh = 'sick';
  }
  setProc(proc) { this.procId = proc.id; this.coolTemp = proc.coolTemp ?? 32; this.region = proc.region || null; this.hepAct = proc.heparinAct ?? 528; this.clk = proc.clock || null; this.chan = proc.chan?.kind || null; this.off = proc.id === 'cabg' && proc.technique === 'off'; this.vit = proc.vit || null; }
  reset(st, D) {
    const old = this.t, keep = {}; for (const k of ['procId', 'coolTemp', 'region', 'hepAct', 'clk', 'chan', 'off', 'vit']) keep[k] = this[k];
    Object.assign(this, new Physio());
    this.t = old; Object.assign(this, keep); const pid = this.procId, ct = this.coolTemp;
    if (D('eparina')) this.act = this.hepAct;
    if (D('protamina')) this.act = 122;
    if (D('freddo') && !D('caldo')) this.temp = ct;
    if (D('caldo')) this.temp = 37;
    if (this.region) {
      this.hr = 68; this.map = 86; this.cvp = 7; this.amp = .8; this.spo2 = 99; this.rh = 'sinus'; this.eeg = 1; this.graft = 0; this.leg = 40; this.co2 = 36;
      if (this.vit) for (const k of ['hr', 'map', 'amp', 'cvp', 'temp', 'spo2', 'leg', 'co2']) if (k in this.vit) this[k] = this.vit[k];
    } else if (this.off) {
      this.hr = 74; this.map = 78; this.cvp = 9; this.amp = .7; this.spo2 = 98; this.rh = D('side_off') ? 'sinus' : 'sick';
    } else if (pid === 'cabg') {
      this.hr = D('defib') ? 82 : D('cplegia') && !D('unclamp') ? 0 : 78;
      this.map = D('defib') ? 76 : 68;
      this.cvp = D('defib') ? 8 : 11;
      this.amp = D('defib') ? .92 : D('cplegia') && !D('unclamp') ? 0 : .52;
      if (D('unclamp') && !D('defib')) this.vf = 1;
    } else {
      if (D('espianto')) this.amp = D('defib') ? .8 : 0;
      if (D('unclamp') && !D('defib')) this.vf = 1;
      this.hr = D('inotropi') ? 112 : D('defib') ? 72 : D('espianto') ? 0 : 94;
    }
    if (st.flow) this.flow = st.flow;
  }
  // casi pediatrici: i valori vengono da proc.vit.at(D, on), qui solo il battito e l'inerzia
  #infant(dt, D, x) {
    const cr = x.crisis || {}, v = { ...this.vit, ...this.vit.at(D, k => cr[k] === 'active') }; this.rh = 'sinus'; this.fade = 1;
    this.hr = to(this.hr, v.hr, .8, dt); this.amp = to(this.amp, v.amp, 2, dt); this.vf = to(this.vf, 0, 12, dt); this.#pulse(dt, x);
    this.dip = to(this.dip, 0, .25, dt); this.map = to(this.map, v.map - this.dip, .7, dt); this.cvp = to(this.cvp, v.cvp, 1, dt); this.chatter = this.stElev = this.apnea = 0;
    this.spo2 = to(this.spo2, v.spo2, v.spo2 < 92 ? .22 : .5, dt); this.temp = to(this.temp, v.temp, .16, dt); this.act = to(this.act, D('protamina') ? 126 : D('eparina') ? this.hepAct : 118, D('protamina') ? .5 : .3, dt);
    this.leg = to(this.leg ?? 40, v.leg ?? 40, .7, dt); this.co2 = to(this.co2 ?? 36, v.co2 ?? 36, .5, dt); this.flow = 0;
  }
  #pulse(dt, x) {
    this.ph += dt * this.hr / 60; if (this.ph >= 1) { this.ph -= 1; this.beats++; x.onBeat?.(this); }
    const p = this.ph, sh = p < .16 ? 0 : p < .34 ? Math.sin((p - .16) / .18 * Math.PI / 2) : p < .58 ? Math.cos((p - .34) / .24 * Math.PI / 2) : 0; this.sys = Math.max(sh, 0) * this.amp; this.atr = G(p, .06, .05) * this.amp;
  }
  // cuore sano, niente circolazione extracorporea: pressione, riflesso vagale, sanguinamento, EEG e flusso nell'innesto
  #vascular(dt, D, x) {
    const cr = x.crisis || {}, on = k => cr[k] === 'active', brady = on('cea_brady'), treated = brady && D('cr_atro'); this.rh = 'sinus'; this.fade = 1;
    const leak = on('cea_patch_leak') || on('fp_anast_leak') || on('fp_pop_bleed');
    this.hr = to(this.hr, brady ? (treated ? 62 : 38) : leak ? 92 : D('map_up') && !D('map_norm') ? 62 : 68, brady ? 1.6 : .7, dt);
    this.amp = to(this.amp, .8, 2, dt); this.vf = to(this.vf, 0, 12, dt);
    this.ph += dt * this.hr / 60; if (this.ph >= 1) { this.ph -= 1; this.beats++; x.onBeat?.(this); }
    const p = this.ph, sh = p < .16 ? 0 : p < .34 ? Math.sin((p - .16) / .18 * Math.PI / 2) : p < .58 ? Math.cos((p - .34) / .24 * Math.PI / 2) : 0; this.sys = Math.max(sh, 0) * this.amp; this.atr = G(p, .06, .05) * this.amp;
    let m = D('map_up') && !D('map_norm') ? 105 : 86; if (D('cr_map') && !D('map_norm')) m = 115; if (brady) m = treated ? 78 : 50;
    if (on('cea_patch_leak')) m = D('cr_press') ? 70 : 92; if (on('fp_anast_leak')) m = D('cr_fp_clamp') ? 80 : 66; if (on('fp_pop_bleed')) m = D('cr_pv_press') ? 80 : 70;
    this.dip = to(this.dip, 0, .25, dt); this.map = to(this.map, m - this.dip, brady ? .9 : .6, dt); this.cvp = to(this.cvp, leak ? 4 : 7, 1, dt);
    this.chatter = this.stElev = this.apnea = 0; this.spo2 = to(this.spo2, 99, .5, dt); this.temp = to(this.temp, 36.4, .16, dt);
    this.act = to(this.act, D('protamina') ? 126 : D('eparina') ? this.hepAct : 118, D('protamina') ? .5 : .3, dt); this.flow = 0;
    // EEG: 1 = simmetrico; cala se l'emisfero non tollera il clamp. Innesto: mL/min a declampaggio avvenuto
    this.eeg = to(this.eeg ?? 1, on('cea_eeg_drop') ? (D('cr_shunt') ? 1 : D('cr_map') ? .55 : .4) : 1, .9, dt);
    this.graft = to(this.graft ?? 0, !D('unclamp') ? 0 : on('fp_twist') ? 18 : on('fp_valve') ? 45 : on('fp_anast_leak') ? (D('cr_fp_clamp') ? 0 : 60) : 140, 1.2, dt);
  }
  step(dt, D, x) {
    if (this.region) { this.t += dt; this.vit ? this.#infant(dt, D, x) : this.#vascular(dt, D, x); return; }
    this.t += dt; const cpb = x.flow > .05, isCabg = this.procId === 'cabg';
    let rh;
    if (this.off) rh = D('side_off') ? 'sinus' : 'sick';
    else if (isCabg) {
      rh = D('defib') ? 'sinus' : D('unclamp') ? 'vf' : D('cplegia') ? 'none' : D('clamp') ? 'spegne' : 'sick';
    } else {
      const bent = D('espianto');
      rh = !bent ? (D('clamp') ? 'spegne' : 'sick') : !D('unclamp') ? 'none' : !D('defib') ? 'vf' : 'sinus';
    }
    this.rh = rh;
    const hrT = isCabg
      ? (rh === 'sick' ? (cpb ? 72 : 78) : rh === 'spegne' ? 38 : rh === 'sinus' ? 82 : 0)
      : (rh === 'sick' ? (cpb ? 88 : 94) : rh === 'spegne' ? 42 : rh === 'sinus' ? (D('inotropi') ? 112 : 72) : 0);
    this.hr = to(this.hr, hrT, rh === 'none' ? 3 : 1.2, dt);
    this.fade = rh === 'spegne' ? Math.max(0, this.fade - dt / 14) : 1;
    const ampT = isCabg
      ? (rh === 'sick' ? .52 : rh === 'spegne' ? .35 * this.fade : rh === 'sinus' ? .95 : 0)
      : (rh === 'sick' ? .38 : rh === 'spegne' ? .3 * this.fade : rh === 'sinus' ? (D('inotropi') ? 1 : .72) : 0);
    this.amp = to(this.amp, ampT, 2, dt);
    this.vf = to(this.vf, rh === 'vf' ? 1 : 0, rh === 'vf' ? .8 : 12, dt);
    if (this.hr > 8 && rh !== 'none' && rh !== 'vf' && (rh !== 'spegne' || this.fade > .02)) {
      this.ph += dt * this.hr / 60;
      if (this.ph >= 1) { this.ph -= 1; this.beats++; x.onBeat?.(this); }
    }
    const p = this.ph, sh = p < .16 ? 0 : p < .34 ? Math.sin((p - .16) / .18 * Math.PI / 2) : p < .58 ? Math.cos((p - .34) / .24 * Math.PI / 2) : 0;
    this.sys = Math.max(sh, 0) * this.amp; this.atr = G(p, .06, .05) * this.amp;
    const own = 1 - x.flow / 5;
    const cr = x.crisis || {};
    let mapT = cpb && !x.wean ? 64 : rh === 'sick' ? (isCabg ? 68 : 61) : rh === 'sinus' ? 64 + 17 * own - x.over * 45 : rh === 'spegne' ? 20 : 5;
    // cuore battente: la pressione dipende dalla posizione del cuore e dall'anestesista
    if (this.off) {
      mapT = D('side_off') ? 82 : D('bp_low') ? 66 : D('press_up') ? 84 : 78;
      if (cr.op_collapse === 'active') mapT = D('cr_op_press') ? 72 : D('cr_op_down') ? 56 : 45;
      else if (cr.op_isch === 'active') mapT = D('cr_op_map') ? 86 : 68;
      else if (cr.op_leak === 'active') mapT = D('cr_op_low') ? 60 : 74;
    }
    if (cr.dissection === 'active') mapT = x.aoHalted ? 58 : 36;
    else if (cr.suckdown === 'active') mapT = Math.min(mapT, 47);
    else if (cr.leak === 'active') mapT = x.hypo ? 45 : Math.min(mapT, 54);
    else if (cr.tee_air === 'active' && isCabg) mapT = x.rcaFlush ? 86 : Math.min(mapT, 55);
    else if (cr.tee_rv === 'active') mapT = Math.min(mapT, 50);
    this.dip = to(this.dip, 0, .25, dt); this.map = to(this.map, mapT - this.dip, 1.4, dt);
    let cvT = cpb && !x.wean ? (D('lacci') && !D('lacci_off') ? 2 : 5) : rh === 'sinus' ? 8 + x.over * 40 : (isCabg ? 11 : 19);
    if (cr.suckdown === 'active') cvT = -4;
    else if (cr.tee_rv === 'active' || (cr.tee_air === 'active' && isCabg)) cvT = 17;
    if (this.off) cvT = cr.op_collapse === 'active' ? 18 : 9;
    this.cvp = to(this.cvp, cvT, 1.8, dt);
    this.chatter = cr.suckdown === 'active' ? 1 : 0;
    this.stElev = isCabg && (cr.tee_air === 'active' || cr.tee_rv === 'active' || cr.op_isch === 'active') ? 1 : 0;
    const ap = !x.vent && !cpb; this.apnea = ap ? this.apnea + dt : 0;
    this.spo2 = to(this.spo2, ap && this.apnea > 9 ? 70 : cpb || x.vent ? (D('ino') || cpb ? 99 : 97) : 95, ap ? .05 : .5, dt);
    this.temp = to(this.temp, D('caldo') ? 37 : D('freddo') ? this.coolTemp : 36.4, .16, dt);
    this.act = to(this.act, D('protamina') ? 122 : D('eparina') ? this.hepAct : 118, D('protamina') ? .5 : .34, dt);
    this.flow = x.flow;
  }
  ecg(p) {
    const r = this.rh;
    if (r === 'none' || (r === 'spegne' && this.fade < .02)) return .015 * Math.sin(this.t * 3);
    if (r === 'vf') { const t = this.t; return .34 * Math.sin(t * 31 + 2 * Math.sin(t * 3.1)) * (.6 + .4 * Math.sin(t * 2.3)) + .2 * Math.sin(t * 47 + Math.sin(t * 5)); }
    const k = r === 'spegne' ? this.fade : 1, w = r === 'sinus' ? 1 : (this.procId === 'cabg' ? 1.25 : 1.9);
    // In CABG: subtle ST depression pre-revascularization, or acute ST-segment elevation during RCA air embolism / LIMA spasm!
    const stShift = this.stElev ? .22 * G(p, .25, .055) : (this.procId === 'cabg' && r === 'sick' ? -.11 * G(p, .26, .04) : 0);
    return k * (.13 * G(p, .05, .022) - .12 * G(p, .135, .008 * w) + (r === 'sinus' ? 1 : .72) * G(p, .155, .0095 * w) - .24 * G(p, .178, .010 * w) + stShift + (r === 'sinus' ? .27 : -.18) * G(p, .40, .045));
  }
  art(p) { const pul = this.amp * (1 - .92 * this.flow / 5), q = (p + .82) % 1; const s = q < .16 ? Math.sin(q / .16 * Math.PI / 2) : Math.exp(-(q - .16) * 2.6) + .16 * G(q, .36, .035); const jit = this.chatter ? Math.sin(this.t * 37) * 5.5 : 0; return this.map + (s - .52) * 62 * pul + (this.flow > .1 ? Math.sin(this.t * 14) * 1.3 : 0) + jit; }
  // terzo canale: PVC nei casi cardiaci, EEG nella carotide, flusso Doppler nell'innesto per la gamba (0..1)
  third(p, i, cvJit) {
    if (this.chan === 'eeg') { const t = this.t + i * .016, k = this.eeg ?? 1, f = .45 + .55 * k; return .5 + k * (.13 * Math.sin(t * 58 * f + 2 * Math.sin(t * 2.7)) + .10 * Math.sin(t * 37 * f + Math.sin(t * 1.3) * 3)) + (1 - k) * .26 * Math.sin(t * 9) + .07 * Math.sin(t * 13); }
    if (this.chan === 'flow') { const g = Math.min(1, (this.graft || 0) / 140), q = (p + .80) % 1; return .10 + g * (.72 * Math.exp(-((q - .12) ** 2) / .005) - .10 * Math.exp(-((q - .33) ** 2) / .003) + .16 * Math.exp(-((q - .5) ** 2) / .02)); }
    if (this.chan === 'leg') { const g = Math.max(.15, Math.min(1, ((this.leg || 0) - 18) / 34)), q = (p + .74) % 1; return .12 + (this.leg || 0) / 130 + .38 * g * (q < .2 ? Math.sin(q / .2 * Math.PI / 2) : Math.exp(-(q - .2) * 3.2)); }
    if (this.chan === 'co2') { const q = ((this.t + i * .016) * .5) % 1, k = (this.co2 || 0) / 55; return .06 + k * (q < .06 ? q / .06 * .85 : q < .5 ? .85 + .15 * (q - .06) / .44 : q < .56 ? 1 - (q - .5) / .06 : 0); }
    return (this.cvp + cvJit + (this.rh === 'none' ? 0 : 1.6 * Math.sin(p * 6.28) + 1.1 * Math.sin(p * 12.6))) / 30;
  }
  get sbp() { return Math.round(this.map + 34 * this.amp * (1 - this.flow / 5)); }
  get dbp() { return Math.round(this.map - 18 * this.amp * (1 - this.flow / 5)); }
}

export class Monitor {
  constructor(cv) { this.c = cv; this.g = cv.getContext('2d'); this.x = 0; this.last = {}; this.size(); }
  size() { const r = this.c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); this.w = r.width || 220; this.h = r.height || 132; this.c.width = this.w * d; this.c.height = this.h * d; this.g.setTransform(d, 0, 0, d, 0, 0); this.x = 0; this.g.clearRect(0, 0, this.w, this.h); this.last = {}; }
  draw(ph, dt) { const g = this.g, n = Math.max(1, Math.round(dt * 62)), H = this.h / 3; for (let i = 0; i < n; i++) { const nx = this.x + 1; if (nx > this.w) { this.x = 0; this.last = {}; continue; } g.clearRect(nx, 0, 9, this.h);
      const p = ((ph.ph - (n - 1 - i) / n * dt * ph.hr / 60) % 1 + 1) % 1, cvJit = ph.chatter ? Math.sin(ph.t * 44 + i) * 3.8 : 0, Y = { e: ['#4be384', H * .72 - ph.ecg(p) * H * .62], a: ['#ff6253', H * 2 - 4 - clamp((ph.art(p) - 0) / 125, 0, 1) * (H - 6)], v: ['#5cc4ff', H * 3 - 5 - clamp(ph.third(p, i - n + 1, cvJit), 0, 1) * (H - 8)] };
      for (const k in Y) { const [c, y] = Y[k]; if (this.last[k] !== undefined) { g.strokeStyle = c; g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(this.x, this.last[k]); g.lineTo(nx, y); g.stroke(); } this.last[k] = y; } this.x = nx; } }
}

export class Sound {
  start() { if (this.a) { this.a.resume?.(); return; } try { const A = this.a = new (window.AudioContext || window.webkitAudioContext)(); this.m = A.createGain(); this.m.gain.value = .5; this.m.connect(A.destination); const b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .04 * (Math.random() * 2 - 1)) / 1.02; d[i] = Math.random() * 2 - 1; } this.nb = b;
      this.room = this.noise(220, .5, .02); this.pump = this.osc('sine', 46, 0); this.tool = {}; this.tool.sega = this.saw(); this.tool.bovie = this.osc('square', 420, 0, 900); this.tool.aspira = this.noise(1500, .8, 0); this.tool.bipolare = this.noise(5200, 1.4, 0); this.tool.perfora = this.saw(1.9); this.tool.trapano = this.noise(760, 1.1, 0); } catch { this.a = null; } }
  mute(v) { this.off = v; if (this.m) this.m.gain.value = v ? 0 : .5; }
  noise(f, q, v) { const A = this.a, s = A.createBufferSource(); s.buffer = this.nb; s.loop = true; const b = A.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const g = A.createGain(); g.gain.value = v; s.connect(b).connect(g).connect(this.m); s.start(); return g.gain; }
  osc(t, f, v, lp) { const A = this.a, o = A.createOscillator(); o.type = t; o.frequency.value = f; const g = A.createGain(); g.gain.value = v; if (lp) { const b = A.createBiquadFilter(); b.frequency.value = lp; o.connect(b).connect(g); } else o.connect(g); g.connect(this.m); o.start(); return g.gain; }
  saw(m = 1) { const A = this.a, g = A.createGain(); g.gain.value = 0; g.connect(this.m); for (const [t, f] of [['sawtooth', 118], ['square', 236], ['sawtooth', 121]]) { const o = A.createOscillator(); o.type = t; o.frequency.value = f * m; if (m !== 1) (this.drl ??= []).push([o, f * m]); const b = A.createBiquadFilter(); b.frequency.value = 1700; const k = A.createGain(); k.gain.value = .3; o.connect(b).connect(k).connect(g); o.start(); } const s = A.createBufferSource(); s.buffer = this.nb; s.loop = true; const b = A.createBiquadFilter(); b.type = 'highpass'; b.frequency.value = 2400; const k = A.createGain(); k.gain.value = .25; s.connect(b).connect(k).connect(g); s.start(); return g.gain; }
  run(tool, on) { if (!this.a) return; const V = { sega: .16, bovie: .035, aspira: .10, bipolare: .05, perfora: .10, trapano: .10 }; for (const k in this.tool) this.tool[k].setTargetAtTime(k === tool && on ? V[k] : 0, this.a.currentTime, .04); }
  pitch(k) { if (this.a) for (const [o, f] of this.drl || []) o.frequency.setTargetAtTime(f * k, this.a.currentTime, .12); }
  pumpOn(v) { this.pump?.setTargetAtTime(v ? .09 : 0, this.a.currentTime, .8); }
  tone(f, d, v, type = 'sine', to) { if (!this.a) return; const A = this.a, o = A.createOscillator(), g = A.createGain(), t = A.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(g).connect(this.m); o.start(t); o.stop(t + d + .05); }
  hit(f, d, v) { if (!this.a) return; const A = this.a, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(), t = A.currentTime; s.buffer = this.nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = .8; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + d); s.connect(b).connect(g).connect(this.m); s.start(t, Math.random()); s.stop(t + d); }
  thump(v = .5) { if (!this.a) return; this.tone(64, .20, v, 'sine', 34); this.hit(90, .10, v * .5); setTimeout(() => this.tone(80, .13, v * .55, 'sine', 42), 250); }
  beep(sp) { this.tone(620 + (sp - 85) * 22, .11, .10); } ok() { this.tone(740, .12, .05); setTimeout(() => this.tone(1110, .16, .05), 80); } bad() { this.tone(210, .35, .12, 'square', 130); } click() { this.hit(3200, .05, .25); } snip() { this.hit(4200, .06, .18); } clack() { this.hit(1500, .09, .5); this.tone(2100, .12, .04, 'triangle'); } shock() { this.hit(180, .28, 1.4); this.tone(90, .25, .4, 'square', 40); }
  flat(on) { if (!this.a) return; this.fl ??= this.osc('sine', 610, 0); this.fl.setTargetAtTime(on ? .05 : 0, this.a.currentTime, .05); }
  alarm() { if (!this.a) return; this.tone(880, .14, .11, 'triangle'); setTimeout(() => this.tone(660, .16, .11, 'triangle'), 170); setTimeout(() => this.tone(880, .18, .12, 'triangle'), 360); }
  chatter() { if (!this.a) return; this.hit(240, .06, .16); setTimeout(() => this.hit(190, .05, .14), 85); }
}
