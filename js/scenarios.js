// Clinical Scenario & Intraoperative Complications Engine for Opus Med.
// Supports three simulation profiles:
//   - 'basic'    : Canonical protocol without randomized intraoperative crises
//   - 'advanced' : Randomized intraoperative crises weighted by real clinical incidence
//   - 'custom'   : Full user control over individual complications and trigger probability
import { carotidPack, fempopPack } from './procedures/vascular-crises.js';

// Incidenze reali. `p` e' la probabilita' usata nei sorteggi, `txt` cio' che si legge a schermo,
// `what` che cosa ha contato lo studio, `by`/`url` la fonte. Ogni intervento ha il suo valore.
// Criterio unico: si contano i casi che hanno richiesto un trattamento, non il semplice riscontro.
//   est  : stima ricavata da due dati pubblicati (il calcolo e' scritto in `what`)
//   none : nessuno studio trovato che riporti la frequenza; si usa NO_RATE e lo si dichiara
export const NO_RATE = 0.01;
const none = (what, o = {}) => ({ p: NO_RATE, txt: 'rate not published', none: true, what, ...o });
const DISSECTION = {
  p: 0.0006, txt: '0.06%',
  what: '1,294 iatrogenic dissections in 2,219,991 cardiac operations',
  by: 'Williams et al., Ann Thorac Surg 2010', url: 'https://doi.org/10.1016/j.athoracsur.2010.05.023',
};
const SUCKDOWN = none('Described as frequent during bypass, but no study found reports how often');

export const COMPLICATIONS = [
  {
    id: 'suckdown',
    title: 'Venous suck-down & cannula chatter',
    short: 'Venous suck-down',
    rates: { 'heart-transplant': [SUCKDOWN], cabg: [SUCKDOWN] },
    cases: ['heart-transplant', 'cabg'],
    desc: 'Negative venous pressure, violent line chatter, and falling CPB flow requiring reservoir volume and cannula repositioning.',
  },
  {
    id: 'dissection',
    title: 'Iatrogenic aortic dissection',
    titleCabg: 'Iatrogenic aortic dissection (calcified plaque)',
    short: 'Aortic dissection',
    rates: { 'heart-transplant': [DISSECTION], cabg: [DISSECTION] },
    cases: ['heart-transplant', 'cabg'],
    desc: 'Plaque fracture at aortic cannulation with high line pressure and TEE intimal flap requiring immediate alternate arterial return and pledgeted repair.',
  },
  {
    id: 'leak',
    title: 'Post-unclamp aortic anastomotic leak',
    titleCabg: 'Proximal SVG–aortic anastomotic leak',
    short: 'Anastomotic leak',
    rates: {
      'heart-transplant': [{
        p: 0.013, txt: '~1.3%', est: true,
        what: 'Estimate: 7.6% re-explored for bleeding (62 of 813 transplants) × 17% of bleeding sources at an anastomosis, a share measured in coronary surgery',
        by: 'Kim et al., Korean Circ J 2026', url: 'https://doi.org/10.4070/kcj.2025.0405',
      }],
      cabg: [{
        p: 0.0065, txt: '~0.65%', est: true,
        what: 'Estimate: 3.8% re-explored for bleeding (1,071 of 27,957) × 17% of bleeding sources at an anastomosis',
        by: 'Dimberg et al., Interact Cardiovasc Thorac Surg 2019', url: 'https://doi.org/10.1093/icvts/ivy245',
      }],
    },
    cases: ['heart-transplant', 'cabg'],
    desc: 'Active pulsatile bleeding from the aortic suture line after reperfusion requiring transient hypotension and rescue stitching.',
  },
  {
    id: 'tee_crisis',
    title: 'Dynamic TEE finding (LV air / RV failure)',
    titleCabg: 'Dynamic TEE finding (LIMA spasm / RCA air)',
    short: 'Dynamic TEE crisis',
    rates: {
      'heart-transplant': [
        {
          k: 'tee_air', label: 'LV air', p: 0.077, txt: '7.7%',
          what: 'Air pocket aspirated from the LV apex in 1 of 13 open-heart operations; TEE showed some air there in 9 of 13',
          by: 'Orihashi et al., Ann Thorac Surg 1993', url: 'https://doi.org/10.1016/0003-4975(93)91089-6',
        },
        {
          k: 'tee_rv', label: 'RV failure', p: 0.016, txt: '1.6%',
          what: 'Isolated right ventricular graft dysfunction, pooled from 36 studies',
          by: 'Buchan et al., J Heart Lung Transplant 2021', url: 'https://doi.org/10.1016/j.healun.2021.03.015',
        },
      ],
      cabg: [
        {
          k: 'tee_rv', label: 'LIMA spasm', p: 0.0043, txt: '0.43%',
          what: 'Perioperative spasm of grafts or coronary arteries, all CABG (figure quoted by a case report)',
          by: 'Vyas et al., Cureus 2020', url: 'https://doi.org/10.7759/cureus.7045',
        },
        none('Air is often seen on TEE after CABG, but no study found reports how often it blocks the right coronary', { k: 'tee_air', label: 'RCA air' }),
      ],
    },
    cases: ['heart-transplant', 'cabg'],
    desc: 'Unplanned TEE discovery before weaning requiring targeted rescue and repeat echo.',
  },
  // --- Vascular cases. `last` = latest phase you can start from and still meet the emergency.
  {
    id: 'cea_brady',
    title: 'Carotid sinus reflex (heart rate 38)',
    short: 'Carotid sinus reflex',
    rates: { 'carotid-cea': [{
      p: 0.039, txt: '3.9%',
      what: 'Atropine needed during surgery (heart rate below 50) in 5 of 129 patients',
      by: 'Çetinkaya et al., Medicine 2025', url: 'https://doi.org/10.1097/MD.0000000000041353',
    }] },
    cases: ['carotid-cea'],
    last: 0,
    desc: 'Sudden bradycardia and hypotension while dissecting the bifurcation: stop the traction, then atropine and a vasopressor.',
  },
  {
    id: 'cea_eeg_drop',
    title: 'EEG drop after clamping',
    short: 'EEG drop',
    rates: { 'carotid-cea': [{
      p: 0.16, txt: '16%',
      what: 'Ischemic EEG changes at clamping, 219 endarterectomies under general anesthesia',
      by: 'Whittemore et al., Ann Surg 1983', url: 'https://doi.org/10.1097/00000658-198306000-00009',
    }] },
    cases: ['carotid-cea'],
    last: 2,
    desc: 'The hemisphere does not tolerate the clamp: raise the pressure at once and insert a carotid shunt.',
  },
  {
    id: 'cea_flap',
    title: 'Loose distal intimal flap',
    short: 'Intimal flap',
    rates: { 'carotid-cea': [{
      p: 0.021, txt: '2.1%',
      what: 'Distal intimal flap found and repaired before closure, series of 1,600 endarterectomies',
      by: 'Sharpe et al., Eur J Vasc Endovasc Surg 2012', url: 'https://doi.org/10.1016/j.ejvs.2011.09.011',
    }] },
    cases: ['carotid-cea'],
    last: 3,
    desc: 'The step at the end of the plaque lifts with flow and has to be tacked with 7-0 Prolene before closing.',
  },
  {
    id: 'cea_patch_leak',
    title: 'Suture line leak after declamping',
    short: 'Suture line leak',
    rates: { 'carotid-cea': [{
      p: 0.0047, txt: '0.47%',
      what: 'Suture line bleeding that needed urgent revision, 41 of 8,743 endarterectomies (75% eversion)',
      by: 'Chiesa et al., HSR Proc Intensive Care Cardiovasc Anesth 2009', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3484556/',
    }] },
    cases: ['carotid-cea'],
    last: 4,
    desc: 'Arterial jet from the patch or from the reimplanted artery: ease the pressure down and place a 6-0 rescue stitch.',
  },
  {
    id: 'fp_pop_bleed',
    title: 'Popliteal vein bleeding',
    short: 'Popliteal vein bleeding',
    rates: { 'fempop-bypass': [none('Known hazard of the exposure, but no study found reports how often')] },
    cases: ['fempop-bypass'],
    last: 2,
    desc: 'Dark blood fills the popliteal space during exposure: finger pressure, suction, and a 6-0 lateral repair.',
  },
  {
    id: 'fp_anast_leak',
    title: 'Proximal anastomosis leak',
    short: 'Anastomosis leak',
    rates: { 'fempop-bypass': [{
      p: 0.015, txt: '1.5%',
      what: 'Bleeding from any site that needed a return to theatre, 2,336 leg bypasses with cryopreserved vein',
      by: 'Cheng et al., J Vasc Surg 2025', url: 'https://doi.org/10.1016/j.jvs.2025.04.001',
    }] },
    cases: ['fempop-bypass'],
    last: 4,
    desc: 'The vein hood sprays when the clamps come off: clamp the common femoral briefly and place a 6-0 rescue stitch.',
  },
  {
    id: 'fp_twist',
    title: 'Graft twisted in the tunnel',
    short: 'Twisted graft',
    rates: { 'fempop-bypass': [{
      p: 0.009, txt: '0.9%',
      what: 'Graft kinked or twisted in 2 of 214 leg vein bypasses, 209 of them reversed vein',
      by: 'Mills et al., Am J Surg 1992', url: 'https://doi.org/10.1016/s0002-9610(05)81190-0',
    }] },
    cases: ['fempop-bypass'],
    last: 4,
    desc: 'Weak Doppler and an ink line that spirals around the vein: turn the graft back and check it again.',
  },
  {
    id: 'fp_valve',
    title: 'Stuck valve & missed branch',
    short: 'Stuck valve',
    rates: { 'fempop-bypass': [{
      p: 0.019, txt: '1.9%',
      what: 'Mid-graft stenosis at a valve or a tied branch in 4 of 214 leg vein bypasses',
      by: 'Mills et al., Am J Surg 1992', url: 'https://doi.org/10.1016/s0002-9610(05)81190-0',
    }] },
    cases: ['fempop-bypass'],
    last: 4,
    desc: 'A scarred leaflet narrows the vein and an open branch steals flow: valvulotome, 2-0 silk, repeat Doppler.',
  },
];

// Probabilita' che l'emergenza capiti in questo intervento (almeno una delle sue varianti)
export const rateOf = (c, procId) => 1 - (c.rates[procId] || []).reduce((q, r) => q * (1 - r.p), 1);
// Testo breve per il quaderno, e testo lungo con la fonte
export const badgeOf = (c, procId) => (c.rates[procId] || []).map(r => (r.label ? r.label + ' ' : '') + r.txt).join(' · ');
export const sourceOf = (c, procId) => (c.rates[procId] || []).map(r => `${r.label ? r.label + ': ' : ''}${r.what}${r.by ? ` (${r.by})` : ''}.`).join(' ');

export const DEFAULT_SCENARIO = () => ({
  preset: 'basic',        // 'basic' | 'advanced' | 'custom'
  trigger: 'always',      // in custom mode: 'always' (100% drill) | 'incidence' (weighted %)
  flags: {
    suckdown: true,
    dissection: true,
    leak: true,
    tee_crisis: true,
    cea_brady: true,
    cea_eeg_drop: true,
    cea_flap: true,
    cea_patch_leak: true,
    fp_pop_bleed: true,
    fp_anast_leak: true,
    fp_twist: true,
    fp_valve: true,
  },
  pfo: 'auto',            // 'auto' (25% HTx) | 'on' | 'off'
  tech: {},               // chosen technique per case, e.g. { 'carotid-cea': 'eea' }
});

export function normalizeScenario(raw) {
  const base = DEFAULT_SCENARIO();
  if (!raw || typeof raw !== 'object') return base;
  const preset = ['basic', 'advanced', 'custom'].includes(raw.preset) ? raw.preset : 'basic';
  const trigger = raw.trigger === 'incidence' ? 'incidence' : 'always';
  const pfo = ['auto', 'on', 'off'].includes(raw.pfo) ? raw.pfo : 'auto';
  const flags = { ...base.flags };
  if (raw.flags && typeof raw.flags === 'object') {
    for (const c of COMPLICATIONS) {
      if (c.id in raw.flags) flags[c.id] = !!raw.flags[c.id];
    }
  }
  const tech = {};
  if (raw.tech && typeof raw.tech === 'object') {
    for (const k in raw.tech) if (/^[a-z-]{3,30}$/.test(k) && /^[a-z]{2,8}$/.test(raw.tech[k])) tech[k] = raw.tech[k];
  }
  return { preset, trigger, flags, pfo, tech };
}

/**
 * Resolves which complications are armed for a given run based on preset, published incidence,
 * and starting phase.
 * Returns { pfo: 0|1, armed: { suckdown, dissection, leak, tee_air, tee_rv } } for cardiac cases,
 * and { armed: { <complication id>: bool } } for cases whose crises are declared in CRISES.
 */
export function rollScenario(scenarioInput, proc, startPhase = 0) {
  const sc = normalizeScenario(scenarioInput);
  const isCabg = proc.id === 'cabg';

  // PFO resolution (Heart Transplant only). 25%: 25.4% of 965 autopsied hearts between the 4th and
  // 8th decade (Hagen et al., Mayo Clin Proc 1984, doi 10.1016/s0025-6196(12)60336-x)
  let pfo = 0;
  if (proc.hasPFO) {
    if (sc.preset === 'custom') {
      pfo = sc.pfo === 'on' ? 1 : sc.pfo === 'off' ? 0 : (Math.random() < 0.25 ? 1 : 0);
    } else {
      pfo = Math.random() < 0.25 ? 1 : 0;
    }
  }

  const armed = { suckdown: false, dissection: false, leak: false, tee_air: false, tee_rv: false };
  if (sc.preset === 'basic') return { pfo, armed };

  const eligible = (id) => {
    const def = COMPLICATIONS.find(c => c.id === id);
    if (!def || !def.cases.includes(proc.id)) return false;
    if (def.last !== undefined && startPhase > def.last) return false;
    // Skip crises whose trigger phase was already skipped by "Start from phase"
    if (id === 'dissection' && startPhase > 1) return false;
    if (id === 'suckdown' && startPhase > 2) return false;
    if (id === 'leak' && startPhase > (isCabg ? 4 : 5)) return false;
    if (id === 'tee_crisis' && startPhase > (isCabg ? 4 : 5)) return false;
    return true;
  };

  const rollOne = (c) => {
    if (!eligible(c.id)) return false;
    if (sc.preset === 'custom') {
      if (!sc.flags[c.id]) return false;
      return sc.trigger === 'always' ? true : Math.random() < rateOf(c, proc.id);
    }
    // Advanced preset: roll by published incidence
    return Math.random() < rateOf(c, proc.id);
  };

  const chosen = {};
  for (const c of COMPLICATIONS) chosen[c.id] = rollOne(c);

  // In Advanced mode at least 1 crisis always occurs if any are eligible. The real rates are low,
  // so this is what makes most runs eventful: the pick keeps the real proportions between crises.
  if (sc.preset === 'advanced' && !Object.values(chosen).some(Boolean)) {
    const pool = COMPLICATIONS.filter(c => eligible(c.id));
    if (pool.length) {
      const total = pool.reduce((s, c) => s + rateOf(c, proc.id), 0);
      let r = Math.random() * total;
      let pick = pool[0];
      for (const c of pool) { r -= rateOf(c, proc.id); if (r <= 0) { pick = c; break; } }
      chosen[pick.id] = true;
    }
  }

  if (proc.CRISES) {
    for (const k in proc.CRISES) armed[k] = !!chosen[k];
    return { pfo, armed };
  }

  armed.suckdown = !!chosen.suckdown;
  armed.dissection = !!chosen.dissection;
  armed.leak = !!chosen.leak;
  if (chosen.tee_crisis) {
    // One of the two TEE findings: by their real rates, or 50/50 when the user drills it at 100%
    const parts = COMPLICATIONS.find(c => c.id === 'tee_crisis').rates[proc.id];
    const air = parts.find(r => r.k === 'tee_air').p, rv = parts.find(r => r.k === 'tee_rv').p;
    const drill = sc.preset === 'custom' && sc.trigger === 'always';
    if (Math.random() < (drill ? 0.5 : air / (air + rv))) armed.tee_air = true;
    else armed.tee_rv = true;
  }

  return { pfo, armed };
}

export function scenarioSummary(raw, procId = null) {
  const sc = normalizeScenario(raw);
  if (sc.preset === 'basic') return 'Basic (standard protocol)';
  if (sc.preset === 'advanced') return 'Advanced (incidence-weighted crises)';
  const active = COMPLICATIONS.filter(c => sc.flags[c.id] && (!procId || c.cases.includes(procId))).map(c => c.short);
  const modeLbl = sc.trigger === 'always' ? 'drill' : 'weighted %';
  return active.length ? `Custom (${active.length} · ${modeLbl})` : 'Custom (no crises)';
}

/**
 * Build procedure-compatible crisis actions, orders, failure definitions, and voice lines
 * so every procedure natively supports its own emergencies: 4 for the cardiac cases, 4 for each vascular case.
 */
export function buildCrisisPack(procId) {
  if (procId === 'carotid-cea') return carotidPack();
  if (procId === 'fempop-bypass') return fempopPack();
  const isCabg = procId === 'cabg';
  const phBypass = 1;
  const phChatter = 2;
  const phReperf = isCabg ? 4 : 5;
  const venTarget = isCabg ? 'canRa' : 'canIvc';
  const venCam = isCabg ? 'main' : 'low';
  const leakTarget = isCabg ? 'aorto' : 'root';
  const leakCam = isCabg ? 'aortotomy' : 'vessels';
  const srcDissect = isCabg ? 'DEC' : 'DEC';
  const srcTee = isCabg ? 'ACC' : 'LOU';
  const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, crisis: true, ...o });

  const FAIL = {
    suckdown_ignore: {
      sev: 2,
      t: 'Venous chatter & hypoperfusion',
      m: 'The venous line is sucking down and CPB flow has dropped below 3.5 L/min. Add volume via Perfusion and reposition the venous cannula before continuing.',
      bl: 60,
    },
    diss_press: {
      sev: 3,
      t: 'Catastrophic aortic rupture',
      m: 'You sutured or pressurized a dissecting ascending aorta under full line pressure. Always halt ascending aortic perfusion and switch to femoral/axillary true-lumen return first.',
    },
    diss_ignore: {
      sev: 3,
      t: 'Type A dissection propagation',
      m: 'Starting bypass or clamping across an unrepaired iatrogenic aortic dissection propagates the false lumen into the arch and coronaries.',
    },
    leak_tear: {
      sev: 2,
      t: isCabg ? 'Proximal hood tore under pressure' : 'Aortic wall tore under pressure',
      m: isCabg
        ? 'Stitching a pressurized proximal vein graft hood tears the aortic rim. Ask Perfusion to transiently drop MAP (~45 mmHg) before placing a 6-0 Prolene rescue stitch.'
        : 'Stitching a pressurized ascending aorta tears the friable rim. Ask Perfusion to transiently drop MAP (~45 mmHg) before placing felt-pledgeted rescue stitches.',
      bl: 280,
    },
    leak_ignore: {
      sev: 2,
      t: 'Active anastomotic hemorrhage',
      m: isCabg
        ? 'Blood is jetting from the proximal SVG–aortic anastomosis. Control the leak with transient hypotension and a 6-0 Prolene rescue stitch before moving on.'
        : 'Blood is jetting from the aortic suture line. Control the leak with transient hypotension and felt-pledgeted stitches before moving on.',
      bl: 240,
    },
    tee_air_wean: isCabg
      ? {
          sev: 3,
          t: 'Right ventricular ischemia & arrest',
          m: 'You attempted to wean with active right coronary (RCA) air embolism on TEE. Raise MAP via Perfusion to flush the RCA, vent the aortic root, and verify resolution on repeat TEE first.',
        }
      : {
          sev: 3,
          t: 'Massive air embolism on weaning',
          m: 'You attempted to wean with a retained LV apex air pocket visible on TEE. Always re-vent the aortic root and confirm clearance on repeat TEE first.',
        },
    tee_rv_wean: isCabg
      ? {
          sev: 2,
          t: 'Perioperative myocardial infarction',
          m: 'TEE showed new anterior wall hypokinesia with ST elevation from LIMA graft spasm. Give IV nitroglycerin/papaverine via Anesthesia and confirm wall motion recovery on repeat TEE before weaning.',
        }
      : {
          sev: 2,
          t: 'Acute right ventricular collapse',
          m: 'TEE showed severe RV dilatation and tricuspid regurgitation. Start milrinone/epinephrine support and confirm improvement on repeat TEE before weaning.',
        },
  };

  const ACTIONS = [
    // --- 1. Iatrogenic Aortic Dissection from Cannulation / Plaque Fracture ---
    R('cr_ao_halt', phBypass, 'Perfusion', 'halt_ao', {
      iff: 'crisis:dissection',
      t: 'Halt ascending line & switch to femoral/axillary',
      how: 'Perfusion emergency: immediately stop ascending aortic line pressure and establish true-lumen femoral/axillary arterial return.',
      why: 'Continuing flow through a malpositioned ascending cannula pressurizes the false lumen and causes fatal arch/coronary malperfusion.',
      src: srcDissect,
      min: 4,
    }),
    {
      id: 'cr_ao_fix',
      ph: phBypass,
      type: 'place',
      tool: ['p40', 'p30'],
      pts: 'canAo',
      tol: 1.15,
      req: [['cr_ao_halt', 'diss_press']],
      iff: 'crisis:dissection',
      crisis: true,
      t: 'Pledgeted repair of aortic intimal tear',
      how: '4-0 Prolene with Teflon felt pledgets. Close the cannulation plaque-fracture tear and obliterate the entry flap.',
      why: 'Once ascending pressure is off and true-lumen perfusion is established, pledgeted mattress sutures seal the entry site safely.',
      src: srcDissect,
      cam: 'vessels',
      min: 6,
    },

    // --- 2. Venous Suck-Down & Cannula Chatter ---
    R('cr_vol', phChatter, 'Perfusion', 'vol_bolus', {
      iff: 'crisis:suckdown',
      t: 'Volume bolus & ease venous vacuum',
      how: 'Ask Perfusion to add 500 mL volume to the venous reservoir and ease vacuum-assisted drainage.',
      why: 'Low intravascular volume collapses the vena cava around the cannula ports, causing violent chatter and air entrainment.',
      src: srcDissect,
      min: 1,
    }),
    {
      id: 'cr_ven_adj',
      ph: phChatter,
      type: 'place',
      tool: ['mano'],
      pts: venTarget,
      tol: 1.4,
      iff: 'crisis:suckdown',
      crisis: true,
      t: 'Reposition the venous cannula',
      how: isCabg
        ? 'By hand. Pull back and rotate the two-stage atrial cannula slightly off the IVC wall.'
        : 'By hand. Reposition the IVC cannula 1 cm off the caval wall to clear the side holes.',
      why: 'Caval wall impingement against the cannula basket triggers recurrent suck-down even after volume resuscitation.',
      src: srcDissect,
      cam: venCam,
      min: 1,
    },

    // --- 3. Active Post-Unclamp Anastomotic Leak & Rescue Repair ---
    R('cr_hypo', phReperf, 'Perfusion', 'drop_map', {
      iff: 'crisis:leak',
      t: 'Transiently lower arterial pressure',
      how: 'Ask Perfusion to momentarily drop pump flow / MAP to ~45 mmHg so you can repair the aortic leak safely.',
      why: 'Placing rescue stitches into a pressurized ascending aorta tears the tissue and widens the leak.',
      src: srcDissect,
      min: 1,
    }),
    {
      id: 'cr_leak_fix',
      ph: phReperf,
      type: 'place',
      tool: isCabg ? ['p60', 'p50'] : ['p40', 'p50'],
      pts: leakTarget,
      tol: 1.25,
      req: [['cr_hypo', 'leak_tear']],
      iff: 'crisis:leak',
      crisis: true,
      t: isCabg ? '6-0 Prolene rescue stitch on proximal SVG' : 'Pledgeted rescue stitch on aortic leak',
      how: isCabg
        ? '6-0 Prolene. Place a delicate adventitial rescue stitch at the leaking proximal SVG–aortic hood without narrowing the graft ostium.'
        : '4-0 or 5-0 Prolene with felt pledgets. Place a deep horizontal mattress stitch across the pulsatile aortic anastomotic jet.',
      why: isCabg
        ? 'Fine 6-0 Prolene under transient low MAP seals the proximal vein hood while preserving graft ostial diameter and TTF flow.'
        : 'Felt pledgets distribute suture tension across friable aortic adventitia and achieve dry hemostasis without narrowing the lumen.',
      src: srcDissect,
      cam: leakCam,
      min: 4,
    },

    // --- 4A. Dynamic TEE Finding A: HTx = Retained LV apex air | CABG = Right coronary (RCA) air embolism ---
    ...(isCabg ? [
      R('cr_rca_map', phReperf, 'Perfusion', 'raise_map', {
        iff: 'crisis:tee_air',
        t: 'Raise MAP (~85 mmHg) to flush RCA air',
        how: 'Ask Perfusion to transiently elevate perfusion pressure (MAP ~85 mmHg) to drive microbubbles through the right coronary bed.',
        why: 'Because the RCA ostium sits anteriorly when supine, aortic root air preferentially enters the RCA; higher coronary perfusion pressure flushes bubbles distally.',
        src: srcTee,
        min: 1,
      }),
    ] : []),
    {
      id: 'cr_deair',
      ph: phReperf,
      type: 'place',
      tool: ['vent'],
      pts: 'root',
      tol: 1.25,
      iff: 'crisis:tee_air',
      crisis: true,
      t: isCabg ? 'Vent aortic root & clear RCA air' : 'Re-vent aortic root & clear LV air',
      how: isCabg
        ? 'Aortic root vent. Aggressively vent the anterior ascending aorta to evacuate remaining bubbles feeding the RCA ostium.'
        : 'Aortic root vent. Suction aggressively while filling the heart and shaking out bubbles trapped at the LV apex.',
      why: isCabg
        ? 'Removing residual anterior root air stops recurrent embolization down the right coronary artery.'
        : 'TEE detected residual mobile air pockets; ejecting before de-airing causes coronary air lock or stroke.',
      src: srcTee,
      cam: 'vessels',
      min: 3,
    },
    R('cr_tee_air_ok', phReperf, 'Anesthesia', 'tee_recheck', {
      req: isCabg ? ['cr_rca_map', 'cr_deair'] : ['cr_deair'],
      iff: 'crisis:tee_air',
      t: isCabg ? 'Repeat TEE inferior/RV wall check' : 'Repeat TEE air clearance check',
      how: isCabg
        ? 'Have Anesthesia re-check inferior/RV contractility and ST segments on TEE & ECG.'
        : 'Have Anesthesia re-inspect the LV apex, LA roof, and aortic root on TEE.',
      why: isCabg
        ? 'Confirm resolution of RCA ischemia and wall motion recovery before weaning off bypass.'
        : 'Confirm absence of mobile air microbubbles before transferring load off bypass.',
      src: srcTee,
      min: 1,
    }),

    // --- 4B. Dynamic TEE Finding B: HTx = Acute RV failure | CABG = LIMA arterial graft spasm ---
    R('cr_rv_drug', phReperf, 'Anesthesia', 'rv_rescue', {
      iff: 'crisis:tee_rv',
      opt: isCabg
        ? [['Phenylephrine 200 mcg', 0], ['IV Nitroglycerin + Papaverine', 1], ['Esmolol 20 mg', 0]]
        : [['Esmolol 20 mg', 0], ['Milrinone + Epinephrine', 1], ['0.9% Saline 1 L', 0]],
      t: isCabg ? 'Relieve LIMA graft spasm (TEE-guided)' : 'Treat acute RV failure (TEE-guided)',
      how: isCabg
        ? 'TEE shows anterior wall hypokinesia with ST elevation from acute LIMA spasm. Choose the targeted arterial vasodilator.'
        : 'TEE shows severe RV dilatation and functional TR. Choose the targeted inodilator/inotrope regimen.',
      why: isCabg
        ? 'Internal mammary arteries are prone to spasm; nitroglycerin and papaverine dilate the conduit and restore LAD flow, whereas alpha-agonists worsen spasm.'
        : 'Milrinone lowers pulmonary vascular resistance while augmenting RV contractility; beta-blockers or blind fluid boluses worsen RV overdistension.',
      bad: isCabg
        ? 'That worsens LIMA conduit ischemia. You need targeted arterial vasodilation: IV Nitroglycerin + Papaverine.'
        : 'That worsens acute right ventricular failure. You need pulmonary vasodilation plus inotropy: Milrinone + Epinephrine.',
      src: srcTee,
      min: 2,
    }),
    R('cr_tee_rv_ok', phReperf, 'Anesthesia', 'tee_recheck', {
      req: ['cr_rv_drug'],
      iff: 'crisis:tee_rv',
      t: isCabg ? 'Repeat TEE anterior wall & TTF check' : 'Repeat TEE ventricular check',
      how: isCabg
        ? 'Have Anesthesia re-assess anterior wall motion on TEE and ST-segment normalization.'
        : 'Have Anesthesia re-assess RV systolic excursion (TAPSE) and tricuspid regurgitation on TEE.',
      why: isCabg
        ? 'Confirm LIMA–LAD perfusion and anterior wall recovery before transferring load off bypass.'
        : 'Confirm hemodynamic recovery on TEE before weaning from cardiopulmonary bypass.',
      src: srcTee,
      min: 1,
    }),
  ];

  // Dynamic emergency voice orders (shown in team popups only while their crisis is active)
  const ORDERS = {
    Perfusion: [
      ['halt_ao', 'Halt aortic line → femoral/axillary', 'dissection'],
      ['vol_bolus', 'Volume bolus (500 mL) + ease vacuum', 'suckdown'],
      ['drop_map', 'Lower MAP (~45 mmHg) for repair', 'leak'],
      ...(isCabg ? [['raise_map', 'Raise MAP (~85 mmHg) to flush RCA', 'tee_air']] : []),
    ],
    Anesthesia: [
      ['rv_rescue', isCabg ? 'Relieve LIMA spasm (vasodilator)' : 'RV failure rescue (inodilator)', 'tee_rv'],
      ['tee_recheck', 'Repeat TEE check', ['tee_air', 'tee_rv']],
    ],
  };

  const SAY = {
    cr_ao_halt: 'Ascending line off! True-lumen femoral/axillary return established — line pressure normal, flap stabilized.',
    cr_vol: '500 mL crystalloid into the reservoir and vacuum eased — check the venous cannula position.',
    cr_hypo: 'Flow down transiently, MAP at 45 mmHg. Place your rescue stitch now.',
    cr_rca_map: 'Perfusion pressure raised to 85 mmHg — flushing air bubbles through the right coronary bed.',
    cr_rv_drug: isCabg
      ? 'IV nitroglycerin and papaverine running. LIMA pedicle dilating and ST elevation easing.'
      : 'Milrinone and low-dose epinephrine running. PA pressures easing and RV wall motion improving.',
    cr_tee_air_ok: isCabg
      ? 'Repeat TEE: Inferior wall and RV contractility recovered, ST segments back to baseline. Cleared to wean.'
      : 'Repeat TEE: LV apex and aortic root completely clear of air bubbles. Cleared to wean.',
    cr_tee_rv_ok: isCabg
      ? 'Repeat TEE: Anterior wall motion vigorous, ST segments normalized, LIMA–LAD flow brisk. Safe to wean.'
      : 'Repeat TEE: RV contractility recovered, tricuspid regurgitation down to mild. Safe to wean.',
  };

  return { FAIL, ACTIONS, ORDERS, SAY };
}
