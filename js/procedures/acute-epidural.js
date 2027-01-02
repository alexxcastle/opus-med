// Case 09: Craniotomy for an acute epidural hematoma.
// Two techniques: 'power' = perforator and powered craniotome, 'gigli' = Hudson brace and Gigli wire saw.
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, ...o });

const SRC = {
  BTS: { n: 'Bullock et al., Surgical management of acute epidural hematomas, Brain Trauma Foundation guideline, Neurosurgery 2006', u: 'https://doi.org/10.1227/01.neu.0000210363.91172.a8' },
  BTF: { n: 'Carney et al., Management of severe traumatic brain injury, Brain Trauma Foundation guideline, 4th ed., Neurosurgery 2017', u: 'https://doi.org/10.1227/neu.0000000000001432' },
  SIB: { n: 'Hawryluk et al., Management algorithm for severe brain injury (SIBICC), Intensive Care Med 2019', u: 'https://doi.org/10.1007/s00134-019-05805-9' },
  VLC: { n: 'Mbabazi & Mutiso, Lateral Craniotomy, Vanderbilt Global Surgical Atlas', u: 'https://www.vumc.org/global-surgical-atlas/sites/default/files/public_files/PDF/Lateral%20Craniotomy%201-3.pdf' },
  JTS: { n: 'Joint Trauma System, Emergency cranial procedures by non-neurosurgeons, guideline CPG 68, 2025', u: 'https://jts.health.mil/assets/docs/cpgs/Emergency_Cranial_Procedures_by_Non-neurosurgeons_10_June_2025_ID68_v1.2.pdf' },
  BIS: { n: 'Bisen et al., Decompressive craniectomy in patients with extradural hematoma, a review, Cureus 2023', u: 'https://doi.org/10.7759/cureus.33790' },
  MAR: { n: 'Marchesini et al., 85 operated epidural hematomas, Brain Spine 2026', u: 'https://doi.org/10.1016/j.bas.2026.105963' },
  ZHA: { n: 'Zhang et al., Craniotomy or embolization with drainage for epidural hematoma, Front Neurol 2025', u: 'https://doi.org/10.3389/fneur.2025.1502408' },
  HUA: { n: 'Huang et al., Hyperperfusion injury after evacuation of an epidural hematoma with herniation, Front Neurol 2023', u: 'https://doi.org/10.3389/fneur.2023.1141395' },
  CAI: { n: 'Cai et al., Window or large flap for epidural hematoma with herniation, Front Neurol 2026', u: 'https://doi.org/10.3389/fneur.2026.1960946' },
  KRI: { n: 'Krishna et al., Power drill or Hudson brace and Gigli saw for craniotomy, Surg Neurol Int 2022', u: 'https://doi.org/10.25259/SNI_674_2022' },
  ENG: { n: 'Engelhardt et al., Accidental dural tears during craniotomy in 100 patients, Zentralbl Neurochir 2005', u: 'https://doi.org/10.1055/s-2005-836476' },
  WAN: { n: 'Wang et al., Cerebral infarction after epidural hematoma with herniation, J Neurotrauma 2014', u: 'https://doi.org/10.1089/neu.2013.3142' },
  ADE: { n: 'Adegboye et al., Diathermy or scalpel for the craniotomy scalp incision, randomized study, Asian J Neurosurg 2026', u: 'https://doi.org/10.1055/s-0045-1812304' },
  PRZ: { n: 'Przepiorka et al., Dural tenting sutures, randomized trial, Neurosurgery 2025', u: 'https://doi.org/10.1227/neu.0000000000003480' },
  HOU: { n: 'Houten et al., Dural tear with a footplate craniotome, Cureus 2021', u: 'https://doi.org/10.7759/cureus.14893' },
  GUP: { n: 'Gupta et al., Regional variation in skull thickness, Cureus 2025', u: 'https://doi.org/10.7759/cureus.98489' },
  ZEW: { n: 'Zewdu et al., Low blood pressure during surgery for head injury, BMC Anesthesiol 2024', u: 'https://doi.org/10.1186/s12871-024-02511-y' },
  KRV: { n: 'Krishnamoorthy et al., Low blood pressure and the heart in brain injury surgery, Case Rep Anesthesiol 2013', u: 'https://doi.org/10.1155/2013/482596' },
  OMS: { n: 'WHO, Surgical Safety Checklist', u: 'https://www.who.int/teams/integrated-health-services/patient-safety/research/safe-surgery' },
};

const PHASES = ['Before the incision', 'Scalp and muscle', 'Bone', 'Hematoma and artery', 'Dura and bone edge', 'Flap and closure'];

const FAIL = {
  dietro: { sev: 1, t: 'Start from the marked point', m: 'Begin at the marked stitch and follow the bone edge.' },
  strappo: { sev: 1, t: 'Stitch tore through', m: 'You pulled too hard. The dura is thin here.' },
  dose: { sev: 1, t: 'Wrong choice', m: 'That is not what this patient needs now.' },
  side: { sev: 3, out: 1, t: 'Side not checked', m: 'You cut without confirming the side on the scan. Opening the wrong side of the head is an error that can never be undone.' },
  wside: { sev: 3, out: 1, t: 'Wrong side', m: 'The clot and the wide pupil are on the left. You opened the healthy side of the head, and the clot kept growing.' },
  hyper: { sev: 2, t: 'Hyperventilated too far', m: 'The guideline does not recommend holding PaCO₂ at 25 mmHg or less.' },
  hypov: { sev: 2, t: 'CO₂ too high', m: 'The brain is already herniating. The published target when the pressure in the skull is high is 32 to 35 mmHg.' },
  osmo: { sev: 1, t: 'Wrong mannitol dose', m: 'The guideline gives 0.25 to 1 gram per kilogram.' },
  scalp: { sev: 2, t: 'Scalp still bleeding', m: 'You went on with the edges open. Scalp bleeding can be extreme: clip the edges first.', bl: 120 },
  burn: { sev: 1, t: 'Bone overheated', m: 'You drilled dry. Saline on the bit keeps the heat down.' },
  oblique: { sev: 2, t: 'Drill tilted', m: 'The bit leaned to one side and cut too deep there. Keep it square to the skull.', bl: 25 },
  plunge: { sev: 2, t: 'The drill went through', m: 'You kept turning past the inner table. A bit that does not stop by itself can plunge into the brain. Stop when the feel changes.', bl: 60 },
  stuck: { sev: 2, t: 'Dura still stuck to the bone', m: 'You cut before freeing the dura. It sticks to the inner table, and it tore.', bl: 40 },
  low: { sev: 2, t: 'Low cut too early', m: 'The lower holes are joined last. The middle meningeal artery is at risk there, and the dura tears more easily.', bl: 90 },
  snap: { sev: 1, t: 'The wire broke', m: 'Short, hurried strokes, and the wire snapped. Spread your arms as wide as you can. A new wire is ready.' },
  suckout: { sev: 2, t: 'Artery still pumping', m: 'You went on while the middle meningeal artery was still open.', bl: 110 },
  opendura: { sev: 2, t: 'Dura opened for no reason', m: 'The dura is soft and pulsing, with no blue clot behind it. A wide opening is for blood below the dura.', bl: 20 },
  ooze: { sev: 2, t: 'Edges still oozing', m: 'You went on with bleeding under the bone edge. Pack it and pull the dura up first.', bl: 60 },
  conta: { sev: 1, t: 'Count missed', m: 'Count sponges, clips and instruments before you close.' },
};

const PW = 'tech:power', GI = 'tech:gigli';
const ACTIONS = [
  // ---- Phase 0
  R('ed_scan', 0, 'Nurse', 'ed_scan', { opt: [['Open the left side', 1], ['Open the right side', 0, 'wside']], badKey: 'wside', t: 'Read the scan, confirm the side', how: 'Ask for the CT on the screen, then say the side out loud.', why: 'Lens-shaped clot, left temple: about 60 mL, 24 mm thick, midline shifted 8 mm. The guideline says operate above 30 mL, whatever the coma score.', src: 'BTS', src2: 'OMS', bad: 'Look again. The clot, the fracture and the wide pupil are all on the left.', min: 1 }),
  R('ed_ga', 0, 'Anesthesia', 'ed_co2', { opt: [['PaCO₂ 45 mmHg', 0, 'hypov'], ['PaCO₂ 32 to 35 mmHg', 1], ['PaCO₂ 25 mmHg or less', 0, 'hyper']], badKey: 'hyper', t: 'Set the ventilator', how: 'He is asleep and intubated. Tell Anesthesia which CO₂ to aim for until the clot is out.', why: 'With a pressure monitor in place, an expert panel accepts mild hyperventilation, 32 to 35. He has no monitor, but he is herniating. The guideline does not recommend 25 or less for long.', src: 'SIB', src2: 'BTF', bad: 'A little below normal, and only for a short time.', min: 1 }),
  R('ed_mann', 0, 'Anesthesia', 'ed_mann', { opt: [['Mannitol 0.1 g/kg', 0], ['Mannitol 1 g/kg', 1], ['Mannitol 3 g/kg', 0]], badKey: 'osmo', t: 'Mannitol', how: 'Choose the dose. Pressure first: it must not fall.', why: 'The guideline gives 0.25 to 1 g/kg. Without a pressure monitor, it keeps it for signs of herniation like his. A systolic pressure below 90 must be avoided.', src: 'BTF', src2: 'VLC', bad: 'The guideline range is 0.25 to 1 gram per kilogram.', min: 1 }),
  R('ed_abx', 0, 'Anesthesia', 'ed_abx', { t: 'Antibiotic', how: 'One dose into the vein before the cut.', why: 'In a randomized study of planned and emergency craniotomies, the patients had 1 gram of ceftriaxone at induction. The WHO checklist asks for it within 60 minutes.', src: 'ADE', src2: 'OMS', min: 1 }),
  R('ed_pos', 0, 'Nurse', 'ed_pos', { req: ['ed_scan'], t: 'Position the head', how: 'Roll under the left shoulder, head turned to the right, a little higher than the chest.', why: 'A raised head lowers the pressure in the veins and the blood loss. Nothing may squeeze the neck.', src: 'VLC', src2: 'JTS', min: 2 }),
  { id: 'ed_infil', ph: 0, type: 'place', tool: ['aneste'], pts: 'infil', tol: .9, req: ['ed_scan', 'ed_pos'], t: 'Infiltrate the line', how: 'Lidocaine with epinephrine 1:100,000. Five points along the mark.', why: 'The scalp bleeds a lot. Epinephrine in the line helps to keep that down.', src: 'VLC', src2: 'ADE', cam: 'ed_skin', min: 1 },

  // ---- Phase 1
  { id: 'ed_skin', ph: 1, type: 'trace', tool: ['bisturi'], path: 'inc', tol: .8, spd: 16, req: [['ed_scan', 'side'], 'ed_infil', 'ed_abx'], t: 'Cut the scalp flap', how: 'Scalpel, through skin and dermis. Start 1 cm in front of the ear, go around behind it, then forward to the hairline.', why: 'The cut stays behind the pulse of the superficial temporal artery, which feeds the flap. It stops at the zygoma, to spare the facial nerve branches.', src: 'VLC', src2: 'BIS', cam: 'ed_skin', min: 1 },
  { id: 'ed_clip', ph: 1, type: 'trace', tool: ['edclip'], path: 'inc', tol: .9, spd: 15, req: ['ed_skin'], t: 'Clip the edges', how: 'Raney clips, side by side, along both edges.', why: 'Scalp bleeding can be extreme. Clips are one of the ways the guideline gives to control it.', src: 'JTS', src2: 'VLC', cam: 'ed', min: 2 },
  { id: 'ed_deep', ph: 1, type: 'trace', tool: ['bovie'], path: 'incD', tol: .8, spd: 13, req: [['ed_clip', 'scalp']], t: 'Go down to the bone', how: 'Cautery, along the same line: galea, temporalis muscle, then the pericranium.', why: 'Cutting through every layer at once lets the whole flap come up in one piece.', src: 'VLC', src2: 'JTS', cam: 'ed', min: 2 },
  { id: 'ed_flap', ph: 1, type: 'trace', tool: ['spatola', 'bovie'], path: 'peel', tol: 1.1, spd: 12, req: ['ed_deep'], t: 'Lift the flap', how: 'Elevator, flat on the bone. Sweep from side to side and work forward, down to the zygoma.', why: 'Scalp, muscle and pericranium come up together. Splitting them takes longer, and this patient has no time.', src: 'VLC', src2: 'JTS', cam: 'ed', min: 2 },
  { id: 'ed_hook', ph: 1, type: 'place', tool: ['edhook'], pts: 'hook', tol: 1.3, req: ['ed_flap'], t: 'Hook the flap back', how: 'Three elastic hooks on its edge, clipped to the drape.', why: 'It stays out of the way, and the fracture is in plain view.', src: 'VLC', src2: 'JTS', cam: 'ed_flap', min: 1 },

  // ---- Phase 2
  R('ed_water', 2, 'Nurse', 'ed_drip', { req: ['ed_hook'], t: 'Saline on the bone', how: 'Ask the nurse to drip saline on the bit the whole time.', why: 'It keeps the bone from heating up.', src: 'VLC', min: .5 }),
  { id: 'ed_h_inf', ph: 2, type: 'drill', tool: ['perfora'], pts: 'h_inf', tol: .66, rate: .24, req: [['ed_clip', 'scalp'], ['ed_water', 'burn']], t: 'First hole: low temporal', how: 'Power perforator, low on the temporal bone. Square to the skull. It stops by itself at the inner table.', why: 'The clot is right under it. The sooner there is a hole, the sooner the pressure starts to fall.', src: 'VLC', src2: 'BIS', cam: 'ed_drill', min: 1,
    alt: { gigli: { tool: ['trapano'], hand: 1, rate: .24, cam: 'ed_brace', how: 'Hudson brace, low on the temporal bone. This bit does not stop by itself: stop as soon as the feel changes.', min: 2 } } },
  { id: 'ed_h_pte', ph: 2, type: 'drill', tool: ['perfora'], pts: 'h_pte', tol: .66, rate: .24, req: ['ed_h_inf', ['ed_water', 'burn']], t: 'Second hole: pterion', how: 'Same drill, at the front corner of the flap.', why: 'The pterion is one of the three or four places where the atlas drills this flap.', src: 'VLC', cam: 'ed_drill', min: 1,
    alt: { gigli: { tool: ['trapano'], hand: 1, rate: .24, cam: 'ed_brace', how: 'Hudson brace, at the front corner of the flap.', min: 1 } } },
  { id: 'ed_h_fro', ph: 2, type: 'drill', tool: ['trapano'], hand: 1, pts: 'h_fro', tol: .66, rate: .24, iff: GI, req: ['ed_h_pte'], t: 'Third hole: posterior frontal', how: 'Hudson brace, up toward the top of the head.', why: 'The wire saws straight from one hole to the next, so this flap gets four holes.', src: 'VLC', cam: 'ed_brace', min: 1 },
  { id: 'ed_h_sup', ph: 2, type: 'drill', tool: ['perfora'], pts: 'h_sup', tol: .66, rate: .24, req: ['ed_h_pte', 'ed_h_fro', ['ed_water', 'burn']], t: 'Third hole: high temporal', how: 'Same drill, above and behind the ear.', why: 'Three or four holes are enough for this flap. The skull is thinnest at the front of the temple and gets thicker toward the back.', src: 'VLC', src2: 'GUP', cam: 'ed_drill', min: 1,
    alt: { gigli: { tool: ['trapano'], hand: 1, rate: .24, cam: 'ed_brace', t: 'Fourth hole: high temporal', how: 'Hudson brace, above and behind the ear. The bone is thicker here.', min: 1 } } },
  { id: 'ed_free', ph: 2, type: 'place', tool: ['eddiss', 'spatola'], pts: 'holes', tol: .7, req: ['ed_h_sup'], t: 'Free the dura from the bone', how: 'Penfield dissector. Into each hole, all the way around, flat against the inner table.', why: 'The dura sticks to the bone. In 100 craniotomies of every kind, most for lesions inside the brain, there were 30 tears, and 26 lay under the edge.', src: 'VLC', src2: 'ENG', cam: 'ed_bone', min: 1 },
  // craniotomo
  { id: 'ed_k1', ph: 2, type: 'trace', tool: ['edcran'], path: 'k0', tol: .46, spd: 2.6, iff: PW, req: [['ed_free', 'stuck'], ['ed_water', 'burn']], t: 'Cut the bone: front and top', how: 'Craniotome, footplate under the bone. From the pterion, around the top, to the high temporal hole.', why: 'The footplate is a guard between the bit and the dura. In 13 craniotomies with each tool, for mixed causes, this took 22.8 minutes against 24.4 by hand.', src: 'HOU', src2: 'KRI', cam: 'ed_bone', min: 2 },
  { id: 'ed_k2', ph: 2, type: 'trace', tool: ['edcran'], path: 'k1', tol: .46, spd: 2.6, iff: PW, req: ['ed_k1'], t: 'Cut the bone: back', how: 'Craniotome. From the high temporal hole down to the first one.', why: 'Keep the cold saline running: too much heat harms the bone.', src: 'VLC', cam: 'ed_bone', min: 1 },
  { id: 'ed_k3', ph: 2, type: 'trace', tool: ['edcran'], path: 'k2', tol: .42, spd: 1.9, iff: PW, req: [['ed_k1', 'low'], ['ed_k2', 'low']], t: 'Cut the low side last', how: 'Craniotome, slowly. From the low temporal hole to the pterion.', why: 'The middle meningeal artery is most at risk here, and so is the dura. The atlas joins these two holes last.', src: 'VLC', cam: 'ed_bone', min: 1 },
  // sega a filo
  { id: 'ed_guide', ph: 2, type: 'place', tool: ['edguide'], pts: 'guide', tol: .8, iff: GI, req: [['ed_free', 'stuck']], t: 'Pass the saw guide', how: 'Poppen guide. From hole to hole, flat under the bone, pulling the wire behind it. Three sides.', why: 'It carries the wire from one hole to the next. The dura has to be free around each hole first.', src: 'VLC', src2: 'JTS', cam: 'ed_bone', min: 1.5 },
  { id: 'ed_saw', ph: 2, type: 'stroke', tool: ['edgigli'], pts: 'saw', tol: .9, rate: .030, vmax: 16, iff: GI, req: ['ed_guide', ['ed_water', 'burn']], t: 'Saw the three upper sides', how: 'Gigli saw. Hold, and move to and fro along each side, in long strokes.', why: 'Arms as wide as you can, or the wire breaks. Pulling toward you slants the cut, and a slanted edge makes the flap easier to put back.', src: 'VLC', cam: 'ed_saw', min: 3 },
  { id: 'ed_guide2', ph: 2, type: 'place', tool: ['edguide'], pts: 'guide2', tol: .8, iff: GI, req: [['ed_saw', 'low']], t: 'Guide under the low side', how: 'Poppen guide, gently, from the low temporal hole to the pterion.', why: 'The middle meningeal artery is most at risk here, so this side comes last.', src: 'VLC', cam: 'ed_bone', min: .5 },
  { id: 'ed_saw2', ph: 2, type: 'stroke', tool: ['edgigli'], pts: 'saw2', tol: .9, rate: .030, vmax: 14, iff: GI, req: ['ed_guide2'], t: 'Saw the low side', how: 'Gigli saw. Same long strokes.', why: 'The dura tears most easily on this side. Cold saline keeps running on the bone.', src: 'VLC', cam: 'ed_saw', min: 1 },
  { id: 'ed_lift', ph: 2, type: 'place', tool: ['spatola', 'eddiss'], pts: 'lift', tol: .9, req: ['ed_k3', 'ed_saw2'], t: 'Raise the bone flap', how: 'Elevator under the edge, at three points. Go slowly.', why: 'The dura sticks to the inner table. The elevator has to peel it off while the bone comes up.', src: 'VLC', cam: 'ed_bone', min: 1 },

  // ---- Phase 3
  { id: 'ed_clot', ph: 3, type: 'place', tool: ['edsucc'], pts: 'pezzi', tol: .95, req: ['ed_lift'], t: 'Take the clot out', how: 'Suction and a fine elevator, piece by piece, always under your eyes. The thick center first, then the edges.', why: 'The center is what presses on the brain. A thin layer stuck to the dura stays: cleaning it all off makes it bleed more.', src: 'CAI', src2: 'VLC', cam: 'ed_deep', min: 3 },
  { id: 'ed_mma', ph: 3, type: 'place', tool: ['bipolare'], pts: 'mma', tol: .5, req: ['ed_clot'], t: 'Seal the middle meningeal artery', how: 'Bipolar forceps, on the two torn ends.', why: 'The source has to be found and sealed. Here the artery was torn where the fracture crosses it.', src: 'VLC', src2: 'BIS', cam: 'ed_mma', min: 1 },
  { id: 'ed_wash', ph: 3, type: 'place', tool: ['fisio'], pts: 'lava', tol: .9, req: [['ed_mma', 'suckout']], t: 'Wash and look again', how: 'Warm saline over the dura, in three places.', why: 'Wash, then look for any point that still bleeds.', src: 'VLC', src2: 'ZHA', cam: 'ed_deep', min: 1 },
  { id: 'ed_wax', ph: 3, type: 'place', tool: ['osscera'], pts: 'cera', tol: .7, req: [['ed_mma', 'suckout'], 'ed_wash'], t: 'Wax the bone', how: 'Bone wax into the fracture, at both ends, and into the spongy edge.', why: 'Wax on the fracture stops the bleeding from the broken bone.', src: 'BIS', src2: 'VLC', cam: 'ed_deep', min: 1 },
  R('ed_dura', 3, 'First assistant', 'ed_dura', { req: ['ed_wash'], opt: [['Leave it closed', 1], ['Open it wide', 0]], badKey: 'opendura', t: 'Decide about the dura', how: 'It is soft, it pulses, and nothing blue shows through. Tell your assistant what to do.', why: 'The atlas opens the dura when the blood is under it. Some teams make a tiny cut every time, to check.', src: 'VLC', src2: 'BIS', bad: 'Nothing points to blood under it. Opening it wide is for blood below the dura.', min: 1 }),

  // ---- Phase 4
  { id: 'ed_oxy', ph: 4, type: 'place', tool: ['edoxy'], pts: 'oxy', tol: .9, req: ['ed_wax', 'ed_dura'], t: 'Pack under the bone edge', how: 'Strips of oxidized cellulose, tucked between bone and dura, all around.', why: 'Bleeding from between bone and dura is hard to treat. The atlas packs the gap, then pulls the dura up against it.', src: 'VLC', cam: 'ed_deep', min: 2 },
  { id: 'ed_tack', ph: 4, type: 'suture', tool: ['edseta'], rim: 'tack', n: 8, tol: .62, req: [['ed_mma', 'suckout'], 'ed_oxy'], t: 'Tack the dura up', how: 'Eight stitches around the opening. Hold until the needle is in the white zone, then let go.', why: 'They pull the dura up and press on the space that bleeds. In planned brain surgery a trial found they can be left out, but it took only fully awake patients with normal clotting.', src: 'VLC', src2: 'PRZ', cam: 'ed_deep', min: 6 },

  // ---- Phase 5
  { id: 'ed_cen', ph: 5, type: 'place', tool: ['edseta'], pts: 'centro', tol: .8, req: [['ed_tack', 'ooze']], t: 'Stitch the center of the dura', how: 'One stitch in the middle. Its ends will go out through two small holes in the flap.', why: 'A review describes one stitch near the center, passed through holes in the middle of the flap.', src: 'BIS', cam: 'ed_deep', min: 1 },
  { id: 'ed_back', ph: 5, type: 'place', tool: ['mano'], pts: 'torna', tol: 1.8, req: ['ed_cen', ['ed_wax', 'ooze'], ['ed_oxy', 'ooze']], t: 'Put the bone back', how: 'By hand. Line it up with the burr holes, and tie the center stitch over it.', why: 'The brain is not swollen, so the bone goes back now. That was done in 80 of 85 patients in one series.', src: 'VLC', src2: 'MAR', cam: 'ed_bone', min: 2 },
  { id: 'ed_plate', ph: 5, type: 'place', tool: ['edplate'], pts: 'dischi', tol: .9, iff: PW, req: ['ed_back'], t: 'Fix the flap with plates', how: 'Titanium covers, one over each burr hole, with small screws.', why: 'Plates made for this cover the burr hole completely. The screws go in at the rim.', src: 'VLC', src2: 'ZHA', cam: 'ed_bone', min: 4 },
  { id: 'ed_tie', ph: 5, type: 'place', tool: ['edvic'], pts: 'nodi', tol: .9, iff: GI, req: ['ed_back'], t: 'Tie the flap down', how: 'Absorbable suture over the cut, once on each side.', why: 'Where there are no plates, three or four of these hold the bone in place.', src: 'VLC', cam: 'ed_bone', min: 5 },
  { id: 'ed_drain', ph: 5, type: 'place', tool: ['eddren'], pts: 'dren', tol: 1.0, req: ['ed_plate', 'ed_tie'], t: 'Place the drain', how: 'Silicone drain, under the scalp.', why: 'It empties into a suction bulb. Another team leaves it under the bone instead.', src: 'JTS', src2: 'ZHA', cam: 'ed', min: 2 },
  R('ed_count', 5, 'Nurse', 'ed_count', { req: ['ed_drain'], t: 'Sponge & instrument count', how: 'Before you close. The clips count too.', why: 'The WHO checklist asks for a complete count of instruments, sponges and needles.', src: 'OMS', min: 1 }),
  { id: 'ed_galea', ph: 5, type: 'trace', tool: ['edvic'], path: 'inc', tol: .9, spd: 12, req: [['ed_count', 'conta']], t: 'Close muscle and galea', how: '2-0 Vicryl, from end to end. The clips come off as you go.', why: 'First the temporalis fascia, then the galea.', src: 'JTS', cam: 'ed', min: 5 },
  { id: 'ed_staple', ph: 5, type: 'trace', tool: ['edstap'], path: 'inc', tol: .9, spd: 14, req: ['ed_galea'], t: 'Staple the skin', how: 'Skin stapler, along the whole cut.', why: 'A CT follows, 6 hours later in one series. There, 14 of 97 patients bled again after a craniotomy.', src: 'JTS', src2: 'ZHA', cam: 'ed_skin', min: 2 },
];

const ORDERS = [
  ['Anesthesia', [['ed_co2', 'Ventilator target'], ['ed_mann', 'Mannitol'], ['ed_abx', 'Antibiotic dose']]],
  ['Nurse', [['ed_scan', 'Scan and side'], ['ed_pos', 'Position the head'], ['ed_drip', 'Saline on the bone'], ['ed_count', 'Sponge & instrument count']]],
  ['First assistant', [['ed_dura', 'What about the dura?']]],
];

const SAY = {
  ed_scan: 'Left side, confirmed. The left pupil is wide and does not react.',
  ed_ga: 'Thirty-four, and I will let it come back up as soon as the clot is out.',
  ed_mann: 'Mannitol is running. Pressure is holding.',
  ed_abx: 'One gram of ceftriaxone is in.',
  ed_pos: 'Shoulder up, head turned to the right, neck free.',
  ed_water: 'Saline is dripping on the bone.',
  ed_dura: 'Then we leave it closed.',
  ed_count: 'Everything is accounted for, clips included.',
};

const VIEWS = [['ed', 'Field', 'ed_flap'], ['ed_bone', 'Bone', 'ed_drill'], ['ed_deep', 'Dura', 'ed_mma'], ['ed_skin', 'Scalp'], ['ed_all', 'Patient']];
const V_GIGLI = VIEWS.map(v => (v[0] === 'ed_bone' ? ['ed_bone', 'Bone', 'ed_brace'] : v[0] === 'ed_skin' ? ['ed_skin', 'Scalp', 'ed_saw'] : v));
const T_POWER = [['aneste'], ['bisturi', 'edclip', 'bovie', 'spatola', 'edhook', 'aspira'], ['perfora', 'eddiss', 'edcran', 'spatola', 'aspira'], ['edsucc', 'bipolare', 'fisio', 'osscera', 'aspira'], ['edoxy', 'edseta', 'bipolare', 'osscera', 'aspira'], ['edseta', 'mano', 'edplate', 'eddren', 'edvic', 'edstap', 'aspira']];
const T_GIGLI = T_POWER.map((t, i) => (i === 2 ? ['trapano', 'eddiss', 'edguide', 'edgigli', 'spatola', 'aspira'] : i === 5 ? t.filter(k => k !== 'edplate') : t));

export const ACUTE_EPIDURAL = {
  id: 'acute-epidural',
  code: 'CASE 09',
  title: 'Acute Epidural Hematoma',
  shortTitle: 'Acute Epidural',
  aka: 'Temporal Craniotomy · EDH',
  specialty: 'Neurosurgery',
  region: 'craniotomy',
  estTime: '9–13 min',
  lead: 'A blow to the temple. He stood up, talked, even joked about it. An hour later he could not be woken. An artery is bleeding between the skull and the brain, and the brain is running out of room.',
  badSuture: 'Uneven stitches. This may leak.',   // qui non ci sono clamp
  intro: 'Twenty-four years old, hit on the left temple by a ball. He felt fine, then the headache came, then sleep. Now he is in a coma, his left pupil is wide open and the right arm barely moves. The CT shows a lens of fresh blood under a fracture.',
  techniques: [
    { id: 'power', label: 'Powered craniotome', short: 'powered craniotome', desc: 'Three holes with a drill that stops by itself, then a motor cutter joins them. Its foot runs under the bone, and it can tear the dura.', over: { TRAY: T_POWER } },
    { id: 'gigli', label: 'Gigli wire saw', short: 'Gigli saw', desc: 'Four holes drilled by hand, then a wire pulled to and fro under the bone. No motor and no electricity: you decide when to stop.', over: { TRAY: T_GIGLI, VIEWS: V_GIGLI } },
  ],
  clockMode: 'clamp',
  clock: { quiet: true, slow: true, start: 32, from: 'ed_scan', to: 'ed_clot', wait: 'Pupil dilated for', run: 'Pupil dilated for', end: 'Pressure off after', full: 90, hot: 78 },
  clockMetricLabel: 'Pupil dilated before the clot was out',
  hasBench: false, hasPFO: false, coolTemp: 36.2, bloodK: .47,   // perdita di base 85 mL: mediana della craniotomia in Liu 2026
  finishId: 'ed_staple',
  exposed: null,
  wipeOn: ['ed_clip', 'ed_hook', 'ed_free', 'ed_lift', 'ed_mma', 'ed_wash', 'ed_wax', 'ed_oxy', 'ed_tack', 'ed_galea', 'ed_staple'],   // l'assistente lava e asciuga
  chan: { label: 'CO₂', kind: 'co2' },
  // giovane uomo in coma, intubato. Prima della decompressione: riflesso di Cushing (polso lento, pressione alta)
  vit: {
    hr: 48, map: 126, amp: 1.25, cvp: 7, temp: 36.2, spo2: 99, co2: 39,
    at(D, on) {
      const v = { hr: 48, map: 126, spo2: 99, co2: D('ed_ga') ? 34 : 39, temp: 36.2 };
      if (D('ed_mann')) Object.assign(v, { hr: 52, map: 121 });
      if (D('ed_h_inf')) Object.assign(v, { hr: 55, map: 117 });
      if (D('ed_lift')) Object.assign(v, { hr: 62, map: 108 });
      if (D('ed_clot')) Object.assign(v, { hr: 80, map: 90, co2: 36 });
      if (D('ed_back')) Object.assign(v, { hr: 76, map: 88, co2: 38 });
      if (on('ed_deter')) Object.assign(v, D('cr_ed_osm') ? { hr: 50, map: 124, co2: 33 } : D('cr_ed_vent') ? { hr: 44, map: 136, co2: 33 } : { hr: 38, map: 146 });
      if (on('ed_hypo')) Object.assign(v, D('cr_ed_press') ? { hr: 84, map: 90 } : D('cr_ed_vol') ? { hr: 104, map: 70 } : { hr: 122, map: 52 });
      if (on('ed_swell')) Object.assign(v, D('cr_ed_sw_osm') ? { hr: 76, map: 94, co2: 32 } : D('cr_ed_sw_co2') ? { hr: 66, map: 108, co2: 32 } : { hr: 64, map: 112 });
      if (on('ed_rebleed')) Object.assign(v, D('cr_ed_rb_wax') ? { hr: 84, map: 86 } : { hr: 98, map: 78 });
      return v;
    },
  },
  homeCam: D => (D('ed_count') ? 'ed' : D('ed_back') ? 'ed_bone' : D('ed_lift') ? 'ed_deep' : D('ed_hook') ? 'ed_bone' : D('ed_skin') ? 'ed' : 'ed_skin'),
  viewsOpen: D => D('ed_skin') && !D('ed_staple'),
  gloves: [['ed_skin', .10], ['ed_deep', .16], ['ed_lift', .24], ['ed_clot', .42]],
  CUES: {
    ed_infil: ['First assistant', 'The line is pale. Go.'],
    ed_deep: ['First assistant', 'That is bone, all the way around.'],
    ed_flap: ['First assistant', 'There is the fracture, right across the temple.'],
    ed_h_inf: ['First assistant', 'Dark clot in the hole. We are in the right place.'],
    ed_free: ['First assistant', 'The dissector goes around freely.'],
    ed_lift: ['First assistant', 'The bone is off. Look at that: solid clot.'],
    ed_clot: ['Anesthesia', s => `Pulse 80, pressure coming down. The pupil was wide for ${s}.`],
    ed_mma: ['First assistant', 'It has stopped. Both ends are closed.'],
    ed_oxy: ['First assistant', 'Dry under the edge.'],
    ed_tack: ['First assistant', 'The dura is up against the bone. No space left.'],
    ed_staple: ['Anesthesia', 'The left pupil is small again, and it reacts. He goes to intensive care, with another CT in a few hours.'],
  },
  SRC, PHASES, FAIL, ACTIONS, ORDERS, SAY, TRAY: T_POWER, VIEWS,
  sutureKeys: ['ed_tack'],
  endNote: st => (st.isch <= 90 ? '' : 'In 176 patients with an epidural hematoma, more than 90 minutes of herniation raised the odds of a massive brain infarct about six times.'),
  initFromPhase(st, phase) { st.isch = [32, 40, 50, 60, 66, 66][phase] || 0; st.foro = 1; st.perf = 0; st.vent = 1; st.flow = 0; st.crank = 0; },
  perfNeed() { return 0; },
  // oltre 90 minuti di erniazione il rischio di infarto sale di sei volte (Wang 2014)
  scoreTime(st) { return Math.max(0, Math.min(1, 1 - Math.max(0, st.isch - 72) / 40)); },
  endTitles: ['Excellent operation', 'Successful operation', 'Successful, with complications', 'Alive. Barely.'],
  shareVerb: from => `Opus Med — Acute Epidural Hematoma: I ${from ? 'finished' : 'performed'} an emergency craniotomy on a 24-year-old man.`,
};
