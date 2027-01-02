import * as THREE from 'three';
import { Stage } from './stage.js';
import { loadAll, Patient } from './anatomy.js';
import { Hand, metalEnv } from './tools.js';
import { World } from './scene.js';
import { Physio, Monitor, Sound } from './physio.js';
import { Game } from './game.js';
import { UI, icons, fillSources } from './ui.js';
import { U } from './tissue.js';
import { CASES, UPCOMING_CASES, getCase, resolveTechnique } from './procedures/index.js';
import { mountGeometricBg } from './geom-bg.js';
import { mountNotebook } from './notebook.js';
import { sfx } from './sfx.js';
import { mountTour } from './tour.js';
import { mountCookieBanner } from './cookie.js';
import { addResult, readLog, recordLine, suggest } from './progress.js';
import { Voices, hasVoices } from './voices.js';
import { deviceKind, holdsUp } from './device.js';
import { mountReport } from './report.js';

const $ = i => document.getElementById(i);
const KEY = 'opusmed-v1';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* noop */ } },
};
const Q = ['alta', 'media', 'bassa'], QN = { alta: 'high', media: 'medium', bassa: 'low' };

async function boot(data) {
  document.body.classList.add('menu');
  const bg3d = $('bg3d');
  if (bg3d) mountGeometricBg(bg3d, { period: 24, opacity: 0.9, activeCheck: () => document.body.classList.contains('menu') && !document.body.classList.contains('boot') });
  document.body.classList.toggle('touch', matchMedia('(pointer:coarse)').matches);
  const qs = new URLSearchParams(location.search);
  const explicitCase = qs.get('case') || qs.get('op');
  let selectedId = getCase(explicitCase || store.get(KEY + '-case')).id;
  let G = null, begin = null;
  const saveKey = (id = selectedId) => `${KEY}-save-${id}`;

  const selectCase = (id) => {
    const proc = getCase(id);
    selectedId = proc.id;
    if (G) G.setProc(proc); else fillSources(proc);
    store.set(KEY + '-case', proc.id);
    try {
      const url = new URL(location.href);
      url.searchParams.set('case', proc.id);
      history.replaceState(null, '', url);
    } catch { /* noop */ }
  };

  let savedScenario = null;
  try { savedScenario = JSON.parse(store.get(KEY + '-scenario') || 'null'); } catch { savedScenario = null; }

  // Mount notebook immediately at 0ms so user can browse/open cover while 3D theatre loads
  const notebook = mountNotebook({
    container: $('notebook'),
    cases: CASES,
    upcoming: UPCOMING_CASES,
    getActiveId: () => selectedId,
    onSelectCase: selectCase,
    initialScenario: savedScenario,
    onScenarioChange: (sc) => { store.set(KEY + '-scenario', JSON.stringify(sc)); },
    onLaunch: (id, mode, phase, scenario) => {
      if (!G || !begin) return;
      if (id !== G.proc.id) selectCase(id);
      begin(mode, phase, null, scenario);
    },
    onResume: (id) => {
      if (!G || !begin) return;
      if (id !== G.proc.id) selectCase(id);
      try { begin(null, 0, JSON.parse(store.get(saveKey(id)))); }
      catch { store.set(saveKey(id), null); notebook.sync(); }
    },
    hasSave: (id) => !!store.get(saveKey(id)),
    getLog: () => readLog(store, CASES),
    onOpenSources: () => $('d_src').showModal(),
    openCaseId: explicitCase || null,
  });

  // Anchored spotlight coachmark walkthrough (opened right after splash lifts)
  let canOperate = true;
  const tour = mountTour({ notebook, replayStartBtn: $('start_tour'), replayOrBtn: $('b_guide'), canOperate: () => canOperate });

  const snd = new Sound();
  // Sync persisted audio mute state across Start screen, Notebook, HUD, and /hub
  const syncSndUI = () => {
    const on = !snd.off;
    $('b_snd').setAttribute('aria-pressed', String(on));
    const ss = $('start_snd'), si = $('start_snd_ico');
    if (ss) ss.setAttribute('aria-pressed', String(on));
    if (si) si.innerHTML = on
      ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'
      : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
  };
  const toggleSnd = () => {
    const nextMuted = !snd.off;
    snd.mute(nextMuted);
    sfx.setMuted(nextMuted);
    syncSndUI();
    if (!nextMuted) sfx.click();
  };
  if (sfx.isMuted()) snd.mute(true);
  syncSndUI();
  if ($('start_snd')) $('start_snd').onclick = toggleSnd;

  // Subtle tactile clicks on start-screen action links
  document.querySelectorAll('#start .bmc-row a, #start .start-utils .bmc, #start .om-theme').forEach(a => {
    a.addEventListener('pointerdown', () => sfx.click());
  });

  $('s_x').onclick = () => { sfx.click(); $('d_src').close(); };
  // Il sipario si alza sulla landing; al primo arrivo parte la visita guidata
  const reveal = () => {
    document.body.classList.remove('boot');
    const sp = $('splash');
    if (sp) requestAnimationFrame(() => { sp.classList.add('out'); setTimeout(() => sp.remove(), 500); });
  };
  const welcome = () => setTimeout(() => {
    if (!document.body.classList.contains('menu')) return;
    tour.openStartIfFirstVisit(); mountCookieBanner({ hideWhenOperating: true });
  }, 360);
  const block = why => { canOperate = false; notebook.setBlocked(why); };

  // Telefoni: qui non si opera, quindi la sala operatoria (oltre 10 MB) non viene nemmeno scaricata
  const kind = deviceKind();
  if (kind === 'phone') {
    block({ title: 'Open it on a computer or tablet to operate', body: 'Operations do not run on phones. Here you can still read every case, its sources and the community forum.' });
    fillSources(getCase(selectedId)); reveal(); welcome(); window.ready = 1; return;
  }

  let q = store.get(KEY + '-q'), auto = !Q.includes(q);
  if (auto) q = matchMedia('(pointer:coarse)').matches ? 'media' : 'alta';
  const forced = qs.get('q'); if (Q.includes(forced)) { q = forced; auto = false; }

  const stage = new Stage($('gl'), q);
  const got = await loadAll('assets/');
  await new Promise(r => setTimeout(r, 30));

  const p = new Patient(got); stage.scene.add(p.g); metalEnv(stage.scene.environment);
  const hand = new Hand(got), w = new World(p, hand, got, stage.r);
  const FQ = { alta: 768, media: 640, bassa: 448 };
  const fl = +qs.get('fl'); if (fl >= 128 && fl <= 1024) for (const k in FQ) FQ[k] = fl;
  w.fluid.size(FQ[q]); p.sac.low = q === 'bassa'; stage.scene.add(w.bench);

  const initCase = getCase(selectedId);
  const ui = new UI(icons(stage, hand)), ph = new Physio(), mon = new Monitor($('ecg'));
  G = window.G = new Game({ stage, w, hand, ui, ph, snd, proc: initCase });
  ui.game = G;
  if (qs.has('hold')) G.manual = 1;

  // fine intervento: salva il risultato nel browser e prepara il consiglio per la prossima operazione
  let next = null;
  G.record = r => {
    const x = addResult(store, CASES, G.proc.id, r, G.proc.technique);
    r.saved = recordLine(x); r.next = next = suggest(CASES, G.proc.id, r, x.log);
  };

  // voci registrate della squadra, solo dove esistono
  const voices = ui.voices = new Voices(snd);
  const syncVoice = () => { $('b_voice').hidden = !hasVoices(G.proc); $('b_voice').setAttribute('aria-pressed', String(!voices.off)); };

  G.persist = s => { store.set(saveKey(G.proc.id), s); notebook.sync(); };

  // The vascular fields are modelled on first use (about a second on a laptop, a few on a phone): say so instead of freezing silently
  const prep = document.createElement('div'); prep.id = 'prep'; prep.hidden = true; prep.setAttribute('role', 'status'); prep.textContent = 'Preparing the operative field…'; document.body.append(prep);
  let busy = false;
  begin = (mode, phase, saved, scenario = null) => {
    if (busy) return;
    tour.close();
    if (saved?.caseId && saved.caseId !== G.proc.id) selectCase(saved.caseId);
    snd.start(); $('start').scrollTop = 0;
    const go = () => {
      voices.load(resolveTechnique(G.proc, tech));
      G.start(mode, phase, saved, scenario);
      mon.size(); G.camSnap = true; syncVoice(); if (!saved && !phase) G.opening();
      if (G.st.flow) snd.pumpOn(1);
      tour.openOrIfFirstVisit();
    };
    const tech = saved ? saved.tech : scenario?.tech?.[G.proc.id];
    if (!w.needs(resolveTechnique(G.proc, tech))) { go(); return; }
    busy = true; prep.hidden = false;
    setTimeout(() => { try { go(); } finally { busy = false; prep.hidden = true; } }, 60);
  };

  // Title background scene
  const title = () => {
    clearTimeout(ui.ft); voices.stop(); G.setProc(getCase(G.proc.id));
    G.run = G.dead = false; G.x.flow = 0; G.x.vent = 1; G.x.wean = false; G.endCam = 'title';
    G.st = {
      caseId: G.proc.id, mode: 'guida',
      done: Object.fromEntries(['cute', 'fascia', 'vent_off', 'sterno', 'vent_on', 'divarica', 'pericardio', 'culla'].map(k => [k, 1])),
      part: {}, tr: {}, bites: {}, qs: {}, crank: 1, pool: 0, blood: 0, err: [], isch: 0, perf: 0,
    };
    ph.reset(G.st, G.D); w.sickOff.set(0, 0, 0); w.sync(G.st); w.snap(); G.camSnap = true;
    document.body.classList.add('menu'); snd.pumpOn?.(0); snd.flat(false);
    notebook.sync();
  };

  G.setProc(initCase);
  title();

  $('b_menu').onclick = () => { sfx.click(); $('b_menu').setAttribute('aria-expanded', $('menu').classList.toggle('open')); };
  $('b_exit').onclick = () => { sfx.bookClose(); ui.close(); title(); };
  $('help').onclick = () => { sfx.click(); G.help(); };
  // segnalazione di un errore: mentre si scrive, l'operazione e i suoni della sala si fermano
  mountReport({
    game: () => G, store, key: KEY + '-reporter',
    onPause: late => { G.halt = true; pt.down = false; G.steady = false; ui.close(); if (late) clearTimeout(ui.ft); snd.a?.suspend?.(); },
    onResume: late => { G.halt = false; snd.a?.resume?.(); if (late) $('d_fail').showModal(); },
  });
  $('bench').onclick = () => { sfx.click(); G.toggleBench(); };
  $('f_b').onclick = () => { sfx.click(); $('d_fail').close(); G.retry(); };
  $('d_fail').oncancel = e => { e.preventDefault(); $('f_b').click(); };
  $('f_x').onclick = () => { sfx.click(); $('d_fail').close(); title(); };
  $('e_b').onclick = () => { sfx.click(); $('d_end').close(); title(); };
  $('e_n').onclick = () => { sfx.select(); $('d_end').close(); title(); if (next) { notebook.show(next.id, next.tech); $('notebook').scrollIntoView({ block: 'start' }); } };
  $('d_end').oncancel = () => title();
  $('e_c').onclick = async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(ui.shareTxt); } catch { ok = false; }
    ok ? sfx.success() : sfx.error();
    $('e_c').textContent = ok ? 'Copied' : 'Copy failed';
    setTimeout(() => $('e_c').textContent = 'Copy the result', 1800);
  };
  $('b_snd').onclick = toggleSnd;
  $('b_voice').onclick = () => { sfx.tab(); voices.set(voices.off); syncVoice(); };
  const setQ = v => { stage.setQuality(v); w.fluid.size(FQ[v]); p.sac.low = v === 'bassa'; w.seed = 1; layout(); $('b_q').textContent = 'Graphics: ' + QN[v]; };
  $('b_q').textContent = 'Graphics: ' + QN[q];
  $('b_q').onclick = () => { sfx.tab(); auto = false; const v = Q[(Q.indexOf(stage.q) + 1) % 3]; store.set(KEY + '-q', v); setQ(v); };

  // --- pointer & keyboard controls
  const gl = $('gl'), pt = G.ptr, lift = 84;
  const pos = e => { pt.x = e.clientX / innerWidth * 2 - 1; pt.y = 1 - (e.clientY - (e.pointerType === 'touch' ? lift : 0)) / innerHeight * 2; };
  let pan = null; const tp = new Map();
  gl.addEventListener('pointermove', e => {
    if (pan && e.pointerId === pan.id) { const k = .045 * G.cam.zoom; const lz = G.w.reg?.lz ?? 6; G.cam.px = Math.max(-6, Math.min(6, G.cam.px - (e.clientX - pan.x) * k)); G.cam.pz = Math.max(-lz, Math.min(lz, G.cam.pz - (e.clientY - pan.y) * k)); pan.x = e.clientX; pan.y = e.clientY; return; }
    if (e.pointerType === 'touch' && tp.size > 1) { const o = tp.get(e.pointerId); if (o) { const other = [...tp].find(([i]) => i !== e.pointerId)[1], d0 = Math.hypot(o.x - other.x, o.y - other.y); o.x = e.clientX; o.y = e.clientY; const d1 = Math.hypot(o.x - other.x, o.y - other.y); G.zoomTo(G.cam.zoom * d0 / Math.max(d1, 1)); } return; }
    pos(e);
  });
  gl.addEventListener('pointerdown', e => {
    if (!G.run) return; snd.start(); document.body.classList.toggle('touch', e.pointerType === 'touch');
    if (e.pointerType === 'touch') { tp.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (tp.size === 1) pos(e); return; }
    if (e.button) { pan = { id: e.pointerId, x: e.clientX, y: e.clientY }; gl.setPointerCapture(e.pointerId); return; }
    pos(e); pt.down = true; gl.setPointerCapture(e.pointerId);
  });
  const up = e => { tp.delete(e.pointerId); if (pan?.id === e.pointerId) { pan = null; return; } if (e.pointerType !== 'touch') pt.down = false; };
  gl.addEventListener('pointerup', up); gl.addEventListener('pointercancel', up);
  gl.addEventListener('contextmenu', e => e.preventDefault());
  gl.addEventListener('wheel', e => { e.preventDefault(); G.zoomTo(G.cam.zoom * Math.exp(e.deltaY * .0011)); }, { passive: false });
  // Mobile/touch analog Use-joystick: press to activate tool & slide thumb with surgical precision
  const ab = $('act'), knob = $('act_knob');
  const joy = { id: null, x0: 0, y0: 0, vx: 0, vy: 0, maxR: 34 };
  const resetJoy = () => {
    joy.id = null; joy.vx = 0; joy.vy = 0; pt.down = false;
    ab.classList.remove('on');
    if (knob) knob.style.transform = '';
  };
  ab.addEventListener('pointerdown', e => {
    if (!G.run) return;
    e.preventDefault();
    snd.start();
    ab.setPointerCapture(e.pointerId);
    joy.id = e.pointerId;
    joy.x0 = e.clientX;
    joy.y0 = e.clientY;
    joy.vx = 0;
    joy.vy = 0;
    pt.down = true;
    ab.classList.add('on');
  });
  ab.addEventListener('pointermove', e => {
    if (joy.id !== e.pointerId) return;
    e.preventDefault();
    const dx = e.clientX - joy.x0, dy = e.clientY - joy.y0;
    const dist = Math.hypot(dx, dy);
    const maxR = joy.maxR;
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0.001 ? (dx / dist) * (clamped / maxR) : 0;
    const ny = dist > 0.001 ? (dy / dist) * (clamped / maxR) : 0;
    if (knob) knob.style.transform = `translate(${(nx * 24).toFixed(1)}px, ${(ny * 24).toFixed(1)}px)`;
    const mag = Math.hypot(nx, ny);
    const dead = 0.15;
    if (mag <= dead) { joy.vx = 0; joy.vy = 0; return; }
    // Quadratic micro-surgical curve + aspect-corrected pixel speed (isotropic on portrait & landscape)
    const scaled = Math.pow((mag - dead) / (1 - dead), 2.0);
    const pxSpeed = 145; // max px/sec at full deflection (~36 px/sec at half deflection)
    joy.vx = (nx / mag) * scaled * (pxSpeed * 2 / Math.max(320, innerWidth));
    joy.vy = (ny / mag) * scaled * (pxSpeed * 2 / Math.max(320, innerHeight));
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    ab.addEventListener(n, e => { if (joy.id === e.pointerId) resetJoy(); });
  }
  addEventListener('keydown', e => {
    if (!G.run || e.target.closest?.('dialog,input,select')) return;
    if (e.key === 'Shift') G.steady = G.breath > .15;
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); pt.down = true; }
    const n = +e.key; if (n >= 1 && n <= 9 && G.tray[n - 1]) G.setTool(G.tray[n - 1]);
    if (e.key === 'h') G.help();
  });
  addEventListener('keyup', e => { if (e.key === 'Shift') G.steady = false; if (e.code === 'Space') pt.down = false; });
  addEventListener('blur', () => { resetJoy(); G.steady = false; tp.clear(); });

  const layout = () => { const h = innerHeight, small = innerWidth <= 820; stage.cam.setViewOffset(innerWidth, h, G.run || small ? 0 : -innerWidth * .19, G.run ? (small ? h * .05 : 30) : (small ? h * .25 : h * .02), innerWidth, h); };
  addEventListener('resize', () => { layout(); mon.size(); }); let lay = null;

  let last = performance.now(), acc = 0, n = 0, pause = false, stalled = false, f0 = 0, q0 = '';
  document.addEventListener('visibilitychange', () => { pause = document.hidden; last = performance.now(); if (pause) snd.a?.suspend?.(); else if (G.run && !G.halt) snd.a?.resume?.(); });
  const frame = now => {
    requestAnimationFrame(frame); if (pause || G.halt || G.manual) return;
    const raw = Math.max(0, Math.min(.25, (now - last) / 1000)); last = now;
    if (!G.run) return;
    tick(Math.min(raw, .05), now / 1000);
    // grafica automatica. Un singolo blocco (il caricamento) non conta; se neanche al minimo i fotogrammi accelerano e restano a 30 esatti, il limite e' dello schermo (risparmio energetico): si torna alla qualita' di partenza
    const stall = raw >= .2 && !stalled; stalled = raw >= .2;
    if (auto && now > 3000 && !stall) { acc += raw; if (++n === 50) { const f = acc / n; acc = n = 0;
      if (f > .030) { const i = Q.indexOf(stage.q), cap = v => Math.abs(v - 1 / 30) < .0015; if (!f0) { f0 = f; q0 = stage.q; }
        if (i < 2) setQ(Q[i + 1]); else if (cap(f) && cap(f0)) { auto = false; setQ(q0); } else if (stage.scale > .6) { stage.scale *= .85; stage.resize(); layout(); } else auto = false; } } }
  };
  const tick = (dt, t) => {
    if (lay !== G.run) { lay = G.run; layout(); }
    if (joy.id !== null && G.run) {
      pt.x = Math.max(-0.96, Math.min(0.96, pt.x + joy.vx * dt));
      pt.y = Math.max(-0.96, Math.min(0.96, pt.y - joy.vy * dt));
    }
    G.slow = Math.max(0, (G.slow || 0) - dt); const k = G.slow > 0 ? .6 : 1;
    U.uTime.value = t; G.step(dt * k);
    if (G.run) { mon.draw(ph, dt * k); ui.nums(G, G.t); }
    ui.draw(G); w.flow(dt * k); stage.render(t);
  };
  G.tick = tick; G.title = title;
  window.claude?.hot?.snapshot?.(() => ({ save: G.run ? G.cp : null }));
  // Tablet: prima di aprire si misura la velocita' sulla scena vera, poi si torna alla grafica scelta
  if (kind === 'tablet') {
    const gl = stage.r.getContext(), px = new Uint8Array(4), q0 = stage.q, s0 = stage.scale; let t = 0;
    const ok = await holdsUp(() => { tick(1 / 40, t += 1 / 40); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }, k => { stage.scale = k ? .52 : 1; setQ('bassa'); });
    stage.scale = s0; setQ(q0); title();
    if (!ok) block({ title: 'This tablet is too slow to operate', body: 'Open Opus Med on a computer or on a faster tablet. If other apps are open, close them and reload this page.' });
  }
  notebook.setReady(canOperate);
  reveal();
  if (data?.save && canOperate) { try { begin(null, 0, JSON.parse(data.save)); } catch { title(); } }
  else welcome();
  window.ready = 1; requestAnimationFrame(frame);
}

const go = d => boot(d || {}).catch(e => {
  console.error(e);
  const sp = $('splash');
  if (sp) {
    const msg = document.createElement('p');
    msg.style.cssText = 'max-width:340px;text-align:center;font-size:14px;color:#525d68;padding:0 20px';
    msg.textContent = 'The operating theatre didn’t load. You need a browser with WebGL 2: try reloading the page.';
    sp.appendChild(msg);
  }
});
if (window.claude?.hot?.ready) window.claude.hot.ready(go); else go(window.claude?.hot?.data ?? {});
