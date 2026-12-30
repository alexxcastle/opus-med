// Lightweight tactile ring-bound 3D flip-page black surgical notebook.
// Pure DOM + GPU-composited rotateY page turns (zero dependencies).

export function mountNotebook({ container, cases, upcoming, getActiveId, onSelectCase }) {
  if (!container) return { sync() {} };

  const all = [
    ...cases.map((c, i) => ({ ...c, num: String(i + 1).padStart(2, '0'), playable: true })),
    ...upcoming.map((c, i) => ({ ...c, num: String(cases.length + i + 1).padStart(2, '0'), playable: false })),
  ];

  const bySpec = (specs) => all.filter(c => specs.includes(c.specialty));

  const PAGES = [
    { id: 'preface', tab: 'Pref.', running: 'PREFACE · MONOGRAPH I', folio: '01' },
    { id: 'index',   tab: 'Index', running: 'TABLE OF CONTENTS',     folio: '02' },
    { id: 'cardiac', tab: 'I',     running: 'CH. I · CARDIAC SURGERY', folio: '03', specs: ['Cardiac Surgery'] },
    { id: 'pedvasc', tab: 'II',    running: 'CH. II · PEDIATRIC & VASCULAR', folio: '04', specs: ['Pediatric Cardiac', 'Vascular & Aortic'] },
    { id: 'traumaneuro', tab: 'III', running: 'CH. III · TRAUMA & NEURO', folio: '05', specs: ['Trauma Surgery', 'Neurosurgery'] },
  ];

  let cur = 1; // Opens naturally on Page 02: Table of Contents (Index)
  let turning = false;
  let plannedNotice = '';

  // Build structural shell with metallic twin-loop Wire-O rings & subtle paper texture
  const ringsHtml = Array.from({ length: 10 }, () => '<span class="nb-ring"><i></i><u></u></span>').join('');
  container.innerHTML = `
    <div class="nb-rings" aria-hidden="true">${ringsHtml}</div>
    <div class="nb-ribbon" aria-hidden="true"></div>
    <div class="nb-tabs" role="tablist" aria-label="Notebook chapters"></div>
    <div class="nb-stage">
      <div class="nb-leaf nb-under" aria-hidden="true"></div>
      <div class="nb-leaf nb-front"></div>
      <button type="button" class="nb-curl" aria-label="Turn to next page" title="Turn page"></button>
    </div>
    <div class="nb-foot">
      <button type="button" class="nb-nav" data-dir="-1" aria-label="Previous page">← Prev</button>
      <span class="nb-folio"></span>
      <button type="button" class="nb-nav" data-dir="1" aria-label="Next page">Next →</button>
    </div>
  `;

  const tabsEl = container.querySelector('.nb-tabs');
  const frontEl = container.querySelector('.nb-front');
  const underEl = container.querySelector('.nb-under');
  const folioEl = container.querySelector('.nb-folio');
  const curlBtn = container.querySelector('.nb-curl');
  const prevBtn = container.querySelector('[data-dir="-1"]');
  const nextBtn = container.querySelector('[data-dir="1"]');

  function renderItemRow(c, activeId) {
    const isActive = c.playable && c.id === activeId;
    const sub = c.playable ? `${c.aka} · ${c.stepsCount} steps · ${c.estTime}` : `${c.aka} · Planned`;
    const tag = c.playable ? (isActive ? 'Active' : 'Open') : 'Soon';
    return `
      <button type="button" class="nb-item${c.playable ? '' : ' soon'}" data-case="${c.id}" data-playable="${c.playable ? '1' : '0'}" aria-pressed="${isActive ? 'true' : 'false'}">
        <span class="nb-num">${c.num}</span>
        <span><strong>${c.title}</strong><em>${sub}</em></span>
        <span class="nb-tag">${tag}</span>
      </button>`;
  }

  function pageHTML(idx) {
    const p = PAGES[idx];
    const activeId = getActiveId();
    const head = `<div class="nb-phead"><span>${p.running}</span><span>p. ${p.folio}</span></div>`;

    if (p.id === 'preface') {
      return `${head}
        <div class="nb-pbody nb-preface">
          <div class="nb-edition">EDITION I · 2026</div>
          <h3>Preface</h3>
          <p><strong>Opus Med</strong> is an interactive 3D surgical monograph built for studying real operative sequence, clinical prerequisites, and physiological cause and effect directly in the browser.</p>
          <p>Every step references peer-reviewed guidelines (ACC/AHA, EACTS/MMCTS, ISHLT, WHO). Hand mechanics are intentionally simplified so focus remains on anatomical order, anticoagulation, perfusion, and surgical decision-making.</p>
          <blockquote class="nb-quote">Educational simulation only — never a substitute for accredited medical education, clinical supervision, or certified surgical training.</blockquote>
          <div class="nb-sig">
            <span>Alex Castle · PolyForm Noncommercial 1.0.0</span>
            <button type="button" class="nb-inline-btn" data-goto="1">Table of Contents →</button>
          </div>
        </div>`;
    }

    if (p.id === 'index') {
      const liveCards = cases.map((c, i) => renderItemRow({ ...c, num: String(i + 1).padStart(2, '0'), playable: true }, activeId)).join('');
      return `${head}
        <div class="nb-pbody nb-index">
          <h3>Operative Index</h3>
          <div class="nb-toc">
            <button type="button" class="nb-toc-row" data-goto="0"><span><em>01</em> Preface &amp; Clinical Charter</span><i></i><b>p. 01</b></button>
            <button type="button" class="nb-toc-row" data-goto="2"><span><em>I</em> Cardiac Surgery <small>(2 live · 1 soon)</small></span><i></i><b>p. 03</b></button>
            <button type="button" class="nb-toc-row" data-goto="3"><span><em>II</em> Pediatric &amp; Vascular <small>(2 soon)</small></span><i></i><b>p. 04</b></button>
            <button type="button" class="nb-toc-row" data-goto="4"><span><em>III</em> Trauma &amp; Neurosurgery <small>(2 soon)</small></span><i></i><b>p. 05</b></button>
          </div>
          <div class="nb-sec-label">LIVE PLAYABLE PROCEDURES</div>
          <div class="nb-entries">${liveCards}</div>
          <div class="nb-foot-note">
            <span>Suggest a case or clinical fix</span>
            <a href="/hub">Feedback Hub →</a>
          </div>
        </div>`;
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
      : `<div class="nb-foot-note"><span>Help prioritize upcoming procedures</span><a href="/hub">Vote on Hub →</a></div>`;

    return `${head}
      <div class="nb-pbody">
        ${groupsHtml}
        ${note}
      </div>`;
  }

  function wirePageClicks(root) {
    root.querySelectorAll('[data-goto]').forEach(btn => {
      btn.onclick = () => goTo(+btn.dataset.goto);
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
          plannedNotice = `<strong>${item?.title || 'This case'}</strong> is planned — share clinical notes on Hub.`;
          renderCurrent();
        }
      };
    });
  }

  function renderTabs() {
    tabsEl.replaceChildren(...PAGES.map((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'nb-tab';
      b.role = 'tab';
      b.textContent = p.tab;
      b.setAttribute('aria-selected', i === cur ? 'true' : 'false');
      b.onclick = () => goTo(i);
      return b;
    }));
  }

  function renderMeta() {
    folioEl.textContent = `${PAGES[cur].folio} / ${String(PAGES.length).padStart(2, '0')} · ${PAGES[cur].tab}`;
    prevBtn.disabled = cur === 0;
    nextBtn.disabled = cur === PAGES.length - 1;
    curlBtn.hidden = cur === PAGES.length - 1;
    renderTabs();
  }

  function renderCurrent() {
    frontEl.innerHTML = pageHTML(cur);
    wirePageClicks(frontEl);
    renderMeta();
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
      // Forward flip: reveal target page underneath while current front page swings open left around the rings
      underEl.innerHTML = pageHTML(target);
      underEl.classList.add('show');
      frontEl.classList.remove('flip-back-in', 'flip-fwd-out');
      void frontEl.offsetWidth;
      frontEl.classList.add('flip-fwd-out');

      setTimeout(() => {
        cur = target;
        frontEl.classList.remove('flip-fwd-out');
        frontEl.innerHTML = pageHTML(cur);
        wirePageClicks(frontEl);
        underEl.classList.remove('show');
        underEl.innerHTML = '';
        renderMeta();
        turning = false;
      }, flipMs);
    } else {
      // Backward flip: keep old page underneath while returning page swings back from left over the rings
      underEl.innerHTML = pageHTML(cur);
      underEl.classList.add('show');
      cur = target;
      frontEl.innerHTML = pageHTML(cur);
      wirePageClicks(frontEl);
      frontEl.classList.remove('flip-fwd-out', 'flip-back-in');
      void frontEl.offsetWidth;
      frontEl.classList.add('flip-back-in');
      renderMeta();

      setTimeout(() => {
        frontEl.classList.remove('flip-back-in');
        underEl.classList.remove('show');
        underEl.innerHTML = '';
        turning = false;
      }, flipMs);
    }
  }

  prevBtn.onclick = () => goTo(cur - 1);
  nextBtn.onclick = () => goTo(cur + 1);
  curlBtn.onclick = () => goTo(cur + 1);

  // Touch swipe support on the notebook pages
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
    sync() { renderCurrent(); },
    goTo,
  };
}
