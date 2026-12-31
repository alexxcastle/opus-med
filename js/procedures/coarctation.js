// Case 05: Neonatal coarctation repair through a left thoracotomy.
// Two techniques: 'eeea' = resection and extended end-to-end anastomosis, 'flap' = subclavian flap aortoplasty.
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, ...o });

const SRC = {
  KUM: { n: 'Kumar et al., Repair of juxtaductal coarctation in neonates and infants, Cureus 2025', u: 'https://doi.org/10.7759/cureus.99051' },
  SAL: { n: 'Saleh et al., Anesthesia for pediatric coarctation repair, randomized trial, BMC Anesthesiol 2018', u: 'https://doi.org/10.1186/s12871-018-0637-y' },
  MUR: { n: 'Murakami et al., Coarctation repair in neonates through left thoracotomy, Braz J Cardiovasc Surg 2021', u: 'https://doi.org/10.21470/1678-9741-2020-0554' },
  KAU: { n: 'Kaushal et al., Resection with extended end-to-end anastomosis, Ann Thorac Surg 2009', u: 'https://doi.org/10.1016/j.athoracsur.2009.08.035' },
  UNG: { n: 'Ungerleider et al., Risks of coarctation repair, STS database, J Thorac Cardiovasc Surg 2013', u: 'https://doi.org/10.1016/j.jtcvs.2012.09.053' },
  JON: { n: 'Jonas, Coarctation: do we need to resect ductal tissue?, Ann Thorac Surg 1991', u: 'https://doi.org/10.1016/0003-4975(91)90957-r' },
  BAR: { n: 'Barreiro et al., Subclavian flap aortoplasty, Eur J Cardiothorac Surg 2007', u: 'https://doi.org/10.1016/j.ejcts.2006.12.038' },
  MEL: { n: 'Meloro et al., Subclavian steal after subclavian flap aortoplasty, J Vasc Surg Cases 2023', u: 'https://doi.org/10.1016/j.jvscit.2023.101409' },
  FOX: { n: 'Fox et al., Paradoxical hypertension after coarctation repair, Ann Thorac Surg 1980', u: 'https://doi.org/10.1016/s0003-4975(10)61651-7' },
  XJT: { n: 'Extended resection for coarctation in infants, JTCVS Techniques 2020', u: 'https://doi.org/10.1016/j.xjtc.2020.05.005' },
  TCH: { n: 'Texas Children’s Hospital, Aortic coarctation and interrupted aortic arch', u: 'https://www.texaschildrens.org/sites/default/files/uploads/documents/heart/Aortic%20Coarctation%20and%20Interrupted%20Aortic%20Arch.pdf' },
  CHE: { n: 'Chengode & Menon, Anaesthesia for neonatal cardiac surgery, Ann Card Anaesth 2007', u: 'https://doi.org/10.4103/0971-9784.37947' },
  LAM: { n: 'Lamba et al., Near-infrared spectroscopy during the Blalock-Taussig shunt, Ann Card Anaesth 2020', u: 'https://doi.org/10.4103/aca.aca_138_18' },
  MAR: { n: 'Margarint et al., Neonatal severe aortic coarctation: case report and review, Life 2025', u: 'https://doi.org/10.3390/life15010123' },
  DAS: { n: 'Das & Narayan, Surgical repair for coarctation of the aorta, CTSNet 2020', u: 'https://doi.org/10.25373/ctsnet.12465818' },
  DHA: { n: 'Dharmapuram et al., End-to-side repair of coarctation in neonates and infants, Ann Pediatr Cardiol 2018', u: 'https://doi.org/10.4103/apc.apc_5_18' },
  JAR: { n: 'Jarral et al., A simple technique to control anastomotic suture line bleeding, Ann Thorac Surg 2010', u: 'https://doi.org/10.1016/j.athoracsur.2009.10.069' },
  OMS: { n: 'WHO, Surgical Safety Checklist', u: 'https://www.who.int/teams/integrated-health-services/patient-safety/research/safe-surgery' },
};

const PHASES = ['Left thoracotomy', 'Mobilization', 'Heparin & clamps', 'Repair', 'Reperfusion & check', 'Closure'];

const FAIL = {
  dietro: { sev: 1, t: 'Start from the marked point', m: 'Begin at the marked end of the suture line. Starting elsewhere hides the back wall.' },
  strappo: { sev: 2, t: 'Stitch tore through', m: 'You pulled too hard. A newborn aorta is as thin as wet paper.', bl: 60 },
  dose: { sev: 1, t: 'Wrong dose', m: 'In a newborn every dose is calculated per kilogram. A misplaced decimal point is a tenfold error.' },
  lung: { sev: 2, t: 'Lung laceration', m: 'The scissors caught the lung lying over the aorta. Retract it forward first.', bl: 60 },
  nerve: { sev: 2, t: 'Recurrent nerve palsy', m: 'You worked around the ductus without finding the nerve that loops under it. The baby will have a hoarse cry and trouble feeding.' },
  duct_open: { sev: 3, t: 'Ductal hemorrhage', m: 'You cut a ductus that was still connected to both the aorta and the pulmonary artery. Tie it on both sides first.' },
  act: { sev: 3, out: 'A clot formed under the clamps and the baby lost the circulation to the legs.', t: 'Clamped without heparin', m: 'Blood stood still between two clamps with no heparin on board. Give it, then confirm the ACT.' },
  pge_early: { sev: 2, t: 'Prostaglandin stopped too early', m: 'The ductus was still feeding the lower body, and it started to close. Keep the infusion running until the cross-clamp is on.' },
  clamp: { sev: 3, t: 'Aortic hemorrhage', m: 'You opened the aorta before both clamps were on. A newborn has about 300 mL of blood in total.' },
  duct_in: { sev: 2, t: 'Ductus still open behind the clamps', m: 'The ductus keeps filling the segment you are about to open. Tie and divide it first.', bl: 80 },
  monitor: { sev: 2, t: 'Lower body not monitored', m: 'You started without looking at the perfusion below the clamp. Check leg pressure and NIRS as soon as the clamps are on.' },
  tension: { sev: 2, t: 'Anastomosis under tension', m: 'You sewed two ends that did not meet. Bring the descending aorta up first, or the stitches will cut through.', bl: 60 },
  lsa_open: { sev: 2, t: 'Subclavian bleeding', m: 'You cut the subclavian artery without tying it. Blood pours back from the arm.', bl: 120 },
  short: { sev: 2, t: 'Coarctation left behind', m: 'The new opening has to be made before the flap or the arch can cover it.' },
  air: { sev: 2, t: 'Air to the spinal cord', m: 'You released the clamp with air still in the aorta. Flush first.' },
  order: { sev: 2, t: 'Wrong clamp first', m: 'Take the distal clamp off first: back-bleeding pushes the air out and shows leaks at low pressure.' },
  open_sut: { sev: 3, t: 'Exsanguination', m: 'You released the clamps with the suture line unfinished.' },
  gradient: { sev: 2, t: 'Missed residual narrowing', m: 'You closed without measuring the arm–leg gradient. If it is still above 20 mmHg, the repair is not finished.' },
  protamina: { sev: 1, t: 'Heparin not reversed', m: 'Reverse the heparin before you look for bleeding, or you will chase it for an hour.' },
  hemo: { sev: 2, t: 'Post-op hemothorax', m: 'A few milliliters an hour are a real hemorrhage in a 3.5 kg baby. Dry the field first.' },
  drain: { sev: 1, t: 'No chest drain', m: 'Air, blood or chyle would collect around the lung.' },
  conta: { sev: 1, t: 'Count missed', m: 'Count sponges and instruments before the chest is closed.' },
};

const E = 'tech:eeea', F = 'tech:flap';
const ACTIONS = [
  // ---- Phase 0
  R('temp', 0, 'Anesthesia', 'drift', { t: 'Let the temperature drift', how: 'Ask for mild cooling, 34 to 35 °C.', why: 'Mild cooling is one of the ways to protect the spinal cord. Small infants cool down by themselves in the room.', src: 'TCH', src2: 'CHE', min: 2 }),
  { id: 'cute', ph: 0, type: 'trace', tool: ['bisturi'], path: 'cut', tol: .7, t: 'Incise the skin', how: 'Scalpel. Left side of the chest, along the ribs, below the tip of the scapula.', why: 'From the left side the arch, the coarctation and the ductus are all within reach, without bypass.', src: 'KUM', cam: 'coa_skin', min: 2 },
  { id: 'muscoli', ph: 0, type: 'trace', tool: ['bovie'], path: 'cut', tol: .75, req: ['cute'], t: 'Open the chest wall', how: 'Cautery. Down to the fourth intercostal space, moving the large muscles aside rather than cutting them.', why: 'Sparing the muscles lowers the risk of scoliosis as the child grows.', src: 'KUM', cam: 'coa_skin', min: 5 },
  { id: 'retr', ph: 0, type: 'place', tool: ['divtor'], pts: 'retr', tol: 1.7, req: ['muscoli'], t: 'Spread the ribs', how: 'Rib spreader, in the middle of the incision. Open it slowly.', why: 'Newborn ribs bend, but they also break.', src: 'KUM', cam: 'coa_skin', min: 2 },
  { id: 'polmone', ph: 0, type: 'place', tool: ['spatola', 'mano'], pts: 'lung', tol: 1.8, req: ['retr'], t: 'Retract the lung forward', how: 'Elevator. Slide the lung toward the front of the chest and hold it there.', why: 'The aorta lies right behind it.', src: 'KUM', cam: 'coa', min: 1 },
  { id: 'pleura', ph: 0, type: 'trace', tool: ['forbici'], path: 'pleura', tol: .75, req: ['retr', ['polmone', 'lung']], t: 'Open the mediastinal pleura', how: 'Scissors. Straight up along the descending aorta, over the coarctation, to the subclavian artery.', why: 'It uncovers everything you need: arch, narrowing, ductus and nerves.', src: 'KUM', cam: 'coa', min: 3 },

  // ---- Phase 1
  { id: 'vago', ph: 1, type: 'place', tool: ['pinza'], pts: 'vago', tol: .85, req: ['pleura'], t: 'Find the vagus and recurrent nerves', how: 'Forceps. The vagus crosses the arch; its recurrent branch loops under the ductus.', why: 'The recurrent nerve moves the left vocal cord. Reported palsy is around 3%.', src: 'MUR', cam: 'coa', min: 3 },
  { id: 'lacci', ph: 1, type: 'place', tool: ['laccio'], pts: 'loops', tol: .85, req: ['pleura', ['vago', 'nerve']], t: 'Mobilize the aorta and its branches', how: 'Vessel loops on the left subclavian, the left carotid and the descending aorta.', why: 'The more you free the aorta, the less tension there is on the suture.', src: 'KAU', cam: 'coa', min: 6 },

  // ---- Phase 2
  R('eparina', 2, 'Anesthesia', 'eparina', { req: ['lacci'], opt: [['35 U', 0], ['350 U', 1], ['3,500 U', 0]], t: 'Give heparin', how: 'The baby weighs 3.5 kg. Dose: 100 U/kg.', why: 'Given at least three minutes before the clamp.', src: 'SAL', bad: '100 U/kg × 3.5 kg = 350 U.', min: 3 }),
  R('act', 2, 'Anesthesia', 'act', { req: ['eparina'], t: 'Check the ACT', how: 'Wait for more than 200 seconds.', why: 'It shows the heparin is working. 200 seconds is the target used in infant shunt surgery with the same dose.', src: 'LAM', min: 1 }),
  { id: 'dotto', ph: 2, type: 'place', tool: ['seta'], pts: 'dotto', tol: .7, req: ['lacci', ['vago', 'nerve']], t: 'Tie the ductus arteriosus', how: '2-0 silk. One tie at the pulmonary end, one at the aortic end, clear of the nerve.', why: 'It is tied just before or just after the clamps go on: until now it may have been feeding the legs.', src: 'KUM', cam: 'coa_iso', min: 2 },
  { id: 'clamp_p', ph: 2, type: 'place', tool: ['vclamp'], pts: 'clampP', tol: .95, req: [['act', 'act'], 'dotto'], t: 'Proximal clamp', how: 'Vascular clamp across the arch, taking the left carotid and subclavian with it.', why: 'The first branch of the arch stays open: it feeds the right arm and the brain.', src: 'KAU', cam: 'coa_arch', min: 1,
    alt: { flap: { how: 'Vascular clamp across the arch, between the left carotid and the left subclavian.', why: 'Both carotids keep flowing. The clamp only excludes the segment you will open.', src: 'BAR' } } },
  { id: 'clamp_d', ph: 2, type: 'place', tool: ['vclamp'], pts: 'clampD', tol: .95, req: [['act', 'act'], 'clamp_p'], t: 'Distal clamp', how: 'Vascular clamp on the descending aorta, well below the ductus.', why: 'Leave room for a long suture line.', src: 'KUM', cam: 'coa_desc', min: 1 },
  R('pge', 2, 'Anesthesia', 'pge', { req: [['dotto', 'pge_early'], 'clamp_p'], t: 'Stop the prostaglandin', how: 'The aorta is clamped: ask anesthesia to stop the infusion.', why: 'It was keeping the ductus open. It runs until the cross-clamp goes on, not a minute less.', src: 'CHE', min: 1 }),
  R('nirs', 2, 'Anesthesia', 'nirs', { req: ['clamp_d'], t: 'Check the lower body', how: 'Ask for leg pressure and NIRS below the clamp.', why: 'The spinal cord lives on collaterals now. In the STS database no newborn or child out of 973 had a cord injury, with short clamp times.', src: 'UNG', min: 1 }),
  { id: 'dotto_t', ph: 2, type: 'trace', tool: ['forbici'], path: 'dottoCut', tol: .6, req: ['clamp_d', ['dotto', 'duct_open']], t: 'Divide the ductus', how: 'Scissors, between the two ties.', why: 'It frees the aorta, which can now be moved up.', src: 'KUM', cam: 'coa_iso', min: 1 },

  // ---- Phase 3, extended end-to-end
  { id: 'taglio_d', ph: 3, type: 'trace', tool: ['forbici'], path: 'cutD', tol: .65, iff: E, req: [['clamp_d', 'clamp'], ['nirs', 'monitor'], ['dotto_t', 'duct_in']], t: 'Cut below the coarctation', how: 'Scissors. Straight across healthy aorta, past the last bit of ductal tissue.', why: 'Ductal tissue contracts after birth. Left behind, it can narrow the aorta again.', src: 'JON', cam: 'coa_iso', min: 1 },
  { id: 'taglio_p', ph: 3, type: 'trace', tool: ['forbici'], path: 'cutP', tol: .65, iff: E, req: [['clamp_p', 'clamp'], 'taglio_d'], t: 'Cut above it and remove it', how: 'Scissors. Across the isthmus, then lift the narrow segment out.', why: 'The whole coarctation leaves the field.', src: 'KAU', cam: 'coa_iso', min: 1 },
  { id: 'arco', ph: 3, type: 'trace', tool: ['forbici'], path: 'arcoCut', tol: .65, iff: E, req: ['taglio_p'], t: 'Open the underside of the arch', how: 'Scissors. Along the inner curve of the arch, back toward the left carotid.', why: 'This is the "extended" part: the new opening is wide even when the arch itself is small.', src: 'KAU', cam: 'coa_arch', min: 2 },
  { id: 'accosta', ph: 3, type: 'place', tool: ['pinza'], pts: 'accosta', tol: .95, iff: E, req: ['taglio_p', ['arco', 'short']], t: 'Bring the descending aorta up', how: 'Forceps. Draw the lower end to the arch and hold it there.', why: 'The two edges must touch without any pull.', src: 'KAU', cam: 'coa_iso', min: 1 },
  { id: 'an_ao', ph: 3, type: 'suture', tool: ['p70', 'p60'], rim: 'join', n: 14, start: 'back', tol: .8, iff: E, req: [['arco', 'short'], ['accosta', 'tension']], t: 'Extended end-to-end anastomosis', how: '7-0 Prolene. Back wall first, from inside, then the front. Fourteen even stitches.', why: 'In neonates the clamp time for this repair averages 17 minutes. Steady beats fast.', src: 'MUR', cam: 'coa_iso', min: 9 },

  // ---- Phase 3, subclavian flap
  { id: 'lsa_l', ph: 3, type: 'place', tool: ['seta'], pts: 'lsaTie', tol: .85, iff: F, req: [['clamp_p', 'clamp'], ['nirs', 'monitor']], t: 'Tie the left subclavian artery', how: '2-0 silk, as far out as you can see, just before the vertebral artery.', why: 'The arm survives on collaterals. The vertebral is often tied as well to prevent a steal from the brain later in life.', src: 'MEL', cam: 'coa_arch', min: 1 },
  { id: 'lsa_t', ph: 3, type: 'trace', tool: ['forbici'], path: 'lsaCut', tol: .65, iff: F, req: [['lsa_l', 'lsa_open']], t: 'Divide the subclavian', how: 'Scissors, on your side of the tie.', why: 'Its stump becomes the patch: living tissue that can grow with the child.', src: 'BAR', cam: 'coa_arch', min: 1 },
  { id: 'apri', ph: 3, type: 'trace', tool: ['forbici'], path: 'slit', tol: .65, iff: F, spd: 4, req: [['clamp_d', 'clamp'], ['dotto_t', 'duct_in'], 'lsa_t'], t: 'Open the aorta lengthwise', how: 'Scissors. From the subclavian stump, through the narrowing, and well beyond it.', why: 'The cut has to reach healthy aorta on the far side, or the narrowing stays.', src: 'MEL', cam: 'coa_iso', min: 2 },
  { id: 'gira', ph: 3, type: 'place', tool: ['pinza'], pts: 'flapTip', tol: .95, iff: F, req: [['apri', 'short']], t: 'Turn the flap down', how: 'Forceps. Fold the opened subclavian over the cut in the aorta.', why: 'No circular suture and no foreign material.', src: 'MEL', cam: 'coa_iso', min: 1 },
  { id: 'an_fl', ph: 3, type: 'suture', tool: ['p70', 'p60'], rim: 'leaf', n: 14, start: 'back', tol: .8, iff: F, req: [['apri', 'short'], ['gira', 'tension']], t: 'Sew the flap in place', how: '7-0 Prolene. From the lower tip, up one side and down the other. Fourteen stitches.', why: 'In one series, 11% needed another procedure for repeat narrowing.', src: 'BAR', cam: 'coa_iso', min: 9 },

  // ---- Phase 4
  { id: 'flush', ph: 4, type: 'place', tool: ['siringa'], pts: 'flush', tol: .9, req: ['an_ao', 'an_fl'], t: 'Flush and de-air', how: 'Heparin saline into the last gap of the suture line, then tie the knot.', why: 'The air has to leave the aorta before the clamps come off.', src: 'XJT', cam: 'coa_iso', min: 1 },
  { id: 'un_d', ph: 4, type: 'place', tool: ['mano', 'vclamp'], pts: 'clampD', tol: 1.1, req: [['an_ao', 'open_sut'], ['an_fl', 'open_sut'], ['flush', 'air']], t: 'Release the distal clamp first', how: 'By hand. Open it slowly and look at the suture line.', why: 'Back-bleeding clears the air and tests the suture at low pressure.', src: 'KUM', cam: 'coa_desc', min: 1 },
  { id: 'un_p', ph: 4, type: 'place', tool: ['mano', 'vclamp'], pts: 'clampP', tol: 1.1, req: [['an_ao', 'open_sut'], ['an_fl', 'open_sut'], ['un_d', 'order']], t: 'Release the proximal clamp', how: 'By hand. Tell anesthesia before you do it.', why: 'Clamping and releasing the aorta makes the circulation unstable: anesthesia has to be ready.', src: 'SAL', cam: 'coa_arch', min: 1 },
  R('grad', 4, 'Anesthesia', 'gradient', { req: ['un_p'], t: 'Measure the arm–leg gradient', how: 'Ask for right arm and leg pressures together.', why: 'A difference of 20 mmHg or more means the aorta is still narrow.', src: 'XJT', min: 1 }),
  R('protamina', 4, 'Anesthesia', 'protamine', { req: [['grad', 'gradient']], opt: [['3.5 mg', 1], ['35 mg', 0], ['350 mg', 0]], t: 'Reverse the heparin', how: 'You gave 350 U. Dose: 1 mg per 100 U.', why: 'Slowly: protamine can drop the pressure.', src: 'SAL', bad: '350 U ÷ 100 = 3.5 mg.', min: 4 }),

  // ---- Phase 5
  { id: 'emostasi', ph: 5, type: 'place', tool: ['bovie'], pts: 'bleed', tol: 1, req: [['protamina', 'protamina']], t: 'Hemostasis', how: 'Cautery at low power, short touches, away from the nerves. Loops come out.', why: 'Control the bleeding before the lung comes back up and hides the aorta.', src: 'MAR', cam: 'coa', min: 4 },
  { id: 'pleura_c', ph: 5, type: 'trace', tool: ['p60', 'p50'], path: 'pleura', tol: .8, req: ['emostasi'], t: 'Close the pleura over the aorta', how: '6-0 Prolene. A loose running suture.', why: 'Teams differ here: some close it, others leave it open as a routine.', src: 'DAS', src2: 'DHA', cam: 'coa', min: 3 },
  { id: 'drenaggio', ph: 5, type: 'place', tool: ['drenaggio'], pts: 'dren', tol: 1.3, req: [['emostasi', 'hemo']], t: 'Place a chest drain', how: 'Drain in the left side of the chest, out below the incision.', why: 'The chest is closed over a drain. Chylothorax, a lymph leak, follows about 3% of these repairs.', src: 'DAS', src2: 'MUR', cam: 'coa', min: 2 },
  R('gonfia', 5, 'Anesthesia', 'reinflate', { req: ['drenaggio'], t: 'Re-expand the lung', how: 'Retractor out, then ask for a slow, sustained breath.', why: 'The collapsed lung is expanded before the chest is closed.', src: 'SAL', min: 1 }),
  R('conta', 5, 'Nurse', 'count', { req: ['drenaggio'], t: 'Sponge & instrument count', how: 'Before the ribs come together.', why: 'It is part of the WHO checklist.', src: 'OMS', min: 2 }),
  { id: 'coste', ph: 5, type: 'place', tool: ['seta'], pts: 'coste', tol: 1.1, req: [['emostasi', 'hemo'], ['drenaggio', 'drain'], 'gonfia', ['conta', 'conta']], t: 'Bring the ribs together', how: '2-0 silk. Two stitches around the ribs, not too tight.', why: 'Go easy on the ribs: with a technique that spares them, no fused ribs were found years later.', src: 'MAR', src2: 'XJT', cam: 'coa_skin', min: 3 },
  { id: 'muscoli_c', ph: 5, type: 'trace', tool: ['p40', 'p50'], path: 'cut', tol: .8, req: ['coste'], t: 'Close the muscle layer', how: '4-0 Prolene. One running suture.', why: 'The chest wall is closed layer by layer.', src: 'MAR', cam: 'coa_skin', min: 4 },
  { id: 'pelle', ph: 5, type: 'trace', tool: ['p50', 'p40'], path: 'cut', tol: .8, req: ['muscoli_c'], t: 'Close the skin', how: '5-0 Prolene. A fine intradermal suture.', why: 'It is the last layer. The stitch stays inside the skin.', src: 'MAR', cam: 'coa_skin', min: 4 },
];

const ORDERS = [
  ['Anesthesia', [['drift', 'Mild cooling, 34–35 °C'], ['eparina', 'IV heparin'], ['act', 'ACT value'], ['pge', 'Stop prostaglandin'], ['nirs', 'Leg pressure & NIRS'], ['gradient', 'Arm–leg gradient'], ['protamine', 'Protamine'], ['reinflate', 'Re-expand the lung']]],
  ['Nurse', [['count', 'Sponge & instrument count']]],
];

const SAY = {
  temp: 'Warming mattress off. We will settle around 34.5.',
  eparina: 'Three hundred and fifty units in. Give it three minutes.',
  act: v => `ACT ${v} seconds. Safe to clamp.`,
  act_low: v => `ACT ${v} seconds. Still climbing, wait a moment.`,
  pge: 'Prostaglandin is off.',
  nirs: 'Leg pressure 24 mean, NIRS down to 58 percent and stable. Go on, but do not hang around.',
  grad: 'Right arm 70, leg 66. A gradient of 4: that is a good repair.',
  protamina: 'Three and a half milligrams going in slowly. Pressure is steady.',
  gonfia: 'Lung is up, pink all over. Saturation 99.',
  conta: 'Sponges, needles, loops and clamps are all accounted for.',
};

const TRAY = [
  ['bisturi', 'bovie', 'divtor', 'spatola', 'forbici', 'pinza', 'aspira'],
  ['laccio', 'pinza', 'forbici', 'bovie', 'aspira'],
  ['seta', 'vclamp', 'forbici', 'pinza', 'laccio', 'aspira'],
  ['forbici', 'pinza', 'p70', 'p60', 'seta', 'aspira'],
  ['siringa', 'vclamp', 'p70', 'pinza', 'aspira'],
  ['bovie', 'p60', 'drenaggio', 'seta', 'p50', 'p40', 'aspira'],
];

const VIEWS = [['coa', 'Field'], ['coa_iso', 'Coarctation'], ['coa_arch', 'Arch'], ['coa_desc', 'Descending aorta'], ['coa_all', 'Patient'], ['coa_skin', 'Chest']];

export const COARCTATION = {
  id: 'coarctation',
  code: 'CASE 05',
  title: 'Neonatal Coarctation Repair',
  shortTitle: 'Neonatal Coarctation Repair',
  aka: 'Extended End-to-End & Subclavian Flap',
  specialty: 'Pediatric Surgery',
  region: 'chestped',
  estTime: '10–15 min',
  lead: 'A 12-day-old baby with a tight narrowing of the aorta just past the ductus. Through the left side of the chest, free the arch, spare the nerves, clamp for as short as you can, and give the aorta its full width back.',
  intro: 'Twelve days old, 3.5 kilos, on prostaglandin. Right arm pressure 82, leg 40. Lying on the right side, ready for you.',
  techniques: [
    { id: 'eeea', label: 'Extended end-to-end', short: 'extended end-to-end', desc: 'The narrow segment is removed and the descending aorta is sewn under the arch. The most common choice today.' },
    { id: 'flap', label: 'Subclavian flap', short: 'subclavian flap', desc: 'The left subclavian artery is opened and folded down as a living patch. No circular suture, but the arm loses its main artery.' },
  ],
  clockMode: 'clamp',
  clock: { from: 'clamp_p', to: 'un_p', wait: 'Aortic clamp time', run: 'Aortic clamp time', end: 'Total clamp time', full: 40, hot: 25 },
  clockMetricLabel: 'Aortic clamp time',
  hasBench: false, hasPFO: false, coolTemp: 34.5, actTarget: 200, heparinAct: 232, bloodK: .1,
  finishId: 'pelle',
  exposed: 'pleura',
  chan: { label: 'Leg', kind: 'leg' },
  // parametri vitali di un neonato di 3,5 kg
  vit: {
    hr: 148, map: 54, amp: .62, cvp: 5, temp: 35.6, spo2: 97, leg: 32,
    at(D, on) {
      const cl = D('clamp_p') && !D('un_p') || D('cr_gr_clamp') && !D('cr_gr_un'), ok = D('un_p');
      const v = { hr: 148, map: cl ? 66 : 54, leg: cl ? 24 : ok ? 52 : D('dotto') ? 27 : 32, spo2: D('polmone') && !D('gonfia') ? 95 : 99, temp: D('temp') ? 34.5 : 35.8 };
      if (on('coa_leak')) Object.assign(v, { hr: 168, map: D('cr_co_press') ? 40 : 46, leg: 36 });
      if (on('coa_grad') && !cl) Object.assign(v, D('cr_gr_un') ? { map: 54, leg: 50 } : { map: 64, leg: 30 });
      if (on('coa_bp')) Object.assign(v, D('cr_bp') ? { map: 56, leg: 53 } : { map: 88, leg: 82, hr: 164 });
      return v;
    },
  },
  homeCam: D => (D('retr') && !D('conta') ? 'coa' : 'coa_skin'),
  viewsOpen: D => D('retr') && !D('coste'),
  gloves: [['retr', .10], ['pleura', .16], ['taglio_d', .28], ['apri', .28]],
  CUES: {
    dotto: ['Anesthesia', 'Leg pressure dropped to 27. The ductus was helping: let us get the clamps on.'],
    taglio_p: ['First assistant', 'There it is. You could not get a pin through that.'],
    gira: ['First assistant', 'The flap reaches past the narrowing with room to spare.'],
    un_p: ['Anesthesia', 'I can feel a foot pulse.'],
  },
  SRC, PHASES, FAIL, ACTIONS, ORDERS, SAY, TRAY, VIEWS,
  sutureKeys: ['join', 'leaf'],
  initFromPhase(st, phase) { st.isch = phase <= 2 ? 0 : phase === 3 ? 2 : 17; st.perf = 0; st.vent = 1; st.flow = 0; st.crank = 0; },
  perfNeed() { return 0; },
  scoreTime(st) { return Math.max(0, Math.min(1, 1 - Math.max(0, st.isch - 20) / 25)); },
  endTitles: ['Excellent repair', 'Successful repair', 'Successful, with complications', 'Alive. Barely.'],
  shareVerb: from => `Opus Med — Neonatal coarctation: I ${from ? 'finished' : 'performed'} an aortic coarctation repair on a 3.5 kg newborn.`,
};
