// Real ring-bound 3D flip-page black surgical notebook.
// Page 0: Ultra-minimal matte-black linen cover (zero clutter).
// Pages 1..6: Ruled paper interior pages (Preface, Index, Chapters I-IV).
// Clicking any live procedure flips forward onto its Operative Launch Sheet inside the notebook!

import { sfx } from './sfx.js';
import { COMPLICATIONS, DEFAULT_SCENARIO, normalizeScenario, applies, badgeOf, sourceOf } from './scenarios.js';
import { resolveTechnique } from './procedures/index.js';

// guide scritte (cartella procedures/), leggibili anche dove non si puo' operare
const GUIDE = { 'heart-transplant': 'heart-transplant', cabg: 'cabg', 'carotid-cea': 'carotid-endarterectomy', 'fempop-bypass': 'femoro-popliteal-bypass', coarctation: 'neonatal-coarctation-repair', pyloromyotomy: 'pyloromyotomy', 'chronic-subdural': 'chronic-subdural-hematoma', 'vp-shunt': 'ventriculoperitoneal-shunt', 'acute-epidural': 'acute-epidural-hematoma' };

export function mountNotebook({
  container,
  cases,
  upcoming,
  getActiveId,
  onSelectCase,
  onLaunch,
  onResume,
  hasSave,
  getLog = () => ({}),
  onOpenSources,
  openCaseId = null,
  initialScenario = null,
  onScenarioChange = null,
}) {
  if (!container) return { sync() {}, setReady() {} };

  const all = [
    ...cases.map((c, i) => ({ ...c, num: String(i + 1).padStart(2, '0'), playable: true })),
    ...upcoming.map((c, i) => ({ ...c, num: String(cases.length + i + 1).padStart(2, '0'), playable: false })),
  ];

  const liveIn = (page) => cases.filter(c => PAGES[page].specs.includes(c.specialty)).length;
  const bySpec = (specs) => all.filter(c => specs.includes(c.specialty));

  const PAGES = [
    { id: 'cover',       tab: 'Cover', isCover: true, running: '', folio: '' },
    { id: 'preface',     tab: 'Pref.', running: 'PREFACE', folio: '01' },
    { id: 'index',       tab: 'Index', running: 'TABLE OF CONTENTS', folio: '02' },
    { id: 'cardiac',     tab: 'I',     running: 'CH. I · CARDIAC SURGERY', folio: '03', specs: ['Cardiac Surgery'] },
    { id: 'pediatric',   tab: 'II',    running: 'CH. II · PEDIATRIC SURGERY', folio: '04', specs: ['Pediatric Surgery', 'Pediatric Cardiac'] },
    { id: 'vascular',    tab: 'III',   running: 'CH. III · VASCULAR & AORTIC', folio: '05', specs: ['Vascular & Aortic'] },
    { id: 'traumaneuro', tab: 'IV',    running: 'CH. IV · TRAUMA & NEURO', folio: '06', specs: ['Trauma Surgery', 'Neurosurgery'] },
  ];

  // State: either browsing a numbered page (cur 0..6, detailCase = null)
  // OR viewing a specific procedure's Operative Launch Sheet (detailCase = proc object)
  let cur = 0; // Starts closed on the ultra-minimal matte-black cover
  let returnPage = 3;
  let detailCase = openCaseId ? (cases.find(c => c.id === openCaseId) || null) : null;
  if (detailCase) cur = returnPage = Math.max(3, PAGES.findIndex(p => p.specs?.includes(detailCase.specialty)));

  let ready = false, blocked = null;   // blocked: motivo per cui qui non si opera ({ title, body }), vedi js/device.js
  let turning = false;
  let flipTimer = 0;
  let plannedNotice = '';
  let scenario = normalizeScenario(initialScenario || DEFAULT_SCENARIO());
  const emitScenario = () => onScenarioChange?.(normalizeScenario(scenario));

  const ringsHtml = Array.from({ length: 11 }, () => '<span class="nb-ring"><i></i><u></u></span>').join('');
  container.innerHTML = `
    <div class="nb-rings" aria-hidden="true">${ringsHtml}</div>
    <div class="nb-ribbon" aria-hidden="true"></div>
    <div class="nb-stage">
      <div class="nb-leaf nb-under" aria-hidden="true"></div>
      <div class="nb-leaf nb-front"></div>
      <button type="button" class="nb-curl" aria-label="Turn page" title="Turn page"></button>
    </div>
  `;

  const frontEl = container.querySelector('.nb-front');
  const underEl = container.querySelector('.nb-under');
  const curlBtn = container.querySelector('.nb-curl');

  function renderItemRow(c, activeId) {
    const isActive = c.playable && c.id === activeId, best = c.playable && getLog()[c.id];
    const sub = c.playable ? `${c.aka} · ${c.stepsCount} steps · ${c.techniques ? `${c.techniques.length} techniques` : c.estTime}` : `${c.aka} · Planned`;
    const tag = best ? `Best ${best.best}` : c.playable ? 'Open →' : 'Soon';
    return `
      <button type="button" class="nb-item${c.playable ? '' : ' soon'}" data-case="${c.id}" data-playable="${c.playable ? '1' : '0'}" aria-pressed="${isActive ? 'true' : 'false'}">
        <span class="nb-num">${c.num}</span>
        <span><strong>${c.title}</strong><em>${sub}</em></span>
        <span class="nb-tag">${tag}</span>
      </button>`;
  }

  function interiorNav(idx, detail = null) {
    const p = PAGES[idx];
    const tabs = PAGES.map((pg, i) =>
      `<button type="button" class="nb-tab" data-goto="${i}" aria-selected="${!detail && i === idx ? 'true' : 'false'}">${pg.tab}</button>`
    ).join('');
    const headLeft = detail ? `${detail.code} · OPERATIVE BRIEFING` : p.running;
    const headRight = detail ? `${detail.stepsCount} STEPS` : `p. ${p.folio}`;
    return `
      <div class="nb-itabs" role="tablist" aria-label="Notebook pages">${tabs}</div>
      <div class="nb-phead"><span>${headLeft}</span><span>${headRight}</span></div>`;
  }

  function interiorFooter(idx) {
    const p = PAGES[idx];
    const prevDis = idx === 0 ? ' disabled' : '';
    const nextDis = idx === PAGES.length - 1 ? ' disabled' : '';
    return `
      <div class="nb-pfoot">
        <button type="button" class="nb-nav" data-dir="-1"${prevDis}>← ${idx === 1 ? 'Cover' : 'Prev'}</button>
        <span class="nb-folio">${p.folio} / ${PAGES.at(-1).folio}</span>
        <button type="button" class="nb-nav" data-dir="1"${nextDis}>Next →</button>
      </div>`;
  }

  const techOf = (proc) => proc.techniques?.find(t => t.id === scenario.tech?.[proc.id]) || proc.techniques?.[0];

  // Two techniques, one exposure: patch vs eversion, above vs below the knee
  function renderTechniqueHTML(proc) {
    if (!proc.techniques) return '';
    const cur = techOf(proc);
    return `
      <div class="nb-scen nb-tech">
        <div class="nb-sc-head"><span>Technique</span></div>
        <div class="nb-seg nb-seg2" role="group" aria-label="Surgical technique">
          ${proc.techniques.map(t => `<button type="button" data-tech="${t.id}" aria-pressed="${t.id === cur.id}">${t.label}</button>`).join('')}
        </div>
        <div class="nb-scen-note">${cur.desc}</div>
      </div>`;
  }

  function renderScenarioHTML(proc) {
    const sc = scenario, tech = techOf(proc)?.id;
    const comps = COMPLICATIONS.filter(c => applies(c, proc.id, tech));
    let body = '';
    const isCabg = proc.id === 'cabg';
    const labelOf = c => (isCabg && c.titleCabg) ? c.titleCabg : c.title;
    if (sc.preset === 'basic') {
      body = `<div class="nb-scen-note">Standard canonical sequence. No randomized intraoperative crises.</div>`;
    } else if (sc.preset === 'advanced') {
      const pills = comps.map(c => `<span class="nb-pill" title="${sourceOf(c, proc.id, tech)}">${c.short} <b>${badgeOf(c, proc.id, tech)}</b></span>`).join('');
      body = `
        <div class="nb-scen-note">Emergencies drawn by their published incidence, at least one per case${proc.sutureKeys?.length === 0 ? '' : ' (a badly sewn suture line also leaks)'}:</div>
        <div class="nb-pills">${pills}</div>`;
    } else {
      const rows = comps.map(c => `
        <label class="nb-chk" title="${sourceOf(c, proc.id, tech)}">
          <input type="checkbox" data-sc-flag="${c.id}"${sc.flags[c.id] ? ' checked' : ''}>
          <span><strong>${labelOf(c)}</strong><em>${badgeOf(c, proc.id, tech)}</em></span>
        </label>`).join('');
      const pfoRow = proc.hasPFO ? `
        <div class="nb-sc-sub">
          <span>Donor PFO</span>
          <div class="nb-mini-seg" role="group" aria-label="Donor PFO">
            <button type="button" data-sc-pfo="auto" aria-pressed="${sc.pfo === 'auto'}">25%</button>
            <button type="button" data-sc-pfo="on" aria-pressed="${sc.pfo === 'on'}">Always</button>
            <button type="button" data-sc-pfo="off" aria-pressed="${sc.pfo === 'off'}">Off</button>
          </div>
        </div>` : '';
      body = `
        <div class="nb-sc-sub">
          <span>Trigger mode</span>
          <div class="nb-mini-seg" role="group" aria-label="Trigger mode">
            <button type="button" data-sc-trig="always" aria-pressed="${sc.trigger === 'always'}">Drill (100%)</button>
            <button type="button" data-sc-trig="incidence" aria-pressed="${sc.trigger === 'incidence'}">Weighted %</button>
          </div>
        </div>
        ${sc.trigger === 'incidence' ? '<div class="nb-scen-note">Drawn at the real rates: many cases will run without an emergency.</div>' : ''}
        <div class="nb-chks">${rows}</div>
        ${pfoRow}`;
    }
    return `
      <div class="nb-scen">
        <div class="nb-sc-head"><span>Simulation scenario</span></div>
        <div class="nb-seg" role="group" aria-label="Simulation scenario preset">
          <button type="button" data-sc-preset="basic" aria-pressed="${sc.preset === 'basic'}">Basic</button>
          <button type="button" data-sc-preset="advanced" aria-pressed="${sc.preset === 'advanced'}">Advanced</button>
          <button type="button" data-sc-preset="custom" aria-pressed="${sc.preset === 'custom'}">Custom</button>
        </div>
        ${body}
      </div>`;
  }

  const blockedHTML = proc => `<div class="nb-blocked" role="note"><b>${blocked.title}</b><span>${blocked.body}</span>${GUIDE[proc.id] ? `<a href="/procedures/${GUIDE[proc.id]}">Read the written guide</a>` : ''}</div>`;

  function renderDetailHTML(proc) {
    const saved = hasSave?.(proc.id);
    const phaseOptions = proc.PHASES.map((ph, i) => `<option value="${i}">${i + 1}. ${ph}</option>`).join('');
    const disAttr = ready ? '' : ' disabled';
    const steps = proc.techniques ? resolveTechnique(proc, techOf(proc).id).stepsCount : proc.stepsCount;
    const done = getLog()[proc.id], bestTech = done && proc.techniques?.find(t => t.id === done.tech)?.label;
    return `${interiorNav(returnPage, { ...proc, stepsCount: steps })}
      <div class="nb-pbody nb-launch">
        <div class="nb-l-meta">${proc.specialty} · ${proc.estTime}</div>
        <h3>${proc.title}</h3>
        <p class="nb-l-lead">${proc.lead}</p>
        ${done ? `<p class="nb-l-best"><b>Best score ${done.best}</b> as ${done.mode === 'primario' ? 'chief surgeon' : 'resident'}${bestTech ? ` · ${bestTech}` : ''}. Completed ${done.n === 1 ? 'once' : `${done.n} times`}.</p>` : ''}

        ${blocked ? blockedHTML(proc) : `${renderTechniqueHTML(proc)}
        ${renderScenarioHTML(proc)}

        <div class="nb-launch-modes">
          <button type="button" class="nb-m-res" data-launch="guida"${disAttr}>
            <b>Resident</b>
            <span>Every step explained, with its medical source</span>
          </button>
          <button type="button" class="nb-m-chief" data-launch="primario"${disAttr}>
            <b>Chief surgeon</b>
            <span>No hints, only consequences</span>
          </button>
        </div>

        <label class="nb-l-field">
          <span>Start from phase</span>
          <select id="nb_from"${disAttr}>${phaseOptions}</select>
        </label>`}

        <div class="nb-l-actions">
          ${saved && !blocked ? `<button type="button" class="nb-resume" data-resume="1"${disAttr}>Resume saved operation</button>` : ''}
          <button type="button" class="nb-src-btn" data-sources="1">Sources &amp; clinical references</button>
        </div>
        ${ready || blocked ? '' : '<div class="nb-loading-note">Preparing 3D operating theatre…</div>'}
      </div>
      <div class="nb-pfoot">
        <button type="button" class="nb-nav" data-back="1">← Back to ${PAGES[returnPage].tab}</button>
        <span class="nb-folio">${proc.code}</span>
      </div>`;
  }

  function pageHTML(idx, detail = null) {
    if (detail) return renderDetailHTML(detail);

    const p = PAGES[idx];
    const activeId = getActiveId();

    if (p.isCover) {
      return `
        <div class="nb-cover-hit" data-goto="1" role="button" tabindex="0" aria-label="Open Opus Med Surgical Notebook">
          <div class="nb-cover-top">VOL. I · 2026</div>
          <div class="nb-cover-center">
            <img class="nb-cover-logo" src="assets/logo/logo-cover.svg" width="230" height="230" alt="" decoding="sync" draggable="false">
            <div class="nb-cover-title">OPUS MED</div>
            <div class="nb-cover-sub">Surgical Casebook &amp; Operative Index</div>
          </div>
          <div class="nb-cover-bottom">
            <span>New operations on the way</span>
            <b>Open notebook →</b>
          </div>
        </div>`;
    }

    if (p.id === 'preface') {
      return `${interiorNav(idx)}
        <div class="nb-pbody nb-preface">
          <h3>Preface</h3>
          <p><strong>Opus Med</strong> is an interactive 3D surgical monograph created for studying real operative sequence, clinical prerequisites, and hemodynamic consequences directly in the browser.</p>
          <p>Each procedure follows published clinical sources (EACTS/MMCTS, ESVS, SVS, WHO and individual surgical papers). Hand mechanics are simplified so attention stays on anatomical order, anticoagulation, and surgical judgment.</p>
          <blockquote class="nb-quote">Educational simulation only — never a substitute for accredited medical education, clinical supervision, or certified surgical training.</blockquote>
          <div class="nb-sig">
            <span>Alex Castle · PolyForm Noncommercial 1.0.0</span>
          </div>
        </div>
        ${interiorFooter(idx)}`;
    }

    if (p.id === 'index') {
      const log = getLog(), nDone = cases.filter(c => log[c.id]).length;
      return `${interiorNav(idx)}
        <div class="nb-pbody nb-index">
          <h3>Table of Contents</h3>
          <div class="nb-toc">
            <button type="button" class="nb-toc-row" data-goto="1"><span><em>01</em> Preface &amp; Charter</span><i></i><b>p. 01</b></button>
            <button type="button" class="nb-toc-row" data-goto="3"><span><em>I</em> Cardiac Surgery <small>(${liveIn(3)} live)</small></span><i></i><b>p. 03</b></button>
            <button type="button" class="nb-toc-row" data-goto="4"><span><em>II</em> Pediatric Surgery <small>(${liveIn(4)} live)</small></span><i></i><b>p. 04</b></button>
            <button type="button" class="nb-toc-row" data-goto="5"><span><em>III</em> Vascular &amp; Aortic <small>(${liveIn(5)} live)</small></span><i></i><b>p. 05</b></button>
            <button type="button" class="nb-toc-row" data-goto="6"><span><em>IV</em> Trauma &amp; Neurosurgery <small>(${liveIn(6)} live)</small></span><i></i><b>p. 06</b></button>
          </div>
          <div class="nb-sec-label">${nDone ? `Live Procedures · ${nDone} completed` : 'Live Procedures · Click to Prepare OR'}</div>
          <div class="nb-toc-cases">
            ${cases.map((c, i) => `
              <button type="button" class="nb-quick" data-case="${c.id}" data-playable="1">
                <span><b>${String(i + 1).padStart(2, '0')}</b> ${c.shortTitle || c.title}</span>
                <em>${log[c.id] ? `Best ${log[c.id].best}` : c.techniques ? `${c.techniques.length} techniques` : `${c.stepsCount} steps`} →</em>
              </button>`).join('')}
          </div>
          <div class="nb-foot-note">
            <span>Propose a new case or correction</span>
            <a href="/hub">Feedback Hub →</a>
          </div>
        </div>
        ${interiorFooter(idx)}`;
    }

    // Chapter pages (I, II, III)
    const items = bySpec(p.specs);
    const groups = new Map();
    for (const it of items) {
      if (!groups.has(it.specialty)) groups.set(it.specialty, []);
      groups.get(it.specialty).push(it);
    }
    let groupsHtml = '';
    for (const [spec, list] of groups) {
      groupsHtml += `<div class="nb-sec-label">${spec}</div><div class="nb-entries">${list.map(c => renderItemRow(c, activeId)).join('')}</div>`;
    }
    const note = plannedNotice
      ? `<div class="nb-foot-note nb-notice"><span>${plannedNotice}</span><a href="/hub">Feedback Hub →</a></div>`
      : `<div class="nb-foot-note"><span>Help prioritize upcoming chapters</span><a href="/hub">Vote on Hub →</a></div>`;

    return `${interiorNav(idx)}
      <div class="nb-pbody">
        ${groupsHtml}
        ${note}
      </div>
      ${interiorFooter(idx)}`;
  }

  function applyLeafMode(el, isCover) {
    el.classList.toggle('is-cover', isCover);
    el.classList.toggle('is-paper', !isCover);
  }

  function wirePageClicks(root) {
    root.querySelectorAll('[data-goto]').forEach(btn => {
      const go = () => goTo(+btn.dataset.goto);
      btn.onclick = go;
      if (btn.getAttribute('role') === 'button') {
        btn.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
      }
    });
    root.querySelectorAll('[data-dir]').forEach(btn => {
      btn.onclick = () => goTo(cur + (+btn.dataset.dir));
    });
    root.querySelectorAll('[data-back]').forEach(btn => {
      btn.onclick = () => closeDetail();
    });
    root.querySelectorAll('[data-case]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.case;
        if (btn.dataset.playable === '1') {
          plannedNotice = '';
          sfx.select();
          openDetail(id);
        } else {
          const item = all.find(x => x.id === id);
          plannedNotice = `<strong>${item?.title || 'This case'}</strong> is planned — share notes on Hub.`;
          sfx.click();
          renderCurrent();
        }
      };
    });
    root.querySelectorAll('[data-sc-preset]').forEach(btn => {
      btn.onclick = () => {
        const p = btn.dataset.scPreset;
        if (scenario.preset === p) return;
        sfx.tab();
        scenario = { ...scenario, preset: p };
        emitScenario();
        renderCurrent();
      };
    });
    root.querySelectorAll('[data-tech]').forEach(btn => {
      btn.onclick = () => {
        if (!detailCase || techOf(detailCase).id === btn.dataset.tech) return;
        sfx.tab();
        scenario = { ...scenario, tech: { ...scenario.tech, [detailCase.id]: btn.dataset.tech } };
        emitScenario();
        renderCurrent();
      };
    });
    root.querySelectorAll('[data-sc-trig]').forEach(btn => {
      btn.onclick = () => {
        const t = btn.dataset.scTrig;
        if (scenario.trigger === t) return;
        sfx.tab();
        scenario = { ...scenario, trigger: t };
        emitScenario();
        renderCurrent();
      };
    });
    root.querySelectorAll('[data-sc-pfo]').forEach(btn => {
      btn.onclick = () => {
        const v = btn.dataset.scPfo;
        if (scenario.pfo === v) return;
        sfx.tab();
        scenario = { ...scenario, pfo: v };
        emitScenario();
        renderCurrent();
      };
    });
    root.querySelectorAll('[data-sc-flag]').forEach(inp => {
      inp.onchange = () => {
        sfx.click();
        scenario = { ...scenario, flags: { ...scenario.flags, [inp.dataset.scFlag]: inp.checked } };
        emitScenario();
      };
    });
    root.querySelectorAll('[data-launch]').forEach(btn => {
      btn.onclick = () => {
        if (!ready || !detailCase) return;
        sfx.launch();
        const mode = btn.dataset.launch;
        const sel = root.querySelector('#nb_from');
        const phase = sel ? +sel.value : 0;
        onLaunch?.(detailCase.id, mode, phase, normalizeScenario(scenario));
      };
    });
    root.querySelectorAll('[data-resume]').forEach(btn => {
      btn.onclick = () => {
        if (!ready || !detailCase) return;
        sfx.launch();
        onResume?.(detailCase.id);
      };
    });
    root.querySelectorAll('[data-sources]').forEach(btn => {
      btn.onclick = () => { sfx.click(); onOpenSources?.(); };
    });
    const phaseSel = root.querySelector('#nb_from');
    if (phaseSel) phaseSel.onchange = () => sfx.tab();
    const coverHit = root.querySelector('.nb-cover-hit');
    if (coverHit) coverHit.onpointerenter = () => sfx.hover();
  }

  function renderCurrent() {
    const isCover = !detailCase && !!PAGES[cur].isCover;
    container.classList.toggle('closed', isCover);
    document.body.classList.toggle('nb-open', !isCover);
    applyLeafMode(frontEl, isCover);
    frontEl.innerHTML = pageHTML(cur, detailCase);
    wirePageClicks(frontEl);
    curlBtn.hidden = !!detailCase || cur === PAGES.length - 1;
    curlBtn.classList.toggle('on-cover', isCover);
  }

  function finishFlipNow() {
    if (!turning) return;
    clearTimeout(flipTimer);
    flipTimer = 0;
    turning = false;
    frontEl.classList.remove('flip-fwd-out', 'flip-back-in');
    underEl.classList.remove('show');
    underEl.innerHTML = '';
    renderCurrent();
  }

  function animateFlip(dir, nextCur, nextDetail) {
    finishFlipNow();
    const nextIsCover = !nextDetail && !!PAGES[nextCur].isCover;
    const curIsCover = !detailCase && !!PAGES[cur].isCover;

    if (curIsCover && !nextIsCover) sfx.bookOpen();
    else if (!curIsCover && nextIsCover) sfx.bookClose();
    else sfx.pageFlip(dir);

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      cur = nextCur;
      detailCase = nextDetail;
      renderCurrent();
      return;
    }

    turning = true;
    const flipMs = 340;

    if (dir > 0) {
      applyLeafMode(underEl, nextIsCover);
      underEl.innerHTML = pageHTML(nextCur, nextDetail);
      underEl.classList.add('show');
      frontEl.classList.remove('flip-back-in', 'flip-fwd-out');
      void frontEl.offsetWidth;
      frontEl.classList.add('flip-fwd-out');

      flipTimer = setTimeout(() => {
        cur = nextCur;
        detailCase = nextDetail;
        frontEl.classList.remove('flip-fwd-out');
        renderCurrent();
        underEl.classList.remove('show');
        underEl.innerHTML = '';
        turning = false;
        flipTimer = 0;
      }, flipMs);
    } else {
      applyLeafMode(underEl, curIsCover);
      underEl.innerHTML = pageHTML(cur, detailCase);
      underEl.classList.add('show');
      cur = nextCur;
      detailCase = nextDetail;
      renderCurrent();
      frontEl.classList.remove('flip-fwd-out', 'flip-back-in');
      void frontEl.offsetWidth;
      frontEl.classList.add('flip-back-in');

      flipTimer = setTimeout(() => {
        frontEl.classList.remove('flip-back-in');
        underEl.classList.remove('show');
        underEl.innerHTML = '';
        turning = false;
        flipTimer = 0;
      }, flipMs);
    }
  }

  function openDetail(caseId) {
    finishFlipNow();
    const proc = cases.find(c => c.id === caseId);
    if (!proc) return;
    returnPage = cur >= 1 ? cur : 3;
    onSelectCase?.(proc.id);
    animateFlip(1, returnPage, proc);
  }

  // apre subito la scheda di un'operazione, con la tecnica indicata (dal consiglio di fine intervento)
  function show(caseId, tech = null) {
    finishFlipNow();
    const proc = cases.find(c => c.id === caseId); if (!proc) return;
    if (tech) { scenario = { ...scenario, tech: { ...scenario.tech, [proc.id]: tech } }; emitScenario(); }
    cur = returnPage = Math.max(3, PAGES.findIndex(p => p.specs?.includes(proc.specialty)));
    detailCase = proc; plannedNotice = '';
    onSelectCase?.(proc.id);
    renderCurrent();
  }

  function closeDetail() {
    finishFlipNow();
    if (!detailCase) return;
    animateFlip(-1, returnPage, null);
  }

  function goTo(target) {
    finishFlipNow();
    if (target < 0 || target >= PAGES.length) return;
    if (!detailCase && target === cur) return;
    const dir = detailCase ? -1 : (target > cur ? 1 : -1);
    animateFlip(dir, target, null);
  }

  curlBtn.onclick = () => goTo(cur + 1);
  curlBtn.onpointerenter = () => sfx.hover();

  // Touch swipe support
  let sx = 0, sy = 0;
  const stage = container.querySelector('.nb-stage');
  stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; }, { passive: true });
  stage.addEventListener('pointerup', (e) => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (detailCase) { if (dx > 0) closeDetail(); }
      else goTo(cur + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });

  renderCurrent();

  return {
    sync() { if (!turning) renderCurrent(); },
    setBlocked(v) { blocked = v; if (!turning && detailCase) renderCurrent(); },
    setReady(v) { ready = !!v; if (!turning && detailCase) renderCurrent(); },
    goTo,
    openDetail,
    show,
  };
}
