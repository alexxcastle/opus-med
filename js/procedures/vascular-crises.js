// Intraoperative emergencies of the two vascular cases. Each entry of CRISES is read by the engine:
//   on: action that triggers it · needs: actions that resolve it · end: who reports it is over
//   leak: active bleeding point, slower once `calm` is done · poor: suture lines that can cause it when badly sewn
//   block(id, D, tech): fail key when the surgeon goes on without dealing with it
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, crisis: true, ...o });

export function carotidPack() {
  const FAIL = {
    brady_ignore: { sev: 2, t: 'Vagal collapse', m: 'You kept pulling on the bifurcation with a heart rate of 38 and the pressure falling. Stop touching it and let anesthesia treat the reflex first.' },
    leak_tear: { sev: 2, t: 'Suture line tore', m: 'You put a stitch into an artery under full pressure and the hole got bigger. Ask anesthesia for a lower pressure first.', bl: 180 },
    leak_ignore: { sev: 2, t: 'Expanding neck hematoma', m: 'The carotid suture is still leaking. Lower the pressure and place the rescue stitch before you go on.', bl: 160 },
  };

  const ACTIONS = [
    // --- Carotid sinus reflex during dissection
    { id: 'cr_stop', ph: 0, type: 'place', tool: ['mano'], pts: 'sinus', tol: 1.3, iff: 'crisis:cea_brady', crisis: true, t: 'Take your hands off the bifurcation', how: 'By hand. Release all traction and rest a finger next to the carotid bulb, without pressing.', why: 'Dissecting or pressing on the carotid can slow the heart and drop the pressure.', src: 'UNO', cam: 'carotid_bif', min: 1 },
    R('cr_atro', 0, 'Anesthesia', 'vagal', { iff: 'crisis:cea_brady', opt: [['Esmolol 30 mg', 0], ['Atropine 0.6 mg + ephedrine', 1], ['Nitroglycerin 100 mcg', 0]], t: 'Treat the bradycardia', how: 'Heart rate 38, pressure falling. Tell anesthesia what to give.', why: 'Atropine blocks the vagal reflex, ephedrine brings the pressure back. Lidocaine around the sinus nerve is kept for reflexes that come back: ESVS advises against using it routinely (class III).', bad: 'That slows the heart or drops the pressure even more. You need atropine with a vasopressor.', src: 'ESVS', min: 1 }),

    // --- EEG drop after clamping: pressure, then shunt
    R('cr_map', 2, 'Anesthesia', 'map_max', { iff: 'crisis:cea_eeg_drop', t: 'Push the pressure higher', how: 'Ask for more phenylephrine right now, before you open the artery.', why: 'It is the fastest way to push blood through the collaterals while you get the shunt in.', src: 'MAYO', min: 1 }),
    { id: 'cr_shunt', ph: 3, type: 'place', tool: ['shunt'], pts: 'shunt', tol: .95, req: ['cr_map', 'arterio', 'ever', 'placca'], iff: 'crisis:cea_eeg_drop', crisis: true, t: 'Insert the carotid shunt', how: 'Shunt. Common carotid end first, let it bleed to clear the air, then the internal carotid.', why: 'It carries blood around the open segment, so the hemisphere is perfused while you work.', src: 'MAYO', cam: 'carotid_bif', min: 2, alt: { tea: { req: ['cr_map', 'arterio'] }, eea: { how: 'Shunt. Common carotid end first, let it bleed to clear the air, then into the everted internal carotid.', why: 'In eversion the shunt can go in only once the plaque is out. Until then the raised pressure protects the brain.', src: 'ESVS' } } },
    { id: 'cr_shunt_out', ph: 4, type: 'place', tool: ['pinza', 'shunt'], pts: 'shuntOff', tol: 1.2, iff: 'done:cr_shunt', when: st => (st.bites?.an_patch?.length || 0) >= 12 || (st.bites?.an_ica?.length || 0) >= 10, crisis: true, t: 'Take the shunt out', how: 'Forceps. Internal carotid end first, clamp again, then the common end. Then finish the suture.', why: 'There is just enough gap left to pull it out. After this the clock counts for the brain again: be quick.', src: 'MAYO', cam: 'carotid_bif', min: 1 },

    // --- Loose distal intima
    { id: 'cr_tack', ph: 3, type: 'place', tool: ['p70', 'p60'], pts: 'tack', tol: .6, iff: 'crisis:cea_flap', crisis: true, t: 'Tack the intimal flap', how: '7-0 Prolene. Three small stitches across the loose edge, knots on the outside.', why: 'They pin the step to the wall, so the flow cannot get under it.', src: 'MAYO', cam: 'ica_distal', min: 4 },

    // --- Leak from the suture line
    R('cr_press', 4, 'Anesthesia', 'map_low', { iff: 'crisis:cea_patch_leak', t: 'Ease the pressure down', how: 'Ask for a gentle drop to a mean of about 70, not lower.', why: 'A calmer artery holds the stitch. Too low and the brain you have just reperfused suffers.', src: 'MAYO', min: 1 }),
    { id: 'cr_leak_fix', ph: 4, type: 'place', tool: ['p60', 'p70'], pts: 'leakC', tol: .75, req: [['cr_press', 'leak_tear']], iff: 'crisis:cea_patch_leak', crisis: true, t: 'Rescue stitch on the leak', how: '6-0 Prolene. One shallow stitch across the bleeding point.', why: 'Most oozing stops with a few minutes of pressure. A jet needs a stitch, small enough not to narrow the internal carotid.', src: 'MAYO', cam: 'carotid_bif', min: 3 },
  ];

  const ORDERS = {
    Anesthesia: [
      ['vagal', 'Treat the bradycardia', 'cea_brady'],
      ['map_max', 'Push the pressure higher', 'cea_eeg_drop'],
      ['map_low', 'Ease the pressure down (MAP 70)', 'cea_patch_leak'],
    ],
  };

  const SAY = {
    cr_atro: 'Atropine and ephedrine in. Heart rate is climbing: 52… 64.',
    cr_map: 'Mean pressure going to 115. The EEG is still slow on the left. Get the shunt in.',
    cr_press: 'Mean pressure down to 70. Go ahead with the stitch.',
  };

  const CRISES = {
    cea_brady: {
      on: 'facciale',
      say: [['Anesthesia', 'Heart rate is 38 and pressure is dropping! You are on the carotid sinus. Stop pulling.']],
      ban: ['Carotid sinus reflex', 'Release the bifurcation, then ask Anesthesia for atropine and a vasopressor.', 6600],
      needs: ['cr_stop', 'cr_atro'],
      end: ['Anesthesia', 'Rate 68, pressure back to normal. You can go on, gently.'],
      block: id => (/^(cn1|lacci_)/.test(id) ? 'brady_ignore' : null),
    },
    cea_eeg_drop: {
      on: 'eeg',
      say: [['Anesthesia', 'EEG is slowing over the left hemisphere and SSEP amplitude is down by half! It is not tolerating the clamp.']],
      ban: ['Cerebral ischemia on clamping', 'Push the pressure up at once, open the artery, and get a shunt in before you continue.', 7000],
      needs: ['cr_map', 'cr_shunt'],
      end: ['Anesthesia', 'Flow through the shunt. EEG is coming back, both sides look the same.'],
      block: (id, D, tech) => ((tech === 'eea' ? /^(core|endpoint|an_)/ : /^(piano|placca|endpoint|patch|an_)/).test(id) ? 'shunt_needed' : null),
    },
    cea_flap: {
      on: 'endpoint',
      say: [['First assistant', 'There is a loose edge at the top. The intima lifts when I flush it.']],
      ban: ['Distal intimal flap', 'The step in the internal carotid is not adherent. Tack it with 7-0 Prolene before you close.', 6600],
      needs: ['cr_tack'],
      end: ['First assistant', 'Flat and stuck down. It does not lift any more.'],
      block: id => (/^(patch|an_)/.test(id) ? 'flap_dissect' : null),
    },
    cea_patch_leak: {
      on: 'un_ica', poor: ['an_patch', 'an_ica'],
      say: [['First assistant', 'It is spraying from the suture line! Have the pressure eased down before you put a stitch in it.']],
      ban: ['Suture line leak', 'Ask Anesthesia to ease the pressure down, then place one 6-0 rescue stitch.', 6600],
      jet: 'leakC', bl: 90, pool: .18,
      leak: { at: 'leakC', calm: 'cr_press', rate: [15, 5] },
      needs: ['cr_press', 'cr_leak_fix'],
      end: ['First assistant', 'Dry. And the internal carotid is still wide open.'],
      block: id => (/^(sonda|duplex|protamina|emostasi|drenaggio|conta)/.test(id) ? 'leak_ignore' : null),
    },
  };
  return { FAIL, ACTIONS, ORDERS, SAY, CRISES };
}

export function fempopPack() {
  const FAIL = {
    vein_tear: { sev: 2, t: 'Vein tore further', m: 'You chased the hole with a needle without controlling it. Press with a finger first, then sew.', bl: 260 },
    pop_ignore: { sev: 2, t: 'Venous hemorrhage', m: 'The popliteal vein is still bleeding under your instruments. Press, dry the field and repair it first.', bl: 220 },
    leak_tear: { sev: 2, t: 'Hood tore under pressure', m: 'You put a stitch into a vein hood under arterial pressure and it split. Clamp the common femoral for a moment first.', bl: 260 },
    leak_ignore: { sev: 2, t: 'Active groin hemorrhage', m: 'The proximal anastomosis is still spraying. Clamp, repair and release before you go on.', bl: 240 },
  };

  const ACTIONS = [
    // --- Torn popliteal vein during exposure
    { id: 'cr_pv_press', ph: 2, type: 'place', tool: ['mano'], pts: 'popV', tol: 1.3, iff: 'crisis:fp_pop_bleed', crisis: true, t: 'Press on the bleeding vein', how: 'By hand. One finger, right on the hole.', why: 'Finger pressure is often enough to control venous bleeding for a while. The tibial nerve crosses this space: no blind clamps.', src: 'BAL', src2: 'POP', cam: 'ak_pop', min: 2, alt: { bk: { cam: 'bk_pop' } } },
    { id: 'cr_pv_fix', ph: 2, type: 'place', tool: ['p60', 'p50'], pts: 'popV', tol: .85, req: [['cr_pv_press', 'vein_tear']], dry: .28, iff: 'crisis:fp_pop_bleed', crisis: true, t: 'Repair the popliteal vein', how: 'Suction until you see the edges, then 6-0 Prolene along the tear.', why: 'In a series of popliteal vein injuries, the leg stayed swollen after 50.9% of ligations and 13.2% of repairs.', src: 'RIC', src2: 'BAL', cam: 'ak_pop', min: 5, alt: { bk: { cam: 'bk_pop' } } },

    // --- Leak from the proximal hood
    { id: 'cr_fp_clamp', ph: 4, type: 'place', tool: ['vclamp'], pts: 'clampCfa', tol: 1, iff: 'crisis:fp_anast_leak', crisis: true, t: 'Clamp the common femoral again', how: 'Vascular clamp, just for the time of one stitch.', why: 'Stop the inflow, then add a stitch where it leaks. Keep it short, because still blood clots.', src: 'HAR', cam: 'groin', min: 1 },
    { id: 'cr_fp_fix', ph: 4, type: 'place', tool: ['p60', 'p50'], pts: 'leakF', tol: .8, req: [['cr_fp_clamp', 'leak_tear']], iff: 'crisis:fp_anast_leak', crisis: true, t: 'Rescue stitch on the hood', how: '6-0 Prolene. One extra stitch, exactly where it leaks.', why: 'With the flow stopped the vessel flattens: take care not to catch the back wall.', src: 'HAR', cam: 'groin', min: 3 },

    // --- Twisted graft
    { id: 'cr_twist', ph: 4, type: 'place', tool: ['pinza', 'mano'], pts: 'twist', tol: 1.2, iff: 'crisis:fp_twist', crisis: true, t: 'Untwist the graft', how: 'Forceps. Hold the outer layer and turn the vein back until the ink line runs straight.', why: 'In a real case this can mean taking the distal anastomosis down and sewing it again. Leaving the twist means losing the graft.', src: 'GVG', cam: 'ak_pop', min: 12, alt: { bk: { cam: 'bk_pop' } } },
    R('cr_twist_ok', 4, 'Nurse', 'recheck', { req: ['cr_twist'], iff: 'crisis:fp_twist', t: 'Repeat the Doppler', how: 'Ask for the graft signal again.', why: 'A defect is fixed only when the second check is normal.', src: 'GVG', min: 2 }),

    // --- Stuck valve and missed branch
    { id: 'cr_valve', ph: 4, type: 'place', tool: ['valvulo'], pts: 'valve', tol: .9, iff: 'crisis:fp_valve', crisis: true, t: 'Cut the stuck valve', how: 'Valvulotome, through a side branch. Pull it back once, slowly.', why: 'A scarred leaflet narrows the vein even when it is reversed. Turning the blade the wrong way cuts the wall.', src: 'GVG', cam: 'groin', min: 5 },
    { id: 'cr_ramo', ph: 4, type: 'place', tool: ['seta'], pts: 'ramo', tol: .9, iff: 'crisis:fp_valve', crisis: true, t: 'Tie the missed branch', how: '2-0 silk around the open branch.', why: 'A branch that was not tied well is one of the causes of early graft bleeding.', src: 'AVD', cam: 'groin', min: 2 },
    R('cr_valve_ok', 4, 'Nurse', 'recheck', { req: ['cr_valve', 'cr_ramo'], iff: 'crisis:fp_valve', t: 'Repeat the Doppler', how: 'Ask for the graft signal again.', why: 'A defect is fixed only when the second check is normal.', src: 'GVG', min: 2 }),
  ];

  const ORDERS = { Nurse: [['recheck', 'Repeat the graft Doppler', ['fp_twist', 'fp_valve']]] };

  const SAY = {
    cr_twist_ok: 'Line is straight. Crisp signal in the graft and beyond it, flow 130 mL/min.',
    cr_valve_ok: 'No more step in the velocity, no branch leaking. Flow 135 mL/min.',
  };

  const CRISES = {
    fp_pop_bleed: {
      on: 'guaina_p',
      say: [['First assistant', 'Dark blood welling up. That is the popliteal vein!']],
      ban: ['Popliteal vein bleeding', 'Finger on the hole, suction, then a 6-0 lateral repair. No blind clamps.', 6600],
      ooze: 'popV', bl: 120, pool: .38,
      leak: { at: 'popV', calm: 'cr_pv_press', rate: [13, 2], vein: 1 },
      needs: ['cr_pv_press', 'cr_pv_fix'],
      end: ['First assistant', 'Holding. The vein is open and it fills.'],
      block: id => (/^(nerv_p|vena_p|lacci_p|tunnel)/.test(id) ? 'pop_ignore' : null),
    },
    fp_anast_leak: {
      on: 'unclamp', poor: ['an_prox'],
      say: [['First assistant', 'A jet from the hood in the groin! Clamp the common femoral for a moment and I will show you the hole.']],
      ban: ['Proximal anastomosis leak', 'Clamp the common femoral briefly, then place one 6-0 rescue stitch on the hood.', 6600],
      jet: 'leakF', bl: 130, pool: .2,
      leak: { at: 'leakF', calm: 'cr_fp_clamp', rate: [18, 2] },
      needs: ['cr_fp_clamp', 'cr_fp_fix'],
      end: ['First assistant', 'Dry. Clamp off, the graft is pulsing again.'],
      block: id => (/^(sonda|angio|protamina|emostasi|conta)/.test(id) ? 'leak_ignore' : null),
    },
    fp_twist: {
      on: 'sonda',
      say: [['Nurse', 'The graft signal is a dull thud and there is almost nothing beyond it.'], ['First assistant', 'Look at the ink line. It goes round and round.']],
      ban: ['Twisted graft', 'The ink line spirals around the vein. Turn the graft back and repeat the Doppler.', 6600],
      needs: ['cr_twist', 'cr_twist_ok'],
      end: ['First assistant', 'That is a graft I would trust.'],
      block: id => (/^(angio|protamina|emostasi|conta)/.test(id) ? 'graft_twist' : null),
    },
    fp_valve: {
      on: 'sonda',
      say: [['Nurse', 'Velocity jumps in the upper graft, and I hear a hum next to it.'], ['First assistant', 'A valve is not opening there. And we missed a branch.']],
      ban: ['Stuck valve & open branch', 'Cut the valve with the valvulotome, tie the branch with 2-0 silk, then repeat the Doppler.', 6800],
      needs: ['cr_valve', 'cr_ramo', 'cr_valve_ok'],
      end: ['First assistant', 'Strong pulse all the way down.'],
      block: id => (/^(angio|protamina|emostasi|conta)/.test(id) ? 'valve_obstruct' : null),
    },
  };
  return { FAIL, ACTIONS, ORDERS, SAY, CRISES };
}
