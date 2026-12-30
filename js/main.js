import * as THREE from 'three';
import { Stage } from './stage.js';
import { loadAll, Patient } from './anatomy.js';
import { Hand, metalEnv, TOOLS } from './tools.js';
import { World } from './scene.js';
import { Physio, Monitor, Sound } from './physio.js';
import { Game } from './game.js';
import { UI, icons } from './ui.js';
import { U } from './tissue.js';
import { CASES, UPCOMING_CASES, getCase } from './procedures/index.js';
import { mountGeometricBg } from './geom-bg.js';

// Register fine microvascular sutures for CABG before Hand & icon init
TOOLS.p60 = { ...TOOLS.p50, n: '6-0 Prolene' };
TOOLS.p70 = { ...TOOLS.p50, n: '7-0 Prolene' };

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
  if (bg3d) mountGeometricBg(bg3d, { period: 24, opacity: 0.9, activeCheck: () => document.body.classList.contains('menu') || document.body.classList.contains('boot') });
  document.body.classList.toggle('touch', matchMedia('(pointer:coarse)').matches);
  const qs = new URLSearchParams(location.search);
  let q = store.get(KEY + '-q'), auto = !Q.includes(q);
  if (auto) q = matchMedia('(pointer:coarse)').matches ? 'media' : 'alta';
  const forced = qs.get('q'); if (Q.includes(forced)) { q = forced; auto = false; }

  const stage = new Stage($('gl'), q);
  const got = await loadAll('assets/', f => {
    $('load_b').style.width = Math.min(100, f * 100) + '%';
    $('load_t').textContent = `Preparing the operating theatre: ${Math.min(99, Math.round(f * 100))}%`;
  });
  $('load_t').textContent = 'Turning on the surgical lamp';
  await new Promise(r => setTimeout(r, 30));

  const p = new Patient(got); stage.scene.add(p.g); metalEnv(stage.scene.environment);
  const hand = new Hand(got), w = new World(p, hand, got, stage.r);
  const FQ = { alta: 768, media: 640, bassa: 448 };
  const fl = +qs.get('fl'); if (fl >= 128 && fl <= 1024) for (const k in FQ) FQ[k] = fl;
  w.fluid.size(FQ[q]); stage.scene.add(w.bench);

  const initCase = getCase(qs.get('case') || qs.get('op') || store.get(KEY + '-case'));
  const ui = new UI(icons(stage, hand)), ph = new Physio(), snd = new Sound(), mon = new Monitor($('ecg'));
  const G = window.G = new Game({ stage, w, hand, ui, ph, snd, proc: initCase });
  ui.game = G;
  if (qs.has('hold')) G.manual = 1;

  const saveKey = () => `${KEY}-save-${G.proc.id}`;
  G.persist = s => { store.set(saveKey(), s); $('go_r').hidden = !s; };

  // Build Interactive Black Surgical Casebook grouped by medical specialty
  const caseList = $('cases');
  const nbCats = $('nb_cats');
  const nbCount = $('nb_count');
  const nbNote = $('nb_note');
  const allEntries = [
    ...CASES.map((c, idx) => ({ ...c, num: String(idx + 1).padStart(2, '0'), playable: true })),
    ...UPCOMING_CASES.map((c, idx) => ({ ...c, num: String(CASES.length + idx + 1).padStart(2, '0'), playable: false })),
  ];
  const specialties = ['All', ...new Set(allEntries.map(e => e.specialty))];
  let activeCat = 'All';

  if (nbCount) nbCount.textContent = `${CASES.length} LIVE · ${UPCOMING_CASES.length} SOON`;

  const renderCats = () => {
    if (!nbCats) return;
    nbCats.replaceChildren(...specialties.map(sp => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'nb-cat';
      b.role = 'tab';
      b.textContent = sp;
      b.setAttribute('aria-selected', sp === activeCat ? 'true' : 'false');
      b.onclick = () => { activeCat = sp; renderCats(); renderCases(); };
      return b;
    }));
  };

  const renderCases = () => {
    const filtered = activeCat === 'All' ? allEntries : allEntries.filter(e => e.specialty === activeCat);
    const groups = new Map();
    for (const item of filtered) {
      if (!groups.has(item.specialty)) groups.set(item.specialty, []);
      groups.get(item.specialty).push(item);
    }
    const nodes = [];
    for (const [spec, items] of groups) {
      const sec = document.createElement('div');
      sec.className = 'nb-group';
      const h = document.createElement('div');
      h.className = 'nb-group-h';
      h.textContent = spec;
      sec.appendChild(h);
      for (const c of items) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'nb-item' + (c.playable ? '' : ' soon');
        b.dataset.id = c.id;
        b.setAttribute('aria-pressed', c.playable && c.id === G.proc.id ? 'true' : 'false');
        const sub = c.playable ? `${c.aka} · ${c.stepsCount} steps · ${c.estTime}` : `${c.aka}`;
        const tag = c.playable ? (c.id === G.proc.id ? 'Active' : 'Open') : 'Soon';
        b.innerHTML = `<span class="nb-num">${c.num}</span><span><strong>${c.title}</strong><em>${sub}</em></span><span class="nb-tag">${tag}</span>`;
        b.onclick = () => {
          if (c.playable) {
            selectCase(c.id);
          } else if (nbNote) {
            nbNote.innerHTML = `<span><strong>${c.title}</strong> is planned — request or contribute protocols:</span><a href="/hub">Feedback Hub →</a>`;
          }
        };
        sec.appendChild(b);
      }
      nodes.push(sec);
    }
    caseList.replaceChildren(...nodes);
  };

  const selectCase = (id) => {
    const proc = getCase(id);
    G.setProc(proc);
    store.set(KEY + '-case', proc.id);
    const sm = $('sel_meta');
    if (sm) sm.innerHTML = `<b>${proc.code}</b> ${proc.title} <span>· ${proc.specialty} · ${proc.stepsCount} steps · ${proc.estTime}</span>`;
    $('lead').textContent = proc.lead;
    $('go_r').hidden = !store.get(saveKey());
    renderCases();
    // Sync query param without reloading
    try {
      const url = new URL(location.href);
      url.searchParams.set('case', proc.id);
      history.replaceState(null, '', url);
    } catch { /* noop */ }
  };

  renderCats();

  // Title background scene: open chest, beating heart
  const title = () => {
    clearTimeout(ui.ft);
    G.run = G.dead = false; G.x.flow = 0; G.x.vent = 1; G.x.wean = false; G.endCam = 'title';
    G.st = {
      caseId: G.proc.id, mode: 'guida',
      done: Object.fromEntries(['cute', 'fascia', 'vent_off', 'sterno', 'vent_on', 'divarica', 'pericardio', 'culla'].map(k => [k, 1])),
      part: {}, tr: {}, bites: {}, qs: {}, crank: 1, pool: 0, blood: 0, err: [], isch: 0, perf: 0,
    };
    ph.reset(G.st, G.D); w.sickOff.set(0, 0, 0); w.sync(G.st); w.snap(); G.camSnap = true;
    document.body.classList.add('menu'); snd.pumpOn?.(0); snd.flat(false);
    $('go_r').hidden = !store.get(saveKey());
  };

  renderCases();
  selectCase(initCase.id);
  title();

  const begin = (mode, phase, saved) => {
    if (saved?.caseId && saved.caseId !== G.proc.id) selectCase(saved.caseId);
    snd.start(); $('start').scrollTop = 0;
    G.start(mode, phase, saved);
    mon.size(); G.camSnap = true;
    if (G.st.flow) snd.pumpOn(1);
  };

  $('go_g').onclick = () => begin('guida', +$('from').value);
  $('go_p').onclick = () => begin('primario', +$('from').value);
  $('go_r').onclick = () => {
    try { begin(null, 0, JSON.parse(store.get(saveKey()))); }
    catch { store.set(saveKey(), null); $('go_r').hidden = true; }
  };
  $('go_s').onclick = () => $('d_src').showModal();
  $('s_x').onclick = () => $('d_src').close();
  $('b_menu').onclick = () => $('b_menu').setAttribute('aria-expanded', $('menu').classList.toggle('open'));
  $('b_exit').onclick = () => { ui.close(); title(); };
  $('help').onclick = () => G.help();
  $('bench').onclick = () => G.toggleBench();
  $('f_b').onclick = () => { $('d_fail').close(); G.retry(); };
  $('d_fail').oncancel = e => { e.preventDefault(); $('f_b').click(); };
  $('f_x').onclick = () => { $('d_fail').close(); title(); };
  $('e_b').onclick = () => { $('d_end').close(); title(); };
  $('d_end').oncancel = () => title();
  $('e_c').onclick = async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(ui.shareTxt); } catch { ok = false; }
    $('e_c').textContent = ok ? 'Copied' : 'Copy failed';
    setTimeout(() => $('e_c').textContent = 'Copy the result', 1800);
  };
  $('b_snd').onclick = () => { snd.mute(!snd.off); $('b_snd').setAttribute('aria-pressed', !snd.off); };
  const setQ = v => { stage.setQuality(v); w.fluid.size(FQ[v]); w.seed = 1; layout(); $('b_q').textContent = 'Graphics: ' + QN[v]; };
  $('b_q').textContent = 'Graphics: ' + QN[q];
  $('b_q').onclick = () => { auto = false; const v = Q[(Q.indexOf(stage.q) + 1) % 3]; store.set(KEY + '-q', v); setQ(v); };

  // --- pointer & keyboard controls
  const gl = $('gl'), pt = G.ptr, lift = 84;
  const pos = e => { pt.x = e.clientX / innerWidth * 2 - 1; pt.y = 1 - (e.clientY - (e.pointerType === 'touch' ? lift : 0)) / innerHeight * 2; };
  let pan = null; const tp = new Map();
  gl.addEventListener('pointermove', e => {
    if (pan && e.pointerId === pan.id) { const k = .045 * G.cam.zoom; G.cam.px = Math.max(-6, Math.min(6, G.cam.px - (e.clientX - pan.x) * k)); G.cam.pz = Math.max(-6, Math.min(6, G.cam.pz - (e.clientY - pan.y) * k)); pan.x = e.clientX; pan.y = e.clientY; return; }
    if (e.pointerType === 'touch' && tp.size > 1) { const o = tp.get(e.pointerId); if (o) { const other = [...tp].find(([i]) => i !== e.pointerId)[1], d0 = Math.hypot(o.x - other.x, o.y - other.y); o.x = e.clientX; o.y = e.clientY; const d1 = Math.hypot(o.x - other.x, o.y - other.y); G.cam.zoom = Math.max(.55, Math.min(1.35, G.cam.zoom * d0 / Math.max(d1, 1))); } return; }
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
  gl.addEventListener('wheel', e => { e.preventDefault(); G.cam.zoom = Math.max(.55, Math.min(1.35, G.cam.zoom * Math.exp(e.deltaY * .0011))); }, { passive: false });
  const ab = $('act'); ab.addEventListener('pointerdown', e => { e.preventDefault(); ab.setPointerCapture(e.pointerId); pt.down = true; });
  for (const n of ['pointerup', 'pointercancel']) ab.addEventListener(n, () => pt.down = false);
  addEventListener('keydown', e => {
    if (!G.run || e.target.closest?.('dialog,input,select')) return;
    if (e.key === 'Shift') G.steady = G.breath > .15;
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); pt.down = true; }
    const n = +e.key; if (n >= 1 && n <= 9 && G.tray[n - 1]) G.setTool(G.tray[n - 1]);
    if (e.key === 'h') G.help();
  });
  addEventListener('keyup', e => { if (e.key === 'Shift') G.steady = false; if (e.code === 'Space') pt.down = false; });
  addEventListener('blur', () => { pt.down = false; G.steady = false; tp.clear(); });

  const layout = () => { const h = innerHeight, small = innerWidth <= 820; stage.cam.setViewOffset(innerWidth, h, G.run || small ? 0 : -innerWidth * .19, G.run ? (small ? h * .05 : 30) : (small ? h * .25 : h * .02), innerWidth, h); };
  addEventListener('resize', () => { layout(); mon.size(); }); let lay = null;

  let last = performance.now(), acc = 0, n = 0, pause = false;
  document.addEventListener('visibilitychange', () => { pause = document.hidden; last = performance.now(); if (pause) snd.a?.suspend?.(); else if (G.run) snd.a?.resume?.(); });
  const frame = now => {
    requestAnimationFrame(frame); if (pause || G.manual) return;
    const raw = Math.max(0, Math.min(.25, (now - last) / 1000)); last = now;
    if (!G.run) return;
    tick(Math.min(raw, .05), now / 1000);
    if (auto && now > 3000) { acc += raw; if (++n === 50) { const f = acc / n; acc = n = 0; if (f > .030) { const i = Q.indexOf(stage.q); if (i < 2) setQ(Q[i + 1]); else if (stage.scale > .6) { stage.scale *= .85; stage.resize(); layout(); } else auto = false; } } }
  };
  const tick = (dt, t) => {
    if (lay !== G.run) { lay = G.run; layout(); }
    G.slow = Math.max(0, (G.slow || 0) - dt); const k = G.slow > 0 ? .6 : 1;
    U.uTime.value = t; G.step(dt * k);
    if (G.run) { mon.draw(ph, dt * k); ui.nums(G, G.t); }
    ui.draw(G); w.flow(dt * k); stage.render(t);
  };
  G.tick = tick; G.title = title;
  window.claude?.hot?.snapshot?.(() => ({ save: G.run ? G.cp : null }));
  $('load').hidden = true; $('go').hidden = false; document.body.classList.remove('boot');
  if (data?.save) { try { begin(null, 0, JSON.parse(data.save)); } catch { title(); } }
  window.ready = 1; requestAnimationFrame(frame);
}

const go = d => boot(d || {}).catch(e => { console.error(e); $('load_t').textContent = 'The operating theatre didn’t load. You need a browser with WebGL 2: try reloading the page.'; });
if (window.claude?.hot?.ready) window.claude.hot.ready(go); else go(window.claude?.hot?.data ?? {});
