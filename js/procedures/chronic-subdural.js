// Case 07: Burr hole drainage of a chronic subdural hematoma.
// Two techniques: 'power' = perforator with automatic clutch, 'hand' = Hudson brace.
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, ...o });

const SRC = {
  KAR: { n: 'Kareem & Adams, Chronic subdural hematoma, burr hole technique, F1000Research 2018', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5974591/' },
  VUM: { n: 'Davis & Barutwanayo, Burrhole Craniotomy, Vanderbilt Global Surgical Atlas 2022', u: 'https://www.vumc.org/global-surgical-atlas/sites/default/files/public_files/PDF/Burrhole%20craniotomy%20(Complete).pdf' },
  MER: { n: 'Mersha et al., Chronic subdural hematoma drained through a hand-drilled burr hole, Ethiop J Health Sci 2020', u: 'https://doi.org/10.4314/ejhs.v30i1.13' },
  WIL: { n: 'Wilson et al., Emergency burr holes: “How to do it”, Scand J Trauma Resusc Emerg Med 2012', u: 'https://doi.org/10.1186/1757-7241-20-24' },
  HIR: { n: 'Hirata et al., Burr hole planning and artery injury, Asian J Neurosurg 2026', u: 'https://doi.org/10.1055/s-0046-1815952' },
  MOR: { n: 'Mori & Maeda, 500 consecutive chronic subdural hematomas, Neurol Med Chir 2001', u: 'https://doi.org/10.2176/nmc.41.371' },
  OHM: { n: 'Ohmura et al., Cranial perforators compared, Neurosurg Pract 2025', u: 'https://doi.org/10.1227/neuprac.0000000000000155' },
  MUR: { n: 'Murai et al., The “bone pad” left by automatic perforators, Oper Neurosurg 2017', u: 'https://doi.org/10.1093/ons/opw043' },
  VOG: { n: 'Vogel et al., Plunging with cranial perforators, J Neurosurg 2011', u: 'https://doi.org/10.3171/2011.3.jns101310' },
  STA: { n: 'Staartjes et al., Burr hole drainage of chronic subdural hematoma, Neurosurgery 2024', u: 'https://doi.org/10.1227/neu.0000000000002849' },
  RUS: { n: 'Rusconi et al., Bleeding inside the brain after burr hole drainage, J Korean Neurosurg Soc 2015', u: 'https://doi.org/10.3340/jkns.2015.57.5.379' },
  BAR: { n: 'Bartley et al., Irrigation at body or room temperature, randomized trial, JAMA Neurol 2023', u: 'https://doi.org/10.1001/jamaneurol.2022.4133' },
  UNT: { n: 'Unterhofer et al., Opening the internal membrane, randomized trial, World Neurosurg 2016', u: 'https://doi.org/10.1016/j.wneu.2016.04.081' },
  SAN: { n: 'Santarius et al., Drain or no drain after burr holes, randomized trial, Lancet 2009', u: 'https://doi.org/10.1016/S0140-6736(09)61115-6' },
  MAJ: { n: 'Májovský et al., Burr hole drainage under local anesthesia, J Neurosci Rural Pract 2019', u: 'https://doi.org/10.4103/jnrp.jnrp_167_18' },
  ABF: { n: 'Abdelfatah, Two large burr holes for chronic subdural hematoma, Asian J Neurosurg 2019', u: 'https://doi.org/10.4103/ajns.AJNS_321_17' },
  KAY: { n: 'Kayaci et al., Two burr hole techniques compared, Neurol Med Chir 2014', u: 'https://doi.org/10.2176/nmc.oa.2013-0147' },
  CHN: { n: 'Chen et al., Mini-craniotomy for chronic subdural hematoma, Front Neurol 2021', u: 'https://doi.org/10.3389/fneur.2021.660885' },
  CHE: { n: 'Chen et al., Burr hole drainage and irrigation methods, Medicine 2020', u: 'https://doi.org/10.1097/md.0000000000020291' },
  ABD: { n: 'Abdelhady et al., Anesthesia for chronic subdural hematoma, Neurosurg Rev 2024', u: 'https://doi.org/10.1007/s10143-024-02420-1' },
  SHA: { n: 'Shaikh et al., Tension pneumocephalus after burr hole drainage, Surg Neurol Int 2010', u: 'https://doi.org/10.4103/2152-7806.65185' },
  AES: { n: 'Glauser et al., Treatment of convulsive status epilepticus, American Epilepsy Society guideline 2016', u: 'https://doi.org/10.5698/1535-7597-16.1.48' },
  OMS: { n: 'WHO, Surgical Safety Checklist', u: 'https://www.who.int/teams/integrated-health-services/patient-safety/research/safe-surgery' },
};

const PHASES = ['Before the incision', 'Scalp', 'Burr hole', 'Dura and hematoma', 'Washout and drain', 'Closure'];

const FAIL = {
  dietro: { sev: 1, t: 'Start from the marked point', m: 'Begin at the marked end of the line.' },
  strappo: { sev: 1, t: 'Stitch tore through', m: 'You pulled too hard.' },
  dose: { sev: 1, t: 'Wrong choice', m: 'That is not what this patient needs now.' },
  side: { sev: 3, out: 1, t: 'Side not checked', m: 'You cut without confirming the side on the scan. Opening the wrong side of the head is an error that can never be undone.' },
  pain: { sev: 1, t: 'The patient felt it', m: 'He is awake under light sedation. Numb the scalp before you cut.' },
  scalp: { sev: 2, t: 'Scalp still bleeding', m: 'Arterial branches are still pumping. That blood runs down the hole and collects under the dura.', bl: 60 },
  peri: { sev: 1, t: 'Periosteum in the way', m: 'The bit would grab and wind up the periosteum. Scrape the bone bare first.' },
  burn: { sev: 1, t: 'Bone overheated', m: 'You drilled dry. Have the nurse drip saline on the bit.' },
  oblique: { sev: 2, t: 'Drill tilted', m: 'The bit leaned to one side and reached the dura there first. Keep it square to the skull.', bl: 25 },
  plunge: { sev: 2, t: 'The drill went through', m: 'You kept turning after the inner table gave way, and the tip cut the dura and the cortex below. Stop as soon as the feel changes.', bl: 60 },
  rim: { sev: 1, t: 'Bone still in the way', m: 'A thin plate of bone still covers the dura. Lift it out first.' },
  dural: { sev: 2, t: 'Dural artery cut', m: 'You cut across a live branch of the middle meningeal artery. It now bleeds into the space you are trying to empty.', bl: 80 },
  rapid: { sev: 2, t: 'Emptied too fast', m: 'Strong suction dropped the pressure all at once. Sudden decompression has been linked to fresh bleeding inside the brain.', bl: 40 },
  cold: { sev: 1, t: 'Saline too cold', m: 'In a randomized trial, washing at room temperature led to more than twice as many recurrences as washing at 37 °C.' },
  hot: { sev: 2, t: 'Saline too hot', m: 'That can burn the cortex. Use body temperature.' },
  air: { sev: 2, t: 'Air trapped in the head', m: 'You closed over a cavity full of air. Fill it with saline until the last bubble is out.' },
  nodrain: { sev: 2, t: 'No drain', m: 'Without a drain, 24% of the hematomas came back. With one, 9%.' },
  conta: { sev: 1, t: 'Count missed', m: 'Count sponges and instruments before you close.' },
};

const P = 'tech:power', H = 'tech:hand';
const ACTIONS = [
  // ---- Phase 0
  R('tac', 0, 'Nurse', 'scan', { t: 'Check the scan and the side', how: 'Ask for the CT on the screen, and the side out loud.', why: 'The hematoma is on the left. The scan also shows where it is thickest, and where the arteries run.', src: 'OMS', src2: 'HIR', min: 2 }),
  R('antib', 0, 'Anesthesia', 'antib', { t: 'Antibiotic before the cut', how: 'One dose into the vein.', why: 'A single dose is given at the time of the incision.', src: 'KAR', src2: 'MER', min: 1 }),
  R('seda', 0, 'Anesthesia', 'sedation', { t: 'Light sedation', how: 'Ask for light sedation. He keeps breathing on his own.', why: 'In pooled studies, local anesthesia with sedation brought fewer complications than general anesthesia.', src: 'ABD', min: 4 }),
  { id: 'locale', ph: 0, type: 'place', tool: ['aneste'], pts: 'infiltra', tol: .8, req: ['tac', 'seda'], t: 'Numb the scalp', how: 'Local anesthetic. Three points along the incision, one where the drain will come out.', why: 'With epinephrine in the mix, the scalp also bleeds less.', src: 'KAR', src2: 'VUM', cam: 'hd_skin', min: 3 },

  // ---- Phase 1
  { id: 'cute', ph: 1, type: 'trace', tool: ['bisturi'], path: 'cut', tol: .7, req: [['tac', 'side'], ['locale', 'pain'], 'antib'], t: 'Incise the scalp', how: 'Scalpel. A straight 5 cm cut, down to the bone in one pass.', why: 'It sits over the thickest part of the hematoma, at the highest point of the head.', src: 'KAR', src2: 'WIL', cam: 'hd_skin', min: 1 },
  { id: 'sta', ph: 1, type: 'place', tool: ['bipolare'], pts: 'sta', tol: .6, req: ['cute'], t: 'Stop the scalp arteries', how: 'Bipolar forceps. Three small branches of the superficial temporal artery are pumping.', why: 'Its branches were injured in 21% of planned burr holes and in 42% of unplanned ones.', src: 'HIR', cam: 'hd', min: 3 },
  { id: 'bordi', ph: 1, type: 'trace', tool: ['bipolare', 'bovie'], path: 'bordi', tol: .7, req: ['sta'], t: 'Dry the skin edges', how: 'Bipolar forceps. Down one edge, then back along the other.', why: 'If only the retractor holds the bleeding back, it starts again at closure and tracks down the hole.', src: 'KAR', src2: 'VUM', cam: 'hd', min: 3 },
  { id: 'retr', ph: 1, type: 'place', tool: ['weit'], pts: 'retr', tol: 1.2, req: [['sta', 'scalp']], t: 'Open the wound', how: 'Self-retainer between the two edges.', why: 'It holds the scalp apart and leaves both hands free.', src: 'VUM', src2: 'WIL', cam: 'hd', min: 1 },
  { id: 'periostio', ph: 1, type: 'trace', tool: ['spatola'], path: 'perio', tol: .8, req: ['retr'], t: 'Scrape the bone bare', how: 'Elevator. Push the periosteum to the sides, all the way across.', why: 'The bit needs clean bone to bite on.', src: 'WIL', src2: 'KAR', cam: 'hd', min: 2 },

  // ---- Phase 2
  R('irriga', 2, 'Nurse', 'drip', { req: ['periostio'], t: 'Saline on the drill', how: 'Ask the nurse to drip saline on the bit the whole time.', why: 'It cools the bone and washes the dust away.', src: 'VUM', src2: 'WIL', min: 1 }),
  { id: 'fora', ph: 2, type: 'drill', tool: ['perfora'], pts: 'foro', tol: .62, rate: .15, req: [['periostio', 'peri'], ['bordi', 'scalp'], ['irriga', 'burn']], t: 'Drill the burr hole', how: 'Power perforator, 14 mm. Hold it square to the skull, press, and do not stop until the clutch lets go.', why: 'The clutch disengages by itself when the tip loses resistance. Tilted, it can reach the dura on one side.', src: 'WIL', src2: 'OHM', cam: 'hd_drill', min: 2,
    alt: { hand: { tool: ['trapano'], hand: 1, rate: .17, cam: 'hd_brace', how: 'Hudson brace. Turn in short bursts and check between them. Stop when the turning stops feeling smooth.', why: 'There is no clutch. When the inner table opens, the blade catches on its edge: that is the signal to stop.', src: 'VUM', src2: 'MER', min: 6 } } },
  { id: 'lamina', ph: 2, type: 'place', tool: ['uncino', 'curette'], pts: 'lamina', tol: .5, req: ['fora'], t: 'Lift out the last thin bone', how: 'Blunt hook. Free the thin plate at the bottom, at three points around the rim.', why: 'The perforator leaves a round pad of bone just above the dura.', src: 'WIL', src2: 'MUR', cam: 'hd_deep', min: 2,
    alt: { hand: { tool: ['kerr', 'curette'], t: 'Widen the base of the hole', how: 'Kerrison rongeur. Three bites around the rim, until the opening is 12 to 14 mm wide.', why: 'A hand drill cuts deeper in the center: the hole is wide at the top and small at the bottom.', src: 'VUM', src2: undefined } } },
  { id: 'cera', ph: 2, type: 'place', tool: ['osscera'], pts: 'cera', tol: .55, req: ['fora'], t: 'Wax the bone edge', how: 'Bone wax, pressed into the spongy layer at three points.', why: 'The middle layer of the skull is full of small veins. Wax plugs them.', src: 'VUM', src2: 'STA', cam: 'hd_deep', min: 1 },

  // ---- Phase 3
  { id: 'arteria', ph: 3, type: 'place', tool: ['bipolare'], pts: 'mma', tol: .45, req: [['lamina', 'rim'], ['cera', 'scalp']], t: 'Seal the dural artery', how: 'Bipolar forceps, low power. Two points on the branch that crosses the hole.', why: 'Branches of the middle meningeal artery were injured in 36% of planned burr holes. Seal it before you cut.', src: 'HIR', src2: 'KAR', cam: 'hd_deep', min: 2 },
  { id: 'dura', ph: 3, type: 'trace', tool: ['lama', 'bisturi'], path: 'croce', tol: .32, spd: .85, req: [['arteria', 'dural']],
    deep: { gap: 12, rate: .62, also: 'membrana',
      only: ['First assistant', 'Only the dura. The membrane under it is still closed.'],
      both: ['First assistant', 'The membrane opened with the dura. That is fine here: old blood lies behind it, not brain.'] },
    t: 'Open the dura in a cross', how: 'Fresh blade. Short strokes: press until you are through the dura, move, and lift before the gauge turns red.', why: 'The dura is thick: outer layer first, then the inner. Stop there and the membrane below stays whole. Cut deeper and both open at once, which is also a published way to do it.', src: 'VUM', src2: 'ABF', cam: 'hd_deep', min: 2 },
  { id: 'lembi', ph: 3, type: 'place', tool: ['bipolare'], pts: 'lembi', tol: .4, req: ['dura'], t: 'Shrink the dural flaps', how: 'Bipolar forceps on each of the four corners.', why: 'They curl back to the edge of the bone and stay open, and they stop bleeding.', src: 'KAR', src2: 'ABF', cam: 'hd_deep', min: 2 },
  { id: 'membrana', ph: 3, type: 'place', tool: ['lama', 'uncino', 'bisturi'], pts: 'membrana', tol: .45, req: ['lembi'], t: 'Open the outer membrane', how: 'Fresh blade. One small opening in the brownish membrane below the dura.', why: 'It is the wall of the hematoma. Open what you see, and do not chase it under the bone.', src: 'KAY', src2: 'CHN', cam: 'hd_deep', min: 1 },
  R('lento', 3, 'Nurse', 'suction', { req: ['membrana', 'lembi'], opt: [['Low suction, beside the hole', 1], ['High suction, into the hole', 0]], badKey: 'rapid', t: 'Let the old blood out slowly', how: 'Tell the nurse how to set the suction.', why: 'It comes out by itself, under pressure. Bleeding inside the brain has been reported after emptying it too quickly.', src: 'RUS', src2: 'VUM', bad: 'Strong suction empties it all at once, and it can pull on the cortex. Keep it low, beside the hole.', min: 3 }),

  // ---- Phase 4
  R('caldo', 4, 'Nurse', 'saline', { req: ['lento'], opt: [['22 °C', 0], ['37 °C', 1], ['50 °C', 0, 'hot']], badKey: 'cold', t: 'Choose the saline temperature', how: 'Tell the nurse how warm the irrigation should be.', why: 'Hematomas that came back and needed surgery: 6% at 37 °C, 14% at 22 °C.', src: 'BAR', bad: 'Body temperature. Colder saline was followed by more recurrences, and hotter saline can injure the brain.', min: 1 }),
  { id: 'lava', ph: 4, type: 'place', tool: ['fisio'], pts: 'lava', tol: .5, req: ['caldo'], t: 'Wash until it runs clear', how: 'Warm saline through a soft catheter. Front, back, up and down. Never force it.', why: 'Leave the inner membrane alone: opening it did not lower the recurrence rate in a randomized trial.', src: 'KAR', src2: 'UNT', cam: 'hd_deep', min: 8 },
  { id: 'dren', ph: 4, type: 'place', tool: ['drensub'], pts: 'dren', tol: .7, req: ['lava'], t: 'Place the drain', how: 'Soft drain. In through its own small cut, at least 5 cm away, then down into the cavity.', why: 'In a randomized trial, 9% came back with a drain and 24% without one.', src: 'SAN', src2: 'KAR', cam: 'hd_drain', min: 4 },
  { id: 'aria', ph: 4, type: 'place', tool: ['fisio'], pts: 'colma', tol: .6, req: ['lava', ['dren', 'nodrain']], t: 'Fill the cavity, push the air out', how: 'Warm saline into the hole until it brims over and no more bubbles rise.', why: 'Replacing the hematoma with saline keeps air from being trapped inside the head.', src: 'MOR', src2: 'MAJ', cam: 'hd_deep', min: 2 },
  { id: 'spugna', ph: 4, type: 'place', tool: ['gelat'], pts: 'spugna', tol: .7, req: [['aria', 'air']], t: 'Plug the hole', how: 'Gelatin sponge, laid into the burr hole.', why: 'It fills the gap in the bone while the wound heals.', src: 'CHE', cam: 'hd_burr', min: 1 },

  // ---- Phase 5
  R('conta', 5, 'Nurse', 'count', { req: ['spugna'], t: 'Sponge & instrument count', how: 'Before anything is closed.', why: 'It is part of the WHO checklist.', src: 'OMS', min: 1 }),
  { id: 'galea', ph: 5, type: 'trace', tool: ['p30'], path: 'cut', tol: .8, req: [['spugna', 'air'], ['conta', 'conta']], t: 'Close the galea', how: '3-0 suture, from one end to the other. In real life the thread is absorbable.', why: 'Watch every pass of the needle, so that no stitch catches the drain.', src: 'VUM', src2: 'KAR', cam: 'hd', min: 3 },
  { id: 'pelle', ph: 5, type: 'trace', tool: ['seta'], path: 'cut', tol: .8, req: ['galea'], t: 'Close the skin', how: '2-0 silk, interrupted stitches.', why: 'A scalp closed in two layers does not leak.', src: 'MER', src2: 'VUM', cam: 'hd_skin', min: 3 },
];

const ORDERS = [
  ['Anesthesia', [['antib', 'Antibiotic dose'], ['sedation', 'Light sedation']]],
  ['Nurse', [['scan', 'Scan and side'], ['drip', 'Saline on the drill'], ['suction', 'Set the suction'], ['saline', 'Irrigation temperature'], ['count', 'Sponge & instrument count']]],
];

const SAY = {
  tac: 'Left side, confirmed. Two centimeters thick over the parietal bone, midline shifted eight millimeters.',
  antib: 'One gram of ceftriaxone is in.',
  seda: 'He is drowsy and breathing on his own. Saturation 98.',
  irriga: 'Saline is dripping on the bone.',
  lento: 'Suction is low, beside the hole. It keeps coming by itself.',
  caldo: 'Thirty-seven degrees, straight from the warmer.',
  conta: 'Everything is accounted for.',
};

const VIEWS = [['hd', 'Field', 'hd_drill'], ['hd_burr', 'Burr hole', 'hd_deep'], ['hd_all', 'Patient'], ['hd_skin', 'Scalp', 'hd_drain']];
const V_HAND = VIEWS.map(v => (v[0] === 'hd' ? ['hd', 'Field', 'hd_brace'] : v));
const T_POWER = [['aneste'], ['bisturi', 'bipolare', 'weit', 'spatola', 'aspira'], ['perfora', 'uncino', 'curette', 'osscera', 'aspira'], ['bipolare', 'lama', 'uncino', 'aspira'], ['fisio', 'drensub', 'gelat', 'bipolare', 'aspira'], ['p30', 'seta', 'bipolare', 'aspira']];
const T_HAND = T_POWER.map((t, i) => (i === 2 ? ['trapano', 'kerr', 'curette', 'osscera', 'aspira'] : t));

export const CHRONIC_SUBDURAL = {
  id: 'chronic-subdural',
  code: 'CASE 07',
  title: 'Chronic Subdural Hematoma',
  shortTitle: 'Chronic Subdural',
  aka: 'Burr Hole Drainage · CSDH',
  specialty: 'Neurosurgery',
  region: 'head',
  estTime: '7–10 min',
  lead: 'A fall he hardly remembers, weeks ago. Since then old blood has gathered between the skull and the brain, and it is pressing. One hole the size of a coin lets it out.',
  intro: 'Seventy-six years old. He bumped his head six weeks ago. For three days he has dragged his right leg and mixed up his words. The CT shows a dark crescent over the left side of the brain.',
  techniques: [
    { id: 'power', label: 'Power perforator', short: 'power perforator', desc: 'An electric drill with a clutch that stops by itself at the inner table. Fast, and it must be held square to the skull.', over: { TRAY: T_POWER } },
    { id: 'hand', label: 'Hand drill', short: 'hand drill', desc: 'The Hudson brace, turned by hand. No clutch: you feel the bone change and decide when to stop.', over: { TRAY: T_HAND, VIEWS: V_HAND } },
  ],
  clockMode: 'clamp',
  clock: { quiet: true, slow: true, from: 'cute', to: 'pelle', wait: 'Operating time', run: 'Operating time', end: 'Operating time', full: 70, hot: 55 },
  clockMetricLabel: 'Operating time',
  hasBench: false, hasPFO: false, coolTemp: 36.4, bloodK: .25,
  finishId: 'pelle',
  exposed: null,
  wipeOn: ['retr', 'cera', 'lembi', 'lava', 'galea', 'pelle'],   // l'assistente lava e asciuga
  chan: { label: 'CO₂', kind: 'co2' },
  // uomo di 76 anni, sedazione leggera, respiro spontaneo
  vit: {
    hr: 74, map: 98, amp: 1.1, cvp: 6, temp: 36.4, spo2: 98, co2: 38,
    at(D, on) {
      const v = { hr: 74, map: 98, spo2: 98, co2: 39, temp: 36.4 };
      if (D('membrana')) Object.assign(v, { hr: 78, map: 92 });
      if (on('cs_air')) Object.assign(v, D('cr_air_out') ? { hr: 70, map: 104 } : { hr: 46, map: 138, spo2: 93, co2: 47 });
      if (on('cs_seiz')) Object.assign(v, D('cr_sz_drug') ? { hr: 96, map: 100, spo2: 96 } : D('cr_sz_air') ? { hr: 128, map: 124, spo2: 95, co2: 46 } : { hr: 134, map: 128, spo2: 86, co2: 52 });
      if (on('cs_bleed')) Object.assign(v, { hr: 88, map: 88 });
      return v;
    },
  },
  homeCam: D => (D('galea') ? 'hd_skin' : D('fora') && !D('spugna') ? 'hd_burr' : D('cute') ? 'hd' : 'hd_skin'),
  viewsOpen: D => D('cute') && !D('pelle'),
  gloves: [['cute', .08], ['sta', .14], ['fora', .18], ['membrana', .28]],
  CUES: {
    periostio: ['First assistant', 'Clean bone. There is no suture line under us.'],
    fora: ['First assistant', 'We are at the bottom. The dura is right there.'],
    arteria: ['First assistant', 'It has turned white. No flow.'],
    membrana: ['First assistant', 'There it is. Dark as motor oil, and it was under pressure.'],
    lava: ['First assistant', 'Clear in every direction. The brain is starting to come up.'],
    dren: ['Nurse', 'Drain connected. The bag hangs below the head.'],
    aria: ['First assistant', 'No more bubbles.'],
    pelle: ['Anesthesia', 'He is awake. He just asked for his glasses, and he is moving the right leg.'],
  },
  SRC, PHASES, FAIL, ACTIONS, ORDERS, SAY, TRAY: T_POWER, VIEWS,
  sutureKeys: [],
  // come e' stata aperta la dura: i due modi sono entrambi pubblicati, quindi nessuno dei due toglie punti
  endNote: st => (st.intact ? 'You opened the dura and left the membrane under it whole.' : st.deep != null ? 'You opened the dura and the outer membrane together.' : ''),
  initFromPhase(st, phase) { st.isch = [0, 0, 10, 15, 24, 42][phase] || 0; st.foro = 1; st.perf = 0; st.vent = 1; st.flow = 0; st.crank = 0; },
  perfNeed() { return 0; },
  scoreTime(st) { return Math.max(0, Math.min(1, 1 - Math.max(0, st.isch - 55) / 35)); },
  endTitles: ['Excellent operation', 'Successful operation', 'Successful, with complications', 'Alive. Barely.'],
  shareVerb: from => `Opus Med — Chronic Subdural Hematoma: I ${from ? 'finished' : 'performed'} a burr hole drainage on a 76-year-old man.`,
};
