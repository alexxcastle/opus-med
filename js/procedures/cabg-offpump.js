// CABG, second technique: off-pump (OPCAB). Same opening, same LIMA harvest, same closure as the on-pump case;
// between them the heart never stops: partial heparin, stabilizer, one coronary at a time.
// Action ids drawn by the scene (art_lad, an_lima, art_rca, an_svg_d, aortotomy, an_svg_p) keep their on-pump names.
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, ...o });
const CR = (id, ph, who, order, o) => R(id, ph, who, order, { crisis: true, ...o });
const T = 'tech:off';

export const OFF_SRC = {
  JAH: { n: 'Gaudino et al., Off-Pump CABG: 30 Years of Debate, J Am Heart Assoc 2018', u: 'https://doi.org/10.1161/JAHA.118.009934' },
  RAS: { n: 'Rasoli et al., Anticoagulation in off-pump coronary bypass, Interact Cardiovasc Thorac Surg 2012', u: 'https://doi.org/10.1093/icvts/ivs003' },
  ISM: { n: 'Puskas et al., ISMICS Consensus on off-pump vs conventional CABG, Innovations 2015', u: 'https://doi.org/10.1097/IMI.0000000000000184' },
  CTS: { n: 'CTSNet, Off-Pump Coronary Artery Bypass (OPCAB)', u: 'https://www.ctsnet.org/article-video/pump-coronary-artery-bypass-opcab/' },
  COH: { n: 'Cohn et al., Minimally invasive approaches to coronary revascularization in the high risk patient, Heart Surg Forum 2000', u: 'https://storage.imrpress.com/journal/HSF/3/3/pii/6429/c66b054ef67274ba6f88e91166c4591a.pdf' },
  TIN: { n: 'Tingleff et al., Echocardiographic study of air embolism during cardiac operations, Ann Thorac Surg 1995', u: 'https://doi.org/10.1016/0003-4975(95)00577-8' },
  SHM: { n: "Shim et al., Hemodynamic management during off-pump coronary bypass, Korean J Anesthesiol 2023", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10391074/' },
  PAT: { n: 'Patel et al., Re-exploration after off-pump CABG, 5,990 operations, J Card Surg 2020', u: 'https://doi.org/10.1111/jocs.14986' },
};

export const OFF_FAIL = {
  off_act: { sev: 3, out: 'The graft clotted and the patient had a massive heart attack.', t: 'Graft thrombosis', m: 'You stopped flow in a coronary without enough heparin on board. Off-pump still needs anticoagulation: give the dose and wait for an ACT above 300 seconds.' },
  off_stab: { sev: 2, t: 'Coronary torn by the beating heart', m: 'The vessel moved under the blade. Put the stabilizer on before you open a coronary on a beating heart.', bl: 160 },
  off_snare: { sev: 2, t: 'Blind arteriotomy', m: 'You opened a coronary that was still flowing and the field filled with blood. Snare it upstream first.', bl: 140 },
  off_press: { sev: 3, t: 'Aortic dissection under the side clamp', m: 'You put a side-biting clamp on an aorta at full pressure and the wall split. Ask for a systolic pressure of about 90 first.' },
  off_side: { sev: 3, t: 'Uncontrolled aortic hemorrhage', m: 'You punched a hole in a pressurized aorta. Isolate the spot with the side-biting clamp first.' },
  off_open: { sev: 3, t: 'Anastomotic hemorrhage', m: 'You let the blood back in with the anastomosis still open. Finish the suture line first.' },
  off_air: { sev: 2, t: 'Air in the vein graft', m: 'Air trapped in the vein went straight down the right coronary and the inferior wall stopped moving. De-air the graft before you take the side clamp off.' },
  off_hemo: { sev: 2, t: 'Post-op tamponade', m: 'You are closing over active bleeding. Dry the field after protamine, before the drains go in.' },
  collapse_ignore: { sev: 3, t: 'Cardiac arrest during positioning', m: 'You kept working on a lifted heart with a pressure of 45. The coronaries emptied and it fibrillated. Put the heart back down and let anesthesia bring the pressure up first.' },
  isch_ignore: { sev: 3, t: 'Anterior wall infarction', m: 'You went on sewing with the anterior wall ischemic. Raise the pressure and put a shunt in the LAD so that blood gets past the anastomosis.' },
};

export const OFF_ACTIONS = [
  // ---- Phase 1: Heparin & stabilization
  R('standby', 1, 'Perfusion', 'standby', { iff: T, req: ['culla'], t: 'Pump on standby', how: "Ask perfusion to keep the heart-lung machine and a perfusionist available.", why: "In a registry of more than 196,000 operations, 5.5% were converted to the pump, half of them unplanned.", src: 'JAH', src2: 'CTS', min: 1 }),
  R('eparina', 1, 'Anesthesia', 'eparina', { iff: T, req: ['culla'], opt: [['2,000 U', 0], ['11,000 U', 1], ['90,000 U', 0]], t: 'Give partial-dose heparin', how: 'The patient weighs 75 kg. Off-pump teams tend to use about 150 U/kg.', why: 'There is no circuit to protect, but a snared coronary clots. Practice varies from 70 to 500 U/kg; 150 is the most common choice.', src: 'RAS', bad: '150 U/kg × 75 kg ≈ 11,000 U.', min: 2 }),
  R('act', 1, 'Anesthesia', 'act_off', { iff: T, req: ['eparina'], t: 'Check the ACT', how: 'Wait for more than 300 seconds.', why: 'A lower target than on bypass, because blood does not run through plastic.', src: 'CTS', min: 1 }),
  R('svg_ready', 1, 'Nurse', 'svg_ready', { iff: T, req: ['culla'], t: 'Inspect saphenous vein graft', how: "Ask the scrub nurse to confirm that the vein has been flushed, has no leaks and is reversed.", why: "Clipped branches can leak, and a vein sewn in the wrong way round carries no flow.", src: 'BAV', min: 1 }),
  R('press_up', 1, 'Anesthesia', 'press_up', { iff: T, req: ['act'], t: 'Prepare for positioning', how: 'Ask for volume, a little head-down tilt and a vasopressor ready.', why: "Moving a beating heart stops it from filling properly and the pressure falls. More volume and a head-down tilt make up for it.", src: 'SHM', src2: 'CTS', min: 2 }),

  // ---- Phase 2: LIMA to LAD, beating
  { id: 'stab_lad', ph: 2, type: 'place', tool: ['stabil'], pts: 'lad', tol: 1.1, iff: T, req: ['press_up', ['act', 'off_act']], t: 'Stabilize the LAD', how: 'Stabilizer. One foot on each side of the artery, light suction.', why: 'Only this patch of muscle stops moving. The rest of the heart keeps the patient alive.', src: 'JAH', cam: 'lad', min: 2 },
  { id: 'laccio_lad', ph: 2, type: 'place', tool: ['laccio'], pts: 'ladSnare', tol: .9, iff: T, req: [['act', 'off_act'], ['stab_lad', 'off_stab']], t: 'Snare the LAD upstream', how: 'Vessel loop, just above the site of the anastomosis.', why: 'It gives you a dry artery to sew. The wall beyond it is now ischemic, so the clock starts.', src: 'CTS', cam: 'lad', min: 1 },
  { id: 'art_lad', ph: 2, type: 'trace', tool: ['bisturi'], path: 'lad_cut', tol: .65, iff: T, req: [['act', 'off_act'], ['stab_lad', 'off_stab'], ['laccio_lad', 'off_snare'], ['lima_harv', 'lima_harv']], t: 'Incise the mid-LAD', how: 'Scalpel. A short straight cut on the front wall, between the feet of the stabilizer.', why: 'The LAD is grafted first: it is reached without lifting the heart, and once it flows the front wall is safe for the rest of the case.', src: 'CTS', cam: 'lad', min: 2 },
  { id: 'an_lima', ph: 2, type: 'suture', tool: ['p70', 'p60'], rim: 'lima_d', n: 6, start: 'back', tol: .85, iff: T, req: [['art_lad', 'distal']], t: 'LIMA to LAD anastomosis', how: '7-0 Prolene. Six even stitches from the heel around the toe, moving with the heart.', why: 'The same anastomosis as on-pump. It has to be just as good: off-pump grafts have shown slightly lower patency in trials.', src: 'ISM', src2: 'BAI', cam: 'lad', min: 12 },
  { id: 'un_lad', ph: 2, type: 'place', tool: ['pinza', 'mano'], pts: 'ladSnare', tol: 1.1, iff: T, req: [['an_lima', 'off_open']], t: 'Release the LAD', how: 'Forceps. Loop off, clip off the mammary artery.', why: 'The mammary now feeds the front wall. The occlusion clock stops.', src: 'CTS', cam: 'lad', min: 1 },

  // ---- Phase 3: Right coronary & aorta
  { id: 'stab_rca', ph: 3, type: 'place', tool: ['stabil'], pts: 'rca', tol: 1.1, iff: T, req: ['un_lad'], t: 'Expose & stabilize the right coronary', how: 'Tilt the table, then move the stabilizer over the right coronary.', why: "Moved like this the heart fills less, so the pressure falls. Watch it for a minute before you cut.", src: 'SHM', src2: 'CTS', cam: 'rca', min: 3 },
  { id: 'laccio_rca', ph: 3, type: 'place', tool: ['laccio'], pts: 'rcaSnare', tol: .9, iff: T, req: [['stab_rca', 'off_stab']], t: 'Snare the right coronary', how: 'Vessel loop, above the site of the anastomosis.', why: 'Occluding the right coronary can slow the heart: anesthesia keeps pacing at hand.', src: 'CTS', cam: 'rca', min: 1 },
  { id: 'art_rca', ph: 3, type: 'trace', tool: ['bisturi'], path: 'rca_cut', tol: .65, iff: T, req: [['stab_rca', 'off_stab'], ['laccio_rca', 'off_snare'], ['svg_ready', 'svg_ready']], t: 'Incise the right coronary artery', how: 'Scalpel. A clean lengthwise cut beyond the stenosis.', why: "The best target is a healthy stretch at least 2 mm wide, beyond the plaque.", src: 'BAV', cam: 'rca', min: 2 },
  { id: 'an_svg_d', ph: 3, type: 'suture', tool: ['p70', 'p60', 'p50'], rim: 'svg_d', n: 6, start: 'back', tol: .85, iff: T, req: [['art_rca', 'distal']], t: 'SVG to RCA distal anastomosis', how: '7-0 Prolene. Six running stitches from the heel around the toe.', why: "Most surgeons use 7-0 here, in one running suture that starts next to the heel and comes back around the circle.", src: 'BAV', cam: 'rca', min: 12 },
  { id: 'un_rca', ph: 3, type: 'place', tool: ['pinza', 'mano'], pts: 'rcaSnare', tol: 1.1, iff: T, req: [['an_svg_d', 'off_open']], t: 'Release the right coronary', how: 'Forceps. Loop and stabilizer off, vein graft clipped.', why: 'Native flow comes back while you turn to the aorta.', src: 'CTS', cam: 'rca', min: 1 },
  R('bp_low', 3, 'Anesthesia', 'bp_low', { iff: T, req: ['un_rca'], t: 'Lower the pressure', how: 'Ask for a systolic pressure below 90 for as long as the side clamp is on.', why: 'Published off-pump technique: the pressure stays under 90 while the clamp is on, because plaque in the aorta can hide from the fingers.', src: 'COH', min: 1 }),
  { id: 'side_on', ph: 3, type: 'place', tool: ['vclamp'], pts: 'aorto', tol: 1, iff: T, req: [['bp_low', 'off_press']], t: 'Side-biting clamp on the aorta', how: 'Vascular clamp. Take only a fold of the front wall; the rest keeps flowing.', why: 'Touching the aorta costs strokes. In a severely calcified one you would avoid the clamp altogether and take all inflow from the mammary.', src: 'JAH', cam: 'aortotomy', min: 1 },
  { id: 'aortotomy', ph: 3, type: 'place', tool: ['bisturi'], pts: 'aorto', tol: .85, iff: T, req: [['side_on', 'off_side']], t: 'Punch proximal aortic site', how: 'Scalpel. A clean 4 mm opening inside the clamped fold.', why: "The published technique uses a 4 or 5 mm punch. The vein is then cut to match the opening.", src: 'BAV', cam: 'aortotomy', min: 2 },
  { id: 'an_svg_p', ph: 3, type: 'suture', tool: ['p60', 'p50'], rim: 'svg_p', n: 6, start: 'back', tol: .85, iff: T, req: ['aortotomy'], t: 'SVG proximal aortic anastomosis', how: '6-0 Prolene. Six running stitches around the opening.', why: "One continuous 6-0 suture joins the vein to the aorta.", src: 'BAV', cam: 'aortotomy', min: 9 },
  R('deair', 3, 'Nurse', 'deair', { iff: T, req: ['an_svg_p'], t: 'De-air the vein graft', how: 'Ask for a fine needle: puncture the vein before the clip comes off it.', why: 'The trapped air leaves through the needle hole instead of running down the graft.', src: 'TIN', min: 1 }),
  { id: 'side_off', ph: 3, type: 'place', tool: ['vclamp', 'mano'], pts: 'aorto', tol: 1.1, iff: T, req: [['an_svg_p', 'off_open'], ['deair', 'off_air']], t: 'Take off the side clamp', how: 'Open it slowly and watch the suture line.', why: 'Both grafts are now running, and the heart has never stopped.', src: 'CTS', cam: 'aortotomy', min: 1 },

  // ---- Phase 4: Flow check & protamine
  R('graft_flow', 4, 'Nurse', 'ttf', { iff: T, req: ['side_off'], t: 'Check graft flow (TTF)', how: 'Transit-time flowmetry on both grafts.', why: "Limits used in a registry of 1,616 patients: mean flow above 15 mL/min and pulsatility index of 5 or less. A poor graft can still be redone now.", src: 'LAA', min: 2 }),
  R('tee', 4, 'Anesthesia', 'tee', { iff: T, req: [['graft_flow', 'ttf']], t: 'Transesophageal echo', how: 'Ask for wall motion in the front and inferior walls.', why: "A wall that has stopped moving can mean ischemia. During the grafting the lifted heart is hard to see on echo, so look again now that it is back in place.", src: 'SHM', min: 2 }),
  R('protamina', 4, 'Anesthesia', 'protamine', { iff: T, req: [['graft_flow', 'ttf'], ['tee', 'tee']], opt: [['55 mg', 1], ['300 mg', 0], ['3 g', 0]], t: 'Half-dose protamine', how: 'You gave 11,000 U. Full reversal would be 110 mg; give half.', why: 'Half reversal appears to limit bleeding while keeping some protection for fresh grafts. Many teams give the full dose.', src: 'RAS', bad: '11,000 U ÷ 100 = 110 mg for full reversal; half of that is 55 mg.', min: 4 }),
  { id: 'emostasi', ph: 4, type: 'place', tool: ['bovie'], pts: 'bleedC', tol: 1.2, iff: T, req: [['protamina', 'protamina']], t: 'Hemostasis', how: 'Look at every graft and anastomosis first. Then cautery on the mammary bed and the edges of the pericardium.', why: 'In 5,990 off-pump operations, the most common bleeding site found on going back in was a graft or its anastomosis (53.8%).', src: 'PAT', cam: 'main', min: 5 },
  { id: 'pacing', ph: 4, type: 'place', tool: ['pacing'], pts: 'pace', tol: 1.2, iff: T, req: ['side_off'], t: 'Epicardial pacing wires', how: 'One on the right atrium, one on the right ventricle.', why: "Rhythm problems are frequent after coronary bypass and some patients need pacing. Whether everyone should get the wires is still debated.", src: 'ALW', src2: 'DEC', cam: 'main', min: 3 },

  // ---- Emergencies of the off-pump technique
  { id: 'cr_op_down', ph: 3, type: 'place', tool: ['mano'], pts: 'heart', tol: 2.8, iff: 'crisis:op_collapse', crisis: true, t: 'Put the heart back down', how: 'By hand. Release the stabilizer and let the heart lie in the pericardium.', why: "The right ventricle has thin walls and is squeezed the most when the heart is lifted. It cannot fill until you let go.", src: 'SHM', cam: 'main', min: 1 },
  CR('cr_op_press', 3, 'Anesthesia', 'op_rescue', { iff: 'crisis:op_collapse', req: ['cr_op_down'], opt: [['Nitroglycerin 200 mcg', 0], ['Volume, head down & norepinephrine', 1], ['Protamine 100 mg', 0]], t: 'Restore the pressure', how: 'Tell anesthesia what the heart needs before you try again.', why: "Volume and head-down tilt fill the heart, norepinephrine gives it pressure. If that fails you convert to the pump, and an emergency conversion carries a much higher risk.", bad: 'That makes the pressure fall further. The heart needs volume, head-down tilt and a vasopressor.', src: 'SHM', min: 4 }),
  CR('cr_op_map', 2, 'Anesthesia', 'op_map', { iff: 'crisis:op_isch', t: 'Raise the perfusion pressure', how: "Ask for a mean pressure above 70.", why: "With the artery closed, the front wall depends on collateral vessels and on the pressure that feeds them.", src: 'SHM', min: 1 }),
  { id: 'cr_op_shunt', ph: 2, type: 'place', tool: ['cshunt'], pts: 'lad', tol: .95, req: ['cr_op_map', 'art_lad'], iff: 'crisis:op_isch', crisis: true, t: 'Put a shunt in the LAD', how: 'Coronary shunt, through the cut: one end up, one end down. It comes out before the last stitch.', why: 'Shunting instead of snaring reduces ischemia and instability while you sew.', src: 'JAH', src2: 'SHM', cam: 'lad', min: 1 },
  CR('cr_op_low', 4, 'Anesthesia', 'op_low', { iff: 'crisis:op_leak', t: 'Ease the pressure down', how: 'Ask for a systolic pressure below 90 for a moment.', why: 'There is no pump flow to turn down here. It is the same limit used for the side clamp.', src: 'COH', min: 1 }),
  { id: 'cr_op_fix', ph: 4, type: 'place', tool: ['p60', 'p50'], pts: 'aorto', tol: 1.2, req: [['cr_op_low', 'leak_tear']], iff: 'crisis:op_leak', crisis: true, t: 'Rescue stitch on the vein hood', how: '6-0 Prolene. One shallow stitch across the bleeding point.', why: "One extra stitch is how a bleeding coronary anastomosis was closed in the case cited here.", src: 'UME', src2: 'BAV', cam: 'aortotomy', min: 3 },
].map(a => ({ ...a, tech: 'off' }));

const PHASES = ['Opening & conduit harvest', 'Heparin & preparation', 'LIMA to LAD, beating', 'Right coronary & aorta', 'Flow check & protamine', 'Closure'];

export const OFF_OVER = {
  PHASES,
  ORDERS: [
    ['Anesthesia', [
      ['vent_off', 'Hold ventilation'], ['vent_on', 'Resume ventilation'], ['eparina', 'IV heparin'], ['act_off', 'ACT value'],
      ['press_up', 'Prepare for positioning'], ['bp_low', 'Lower the pressure'], ['tee', 'Transesophageal echo'], ['protamine', 'Protamine'],
    ]],
    ['Perfusion', [['standby', 'Pump on standby']]],
    ['Nurse', [['svg_ready', 'Inspect saphenous vein'], ['deair', 'De-air the vein graft'], ['ttf', 'Check graft flow (TTF)'], ['count', 'Sponge & instrument count']]],
  ],
  TRAY: [
    ['bisturi', 'bovie', 'sega', 'divaricatore', 'forbici', 'pinza', 'seta', 'aspira'],
    ['stabil', 'laccio', 'pinza', 'bovie', 'aspira'],
    ['stabil', 'laccio', 'bisturi', 'p70', 'p60', 'pinza', 'aspira'],
    ['stabil', 'laccio', 'bisturi', 'p70', 'p60', 'vclamp', 'pinza', 'aspira'],
    ['bovie', 'pacing', 'p60', 'pinza', 'aspira'],
    ['drenaggio', 'mano', 'filo', 'p30', 'seta', 'bovie', 'aspira'],
  ],
  intro: 'Patient is asleep, 75 kg, critical proximal LAD and RCA stenoses. We stay off the pump: the heart will be beating the whole time.',
  lead: 'Same disease, same two grafts, but no heart-lung machine. A stabilizer holds one patch of the beating heart still while you sew, and anesthesia keeps the pressure up.',
  clockMode: 'clamp',
  clock: { from: 'laccio_lad', to: 'un_lad', wait: 'LAD occlusion', run: 'LAD occlusion', end: 'LAD occlusion', full: 30, hot: 20 },
  clockMetricLabel: 'LAD occlusion',
  coolTemp: 36.4,
  actTarget: 300,
  heparinAct: 345,
  CUES: {
    stab_lad: ['First assistant', 'That patch is almost still. The rest is beating normally.'],
    laccio_lad: ['Nurse', 'LAD occluded. I am calling the time every five minutes.'],
    un_lad: ['Nurse', t => `LAD open again. Occlusion time ${t}.`],
    stab_rca: ['Anesthesia', 'Pressure dipped when you moved it, now it is coming back.'],
    side_off: ['First assistant', 'Side clamp off. Both grafts are filling, and it never stopped beating.'],
  },
  gloves: [['cute', .18], ['fascia', .26], ['sterno', .38], ['pericardio', .48], ['an_lima', .62]],
  initFromPhase(st, phase) { st.isch = phase > 2 ? 11 : 0; st.perf = 0; st.vent = 1; st.flow = 0; st.crank = 1; },
  scoreTime(st) { return Math.max(0, Math.min(1, 1 - Math.max(0, st.isch - 15) / 25)); },
  shareVerb: from => `Opus Med — off-pump CABG: I ${from ? 'finished' : 'performed'} a double coronary bypass on a beating heart (LIMA–LAD & SVG–RCA).`,
  CRISIS_ORDERS: { Anesthesia: [['op_rescue', 'Restore the pressure', 'op_collapse'], ['op_map', 'Raise the perfusion pressure', 'op_isch'], ['op_low', 'Ease the pressure down', 'op_leak']] },
  CRISES: {
    op_isch: {
      on: 'laccio_lad',
      say: [['Anesthesia', 'ST segments are going up in the anterior leads, and the front wall has stopped moving!']],
      ban: ['Ischemia on LAD occlusion', 'Raise the pressure, open the artery and slip a shunt inside before you sew.', 7000],
      needs: ['cr_op_map', 'cr_op_shunt'],
      end: ['Anesthesia', 'ST segments are back to baseline. The front wall is moving again.'],
      block: id => (/^an_/.test(id) ? 'isch_ignore' : null),
    },
    op_collapse: {
      on: 'stab_rca',
      say: [['Anesthesia', 'Pressure 45 and falling! The right ventricle is folded. Put the heart down!']],
      ban: ['Hemodynamic collapse', 'Lay the heart back, then have anesthesia refill it and support the pressure.', 7000],
      needs: ['cr_op_down', 'cr_op_press'],
      end: ['Anesthesia', 'Mean pressure 72 and stable. You can go back to the right coronary, gently.'],
      block: id => (/^(laccio_rca|art_|an_)/.test(id) ? 'collapse_ignore' : null),
    },
    op_leak: {
      on: 'side_off', poor: ['an_svg_p'],
      say: [['First assistant', 'It is spraying from the vein hood on the aorta! Get the pressure down before you put a stitch in it.']],
      ban: ['Proximal anastomosis leak', 'Ask Anesthesia to ease the pressure down, then place one 6-0 rescue stitch.', 6800],
      jet: 'aorto', bl: 140, pool: .2,
      leak: { at: 'aorto', calm: 'cr_op_low', rate: [20, 6] },
      needs: ['cr_op_low', 'cr_op_fix'],
      end: ['First assistant', 'Dry, and the vein is still wide open.'],
      block: id => (/^(graft_flow|tee|protamina|emostasi|pacing|drenaggi)/.test(id) ? 'leak_ignore' : null),
    },
  },
};

export const OFF_SAY = {
  eparina: 'Eleven thousand units of heparin in.',
  act: v => `ACT ${v} seconds. You can occlude a coronary.`,
  act_low: v => `ACT ${v} seconds. We want more than 300, give it a moment.`,
  graft_flow: 'TTF: LIMA–LAD 42 mL/min (PI 1.9), SVG–RCA 50 mL/min (PI 2.1). Both good.',
  tee: 'Front and inferior walls are both moving well. No new abnormality.',
  protamina: 'Fifty-five milligrams of protamine slowly in. Pressure is steady.',
  standby: 'Machine in the room and I am right here. We hope to stay bored.',
  press_up: 'Volume in, head slightly down, norepinephrine connected. Pressure is 95 over 60.',
  bp_low: 'Systolic 88. You can put the side clamp on.',
  deair: 'Fine needle ready. Bubbles are out, only blood coming.',
  cr_op_press: 'Volume in, head down, norepinephrine running. Mean pressure is climbing: 55… 68… 72.',
  cr_op_map: 'Mean pressure is coming up, well above 70. The ST segments are still up, get the shunt in.',
  cr_op_low: 'Systolic 85. Put your stitch in now.',
};
