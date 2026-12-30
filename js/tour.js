// Classic stepped first-visit popup tutorial for Opus Med.
// Ultra-minimal institutional design, persisted via localStorage, replayable anytime.
import { sfx } from './sfx.js';

const TOUR_KEY = 'opusmed-v1-tour-done';

const STEPS = [
  {
    kicker: 'STEP 01 · SURGICAL CASEBOOK',
    title: 'Open the black notebook',
    body: 'All procedures live inside the ring-bound surgical casebook on the right. Click the matte-black cover to open it, flip through the Preface, Index, and medical specialties, and click any live operation.',
    tip: 'You can turn pages with the Prev / Next buttons, chapter tabs, corner curl, or swipe on touchscreens.',
    svg: `<svg viewBox="0 0 220 112" fill="none" aria-hidden="true">
      <rect x="66" y="14" width="88" height="84" rx="8" fill="#111418"/>
      <rect x="74" y="20" width="76" height="72" rx="5" fill="#fcfbf8"/>
      <line x1="84" y1="36" x2="138" y2="36" stroke="#111418" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="84" y1="48" x2="130" y2="48" stroke="#9ca3af" stroke-width="1.6" stroke-linecap="round"/>
      <line x1="84" y1="58" x2="122" y2="58" stroke="#9ca3af" stroke-width="1.6" stroke-linecap="round"/>
      <rect x="84" y="68" width="54" height="14" rx="3" fill="#111418"/>
      <rect x="84" y="68" width="4" height="14" rx="1" fill="#b91c1c"/>
      <rect x="59" y="24" width="16" height="5" rx="2.5" fill="#6b7280"/>
      <rect x="59" y="42" width="16" height="5" rx="2.5" fill="#6b7280"/>
      <rect x="59" y="60" width="16" height="5" rx="2.5" fill="#6b7280"/>
      <rect x="59" y="78" width="16" height="5" rx="2.5" fill="#6b7280"/>
      <path d="M136 14h8v16l-4-3.5L136 30V14z" fill="#b91c1c"/>
    </svg>`,
  },
  {
    kicker: 'STEP 02 · OPERATIVE BRIEFING',
    title: 'Pick your difficulty & phase',
    body: 'Selecting a procedure flips to its Operative Briefing sheet inside the notebook. Choose <strong>Resident</strong> for step-by-step guidance with peer-reviewed clinical sources, or <strong>Chief surgeon</strong> for zero hints and real consequences.',
    tip: 'Use the “Start from phase” menu inside the briefing sheet if you want to jump straight to anastomoses or weaning.',
    svg: `<svg viewBox="0 0 220 112" fill="none" aria-hidden="true">
      <rect x="26" y="18" width="80" height="48" rx="8" fill="#ffffff" stroke="#111418" stroke-width="1.8"/>
      <line x1="38" y1="35" x2="82" y2="35" stroke="#111418" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="38" y1="47" x2="94" y2="47" stroke="#6b7280" stroke-width="1.6" stroke-linecap="round"/>
      <rect x="114" y="18" width="80" height="48" rx="8" fill="#b91c1c"/>
      <line x1="126" y1="35" x2="176" y2="35" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="126" y1="47" x2="180" y2="47" stroke="#fecaca" stroke-width="1.6" stroke-linecap="round"/>
      <rect x="26" y="76" width="168" height="20" rx="6" fill="#f6f7f9" stroke="#d1d5db" stroke-width="1.2"/>
      <line x1="38" y1="86" x2="122" y2="86" stroke="#374151" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M178 83l4 5 4-5" stroke="#374151" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
  },
  {
    kicker: 'STEP 03 · OPERATING THEATRE',
    title: 'Instruments & precision controls',
    body: 'Move the surgical hand with your mouse and <strong>press &amp; hold left-click</strong> to incise, cauterize, clamp, or place stitches. Pick instruments from the bottom tray or press keys <strong>1–9</strong>.',
    tip: 'Hold Shift to steady hand tremor · Scroll wheel to zoom · Right-click & drag to move the camera view.',
    svg: `<svg viewBox="0 0 220 112" fill="none" aria-hidden="true">
      <rect x="30" y="18" width="38" height="58" rx="18" fill="#ffffff" stroke="#111418" stroke-width="1.8"/>
      <path d="M30 40h38M49 18v22" stroke="#111418" stroke-width="1.6"/>
      <path d="M32 38V34c0-8 6-14 15-14v18H32z" fill="#b91c1c" opacity=".9"/>
      <rect x="86" y="24" width="54" height="26" rx="6" fill="#f6f7f9" stroke="#111418" stroke-width="1.5"/>
      <text x="113" y="41" text-anchor="middle" fill="#111418" font-size="11" font-weight="700" font-family="system-ui,sans-serif">SHIFT</text>
      <rect x="148" y="24" width="42" height="26" rx="6" fill="#f6f7f9" stroke="#9ca3af" stroke-width="1.4"/>
      <text x="169" y="41" text-anchor="middle" fill="#374151" font-size="11" font-weight="700" font-family="system-ui,sans-serif">1 – 9</text>
      <line x1="86" y1="68" x2="190" y2="68" stroke="#d1d5db" stroke-width="1.5" stroke-dasharray="4 4"/>
      <circle cx="138" cy="68" r="5" fill="#b91c1c"/>
      <text x="110" y="96" text-anchor="middle" fill="#55606d" font-size="10.5" font-weight="600" font-family="system-ui,sans-serif">HOLD TO ACT  ·  SHIFT TO STEADY</text>
    </svg>`,
  },
  {
    kicker: 'STEP 04 · CLINICAL TEAM & SAFETY',
    title: 'Coordinate Anesthesia, Perfusion & Nurse',
    body: 'Real clinical order matters. Use the <strong>Anesthesia</strong>, <strong>Perfusion</strong>, and <strong>Nurse</strong> buttons (bottom-left) to hold ventilation before sawing, give heparin and check ACT &gt;480 s before cannulating, initiate bypass, and complete counts.',
    tip: 'Skipping a critical prerequisite causes real hemodynamic complications — you can always retry from the last safe step.',
    svg: `<svg viewBox="0 0 220 112" fill="none" aria-hidden="true">
      <rect x="24" y="16" width="68" height="22" rx="6" fill="#ffffff" stroke="#111418" stroke-width="1.5"/>
      <text x="58" y="30" text-anchor="middle" fill="#111418" font-size="10" font-weight="700" font-family="system-ui,sans-serif">Anesthesia</text>
      <rect x="24" y="45" width="68" height="22" rx="6" fill="#111418"/>
      <text x="58" y="59" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700" font-family="system-ui,sans-serif">Perfusion</text>
      <rect x="24" y="74" width="68" height="22" rx="6" fill="#ffffff" stroke="#111418" stroke-width="1.5"/>
      <text x="58" y="88" text-anchor="middle" fill="#111418" font-size="10" font-weight="700" font-family="system-ui,sans-serif">Nurse</text>
      <rect x="106" y="16" width="90" height="80" rx="8" fill="#0a0e12"/>
      <polyline points="114,44 128,44 133,38 138,50 144,24 149,54 155,44 166,44 171,39 178,44 188,44" stroke="#4be384" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points="114,72 134,72 142,62 152,74 168,72 176,63 188,72" stroke="#ff5a48" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
  },
];

export function mountTour({ dialog, replayBtn }) {
  if (!dialog) return { open() {} };

  let step = 0;

  function markDone() {
    try { localStorage.setItem(TOUR_KEY, '1'); } catch { /* noop */ }
  }

  function hasSeen() {
    try { return localStorage.getItem(TOUR_KEY) === '1'; } catch { return false; }
  }

  function render() {
    const s = STEPS[step];
    const isFirst = step === 0;
    const isLast = step === STEPS.length - 1;
    const dots = STEPS.map((_, i) =>
      `<button type="button" class="tour-dot" data-jump="${i}" aria-label="Go to step ${i + 1}" aria-current="${i === step ? 'step' : 'false'}"></button>`
    ).join('');

    dialog.innerHTML = `
      <div class="tour-top">
        <span class="tour-kicker">${s.kicker}</span>
        <button type="button" class="tour-skip" data-close="1" aria-label="Skip tutorial">Skip</button>
      </div>
      <div class="tour-art">${s.svg}</div>
      <h2 class="tour-title">${s.title}</h2>
      <p class="tour-body">${s.body}</p>
      <p class="tour-tip">${s.tip}</p>
      <div class="tour-foot">
        <div class="tour-dots" role="tablist" aria-label="Tutorial steps">${dots}</div>
        <div class="tour-actions">
          <button type="button" class="tour-prev" data-prev="1"${isFirst ? ' disabled' : ''}>← Back</button>
          <button type="button" class="tour-next" data-next="1">${isLast ? 'Start exploring →' : 'Next →'}</button>
        </div>
      </div>
    `;

    dialog.querySelector('[data-close]').onclick = () => {
      sfx.click();
      closeTour();
    };
    dialog.querySelector('[data-prev]').onclick = () => {
      if (step > 0) { step--; sfx.tab(); render(); }
    };
    dialog.querySelector('[data-next]').onclick = () => {
      if (isLast) {
        sfx.success();
        closeTour();
      } else {
        step++;
        sfx.tab();
        render();
      }
    };
    dialog.querySelectorAll('[data-jump]').forEach(btn => {
      btn.onclick = () => {
        const idx = +btn.dataset.jump;
        if (idx !== step) { step = idx; sfx.tab(); render(); }
      };
    });
  }

  function openTour(startAt = 0) {
    step = startAt;
    render();
    if (!dialog.open) dialog.showModal();
  }

  function closeTour() {
    markDone();
    if (dialog.open) dialog.close();
  }

  dialog.addEventListener('cancel', () => markDone());
  dialog.addEventListener('click', (e) => {
    // Allow clicking outside the dialog card on the backdrop to dismiss cleanly
    if (e.target === dialog) { sfx.click(); closeTour(); }
  });
  dialog.addEventListener('keydown', (e) => {
    if (!dialog.open) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (step < STEPS.length - 1) { step++; sfx.tab(); render(); }
      else { sfx.success(); closeTour(); }
    } else if (e.key === 'ArrowLeft' && step > 0) {
      e.preventDefault();
      step--; sfx.tab(); render();
    }
  });

  if (replayBtn) {
    replayBtn.onclick = () => {
      sfx.click();
      openTour(0);
    };
  }

  return {
    open: openTour,
    openIfFirstVisit() {
      if (!hasSeen()) {
        // Gentle delay so the page & 3D background settle cleanly first
        setTimeout(() => {
          if (document.body.classList.contains('menu') && !dialog.open) openTour(0);
        }, 420);
      }
    },
  };
}
