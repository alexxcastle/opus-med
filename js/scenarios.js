// Clinical Scenario & Intraoperative Complications Engine for Opus Med.
// Supports three simulation profiles:
//   - 'basic'    : Canonical protocol without randomized intraoperative crises
//   - 'advanced' : Randomized intraoperative crises weighted by real clinical incidence
//   - 'custom'   : Full user control over individual complications and trigger probability

export const COMPLICATIONS = [
  {
    id: 'suckdown',
    title: 'Venous suck-down & cannula chatter',
    short: 'Venous suck-down',
    badge: '~18% CPB',
    incidence: 0.28,
    cases: ['heart-transplant', 'cabg'],
    desc: 'Negative venous pressure, violent line chatter, and falling CPB flow requiring reservoir volume and cannula repositioning.',
  },
  {
    id: 'dissection',
    title: 'Iatrogenic aortic dissection',
    short: 'Aortic dissection',
    badge: '~0.2% real · 16% sim',
    incidence: 0.16,
    cases: ['heart-transplant', 'cabg'],
    desc: 'Plaque fracture at aortic cannulation with high line pressure and TEE intimal flap requiring immediate alternate arterial return and pledgeted repair.',
  },
  {
    id: 'leak',
    title: 'Post-unclamp anastomotic leak',
    short: 'Anastomotic leak',
    badge: '~15% post-unclamp',
    incidence: 0.28,
    cases: ['heart-transplant', 'cabg'],
    desc: 'Active pulsatile bleeding from the aortic suture line after reperfusion requiring transient hypotension and felt-pledgeted rescue stitches.',
  },
  {
    id: 'tee_crisis',
    title: 'Dynamic TEE finding (air / RV failure)',
    short: 'Dynamic TEE crisis',
    badge: '~15% pre-wean',
    incidence: 0.26,
    cases: ['heart-transplant', 'cabg'],
    desc: 'Unplanned TEE discovery before weaning — retained LV apex air pocket or acute RV dilatation with severe TR — requiring targeted rescue and repeat echo.',
  },
];

export const DEFAULT_SCENARIO = () => ({
  preset: 'basic',        // 'basic' | 'advanced' | 'custom'
  trigger: 'always',      // in custom mode: 'always' (100% drill) | 'incidence' (weighted %)
  flags: {
    suckdown: true,
    dissection: true,
    leak: true,
    tee_crisis: true,
  },
  pfo: 'auto',            // 'auto' (25% HTx) | 'on' | 'off'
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
  return { preset, trigger, flags, pfo };
}

/**
 * Resolves which complications are armed for a given run based on preset, incidence weights,
 * and starting phase.
 * Returns { pfo: 0|1, armed: { suckdown, dissection, leak, tee_air, tee_rv } }
 */
export function rollScenario(scenarioInput, proc, startPhase = 0) {
  const sc = normalizeScenario(scenarioInput);
  const isCabg = proc.id === 'cabg';

  // PFO resolution (Heart Transplant only)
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
      return sc.trigger === 'always' ? true : Math.random() < c.incidence;
    }
    // Advanced preset: roll by weighted clinical incidence
    return Math.random() < c.incidence;
  };

  const chosen = {};
  for (const c of COMPLICATIONS) chosen[c.id] = rollOne(c);

  // In Advanced mode, ensure at least 1 realistic weighted crisis occurs if any are eligible
  if (sc.preset === 'advanced' && !Object.values(chosen).some(Boolean)) {
    const pool = COMPLICATIONS.filter(c => eligible(c.id));
    if (pool.length) {
      const total = pool.reduce((s, c) => s + c.incidence, 0);
      let r = Math.random() * total;
      let pick = pool[0];
      for (const c of pool) { r -= c.incidence; if (r <= 0) { pick = c; break; } }
      chosen[pick.id] = true;
    }
  }

  armed.suckdown = !!chosen.suckdown;
  armed.dissection = !!chosen.dissection;
  armed.leak = !!chosen.leak;
  if (chosen.tee_crisis) {
    // 50/50 between retained LV apex air pocket and acute dynamic RV failure on TEE
    if (Math.random() < 0.5) armed.tee_air = true;
    else armed.tee_rv = true;
  }

  return { pfo, armed };
}

export function scenarioSummary(raw) {
  const sc = normalizeScenario(raw);
  if (sc.preset === 'basic') return 'Basic (standard protocol)';
  if (sc.preset === 'advanced') return 'Advanced (incidence-weighted crises)';
  const active = COMPLICATIONS.filter(c => sc.flags[c.id]).map(c => c.short);
  const modeLbl = sc.trigger === 'always' ? 'drill' : 'weighted %';
  return active.length ? `Custom (${active.length} · ${modeLbl})` : 'Custom (no crises)';
}

/**
 * Build procedure-compatible crisis actions, orders, failure definitions, and voice lines
 * so every procedure (Heart Transplant & CABG) natively supports all 4 emergencies.
 */
export function buildCrisisPack(procId) {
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
      t: 'Aortic wall tore under pressure',
      m: 'Stitching a pressurized ascending aorta tears the friable rim. Ask Perfusion to transiently drop MAP (~45 mmHg) before placing felt-pledgeted rescue stitches.',
      bl: 280,
    },
    leak_ignore: {
      sev: 2,
      t: 'Active anastomotic hemorrhage',
      m: 'Blood is jetting from the aortic suture line. Control the leak with transient hypotension and felt-pledgeted stitches before moving on.',
      bl: 240,
    },
    tee_air_wean: {
      sev: 3,
      t: 'Massive air embolism on weaning',
      m: 'You attempted to wean with a retained LV apex air pocket visible on TEE. Always re-vent the aortic root and confirm clearance on repeat TEE first.',
    },
    tee_rv_wean: {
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
      tool: ['p40', 'p50'],
      pts: leakTarget,
      tol: 1.25,
      req: [['cr_hypo', 'leak_tear']],
      iff: 'crisis:leak',
      crisis: true,
      t: 'Pledgeted rescue stitch on aortic leak',
      how: '4-0 or 5-0 Prolene with felt pledgets. Place a deep horizontal mattress stitch across the pulsatile aortic anastomotic jet.',
      why: 'Felt pledgets distribute suture tension across friable aortic adventitia and achieve dry hemostasis without narrowing the lumen.',
      src: srcDissect,
      cam: leakCam,
      min: 4,
    },

    // --- 4A. Dynamic TEE Finding: Retained LV Apex Air Pocket ---
    {
      id: 'cr_deair',
      ph: phReperf,
      type: 'place',
      tool: ['vent'],
      pts: 'root',
      tol: 1.25,
      iff: 'crisis:tee_air',
      crisis: true,
      t: 'Re-vent aortic root & clear LV air',
      how: 'Aortic root vent. Suction aggressively while filling the heart and shaking out bubbles trapped at the LV apex.',
      why: 'TEE detected residual mobile air pockets; ejecting before de-airing causes coronary air lock or stroke.',
      src: srcTee,
      cam: 'vessels',
      min: 3,
    },
    R('cr_tee_air_ok', phReperf, 'Anesthesia', 'tee_recheck', {
      req: ['cr_deair'],
      iff: 'crisis:tee_air',
      t: 'Repeat TEE air clearance check',
      how: 'Have Anesthesia re-inspect the LV apex, LA roof, and aortic root on TEE.',
      why: 'Confirm absence of mobile air microbubbles before transferring load off bypass.',
      src: srcTee,
      min: 1,
    }),

    // --- 4B. Dynamic TEE Finding: Acute RV Dilatation & Severe TR ---
    R('cr_rv_drug', phReperf, 'Anesthesia', 'rv_rescue', {
      iff: 'crisis:tee_rv',
      opt: [['Esmolol 20 mg', 0], ['Milrinone + Epinephrine', 1], ['0.9% Saline 1 L', 0]],
      t: 'Treat acute RV failure (TEE-guided)',
      how: 'TEE shows severe RV dilatation and functional TR. Choose the targeted inodilator/inotrope regimen.',
      why: 'Milrinone lowers pulmonary vascular resistance while augmenting RV contractility; beta-blockers or blind fluid boluses worsen RV overdistension.',
      bad: 'That worsens acute right ventricular failure. You need pulmonary vasodilation plus inotropy: Milrinone + Epinephrine.',
      src: srcTee,
      min: 2,
    }),
    R('cr_tee_rv_ok', phReperf, 'Anesthesia', 'tee_recheck', {
      req: ['cr_rv_drug'],
      iff: 'crisis:tee_rv',
      t: 'Repeat TEE ventricular check',
      how: 'Have Anesthesia re-assess RV systolic excursion (TAPSE) and tricuspid regurgitation on TEE.',
      why: 'Confirm hemodynamic recovery on TEE before weaning from cardiopulmonary bypass.',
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
    ],
    Anesthesia: [
      ['rv_rescue', 'RV failure rescue (inodilator)', 'tee_rv'],
      ['tee_recheck', 'Repeat TEE check', ['tee_air', 'tee_rv']],
    ],
  };

  const SAY = {
    cr_ao_halt: 'Ascending line off! True-lumen femoral/axillary return established — line pressure normal, flap stabilized.',
    cr_vol: '500 mL crystalloid into the reservoir and vacuum eased — check the venous cannula position.',
    cr_hypo: 'Flow down transiently, MAP at 45 mmHg. Place your pledgeted rescue stitch now.',
    cr_rv_drug: 'Milrinone and low-dose epinephrine running. PA pressures easing and RV wall motion improving.',
    cr_tee_air_ok: 'Repeat TEE: LV apex and aortic root completely clear of air bubbles. Cleared to wean.',
    cr_tee_rv_ok: 'Repeat TEE: RV contractility recovered, tricuspid regurgitation down to mild. Safe to wean.',
  };

  return { FAIL, ACTIONS, ORDERS, SAY };
}
