// Intraoperative emergencies of the two pediatric cases. Same format as vascular-crises.js.
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, crisis: true, ...o });

export function coarctPack() {
  const FAIL = {
    chyle_ignore: { sev: 2, t: 'Chylothorax', m: 'You went on with lymph running into the chest. The baby will lose fat, protein and immune cells for weeks. Find the duct and tie it now.' },
    leak_tear: { sev: 2, t: 'Suture line tore', m: 'You put a stitch into a newborn aorta under full pressure and the hole got bigger. Have the pressure eased down first.', bl: 90 },
    leak_ignore: { sev: 3, t: 'Exsanguination', m: 'The aortic suture was still spraying. A newborn has about 300 mL of blood: there is no time to do anything else first.' },
    grad_ignore: { sev: 2, t: 'Residual coarctation', m: 'You accepted a gradient of 34 mmHg. This baby will be back in the operating room within months. Fix it now, while the chest is open.' },
    grad_bleed: { sev: 3, t: 'Aortic hemorrhage', m: 'You reopened the suture line without clamping the aorta again.' },
    bp_ignore: { sev: 2, t: 'Bleeding from the suture line', m: 'The pressure stayed at 88 on a fresh suture and it began to ooze. Treat the pressure before you go on.', bl: 90 },
  };
  const ACTIONS = [
    { id: 'cr_chyle', ph: 1, type: 'place', tool: ['seta', 'p60'], pts: 'chilo', tol: .85, iff: 'crisis:coa_chyle', crisis: true, t: 'Tie the leaking lymph vessel', how: '2-0 silk. One tie below the leak and one above it.', why: 'The thoracic duct runs right behind the aorta and is almost invisible in a fasting baby. Once you see milk, it is easy to find.', src: 'MUR', cam: 'coa_desc', min: 3 },
    R('cr_co_press', 4, 'Anesthesia', 'bp_down', { iff: 'crisis:coa_leak', t: 'Ease the pressure down', how: 'Ask for a systolic pressure of 50 to 60, and for blood to be ready.', why: 'It is the range used in newborn ductus surgery, so that the vessel does not tear.', src: 'CHE', min: 1 }),
    { id: 'cr_co_fix', ph: 4, type: 'place', tool: ['p70', 'p60'], pts: 'leakC', tol: .8, req: [['cr_co_press', 'leak_tear']], iff: 'crisis:coa_leak', crisis: true, t: 'Rescue stitch on the leak', how: '7-0 Prolene. One extra stitch across the bleeding point.', why: 'An extra stitch closes the leak. The authors cited here describe another way: tightening the loose loop.', src: 'JAR', cam: 'coa_iso', min: 2 },
    { id: 'cr_gr_clamp', ph: 4, type: 'place', tool: ['vclamp'], pts: 'clamps', tol: 1, iff: 'crisis:coa_grad', crisis: true, t: 'Clamp the aorta again', how: 'Vascular clamps, above and below the repair.', why: 'Heparin is still working: this is the moment to redo it.', src: 'KAU', cam: 'coa', min: 1 },
    { id: 'cr_gr_fix', ph: 4, type: 'place', tool: ['p70', 'p60'], pts: 'angolo', tol: .85, req: [['cr_gr_clamp', 'grad_bleed']], iff: 'crisis:coa_grad', crisis: true, t: 'Widen the tight corner', how: '7-0 Prolene. Take down the stitches that pucker the corner and sew it again with small, spread bites.', why: 'One bite taken too deep is enough to pull the wall in like a purse string.', src: 'KAU', cam: 'coa_iso', min: 6 },
    { id: 'cr_gr_un', ph: 4, type: 'place', tool: ['mano', 'vclamp'], pts: 'clamps', tol: 1.1, req: ['cr_gr_fix'], iff: 'crisis:coa_grad', crisis: true, t: 'Release the clamps again', how: 'By hand. Distal first, then proximal.', why: 'Same order as before, for the same reason.', src: 'KUM', cam: 'coa', min: 1 },
    R('cr_gr_ok', 4, 'Anesthesia', 'recheck', { iff: 'crisis:coa_grad', req: ['cr_gr_un'], t: 'Measure the gradient again', how: 'Ask for arm and leg pressures together.', why: 'A repair is finished only when the number says so.', src: 'XJT', min: 1 }),
    R('cr_bp', 4, 'Anesthesia', 'bp_treat', { iff: 'crisis:coa_bp', opt: [['Epinephrine 10 mcg', 0], ['Esmolol or nicardipine infusion', 1], ['Saline bolus 35 mL', 0]], t: 'Treat the hypertension', how: 'Mean pressure 88 on a fresh suture line. Tell anesthesia what to use.', why: 'Pressure sensors set for a blocked aorta keep pushing after the block is gone. A short-acting drug can be tuned minute by minute.', bad: 'That would push the pressure even higher. You need a short-acting beta-blocker or vasodilator.', src: 'FOX', min: 3 }),
  ];
  const ORDERS = { Anesthesia: [['bp_down', 'Ease the pressure down', 'coa_leak'], ['recheck', 'Measure the gradient again', 'coa_grad'], ['bp_treat', 'Treat the hypertension', 'coa_bp']] };
  const SAY = {
    cr_co_press: 'Systolic 55, mean 40. Blood is hanging. Put your stitch in.',
    cr_gr_ok: 'Arm 68, leg 63. Gradient of 5. Much better.',
    cr_bp: 'Esmolol is running. Mean pressure 74… 63… 56.',
  };
  const CRISES = {
    coa_chyle: {
      on: 'lacci',
      say: [['First assistant', 'Look behind the aorta. That fluid is not blood: it is milky. It is chyle.']],
      ban: ['Chyle leak', 'You opened a lymph vessel while freeing the aorta. Tie it above and below the leak.', 6600],
      needs: ['cr_chyle'],
      end: ['First assistant', 'Dry. No more milk behind the aorta.'],
      block: id => (/^(dotto|clamp_|eparina)/.test(id) ? 'chyle_ignore' : null),
    },
    coa_leak: {
      on: 'un_p', poor: ['an_ao', 'an_fl'],
      say: [['First assistant', 'It is spraying from the suture line! I have a finger on it. Get the pressure down.']],
      ban: ['Suture line leak', 'Ask Anesthesia for a lower pressure, then place one 7-0 rescue stitch.', 6600],
      jet: 'leakC', bl: 70, pool: .16,
      leak: { at: 'leakC', calm: 'cr_co_press', rate: [12, 4] },
      needs: ['cr_co_press', 'cr_co_fix'],
      end: ['First assistant', 'Dry. The aorta is still wide.'],
      block: id => (/^(grad|protamina|emostasi|pleura_c|drenaggio)/.test(id) ? 'leak_ignore' : null),
    },
    coa_grad: {
      on: 'grad',
      say: [['Anesthesia', 'Arm 86, leg 52. That is still a gradient of 34.']],
      ban: ['Residual gradient', 'The repair is tight at one corner. Clamp again, revise it, and repeat the measurement.', 7000],
      needs: ['cr_gr_clamp', 'cr_gr_fix', 'cr_gr_un', 'cr_gr_ok'],
      end: ['Anesthesia', 'Pressures in the arm and the leg match.'],
      block: id => (/^(protamina|emostasi|pleura_c|drenaggio)/.test(id) ? 'grad_ignore' : null),
    },
    coa_bp: {
      on: 'protamina',
      say: [['Anesthesia', 'Pressure is running away: 110 over 74, and the anesthesia is deep enough.']],
      ban: ['Paradoxical hypertension', 'The obstruction is gone but the baby still pushes against it. Tell Anesthesia what to give.', 6800],
      needs: ['cr_bp'],
      end: ['Anesthesia', 'Mean pressure 56. We will keep the infusion going in intensive care.'],
      block: id => (/^(emostasi|pleura_c|drenaggio)/.test(id) ? 'bp_ignore' : null),
    },
  };
  return { FAIL, ACTIONS, ORDERS, SAY, CRISES };
}

export function pyloricPack() {
  const FAIL = {
    desat_ignore: { sev: 3, t: 'Hypoxic cardiac arrest', m: 'Saturation was 79% and the heart was slowing. A baby has almost no oxygen reserve: stop and let anesthesia work.' },
    vent_wrong: { sev: 2, t: 'Hypoxia prolonged', m: 'The heart is slow because oxygen is low. Reopen the lungs first.' },
    perf_ignore: { sev: 2, t: 'Peritonitis', m: 'There is a hole in the mucosa and bile is leaking. Repair it before anything else.' },
    inc_ignore: { sev: 2, t: 'Incomplete myotomy', m: 'The halves still move together. Leave now and the baby will be vomiting again tomorrow.' },
  };
  const ACTIONS = [
    R('cr_ease', 1, 'Nurse', 'ease', { iff: 'crisis:py_desat', t: 'Take the pressure off the diaphragm', how: 'Stop. Ask for the pull on the stomach to be relaxed.', why: 'Infants have small lung reserves and use a lot of oxygen. Whatever pushes the diaphragm up makes them desaturate.', src: 'YUE', min: 1, alt: { lap: { how: 'Stop. Ask for the gas to be let out for a moment.' } } }),
    R('cr_vent', 1, 'Anesthesia', 'recruit', { iff: 'crisis:py_desat', req: ['cr_ease'], opt: [['Recruitment breaths, 100% oxygen', 1], ['Atropine and wait', 0], ['Carry on quickly', 0]], badKey: 'vent_wrong', t: 'Reopen the lungs', how: 'Tell anesthesia what you want done.', why: 'Low oxygen was recorded in 11% of these operations. Small airways collapse within seconds.', bad: 'The slow heart comes from low oxygen. Oxygen and slow, sustained breaths come first.', src: 'HYP', min: 1 }),
    { id: 'cr_pf_fix', ph: 2, type: 'place', tool: ['p50', 'p40'], pts: 'perf', tol: .75, iff: 'crisis:py_perf', crisis: true, t: 'Close the hole', how: '5-0 Prolene. Fine stitches across the hole in the mucosa.', why: 'Most perforations are at the duodenal end, where the muscle suddenly becomes thin.', src: 'CAC', cam: 'pyl_near', min: 4, alt: { lap: { how: '5-0 Prolene, tied inside. Many surgeons would convert to open surgery at this point.', cam: 'pyl_scope_near' } } },
    { id: 'cr_pf_om', ph: 2, type: 'place', tool: ['pinza'], pts: 'perf', tol: .8, req: ['cr_pf_fix'], iff: 'crisis:py_perf', crisis: true, t: 'Cover it with omentum', how: 'Forceps. Lay a tongue of omentum over the repair.', why: 'Living fat seals what the stitches may miss.', src: 'CAC', cam: 'pyl_near', min: 2, alt: { lap: { tool: ['lgrasp'], how: 'Grasper. Lay a tongue of omentum over the repair.', cam: 'pyl_scope_near' } } },
    R('cr_pf_ok', 2, 'Anesthesia', 'retest', { iff: 'crisis:py_perf', req: ['cr_pf_om'], t: 'Test the repair with air', how: 'Ask for a small amount of air through the stomach tube.', why: 'A repair counts only once it has been tested.', src: 'CAC', min: 1 }),
    { id: 'cr_ext', ph: 2, type: 'trace', tool: ['bisturi'], path: 'estendi', tol: .55, iff: 'crisis:py_incomplete', crisis: true, t: 'Extend the cut onto the stomach', how: 'Scalpel. Another half centimeter onto the antrum. Stay shallow.', why: 'The fibers left behind are almost always at the stomach end.', src: 'COC', cam: 'pyl_near', min: 1, alt: { lap: { tool: ['lknife'], how: 'Arthrotomy knife. Another half centimeter onto the antrum. Stay shallow.', cam: 'pyl_scope_near' } } },
    { id: 'cr_spread', ph: 2, type: 'place', tool: ['aprip'], pts: 'apriE', tol: .75, req: ['cr_ext'], iff: 'crisis:py_incomplete', crisis: true, t: 'Spread again', how: 'Pyloric spreader, in the new part of the cut.', why: 'Full opening in the middle is about 1.5 cm.', src: 'MEA', cam: 'pyl_near', min: 1, alt: { lap: { tool: ['lsprd'], cam: 'pyl_scope_near' } } },
  ];
  const ORDERS = { Anesthesia: [['recruit', 'Reopen the lungs', 'py_desat'], ['retest', 'Test the repair with air', 'py_perf']], Nurse: [['ease', 'Relax the abdomen', 'py_desat']] };
  const SAY = {
    cr_ease: 'Belly is soft. Nothing is pushing up.',
    cr_vent: 'Slow breaths, full oxygen. 84… 91… 98 percent.',
    cr_pf_ok: 'Air is in. No bubbles around the patch.',
  };
  const CRISES = {
    py_desat: {
      on: 'presa',
      say: [['Anesthesia', 'Stop, please. Saturation 79 and the heart rate is dropping.']],
      ban: ['Desaturation', 'Relieve the pressure on the diaphragm, then tell Anesthesia to reopen the lungs.', 6600],
      needs: ['cr_ease', 'cr_vent'],
      end: ['Anesthesia', 'Saturation 98, heart rate back to 144. Go ahead.'],
      block: id => (/^(vena|incidi|apri)/.test(id) ? 'desat_ignore' : null),
    },
    py_perf: {
      on: 'apri',
      say: [['First assistant', 'Wait. A bubble, and that is bile, right at the duodenal end.']],
      ban: ['Mucosal perforation', 'Close the hole, cover it with omentum, then test it with air.', 6600],
      needs: ['cr_pf_fix', 'cr_pf_om', 'cr_pf_ok'],
      end: ['First assistant', 'Sealed. We will wait a day before feeding.'],
      block: id => (/^(mobile|aria|emostasi|riponi|conta|sgonfia)/.test(id) ? 'perf_ignore' : null),
    },
    py_incomplete: {
      on: 'mobile',
      say: [['First assistant', 'They still move together. There is a ring of muscle left on the stomach side.']],
      ban: ['Incomplete myotomy', 'Extend the cut onto the antrum, then spread again.', 6600],
      needs: ['cr_ext', 'cr_spread'],
      end: ['First assistant', 'Now they slide on their own.'],
      block: id => (/^(aria|emostasi|riponi|conta|sgonfia)/.test(id) ? 'inc_ignore' : null),
    },
  };
  return { FAIL, ACTIONS, ORDERS, SAY, CRISES };
}
