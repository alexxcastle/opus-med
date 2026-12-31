// Case 01: Orthotopic Heart Transplantation (Bicaval Technique) — "Four Hours"
import { SRC, PHASES, FAIL, ACTIONS, ORDERS, SAY } from '../procedure.js';

const TRAY = [
  ['bisturi', 'bovie', 'sega', 'divaricatore', 'forbici', 'pinza', 'seta', 'aspira'],
  ['fettuccia', 'canArt', 'canVen', 'clamp', 'forbici', 'bovie', 'vent', 'aspira'],
  ['mano', 'clamp', 'bisturi', 'forbici', 'pinza', 'bovie', 'aspira'],
  ['pinza', 'bisturi', 'forbici', 'p30', 'p40', 'p50'],
  ['p30', 'p40', 'p50', 'vent', 'mano', 'pinza', 'aspira'],
  ['piastre', 'p40', 'p50', 'mano', 'pacing', 'clamp', 'aspira'],
  ['drenaggio', 'mano', 'filo', 'p30', 'seta', 'bovie', 'aspira'],
];

const VIEWS = [
  ['main', 'Field'],
  ['vessels', 'Great vessels', 'base'],
  ['low', 'Inferior cava', 'low2'],
  ['right', 'Right side', 'right2'],
  ['roof', 'Atrial roof'],
  ['well', 'Posterior', 'suture'],
  ['chest_all', 'Patient'],
  ['chest', 'Chest'],
];

export const HEART_TRANSPLANT = {
  id: 'heart-transplant',
  code: 'CASE 01',
  title: 'Orthotopic Heart Transplantation',
  shortTitle: 'Heart Transplant',
  aka: 'Four Hours',
  specialty: 'Cardiac Surgery',
  stepsCount: ACTIONS.length,
  estTime: '15–25 min',
  lead: 'A donor heart is on its way, packed in ice, and you have a chest to open. Perform a real bicaval heart transplant, step by step, before ischemia passes four hours.',
  clockMode: 'ischemia',
  clockMetricLabel: 'Ischemia',
  hasBench: true,
  hasPFO: true,
  coolTemp: 32,
  SRC,
  PHASES,
  FAIL,
  ACTIONS,
  ORDERS,
  SAY,
  TRAY,
  VIEWS,
  sutureKeys: ['la', 'ivc', 'pa', 'ao', 'svc'],
  initFromPhase(st, phase) {
    st.isch = phase <= 1 ? 0 : phase === 2 ? 138 : phase === 3 ? 158 : phase === 4 ? 164 : 205;
    st.perf = phase > 5 ? 45 : 0;
    st.vent = phase === 1 || phase === 6 ? 1 : phase ? 0 : 1;
    st.flow = phase > 1 && phase < 6 ? 5 : 0;
    st.crank = 1;
  },
  perfNeed(st) {
    return Math.max(30, Math.round(st.isch / 60 * 15));
  },
  scoreTime(st) {
    return Math.max(0, Math.min(1, 1 - Math.max(0, st.isch - 205) / 95));
  },
  endTitles: ['Excellent transplant', 'Successful transplant', 'Successful, with complications', 'Alive. Barely.'],
  shareVerb: (from) => `Opus Med — Heart Transplant (Four Hours): I ${from ? 'finished' : 'performed'} an orthotopic heart transplant.`,
};
