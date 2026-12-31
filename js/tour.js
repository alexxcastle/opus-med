// Anchored spotlight coachmark walkthrough for Opus Med.
// Highlights the exact live UI element and positions the step popover right beside it
// with a directional pointer arrow — both on the Start Screen and inside the 3D OR.
import { sfx } from './sfx.js';

const START_KEY = 'opusmed-v1-tour-start';
const OR_KEY = 'opusmed-v1-tour-or';

function readFlag(k) {
  try { return localStorage.getItem(k) === '1'; } catch { return false; }
}
function writeFlag(k) {
  try { localStorage.setItem(k, '1'); } catch { /* noop */ }
}

function getVisibleTarget(selector) {
  if (!selector) return null;
  const parts = selector.split(',').map(s => s.trim());
  for (const sel of parts) {
    const el = document.querySelector(sel);
    if (!el || el.hidden) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 4 && r.height > 4) return el;
  }
  return null;
}

export function mountTour({ notebook, replayStartBtn, replayOrBtn, canOperate = () => true }) {
  // Build lightweight fixed overlay layer once
  const shield = document.createElement('div');
  shield.className = 'tour-shield';
  shield.hidden = true;

  const spot = document.createElement('div');
  spot.className = 'tour-spot';
  spot.hidden = true;

  const pop = document.createElement('div');
  pop.className = 'tour-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-modal', 'true');
  pop.hidden = true;

  document.body.append(shield, spot, pop);

  let activeSteps = null;
  let activeKey = null;
  let idx = 0;
  let rafId = 0;
  let trackUntil = 0;

  const START_STEPS = [
    {
      kicker: 'SURGICAL CASEBOOK',
      title: 'Open the black notebook',
      body: 'Click this ring-bound cover to open the monograph and browse procedures grouped by specialty.',
      selector: '#notebook',
      prefer: 'left',
      pad: 12,
      onEnter: () => notebook?.goTo(0),
      settleMs: 520,
    },
    {
      kicker: 'INDEX & CHAPTERS',
      title: 'Flip pages & choose a surgery',
      body: 'Use the chapter tabs, Prev/Next, or the bottom-right corner curl to browse. Click any live procedure to open its briefing.',
      selector: '#notebook .nb-front .nb-itabs, #notebook .nb-front',
      prefer: 'left',
      pad: 8,
      onEnter: () => notebook?.goTo(2),
      settleMs: 560,
    },
    {
      kicker: 'OPERATIVE BRIEFING',
      title: 'Choose Resident or Chief surgeon',
      body: 'Launch directly from this sheet: pick <strong>Resident</strong> (guided with medical sources) or <strong>Chief surgeon</strong> (no hints), and optionally jump to any phase.',
      selector: '#notebook .nb-front .nb-launch-modes, #notebook .nb-front',
      prefer: 'left',
      pad: 10,
      onEnter: () => notebook?.openDetail('heart-transplant'),
      operate: true,   // saltato dove non si puo' operare
      settleMs: 560,
    },
    {
      kicker: 'COMMUNITY & UPDATES',
      title: 'Forum, source code & feedback',
      body: 'Open the <strong>Community Hub &amp; Forum</strong> to discuss the operations, get notified on new surgeries, or propose clinical corrections. You can also star the repo on GitHub.',
      selector: '#start .bmc-row',
      prefer: 'top',
      pad: 8,
      onEnter: () => notebook?.goTo(0),
      settleMs: 540,
    },
  ];

  const startSteps = () => START_STEPS.filter(s => !s.operate || canOperate());

  const OR_STEPS = [
    {
      kicker: 'OPERATIVE STEP',
      title: 'Follow the clinical protocol',
      body: 'Each card shows the required tool, maneuver, clinical rationale, and published source.',
      selector: '#card',
      prefer: 'left',
      pad: 8,
      settleMs: 120,
    },
    {
      kicker: 'INSTRUMENTS & CONTROLS',
      title: 'Pick tools & hold click to act',
      body: 'Select tools here (or keys <strong>1–9</strong>). Press &amp; hold left-click to incise or suture, hold <strong>Shift</strong> to steady tremor, scroll to zoom, right-drag to pan.',
      selector: '#tray',
      prefer: 'top',
      pad: 8,
      settleMs: 120,
    },
    {
      kicker: 'SURGICAL TEAM',
      title: 'Coordinate Anesthesia, Perfusion & Nurse',
      body: 'Order ventilation holds, IV heparin, ACT checks, cardiopulmonary bypass, and counts here — real clinical prerequisites apply.',
      selector: '#who',
      prefer: 'right',
      pad: 8,
      settleMs: 120,
    },
    {
      kicker: 'LIVE HEMODYNAMICS',
      title: 'Monitor vitals in real time',
      body: 'Track ECG, HR, BP, CVP, SpO₂, temperature, and ACT. Mistakes trigger real physiological consequences.',
      selector: '#mon',
      prefer: 'right',
      pad: 8,
      settleMs: 120,
    },
  ];

  function positionElements() {
    if (!activeSteps) return;
    const st = activeSteps[idx];
    const target = getVisibleTarget(st.selector);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const margin = 12;
    const gap = 16;

    if (!target) {
      spot.style.left = `${W / 2}px`;
      spot.style.top = `${H / 2}px`;
      spot.style.width = '0px';
      spot.style.height = '0px';
      pop.dataset.side = 'none';
      const pr = pop.getBoundingClientRect();
      pop.style.left = `${Math.round((W - pr.width) / 2)}px`;
      pop.style.top = `${Math.round((H - pr.height) / 2)}px`;
      return;
    }

    const r = target.getBoundingClientRect();
    const pad = st.pad ?? 8;
    const sx = Math.max(4, r.left - pad);
    const sy = Math.max(4, r.top - pad);
    const sw = Math.min(W - sx - 4, r.width + pad * 2);
    const sh = Math.min(H - sy - 4, r.height + pad * 2);

    spot.style.left = `${Math.round(sx)}px`;
    spot.style.top = `${Math.round(sy)}px`;
    spot.style.width = `${Math.round(sw)}px`;
    spot.style.height = `${Math.round(sh)}px`;

    const pr = pop.getBoundingClientRect();
    const pw = pr.width || 320;
    const ph = pr.height || 180;

    // Available space on each side of the spotlight box
    const space = {
      left: sx - margin - gap,
      right: W - (sx + sw) - margin - gap,
      top: sy - margin - gap,
      bottom: H - (sy + sh) - margin - gap,
    };

    const fits = (side) =>
      side === 'left' ? space.left >= pw :
      side === 'right' ? space.right >= pw :
      side === 'top' ? space.top >= ph :
      space.bottom >= ph;

    const order = W <= 760
      ? ['bottom', 'top', st.prefer || 'left', 'left', 'right']
      : [st.prefer || 'left', 'left', 'right', 'top', 'bottom'];
    let side = order.find(fits);
    if (!side) {
      side = (W <= 760 ? ['bottom', 'top'] : ['top', 'bottom', 'left', 'right']).sort((a, b) => space[b] - space[a])[0];
    }

    let left = 0, top = 0;
    const cx = sx + sw * 0.5;
    const cy = sy + sh * 0.5;

    if (side === 'left') {
      left = sx - gap - pw;
      top = cy - ph * 0.5;
    } else if (side === 'right') {
      left = sx + sw + gap;
      top = cy - ph * 0.5;
    } else if (side === 'top') {
      left = cx - pw * 0.5;
      top = sy - gap - ph;
    } else {
      left = cx - pw * 0.5;
      top = sy + sh + gap;
    }

    // Clamp cleanly inside viewport
    left = Math.max(margin, Math.min(W - pw - margin, left));
    top = Math.max(margin, Math.min(H - ph - margin, top));

    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
    pop.dataset.side = side;

    // Aim the triangular pointer arrow directly at the target center
    const arrow = pop.querySelector('.tour-arrow');
    if (arrow) {
      if (side === 'left' || side === 'right') {
        const ay = Math.max(22, Math.min(ph - 22, cy - top));
        arrow.style.top = `${Math.round(ay)}px`;
        arrow.style.left = '';
      } else {
        const ax = Math.max(24, Math.min(pw - 24, cx - left));
        arrow.style.left = `${Math.round(ax)}px`;
        arrow.style.top = '';
      }
    }
  }

  function trackLoop(now) {
    if (!activeSteps) return;
    positionElements();
    if (now < trackUntil) {
      rafId = requestAnimationFrame(trackLoop);
    } else {
      rafId = 0;
    }
  }

  function startTracking(ms = 560) {
    cancelAnimationFrame(rafId);
    trackUntil = performance.now() + ms;
    rafId = requestAnimationFrame(trackLoop);
  }

  function renderStep() {
    if (!activeSteps) return;
    const st = activeSteps[idx];
    const total = activeSteps.length;
    const isFirst = idx === 0;
    const isLast = idx === total - 1;

    const dots = activeSteps.map((_, i) =>
      `<button type="button" class="tour-dot" data-jump="${i}" aria-label="Step ${i + 1}" aria-current="${i === idx ? 'step' : 'false'}"></button>`
    ).join('');

    pop.innerHTML = `
      <span class="tour-arrow" aria-hidden="true"></span>
      <div class="tour-top">
        <span class="tour-kicker">${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')} · ${st.kicker}</span>
        <button type="button" class="tour-skip" data-close="1" aria-label="Skip tutorial">Skip</button>
      </div>
      <h3 class="tour-title">${st.title}</h3>
      <p class="tour-body">${st.body}</p>
      <div class="tour-foot">
        <div class="tour-dots">${dots}</div>
        <div class="tour-actions">
          <button type="button" class="tour-prev" data-prev="1"${isFirst ? ' disabled' : ''}>← Back</button>
          <button type="button" class="tour-next" data-next="1">${isLast ? 'Got it' : 'Next →'}</button>
        </div>
      </div>
    `;

    pop.querySelector('[data-close]').onclick = () => { sfx.click(); close(); };
    pop.querySelector('[data-prev]').onclick = () => {
      if (idx > 0) { sfx.tab(); goStep(idx - 1); }
    };
    pop.querySelector('[data-next]').onclick = () => {
      if (isLast) { sfx.success(); close(); }
      else { sfx.tab(); goStep(idx + 1); }
    };
    pop.querySelectorAll('[data-jump]').forEach(b => {
      b.onclick = () => {
        const j = +b.dataset.jump;
        if (j !== idx) { sfx.tab(); goStep(j); }
      };
    });

    st.onEnter?.();
    const initialTarget = getVisibleTarget(st.selector);
    if (initialTarget && document.body.classList.contains('menu')) {
      initialTarget.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    positionElements();
    startTracking(st.settleMs ?? 500);
  }

  function goStep(nextIdx) {
    if (!activeSteps || nextIdx < 0 || nextIdx >= activeSteps.length) return;
    idx = nextIdx;
    renderStep();
  }

  function open(steps, storageKey) {
    // Filter out steps whose element doesn't exist when no onEnter reveals it
    const usable = steps.filter(s => s.onEnter || getVisibleTarget(s.selector));
    if (!usable.length) return;
    activeSteps = usable;
    activeKey = storageKey;
    idx = 0;
    shield.hidden = false;
    spot.hidden = false;
    pop.hidden = false;
    document.body.classList.add('tour-active');
    renderStep();
  }

  function close() {
    cancelAnimationFrame(rafId);
    if (activeKey) writeFlag(activeKey);
    activeSteps = null;
    activeKey = null;
    shield.hidden = true;
    spot.hidden = true;
    pop.hidden = true;
    document.body.classList.remove('tour-active');
  }

  shield.onclick = () => { sfx.click(); close(); };
  window.addEventListener('resize', () => { if (activeSteps) positionElements(); }, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (!activeSteps) return;
    if (e.key === 'Escape') { e.preventDefault(); sfx.click(); close(); }
    else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (idx < activeSteps.length - 1) { sfx.tab(); goStep(idx + 1); }
      else { sfx.success(); close(); }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      sfx.tab();
      goStep(idx - 1);
    }
  });

  if (replayStartBtn) {
    replayStartBtn.onclick = () => {
      sfx.click();
      open(startSteps(), START_KEY);
    };
  }
  if (replayOrBtn) {
    replayOrBtn.onclick = () => {
      sfx.click();
      open(OR_STEPS, OR_KEY);
    };
  }

  return {
    close,
    openStartIfFirstVisit() {
      if (!readFlag(START_KEY)) {
        setTimeout(() => {
          if (document.body.classList.contains('menu') && !activeSteps) {
            open(startSteps(), START_KEY);
          }
        }, 420);
      }
    },
    openOrIfFirstVisit() {
      if (!readFlag(OR_KEY)) {
        setTimeout(() => {
          if (!document.body.classList.contains('menu') && !activeSteps) {
            open(OR_STEPS, OR_KEY);
          }
        }, 550);
      }
    },
  };
}
