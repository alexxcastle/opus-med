// Complications of the ventriculoperitoneal shunt. Same format as neuro-crises.js.
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, crisis: true, ...o });

export function shuntPack() {
  const FAIL = {
    miss_ignore: { sev: 3, t: 'Catheter outside the ventricle', m: 'No fluid came out of it, and you went on. A shunt that starts in the brain itself drains nothing.' },
    block_ignore: { sev: 2, t: 'Blocked shunt', m: 'Nothing came through the valve. Find out which part is blocked before you bury it.' },
    extra_ignore: { sev: 2, t: 'Catheter left in the wall', m: 'The lower end is in front of the peritoneum. Fluid will collect there, and he will need another operation.' },
    bowel_ignore: { sev: 3, t: 'Hole left in the bowel', m: 'You were about to lay the shunt beside an open bowel. In the published cases the hole was repaired at once.' },
    hem_ignore: { sev: 2, t: 'Bleeding not followed', m: 'There is blood along the catheter on this scan. Examine him and decide what to do before you move on.' },
    hem_wrong: { sev: 2, t: 'Too much for this bleed', m: 'He is awake, and the bleed is small. In the series used here, patients with symptoms improved without surgery.' },
    over_ignore: { sev: 2, t: 'Overdrainage not treated', m: 'The shunt is draining too much, and there is blood over the brain. Change the setting first.' },
    over_wrong: { sev: 2, t: 'Wrong direction', m: 'A lower setting drains even more. Raise it.' },
  };
  const C = k => ({ iff: 'crisis:' + k, crisis: true }), MISS = C('vp_miss'), BLOCK = C('vp_block'), EXTRA = { ...C('vp_extra'), tech: 'open' }, BOWEL = { ...C('vp_bowel'), tech: 'lap' };
  const ACTIONS = [
    { id: 'cr_ms_out', ph: 2, type: 'place', tool: ['pinza'], pts: 'vpfuori', tol: .9, ...MISS, t: 'Draw the catheter back out', how: 'Forceps, close to the bone. Out along the same line it went in.', why: 'Every extra pass can injure more brain and start a bleed along the track. The next one has to count.', src: 'FON', cam: 'vp_pass', min: 1 },
    { id: 'cr_ms_in', ph: 2, type: 'advance', tool: ['vpcat'], pts: 'vpventr', tol: .5, req: ['cr_ms_out'], ...MISS,
      adv: { from: .85, len: 8, unit: 'cm', spd: 1.1, pop: 3.95, slow: [3.4, 3.95, .45], win: [5, 6], max: 6.8, e: .28, bad: 'storto', deep: 'fondo', axes: ['eye', 'ear'], in: 'It gives way. Now to 5 or 6 cm', dry: 'Still in the brain. Keep going', short: 'In the ventricle, but short. Go to 5 or 6 cm', ok: 'Right depth' },
      t: 'Aim again, one careful pass', how: 'Check both landmarks: inner corner of the right eye, line of the ears. Then hold, and stop at 5 to 6 cm.', why: 'In one series, 5.8% of the catheters passed freehand ended up in a poor position. The landmarks are the only guide you have.', src: 'WAK', src2: 'LEU', cam: 'vp_pass', min: 3 },

    { id: 'cr_bk_up', ph: 4, type: 'place', tool: ['pinza'], pts: 'vpsopra', tol: .8, ...BLOCK, t: 'Open the joint above the valve', how: 'Forceps. Take the upper catheter off the valve and watch its end.', why: 'If it drips, the ventricular side is open, and the block is lower down.', src: 'NIG', cam: 'vp_retro', min: 2 },
    { id: 'cr_bk_low', ph: 4, type: 'place', tool: ['vpsir'], pts: 'vpsotto', tol: .8, req: ['cr_bk_up'], ...BLOCK, t: 'Flush the lower catheter', how: 'Saline, gently, from below the valve.', why: 'If it runs out at the belly, this side is open too. Only the valve is left.', src: 'NIG', cam: 'vp_retro', min: 2 },
    { id: 'cr_bk_new', ph: 4, type: 'place', tool: ['vpvalv'], pts: 'vpvalvola', tol: .9, req: ['cr_bk_low'], ...BLOCK, t: 'Put in a new valve', how: 'Same setting. Connect it and tie both ends again.', why: 'In 232 adults followed for 33 months on average, 9 shunts failed because of the valve.', src: 'NIG', src2: 'STP', cam: 'vp_retro', min: 4 },

    { id: 'cr_ex_out', ph: 5, type: 'place', tool: ['pinza'], pts: 'vpinfila', tol: .8, ...EXTRA, t: 'Pull it back out', how: 'Forceps. Take the catheter out of the wall, all of it.', why: 'It has curled up in front of the peritoneum. Fluid would collect there.', src: 'GAT', cam: 'vp_wall', min: 1 },
    { id: 'cr_ex_see', ph: 5, type: 'place', tool: ['pinza'], pts: 'vplembi', tol: .6, req: ['cr_ex_out'], ...EXTRA, t: 'Find the real opening', how: 'Forceps. Lift both edges of the peritoneum and look in.', why: 'The fat in front of the peritoneum can be mistaken for the omentum.', src: 'NIG', cam: 'vp_wall', min: 2 },
    { id: 'cr_ex_in', ph: 5, type: 'advance', tool: ['vpdista'], pts: 'vpinfila', tol: .6, req: ['cr_ex_see'], ...EXTRA,
      adv: { from: 0, len: 24, unit: 'cm', spd: 5.2, pop: 0, win: [19, 22], max: 23.6, e: .38, bad: 'strato', axes: ['opening', 'depth'], dry: 'Keep feeding it in', short: 'Keep feeding it: about 20 cm', ok: 'About 20 cm inside' },
      t: 'Feed it in again', how: 'Tilt it toward the opening, then hold. About 20 cm.', why: 'This time it goes through the peritoneum.', src: 'WUJ', src2: 'STP', cam: 'vp_wall', min: 2 },

    { id: 'cr_bw_take', ph: 5, type: 'place', tool: ['lgrasp'], pts: 'vpansa', tol: .9, ...BOWEL, t: 'Hold the loop', how: 'Grasper. Take the bowel beside the hole and keep it in front of the camera.', why: 'In 405 laparoscopic shunts, the small bowel was injured twice. Both times it was repaired at once.', src: 'ALY', cam: 'vp_in_gut', min: 2 },
    { id: 'cr_bw_fix', ph: 5, type: 'place', tool: ['vpago'], pts: 'vpbuco', tol: .6, req: ['cr_bw_take'], ...BOWEL, t: 'Close the hole', how: 'Long needle holder. Stitches across the hole, until it is shut.', why: 'Nothing more was needed in those two patients. In another series the trocar went into the colon: the surgeons opened the abdomen, sewed it in two layers, and put the lower end of the shunt in the chest instead.', src: 'ALY', src2: 'STO', cam: 'vp_in_gut', min: 8 },

    R('cr_hm_exam', 6, 'Nurse', 'exam', { iff: 'crisis:vp_hem', t: 'Examine him', how: 'Ask the nurse: is he awake, does his head hurt, is he sick?', why: 'When these bleeds cause symptoms, they are drowsiness, headache or nausea.', src: 'KOJ', min: 2 }),
    R('cr_hm_plan', 6, 'Nurse', 'plan', { iff: 'crisis:vp_hem', req: ['cr_hm_exam'], opt: [['Watch him, scan again', 1], ['Open the skull now', 0], ['Pull the catheter out', 0]], badKey: 'hem_wrong', t: 'Decide what to do', how: 'Tell the nurse the plan for tonight.', why: 'In another series, three patients had symptoms from such a bleed after a shunt. All three improved without surgery.', src: 'KOJ', src2: 'WAN', bad: 'He is awake, and the bleed is small. Watch him and repeat the scan.', min: 5 }),

    R('cr_ov_set', 6, 'Nurse', 'reset', { iff: 'crisis:vp_over', opt: [['Raise the setting', 1], ['Lower the setting', 0]], badKey: 'over_wrong', t: 'Change the valve setting', how: 'From outside, through the skin. Tell the nurse which way.', why: 'In the trial, three small bleeds like this one were treated by changing the setting.', src: 'PEN', bad: 'Lower means more drainage. He needs less.', min: 3 }),
    R('cr_ov_ct', 6, 'Nurse', 'rescan', { iff: 'crisis:vp_over', req: ['cr_ov_set'], t: 'Scan him again', how: 'Ask for another CT, to see it clear.', why: 'In the trial, two of those three bleeds were gone within three months of surgery.', src: 'PEN', min: 5 }),
  ];
  const ORDERS = { Nurse: [['exam', 'Examine him', 'vp_hem'], ['plan', 'Plan for tonight', 'vp_hem'], ['reset', 'Change the valve setting', 'vp_over'], ['rescan', 'Scan him again', 'vp_over']] };
  const SAY = {
    cr_hm_exam: 'Awake, a mild headache. He squeezes both my hands.',
    cr_hm_plan: 'Close observation. The second scan looks the same, and the headache is gone.',
    cr_ov_set: 'Raised and verified.',
    cr_ov_ct: 'The blood is gone. The ventricles look right.',
  };
  const CRISES = {
    vp_miss: {
      on: 'ventr', poor: ['ventr'],
      say: [['First assistant', 'The stylet is out, and nothing comes. We are not in the ventricle.']],
      ban: ['No fluid', 'The tip missed the ventricle. Take the catheter out, check both landmarks, and make one careful pass.', 6600],
      needs: ['cr_ms_out', 'cr_ms_in'],
      end: ['First assistant', 'There it is. Clear, and it drips with the pulse.'],
      block: id => (/^(liquor|retro|tasca|addome)/.test(id) ? 'miss_ignore' : null),
    },
    vp_block: {
      on: 'nodi',
      say: [['First assistant', 'I press the valve and nothing comes out below.']],
      ban: ['The shunt does not flow', 'Test it piece by piece: above the valve, then below it. Change the part that is blocked.', 6600],
      needs: ['cr_bk_up', 'cr_bk_low', 'cr_bk_new'],
      end: ['First assistant', 'New valve, both ties on. It fills again after I press it.'],
      block: id => (/^(flusso|fascia|ombel)/.test(id) ? 'block_ignore' : null),
    },
    vp_extra: {
      on: 'infila', poor: ['perit'],
      say: [['First assistant', 'It comes back at me. I can see it curl up under the muscle.']],
      ban: ['Not inside the peritoneum', 'The catheter is lying in the wall. Take it out, find the real opening, and feed it in again.', 6600],
      needs: ['cr_ex_out', 'cr_ex_see', 'cr_ex_in'],
      end: ['First assistant', 'It runs in freely now. We are inside.'],
      block: id => (/^(guaina|conta|pelle)/.test(id) ? 'extra_ignore' : null),
    },
    vp_bowel: {
      on: 'gas', poor: ['porta'],
      say: [['First assistant', 'Look back under the trocar. There is a hole in the small bowel.']],
      ban: ['Hole in the bowel', 'The trocar went into a loop of bowel. Hold it and sew it before the catheter comes in.', 6600],
      needs: ['cr_bw_take', 'cr_bw_fix'],
      end: ['First assistant', 'The hole is shut. Now the catheter.'],
      block: id => (/^(infila|goccia|fissa|sgonfia|conta)/.test(id) ? 'bowel_ignore' : null),
    },
    vp_hem: {
      on: 'tac2', poor: ['ventr', 'pia'],
      say: [['Nurse', 'The CT is back. There is a little blood along the catheter.']],
      ban: ['Bleeding along the catheter', 'Examine him first, then decide.', 6600],
      needs: ['cr_hm_exam', 'cr_hm_plan'],
      end: ['Nurse', 'He had breakfast sitting up.'],
      block: id => (/^(tac6|visita)/.test(id) ? 'hem_ignore' : null),
    },
    vp_over: {
      on: 'tac6',
      say: [['Nurse', 'Six weeks later, he has headaches when he stands. The CT shows a thin layer of blood over the brain.']],
      ban: ['Overdrainage', 'The shunt drains too much. Change the valve setting, then scan again.', 6600],
      needs: ['cr_ov_set', 'cr_ov_ct'],
      end: ['Nurse', 'No more headaches.'],
      block: id => (/^visita/.test(id) ? 'over_ignore' : null),
    },
  };
  return { FAIL, ACTIONS, ORDERS, SAY, CRISES };
}
