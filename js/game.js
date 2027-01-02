// Motore multi-procedura: stato, prerequisiti, conseguenze, interazioni. Nessun DOM qui.
import * as THREE from 'three';
import { CASES, resolveTechnique } from './procedures/index.js';
import { TOOLS, TB } from './tools.js';
import { CAMS, WIDE } from './scene.js';
import { DEFAULT_SCENARIO, normalizeScenario, rollScenario, scenarioSummary } from './scenarios.js';
const V3 = THREE.Vector3, { clamp, lerp, smoothstep } = THREE.MathUtils;

const fresh = (mode, proc, scenario = null, startPhase = 0) => {
  const sc = normalizeScenario(scenario || DEFAULT_SCENARIO());
  const rolled = rollScenario(sc, proc, startPhase);
  return {
    caseId: proc.id,
    mode,
    tech: proc.technique,
    scenario: sc,
    done: {},
    part: {},
    tr: {},
    bites: {},
    qs: {},
    crank: 0,
    pool: 0,
    blood: 0,
    err: [],
    helps: 0,
    isch: 0,
    clock: 0,
    perf: 0,
    flow: 0,
    vent: 1,
    pfo: rolled.pfo,
    crisesArmed: rolled.armed,
    crises: {},
    crisesLog: [],
    real: 0,
  };
};

// esiti letali senza emorragia nel campo
const DRY = new Set(['aria', 'act']);

export class Game {
  constructor(o) {
    Object.assign(this, o);
    this.proc = o.proc || CASES[0];
    this.byId = Object.fromEntries(this.proc.ACTIONS.map(a => [a.id, a]));
    this.st = fresh('guida', this.proc);
    this.tool = 'mano';
    this.run = false;
    this.ptr = { x: 0, y: 0, down: false, touch: false };
    this.tip = new V3(4, 3, 6);
    this.hp = new V3(9, 7, 11);
    this.cam = { p: new V3(...CAMS.title[0]), l: new V3(...CAMS.title[1]), zoom: 1, px: 0, pz: 0 };
    this.camK = 'title';
    this.g = 0;
    this.t = 0;
    this.x = { flow: 0, vent: 1, over: 0, wean: false, onBeat: p => this.beat(p) };
    this.ray = new THREE.Raycaster();
    this.breath = 1;
    this.sayT = {};
    this.setProc(this.proc);
  }

  setProc(proc) {
    this.proc = proc;
    this.byId = Object.fromEntries(proc.ACTIONS.map(a => [a.id, a]));
    this.ph?.setProc?.(proc);
    this.w?.setProc?.(proc);
    this.ui?.setProc?.(proc);
  }

  inView(v, c) {
    return !!c && this.proc.VIEWS.some(([k, , ...b]) => k === v && (c === k || b.includes(c)));
  }

  D = id => id in this.st.done;
  live(a) {
    if (this.D(a.id)) return false;
    if (!a.iff) return true;
    if (a.iff === 'hasPFO') return !!this.st.pfo;
    if (a.when && !a.when(this.st)) return false;
    if (a.iff.startsWith('crisis:')) return this.st.crises?.[a.iff.slice(7)] === 'active';
    if (a.iff.startsWith('done:')) return this.D(a.iff.slice(5));
    return true;
  }
  activeCrisis() {
    const cr = this.st?.crises; if (!cr) return null;
    for (const k in cr) if (cr[k] === 'active') return k;
    return null;
  }
  // complicanze dichiarate in proc.CRISES: scattano dopo il gesto `on`, una alla volta
  pending(id) {
    const C = this.proc.CRISES, st = this.st; if (!C || this.activeCrisis()) return null;
    for (const k in C) {
      if (st.crises[k] || (id ? C[k].on !== id : !this.D(C[k].on))) continue;
      const poor = st.scenario?.preset === 'advanced' && C[k].poor?.some(a => (st.done[a] ?? 1) < .78);
      if (st.crisesArmed?.[k] || poor) return k;
    }
    return null;
  }
  // chiave di errore se si tira dritto ignorando la complicanza in corso
  ignored(a) {
    if (a.crisis || !this.proc.CRISES) return null;
    const k = this.activeCrisis(); return k && this.proc.CRISES[k]?.block?.(a.id, this.D, this.proc.technique) || null;
  }
  missing(a) { for (const r of a.req || []) { const [id, f] = Array.isArray(r) ? r : [r]; if (!this.D(id)) return { id, f }; } return null; }
  avail(a) { return this.live(a) && !this.missing(a) && (!a.bench || this.st.bench) && (a.bench || a.type === 'request' || a.type === 'wean' || !this.st.bench); }
  next() {
    const cr = this.proc.ACTIONS.find(a => a.crisis && this.live(a) && !this.missing(a));
    if (cr) return cr;
    return this.proc.ACTIONS.find(a => !a.crisis && this.live(a) && !this.missing(a));
  }

  // --- avvio, salvataggio
  start(mode, phase = 0, saved, scenario = null) {
    const tech = saved ? saved.tech : normalizeScenario(scenario).tech[this.proc.id];
    if (this.proc.techniques) this.setProc(resolveTechnique(this.proc, tech));
    const proc = this.proc;
    this.w.enter(proc);
    const st = this.st = saved || fresh(mode, proc, scenario, phase);
    st.caseId = proc.id;
    st.scenario = normalizeScenario(st.scenario);
    st.crises ??= {};
    st.crisesArmed ??= {};
    st.crisesLog ??= [];
    if (!saved && phase) {
      for (const a of proc.ACTIONS) {
        if (!a.crisis && a.ph < phase && (!a.iff || (a.iff === 'hasPFO' && st.pfo))) {
          st.done[a.id] = .85;
          st.clock += a.min || 0;
          if (a.type === 'suture') st.bites[a.id] = Array(a.n).fill(.85);
        }
      }
      proc.initFromPhase(st, phase);
      st.from = phase;
    }
    if (!saved && !phase && proc.clock?.start) st.isch = proc.clock.start;   // cronometro che parte con minuti gia' trascorsi
    this.x.flow = st.flow; this.x.vent = st.vent; this.x.over = 0; this.x.wean = false;
    this.x.crisis = st.crises;
    this.x.hypo = !!this.D('cr_hypo') && st.crises.leak === 'active';
    this.x.rcaFlush = !!this.D('cr_rca_map') && st.crises.tee_air === 'active';
    this.x.aoHalted = !!this.D('cr_ao_halt');
    this.dead = false; this.run = true; this.drag = this.hold = null; this.lapse = 0; this.leakJetT = 0; this.chatT = 0;
    this.ph.reset?.(st, this.D); this.w.sickOff.set(0, 0, 0);
    this.over_ = false; this.cp = null; this.lens = 0; this.use = {}; this.gl = undefined; this.view = null; this.lastPhase = -1;
    this.refresh(true); this.w.snap(); this.save();
    this.setTool(this.nxt?.tool?.[0] && st.mode === 'guida' ? this.nxt.tool[0] : 'mano');
    this.ui.begin(this);
  }

  save() { this.cp = JSON.stringify(this.st); this.persist?.(this.cp); }
  retry() {
    const e = this.st.err, h = this.st.helps, r = this.st.real, b = this.st.blood;
    const s = JSON.parse(this.cp); s.err = e; s.helps = h; s.real = r; s.blood = b;
    this.start(s.mode, 0, s);
  }

  refresh() {
    const st = this.st, proc = this.proc, ACTIONS = proc.ACTIONS, PHASES = proc.PHASES;
    const n = this.nxt = this.next();
    this.phase = n ? n.ph : PHASES.length - 1;
    const ben = proc.hasBench && this.D('espianto') && !this.D('cuffia');
    st.bench = ben && (st.benchU ?? this.D('emostasi'));
    this.benchOk = ben;
    if (this.phase !== this.lastPhase) {
      if (this.lastPhase >= 0 && this.run) this.ui.phase(PHASES[this.phase], this.phase);
      this.lastPhase = this.phase;
    }
    let f = st.mode === 'guida' || this.helpId === n?.id ? n : null;
    const mine = a => a.tool?.includes(this.tool) && this.avail(a);
    const urge = proc.CRISES && ACTIONS.find(a => a.crisis && mine(a));   // casi vascolari: il soccorso ha la precedenza anche per il primario
    if (!f || !f.tool || !this.avail(f)) {
      f = urge || (this.view ? ACTIONS.find(a => mine(a) && this.inView(this.view, a.cam)) : ACTIONS.find(mine)) || (st.mode === 'guida' ? n : null);
    }
    if (f && f.bench && !st.bench) f = null;
    this.focus = f;
    const baseTray = proc.TRAY[st.bench ? 3 : Math.min(this.phase, proc.TRAY.length - 1)] || proc.TRAY[0];
    const tr = new Set(baseTray);
    ACTIONS.forEach(a => a.tool && ((this.avail(a) && a.ph <= this.phase + 1) || (a.crisis && this.live(a))) && tr.add(a.tool[0]));
    tr.add('mano');
    this.tray = Object.keys(TOOLS).filter(k => tr.has(k));
    if (!this.tray.includes(this.tool)) this.tray.push(this.tool);

    // cams: un'inquadratura per ogni punto da toccare, quando i punti sono in ferite lontane fra loro
    const fc = f?.cams?.[f.cams.findIndex((_, i) => !st.part[f.id]?.[i])] || f?.cam, ck = st.bench ? 'bench' : fc || (proc.homeCam ? proc.homeCam(this.D, this.phase) : f?.type === 'request' || !f
      ? (this.D('divarica') && !this.D('chiudi') ? (proc.hasBench && this.D('espianto') && !this.D('cuffia') ? 'well' : 'main') : 'chest')
      : 'main');
    const vw = this.view && !st.bench ? (f && this.inView(this.view, fc) ? fc : this.view) : ck;
    this.camW = proc.VIEWS.find(([k]) => this.inView(k, vw))?.[0];
    if (vw !== this.camK) { this.camK = vw; this.cam.px = this.cam.pz = 0; this.zoomTo(Math.min(this.cam.zoom, 1.35)); }
    if (this.w.reg?.aim?.(vw)) { this.camSnap = true; this.stage.fin.uniforms.uDark.value = .9; }   // distretti con piu' campi lontani: si cambia campo con uno stacco
    this.w.tool = this.tool;
    this.w.sync(st, f?.id);
    if (this.w.crankAt && this.byId.divarica) this.byId.divarica.at = this.w.crankAt;
    this.ui.update(this);
  }

  look(v) { this.view = v; this.refresh(); }
  get wide() { return WIDE[this.proc.region] || 'chest_all'; }
  // zoom = moltiplicatore della distanza: indietro si arriva a vedere tutto il paziente (nella veduta laparoscopica la pelle non c'e')
  zoomTo(z) { const d = k => Math.hypot(...CAMS[k][0].map((v, i) => v - CAMS[k][1][i])); this.cam.zoom = clamp(z, .55, this.w.reg?.scope || this.w.reg?.tight || !CAMS[this.camK] ? 1.35 : Math.max(Math.min(1.35, 240 / d(this.camK)), d(this.wide) / d(this.camK))); }
  // apertura: prima il paziente intero, poi la camera scende sul campo
  opening() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; this.camK = this.wide; this.cam.zoom = 1; this.camSnap = true; this.#camera(0); this.introT = 3.4; this.camK = null; this.refresh(); }
  setTool(k) { if (this.hold || this.drag) return; if (k !== this.tool) this.view = null; this.tool = k; this.hand.set(k); this.snd.click(); this.refresh(); }

  // --- esiti
  fail(key, a, msg) {
    const f = this.proc.FAIL[key]; if (!f) return;
    const now = this.t; if (this.lastFail === key && now - this.failT < 2.5) return;
    this.lastFail = key; this.failT = now; const st = this.st;
    this.hold = null; this.cur = null; this.ptr.down = false; this.snd.bad();
    st.err.push({ k: key, id: a?.id, sev: f.sev, t: f.t });
    if (f.bl) {
      st.blood += f.bl; st.pool = Math.min(.8, st.pool + f.bl / 900);
      this.w.jet(this.tip.clone(), new V3((Math.random() - .5) * 9, 13 + f.bl / 40, 5), 150, .5 + f.bl / 420, 2.2, .12);
      if (f.bl >= 250) this.lens = Math.max(this.lens || 0, .35);
    }
    if (f.sev === 3) {
      // f.out: esito grave ma non mortale e senza emorragia (ictus, arto perso)
      this.dead = true; this.run = false; if (!f.out) st.blood += 900;
      if (this.w.isOpen && !f.out) {
        st.pool = .95; this.w.sync(st, this.focus?.id); const p = this.tip.clone();
        if (!DRY.has(key)) {
          this.w.jet(p, new V3(7, 34, 10), 420, 3.6, 1.5, .055, 1.9);
          this.w.jet(p, new V3(-10, 24, 5), 220, 3.4, 1.5, .12, 1.5);
          for (let i = 1; i < 9; i++) setTimeout(() => this.w.ooze(p, 2.2, .16, 16), i * 260);
          this.lens = 1;
        }
      }
      this.dark = 1; if (!f.out) this.snd.flat(true); setTimeout(() => this.snd.flat(false), 2600);
    }
    this.ui.fail(f, a, msg || f.m);
    if (f.sev < 3) { const c = JSON.parse(this.cp || '{}'); c.err = st.err; c.blood = st.blood; if (this.cp) this.cp = JSON.stringify(c); }
  }

  triggerCrisis(key) {
    const st = this.st;
    if (st.crises[key]) return;
    st.crises[key] = 'active';
    st.crisesLog.push({ k: key, resolved: false });
    this.snd.alarm?.();
    const C = this.proc.CRISES?.[key];
    if (C) {
      const at = this.w.targets(C.jet || C.ooze || '')[0];
      if (at && C.jet) { this.w.jet(at.clone(), new V3(4, 18, 6), 200, 1.1, 1.8, .08); this.w.ooze(at, 1.1, .13, 12); }
      if (at && C.ooze) this.w.ooze(at, 1.3, .2, 26);
      if (C.bl) { st.blood += C.bl; st.pool = Math.min(.75, st.pool + (C.pool || 0)); this.w.tg.pool = st.pool; }
      for (const [w, t] of C.say) this.ui.say(w, t);
      this.ui.banner('', ...C.ban);
      return;
    }
    if (key === 'dissection') {
      const p = this.w.targets('canAo')[0];
      if (p) {
        this.w.jet(p.clone(), new V3(5, 21, 6), 240, 1.5, 1.4, .08);
        this.w.ooze(p.clone(), 1.6, .16, 18);
      }
      st.blood += 180; st.pool = Math.min(.75, st.pool + .26); this.lens = Math.max(this.lens || 0, .32);
      this.ui.say('Perfusion', 'High arterial line pressure — over 350 mmHg! Hematoma expanding around the aortic cannula!');
      this.ui.say('Anesthesia', 'TEE shows an intimal flap propagating up the ascending aorta — acute iatrogenic Type A dissection!');
      this.ui.banner('', 'Iatrogenic aortic dissection', 'The wall split at the cannulation site. Move the arterial line to the femoral or axillary artery, then repair the tear.', 7200);
    } else if (key === 'suckdown') {
      st.flow = 3.4; this.x.flow = 3.4;
      this.snd.chatter?.();
      this.ui.say('Perfusion', 'Venous chatter! Line is sucking down — negative venous pressure, flow dropping to 3.4 L/min. Need volume and check the venous cannula!');
      this.ui.banner('', 'Venous suck-down & cannula chatter', 'Add volume via Perfusion and reposition the venous cannula by hand to restore 5.0 L/min flow.', 6800);
    } else if (key === 'leak') {
      const isCabg = this.proc.id === 'cabg';
      const tk = isCabg ? 'aorto' : 'root';
      const p = this.w.targets(tk)[0];
      if (p) {
        this.w.jet(p.clone(), new V3(4, 18, 6), 220, 1.2, 1.8, .09);
        this.w.ooze(p.clone(), 1.3, .14, 14);
      }
      st.blood += 140; st.pool = Math.min(.75, st.pool + .22);
      if (isCabg) {
        this.ui.say('First assistant', 'Active pulsatile jet from the proximal SVG–aortic hood! Have Perfusion turn the flow down and place a 6-0 stitch.');
        this.ui.banner('', 'Proximal SVG anastomotic leak', 'Bleeding where the vein joins the aorta. Have Perfusion turn the flow down, then place one 6-0 stitch.', 7000);
      } else {
        this.ui.say('First assistant', 'Active pulsatile jet from the aortic suture line! Have Perfusion turn the flow down and place an extra stitch.');
        this.ui.banner('', 'Active anastomotic leak', 'Bleeding from the aortic anastomosis. Have Perfusion turn the flow down, then place an extra stitch.', 7000);
      }
    } else if (key === 'tee_air') {
      if (this.proc.id === 'cabg') {
        this.ui.say('Anesthesia', 'TEE alert: New inferior wall and RV hypokinesia with ST elevation — classic right coronary (RCA) air embolism from the aortic root!');
        this.ui.banner('', 'TEE alert: Right coronary air embolism', 'Have Perfusion raise the pressure, vent the aortic root, then confirm recovery on a repeat echo.', 7000);
      } else {
        this.ui.say('Anesthesia', 'Hold weaning! TEE shows a mobile air pocket trapped at the LV apex and aortic root — high risk of coronary or cerebral air embolism.');
        this.ui.banner('', 'TEE alert: Retained LV air', 'Re-vent the aortic root to clear residual air bubbles, then confirm clearance on repeat TEE.', 6800);
      }
    } else if (key === 'tee_rv') {
      if (this.proc.id === 'cabg') {
        this.ui.say('Anesthesia', 'TEE alert: New anterior wall hypokinesia with ST elevation — suspect acute LIMA arterial graft spasm!');
        this.ui.banner('', 'TEE alert: LIMA graft spasm', 'Have Anesthesia give nitroglycerin and papaverine, then check the front wall on a repeat echo.', 7000);
      } else {
        this.ui.say('Anesthesia', 'TEE alert: Right ventricle is severely dilated with poor excursion and severe tricuspid regurgitation. Standard support won’t carry it off pump.');
        this.ui.banner('', 'TEE alert: Acute RV failure', 'Start targeted inodilator support (Milrinone + Epinephrine) via Anesthesia and repeat TEE before weaning.', 6800);
      }
    }
  }

  resolveCrisis(key, msgWho, msgText) {
    const st = this.st;
    if (st.crises[key] !== 'active') return;
    st.crises[key] = 'resolved';
    const item = st.crisesLog.find(e => e.k === key);
    if (item) item.resolved = true;
    this.snd.ok();
    if (msgWho && msgText) this.ui.say(msgWho, msgText);
    this.ui.banner('warn', 'Complication controlled', msgText || '', 4400);
  }

  block(a) {
    const m = this.missing(a); if (!m) return false;
    if (m.f) {
      if (a.type !== 'request' && a.type !== 'wean' && a.ph >= 1 && this.proc.exposed !== null && !this.D(this.proc.exposed || 'pericardio')) { this.note('The field isn’t exposed yet.'); return true; }
      this.fail(m.f, a);
    } else this.note(`First: ${low(this.byId[m.id].t)}.`);
    return true;
  }

  note(t) { if (this.lastNote === t && this.t - this.noteT < 1.6) return; this.lastNote = t; this.noteT = this.t; this.ui.say('First assistant', t); }

  complete(a, q) {
    const st = this.st, proc = this.proc;
    st.done[a.id] = clamp(q, 0, 1); st.clock += a.min || 0; { const ck = this.proc.clock; if (ck?.slow && this.D(ck.from) && a.id !== ck.from && (a.id === ck.to || !this.D(ck.to))) st.isch += a.min || 0; }   // tempo operatorio: conta i minuti dei passi delete st.tr[a.id];
    this.cur = this.hold = null; this.helpId = this.view = null; this.snd.ok(); const id = a.id;

    if (proc.region) this.#vascular(a, q); else {
    if (id === 'organo') st.isch = 138;
    if (id === 'espianto') {
      st.isch = Math.max(st.isch, 152);
      if (this.w.sickOff.lengthSq() > 1) this.w.carry = { o: this.w.sickOff.clone(), t: 0 };
      this.w.sickOff.set(0, 0, 0);
      this.ui.say('Nurse', 'The heart is in the room. It’s on ice, on the back table.');
    }
    if (id === 'cec') { st.flow = 5; st.vent = 0; this.snd.pumpOn(1); }
    if (id === 'vent_off') st.vent = 0;
    if (id === 'vent_on' || id === 'vent_on2') st.vent = 1;
    if (id === 'clamp' || id === 'unclamp') this.snd.clack();
    if (id === 'lima_harv') this.ui.say('First assistant', 'LIMA pedicle mobilized cleanly with strong arterial flow.');
    if (id === 'art_rca' || id === 'art_lad') { this.w.ooze(this.tip, .22, .05, 5); }
    if (id === 'aortotomy') { this.snd.snip(); this.w.ooze(this.tip, .35, .05, 5); }
    if (id === 'unclamp') {
      this.w.v.jolt = .5; this.slow = 2.6;
      const lbl = proc.clockMode === 'xclamp' ? `Cross-clamp time ${hm(st.isch)}. Both grafts are filling.` : `Total ischemia ${hm(st.isch)}. The heart is filling with blood.`;
      this.ui.say('Perfusion', `Clamp is off. ${lbl}`);
      setTimeout(() => this.run && this.ui.say('Anesthesia', 'It’s fibrillating. Get the paddles.'), 2600);
    }
    if (id === 'defib') {
      this.ui.say('Anesthesia', proc.id === 'cabg' ? 'Sinus rhythm restored. Vigorous contraction, ST segments normalizing.' : 'Sinus rhythm. It’s beating.');
      this.slow = 2;
    }
    if (id === 'pfo') this.ui.say('First assistant', st.pfo ? 'The forceps go through: the foramen is patent. It has to be closed.' : 'Septum intact, nothing gets through.');
    if (id === 'an_la') this.w.v.jolt = 0;
    if (id === 'svezza') { st.flow = 0; this.snd.pumpOn(0); this.ui.say('Perfusion', 'Pump is off. It’s working on its own now.'); }
    if (id === 'la1') { st.pool = Math.min(1, st.pool + .22); this.w.jet(this.tip.clone(), new V3(-9, 6, 3), 190, 1.5, 0, .16); this.w.ooze(this.tip, 1.4, .12, 16); }
    if (/^cut_|^la2/.test(id)) { this.w.ooze(this.tip, 1.3, .10, 14); st.pool = Math.min(1, st.pool + .04); }
    if (id === 'dec_ao') st.pool *= .4;
    }
    if (id === proc.wipeOn || proc.wipeOn?.includes?.(id)) this.w.fluid.clear();   // l'assistente asciuga il campo
    const cue = proc.CUES?.[id]; if (cue && !this.pending(id)) this.ui.say(cue[0], typeof cue[1] === 'function' ? cue[1](hm(st.isch)) : cue[1]);
    if (a.type === 'suture') {
      const m = q;
      this.ui.say('First assistant', m > .85 ? 'Even suture line. It holds.' : m > .65 ? 'It holds, but we’ll have to keep an eye on it.' : proc.badSuture || 'This will bleed when the clamp comes off.');
    }

    // --- Crisis triggers & resolutions
    if (proc.CRISES) {
      const k = this.activeCrisis(), C = k && proc.CRISES[k];
      if (C && C.needs.every(this.D)) this.resolveCrisis(k, ...C.end);
      const p = this.pending(); if (p) this.triggerCrisis(p);
    }
    if (id === 'can_ao' && st.crisesArmed?.dissection) this.triggerCrisis('dissection');
    if (((proc.id === 'cabg' && id === 'clamp') || (proc.id !== 'cabg' && id === 'lacci')) && st.crisesArmed?.suckdown) this.triggerCrisis('suckdown');
    if (id === 'defib') {
      const aoKey = proc.id === 'cabg' ? 'an_svg_p' : 'an_ao';
      const poorAo = st.scenario?.preset === 'advanced' && (st.done[aoKey] ?? 1) < 0.78;
      if (st.crisesArmed?.leak || poorAo) this.triggerCrisis('leak');
    }
    if (id === 'cr_ao_fix' && this.D('cr_ao_halt')) {
      this.resolveCrisis('dissection', 'First assistant', 'The tear is closed on felt. Echo shows steady flow in the true lumen.');
    }
    if ((id === 'cr_vol' || id === 'cr_ven_adj') && this.D('cr_vol') && this.D('cr_ven_adj')) {
      st.flow = 5; this.x.flow = 5;
      this.resolveCrisis('suckdown', 'Perfusion', 'Smooth venous drainage restored — back to full 5.0 L/min.');
    }
    if (id === 'cr_leak_fix' && this.D('cr_hypo')) {
      st.flow = 5; this.x.flow = 5;
      const msg = proc.id === 'cabg'
        ? 'Dry, and the vein is wide open. Perfusion, bring the flow back up.'
        : 'Dry. The stitch holds. Perfusion, bring the flow back up.';
      this.resolveCrisis('leak', 'First assistant', msg);
    }
    if (id === 'cr_tee_air_ok') this.resolveCrisis('tee_air');
    if (id === 'cr_tee_rv_ok') this.resolveCrisis('tee_rv');

    this.x.flow = st.flow; this.x.vent = st.vent; this.x.wean = false;
    this.x.crisis = st.crises;
    this.x.hypo = !!this.D('cr_hypo') && st.crises.leak === 'active';
    this.x.rcaFlush = !!this.D('cr_rca_map') && st.crises.tee_air === 'active';
    this.x.aoHalted = !!this.D('cr_ao_halt');
    this.refresh(); this.save(); this.ui.done(a, q);
    if (id === (proc.finishId || 'pelle')) this.finish();
  }

  // suoni, sangue e voci dei casi vascolari
  #vascular(a) {
    const st = this.st, proc = this.proc, id = a.id, c = proc.clock;
    if (/^(un_)?clamp|^un_|clamp$/.test(id)) this.snd.clack();
    if (/^(punta|art_|transez|arterio)/.test(id)) { this.snd.snip(); this.w.ooze(this.tip, .5, .08, 8); st.pool = Math.min(1, st.pool + .05); }
    if (c.quiet) { /* cronometro senza clamp */ }
    else if (id === c.from) this.ui.say('Nurse', 'Clamp on. I am calling the time every five minutes.');
    else if (id === c.to) {
      this.slow = 1.6;
      this.ui.say('Nurse', `All clamps off. ${proc.clockMetricLabel}: ${hm(st.isch)}.`);
    }
    if (id === 'placca') this.ui.say('First assistant', 'It came out in one piece, with a tapered end.');
    if (id === 'pull') this.ui.say('First assistant', 'Graft is through, and the ink line is straight.');
    if (id === 'cr_shunt') this.snd.clack();
  }

  // --- ordini a voce
  order(key, opt) {
    if (!this.run) return;
    const proc = this.proc;
    const c = proc.ACTIONS.filter(a => a.order === key), a = c.find(q => this.avail(q)) || c.find(q => this.live(q));
    if (!a) { this.note('Already done.'); return; }
    if (!a.crisis && this.st.crises?.dissection === 'active' && (a.id === 'cec' || a.id === 'clamp')) { this.fail('diss_ignore', a); return; }
    const ig = this.ignored(a); if (ig) { this.fail(ig, a); return; }
    if (a.type === 'wean') {
      if (this.st.crises?.leak === 'active') { this.fail('leak_ignore', a); return; }
      if (this.st.crises?.tee_air === 'active') { this.fail('tee_air_wean', a); return; }
      if (this.st.crises?.tee_rv === 'active') { this.fail('tee_rv_wean', a); return; }
    }
    if (this.block(a)) return;
    if (a.opt && opt === undefined) { this.ui.doses(a); return; }
    if (a.opt && !a.opt[opt][1]) { this.fail(a.opt[opt][2] || a.badKey || 'dose', a, a.bad); return; }
    if (a.type === 'wean') {
      if (this.perfNeed() > 0 && this.st.perf < this.perfNeed()) { this.fail('riperf', a); return; }
      if (this.ph.temp < 36) { this.fail('caldo', a, `The patient is still at ${this.ph.temp.toFixed(1)} °C.`); return; }
      this.x.wean = true; this.cap = 1.1; this.ui.wean(true); return;
    }
    if (a.id === 'act' && this.ph.act < (proc.actTarget ?? 480)) { this.ui.say(a.who, proc.SAY.act_low(Math.round(this.ph.act))); return; }
    if (a.id === 'riperf') { this.lapse = this.perfNeed(); this.ui.say('Perfusion', 'I’ll keep supporting it. Let’s let the heart rest.'); return; }
    if (a.id === 'tee' && (this.st.crisesArmed?.tee_air || this.st.crisesArmed?.tee_rv)) {
      const ck = this.st.crisesArmed.tee_air ? 'tee_air' : 'tee_rv';
      this.complete(a, 1);
      this.triggerCrisis(ck);
      this.refresh(); this.save();
      return;
    }
    if (this.pending(a.id)) { this.complete(a, 1); return; }
    const s = proc.SAY[a.id];
    this.ui.say(a.who, typeof s === 'function' ? s(Math.round(a.id === 'act' ? this.ph.act : this.st.perf)) : s);
    this.complete(a, 1);
  }

  perfNeed() { return this.proc.perfNeed(this.st); }
  setFlow(v) { if (this.x.wean) this.x.flow = clamp(v, 0, 5); }
  help() { const n = this.next(); if (!n || this.helpId === n.id) return; this.helpId = n.id; this.st.helps++; this.refresh(); }
  toggleBench() { if (!this.benchOk) return; this.st.benchU = !this.st.bench; this.refresh(); }

  // --- geometria del puntatore
  #aim(dt) {
    const c = this.stage.cam, pt = this.ptr; c.updateMatrixWorld(); this.ray.setFromCamera(pt, c); const o = this.ray.ray.origin, d = this.ray.ray.direction; let y = 0; const at = Y => o.clone().addScaledVector(d, (Y - o.y) / d.y);
    for (let i = 0; i < 7; i++) { const p = at(y), h = this.st.bench ? (Math.hypot(p.x, p.z) < 4.6 ? 5.6 : 4.4) : this.w.height(p.x, p.z); y = lerp(y, h, .72); }
    let dep = (y - o.y) / d.y; let best = 1e9, bd = 0;
    for (const p of this.pts()) { const r = p.clone().sub(o), k = r.dot(d), e = r.addScaledVector(d, -k).length(); if (e < best) { best = e; bd = k; } }
    if (best < 2.6) dep = lerp(bd, dep, smoothstep(best, 1, 2.6));
    this.tip.copy(o).addScaledVector(d, dep); this.dir = d.clone();
    const k = 1 - Math.exp(-dt * (this.hold ? 22 : 15));
    if (!Number.isFinite(this.tip.x + this.tip.y + this.tip.z)) this.tip.set(0, 3, 0);
    if (!Number.isFinite(this.hp.x + this.hp.y + this.hp.z)) this.hp.copy(this.tip);
    this.hp.lerp(this.tip, k);
    const tr = (this.steady ? .012 : .05) * clamp((this.cam.fov || 31) / 24, .3, 1) * (1 + this.st.pool * .8), t = this.t;
    this.hpT = this.hp.clone().add(new V3(Math.sin(t * 9.1) * tr + Math.sin(t * 23) * tr * .4, 0, Math.cos(t * 10.7) * tr + Math.sin(t * 19) * tr * .4));
  }

  off(p) { const r = this.hpT.clone().sub(p); return r.addScaledVector(this.dir, -r.dot(this.dir)).length(); }
  pts() {
    const a = this.focus; if (!a || !this.avail(a)) return [];
    if (this.ptsT === this.t && this.ptsC) return this.ptsC;
    let r = [];
    if (a.pts) { const T = this.w.targets(a.pts); r = T.filter((_, i) => !this.st.part[a.id]?.[i]); }
    else if (a.path) { const P = this.#pathOf(a), f = this.st.tr[a.id] || 0; r = P.pts.filter((_, i) => { const u = P.cum[i] / P.L; return u > f - .06 && u < f + .3; }); }
    else if (a.rim) { const B = this.w.bites(a.rim, a.n), n = this.st.bites[a.id]?.length || 0; r = B[n] ? [B[n].w] : []; }
    else if (a.at) r = [new V3(...a.at)];
    this.ptsT = this.t; return this.ptsC = r;
  }
  #pathOf(a) { const pts = this.w.path(a.path, a.id), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1])); return { pts, cum, L: cum[cum.length - 1] }; }
  pathView(a) { return this.#pathOf(a); }

  #near(a) {
    if (a.pts) { const T = this.w.targets(a.pts); let b = [9e9, -1]; T.forEach((p, i) => { if (!this.st.part[a.id]?.[i]) { const d = this.off(p); if (d < b[0]) b = [d, i]; } }); return [b[0], b[1], a.tol * 1.3]; }
    if (a.path) { const P = this.#pathOf(a), f = (this.st.tr[a.id] || 0) * P.L; let d = 9e9; P.pts.forEach((p, i) => { if (Math.abs(P.cum[i] - f) < .9) d = Math.min(d, this.off(p)); }); return [d, 0, Math.max(1.1, a.tol * 1.8)]; }
    if (a.rim) { const B = this.w.bites(a.rim, a.n), n = this.st.bites[a.id]?.length || 0, x = this.off(B[n].w); if (x < a.tol) return [x, n, 9]; let d = 9e9, j = 0; B.forEach((b, i) => { const e = this.off(b.w); if (e < d) { d = e; j = i; } }); return [d + .9, j, 2.2]; }
    return [this.off(new V3(...a.at)), 0, a.type === 'crank' ? 9 : 4.5];
  }

  press() {
    if (!this.run || this.x.wean) return;
    const k = this.tool; if (k === 'aspira') { this.suck = true; return; }
    const C = this.proc.ACTIONS.filter(a => a.tool && this.live(a) && (!!a.bench === !!this.st.bench)).map(a => ({ a, n: this.#near(a), ok: this.avail(a), tool: a.tool.includes(k) })).filter(c => c.n[0] < c.n[2]);
    const pick = (f) => C.filter(f).sort((x, y) => x.n[0] - y.n[0])[0];
    // con un'emergenza in corso, a parita' di strumento il gesto di soccorso vince sui bersagli vicini
    const F = pick(c => c.tool && c.ok && c.a === this.focus) || (this.proc.CRISES && pick(c => c.tool && c.ok && c.a.crisis)) || pick(c => c.tool && c.ok);
    if (F) {
      const ig = this.ignored(F.a); if (ig) { this.fail(ig, F.a); return; }
      if (F.a.dry && this.st.pool > F.a.dry) { this.note('Suction first. You can’t see the hole.'); return; }
      if (!F.a.crisis) {
        if (this.st.crises?.dissection === 'active' && (F.a.id === 'clamp' || F.a.id === 'can_svc' || F.a.id === 'can_ivc' || F.a.id === 'can_ra')) { this.fail('diss_ignore', F.a); return; }
        if (this.st.crises?.suckdown === 'active' && /^(la1|cut_|art_|an_)/.test(F.a.id)) { this.fail('suckdown_ignore', F.a); return; }
        if (this.st.crises?.leak === 'active' && /^(dec_|drenaggi)/.test(F.a.id)) { this.fail('leak_ignore', F.a); return; }
      }
      return this.#begin(F.a, F.n);
    }
    const w = pick(c => !c.tool && c.ok), b = pick(c => c.tool);
    if (b && !(w && w.n[0] < b.n[0] * .6)) { this.block(b.a); return; }
    if (w) {
      this.st.err.length < 200 && this.st.mode === 'primario' && this.st.err.push({ k: 'tool', id: w.a.id, sev: 0, t: 'Wrong instrument' });
      this.snd.bad();
      this.note(this.st.mode === 'guida' ? `Not with this. You need: ${low(TOOLS[w.a.tool[0]].n)}.` : 'That’s not the right instrument.');
      return;
    }
    const near = this.focus && this.avail(this.focus) && this.focus.tool?.includes(k);
    this.note(near ? 'Closer to the marked point.' : 'There’s nothing to do here with this instrument.');
  }

  #begin(a, n) {
    const st = this.st; this.cur = a;
    if (a.type === 'place') { const [d, i] = n; if (a.id === 'defib') { this.hold = { a, k: 'shock', g: 0 }; return; } this.#put(a, i, clamp(1.12 - d / a.tol * .55, .3, 1)); this.cur = null; }
    else if (a.type === 'trace') { this.drag = { a, P: this.#pathOf(a), f: st.tr[a.id] || 0 }; st.qs[a.id] ??= [0, 0]; }
    else if (a.type === 'crank') { this.hold = { a, k: 'crank' }; this.vel ??= 0; }
    else if (a.type === 'drill') { this.hold = { a, k: 'drill', g: st.tr[a.id] || 0, tl: 0, off: 0, n: 0 }; this.vel = 0; st.qs[a.id] ??= [0, 0, 0]; }
    else if (a.type === 'advance') { this.hold = { a, k: 'adv', g: st.tr[a.id] || 0, e: 0, off: 0 }; st.qs[a.id] ??= [0, 0]; }
    else if (a.type === 'stroke') { this.hold = { a, k: 'stroke', i: n[1], g: st.tr[a.id + ':' + n[1]] || 0, heat: 0, off: [0, 0] }; }
    else if (a.type === 'grab') { this.hold = { a, k: a.id === 'espianto' ? 'lift' : 'time', g: 0, p0: this.hpT.clone() }; }
    else if (a.type === 'suture') {
      const B = this.w.bites(a.rim, a.n), i = st.bites[a.id]?.length || 0, d = this.off(B[i].w); st.bites[a.id] ??= [];
      const g = a.gate; if (g && i >= g[0]) { const o = this.byId[g[1]]; if (o && this.live(o)) { this.cur = null; this.fail(g[2], a); return; } }
      if (d > a.tol) {
        const j = n[1]; if (i === 0) { this.fail(a.start === 'LSPV' ? 'orient' : 'dietro', a); return; }
        this.cur = null;
        if (j === i - 1) this.note('Too close to the last stitch.');
        else if (j > i) this.note('Too far apart: it would leak there.');
        else this.note('Follow the edge, evenly spaced.');
        return;
      }
      this.hold = { a, k: 'stitch', g: 0, d };
    }
  }

  #put(a, i, q) {
    const st = this.st, T = this.w.targets(a.pts), p = T[i];
    (st.part[a.id] ??= Array(T.length).fill(0))[i] = 1;
    (st.qs[a.id] ??= [0, 0])[0] += q; st.qs[a.id][1]++; const S = this.snd;
    if (this.proc.region && a.id !== 'emostasi') {
      if (a.tool[0] === 'siringa' || a.tool[0] === 'aneste') { S.hit(1800, .35, .16); this.w.ooze(p, .5, .05, 5); }
      else if (this.tool === 'bipolare') { S.run('bipolare', true); setTimeout(() => S.run(null), 520); for (let j = 0; j < 4; j++) this.w.puff(p); this.w.spark.position.copy(p); this.w.spark.intensity = 14; }
      else if (this.tool === 'fisio' || this.tool === 'vpsir') { S.hit(900, .5, .16); S.hit(420, .7, .12); this.w.reg.wash = 1; }
      else if (/^(cera|spugna|dren|lamina)/.test(a.id)) S.hit(a.id === 'lamina' ? 2400 : 480, .08, .3);
      else if (/^un|clamp|retr/.test(a.id)) { S.clack(); if (/^un/.test(a.id)) this.w.ooze(p, .25, .03, 3); }
      else if (/^(sonda|cn|nerv|vena|cr_stop|cr_pv_press)/.test(a.id)) S.hit(500, .10, .22);
      else if (a.id === 'skip' || a.id === 'punta') { S.snip(); this.w.ooze(p, .5, .07, 7); }
      else if (/lacci/.test(a.id)) S.hit(500, .16, .4);
      else if (TOOLS[this.tool].put) { const [k, ...o] = TOOLS[this.tool].put; if (k === 'run') { S.run(o[0], true); setTimeout(() => S.run(null), o[1]); if (o[0] === 'aspira') { st.pool *= .6; this.w.tg.pool = st.pool; this.w.suckAt(p, .2); } } else S.hit(...o); }
      else S.snip();
    } else if (a.id === 'emostasi') { S.run('bovie', true); setTimeout(() => S.run(null), 420); for (let j = 0; j < 6; j++) this.w.puff(p); this.w.spark.position.copy(p); this.w.spark.intensity = 60; }
    else if (/can_|vent|root/.test(a.id)) {
      S.snip();
      if (a.id === 'can_ao') { this.w.jet(p, new V3(6, 19, 7), 230, .55, 0, .08); this.w.jet(p, new V3(-4, 9, 6), 90, .8, 2.4, .2); this.lens = Math.max(this.lens || 0, .22); }
      else { this.w.spurt(p, 14, 5); this.w.ooze(p, .8, .10, 9); }
    } else if (/dec_/.test(a.id)) {
      S.snip(); this.w.jet(p, new V3(a.id === 'dec_ao' ? 4 : -4, a.id === 'dec_ao' ? 15 : 7, 5), 150, a.id === 'dec_ao' ? .7 : .45, 2.2, .14); this.w.ooze(p, .9, .10, 10); st.blood += 20;
    } else if (/pacing|culla|pfo_fix|aortotomy/.test(a.id)) { S.snip(); this.w.ooze(p, .25, .05, 3); }
    else if (a.id === 'drenaggi') { S.snip(); this.w.ooze(p, .7, .08, 8); }
    else if (a.id === 'fili' || /^(side_|stab_)/.test(a.id)) S.clack();
    else if (/^(laccio_|un_|cr_op_down)/.test(a.id)) S.hit(500, .16, .4);
    else if (a.id === 'lacci' || a.id === 'lacci_off') S.hit(500, .16, .4);
    else S.snip();
    if (st.part[a.id].every(Boolean)) { const [s, n] = st.qs[a.id]; this.complete(a, s / n); }
    else { this.refresh(); this.ui.done(a, null); }
  }

  release() {
    const h = this.hold, d = this.drag; if (d?.a.deep && !d.cut && this.run) this.note('Too light. Press until the blade is through the dura, then move.'); this.suck = false; this.drag = null; this.hold = null; this.cur = null; if (!h) return;
    const st = this.st, a = h.a;
    if (h.k === 'stitch') {
      const g = h.g; if (g < .28) { this.note('Keep holding until the needle is in the white zone.'); return; }
      const ten = g < .52 ? .55 : g > .86 ? .5 : 1, sp = clamp(1.15 - h.d / a.tol * .6, .4, 1);
      st.bites[a.id].push(.5 * ten + .5 * sp); this.snd.snip();
      this.ui.tick(ten === 1 ? 'Good tension' : g < .52 ? 'Loose' : 'Too tight', ten === 1);
      if (st.bites[a.id].length >= a.n) this.complete(a, st.bites[a.id].reduce((x, y) => x + y, 0) / a.n);
      else { this.refresh(); this.ui.done(a, null); }
    }
    if (h.k === 'drill') {
      const p = st.tr[a.id] || 0, q = st.qs[a.id]; this.vel = 0; this.save();
      if (!a.hand) { if (p > .06 && p < 1) { q[2] = (q[2] || 0) + 1; this.note('Keep pressing. If you stop halfway, the clutch lets go too early.'); } }
      else if (p >= .88) { st.foro = Math.min(1.04, p); this.ui.tick('Right depth', true); this.complete(a, clamp(1.05 - q[0] / q[1] * .4 - Math.max(0, p - .99) * 4, .3, 1)); }
      else if (p > .03) this.ui.tick(p < .28 ? 'Outer table: hard, white dust' : p < .72 ? 'Middle layer: soft, red dust' : 'Inner table: hard again, go slowly', true);
    }
    if (h.k === 'adv') this.#stop(a);
    if (h.k === 'lift') this.back = 1;
  }

  beat(p) {
    const mon = this.proc.region || !(this.x.flow > 0 && this.D('clamp') && !this.D('unclamp'));
    if (this.run && mon) { this.snd.beep(p.spo2); if (this.D('divarica') && !this.D('chiudi')) this.snd.thump(); }
  }

  step(dt) {
    this.dtl = dt; this.t += dt;
    this.lens = Math.max(0, (this.lens || 0) - dt * (this.dead ? 0 : this.lens > .3 ? .05 : .025));
    const st = this.st; if (!this.w.st) return;
    this.ph.step(dt, this.D, this.x);
    const b = { sys: this.ph.sys, atr: this.ph.atr, vf: this.ph.vf };
    if (this.run) {
      st.real += dt;
      const ck = this.proc.clock, ischActive = ck ? (this.D(ck.from) && !this.D(ck.to)) : this.proc.clockMode === 'xclamp' ? (this.D('clamp') && !this.D('unclamp')) : (this.D('organo') && !this.D('unclamp'));
      if (ischActive) st.isch += dt / (ck?.slow ? 20 : 6);
      if (!ck && this.D('unclamp') && !this.D('svezza')) st.perf += dt / 6;
      this.#life(dt);
    }
    this.#aim(dt);
    const pt = this.ptr;
    if (this.run) { if (pt.down && !this.was) this.press(); if (!pt.down && this.was) this.release(); }
    this.was = pt.down;
    if (this.run && pt.down) this.#hold(dt);
    else { if (this.vel) this.vel = Math.max(0, this.vel - dt * 2.4); this.snd.run(null); if (this.back && this.w.sickOff.length() > .01) this.w.sickOff.multiplyScalar(Math.exp(-dt * 6)); }
    this.breath = clamp(this.breath + (this.steady ? -dt / 5 : dt / 4), 0, 1); if (this.breath <= 0) this.steady = false;
    this.w.step(dt, this.t, b); this.#pose(); this.#camera(dt);
    this.dark = this.dead ? this.dark : Math.max(0, (this.dark || 0) - dt * 2);
    const u = this.stage.fin.uniforms;
    u.uLens.value += (this.lens - u.uLens.value) * (1 - Math.exp(-dt * 9));
    u.uFoc.value += (this.cam.p.distanceTo(this.cam.l) - 1.2 - u.uFoc.value) * (1 - Math.exp(-dt * 4));
    u.uDark.value += ((this.dead ? .8 : 0) - u.uDark.value) * (1 - Math.exp(-dt * 2));
    u.uFlash.value *= Math.exp(-dt * 7);
  }

  #hold(dt) {
    const st = this.st;
    if (this.suck) { st.pool = Math.max(0, st.pool - dt * .4); this.w.tg.pool = st.pool; this.w.suckAt(this.hpT, dt); this.snd.run('aspira', true); return; }
    const d = this.drag, h = this.hold;
    if (d) {
      const a = d.a, P = d.P = this.proc.region || a.path === 'midline' || a.path === 'closing' || a.path === 'peri' || a.path === 'lima_wall' ? d.P : this.#pathOf(a), f0 = d.f * P.L;
      let b = [9e9, f0];
      for (let i = 1; i < P.pts.length; i++) {
        const c0 = P.cum[i - 1], c1 = P.cum[i]; if (c1 < f0 - .2 || c0 > f0 + 1.5) continue;
        for (let s = 0; s < 1; s += .25) { const u = lerp(c0, c1, s); if (u < f0 - .05) continue; const e = this.off(P.pts[i - 1].clone().lerp(P.pts[i], s)) + (u - f0) * .02; if (e < b[0]) b = [e, u]; }
      }
      const end = this.off(P.pts[P.pts.length - 1]); if (f0 > P.L - 1 && end < b[0]) b = [end, P.L];
      const T = this.tool, on = b[0] < a.tol * (a.deep ? 1.15 : 1.9); if (!on) d.g = 0;
      this.snd.run(T === 'sega' ? 'sega' : T === 'bovie' || T === 'bipolare' ? T : TOOLS[T].snd || null, T === 'sega' || ((T === 'bovie' || T === 'bipolare' || !!TOOLS[T].snd) && on));
      d.out = !on;
      if (on) {
        const spd = a.spd || (this.proc.region && /^(arterio|art_|transez|piano|core)/.test(a.id)) ? a.spd || 4 : a.id === 'sterno' ? 7 : a.path === 'rca_cut' || a.path === 'lad_cut' ? 1.2 : a.path === 'cuff' ? 12 : 13;
        let nf = Math.min(b[1], f0 + dt * spd); if (a.deep) nf = this.#blade(d, a, P, f0, nf, dt);
        if (a.dive) nf = this.#dive(d, a, P, f0, b[1], dt);
        if (nf > f0 + 1e-3) {
          const q = st.qs[a.id]; q[0] += b[0] * (nf - f0); q[1] += nf - f0; d.f = nf / P.L; st.tr[a.id] = d.f;
          const at = P.pts[Math.max(0, P.cum.findIndex(c => c >= nf))]; if (a.path === 'peri') this.w.p.sac.tip = this.hpT.x; this.w.sync(st, a.id);
          this.cutFx = (this.cutFx || 0) + dt;
          if (this.cutFx > .07) {
            this.cutFx = 0;
            if (TOOLS[T].fx) this.w.reg?.[TOOLS[T].fx]?.(at, .07);
            if (TOOLS[T].tac && (this.tacN = (this.tacN || 0) + 1) % 2) this.snd.hit(...TOOLS[T].tac);
            if (T === 'bipolare') { if (Math.random() < .5) this.w.puff(at); this.w.spark.position.copy(at); this.w.spark.intensity = 5 + Math.random() * 9; }
            else if (T === 'bovie') { this.w.puff(at); this.w.spark.position.copy(at).add(new V3(0, .3, 0)); this.w.spark.intensity = 30 + Math.random() * 40; }
            else if (T === 'sega') { this.w.spurt(at, 7, 8); this.w.ooze(at, .5, .07, 4); }
            else if (T === 'bisturi') { this.w.ooze(at, .16, .05, 2); if (Math.random() < .35) this.w.spurt(at, 1, 2); }
            else if (T === 'forbici') { if (Math.random() < .35) this.snd.snip(); if (this.proc.region) { this.w.ooze(at, .18, .035, 1); } else if (a.ph === 2) { this.w.ooze(at, .35, .09, 3); if (Math.random() < .5) this.w.spurt(at, 3, 4.5); } else if (Math.random() < .3) this.w.ooze(at, .2, .04, 1); }
          }
        }
      } else if (this.t - (this.outT || 0) > 2.2) { this.outT = this.t; this.note('You’re off the line. Go back to the cut.'); st.qs[a.id][0] += a.tol * .8; st.qs[a.id][1] += .8; }
      if (d.f > .985) { const [s, l] = st.qs[a.id]; this.drag = null; this.ptr.down = false; this.snd.run(null); const v = clamp(1.12 - (s / Math.max(l, .1)) / a.tol * .75, .2, 1); this.complete(a, v); if (a.deep) this.#layers(a, v); }
      return;
    }
    if (!h) return; const a = h.a;
    if (h.k === 'crank') { this.vel = Math.min(1.15, (this.vel || 0) + dt * .62); st.crank = Math.min(1, st.crank + this.vel * dt * .2); const q = st.qs[a.id] ??= [0, 0]; q[1] += dt; if (this.vel < .84) q[0] += dt; h.g = this.vel; if ((this.clk = (this.clk || 0) + this.vel * dt * 9) > 1) { this.clk = 0; this.snd.hit(2600, .03, .3); } this.w.sync(st, a.id); if (this.vel > .97) { this.vel = 0; this.fail('costa', a); this.save(); return; } if (st.crank >= 1) { this.ptr.down = false; this.vel = 0; this.complete(a, q[0] / q[1]); } }
    if (h.k === 'drill') { this.#drill(h, a, dt); return; }
    if (h.k === 'adv') { this.#advance(h, a, dt); return; }
    if (h.k === 'stroke') { this.#stroke(h, a, dt); return; }
    if (h.k === 'stitch') { h.g += dt * 1.05; if (h.g > 1.12) { this.st.bites[a.id].push(.25); this.fail('strappo', a); if (this.st.bites[a.id].length >= a.n) this.complete(a, this.st.bites[a.id].reduce((x, y) => x + y, 0) / a.n); else this.refresh(); } }
    if (h.k === 'time') { h.g += dt / .9; if (h.g >= 1) { this.ptr.down = false; this.complete(a, 1); } }
    if (h.k === 'shock') { h.g += dt / .9; if (h.g >= 1) { this.ptr.down = false; this.snd.shock(); this.stage.fin.uniforms.uFlash.value = .5; this.w.v.jolt = 1; this.st.part.defib = [1]; this.complete(a, clamp(1.1 - this.off(this.w.targets('heart')[0]) / a.tol * .4, .4, 1)); } }
    if (h.k === 'lift') { const m = this.hpT.clone().sub(h.p0); h.g = clamp(Math.hypot(m.x, m.z) / 8, 0, 1); this.back = 0; this.w.sickOff.set(m.x, Math.min(11, Math.hypot(m.x, m.z) * 1.15 + 1), m.z); if (h.g >= 1) { this.ptr.down = false; this.complete(a, 1); } }
  }

  // taglio a strati (dura madre). d.g = profondita' della lama in questo passaggio: sotto .45 e' ancora nello strato esterno, fra .45 e 1 apre la dura, oltre 1 entra anche nella membrana sotto.
  // Si avanza solo quando lo strato e' tagliato tutto; a fine linea la lama si stacca e riparte dall'altra.
  #blade(d, a, P, f0, nf, dt) {
    const st = this.st, k = a.deep, c0 = P.cum[k.gap], c1 = P.cum[k.gap + 1]; d.g = Math.min(1.1, (d.g || 0) + dt * (d.g < .45 ? 1.7 : k.rate));
    if (d.g > 1 && st.deep == null) { st.deep = d.f; this.snd.hit(260, .16, .4); this.ui.tick('Both layers open', true); this.ui.say(...k.both); }
    if (st.deep == null && d.g < .45) return f0; if (!d.cut) { d.cut = 1; this.snd.hit(3200, .10, .16); }
    if (f0 < c0 && nf >= c0 - .01) { st.tr[a.id] = c1 / P.L; this.w.sync(st, a.id); this.drag = null; this.ptr.down = false; this.ui.tick('Now across it', true); this.save(); return f0; }
    return nf;
  }
  #layers(a, v) {
    const st = this.st; if (st.deep == null) { st.intact = 1; this.ui.say(...a.deep.only); return; }
    const m = this.proc.ACTIONS.find(x => x.id === a.deep.also); if (m && !this.D(m.id)) this.complete(m, v);
  }

  // sega a filo: si tiene premuto e si va avanti e indietro lungo il lato. Conta la strada fatta; le corse corte rendono meno, quelle troppo veloci scaldano il filo fino a romperlo.
  #stroke(h, a, dt) {
    const st = this.st, reg = this.w.reg, c = this.w.targets(a.pts)[h.i], d = reg.strokeDir(a, h.i), key = a.id + ':' + h.i, r = this.hp.clone().sub(c), u = r.x * d.x + r.z * d.z, v = Math.abs(r.x * d.z - r.z * d.x), on = v < a.tol * 2.2 && Math.abs(u) < 6.5;
    const du = h.u === undefined ? 0 : u - h.u, sp = Math.abs(du) / Math.max(dt, 1e-3); h.u = u; h.v = (h.v || 0) + (sp - (h.v || 0)) * (1 - Math.exp(-dt * 7)); h.x = clamp(u * .5, -1.4, 1.4);
    if (Math.abs(du) > 1e-3) { const s = Math.sign(du); if (s !== h.s) { h.amp = Math.abs(u - (h.u0 ?? u)); h.u0 = u; h.s = s; if (h.amp > .6) this.snd.hit(s > 0 ? 1900 : 1500, .10, .3); } }
    const eff = on ? clamp(Math.max(h.amp || 0, Math.abs(u - h.u0) || 0) / 2.6, .3, 1) : 0; h.g = st.tr[key] = Math.min(1, (st.tr[key] || 0) + Math.abs(du) * a.rate * eff); h.off[0] += Math.min(1, v / (a.tol * 2.2)) * Math.abs(du); h.off[1] += Math.abs(du);
    const lim = Math.max(1, a.vmax * Math.pow(eff, 1.6)); h.heat = clamp(h.heat + dt * (h.v > lim ? (h.v / lim - .8) * .55 : -.7), 0, 1.01); if (h.heat > .45 && !h.w) { h.w = 1; this.note('Longer strokes, arms wide, or the wire will break.'); } if (h.heat < .2) h.w = 0;
    this.snd.run('trapano', h.v > 1.5); this.snd.pitch?.(clamp(.7 + h.v / 30, .7, 1.7)); this.w.sync(st, a.id); if (h.v > 1.5 && (this.cutFx = (this.cutFx || 0) + dt) > .07) { this.cutFx = 0; reg.kerf?.(c.clone().addScaledVector(d, (Math.random() - .5) * 2 * (reg.strokeLen?.(a, h.i) || 2)), .07, .8); }
    if (h.heat >= 1) { this.ptr.down = false; this.hold = null; this.snd.run(null); this.snd.hit(3000, .25, .6); this.fail('snap', a); this.save(); return; }
    if (h.g >= 1) { const q = clamp(1.06 - h.off[0] / Math.max(.1, h.off[1]) * .5, .3, 1), i = h.i; this.ptr.down = false; this.hold = null; this.snd.run(null); this.snd.clack(); this.#put(a, i, q); this.save(); }
  }

  // foro di trapano. st.tr = profondita' (1 = dura). A motore si preme finche' la frizione stacca; a mano ci si ferma quando cambia la resistenza.
  #drill(h, a, dt) {
    const st = this.st, q = st.qs[a.id], p0 = st.tr[a.id] || 0, c = this.w.targets(a.pts)[0], hand = !!a.hand, res = !hand ? 1 : p0 < .28 ? .9 : p0 < .72 ? 1.35 : p0 < .92 ? .62 : 1.1;
    this.vel = Math.min(1, (this.vel || 0) + dt * (hand ? .55 : 1.8)); const tl = this.off(c) / a.tol, p = Math.min(hand ? 1.2 : 1, p0 + dt * this.vel * a.rate * res);
    h.tl = tl; h.g = p; st.tr[a.id] = p; q[0] += dt * Math.min(1, tl); q[1] += dt; h.off = tl > 1 ? h.off + dt : Math.max(0, h.off - dt * 2); this.w.sync(st, a.id); this.w.reg?.drill?.(c, dt, this.vel, p);
    // a mano: un raschio a ogni mezzo giro, piu' sordo nell'osso spugnoso, a scatti sul tavolato interno
    if (hand) { this.snd.run('trapano', true); this.snd.pitch?.(p0 < .28 ? 1 : p0 < .72 ? .62 : 1.25); const s = Math.floor((this.spin || 0) / Math.PI); if (s !== this.sp0) { this.sp0 = s; this.snd.hit(p0 < .28 ? 1500 : p0 < .72 ? 620 : 2300, .09, p0 > .90 ? .75 : .32); } if (p > .90 && !h.w) { h.w = 1; if (st.mode === 'guida') this.note('It catches now. The inner table is open: stop here.'); } }
    else { this.snd.run('perfora', true); this.snd.pitch?.(p0 < .28 ? .92 : p0 < .72 ? 1.06 : .86); }
    if (h.off > .7) { st.tr[a.id] = p; this.vel = 0; this.snd.run(null); this.fail('oblique', a); this.save(); return; }
    if (hand && p > 1.06) { st.foro = 1.04; this.ptr.down = false; this.vel = 0; this.fail('plunge', a); this.complete(a, .2); return; }
    if (!hand && p >= 1) { st.foro = 1; this.ptr.down = false; this.vel = 0; this.snd.run(null); this.snd.clack(); this.ui.tick('The clutch let go', true); this.complete(a, clamp(1.08 - q[0] / q[1] * .5 - (q[2] || 0) * .12, .2, 1)); }
  }

  // sonda che avanza (catetere). Il bersaglio e' il punto in cui si tiene la sonda: lo scarto del puntatore la inclina, tenere premuto la spinge, si lascia alla profondita' giusta.
  // adv: { from, len: cm, spd: cm/s, slow: [da, a, quanto], pop, win: [da, a], max, e: scarto ammesso in cm, bad, deep, in, dry, short, ok }
  #cm(a) { const v = a.adv; return lerp(v.from || 0, v.len, this.st.tr[a.id] || 0); }
  #advance(h, a, dt) {
    const st = this.st, v = a.adv, q = st.qs[a.id], c = this.w.targets(a.pts)[0], e = h.e = this.off(c) / v.e, p0 = this.#cm(a), k = (v.slow && p0 > v.slow[0] && p0 < v.slow[1] ? v.slow[2] : 1) * (e > 1 ? .4 : 1), p = Math.min(v.len, p0 + dt * v.spd * k);
    st.tr[a.id] = h.g = (p - (v.from || 0)) / (v.len - (v.from || 0)); q[0] += dt * Math.min(1, e); q[1] += dt; h.off = e > 1 ? h.off + dt : Math.max(0, h.off - dt * 2); this.w.sync(st, a.id);
    if (v.pop && p0 < v.pop && p >= v.pop) { this.snd.hit(420, .16, .3); this.ui.tick(v.in, true); }
    const ko = h.off > .7 ? v.bad : p > v.max ? v.deep || v.bad : null; if (ko) { st.tr[a.id] = 0; this.ptr.down = false; this.fail(ko, a); this.w.sync(st, a.id); this.save(); }
  }
  #stop(a) {
    const v = a.adv, p = this.#cm(a), q = this.st.qs[a.id]; if (p <= (v.from || 0) + .05) return;
    if (p >= v.win[0] && p <= v.win[1]) { this.ui.tick(v.ok, true); this.complete(a, clamp(1.08 - q[0] / q[1] * .5, .3, 1)); return; }
    this.ui.tick(p < v.pop ? v.dry : p < v.win[0] ? v.short : v.long || v.short, p < v.win[0]); this.save();
  }
  // inclinazione e punta della sonda mentre la si tiene: le calcola il distretto
  #sonda(a, p) {
    const c = this.w.targets(a.pts)[0]; if (!c) return; const r = this.hpT.clone().sub(c); r.addScaledVector(this.dir, -r.dot(this.dir)); const k = this.hold?.k === 'adv' ? 1 : 1 - smoothstep(r.length(), 1.4, 2.8), s = k > 0 && this.w.reg?.probe?.(a, r, this.#cm(a), this.hold?.k === 'adv'); if (!s) { this.hand.tdir = null; return; }
    p.lerp(s.p, k); if (s.d) { const d = TOOLS[this.tool].dir; this.hand.tdir = d && [0, 1, 2].map(i => lerp(d[i], s.d.getComponent(i), k)); }
  }
  // punta che corre sotto la pelle: quanto il puntatore sta avanti decide la velocita'; se si corre troppo la punta affonda. dive: { lead: cm, up, down, zones: [[da, a, quanto]], bad }
  #dive(d, a, P, f0, u, dt) {
    const st = this.st, v = a.dive, l = clamp(u - f0, 0, 1.5), t = f0 / P.L, z = v.zones.find(q => t > q[0] && t < q[1]), s = l - v.lead / (z ? z[2] : 1); d.dp = Math.max(0, (d.dp || 0) + dt * (s > 0 ? s * v.up : s * v.down)); d.hot = s > 0; st.dive = Math.min(1, d.dp); this.snd.run(null);
    if (d.dp > 1) { st.tr[a.id] = Math.max(0, t - .05); st.dive = 0; this.drag = null; this.ptr.down = false; this.fail(v.bad, a); this.w.sync(st, a.id); this.save(); return f0; }
    return Math.min(P.L, f0 + dt * a.spd * l / 1.5);
  }

  #life(dt) {
    const st = this.st, x = this.x, proc = this.proc;
    x.vent = st.vent;
    if (this.ph.apnea > 26 && this.ph.spo2 < 84 && this.t - (this.apT || -99) > 24) { this.apT = this.t; this.fail('vent_wait'); }
    const ck = proc.clock; if (ck ? this.D(ck.to) && !this.D('emostasi') : this.D('unclamp') && !this.D('dec_ao')) {
      let l = 0; for (const a of proc.ACTIONS) if (a.type === 'suture' && this.D(a.id)) l += Math.max(0, .92 - st.done[a.id]);
      st.blood += l * dt * 5; st.pool = clamp(st.pool + l * dt * .012 - dt * .002, 0, .75); this.w.tg.pool = st.pool;
    }
    const K = proc.CRISES && this.activeCrisis(), L = K && proc.CRISES[K].leak;
    if (L) {
      const calm = this.D(L.calm), r = L.rate[calm ? 1 : 0]; st.blood += dt * r;
      st.pool = clamp(st.pool + dt * r * .0016, 0, calm ? Math.max(.3, st.pool) : .8); this.w.tg.pool = st.pool;
      this.leakJetT = (this.leakJetT || 0) + dt;
      if (this.leakJetT > (L.vein ? .28 : calm ? 2.4 : 1.4)) {
        this.leakJetT = 0; const p = this.w.targets(L.at)[0];
        if (p && L.vein) { if (!calm) this.w.ooze(p, .7, .12, 4); }
        else if (p && r > 2) this.w.jet(p.clone(), new V3((Math.random() - .5) * 6, calm ? 8 : 16, 5), calm ? 70 : 170, calm ? .5 : 1, 1.8, .08);
      }
    }
    if (st.crises?.leak === 'active') {
      const hypo = !!this.D('cr_hypo');
      st.blood += dt * (hypo ? 6 : 20);
      st.pool = clamp(st.pool + dt * (hypo ? .012 : .032), 0, .82);
      this.w.tg.pool = st.pool;
      this.leakJetT = (this.leakJetT || 0) + dt;
      if (this.leakJetT > (hypo ? 2.6 : 1.55)) {
        this.leakJetT = 0;
        const p = this.w.targets(proc.id === 'cabg' ? 'aorto' : 'root')[0];
        if (p) this.w.jet(p.clone(), new V3((Math.random() - .5) * 6, hypo ? 9 : 17, 5), hypo ? 110 : 190, hypo ? .6 : 1.1, 1.8, .10);
      }
    }
    if (st.crises?.suckdown === 'active') {
      this.chatT = (this.chatT || 0) + dt;
      if (this.chatT > 1.35) { this.chatT = 0; this.snd.chatter?.(); }
    }
    if (st.pool > .5 && this.t - (this.poolT || -99) > 14) { this.poolT = this.t; this.note('I can’t see a thing. Suction.'); }
    if (this.lapse && this.byId.riperf) {
      st.perf += dt * 11;
      if (st.perf >= this.lapse) { this.lapse = 0; const a = this.byId.riperf; this.ui.say('Perfusion', proc.SAY.riperf(Math.round(st.perf))); this.complete(a, 1); }
    }
    if (x.wean) {
      this.cap = Math.min(5.2, this.cap + dt * .42);
      const over = clamp(((5 - x.flow) - this.cap) / 3, 0, 1);
      x.over += (over - x.over) * (1 - Math.exp(-dt * 1.6));
      this.ui.weanTick(this);
      if (x.over > .3) {
        this.bad = (this.bad || 0) + dt;
        if (this.bad > 2) { this.bad = 0; x.flow = 3; this.cap = Math.max(2, this.cap - .6); this.fail('destro', this.byId.svezza); this.ui.weanSet(3); st.wq = (st.wq ?? 1) - .25; }
      } else this.bad = 0;
      if (x.flow <= .02 && x.over < .06 && this.cap >= 5) { this.ui.wean(false); this.complete(this.byId.svezza, Math.max(.3, st.wq ?? 1)); }
    }
  }

  #touch() {
    const H = this.hand, w = this.w, h = this.hold, T = this.tool, dt = this.dtl, a = this.focus;
    let k = null, m = null;
    if (TOOLS[T].palpa) { const f = w.near(this.t); H.rest_(f, dt); H.tocca_(this.hpT, f, dt); }
    if (w.crankAt) { if (this.byId.divarica) this.byId.divarica.at = w.crankAt; if (this.byId.chiudi) this.byId.chiudi.at = w.crankAt; }
    w.unwind = h?.a.id === 'chiudi' ? h.g : 0;
    if (T === 'mano') {
      H.rest_(w.near(this.t), dt);
      if (this.proc.region) { /* nessuna presa speciale fuori dal torace */ }
      else if (h?.k === 'lift' || w.carry) { k = 'cuore'; w.p.sick.updateMatrixWorld(true); m = w.p.sick.matrixWorld; }
      else if (w.o.ret_l.visible && a?.id === 'chiudi' && (h || this.off(new V3(...a.at)) < 5)) { k = 'manovella'; m = w.knob(); }
    } else if (T === 'divaricatore' && !this.proc.region && w.o.ret_l.visible && a?.id === 'divarica' && (h || this.off(new V3(...a.at)) < 7)) { k = 'manovella'; m = w.knob(); }
    H.grab(k, m, dt);
  }

  #pose() {
    const a0 = this.focus; this.hand.via = this.w.reg?.via?.(this.camK, this.tool) || null;   // il distretto puo' chiedere un manico piu' dritto, per non attraversare quello che sta accanto
    const h = this.hold, T = this.tool, cut = this.drag && !this.drag.out; let yaw = 0, tilt = 0, open = .45; const p = this.hpT.clone();
    if (T === 'forbici') open = cut ? .64 + .3 * Math.sin(this.t * 17) : .65;
    else if (TOOLS[T].needle) open = 0;
    else if (T === 'clamp' || T === 'vclamp') open = .9;
    else if (T === 'pinza' || T === 'fettuccia' || TOOLS[T].node === 'forceps') open = .5;
    else if (T === 'piastre') { open = h ? 1.95 : 2.35; p.y -= h ? 1.9 : 1.2; }
    // il trapano resta nel foro: se il puntatore si sposta, lo strumento si inclina
    if (TOOLS[T].spin) {
      this.spin = (this.spin || 0) + this.dtl * (h?.k === 'drill' ? (this.vel || 0) * (TOOLS[T].orbit ? 4.6 : 46) : 0); this.hand.ang = this.spin; const d = TOOLS[T].dir;
      if (h?.k === 'drill') { const c = this.w.targets(h.a.pts)[0], k = .30 / h.a.tol, x = clamp((p.x - c.x) * k, -.5, .5), z = clamp((p.z - c.z) * k, -.5, .5); this.hand.tdir = [d[0] + x, d[1], d[2] + z]; p.copy(c); const j = (this.vel || 0) * .006; p.x += Math.sin(this.t * 71) * j; p.z += Math.cos(this.t * 83) * j; } else this.hand.tdir = null;
    }
    if (TOOLS[T].sonda) { if (a0?.adv && a0.tool.includes(T) && this.avail(a0)) this.#sonda(a0, p); else this.hand.tdir = null; }
    if (h?.k === 'stitch') yaw = (-.9 + h.g * 1.9) * .3;
    if (T === 'sega' && this.ptr.down) { p.x += Math.sin(this.t * 90) * .03; }
    // strumento a due maniglie: le mani stanno ai capi del filo, non sul puntatore
    let pr = null; const fa = this.focus; if (TOOLS[T].pair && this.w.reg?.strokeAt && fa?.type === 'stroke' && this.avail(fa)) { const L = this.w.targets(fa.pts), i = h?.k === 'stroke' ? h.i : L.reduce((m, q, j) => !this.st.part[fa.id]?.[j] && (m < 0 || this.off(q) < this.off(L[m])) ? j : m, -1); if (i >= 0) { const [A, B] = this.w.reg.strokeAt(fa, i, h?.k === 'stroke' ? h.x || 0 : 0); p.copy(A); pr = [this.w.reg.strokeDir(fa, i), B.clone().sub(A)]; } }
    if (TOOLS[T].mid) p.y -= TOOLS[T].mid;
    // campi stretti (collo, gamba): sullo schermo il puntatore corrisponde alla punta dell'indice, cosi' il palmo non copre la ferita
    if (this.proc.region && TOOLS[T].free) {
      const o = this.fo ??= new V3(5, 0, 6), l = this.fp ??= p.clone(), c = this.stage.cam.position, q = this.hand.b['index-finger-tip'].getWorldPosition(new V3()), k = (q.y - c.y) / Math.min(-1, l.y - c.y), g = 1 - Math.exp(-this.dtl * 7);
      if (this.fk) { o.x = clamp(o.x + (c.x + (l.x - c.x) * k - q.x) * g, -14, 14); o.z = clamp(o.z + (c.z + (l.z - c.z) * k - q.z) * g, -14, 14); }
      this.fk = 1; l.copy(p); p.x += o.x; p.z += o.z;
    } else this.fk = 0;
    const lift = this.ptr.down ? 0 : TOOLS[T].free ? .9 : .35; p.y += lift; if (TOOLS[T].free) p.y += .3;
    const vis = this.run || this.showHand; this.hand.root.visible = !!vis;
    if (TOOLS[T].needle) yaw = this.yw = (this.yw ?? -.27) + ((h?.k === 'stitch' ? yaw : -.27) - (this.yw ?? -.27)) * (1 - Math.exp(-this.dtl * 11));
    this.hand.place(p, yaw, tilt, h || cut ? 1 : 0, open, this.w.near(this.t), this.dtl, this.stage.cam.position);
    if (pr) { const d = pr[0], f = new V3(-d.z, 0, d.x); if (f.z < 0 || (Math.abs(f.z) < .35 && f.x < 0)) f.negate(); this.hand.root.position.copy(p); this.hand.pair(d, pr[1], d.clone().multiplyScalar(.75).addScaledVector(f, .66)); }
    if (this.hand.cur?.needle) this.hand.cur.needle.rotation.y = h?.k === 'stitch' ? (-.9 + h.g * 1.9) * .7 : -.3;
    this.#touch();
    const D = this.D, us = this.use ??= {}, act = this.run && this.ptr.down && (h || this.drag);
    if (act) us[T] = Math.min(1, (us[T] || 0) + this.dtl * .45);
    const gv = this.proc.gloves?.reduce((m, [k, v]) => D(k) ? Math.max(m, v) : m, D('fascia') ? .12 : D('cute') ? .08 : 0);
    const gl = clamp((gv !== undefined ? gv : D('espianto') || D('an_lima') ? .70 : D('can_ao') ? .58 : D('pericardio') ? .48 : D('sterno') ? .38 : D('fascia') ? .26 : D('cute') ? .18 : this.st.tr.cute ? .10 : 0) + this.st.blood / 6000, 0, 1);
    this.gl = (this.gl ?? gl) + (gl - (this.gl ?? gl)) * Math.min(1, this.dtl * 1.2);
    this.hand.un.uBl.value = this.gl;
    TB.value = clamp((us[T] || 0) * .8 + (D('sterno') ? .16 : 0), 0, 1);
  }

  #camera(dt) {
    if (this.run && this.focus?.dive && this.camK === this.focus.cam) this.cam.pz = this.w.targets(this.focus.dive.at)[0]?.z - CAMS[this.camK][1][2] || 0;   // la vista segue la punta
    const c = this.cam, S = this.stage, k = CAMS[this.run || this.dead ? this.camK : this.endCam || 'title'] || CAMS.main;
    const asp = innerWidth / innerHeight, fit = clamp((k[3] || 1.25) / asp, 1, 2.5), l = new V3(...k[1]), p = new V3(...k[0]).sub(l).multiplyScalar(fit * c.zoom).add(l);
    if (!this.run && !this.dead) { p.x += Math.sin(this.t * .12) * 3; p.z += Math.cos(this.t * .1) * 1.6; }
    p.x += c.px; p.z += c.pz; l.x += c.px; l.z += c.pz;
    // k[3]: formato sotto il quale la ripresa si allontana (di norma 1,25), per campi larghi che finirebbero sotto i pannelli
    // k[2]: campo visivo in gradi, per le riprese da lontano come al microscopio; allontanando la vista si torna a quello normale
    const fv = k[2] ? lerp(k[2], 31, smoothstep(c.zoom, 1.3, 3.4)) : 31;
    this.introT = Math.max(0, (this.introT || 0) - dt); const r = this.camSnap ? 1 : 1 - Math.exp(-dt * (this.introT ? 2.7 * smoothstep(3 - this.introT, 0, 2) : 2.7)); this.camSnap = false;
    c.p.lerp(p, r); c.l.lerp(l, r); c.fov = lerp(c.fov || 31, fv, r); if (Math.abs(S.cam.fov - c.fov) > .004) { S.cam.fov = c.fov; S.cam.updateProjectionMatrix(); } S.cam.position.copy(c.p); S.cam.up.set(0, 0, -1); S.cam.lookAt(c.l); S.head.target.position.copy(c.l); S.aim(this.w.reg?.lamp ? Math.max(0, c.l.z - 9.4) : 0, c.p.y);
  }

  report() {
    const st = this.st, proc = this.proc, ACTIONS = proc.ACTIONS;
    const q = ACTIONS.filter(a => a.type !== 'request' && this.D(a.id)).map(a => st.done[a.id]);
    const prec = q.reduce((a, b) => a + b, 0) / (q.length || 1);
    const w = [1, 2, 6, 14], pen = st.err.reduce((s, e) => s + w[e.sev], 0);
    const tm = proc.scoreTime(st);
    const sc = Math.round(clamp(45 * prec + 35 * Math.max(0, 1 - pen / 60) + 20 * tm - st.helps * 1.5, 0, 100));
    return {
      score: sc,
      prec: Math.round(prec * 100),
      isch: hm(st.isch),
      clock: hm(st.clock + st.real / 60),
      blood: proc.bloodK ? Math.round((st.blood + 180) * proc.bloodK) : Math.round(st.blood / 10) * 10 + 180,
      comp: st.err.filter(e => e.sev === 2).length,
      dead: st.err.filter(e => e.sev === 3).length,
      warn: st.err.filter(e => e.sev < 2).length,
      helps: st.helps,
      mode: st.mode,
      scenarioLabel: scenarioSummary(st.scenario, proc.id, proc.technique),
      tech: proc.techLabel,
      crisesHandled: (st.crisesLog || []).filter(e => e.resolved).length,
      crisesTotal: (st.crisesLog || []).length,
      sut: ACTIONS.filter(a => a.type === 'suture').map(a => [a.t, Math.round((st.done[a.id] || 0) * 100)]),
      worst: [...new Set(st.err.filter(e => e.sev > 1).map(e => e.t))],
      from: st.from || 0,
      note: proc.endNote?.(st) || '',
    };
  }

  finish() { this.run = false; this.snd.run(null); this.endCam = this.proc.region ? this.proc.VIEWS.at(-1)[0] : 'chest'; this.persist?.(null); const r = this.report(); this.record?.(r); setTimeout(() => this.ui.end(r), 1200); }
}

export const low = t => /^(Prolene|Trendelenburg|LIMA|SVG|LAD|RCA|ACT|TTF|TEE|Dacron|Doppler|[A-Z]{2})/.test(t) ? t : t.replace(/^./, c => c.toLowerCase());
export const hm = m => `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
