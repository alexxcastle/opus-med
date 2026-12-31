// Case 03: Carotid Endarterectomy — two techniques on the same exposure:
//   'tea' = longitudinal arteriotomy + thromboendarterectomy + Dacron patch
//   'eea' = eversion endarterectomy with reimplantation of the internal carotid artery
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, ...o });

const SRC = {
  ESVS: { n: 'Naylor et al., ESVS 2023 Guidelines on Carotid and Vertebral Artery Disease, EJVES 2023', u: 'https://doi.org/10.1016/j.ejvs.2022.04.011' },
  SVS: { n: 'AbuRahma et al., SVS Guidelines for Extracranial Cerebrovascular Disease, J Vasc Surg 2022', u: 'https://doi.org/10.1016/j.jvs.2021.04.073' },
  E17: { n: 'Naylor et al., ESVS 2017 Carotid Guidelines (heparin before clamping), EJVES 2018', u: 'https://doi.org/10.1016/j.ejvs.2017.06.021' },
  MAYO: { n: 'Little & Meyer, Carotid Endarterectomy: technique and Mayo Clinic experience, Neurol Med Chir 1997', u: 'https://doi.org/10.2176/nmc.37.227' },
  BAR: { n: 'Barter & Alexander, Anaesthesia for carotid surgery, Anaesth Intensive Care Med 2025', u: 'https://doi.org/10.1016/j.mpaic.2024.11.006' },
  PAD: { n: 'Padmanaban et al., Carotid endarterectomy: technique and considerations, Front Surg 2024', u: 'https://doi.org/10.3389/fsurg.2024.1421624' },
  UNO: { n: 'Uno et al., Surgical technique for carotid endarterectomy, Neurol Med Chir 2020', u: 'https://doi.org/10.2176/nmc.ra.2020-0111' },
  TUN: { n: 'Tünel et al., Carotid endarterectomy with double-layer closure, Turk J Thorac Cardiovasc Surg 2025', u: 'https://doi.org/10.5606/tgkdc.dergisi.2025.27226' },
  OMS: { n: 'WHO, Surgical Safety Checklist', u: 'https://www.who.int/teams/integrated-health-services/patient-safety/research/safe-surgery' },
};

const PHASES = [
  'Neck exposure & nerves',
  'Control & heparin',
  'Clamping & cerebral check',
  'Endarterectomy',
  'Reconstruction & declamping',
  'Hemostasis & closure',
];

const FAIL = {
  hep_missing: { sev: 3, out: 'The patient woke up with a severe stroke.', t: 'Carotid thrombosis & stroke', m: 'The carotid was clamped in an unheparinized patient. Clot formed in the stagnant internal carotid and went to the middle cerebral artery. Give heparin and check the ACT before any clamp.' },
  act_missing: { sev: 1, t: 'ACT not checked', m: 'Heparin needs a few minutes to circulate. Confirm the ACT before you stop flow to the brain.' },
  cn12_injury: { sev: 2, t: 'Hypoglossal nerve injury', m: 'You worked around the distal internal carotid without finding the twelfth nerve. The tongue deviates to the operated side. Identify it as it crosses the carotids first.', bl: 20 },
  cn10_injury: { sev: 2, t: 'Vagus nerve injury', m: 'You encircled the common carotid without separating the vagus behind it. The vocal cord on this side is paralyzed. Find the nerve in the sheath first.', bl: 20 },
  clamp_order: { sev: 2, t: 'Plaque embolized', m: 'You squeezed the diseased bifurcation while the internal carotid was still open to the brain. Clamp the internal carotid first, then the common and external.' },
  bleed_open: { sev: 3, t: 'Carotid hemorrhage', m: 'You opened the carotid under arterial pressure. Internal, common, external and superior thyroid all have to be clamped first.' },
  shunt_needed: { sev: 3, out: 'The patient woke up with a severe stroke.', t: 'Hemispheric stroke', m: 'The hemisphere lost its flow at clamping and nobody acted on it. Check EEG/SSEP right after clamping; if it drops, raise the pressure and shunt before you go on.' },
  flap_dissect: { sev: 3, out: 'The patient woke up with a severe stroke.', t: 'Distal intimal dissection', m: 'You closed over a loose intimal step. Flow lifted it, the internal carotid dissected and occluded. Inspect the distal endpoint and tack any flap first.' },
  crumbs: { sev: 2, t: 'Loose debris left behind', m: 'Fragments left on the endarterectomized surface embolize at declamping. Finish the clearance first.' },
  open_artery: { sev: 3, t: 'Carotid hemorrhage', m: 'You released a clamp with the artery still open. Finish the suture line first.' },
  shunt_left: { sev: 2, t: 'Shunt still inside', m: 'Take the shunt out before the last stitches, or you will sew it into the artery.' },
  flush_missing: { sev: 2, t: 'Air and debris in the artery', m: 'The suture was closed without back-bleeding and flushing. Air and crumbs are now on their way to the brain or the face. Flush before you declamp.' },
  unclamp_order: { sev: 3, out: 'The patient woke up with a severe stroke.', t: 'Embolic stroke at declamping', m: 'The internal carotid was opened first, so the first beat carried air and debris straight to the brain. Open the external, then the common, and the internal last.' },
  hyper: { sev: 1, t: 'Pressure still too high', m: 'Bring the pressure back to baseline before you restore flow to the internal carotid.' },
  duplex: { sev: 1, t: 'Repair not checked', m: 'Confirm flow in the three arteries before you reverse heparin and close.' },
  protamina: { sev: 1, t: 'Still anticoagulated', m: 'Settle heparin reversal with anesthesia before you look for the last bleeding points.' },
  hematoma: { sev: 3, t: 'Neck hematoma & airway loss', m: 'The neck was closed over active bleeding. The hematoma pushed the airway aside within minutes. Make the field dry first.' },
  drenaggio: { sev: 1, t: 'No drain', m: 'This field has been fully heparinized. Leave a suction drain before closing the platysma.' },
  conta: { sev: 2, t: 'Count not done', m: 'Sponges, needles, loops and clamps must be counted before closure.' },
  dietro: { sev: 1, t: 'Start at the distal end', m: 'Place the first stitch at the marked point on the internal carotid side, where a narrowing would matter most.' },
  strappo: { sev: 1, t: 'Vessel wall tore', m: 'After endarterectomy only the outer wall is left. Release while the needle is in the white zone.', bl: 30 },
  dose: { sev: 2, t: 'Wrong agent or dose', m: '' },
};

const ACTIONS = [
  // ---- Phase 0: Neck exposure & nerves
  { id: 'cute', ph: 0, type: 'trace', tool: ['bisturi'], path: 'scm', tol: .5, t: 'Incise the skin', how: 'Scalpel. Follow the front edge of the sternocleidomastoid, from near the sternum toward the ear.', why: 'This line lies right over the carotid bifurcation. Stay behind the jaw angle: the marginal mandibular nerve runs there.', src: 'MAYO', cam: 'neck_skin', min: 2 },
  { id: 'fascia', ph: 0, type: 'trace', tool: ['bovie'], path: 'scm', tol: .5, req: ['cute'], t: 'Divide platysma & deep fascia', how: 'Cautery. Same line, through the platysma, down to the edge of the muscle.', why: 'It frees the sternocleidomastoid so it can be moved off the carotid sheath.', src: 'MAYO', cam: 'neck_skin', min: 4 },
  { id: 'retr', ph: 0, type: 'place', tool: ['weit'], pts: 'retr', tol: 1.5, req: ['fascia'], t: 'Place two self-retaining retractors', how: 'Self-retainers. One low, one high. The muscle goes lateral.', why: 'Keep the blades shallow: deep teeth press on the vagus and on the recurrent laryngeal nerve.', src: 'MAYO', cam: 'neck_skin', min: 2 },
  { id: 'guaina', ph: 0, type: 'trace', tool: ['forbici'], path: 'sheath', tol: .6, req: ['retr'], t: 'Open the carotid sheath', how: 'Scissors. Start low on the common carotid and move up, medial to the jugular vein.', why: 'The common carotid is healthy and easy to find low in the neck. Touch the bifurcation as little as you can: the plaque is fragile.', src: 'MAYO', cam: 'neck', min: 6 },
  { id: 'facciale', ph: 0, type: 'place', tool: ['seta'], pts: 'facial', tol: .75, req: ['guaina'], t: 'Tie and divide the facial vein', how: '2-0 silk. One tie on each side of the marked segment.', why: 'The common facial vein crosses right over the bifurcation. Dividing it lets the jugular fall back.', src: 'MAYO', cam: 'carotid_bif', min: 3 },
  { id: 'cn10', ph: 0, type: 'place', tool: ['pinza', 'mano'], pts: 'cn10', tol: .8, req: ['guaina'], t: 'Identify the vagus nerve', how: 'Forceps. It runs behind, between the common carotid and the jugular vein.', why: 'It carries the recurrent laryngeal fibers. In the ESVS review 4.2% of patients had a recurrent laryngeal deficit after surgery.', src: 'ESVS', cam: 'carotid_cca', min: 2 },
  { id: 'cn12', ph: 0, type: 'place', tool: ['pinza', 'mano'], pts: 'cn12', tol: .8, req: ['guaina'], t: 'Identify the hypoglossal nerve', how: 'Forceps. Follow the thin ansa cervicalis up: it leads to the nerve that crosses both carotids.', why: 'It moves the tongue. It sits exactly where the distal clamp has to go; the reported injury rate is 3.8%.', src: 'ESVS', cam: 'ica_distal', min: 2 },

  // ---- Phase 1: Control & heparin
  { id: 'lacci_cca', ph: 1, type: 'place', tool: ['laccio'], pts: 'loopCca', tol: .8, req: ['guaina', ['cn10', 'cn10_injury']], t: 'Loop the common carotid', how: 'Vessel loop. Low on the common carotid, with the vagus outside the loop.', why: 'Proximal control first. From here you can stop the inflow at any time.', src: 'MAYO', cam: 'carotid_cca', min: 2 },
  { id: 'lacci_eca', ph: 1, type: 'place', tool: ['laccio'], pts: 'loopEca', tol: .75, req: ['lacci_cca'], t: 'Loop external & superior thyroid', how: 'Vessel loops. One on the external carotid, one on the small superior thyroid.', why: 'A forgotten superior thyroid keeps bleeding into the open artery.', src: 'MAYO', cam: 'carotid_bif', min: 2 },
  { id: 'lacci_ica', ph: 1, type: 'place', tool: ['laccio'], pts: 'loopIca', tol: .75, req: ['lacci_cca', ['cn12', 'cn12_injury']], t: 'Loop the internal carotid', how: 'Vessel loop. Beyond the end of the plaque, below the hypoglossal nerve.', why: 'The distal clamp needs soft, healthy artery. No manipulation of the plaque itself.', src: 'MAYO', cam: 'ica_distal', min: 2 },
  R('pronto', 1, 'Nurse', 'ready', { req: ['lacci_ica', 'lacci_eca'], t: 'Patch & shunt on the table', how: 'Ask the nurse to open the Dacron patch and have a flushed shunt within reach.', why: 'If the EEG drops you have a couple of minutes. The shunt must already be open. Patching is recommended over direct closure (class I, level A).', src: 'ESVS', min: 1, alt: { eea: { t: 'Fine sutures & shunt on the table', how: 'Ask the nurse for the 6-0 Prolene and a flushed shunt within reach.', why: 'Eversion needs no patch, but the brain may still need a shunt. ESVS rates eversion and patched repair as equally valid choices.' } } }),
  R('eparina', 1, 'Anesthesia', 'eparina', { req: ['lacci_ica', 'lacci_eca'], opt: [['1,000 U', 0], ['6,000 U', 1], ['30,000 U', 0]], t: 'Give IV heparin', how: 'The patient weighs 75 kg. The usual range is 70–100 U/kg, a few minutes before clamping.', why: 'Clamping without heparin was associated with more perioperative strokes.', src: 'E17', bad: '80 U/kg × 75 kg = 6,000 U. Thirty thousand is a heart-lung machine dose; one thousand does not protect the brain.', min: 3 }),
  R('act', 1, 'Anesthesia', 'act', { req: ['eparina'], t: 'Check the ACT', how: 'Wait until the ACT reaches 250 seconds.', why: 'In one published series the clamps go on only above 250 seconds.', src: 'TUN', min: 2 }),
  R('map_up', 1, 'Anesthesia', 'map_up', { req: ['act'], t: 'Raise the blood pressure', how: 'Ask for phenylephrine: mean pressure around 100, up to 20% above baseline.', why: 'During clamping this hemisphere lives on collateral flow from the circle of Willis, and that depends on pressure.', src: 'MAYO', min: 1 }),

  // ---- Phase 2: Clamping & cerebral check
  { id: 'clamp_ica', ph: 2, type: 'place', tool: ['bulldog'], pts: 'clampIca', tol: .75, req: [['eparina', 'hep_missing'], ['act', 'act_missing'], 'map_up', 'lacci_ica'], t: 'Clamp the internal carotid first', how: 'Bulldog clamp. On soft artery, beyond the plaque.', why: 'With the internal closed first, debris cannot travel up to the brain. Teams differ: some start from the common carotid.', src: 'BAR', src2: 'PAD', cam: 'ica_distal', min: 1 },
  { id: 'clamp_cca', ph: 2, type: 'place', tool: ['vclamp'], pts: 'clampCca', tol: .8, req: [['eparina', 'hep_missing'], ['clamp_ica', 'clamp_order'], 'lacci_cca'], t: 'Clamp the common carotid', how: 'Vascular clamp. Low, on a soft segment.', why: 'This stops the inflow. The clamp clock is running.', src: 'MAYO', cam: 'carotid_cca', min: 1 },
  { id: 'clamp_eca', ph: 2, type: 'place', tool: ['bulldog'], pts: 'clampEca', tol: .75, req: [['clamp_ica', 'clamp_order'], 'clamp_cca', 'lacci_eca'], t: 'Clamp external & superior thyroid', how: 'Bulldog clamps, one on each.', why: 'The external carotid back-bleeds briskly from the face.', src: 'MAYO', cam: 'carotid_bif', min: 1 },
  R('eeg', 2, 'Anesthesia', 'eeg', { req: ['clamp_eca'], t: 'Check EEG & SSEP', how: 'Ask anesthesia whether the brain traces changed after clamping.', why: 'About one minute tells you if the hemisphere has enough collateral flow. Routine, selective or no shunting are all accepted policies; here we shunt only if the signal drops.', src: 'ESVS', min: 1 }),

  // ---- Phase 3: Endarterectomy (patch technique)
  { id: 'punta', ph: 3, type: 'place', tool: ['bisturi'], pts: 'stab', tol: .7, iff: 'tech:tea', req: [['clamp_ica', 'bleed_open'], ['clamp_cca', 'bleed_open'], ['clamp_eca', 'bleed_open'], ['eeg', 'shunt_needed']], t: 'Stab the common carotid', how: 'Scalpel, one short stab on the front wall, below the plaque.', why: 'It opens the way for the scissors without pushing on the diseased segment.', src: 'MAYO', cam: 'carotid_bif', min: 1 },
  { id: 'arterio', ph: 3, type: 'trace', tool: ['forbici'], path: 'arterio', tol: .5, iff: 'tech:tea', req: ['punta'], t: 'Extend the arteriotomy', how: 'Fine scissors. Up the front wall of the internal carotid, past the end of the plaque.', why: 'You need to see normal artery at the top, away from the flow divider.', src: 'MAYO', cam: 'carotid_bif', min: 2 },
  { id: 'piano', ph: 3, type: 'trace', tool: ['spatola'], path: 'plane', tol: .6, iff: 'tech:tea', req: ['arterio'], t: 'Develop the plaque plane', how: 'Elevator. Work it gently between the plaque and the outer wall, from the common carotid upward.', why: 'The right plane is in the media. Too deep and the wall is paper-thin, too shallow and plaque stays behind.', src: 'MAYO', cam: 'carotid_bif', min: 8 },
  { id: 'placca', ph: 3, type: 'place', tool: ['pinza'], pts: 'placca', tol: 1, req: ['piano'], iff: 'tech:tea', t: 'Lift out the plaque', how: 'Forceps. Cut it low, pull it out of the external by eversion and let it feather off in the internal.', why: 'A plaque that comes away in one tapered piece leaves a clean distal edge.', src: 'MAYO', cam: 'carotid_bif', min: 3 },
  // ---- Phase 3: Endarterectomy (eversion technique)
  { id: 'transez', ph: 3, type: 'trace', tool: ['forbici'], path: 'transect', tol: .5, iff: 'tech:eea', req: [['clamp_ica', 'bleed_open'], ['clamp_cca', 'bleed_open'], ['clamp_eca', 'bleed_open'], ['eeg', 'shunt_needed']], t: 'Transect the internal carotid', how: 'Scissors. Cut it obliquely off the bulb.', why: 'The oblique cut gives a wide mouth to sew back, so the join will not narrow.', src: 'ESVS', cam: 'carotid_bif', min: 2 },
  { id: 'ever', ph: 3, type: 'place', tool: ['pinza'], pts: 'ever', tol: .9, iff: 'tech:eea', req: ['transez'], t: 'Evert the internal carotid', how: 'Forceps. Roll the outer wall upward like a sleeve, off the plaque.', why: 'The wall turns inside out and the plaque core stays in your hand.', src: 'ESVS', cam: 'ica_distal', min: 4 },
  { id: 'placca', ph: 3, type: 'place', tool: ['pinza'], pts: 'placca', tol: 1, iff: 'tech:eea', req: ['ever'], t: 'Pull out the plaque core', how: 'Forceps. Steady traction until it feathers off at the top.', why: 'Its end marks the point you have to inspect next.', src: 'ESVS', cam: 'carotid_bif', min: 2 },
  { id: 'core', ph: 3, type: 'trace', tool: ['spatola'], path: 'core', tol: .6, iff: 'tech:eea', req: ['placca'], t: 'Clear the bulb & common carotid', how: 'Elevator. Through the open mouth of the bulb, down the common carotid.', why: 'The plaque in the bulb and at the external origin comes out through the same opening.', src: 'ESVS', cam: 'carotid_bif', min: 6 },
  { id: 'endpoint', ph: 3, type: 'place', tool: ['pinza', 'siringa'], pts: 'endpoint', tol: .8, req: ['placca', ['core', 'crumbs']], t: 'Inspect the distal endpoint', how: 'Forceps, or a jet of heparin saline. Look for a loose intimal edge in the internal carotid.', why: 'Blood flows toward this step. If it lifts, the artery dissects and closes. Tack it only if it is loose.', src: 'MAYO', cam: 'ica_distal', min: 2, alt: { eea: { why: 'In eversion this is the moment you can see the distal step. Trim or tack any flap before the artery rolls back.', src: 'ESVS' } } },

  // ---- Phase 4: Reconstruction & declamping
  { id: 'patch', ph: 4, type: 'place', tool: ['toppa'], pts: 'patch', tol: 1, iff: 'tech:tea', req: ['placca', ['endpoint', 'flap_dissect']], t: 'Lay the Dacron patch', how: 'Patch. Tapered ends, 5–8 mm wide, along the whole opening.', why: 'A patch lowers the risk of early occlusion and of restenosis compared with direct closure.', src: 'ESVS', cam: 'carotid_bif', min: 2 },
  { id: 'an_patch', ph: 4, type: 'suture', tool: ['p60', 'p50'], rim: 'patch', n: 16, tol: .55, iff: 'tech:tea', req: ['patch'], gate: [12, 'cr_shunt_out', 'shunt_left'], t: 'Patch suture', how: '6-0 Prolene. Start at the top on the internal carotid and go round. Release in the white zone.', why: 'Needle from inside to outside on the artery, so each bite also pins the intima down.', src: 'MAYO', cam: 'carotid_bif', min: 16 },
  { id: 'an_ica', ph: 4, type: 'suture', tool: ['p60', 'p50'], rim: 'reimp', n: 14, tol: .55, iff: 'tech:eea', req: ['placca', ['core', 'crumbs'], ['endpoint', 'flap_dissect']], gate: [10, 'cr_shunt_out', 'shunt_left'], t: 'Reimplant the internal carotid', how: '6-0 Prolene, end to side on the bulb. Start at the marked corner and go round. Release in the white zone.', why: 'No foreign material, and a kinked artery can be shortened. The oblique cut keeps the join wide.', src: 'ESVS', cam: 'carotid_bif', min: 14 },
  { id: 'lavaggio', ph: 4, type: 'place', tool: ['siringa'], pts: 'flush', tol: .9, req: [['an_patch', 'open_artery'], ['an_ica', 'open_artery']], t: 'Back-bleed & flush', how: 'Heparin saline. Internal, external and common, one after the other, before the last knot.', why: 'Each artery is let go for a moment so air and crumbs leave through the suture line, not toward the brain.', src: 'MAYO', cam: 'carotid_bif', min: 2 },
  R('map_norm', 4, 'Anesthesia', 'map_norm', { req: ['lavaggio'], t: 'Bring the pressure back to baseline', how: 'Tell anesthesia you are about to declamp. Stop the phenylephrine.', why: 'High pressure at declamping makes the suture line bleed and floods a brain that was short of flow.', src: 'MAYO', min: 1 }),
  { id: 'un_eca', ph: 4, type: 'place', tool: ['bulldog', 'mano'], pts: 'clampEca', tol: .8, req: [['an_patch', 'open_artery'], ['an_ica', 'open_artery'], ['lavaggio', 'flush_missing']], t: 'Release external & superior thyroid', how: 'Take off both small clamps.', why: 'First outflow open: whatever is left in the artery goes to the face, not to the brain.', src: 'MAYO', cam: 'carotid_bif', min: 1 },
  { id: 'un_cca', ph: 4, type: 'place', tool: ['vclamp', 'mano'], pts: 'clampCca', tol: .85, req: [['an_patch', 'open_artery'], ['an_ica', 'open_artery'], ['lavaggio', 'flush_missing'], 'un_eca'], t: 'Release the common carotid', how: 'Open the big clamp and wait for about ten heartbeats.', why: 'The first beats wash the bifurcation into the external carotid.', src: 'MAYO', cam: 'carotid_cca', min: 1 },
  { id: 'un_ica', ph: 4, type: 'place', tool: ['bulldog', 'mano'], pts: 'clampIca', tol: .8, req: [['un_eca', 'unclamp_order'], ['un_cca', 'unclamp_order'], ['map_norm', 'hyper']], t: 'Release the internal carotid last', how: 'Take off the last clamp. Flow to the brain is back.', why: 'Only now is the artery washed clean. The clamp clock stops here.', src: 'MAYO', cam: 'ica_distal', min: 1 },
  { id: 'sonda', ph: 4, type: 'place', tool: ['doppler'], pts: 'doppler', tol: .9, req: ['un_ica'], t: 'Probe the three arteries', how: 'Doppler probe on the common, the internal and the external carotid.', why: 'Completion imaging finds a flap, a clot or a narrowing while it can still be fixed.', src: 'ESVS', cam: 'carotid_bif', min: 3 },
  R('duplex', 4, 'Nurse', 'duplex', { req: ['sonda'], t: 'Read the duplex', how: 'Ask for the velocities in the three arteries.', why: 'A normal internal carotid signal is what you want on record before closing. Completion imaging should be considered (class IIa).', src: 'ESVS', min: 1 }),

  // ---- Phase 5: Hemostasis & closure
  R('protamina', 5, 'Anesthesia', 'protamine', { req: [['duplex', 'duplex']], opt: [['30 mg', 1], ['300 mg', 0]], t: 'Reverse the heparin', how: 'About 5 mg of protamine for every 1,000 U: you gave 6,000 U.', why: 'It lowers the risk of a neck hematoma and has not been shown to increase strokes. ESVS says it should be considered; some teams leave the heparin.', src: 'ESVS', bad: '5 mg × 6 = 30 mg. Too much protamine drops the pressure and can itself impair clotting.', min: 5 }),
  { id: 'emostasi', ph: 5, type: 'place', tool: ['bovie'], pts: 'bleed', tol: .95, req: ['un_ica', ['protamina', 'protamina']], t: 'Hemostasis', how: 'Cautery, short touches on the bleeding points. Loops come out.', why: 'A neck hematoma can close the airway. The field must be dry before you close.', src: 'MAYO', cam: 'neck', min: 6 },
  { id: 'drenaggio', ph: 5, type: 'place', tool: ['drenaggio'], pts: 'dren', tol: 1.2, req: [['emostasi', 'hematoma']], t: 'Leave a suction drain', how: 'Drain. Along the artery, out through the lower end of the wound.', why: 'Selective drainage is reasonable (class IIa): this patient was fully heparinized.', src: 'ESVS', cam: 'neck', min: 2 },
  R('conta', 5, 'Nurse', 'count', { req: ['emostasi'], t: 'Sponge & instrument count', how: 'Before closing. Loops and bulldogs too.', why: 'It is part of the WHO checklist.', src: 'OMS', min: 2 }),
  { id: 'platisma', ph: 5, type: 'trace', tool: ['p30'], path: 'closing', tol: .75, req: [['emostasi', 'hematoma'], ['conta', 'conta'], ['drenaggio', 'drenaggio']], t: 'Close the platysma', how: '3-0 Prolene. Retractors out, then a running suture from bottom to top.', why: 'This layer takes the tension and gives a thin scar.', src: 'MAYO', cam: 'neck_skin', min: 5 },
  { id: 'pelle', ph: 5, type: 'trace', tool: ['p40'], path: 'closing', tol: .75, req: ['platisma'], t: 'Close the skin', how: '4-0 Prolene. Intradermal suture along the crease of the muscle.', why: 'Then a smooth wake-up, so that the nervous system can be checked early.', src: 'BAR', cam: 'neck_skin', min: 6 },
];

const ORDERS = [
  ['Anesthesia', [
    ['eparina', 'IV heparin'],
    ['act', 'ACT value'],
    ['map_up', 'Raise blood pressure'],
    ['eeg', 'EEG / SSEP check'],
    ['map_norm', 'Pressure back to baseline'],
    ['protamine', 'Protamine'],
  ]],
  ['Nurse', [
    ['ready', 'Patch & shunt ready'],
    ['duplex', 'Completion duplex'],
    ['count', 'Sponge & instrument count'],
  ]],
];

const SAY = {
  pronto: 'Dacron patch open and soaking. Shunt flushed and clamped, on the table.',
  eparina: 'Six thousand units of heparin in. Give it three minutes.',
  act: v => `ACT ${v} seconds. Safe to clamp.`,
  act_low: v => `ACT ${v} seconds. Still climbing, wait a moment.`,
  map_up: 'Phenylephrine running. Mean pressure is going up to 105.',
  eeg: 'EEG symmetric, SSEP amplitude unchanged. The hemisphere is holding. No shunt needed.',
  map_norm: 'Phenylephrine off. Mean pressure back to 85.',
  duplex: 'Internal carotid peak velocity 72 cm/s, no flap, no step. External and common are open.',
  protamina: 'Thirty milligrams of protamine in slowly. Pressure is steady.',
  conta: 'Sponges, needles, loops and clamps are all accounted for.',
};

const TRAY = [
  ['bisturi', 'bovie', 'forbici', 'pinza', 'weit', 'seta', 'aspira'],
  ['laccio', 'pinza', 'forbici', 'seta', 'bovie', 'aspira'],
  ['bulldog', 'vclamp', 'pinza', 'laccio', 'aspira'],
  ['bisturi', 'forbici', 'spatola', 'pinza', 'siringa', 'aspira'],
  ['p60', 'p50', 'siringa', 'bulldog', 'vclamp', 'doppler', 'pinza', 'aspira'],
  ['bovie', 'drenaggio', 'p30', 'p40', 'pinza', 'aspira'],
];

const VIEWS = [
  ['neck', 'Field'],
  ['carotid_bif', 'Bifurcation'],
  ['ica_distal', 'Internal carotid'],
  ['carotid_cca', 'Common carotid'],
  ['neck_all', 'Patient'],
  ['neck_skin', 'Neck'],
];

export const CAROTID_CEA = {
  id: 'carotid-cea',
  code: 'CASE 03',
  title: 'Carotid Endarterectomy',
  shortTitle: 'Carotid TEA / EEA',
  aka: 'TEA Patch & Eversion EEA',
  specialty: 'Vascular & Aortic',
  region: 'carotid',
  estTime: '10–15 min',
  lead: 'Symptomatic 80% stenosis of the left internal carotid. Expose the bifurcation, protect the nerves, clamp in the right order, watch the brain, and clear the plaque by patch or by eversion.',
  intro: 'Patient is asleep, 75 kg, 80% left internal carotid stenosis with a recent TIA. EEG leads are on. Whenever you want.',
  techniques: [
    { id: 'tea', label: 'Patch (TEA)', short: 'TEA patch', desc: 'Longitudinal opening, plaque removed under direct vision, Dacron patch.' },
    { id: 'eea', label: 'Eversion (EEA)', short: 'eversion EEA', desc: 'The internal carotid is cut off the bulb, turned inside out, and sewn back. No patch.' },
  ],
  clockMode: 'clamp',
  clock: { from: 'clamp_ica', to: 'un_ica', wait: 'Carotid clamp time', run: 'Carotid clamp time', end: 'Total clamp time', full: 60, hot: 45 },
  clockMetricLabel: 'Carotid clamp time',
  hasBench: false,
  hasPFO: false,
  coolTemp: 36.4,
  actTarget: 250,
  heparinAct: 282,
  finishId: 'pelle',
  exposed: 'guaina',
  chan: { label: 'EEG', kind: 'eeg' },
  homeCam: D => (D('retr') && !D('conta') ? 'neck' : 'neck_skin'),
  viewsOpen: D => D('retr') && !D('platisma'),
  gloves: [['retr', .16], ['guaina', .26], ['arterio', .42], ['transez', .42]],
  SRC,
  PHASES,
  FAIL,
  ACTIONS,
  ORDERS,
  SAY,
  TRAY,
  VIEWS,
  sutureKeys: ['patch', 'reimp'],
  initFromPhase(st, phase) {
    st.isch = phase <= 2 ? 0 : phase === 3 ? 3 : phase === 4 ? 22 : 40;
    st.perf = 0; st.vent = 1; st.flow = 0; st.crank = 0;
  },
  perfNeed() { return 0; },
  scoreTime(st) { return Math.max(0, Math.min(1, 1 - Math.max(0, st.isch - 40) / 40)); },
  endTitles: ['Excellent endarterectomy', 'Successful endarterectomy', 'Successful, with complications', 'Awake. Barely.'],
  shareVerb: (from) => `Opus Med — Carotid Endarterectomy: I ${from ? 'finished' : 'performed'} a carotid endarterectomy.`,
};
