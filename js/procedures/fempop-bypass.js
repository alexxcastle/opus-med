// Case 04: Femoro-Popliteal Bypass with reversed great saphenous vein, right leg:
//   'ak' = distal target above the knee, 'bk' = distal target below the knee
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, ...o });

const SRC = {
  GVG: { n: 'Conte et al., Global Vascular Guidelines on CLTI, J Vasc Surg 2019', u: 'https://doi.org/10.1016/j.jvs.2019.02.016' },
  E24: { n: 'Nordanstig et al., ESVS 2024 Guidelines on Lower Limb PAD and Claudication, EJVES 2024', u: 'https://doi.org/10.1016/j.ejvs.2023.08.067' },
  BEST: { n: 'Farber et al., BEST-CLI trial, N Engl J Med 2022', u: 'https://doi.org/10.1056/NEJMoa2207899' },
  TICU: { n: 'Trauma ICU, Lower extremity vascular exposure', u: 'https://traumaicu.org/lower-extremity-vascular-exposure/' },
  POP: { n: 'Allemang & Kashyap, Exposure of the popliteal artery and vein', u: 'https://clinicalgate.com/exposure-of-the-popliteal-artery-and-vein/' },
  WHE: { n: 'Wheeless’ Textbook, Popliteal artery', u: 'https://www.wheelessonline.com/joints/popliteal-artery/' },
  GPN: { n: 'GPnotebook, Femoral-popliteal bypass', u: 'https://gpnotebook.com/pages/haematology/reconstructive-arterial-surgery/femoral-popliteal-bypass' },
  HEP: { n: 'Heparinization in non-cardiac arterial procedures, Dutch national survey', u: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12241689/' },
  OMS: { n: 'WHO, Surgical Safety Checklist', u: 'https://www.who.int/teams/integrated-health-services/patient-safety/research/safe-surgery' },
};

const PHASES = [
  'Groin exposure',
  'Vein conduit',
  'Popliteal exposure & tunnel',
  'Heparin & proximal anastomosis',
  'Distal anastomosis & reperfusion',
  'Hemostasis & closure',
];

const FAIL = {
  hep_missing: { sev: 3, out: 'The patient lost the leg.', t: 'Acute limb thrombosis', m: 'The femoral artery was clamped in an unheparinized patient. Clot filled the profunda and the calf vessels, and the leg could not be saved. Give heparin and check the ACT before any clamp.' },
  act_missing: { sev: 1, t: 'ACT not checked', m: 'Heparin needs a few minutes to circulate. Confirm the ACT before you stop flow to the leg.' },
  nerve_femoral: { sev: 2, t: 'Femoral nerve injury', m: 'You passed loops lateral to the artery without finding the femoral nerve. The quadriceps is weak. Identify it first.', bl: 20 },
  branches: { sev: 2, t: 'Graft bleeds from its branches', m: 'Every side branch left open turns into a jet when arterial pressure reaches the vein. Tie them all first.', bl: 90 },
  valve_obstruct: { sev: 2, t: 'Venous valve obstruction', m: 'The vein was sewn in with its valves facing the flow. The graft pulses for a few centimeters and then stops. Reverse the vein, or cut the valves with a valvulotome.' },
  graft_twist: { sev: 2, t: 'Graft twisted in the tunnel', m: 'Nothing on the vein told you which side was up, and it turned on itself in the tunnel. A twisted graft clots within hours. Draw a line along it before you tunnel.' },
  nerve_tibial: { sev: 2, t: 'Tibial nerve injury', m: 'The loop caught the tibial nerve together with the artery. The foot loses plantar flexion and sensation in the sole. Identify the nerve before you encircle anything.', bl: 20 },
  vein_pop: { sev: 2, t: 'Popliteal vein laceration', m: 'You encircled the artery without freeing the vein stuck to it, and tore a branch. Separate the vein first.', bl: 260 },
  no_tunnel: { sev: 2, t: 'No tunnel', m: 'The graft needs its path under the skin and muscle before you clamp. Making it now, with the patient heparinized, bleeds into the thigh.', bl: 160 },
  bleed_open: { sev: 3, t: 'Femoral hemorrhage', m: 'You opened the common femoral artery under pressure. Clamp the profunda, the superficial and the common femoral first.' },
  pop_open: { sev: 2, t: 'Popliteal bleeding', m: 'You opened the popliteal artery without clamps. It back-bleeds from both ends.', bl: 320 },
  open_artery: { sev: 3, t: 'Femoral hemorrhage', m: 'You released a clamp with an unfinished anastomosis. Finish the suture line first.' },
  flush_missing: { sev: 2, t: 'Embolus to the foot', m: 'Air and clot in the graft went down to the calf arteries. Flush and back-bleed before you open the clamps.' },
  doppler: { sev: 1, t: 'Graft not checked', m: 'Confirm graft flow before you reverse the heparin and close.' },
  protamina: { sev: 1, t: 'Still anticoagulated', m: 'Settle heparin reversal with anesthesia before you look for the last bleeding points.' },
  hematoma: { sev: 2, t: 'Wound hematoma', m: 'The wound was closed over active bleeding. A groin hematoma over a fresh graft leads to infection. Make the field dry first.', bl: 300 },
  conta: { sev: 2, t: 'Count not done', m: 'Sponges, needles, loops and clamps must be counted before closure.' },
  dietro: { sev: 1, t: 'Start at the heel', m: 'Place the first stitch at the heel of the graft: it is the hardest corner to reach later.' },
  strappo: { sev: 1, t: 'Vessel wall tore', m: 'The vein is thin and the artery is calcified. Release while the needle is in the white zone.', bl: 35 },
  dose: { sev: 2, t: 'Wrong agent or dose', m: '' },
};

const ACTIONS = [
  // ---- Phase 0: Groin exposure
  { id: 'cute', ph: 0, type: 'trace', tool: ['bisturi'], path: 'groin', tol: .55, t: 'Incise the groin', how: 'Scalpel. Vertical cut over the femoral pulse, two fingers lateral to the pubic tubercle.', why: 'A vertical incision can be extended both ways if the disease goes further than expected.', src: 'TICU', cam: 'groin_skin', min: 2 },
  { id: 'fascia', ph: 0, type: 'trace', tool: ['bovie'], path: 'groin', tol: .55, req: ['cute'], t: 'Go through fat & fascia', how: 'Cautery. Straight down, sealing the small lymphatics.', why: 'Open lymphatics leak for weeks and infect the graft.', src: 'STD', cam: 'groin_skin', min: 4 },
  { id: 'retr_g', ph: 0, type: 'place', tool: ['weit'], pts: 'retrG', tol: 1.5, req: ['fascia'], t: 'Place the groin retractor', how: 'Self-retainer. Blades in the fat, not on the nerve.', why: 'You see the inguinal ligament above and the sartorius on the lateral side.', src: 'STD', cam: 'groin_skin', min: 1 },
  { id: 'guaina', ph: 0, type: 'trace', tool: ['forbici'], path: 'femsheath', tol: .6, req: ['retr_g'], t: 'Open the femoral sheath', how: 'Scissors. Right on top of the artery, from the ligament down to the bifurcation.', why: 'The front wall of the artery has no branches: it is the safe way in.', src: 'TICU', cam: 'groin', min: 5 },
  { id: 'nerv_f', ph: 0, type: 'place', tool: ['pinza', 'mano'], pts: 'nervF', tol: .85, req: ['guaina'], t: 'Identify nerve & vein', how: 'Forceps. The femoral nerve is lateral, the common femoral vein is medial.', why: 'From lateral to medial: nerve, artery, vein. Loops go only around what you have identified.', src: 'TICU', cam: 'groin', min: 2 },
  { id: 'lacci_f', ph: 0, type: 'place', tool: ['laccio'], pts: 'loopF', tol: .8, req: ['guaina', ['nerv_f', 'nerve_femoral']], t: 'Loop the three femoral arteries', how: 'Vessel loops on the common, the superficial and the deep femoral.', why: 'The deep femoral feeds the thigh. Beware of the vein that crosses it at its origin.', src: 'TICU', cam: 'groin', min: 5 },

  // ---- Phase 1: Vein conduit
  { id: 'skip', ph: 1, type: 'place', tool: ['bisturi'], pts: 'skip', tol: 1, req: ['guaina'], t: 'Two short skin incisions', how: 'Scalpel. On the marked course of the great saphenous vein, leaving skin bridges.', why: 'Short cuts with bridges between them heal better than one long wound.', src: 'STD', cam: 'gsv', min: 3 },
  { id: 'gsv', ph: 1, type: 'trace', tool: ['forbici'], path: 'gsv', tol: .8, req: ['skip'], t: 'Harvest the great saphenous vein', how: 'Scissors. From its junction in the groin downward, with a little fat around it. Do not grab the vein itself.', why: 'Your own vein is the preferred conduit. In BEST-CLI, surgery did better than endovascular treatment when a good single-segment saphenous vein was available.', src: 'BEST', cam: 'gsv', min: 25 },
  { id: 'rami', ph: 1, type: 'place', tool: ['seta'], pts: 'rami', tol: .8, req: ['gsv'], t: 'Tie the side branches', how: '2-0 silk. One tie on each branch, not flush with the wall.', why: 'A tie too close narrows the graft; an open branch bleeds or steals flow.', src: 'GPN', cam: 'conduit', min: 6 },
  R('vena_ok', 1, 'Nurse', 'vein', { req: [['rami', 'branches']], opt: [['Same direction, valves intact', 0], ['Reversed: ankle end to the groin', 1], ['Discard it, take a PTFE graft', 0]], badKey: 'valve_obstruct', t: 'Flush & orient the vein', how: 'The nurse fills it with heparin saline: no leaks, 4 mm all along. Tell them how you want it.', why: 'Vein valves open only toward the heart. Turned around, they open with the arterial flow. Keeping the direction is possible only if a valvulotome cuts them.', src: 'GPN', bad: 'Valves would block arterial flow, and a synthetic graft is a second choice when the vein is good. Reverse it.', min: 4 }),
  { id: 'marca', ph: 1, type: 'trace', tool: ['penna'], path: 'vein', tol: .7, req: ['vena_ok'], t: 'Draw the orientation line', how: 'Marking pen. One straight line along the distended vein.', why: 'In the tunnel you cannot see the graft. If the line comes out straight, the graft is not twisted.', src: 'STD', cam: 'conduit', min: 1 },

  // ---- Phase 2: Popliteal exposure & tunnel
  { id: 'cute_d', ph: 2, type: 'trace', tool: ['bisturi'], path: 'distal', tol: .55, req: ['guaina'], t: 'Incise above the knee', how: 'Scalpel. Medial side of the lower thigh, along the front edge of the sartorius.', why: 'Above the knee the artery is larger and the graft does not cross the joint. The saphenous vein runs just under this skin.', src: 'TICU', cam: 'pop_skin', min: 2, alt: { bk: { t: 'Incise below the knee', how: 'Scalpel. Medial side of the calf, one finger behind the edge of the tibia.', why: 'Used when the artery above the knee is diseased. The saphenous vein runs just under this skin.', src: 'POP' } } },
  { id: 'fascia_d', ph: 2, type: 'trace', tool: ['bovie'], path: 'distal', tol: .55, req: ['cute_d'], t: 'Open the deep fascia', how: 'Cautery. Between the vastus medialis in front and the sartorius behind.', why: 'This plane leads to the fat around the vessels without cutting muscle.', src: 'POP', cam: 'pop_skin', min: 3, alt: { bk: { how: 'Cautery. Along the medial head of the gastrocnemius.', why: 'The muscle then falls backward and opens the popliteal space.' } } },
  { id: 'retr_d', ph: 2, type: 'place', tool: ['weit'], pts: 'retrD', tol: 1.5, req: ['fascia_d'], t: 'Place the popliteal retractor', how: 'Self-retainer. Sartorius goes back, vastus goes forward.', why: 'With the knee bent and a roll under the leg, the muscles open by themselves.', src: 'STD', cam: 'pop_skin', min: 1, alt: { bk: { src: 'POP', how: 'Self-retainer. The gastrocnemius goes back, away from the tibia.', why: 'If the artery dives under the soleus, that muscle can be taken off the tibia.' } } },
  { id: 'guaina_p', ph: 2, type: 'trace', tool: ['forbici'], path: 'popsheath', tol: .6, req: ['retr_d'], t: 'Open the popliteal sheath', how: 'Scissors. Slowly: small veins cross the artery like a ladder.', why: 'Tearing them is the most common source of trouble here.', src: 'POP', cam: 'ak_pop', min: 5, alt: { bk: { cam: 'bk_pop' } } },
  { id: 'nerv_p', ph: 2, type: 'place', tool: ['pinza', 'mano'], pts: 'nervP', tol: .85, req: ['guaina_p'], t: 'Identify the tibial nerve', how: 'Forceps. The pale cord that travels with the vessels, behind them.', why: 'It moves the calf and gives feeling to the sole. Leave it outside every loop and clamp.', src: 'STD', cam: 'ak_pop', min: 2, alt: { bk: { cam: 'bk_pop' } } },
  { id: 'vena_p', ph: 2, type: 'place', tool: ['pinza', 'mano'], pts: 'venaP', tol: .85, req: ['guaina_p'], t: 'Free the popliteal vein', how: 'Forceps. Push it gently off the artery.', why: 'From this side the vein is often the first thing you meet, and it may be double.', src: 'POP', cam: 'ak_pop', min: 4, alt: { bk: { cam: 'bk_pop', why: 'Below the knee the vein lies medial, right in front of you, and it is often double. The artery is behind it.' } } },
  { id: 'lacci_p', ph: 2, type: 'place', tool: ['laccio'], pts: 'loopP', tol: .8, req: ['guaina_p', ['nerv_p', 'nerve_tibial'], ['vena_p', 'vein_pop']], t: 'Loop the popliteal artery', how: 'Vessel loops, above and below the soft segment you chose. The vein has its own blue loop.', why: 'Pick a segment without calcium: the graft is only as good as the artery it lands on.', src: 'POP', cam: 'ak_pop', min: 3, alt: { bk: { cam: 'bk_pop' } } },
  { id: 'tunnel', ph: 2, type: 'trace', tool: ['tunnel'], path: 'tunnel', tol: 1, req: ['lacci_p', 'lacci_f'], t: 'Make the tunnel', how: 'Tunneler. From the knee up to the groin, under the sartorius. Slow and steady.', why: 'Do it before heparin, so the track does not bleed.', src: 'STD', cam: 'tunnel', min: 4, alt: { bk: { how: 'Tunneler. From the calf, behind the knee between the heads of the gastrocnemius, up to the groin.' } } },

  // ---- Phase 3: Heparin & proximal anastomosis
  R('eparina', 3, 'Anesthesia', 'eparina', { req: ['lacci_f', 'lacci_p', ['tunnel', 'no_tunnel']], opt: [['1,000 U', 0], ['6,000 U', 1], ['30,000 U', 0]], t: 'Give IV heparin', how: 'The patient weighs 75 kg. Weight-based protocols use 70–100 U/kg.', why: 'Blood stands still beyond the clamps for almost an hour. Heparin keeps it liquid.', src: 'HEP', bad: '80 U/kg × 75 kg = 6,000 U. Thirty thousand is a heart-lung machine dose; one thousand does not protect the leg.', min: 3 }),
  R('act', 3, 'Anesthesia', 'act', { req: ['eparina'], t: 'Check the ACT', how: 'Wait until the ACT reaches 250 seconds.', why: 'Response to heparin varies from patient to patient. Repeat it if clamping goes on.', src: 'HEP', min: 2 }),
  { id: 'clamp_f', ph: 3, type: 'place', tool: ['vclamp', 'bulldog'], pts: 'clampF', tol: .8, req: [['eparina', 'hep_missing'], ['act', 'act_missing'], 'lacci_f', ['marca', 'graft_twist']], t: 'Clamp the femoral arteries', how: 'Vascular clamps. Deep femoral, superficial femoral and common femoral.', why: 'The clamp clock is running. Close on soft wall and avoid the calcified plaque at the back.', src: 'STD', cam: 'groin', min: 2 },
  { id: 'art_f', ph: 3, type: 'trace', tool: ['forbici', 'bisturi'], path: 'femart', tol: .5, req: [['clamp_f', 'bleed_open']], t: 'Open the common femoral', how: 'Fine scissors. Two centimeters on the front wall, toward the deep femoral.', why: 'The inflow to the graft and the deep femoral both have to stay wide open.', src: 'STD', cam: 'groin', min: 2 },
  { id: 'an_prox', ph: 3, type: 'suture', tool: ['p50', 'p60'], rim: 'prox', n: 14, tol: .6, req: ['art_f', ['rami', 'branches'], ['vena_ok', 'valve_obstruct'], ['marca', 'graft_twist']], t: 'Proximal anastomosis', how: '5-0 Prolene, end to side. Start at the marked heel and go round. Release in the white zone.', why: 'The reversed vein is cut long and oblique, like a cobra hood, so flow enters without a corner.', src: 'STD', cam: 'groin', min: 16 },
  { id: 'pull', ph: 3, type: 'trace', tool: ['tunnel'], path: 'pull', tol: 1.1, req: ['an_prox', 'tunnel', ['marca', 'graft_twist']], t: 'Draw the graft through', how: 'Tunneler. Full and pulsing, from groin to knee. Watch the ink line.', why: 'Pull it distended: that is how you see a twist and judge the length with the knee straight.', src: 'STD', cam: 'tunnel', min: 4 },

  // ---- Phase 4: Distal anastomosis & reperfusion
  { id: 'clamp_p', ph: 4, type: 'place', tool: ['bulldog'], pts: 'clampP', tol: .8, req: [['eparina', 'hep_missing'], 'lacci_p', 'pull'], t: 'Clamp the popliteal artery', how: 'Bulldog clamps above and below.', why: 'Small, soft clamps: this artery is thin and has to stay open for years.', src: 'STD', cam: 'ak_pop', min: 1, alt: { bk: { cam: 'bk_pop' } } },
  { id: 'art_p', ph: 4, type: 'trace', tool: ['forbici', 'bisturi'], path: 'popart', tol: .5, req: [['clamp_p', 'pop_open']], t: 'Open the popliteal artery', how: 'Fine scissors. Two centimeters along the front wall.', why: 'Check for back-bleeding: it tells you the vessels below are open.', src: 'STD', cam: 'ak_pop', min: 2, alt: { bk: { cam: 'bk_pop' } } },
  { id: 'an_dist', ph: 4, type: 'suture', tool: ['p60', 'p70'], rim: 'dist', n: 14, tol: .55, req: ['art_p', 'pull'], t: 'Distal anastomosis', how: '6-0 Prolene, end to side. Start at the marked heel and go round. Release in the white zone.', why: 'Small, even bites at the toe. A narrow toe is the usual cause of early failure.', src: 'WHE', cam: 'ak_pop', min: 18, alt: { bk: { cam: 'bk_pop' } } },
  { id: 'lavaggio', ph: 4, type: 'place', tool: ['siringa'], pts: 'flushP', tol: .9, req: [['an_dist', 'open_artery']], t: 'Back-bleed & flush', how: 'Heparin saline. The popliteal first, then the graft, before the last knot.', why: 'Clot that formed while the clamps were on has to come out here, not go down to the foot.', src: 'STD', cam: 'ak_pop', min: 2, alt: { bk: { cam: 'bk_pop' } } },
  { id: 'un_pop', ph: 4, type: 'place', tool: ['bulldog', 'mano'], pts: 'clampP', tol: .85, req: [['an_dist', 'open_artery'], ['lavaggio', 'flush_missing']], t: 'Release the popliteal', how: 'Take off both small clamps.', why: 'Low-pressure back-bleeding shows you any gap in the distal suture line.', src: 'STD', cam: 'ak_pop', min: 1, alt: { bk: { cam: 'bk_pop' } } },
  { id: 'unclamp', ph: 4, type: 'place', tool: ['vclamp', 'bulldog', 'mano'], pts: 'unclampF', tol: .85, req: [['an_prox', 'open_artery'], ['an_dist', 'open_artery'], ['lavaggio', 'flush_missing'], 'un_pop'], t: 'Release the femoral clamps', how: 'Common, deep and superficial femoral. Watch the graft fill.', why: 'The leg is perfused again. The clamp clock stops here.', src: 'STD', cam: 'groin', min: 1 },
  { id: 'sonda', ph: 4, type: 'place', tool: ['doppler'], pts: 'doppler', tol: .9, req: ['unclamp'], t: 'Probe the graft', how: 'Doppler probe on the graft and on the popliteal beyond it.', why: 'You want a crisp signal at both points, and it should fade when you pinch the graft.', src: 'GVG', cam: 'ak_pop', min: 2, alt: { bk: { cam: 'bk_pop' } } },
  R('angio', 4, 'Nurse', 'doppler', { req: ['sonda'], t: 'Completion Doppler & angiogram', how: 'Ask for flow, runoff to the foot and the foot pulses.', why: 'Completion imaging is recommended after open bypass, and defects should be fixed in the same operation (grade 1C).', src: 'GVG', min: 6 }),

  // ---- Phase 5: Hemostasis & closure
  R('protamina', 5, 'Anesthesia', 'protamine', { req: [['angio', 'doppler']], opt: [['30 mg', 1], ['300 mg', 0]], t: 'Reverse the heparin', how: 'About 5 mg of protamine for every 1,000 U: you gave 6,000 U.', why: 'Partial reversal helps hemostasis. Practice varies: some teams let the heparin wear off.', src: 'STD', bad: '5 mg × 6 = 30 mg. Too much protamine drops the pressure and can itself impair clotting.', min: 5 }),
  { id: 'emostasi', ph: 5, type: 'place', tool: ['bovie'], pts: 'bleed', tol: 1, req: ['unclamp', ['protamina', 'protamina']], t: 'Hemostasis in both wounds', how: 'Cautery, short touches on the bleeding points. Loops come out.', why: 'A hematoma in the groin is the first step to an infected graft.', src: 'STD', cam: 'groin', min: 6 },
  R('conta', 5, 'Nurse', 'count', { req: ['emostasi'], t: 'Sponge & instrument count', how: 'Before closing. Two wounds, two vein incisions.', why: 'It is part of the WHO checklist.', src: 'OMS', min: 2 }),
  { id: 'retr_off', ph: 5, type: 'place', tool: ['mano', 'weit'], pts: 'retrOff', tol: 1.8, req: [['conta', 'conta']], t: 'Take out the retractors', how: 'By hand. Groin first, then the knee.', why: 'Look once more: muscle edges bleed when the pressure is off.', src: 'STD', cam: 'leg', min: 1 },
  { id: 'strato', ph: 5, type: 'trace', tool: ['p30'], path: 'closing', tol: .8, req: [['emostasi', 'hematoma'], 'retr_off'], t: 'Close the groin in layers', how: '3-0 Prolene. Fascia and fat over the graft.', why: 'The graft must be covered by living tissue, with no dead space.', src: 'STD', cam: 'groin_skin', min: 6 },
  { id: 'pelle_d', ph: 5, type: 'trace', tool: ['p40'], path: 'closeD', tol: .8, req: [['emostasi', 'hematoma'], 'retr_off'], t: 'Close the leg incisions', how: '4-0 Prolene. The knee wound; the assistant closes the two vein cuts.', why: 'Leave the deep fascia loose so the swollen muscle has room.', src: 'STD', cam: 'pop_skin', min: 6 },
  { id: 'pelle', ph: 5, type: 'trace', tool: ['p40'], path: 'closing', tol: .8, req: ['strato', 'pelle_d'], t: 'Close the groin skin', how: '4-0 Prolene. Intradermal suture along the incision.', why: 'Then feel the foot: warm, with a pulse you can mark on the skin.', src: 'STD', cam: 'groin_skin', min: 5 },
];

const ORDERS = [
  ['Anesthesia', [
    ['eparina', 'IV heparin'],
    ['act', 'ACT value'],
    ['protamine', 'Protamine'],
  ]],
  ['Nurse', [
    ['vein', 'Flush & orient the vein'],
    ['doppler', 'Completion Doppler'],
    ['count', 'Sponge & instrument count'],
  ]],
];

const SAY = {
  vena_ok: 'Vein reversed, flushed and full. No leaks. The ankle end is on your groin side.',
  eparina: 'Six thousand units of heparin in. Give it three minutes.',
  act: v => `ACT ${v} seconds. Safe to clamp.`,
  act_low: v => `ACT ${v} seconds. Still climbing, wait a moment.`,
  angio: 'Graft flow 140 mL/min, both anastomoses open, two vessels down to the foot. Strong pedal signal.',
  protamina: 'Thirty milligrams of protamine in slowly. Pressure is steady.',
  conta: 'Sponges, needles, loops and clamps are all accounted for.',
};

const TRAY = [
  ['bisturi', 'bovie', 'forbici', 'pinza', 'weit', 'laccio', 'aspira'],
  ['bisturi', 'forbici', 'seta', 'penna', 'pinza', 'bovie', 'aspira'],
  ['bisturi', 'bovie', 'forbici', 'pinza', 'weit', 'laccio', 'tunnel', 'aspira'],
  ['vclamp', 'bulldog', 'forbici', 'p50', 'p60', 'tunnel', 'pinza', 'aspira'],
  ['bulldog', 'forbici', 'p60', 'p70', 'siringa', 'vclamp', 'doppler', 'aspira'],
  ['bovie', 'mano', 'p30', 'p40', 'pinza', 'aspira'],
];

const VIEWS = [
  ['groin', 'Groin', 'groin_skin'],
  ['gsv', 'Saphenous vein', 'conduit'],
  ['ak_pop', 'Popliteal', 'pop_skin'],
  ['leg', 'Whole leg', 'tunnel'],
];

export const FEMPOP_BYPASS = {
  id: 'fempop-bypass',
  code: 'CASE 04',
  title: 'Femoro-Popliteal Leg Bypass',
  shortTitle: 'Fem-Pop Bypass',
  aka: 'Above-Knee & Below-Knee',
  specialty: 'Vascular & Aortic',
  region: 'fempop',
  estTime: '15–20 min',
  lead: 'Long occlusion of the right superficial femoral artery with rest pain. Harvest and reverse the great saphenous vein, tunnel it straight, and sew it from the groin to the popliteal artery.',
  intro: 'Patient is asleep, 75 kg, right superficial femoral occlusion with rest pain. The saphenous vein is mapped on the skin. Whenever you want.',
  techniques: [
    { id: 'ak', label: 'Above knee', short: 'above-knee', desc: 'Larger artery, shorter graft that does not cross the joint. First choice when the artery is healthy there.' },
    { id: 'bk', label: 'Below knee', short: 'below-knee', desc: 'For disease that reaches the knee. Deeper, smaller target behind the gastrocnemius.', over: { VIEWS: VIEWS.map(v => (v[0] === 'ak_pop' ? ['bk_pop', 'Popliteal', 'pop_skin'] : v)) } },
  ],
  clockMode: 'clamp',
  clock: { from: 'clamp_f', to: 'unclamp', wait: 'Limb clamp time', run: 'Limb clamp time', end: 'Total clamp time', full: 90, hot: 70 },
  clockMetricLabel: 'Limb clamp time',
  hasBench: false,
  hasPFO: false,
  coolTemp: 36.4,
  actTarget: 250,
  heparinAct: 280,
  finishId: 'pelle',
  exposed: 'guaina',
  chan: { label: 'Graft', kind: 'flow' },
  homeCam: (D, ph) => (ph === 0 ? (D('retr_g') ? 'groin' : 'groin_skin') : ph === 1 ? (D('gsv') ? 'conduit' : 'gsv') : ph === 3 ? 'groin' : ph === 5 ? 'leg' : D('retr_d') ? 'ak_pop' : 'pop_skin'),
  viewsOpen: D => D('retr_g') && !D('retr_off'),
  gloves: [['retr_g', .16], ['gsv', .28], ['art_f', .42]],
  SRC,
  PHASES,
  FAIL,
  ACTIONS,
  ORDERS,
  SAY,
  TRAY,
  VIEWS,
  sutureKeys: ['prox', 'dist'],
  initFromPhase(st, phase) {
    st.isch = phase <= 3 ? 0 : phase === 4 ? 24 : 52;
    st.perf = 0; st.vent = 1; st.flow = 0; st.crank = 0;
  },
  perfNeed() { return 0; },
  scoreTime(st) { return Math.max(0, Math.min(1, 1 - Math.max(0, st.isch - 60) / 60)); },
  endTitles: ['Excellent bypass', 'Successful bypass', 'Successful, with complications', 'Limb saved. Barely.'],
  shareVerb: (from) => `Opus Med — Femoro-Popliteal Bypass: I ${from ? 'finished' : 'performed'} a vein bypass of the leg.`,
};
