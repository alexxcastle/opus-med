// Case 08: Ventriculoperitoneal shunt for idiopathic normal pressure hydrocephalus, right frontal entry.
// Two techniques for the belly: 'open' = mini-laparotomy, 'lap' = laparoscopy. The head, the pocket and the tunnel are the same.
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, ...o });

const SRC = {
  STP: { n: 'Karsonovich & Mesfin, Ventriculoperitoneal Shunt, StatPearls 2026', u: 'https://www.ncbi.nlm.nih.gov/books/NBK459351/' },
  DEW: { n: 'de Wilde et al., Shunt surgery care bundle in normal pressure hydrocephalus, Acta Neurochir 2026', u: 'https://doi.org/10.1007/s00701-026-07075-z' },
  DUL: { n: 'Du et al., Laparoscopic ventriculoperitoneal shunt: how I do it, Acta Neurochir 2026', u: 'https://doi.org/10.1007/s00701-026-06959-4' },
  WAK: { n: 'Wakuta et al., Navigated and freehand ventricular catheters, Cureus 2026', u: 'https://doi.org/10.7759/cureus.108515' },
  HUY: { n: 'Hu et al., Dual-step burr hole for ventricular catheters: how I do it, Acta Neurochir 2026', u: 'https://doi.org/10.1007/s00701-026-06975-4' },
  TIO: { n: 'Tiongson et al., Ventriculoperitoneal shunt placement, Cureus 2025', u: 'https://doi.org/10.7759/cureus.86083' },
  WUJ: { n: 'Wu et al., Laparoscopic distal catheter placement, BMC Surg 2026', u: 'https://doi.org/10.1186/s12893-026-03783-6' },
  BAJ: { n: 'Bajaj et al., Subcostal incisions, shunts included, J Neurosci Rural Pract 2017', u: 'https://doi.org/10.4103/jnrp.jnrp_394_16' },
  DIN: { n: 'Ding et al., Laparoscopic and open shunts compared, Sci Rep 2023', u: 'https://doi.org/10.1038/s41598-023-33566-5' },
  WJN: { n: 'Wu et al., Two-point fixation of the peritoneal catheter, Front Surg 2023', u: 'https://doi.org/10.3389/fsurg.2023.1135818' },
  ALY: { n: 'Alyeldien et al., Laparoscopic shunts, 405 consecutive cases, Int J Surg 2016', u: 'https://doi.org/10.1016/j.ijsu.2016.07.052' },
  STO: { n: 'Stoddard & Kavic, Laparoscopic ventriculoperitoneal shunts, JSLS 2011', u: 'https://doi.org/10.4293/108680811X13022985131093' },
  LEE: { n: 'Lee et al., Laparoscopic shunt with a side-slit trocar, J Korean Neurosurg Soc 2026', u: 'https://doi.org/10.3340/jkns.2026.0068' },
  NIG: { n: 'Nigim et al., Laparoscopic and open shunts in 232 adults, Asian J Neurosurg 2014', u: 'https://doi.org/10.4103/1793-5482.136717' },
  AMI: { n: 'Amirah et al., Burr hole and ventricular catheter, Brain Spine 2025', u: 'https://doi.org/10.1016/j.bas.2025.105635' },
  YOK: { n: 'Yokoya et al., Shunt passer and the chest wall, Surg Neurol Int 2023', u: 'https://doi.org/10.25259/SNI_645_2023' },
  SUE: { n: 'Su et al., Chest complications of shunt tunneling, Turk Neurosurg 2020', u: 'https://doi.org/10.5137/1019-5149.jtn.22556-18.1' },
  BAS: { n: 'Mallucci et al., BASICS: antibiotic, silver or standard shunts, randomized trial, Lancet 2019', u: 'https://doi.org/10.1016/S0140-6736(19)31603-4' },
  WAL: { n: 'Walek et al., Outer glove removal before handling the shunt, Infect Control Hosp Epidemiol 2023', u: 'https://doi.org/10.1017/ice.2022.70' },
  SAN: { n: 'Sanchez et al., Shunt infection prevention protocol, Cureus 2025', u: 'https://doi.org/10.7759/cureus.95531' },
  PEN: { n: 'Luciano et al., PENS: shunt for normal pressure hydrocephalus, randomized trial, N Engl J Med 2025', u: 'https://doi.org/10.1056/NEJMoa2503109' },
  NAK: { n: 'Nakajima et al., Japanese guidelines for normal pressure hydrocephalus, Neurol Med Chir 2021', u: 'https://doi.org/10.2176/nmc.st.2020-0292' },
  WAN: { n: 'Wang et al., Bleeding along the ventricular catheter, Sci Rep 2025', u: 'https://doi.org/10.1038/s41598-025-08799-1' },
  KOJ: { n: 'Ko et al., Bleeding after ventricular catheters, Neurol Med Chir 2014', u: 'https://doi.org/10.2176/nmc.oa.2013-0178' },
  KAW: { n: 'Kawahara et al., Abdominal catheter through a small laparotomy, Neurol Med Chir 2014', u: 'https://doi.org/10.2176/nmc.tn.2013-0379' },
  GAT: { n: 'Gatto et al., Shunt catheter under the skin of the abdomen, Surg Neurol Int 2016', u: 'https://doi.org/10.4103/2152-7806.196926' },
  LEU: { n: 'Leu et al., Ultrasound-guided and freehand ventricular catheters, J Neurol Surg A 2021', u: 'https://doi.org/10.1055/s-0040-1714388' },
  FON: { n: 'Fonoff et al., Image guidance for shunt catheters, Front Neurol 2026', u: 'https://doi.org/10.3389/fneur.2026.1931318' },
  OMS: { n: 'WHO, Surgical Safety Checklist', u: 'https://www.who.int/teams/integrated-health-services/patient-safety/research/safe-surgery' },
};

const PHASES = ['Before the incision', 'Scalp and burr hole', 'Ventricle', 'Pocket and tunnel', 'Valve and flow', 'Abdomen', 'Closure and checks'];

const FAIL = {
  dietro: { sev: 1, t: 'Start from the marked point', m: 'Begin at the marked end of the line.' },
  strappo: { sev: 1, t: 'Stitch tore through', m: 'You pulled too hard.' },
  dose: { sev: 1, t: 'Wrong choice', m: 'That is not what this patient needs now.' },
  lato: { sev: 1, t: 'Not that side', m: 'With nothing against it, the right side is preferred. It spares the dominant half of the brain.' },
  nocheck: { sev: 3, out: 1, t: 'Scan not checked', m: 'You cut without looking at the scan. The ventricles, the side and the path all have to be confirmed first.' },
  noantib: { sev: 2, t: 'No antibiotic', m: 'The protocol gives the dose into the vein 30 minutes before the cut. Infection is the complication that matters most in a shunt.' },
  rasoio: { sev: 1, t: 'Not with a razor', m: 'Guidelines advise against shaving with a razor. Clip the hair.' },
  scalp: { sev: 2, t: 'Scalp still bleeding', m: 'Small arteries are still pumping into the wound. Dry them before you go deeper.', bl: 50 },
  peri: { sev: 1, t: 'Periosteum in the way', m: 'The outer table has to be fully exposed before the burr hole. Lift the periosteum off the bone first.' },
  oblique: { sev: 2, t: 'Drill tilted', m: 'The bit leaned to one side and reached the dura there first. Keep it square to the skull.', bl: 25 },
  osso: { sev: 1, t: 'Bone edge still bleeding', m: 'Wax the edge before you open the dura, or the blood runs inside.', bl: 15 },
  duraw: { sev: 2, t: 'Dura not coagulated', m: 'The surface of the dura is coagulated first, then it is cut. You cut it while it could still bleed.', bl: 40 },
  guantiw: { sev: 2, t: 'Same gloves on the implant', m: 'Across four studies in children and adults, 11.8% of shunts got infected before teams changed their outer gloves, and 4.9% after.' },
  cat: { sev: 1, t: 'Not the best catheter', m: 'In the BASICS trial, in children and adults, 2% of antibiotic shunts were revised for infection, against 6% of standard and 6% of silver ones.' },
  storto: { sev: 2, t: 'Off the trajectory', m: 'The catheter was leaning while you pushed. Every extra pass injures more brain and can start a bleed along the track. Back out and line it up again.', bl: 15 },
  fondo: { sev: 2, t: 'Too deep', m: 'The tip went past the ventricle. The published depth is 5 to 6 cm. Back out and line it up again.', bl: 20 },
  pleura: { sev: 2, t: 'Passer under the ribs', m: 'The tip dived between two ribs and into the chest. The lung can collapse. Keep the tip up, just under the skin, where your finger can feel it.', bl: 30 },
  press: { sev: 1, t: 'Setting too low', m: 'Too much drainage is the risk. The guideline starts high, then lowers the setting step by step.' },
  secco: { sev: 2, t: 'Flow not checked', m: 'The catheter goes into the belly only after good flow from its lower end. You have not seen it yet.' },
  slaccio: { sev: 2, t: 'Connection not tied', m: 'An untied catheter can come off the valve or leak. Tie both ends first.' },
  strato: { sev: 2, t: 'Outside the peritoneum', m: 'The tip is sliding in the wall, in front of the peritoneum. Fluid only collects there. Aim for the opening.' },
  gasw: { sev: 1, t: 'Pressure too high', m: 'The published series work between 8 and 14 mmHg.' },
  conta: { sev: 1, t: 'Count missed', m: 'Count sponges and instruments before you close.' },
};

const O = 'tech:open', L = 'tech:lap';
const ACTIONS = [
  // ---- Phase 0
  R('tac', 0, 'Nurse', 'scan', { opt: [['Right frontal', 1], ['Left frontal', 0]], badKey: 'lato', t: 'Check the scan, choose the side', how: 'Ask for the CT on the screen, then say which side you will enter.', why: 'The ventricles are large. The right one is preferred, because it spares the dominant half of the brain.', src: 'STP', src2: 'OMS', bad: 'Nothing on this scan speaks against the right side, and the left half of the brain is the dominant one.', min: 2 }),
  R('antib', 0, 'Anesthesia', 'antib', { t: 'Antibiotic before the cut', how: 'One dose into the vein, 30 minutes before the incision.', why: 'You are about to leave an implant in the brain and in the belly.', src: 'SAN', src2: 'STP', min: 1 }),
  R('posiz', 0, 'Nurse', 'position', { opt: [['Head to the left, roll under the shoulder', 1], ['Head straight, no roll', 0]], t: 'Position the patient', how: 'On the back. Tell the nurse how to place the head and the shoulder.', why: 'The head turns away from the side of the shunt. The roll lifts the neck and the shoulder, where the tunnel will run.', src: 'STP', src2: 'TIO', bad: 'The published position turns the head to the other side, with a roll that lifts the neck and the shoulder.', min: 5 }),
  R('prep', 0, 'Nurse', 'prep', { req: ['posiz'], opt: [['Clip the hair, chlorhexidine in alcohol', 1], ['Shave with a razor, chlorhexidine in alcohol', 0]], badKey: 'rasoio', t: 'Prepare the skin', how: 'From the head to the belly, in one field.', why: 'Head, neck, chest and abdomen all stay in view between the drapes.', src: 'STP', src2: 'DEW', bad: 'Guidelines advise against the razor. Clippers only.', min: 6 }),
  { id: 'anest', ph: 0, type: 'place', tool: ['aneste'], pts: 'vpanest', tol: .8, req: ['tac', 'prep'], t: 'Infiltrate the scalp', how: 'Local anesthetic with epinephrine. Three points along the curved line.', why: 'The patient is asleep. Epinephrine is there to make the scalp bleed less.', src: 'STP', cam: 'vp_scalp', min: 1 },

  // ---- Phase 1
  { id: 'cute', ph: 1, type: 'trace', tool: ['bisturi'], path: 'vparco', tol: .7, req: [['tac', 'nocheck'], ['antib', 'noantib'], 'anest'], t: 'Incise the scalp in a C', how: 'Scalpel. Follow the curved line, through the galea.', why: 'It is centered on Kocher’s point: 11 cm behind the bridge of the nose, 3 cm to the right of the midline. The hole will lie under the flap.', src: 'STP', src2: 'HUY', cam: 'vp_scalp', min: 1 },
  { id: 'emo', ph: 1, type: 'place', tool: ['bipolare'], pts: 'vpemo', tol: .6, req: ['cute'], t: 'Stop the bleeding edges', how: 'Bipolar forceps, on the three small arteries.', why: 'Any bleeding is coagulated with the bipolar on the way in.', src: 'DUL', cam: 'vp_head', min: 2 },
  { id: 'lembo', ph: 1, type: 'place', tool: ['pinza'], pts: 'vplembo', tol: .7, req: [['emo', 'scalp']], t: 'Turn the flap back', how: 'Forceps. Take the free edge and fold the scalp over its base.', why: 'The flap stays attached on the side of the ear. The bone under it is now free.', src: 'HUY', cam: 'vp_head', min: 2 },
  { id: 'periostio', ph: 1, type: 'trace', tool: ['spatola'], path: 'vpperio', tol: .8, req: ['lembo'], t: 'Lift the periosteum', how: 'Elevator. Push it off the bone, all the way across.', why: 'It prepares the outer table of the skull for the burr hole.', src: 'HUY', cam: 'vp_head', min: 1 },
  { id: 'fora', ph: 1, type: 'drill', tool: ['perfora'], pts: 'foro', tol: .62, rate: .17, req: [['periostio', 'peri'], ['emo', 'scalp']], t: 'Drill the burr hole', how: 'Power perforator. Hold it square to the skull, press, and do not stop until the clutch lets go.', why: 'Here the skull is 5 to 8 mm thick. The hole sits 1 to 2 cm in front of the coronal suture.', src: 'STP', src2: 'HUY', cam: 'vp_drill', min: 2 },
  { id: 'cera', ph: 1, type: 'place', tool: ['osscera'], pts: 'vpcera', tol: .55, req: ['fora'], t: 'Wax the bone edge', how: 'Bone wax, pressed into the spongy layer at three points.', why: 'The middle layer of the skull carries small veins. Seal them before the dura is open.', src: 'HUY', cam: 'vp_hole', min: 1 },

  // ---- Phase 2
  R('guanti', 2, 'Nurse', 'gloves', { req: ['cera'], t: 'Change the outer gloves', how: 'Everyone who will touch the shunt puts on fresh outer gloves.', why: 'Across four studies in children and adults, infections went from 11.8% to 4.9% once teams changed gloves just before the shunt.', src: 'WAL', src2: 'DEW', min: 1 }),
  R('catet', 2, 'Nurse', 'catheter', { req: [['guanti', 'guantiw']], opt: [['Antibiotic-impregnated', 1], ['Silver', 0], ['Standard silicone', 0]], badKey: 'cat', t: 'Choose the catheters', how: 'Tell the nurse which shunt to open.', why: 'In a trial of 1,605 children and adults, 2% of antibiotic shunts were revised for infection. It was 6% with standard and 6% with silver ones.', src: 'BAS', bad: 'Ask for the antibiotic-impregnated set. Silver did no better than plain silicone in that trial.', min: 1 }),
  { id: 'coag', ph: 2, type: 'place', tool: ['bipolare'], pts: 'vpcoag', tol: .45, req: [['cera', 'osso']], t: 'Coagulate the dura', how: 'Bipolar forceps, low power. Two points at the bottom of the hole.', why: 'The surface of the dura is sealed before it is cut.', src: 'AMI', src2: 'HUY', cam: 'vp_deep', min: 1 },
  { id: 'dura', ph: 2, type: 'trace', tool: ['lama', 'bisturi'], path: 'vpcroce', tol: .34, spd: .85, req: [['coag', 'duraw']], t: 'Open the dura, just a little', how: 'Fresh blade. A small cross, one line and then the other.', why: 'A cross-shaped opening is enough for a catheter 2.5 mm wide.', src: 'AMI', src2: 'HUY', cam: 'vp_deep', min: 1 },
  { id: 'pia', ph: 2, type: 'place', tool: ['bipolare'], pts: 'vppia', tol: .4, req: ['dura'], t: 'Open a point on the brain', how: 'Bipolar forceps. One touch on the surface of the brain, away from its vessels.', why: 'The entry point is coagulated and opened before the catheter goes through.', src: 'STP', src2: 'AMI', cam: 'vp_deep', min: 1 },
  { id: 'ventr', ph: 2, type: 'advance', tool: ['vpcat'], pts: 'vpventr', tol: .5, req: [['guanti', 'guantiw'], ['catet', 'guantiw'], 'pia'],
    adv: { from: .85, len: 8, unit: 'cm', spd: 1.25, pop: 3.95, slow: [3.4, 3.95, .45], win: [5, 6], max: 6.8, e: .34, bad: 'storto', deep: 'fondo', axes: ['eye', 'ear'], in: 'It gives way. Now to 5 or 6 cm', dry: 'Still in the brain. Keep going', short: 'In the ventricle, but short. Go to 5 or 6 cm', ok: 'Right depth' },
    t: 'Pass the ventricular catheter', how: 'Catheter on its stylet. Tilt it until the dot sits in the cross: inner corner of the right eye, and the line of the ears. Then hold, and stop at 5 to 6 cm.', why: 'These two landmarks lead to the front horn of the ventricle. The scale reads the depth from the surface of the bone.', src: 'WAK', src2: 'WUJ', cam: 'vp_pass', min: 3 },
  { id: 'liquor', ph: 2, type: 'place', tool: ['vpprov'], pts: 'vpgoccia', tol: .8, req: ['ventr'], t: 'Collect the fluid', how: 'Sample tube under the free end of the catheter.', why: 'It goes for cell count, glucose, protein, Gram stain and culture. Clear drops also prove where the tip is.', src: 'STP', src2: 'WUJ', cam: 'vp_end', min: 2 },

  // ---- Phase 3
  { id: 'retro', ph: 3, type: 'trace', tool: ['bisturi'], path: 'vpretro', tol: .7, req: ['liquor'], t: 'Second cut, behind the ear', how: 'Scalpel. A short line above and behind the right ear.', why: 'It gives enough room for a pocket toward the mastoid bone. The valve will lie there.', src: 'DEW', cam: 'vp_retro', min: 1 },
  { id: 'tasca', ph: 3, type: 'trace', tool: ['forbici'], path: 'vptasca', tol: .8, req: ['retro'], t: 'Make the pocket', how: 'Scissors, under the scalp. Open a pocket toward the mastoid bone.', why: 'The same scissors open the way under the scalp for the catheter that comes from the head.', src: 'DEW', src2: 'DUL', cam: 'vp_retro', min: 3 },
  { id: 'addome', ph: 3, type: 'trace', tool: ['bisturi'], path: 'vpaddome', tol: .7, req: ['tasca'], t: 'Cut the skin of the abdomen', how: 'Scalpel. A 4 cm line, 2.5 cm below the right rib margin.', why: 'It lies over the rectus muscle of the same side. Skin and fat only for now.', src: 'BAJ', src2: 'DEW', cam: 'vp_belly', min: 2,
    alt: { lap: { how: 'Scalpel. A 5 mm cut, 2 to 3 cm below the tip of the breastbone.', why: 'The catheter comes out here first, and goes into the belly later, in view of the camera.', src: 'DUL', src2: undefined } } },
  { id: 'tunnel', ph: 3, type: 'trace', tool: ['vppass'], path: 'vptunnel', tol: 1.15, spd: 9, dive: { at: 'punta', lead: .62, up: 1.5, down: 1.15, zones: [[.30, .47, 1.9], [.47, .74, 1.35]], bad: 'pleura' }, req: [['addome'], ['tasca']], t: 'Tunnel from the head to the belly', how: 'Shunt passer. Lead it slowly with your finger on the tip. If the gauge climbs, the tip is diving: slow down.', why: 'The tip must stay in the fat, first over the collarbone and then over the ribs, where your finger can feel it. The gaps between the upper ribs are wide.', src: 'YOK', src2: 'SUE', cam: 'vp_tun', min: 5 },
  { id: 'distale', ph: 3, type: 'place', tool: ['pinza'], pts: 'vpdist', tol: .9, req: ['tunnel'], t: 'Pull the long catheter through', how: 'Forceps. Bring the lower catheter out of the belly wound, then take the passer away.', why: 'It now runs under the skin between the two wounds. Its end stays outside until you have seen it work.', src: 'STP', src2: 'DUL', cam: 'vp_belly', min: 2 },

  // ---- Phase 4
  R('valvo', 4, 'Nurse', 'valve', { req: ['distale'], opt: [['High opening pressure', 1], ['Low opening pressure', 0]], badKey: 'press', t: 'Set the valve before it goes in', how: 'It is adjustable through the skin. Tell the nurse where to start.', why: 'The guideline starts high and comes down step by step. Too much drainage can leave fluid or blood over the brain.', src: 'NAK', src2: 'PEN', bad: 'Too low for a first setting. Start high, and lower it later if he needs it.', min: 1 }),
  { id: 'valvola', ph: 4, type: 'place', tool: ['vpvalv'], pts: 'vpvalvola', tol: .9, req: ['valvo', ['guanti', 'guantiw']], t: 'Connect the valve', how: 'Slide both catheters onto it, then lower it into the pocket.', why: 'The catheter from the ventricle goes to the top, the one to the belly goes to the bottom.', src: 'STP', src2: 'DEW', cam: 'vp_retro', min: 3 },
  { id: 'nodi', ph: 4, type: 'place', tool: ['seta'], pts: 'vpnodi', tol: .6, req: ['valvola'], t: 'Tie both connections', how: 'Silk. One tie above the valve and one below.', why: 'Silk does not dissolve. A catheter that comes off the valve, or leaks there, stops the shunt.', src: 'STP', src2: 'DUL', cam: 'vp_retro', min: 2 },
  { id: 'flusso', ph: 4, type: 'place', tool: ['mano'], pts: 'vpflusso', tol: 1.1, req: [['nodi', 'slaccio']], t: 'See it drip', how: 'Press the valve with your finger, then look at the lower end.', why: 'The catheter goes into the belly only after clear fluid has come out of its far end.', src: 'STP', src2: 'WUJ', cam: 'vp_retro', cams: ['vp_retro', 'vp_belly'], min: 1 },

  // ---- Phase 5, mini-laparotomy
  { id: 'fascia', ph: 5, type: 'trace', tool: ['bovie', 'bisturi'], path: 'vpguaina', tol: .6, iff: O, req: [['flusso', 'secco']], t: 'Open the front sheath', how: 'Cautery. Along the same line as the skin.', why: 'The white layer is the front sheath of the rectus muscle.', src: 'BAJ', src2: 'KAW', cam: 'vp_wall', min: 2 },
  { id: 'retto', ph: 5, type: 'trace', tool: ['forbici'], path: 'vpretto', tol: .6, iff: O, req: ['fascia'], t: 'Split the muscle', how: 'Scissors, closed then opened. Follow the fibers, do not cut them.', why: 'The rectus is split, not cut. The back sheath lies just behind it.', src: 'KAW', src2: 'BAJ', cam: 'vp_wall', min: 2 },
  { id: 'perit', ph: 5, type: 'trace', tool: ['forbici', 'bisturi'], path: 'vpperit', tol: .5, iff: O, req: ['retto'], t: 'Open the peritoneum', how: 'Scissors. The back sheath and the peritoneum together, a small opening.', why: 'The fat in front of the peritoneum can be mistaken for the omentum. If you stop there, the catheter ends up in the wall.', src: 'BAJ', src2: 'NIG', cam: 'vp_wall', min: 2 },
  // ---- Phase 5, laparoscopy (infila is shared, guaina is open only)
  { id: 'ombel', ph: 5, type: 'trace', tool: ['bisturi'], path: 'vpombel', tol: .6, iff: L, req: [['flusso', 'secco']], t: 'Cut below the navel', how: 'Scalpel. A 1.5 cm line just under it.', why: 'The camera goes in here.', src: 'DUL', src2: 'DIN', cam: 'vp_navel', min: 1 },
  { id: 'porta', ph: 5, type: 'place', tool: ['trocar'], pts: 'vpporta', tol: .8, iff: L, req: ['ombel'], t: 'Place the 10 mm trocar', how: 'Through the fascia and the peritoneum, seeing each layer.', why: 'Seeing the fascia and the peritoneum on the way in lowers the risk for the bowel.', src: 'DUL', src2: 'LEE', cam: 'vp_navel', min: 3 },
  R('gas', 5, 'Nurse', 'gas', { iff: L, req: ['porta'], opt: [['12 mmHg', 1], ['20 mmHg', 0]], badKey: 'gasw', t: 'Inflate the abdomen', how: 'Tell the nurse which pressure to set.', why: 'The published series keep it between 8 and 14 mmHg.', src: 'DUL', src2: 'WUJ', bad: 'Too much. The published series stay between 8 and 14 mmHg.', min: 2 }),
  { id: 'infila', ph: 5, type: 'advance', tool: ['vpdista'], pts: 'vpinfila', tol: .6, req: [['flusso', 'secco'], 'perit', 'gas'],
    adv: { len: 24, unit: 'cm', spd: 5.2, pop: 0, win: [19, 22], max: 23.6, lean: [0, .34], e: .42, bad: 'strato', axes: ['opening', 'depth'], dry: 'Keep feeding it in', short: 'Keep feeding it: about 20 cm', ok: 'About 20 cm inside' },
    t: 'Feed the catheter in', how: 'Tilt it toward the opening, then hold. About 20 cm goes into the belly.', why: 'Flow is confirmed, so the end can go in. In the wall of the abdomen the fluid would only collect.', src: 'WUJ', src2: 'GAT', cam: 'vp_wall', min: 2,
    alt: { lap: { tool: ['lgrasp'], tol: .8, adv: { len: 24, unit: 'cm', spd: 4.6, pop: 0, win: [15, 20], max: 22, lean: [-.5, -.3], e: .46, bad: 'strato', axes: ['right', 'up'], dry: 'Keep going, over the liver', short: 'A little more: 15 to 20 cm', ok: 'Right length' }, t: 'Lay the catheter over the liver', how: 'Grasper. Lead it to the right, between the liver and the diaphragm. 15 to 20 cm inside.', why: 'The omentum is far from there, so it is less likely to wrap around the tip.', src: 'DUL', src2: 'DIN', cam: 'vp_in' } } },
  { id: 'guaina', ph: 5, type: 'trace', tool: ['p30'], path: 'vpguaina', tol: .7, iff: O, req: ['infila'], t: 'Close the front sheath', how: 'Suture, from one end to the other. In the source the thread is polyglactin, which dissolves.', why: 'Front sheath first, then the skin. Keep the needle away from the catheter.', src: 'BAJ', cam: 'vp_belly', min: 3 },
  { id: 'goccia', ph: 5, type: 'place', tool: ['lgrasp'], pts: 'vppunta', tol: .9, iff: L, req: ['infila'], t: 'Watch the tip drip', how: 'Grasper beside the tip, while the assistant presses the valve.', why: 'Clear drops inside the belly prove that the whole system is open.', src: 'DIN', src2: 'WJN', cam: 'vp_in_near', min: 1 },
  { id: 'fissa', ph: 5, type: 'place', tool: ['vpago'], pts: 'vpfissa', tol: .7, iff: L, req: ['goccia'], t: 'Stitch the catheter in place', how: 'Long needle holder and silk. First the tip, to the falciform ligament. Then the body, to the round ligament.', why: 'Left free over the liver, the end can slide down again. In the series that used these two points, 2% of the shunts had failed after a year, against 12.5% with no stitch.', src: 'WJN', cam: 'vp_in_near', min: 3 },
  R('sgonfia', 5, 'Nurse', 'deflate', { iff: L, req: ['fissa'], t: 'Let the gas out', how: 'Camera out, gas out, then the trocar.', why: 'Instruments can drag the tip with them as they leave. That is why it was stitched first.', src: 'DIN', src2: 'LEE', min: 2 }),

  // ---- Phase 6
  R('conta', 6, 'Nurse', 'count', { req: ['infila', 'guaina', 'sgonfia'], t: 'Sponge & instrument count', how: 'Before anything is closed.', why: 'It is part of the WHO checklist.', src: 'OMS', min: 1 }),
  { id: 'pelle_a', ph: 6, type: 'trace', tool: ['seta'], path: 'vpaddome', tol: .8, req: [['conta', 'conta'], 'guaina'], t: 'Close the abdomen', how: 'Interrupted stitches in the skin.', why: 'Each wound is closed in its own layers.', src: 'STP', src2: 'BAJ', cam: 'vp_belly', min: 3,
    alt: { lap: { type: 'place', tool: ['seta'], path: undefined, pts: 'vpfori', tol: .9, t: 'Close the two small cuts', how: 'One stitch below the navel, one below the breastbone.', src2: 'DUL', cam: 'vp_navel', cams: ['vp_navel', 'vp_belly'] } } },
  { id: 'pelle_r', ph: 6, type: 'trace', tool: ['seta'], path: 'vpretro', tol: .8, req: [['conta', 'conta']], t: 'Close behind the ear', how: 'Interrupted stitches over the valve.', why: 'The valve now lies in its pocket, under closed scalp.', src: 'STP', cam: 'vp_retro', min: 2 },
  { id: 'pelle_t', ph: 6, type: 'trace', tool: ['seta'], path: 'vparco', tol: .8, req: [['conta', 'conta'], 'pelle_r'], t: 'Close the scalp', how: 'Lay the flap back. Interrupted stitches along the whole curve.', why: 'The burr hole and the catheter are now under intact skin.', src: 'STP', src2: 'HUY', cam: 'vp_head', min: 4 },
  R('tac2', 6, 'Nurse', 'ct2', { req: ['pelle_t', 'pelle_a'], t: 'CT after two hours', how: 'Ask for head and abdomen.', why: 'It shows where both tips are, and whether anything has bled.', src: 'DEW', min: 10 }),
  R('tac6', 6, 'Nurse', 'ct6', { req: ['tac2'], t: 'CT after six weeks', how: 'Ask for the follow-up scan of the head.', why: 'It is done after six to eight weeks, to look for fluid outside the brain.', src: 'DEW', src2: 'PEN', min: 5 }),
  R('visita', 6, 'Nurse', 'walk', { req: ['tac6'], t: 'Watch him walk', how: 'Ask him to cross the room.', why: 'One month after surgery, 93% of the 80 patients treated with this care bundle felt better. Walking had improved in 88%.', src: 'DEW', min: 2 }),
];

const ORDERS = [
  ['Anesthesia', [['antib', 'Antibiotic dose']]],
  ['Nurse', [['scan', 'Scan and side'], ['position', 'Position the patient'], ['prep', 'Prepare the skin'], ['gloves', 'Change outer gloves'], ['catheter', 'Choose the catheters'], ['valve', 'Set the valve'], ['gas', 'Inflate the abdomen'], ['deflate', 'Let the gas out'], ['count', 'Sponge & instrument count'], ['ct2', 'CT after two hours'], ['ct6', 'CT after six weeks'], ['walk', 'Watch him walk']]],
];
const ORDERS_OPEN = [ORDERS[0], ['Nurse', ORDERS[1][1].filter(([k]) => k !== 'gas' && k !== 'deflate')]];

const SAY = {
  tac: 'Right frontal, confirmed. The ventricles are wide, and there is no blood and no mass.',
  antib: 'The antibiotic is in. We can cut in thirty minutes.',
  posiz: 'Head to the left, roll under the right shoulder. Neck, chest and belly are open.',
  prep: 'Hair clipped, skin clean and dry. Drapes are on.',
  guanti: 'Fresh gloves for everybody.',
  catet: 'Antibiotic-impregnated set. Opening it now.',
  valvo: 'Set high, and verified before it goes in.',
  gas: 'Twelve. The belly is up.',
  sgonfia: 'Camera out, gas out, trocar out. The tip did not move.',
  conta: 'Everything is accounted for.',
  tac2: 'The tip is in the front horn. No blood. The lower end is inside the abdomen.',
  tac6: 'The ventricles are a little smaller. No fluid over the brain.',
  visita: 'He lifts his feet. He turned around without holding the wall.',
};

const VIEWS = [['vp_head', 'Head', 'vp_scalp', 'vp_drill'], ['vp_hole', 'Burr hole', 'vp_deep', 'vp_pass', 'vp_end'], ['vp_retro', 'Ear', 'vp_tun'], ['vp_belly', 'Abdomen', 'vp_wall', 'vp_navel', 'vp_in', 'vp_in_near', 'vp_in_gut'], ['vp_all', 'Patient']];
const T_OPEN = [['aneste'], ['bisturi', 'bipolare', 'pinza', 'spatola', 'perfora', 'osscera', 'aspira'], ['bipolare', 'lama', 'vpcat', 'vpprov', 'aspira'], ['bisturi', 'forbici', 'vppass', 'pinza', 'bipolare', 'aspira'], ['vpvalv', 'seta', 'pinza', 'siringa', 'aspira'], ['bovie', 'forbici', 'vpdista', 'pinza', 'p30', 'aspira'], ['seta', 'bipolare', 'aspira']];
const T_LAP = T_OPEN.map((t, i) => (i === 5 ? ['bisturi', 'trocar', 'lgrasp', 'vpago', 'aspira'] : t));

export const VP_SHUNT = {
  id: 'vp-shunt',
  code: 'CASE 08',
  title: 'Ventriculoperitoneal Shunt',
  shortTitle: 'VP Shunt',
  aka: 'VP Shunt · Normal Pressure Hydrocephalus',
  specialty: 'Neurosurgery',
  region: 'shunt',
  estTime: '9–13 min',
  lead: 'He walks as if his shoes were stuck to the floor. Too much fluid sits inside his brain. A thin tube under the skin will carry it down to the belly.',
  intro: 'Seventy-four years old. For a year his steps have grown short, he forgets names, and he does not always reach the bathroom in time. The scan shows wide ventricles. Last week some of the fluid was drained for a test, and for two days he walked almost normally.',
  techniques: [
    { id: 'open', label: 'Mini-laparotomy', short: 'mini-laparotomy', desc: 'One 4 cm cut below the ribs. You open the wall of the abdomen layer by layer and must be sure that you are inside the peritoneum.', over: { TRAY: T_OPEN, ORDERS: ORDERS_OPEN } },
    { id: 'lap', label: 'Laparoscopy', short: 'laparoscopy', desc: 'Two small cuts and a camera. You see the tip drip over the liver, and you can fix it there.', over: { TRAY: T_LAP } },
  ],
  clockMode: 'clamp',
  clock: { quiet: true, slow: true, from: 'cute', to: 'pelle_t', wait: 'Operating time', run: 'Operating time', end: 'Operating time', full: 90, hot: 74 },   // 72 ± 17 minuti a mano libera nella stessa malattia: Wakuta 2026
  clockMetricLabel: 'Operating time',
  hasBench: false, hasPFO: false, coolTemp: 36.2, bloodK: .25,
  finishId: 'visita',
  exposed: null,
  wipeOn: ['emo', 'lembo', 'cera', 'pia', 'tasca', 'valvola', 'fascia', 'retto', 'infila', 'pelle_a', 'pelle_r', 'pelle_t'],   // l'assistente lava e asciuga
  chan: { label: 'CO₂', kind: 'co2' },
  // uomo di 74 anni, anestesia generale, ventilato
  vit: {
    hr: 64, map: 84, amp: 1.0, cvp: 6, temp: 36.2, spo2: 99, co2: 36,
    at(D, on) {
      const v = { hr: 64, map: 84, spo2: 99, co2: 36, temp: 36.2 };
      if (D('gas') && !D('sgonfia')) Object.assign(v, { hr: 70, map: 90, co2: 40 });
      if (on('vp_hem')) Object.assign(v, { hr: 72, map: 98 });
      return v;
    },
  },
  homeCam: D => (!D('prep') ? 'vp_all' : D('pelle_t') ? 'vp_all' : D('pelle_r') ? 'vp_head' : D('sgonfia') || D('guaina') ? 'vp_belly' : D('gas') ? 'vp_in' : D('flusso') || D('addome') && !D('distale') ? 'vp_belly' : D('distale') || D('liquor') ? 'vp_retro' : D('fora') ? 'vp_hole' : D('cute') ? 'vp_head' : 'vp_scalp'),
  viewsOpen: D => D('cute') && !D('pelle_t'),
  gloves: [['cute', .08], ['emo', .14], ['fora', .17], ['guanti', .17], ['retro', .12], ['addome', .16], ['fascia', .20]],
  CUES: {
    cute: ['First assistant', 'Through the galea. Good depth.'],
    lembo: ['First assistant', 'The flap is back. Kocher’s point is right in the middle.'],
    fora: ['First assistant', 'The clutch let go. The dura is right there.'],
    dura: ['First assistant', 'A few millimeters. That is all the catheter needs.'],
    ventr: ['First assistant', 'Stylet out. Clear as water, and it drips with the pulse.'],
    liquor: ['Nurse', 'Three tubes, labeled. They go to the lab.'],
    tunnel: ['First assistant', 'I can see the tip under the skin of the belly. It stayed shallow the whole way.'],
    flusso: ['First assistant', 'There it is. One drop, then another. It works.'],
    perit: ['First assistant', 'That is omentum, under the peritoneum. We are in.'],
    porta: ['First assistant', 'We are in, through the fascia and the peritoneum.'],
    goccia: ['First assistant', 'Clear drops on the liver.'],
    pelle_t: ['Anesthesia', 'He is waking up. He squeezes my hand on both sides.'],
  },
  SRC, PHASES, FAIL, ACTIONS, ORDERS, SAY, TRAY: T_OPEN, VIEWS,
  sutureKeys: [],
  initFromPhase(st, phase) { st.isch = [0, 0, 14, 26, 41, 50, 62][phase] || 0; st.perf = 0; st.vent = 1; st.flow = 0; st.crank = 0; },
  perfNeed() { return 0; },
  scoreTime(st) { return Math.max(0, Math.min(1, 1 - Math.max(0, st.isch - 78) / 40)); },
  endTitles: ['Excellent operation', 'Successful operation', 'Successful, with complications', 'Alive. Barely.'],
  shareVerb: from => `Opus Med — Ventriculoperitoneal Shunt: I ${from ? 'finished' : 'performed'} a shunt on a 74-year-old man who could no longer walk properly.`,
};
