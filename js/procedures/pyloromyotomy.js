// Case 06: Pyloromyotomy for infantile hypertrophic pyloric stenosis (Ramstedt).
// Two techniques: 'open' = right upper quadrant incision, 'lap' = three-port laparoscopy.
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, ...o });

const SRC = {
  DEL: { n: 'van den Bunder et al., Preoperative targets in pyloric stenosis, Delphi study, Eur J Pediatr Surg 2020', u: 'https://doi.org/10.1055/s-0039-3401987' },
  CAC: { n: 'Caceres & Liu, Laparoscopic vs open pyloromyotomy, JSLS 2003', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3015479/' },
  COC: { n: 'Staerkle et al., Laparoscopic versus open pyloromyotomy, Cochrane Database Syst Rev 2021', u: 'https://doi.org/10.1002/14651858.CD012827.pub2' },
  MEA: { n: 'Ultrasound measurements to direct laparoscopic pyloromyotomy in infants, JSLS 2010', u: 'https://doi.org/10.4293/108680810X12924466008321' },
  STP: { n: 'St Peter et al., Open versus laparoscopic pyloromyotomy, randomized trial, Ann Surg 2006', u: 'https://doi.org/10.1097/01.sla.0000234647.03466.27' },
  HYP: { n: 'van den Bunder et al., Hypoxemia during pyloromyotomy, Eur J Pediatr Surg 2023', u: 'https://doi.org/10.1055/a-1984-9803' },
  OMS: { n: 'WHO, Surgical Safety Checklist', u: 'https://www.who.int/teams/integrated-health-services/patient-safety/research/safe-surgery' },
};

const PHASES = ['Before the incision', 'Reaching the pylorus', 'Myotomy', 'Safety checks', 'Closure'];

const FAIL = {
  dietro: { sev: 1, t: 'Start from the marked point', m: 'Begin at the marked end of the line.' },
  strappo: { sev: 2, t: 'Stitch tore through', m: 'You pulled too hard. The tissue of a five-week-old is very thin.', bl: 20 },
  dose: { sev: 1, t: 'Wrong amount', m: 'In a 3.9 kg baby every amount has to be scaled down.' },
  gas_high: { sev: 2, t: 'Pressure too high', m: 'That pressure pushes the diaphragm up and squeezes the veins. A baby this small needs 8 to 12 mmHg.' },
  lytes: { sev: 2, t: 'Operated too early', m: 'Pyloric stenosis is not a surgical emergency. With uncorrected alkalosis the baby may stop breathing after anesthesia. Check the blood tests first.' },
  aspir: { sev: 2, t: 'Aspiration', m: 'The stomach was still full of milk. Empty it before anesthesia.' },
  blind: { sev: 2, t: 'Bowel injury', m: 'The instrument ports went in before the belly was filled with gas, and the tip touched the bowel behind the wall.', bl: 30 },
  loose: { sev: 2, t: 'The pylorus slipped', m: 'You cut without holding it steady. Bring it into view and hold it first.', bl: 15 },
  duod: { sev: 2, t: 'Duodenum opened', m: 'You started the cut without looking for the prepyloric vein. The duodenum lies just past it, and its wall is paper thin.', bl: 25 },
  deep: { sev: 2, t: 'Mucosa torn', m: 'You spread a muscle that was not cut yet. Score the serosa first, then let the spreader do the work.', bl: 20 },
  test: { sev: 2, t: 'Missed perforation', m: 'You closed without the air test. A hole you do not see today is peritonitis tomorrow.' },
  half: { sev: 2, t: 'Incomplete myotomy', m: 'You did not check that the two halves move on their own. If they do not, the vomiting comes back.' },
  hemo: { sev: 1, t: 'Bleeding not checked', m: 'Look at the muscle edges before you leave.' },
  conta: { sev: 1, t: 'Count missed', m: 'Count sponges and instruments before you close.' },
};

const O = 'tech:open', L = 'tech:lap';
const ACTIONS = [
  // ---- Phase 0
  R('esami', 0, 'Anesthesia', 'labs', { t: 'Check the blood tests', how: 'Ask for pH, bicarbonate, chloride and potassium.', why: 'Days of vomiting cost the baby acid and salt. Experts agreed on: pH up to 7.45, bicarbonate below 26, chloride at least 100, potassium at least 3.5.', src: 'DEL', min: 2 }),
  R('stomaco', 0, 'Anesthesia', 'empty', { req: [['esami', 'lytes']], t: 'Empty the stomach', how: 'Ask for suction through a tube, before the baby goes to sleep.', why: 'Milk is still trapped above the narrowing. It must not reach the lungs.', src: 'STD', min: 3 }),

  // ---- Phase 1, open
  { id: 'cute', ph: 1, type: 'trace', tool: ['bisturi'], path: 'cut', tol: .7, iff: O, req: [['esami', 'lytes'], ['stomaco', 'aspir']], t: 'Incise the skin', how: 'Scalpel. A short horizontal cut in the right upper belly.', why: 'The pylorus lies right underneath. Many surgeons hide the cut around the navel instead.', src: 'STP', cam: 'pyl_skin', min: 1 },
  { id: 'muscoli', ph: 1, type: 'trace', tool: ['bovie'], path: 'cut', tol: .75, iff: O, req: ['cute'], t: 'Open the abdominal wall', how: 'Cautery. Fascia, muscle, then the peritoneum.', why: 'The liver edge sits just below. Stay shallow.', src: 'STD', cam: 'pyl_skin', min: 3 },
  { id: 'retr', ph: 1, type: 'place', tool: ['weit'], pts: 'retr', tol: 1.6, iff: O, req: ['muscoli'], t: 'Open the wound', how: 'Self-retainer, in the middle of the incision.', why: 'It leaves both hands free.', src: 'STD', cam: 'pyl_skin', min: 1 },

  // ---- Phase 1, laparoscopic
  { id: 'porto', ph: 1, type: 'place', tool: ['trocar'], pts: 'umb', tol: .9, iff: L, req: [['esami', 'lytes'], ['stomaco', 'aspir']], t: 'Camera port at the navel', how: 'Trocar, through the navel, angled gently.', why: 'The navel hides the scar, and it is the thinnest point of the wall.', src: 'CAC', cam: 'pyl_skin', min: 2 },
  R('gas', 1, 'Nurse', 'gas', { iff: L, req: ['porto'], opt: [['10 mmHg', 1], ['20 mmHg', 0], ['30 mmHg', 0]], badKey: 'gas_high', t: 'Fill the belly with CO₂', how: 'Tell the nurse the pressure. Range: 8 to 12 mmHg.', why: 'It lifts the wall off the bowel and makes room to work.', src: 'CAC', bad: 'That is an adult pressure or worse. Keep a baby between 8 and 12 mmHg.', min: 1 }),
  { id: 'porti', ph: 1, type: 'place', tool: ['trocar'], pts: 'porti', tol: .9, iff: L, req: [['gas', 'blind']], t: 'Two instrument ports', how: 'Trocar, right and left upper belly. Watch each tip come in on the screen.', why: 'One hand holds the duodenum, the other one cuts.', src: 'CAC', cam: 'pyl_skin', min: 2 },

  { id: 'presa', ph: 1, type: 'place', tool: ['pinza'], pts: 'presa', tol: 1.1, req: ['retr', 'porti'], t: 'Deliver the pylorus', how: 'Forceps. Find the firm, olive-shaped lump and lift it out of the wound.', why: 'Pull on the stomach, never on the duodenum: it tears.', src: 'STP', cam: 'pyl', min: 3,
    alt: { lap: { tool: ['lgrasp'], tol: .9, t: 'Hold the duodenum', how: 'Grasper. Take the duodenum gently, just past the pylorus.', why: 'Held still, the pylorus turns its bloodless front side toward you.', src: 'CAC', cam: 'pyl_scope' } } },

  // ---- Phase 2
  { id: 'vena', ph: 2, type: 'place', tool: ['pinza'], pts: 'vena', tol: .7, req: ['presa'], t: 'Find the prepyloric vein', how: 'Forceps. The dark vein that crosses the front of the pylorus.', why: 'It marks the border with the duodenum. The cut stops before it.', src: 'CAC', cam: 'pyl_near', min: 1, alt: { lap: { tool: ['lgrasp'], how: 'Grasper. Point at the dark vein that crosses the front of the pylorus.', cam: 'pyl_scope_near' } } },
  { id: 'incidi', ph: 2, type: 'trace', tool: ['bisturi'], path: 'mio', tol: .5, req: [['presa', 'loose'], ['vena', 'duod']], t: 'Score the pylorus', how: 'Scalpel. From just before the vein, along the olive, up onto the stomach. Serosa and the first muscle fibers only.', why: 'The cut should be at least as long as the pylorus on ultrasound, about 1.9 cm on average. Too short leaves an incomplete release.', src: 'MEA', cam: 'pyl_near', min: 1, alt: { lap: { tool: ['lknife'], how: 'Arthrotomy knife. From just before the vein, along the olive, up onto the stomach. Shallow.', cam: 'pyl_scope_near' } } },
  { id: 'apri', ph: 2, type: 'place', tool: ['aprip'], pts: 'apri', tol: .75, req: [['incidi', 'deep']], t: 'Spread the muscle', how: 'Pyloric spreader, three times along the cut. Open it slowly, until the mucosa bulges up.', why: 'The muscle splits like a ripe fruit. The mucosa underneath stays whole if you do not rush.', src: 'MEA', cam: 'pyl_near', min: 3, alt: { lap: { tool: ['lsprd'], cam: 'pyl_scope_near' } } },
  { id: 'mobile', ph: 2, type: 'place', tool: ['pinza'], pts: 'meta', tol: .75, req: ['apri'], t: 'Test the two halves', how: 'Forceps. Take one half, then the other: they should slide past each other.', why: 'If they still move together, some muscle ring is left.', src: 'STD', cam: 'pyl_near', min: 1, alt: { lap: { tool: ['lgrasp'], how: 'Grasper. Push one half, then the other: they should slide past each other.', cam: 'pyl_scope_near' } } },

  // ---- Phase 3
  R('aria', 3, 'Anesthesia', 'air', { req: ['apri', ['mobile', 'half']], opt: [['30 mL of air', 1], ['300 mL of air', 0]], t: 'Air leak test', how: 'Ask for air through the stomach tube while you watch the mucosa.', why: 'Bubbles or bile mean a hole. Found now, it is a small problem.', src: 'CAC', bad: 'A baby’s stomach would burst. About 30 mL is enough.', min: 1 }),
  { id: 'emostasi', ph: 3, type: 'place', tool: ['bovie'], pts: 'bleed', tol: .75, req: ['apri'], t: 'Check the muscle edges', how: 'Cautery, a light touch on the muscle edge only. Never on the mucosa.', why: 'Most of the oozing is venous and stops by itself once the pylorus is no longer pulled.', src: 'STD', cam: 'pyl_near', min: 1, alt: { lap: { tool: ['lhook'], how: 'Hook cautery, a light touch on the muscle edge only. Never on the mucosa.', cam: 'pyl_scope_near' } } },
  { id: 'riponi', ph: 3, type: 'place', tool: ['mano', 'pinza'], pts: 'riponi', tol: 1.3, iff: O, req: [['aria', 'test'], ['emostasi', 'hemo']], t: 'Return the pylorus', how: 'By hand. Let it slide back under the wall.', why: 'Look at it once more as it goes: the color should be pink.', src: 'STD', cam: 'pyl', min: 1 },

  // ---- Phase 4
  R('conta', 4, 'Nurse', 'count', { req: ['emostasi', 'riponi'], t: 'Sponge & instrument count', how: 'Before anything is closed.', why: 'It is part of the WHO checklist.', src: 'OMS', min: 1 }),
  R('sgonfia', 4, 'Nurse', 'desuf', { iff: L, req: [['aria', 'test'], ['emostasi', 'hemo'], ['conta', 'conta']], t: 'Let the gas out', how: 'Instruments and ports out under vision, gas off.', why: 'Omentum can slip into a port hole. Leave slowly, and look.', src: 'STD', min: 1 }),
  { id: 'fascia', ph: 4, type: 'place', tool: ['p40'], pts: 'umb', tol: 1, iff: L, req: ['sgonfia'], t: 'Close the navel', how: '4-0 Prolene. One stitch in the fascia.', why: 'In a baby even a small hole can become a hernia.', src: 'STD', cam: 'pyl_skin', min: 2 },
  { id: 'muscoli_c', ph: 4, type: 'trace', tool: ['p40'], path: 'cut', tol: .8, iff: O, req: [['aria', 'test'], ['conta', 'conta'], 'riponi'], t: 'Close the abdominal wall', how: '4-0 Prolene. One running suture through the fascia.', why: 'These babies were malnourished: the fascia needs the support.', src: 'STD', cam: 'pyl_skin', min: 4 },
  { id: 'pelle', ph: 4, type: 'trace', tool: ['p50'], path: 'cut', tol: .8, req: ['muscoli_c', 'fascia'], t: 'Close the skin', how: '5-0 Prolene. A fine intradermal suture.', why: 'Feeding can start again within hours.', src: 'STP', cam: 'pyl_skin', min: 3,
    alt: { lap: { type: 'place', path: undefined, pts: 'fori', tol: 1, how: '5-0 Prolene. One stitch for each of the three small cuts.', why: 'Pooled trials could not show with certainty that babies feed sooner than after open surgery.', src: 'COC' } } },
];

const ORDERS = [
  ['Anesthesia', [['labs', 'Blood test results'], ['empty', 'Empty the stomach'], ['air', 'Air leak test']]],
  ['Nurse', [['count', 'Sponge & instrument count']]],
];
const ORDERS_LAP = [ORDERS[0], ['Nurse', [['gas', 'CO₂ insufflation'], ['desuf', 'Gas off, ports out'], ['count', 'Sponge & instrument count']]]];

const SAY = {
  esami: 'After two days of fluids: pH 7.41, bicarbonate 25, chloride 102, potassium 4.1. Ready.',
  stomaco: 'Twenty-five milliliters of milk out, no bile. Going to sleep now.',
  gas: 'Ten millimeters of mercury, flow one liter a minute. The belly is rising.',
  aria: 'Thirty milliliters in. No bubbles, no bile. The mucosa is intact.',
  conta: 'Everything is accounted for.',
  sgonfia: 'Gas is off. The belly is soft again.',
};

const V_OPEN = [['pyl', 'Field'], ['pyl_near', 'Pylorus'], ['pyl_skin', 'Belly']];
const V_LAP = [['pyl_scope', 'Camera'], ['pyl_scope_near', 'Pylorus'], ['pyl_skin', 'Belly']];
const T_OPEN = [['bisturi', 'bovie', 'weit', 'pinza', 'aspira'], ['bisturi', 'bovie', 'weit', 'pinza', 'aspira'], ['pinza', 'bisturi', 'aprip', 'p50', 'aspira'], ['bovie', 'pinza', 'p50', 'aspira'], ['p40', 'p50', 'pinza', 'aspira']];
const T_LAP = [['trocar', 'lgrasp', 'aspira'], ['trocar', 'lgrasp', 'lknife', 'aspira'], ['lgrasp', 'lknife', 'lsprd', 'p50', 'aspira'], ['lhook', 'lgrasp', 'p50', 'aspira'], ['p40', 'p50', 'lgrasp']];

export const PYLOROMYOTOMY = {
  id: 'pyloromyotomy',
  code: 'CASE 06',
  title: 'Pyloromyotomy',
  shortTitle: 'Pyloromyotomy',
  aka: 'Ramstedt Operation · Pyloric Stenosis',
  specialty: 'Pediatric Surgery',
  region: 'pylorus',
  estTime: '5–8 min',
  lead: 'A five-week-old who vomits after every feed: the muscle at the exit of the stomach has grown too thick. Split the muscle, leave the paper-thin lining whole, and the baby can drink again tonight.',
  intro: 'Five weeks old, 3.9 kilos, vomiting for a week. Ultrasound shows a pyloric muscle 5 millimeters thick. Fluids have been running for two days.',
  techniques: [
    { id: 'open', label: 'Open', short: 'open', desc: 'A short cut in the right upper belly. The pylorus is lifted out, and you see and feel it directly.' },
    { id: 'lap', label: 'Laparoscopic', short: 'laparoscopic', desc: 'A camera at the navel and two tiny ports. Smaller scars, slightly more incomplete releases.', over: { ORDERS: ORDERS_LAP, VIEWS: V_LAP, TRAY: T_LAP, clock: { quiet: true, slow: true, from: 'porto', to: 'pelle', wait: 'Operating time', run: 'Operating time', end: 'Operating time', full: 60, hot: 45 }, homeCam: D => (D('porti') && !D('sgonfia') ? 'pyl_scope' : 'pyl_skin'), viewsOpen: D => D('porti') && !D('sgonfia') } },
  ],
  clockMode: 'clamp',
  clock: { quiet: true, slow: true, from: 'cute', to: 'pelle', wait: 'Operating time', run: 'Operating time', end: 'Operating time', full: 60, hot: 45 },
  clockMetricLabel: 'Operating time',
  hasBench: false, hasPFO: false, coolTemp: 36.5, bloodK: .05,
  finishId: 'pelle',
  exposed: null,   // gli errori della fase di accesso hanno una loro conseguenza
  wipeOn: 'presa',
  chan: { label: 'CO₂', kind: 'co2' },
  // parametri vitali di un lattante di 3,9 kg
  vit: {
    hr: 142, map: 53, amp: .66, cvp: 4, temp: 36.6, spo2: 98, co2: 38,
    at(D, on) {
      const gas = D('gas') && !D('sgonfia'), v = { hr: 142, map: 53, spo2: 99, co2: gas ? 44 : 38, temp: 36.5 };
      if (on('py_desat')) Object.assign(v, D('cr_vent') ? { spo2: 98, hr: 144 } : D('cr_ease') ? { spo2: 86, hr: 126, co2: 47 } : { spo2: 79, hr: 104, co2: 53 });
      return v;
    },
  },
  homeCam: D => (D('retr') && !D('riponi') ? 'pyl' : 'pyl_skin'),
  viewsOpen: D => D('retr') && !D('muscoli_c'),
  gloves: [['cute', .05], ['muscoli', .10], ['apri', .14]],
  CUES: {
    presa: ['First assistant', 'That is the olive. Hard as cartilage.'],
    apri: ['First assistant', 'There is the mucosa, bulging all the way along.'],
    mobile: ['First assistant', 'They slide freely. That is a complete release.'],
  },
  SRC, PHASES, FAIL, ACTIONS, ORDERS, SAY, TRAY: T_OPEN, VIEWS: V_OPEN,
  sutureKeys: [],
  initFromPhase(st, phase) { st.isch = [0, 0, 8, 14, 17][phase] || 0; st.perf = 0; st.vent = 1; st.flow = 0; st.crank = 0; },
  perfNeed() { return 0; },
  scoreTime(st) { return Math.max(0, Math.min(1, 1 - Math.max(0, st.isch - 45) / 35)); },
  endTitles: ['Excellent operation', 'Successful operation', 'Successful, with complications', 'Alive. Barely.'],
  shareVerb: from => `Opus Med — Pyloromyotomy: I ${from ? 'finished' : 'performed'} a pyloromyotomy on a five-week-old baby.`,
};
