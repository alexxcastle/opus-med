// Real ring-bound 3D flip-page black surgical notebook.
// Page 0: Ultra-minimal matte-black linen cover (zero clutter).
// Pages 1..5: Crisp ruled paper interior pages (Preface, Table of Contents, Chapters I-III).

export function mountNotebook({ container, cases, upcoming, getActiveId, onSelectCase }) {
  if (!container) return { sync() {} };

  const all = [
    ...cases.map((c, i) => ({ ...c, num: String(i + 1).padStart(2, '0'), playable: true })),
    ...upcoming.map((c, i) => ({ ...c, num: String(cases.length + i + 1).padStart(2, '0'), playable: false })),
  ];

  const bySpec = (specs) => all.filter(c => specs.includes(c.specialty));

  const PAGES = [
    { id: 'cover',       tab: 'Cover', isCover: true, running: '', folio: '' },
    { id: 'preface',     tab: 'Pref.', running: 'PREFACE', folio: '01' },
    { id: 'index',       tab: 'Index', running: 'TABLE OF CONTENTS', folio: '02' },
    { id: 'cardiac',     tab: 'I',     running: 'CH. I · CARDIAC SURGERY', folio: '03', specs: ['Cardiac Surgery'] },
    { id: 'pedvasc',     tab: 'II',    running: 'CH. II · PEDIATRIC & VASCULAR', folio: '04', specs: ['Pediatric Cardiac', 'Vascular & Aortic'] },
    { id: 'traumaneuro', tab: 'III',   running: 'CH. III · TRAUMA & NEURO', folio: '05', specs: ['Trauma Surgery', 'Neurosurgery'] },
  ];

  let cur = 0; // Starts closed on the ultra-minimal matte-black cover
  let turning = false;
  let plannedNotice = '';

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
    const isActive = c.playable && c.id === activeId;
    const sub = c.playable ? `${c.aka} · ${c.stepsCount} steps · ${c.estTime}` : `${c.aka} · Planned`;
    const tag = c.playable ? (isActive ? 'Active' : 'Select') : 'Soon';
    return `
      <button type="button" class="nb-item${c.playable ? '' : ' soon'}" data-case="${c.id}" data-playable="${c.playable ? '1' : '0'}" aria-pressed="${isActive ? 'true' : 'false'}">
        <span class="nb-num">${c.num}</span>
        <span><strong>${c.title}</strong><em>${sub}</em></span>
        <span class="nb-tag">${tag}</span>
      </button>`;
  }

  function interiorNav(idx) {
    const p = PAGES[idx];
    const tabs = PAGES.map((pg, i) =>
      `<button type="button" class="nb-tab" data-goto="${i}" aria-selected="${i === idx ? 'true' : 'false'}">${pg.tab}</button>`
    ).join('');
    return `
      <div class="nb-itabs" role="tablist" aria-label="Notebook pages">${tabs}</div>
      <div class="nb-phead"><span>${p.running}</span><span>p. ${p.folio}</span></div>`;
  }

  function interiorFooter(idx) {
    const p = PAGES[idx];
    const prevDis = idx === 0 ? ' disabled' : '';
    const nextDis = idx === PAGES.length - 1 ? ' disabled' : '';
    return `
      <div class="nb-pfoot">
        <button type="button" class="nb-nav" data-dir="-1"${prevDis}>← ${idx === 1 ? 'Cover' : 'Prev'}</button>
        <span class="nb-folio">${p.folio} / 05</span>
        <button type="button" class="nb-nav" data-dir="1"${nextDis}>Next →</button>
      </div>`;
  }

  function pageHTML(idx) {
    const p = PAGES[idx];
    const activeId = getActiveId();

    if (p.isCover) {
      return `
        <div class="nb-cover-hit" data-goto="1" role="button" tabindex="0" aria-label="Open Opus Med Surgical Notebook">
          <div class="nb-cover-top">VOL. I · 2026</div>
          <div class="nb-cover-center">
            <span class="nb-cover-mark" aria-hidden="true"></span>
            <div class="nb-cover-title">OPUS MED</div>
            <div class="nb-cover-sub">Surgical Casebook &amp; Operative Index</div>
          </div>
          <div class="nb-cover-bottom">
            <span>${cases.length} live · ${upcoming.length} planned</span>
            <b>Open notebook →</b>
          </div>
        </div>`;
    }

    if (p.id === 'preface') {
      return `${interiorNav(idx)}
        <div class="nb-pbody nb-preface">
          <h3>Preface</h3>
          <p><strong>Opus Med</strong> is an interactive 3D surgical monograph created for studying real operative sequence, clinical prerequisites, and hemodynamic consequences directly in the browser.</p>
          <p>Each procedure follows peer-reviewed clinical guidelines (ACC/AHA, EACTS/MMCTS, ISHLT, WHO). Hand mechanics are simplified so attention stays on anatomical order, anticoagulation, and surgical judgment.</p>
          <blockquote class="nb-quote">Educational simulation only — never a substitute for accredited medical education, clinical supervision, or certified surgical training.</blockquote>
          <div class="nb-sig">
            <span>Alex Castle · PolyForm Noncommercial 1.0.0</span>
          </div>
        </div>
        ${interiorFooter(idx)}`;
    }

    if (p.id === 'index') {
      return `${interiorNav(idx)}
        <div class="nb-pbody nb-index">
          <h3>Table of Contents</h3>
          <div class="nb-toc">
            <button type="button" class="nb-toc-row" data-goto="1"><span><em>01</em> Preface &amp; Charter</span><i></i><b>p. 01</b></button>
            <button type="button" class="nb-toc-row" data-goto="3"><span><em>I</em> Cardiac Surgery <small>(2 live)</small></span><i></i><b>p. 03</b></button>
            <button type="button" class="nb-toc-row" data-goto="4"><span><em>II</em> Pediatric &amp; Vascular</span><i></i><b>p. 04</b></button>
            <button type="button" class="nb-toc-row" data-goto="5"><span><em>III</em> Trauma &amp; Neurosurgery</span><i></i><b>p. 05</b></button>
          </div>
          <div class="nb-sec-label">Quick Select · Live Procedures</div>
          <div class="nb-toc-cases">
            ${cases.map((c, i) => `
              <button type="button" class="nb-quick" data-case="${c.id}" data-playable="1" aria-pressed="${c.id === activeId ? 'true' : 'false'}">
                <span><b>0${i + 1}</b> ${c.shortTitle || c.title}</span>
                <em>${c.id === activeId ? 'Active' : `${c.stepsCount} steps`}</em>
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

  function applyLeafMode(el, idx) {
    el.classList.toggle('is-cover', !!PAGES[idx].isCover);
    el.classList.toggle('is-paper', !PAGES[idx].isCover);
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
    root.querySelectorAll('[data-case]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.case;
        if (btn.dataset.playable === '1') {
          plannedNotice = '';
          onSelectCase(id);
          renderCurrent();
        } else {
          const item = all.find(x => x.id === id);
          plannedNotice = `<strong>${item?.title || 'This case'}</strong> is planned — share notes on Hub.`;
          renderCurrent();
        }
      };
    });
  }

  function renderCurrent() {
    container.classList.toggle('closed', !!PAGES[cur].isCover);
    applyLeafMode(frontEl, cur);
    frontEl.innerHTML = pageHTML(cur);
    wirePageClicks(frontEl);
    curlBtn.hidden = cur === PAGES.length - 1;
    curlBtn.classList.toggle('on-cover', !!PAGES[cur].isCover);
  }

  function goTo(target) {
    if (turning || target === cur || target < 0 || target >= PAGES.length) return;
    const dir = target > cur ? 1 : -1;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      cur = target;
      renderCurrent();
      return;
    }

    turning = true;
    const flipMs = 340;

    if (dir > 0) {
      applyLeafMode(underEl, target);
      underEl.innerHTML = pageHTML(target);
      underEl.classList.add('show');
      frontEl.classList.remove('flip-back-in', 'flip-fwd-out');
      void frontEl.offsetWidth;
      frontEl.classList.add('flip-fwd-out');

      setTimeout(() => {
        cur = target;
        frontEl.classList.remove('flip-fwd-out');
        renderCurrent();
        underEl.classList.remove('show');
        underEl.innerHTML = '';
        turning = false;
      }, flipMs);
    } else {
      applyLeafMode(underEl, cur);
      underEl.innerHTML = pageHTML(cur);
      underEl.classList.add('show');
      cur = target;
      renderCurrent();
      frontEl.classList.remove('flip-fwd-out', 'flip-back-in');
      void frontEl.offsetWidth;
      frontEl.classList.add('flip-back-in');

      setTimeout(() => {
        frontEl.classList.remove('flip-back-in');
        underEl.classList.remove('show');
        underEl.innerHTML = '';
        turning = false;
      }, flipMs);
    }
  }

  curlBtn.onclick = () => goTo(cur + 1);

  // Touch swipe support
  let sx = 0, sy = 0;
  const stage = container.querySelector('.nb-stage');
  stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; }, { passive: true });
  stage.addEventListener('pointerup', (e) => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      goTo(cur + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });

  renderCurrent();

  return {
    sync() { if (!turning) renderCurrent(); },
    goTo,
  };
}
