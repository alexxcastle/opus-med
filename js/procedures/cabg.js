// Case 02: Coronary Artery Bypass Graft (CABG — LIMA to LAD & SVG to RCA)
// Two techniques: 'on' = cardiopulmonary bypass and arrested heart (default), 'off' = beating heart (cabg-offpump.js).
import { OFF_ACTIONS, OFF_FAIL, OFF_OVER, OFF_SAY, OFF_SRC } from './cabg-offpump.js';
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, ...o });

const SRC = {
  MMS: { n: 'MMCTS/EACTS, median sternotomy', u: 'https://mmcts.org/tutorial/80' },
  ACT: { n: 'Anticoagulation for CPB, BJA Education 2023', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9947996/' },
  DEC: { n: 'Practical conduct of open heart procedures, J Thorac Dis 2020', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7139054/' },
  BAI: { n: "Barner, Conduits for coronary bypass: internal thoracic artery, Korean J Thorac Cardiovasc Surg 2012", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3530720/' },
  BAV: { n: "Barner & Farkas, Conduits for coronary bypass: vein grafts, Korean J Thorac Cardiovasc Surg 2012", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3487010/' },
  HAR: { n: "Abfalterer et al., HARVITA trial on mammary artery harvesting, Interdiscip Cardiovasc Thorac Surg 2024", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11021804/' },
  TOZ: { n: "Tozzi et al., Humanoids for teaching and training coronary bypass surgery, Interact Cardiovasc Thorac Surg 2022", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8782226/' },
  LOU: { n: "Cheng & Slaughter (Univ. of Louisville), Heart transplantation, J Thorac Dis 2014", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4133541/' },
  UYA: { n: "Uyar et al., Single versus partial aortic clamping in coronary bypass, 2,000 patients, Cardiovasc J Afr 2013", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3767939/' },
  GEO: { n: "George et al., Myocardial protection in cardiac surgery: del Nido versus blood cardioplegia, Ann Card Anaesth 2020", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7879885/' },
  SAR: { n: "Sarkar & Prabhu, Basics of cardiopulmonary bypass, Indian J Anaesth 2017", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5613602/' },
  LAA: { n: "Laali et al., Multicenter registry on transit-time flow in coronary surgery, JTCVS Open 2023", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10775033/' },
  ALW: { n: "Alwaqfi et al., Temporary epicardial pacing wires after coronary bypass, Vasc Health Risk Manag 2025", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12363996/' },
  SIN: { n: "Singh & Mehta, Intraoperative aortic dissection, Ann Card Anaesth 2015", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4881678/' },
  SHE: { n: "Shea et al., Iatrogenic type A aortic dissection during cardiac surgery, Aorta 2019", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6914357/' },
  UME: { n: "Umeda et al., Heart positioner for hemostasis after coronary bypass, Cureus 2024", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11025411/' },
  NEZ: { n: "Nezafati & Yadav, Delayed coronary air embolism after mitral valve replacement, ARYA Atheroscler 2024", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11651312/' },
  VYA: { n: "Vyas et al., Intractable left internal mammary artery spasm after coronary bypass, Cureus 2020", u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7083257/' },
  OMS: { n: 'WHO, Surgical Safety Checklist', u: 'https://www.who.int/teams/integrated-health-services/patient-safety/research/safe-surgery' },
};

const PHASES = [
  'Opening & conduit harvest',
  'Cardiopulmonary bypass',
  'Arrest & coronary targets',
  'Bypass anastomoses',
  'Reperfusion & weaning',
  'Closure',
];

const FAIL = {
  vent_off: { sev: 2, t: "Pleura torn", m: "The lungs were inflated under the blade. Always ask for ventilation to be held before you saw.", bl: 120 },
  act: { sev: 3, t: "Circuit thrombosis", m: "Unanticoagulated blood clots inside a cannula within minutes. Give heparin and confirm an ACT above 480 seconds before cannulating." },
  cannule: { sev: 1, t: "Circuit incomplete", m: "The perfusionist refuses: both the aortic cannula and the right atrial two-stage venous cannula must be in place." },
  cec: { sev: 3, t: "Circulatory arrest", m: "Without cardiopulmonary bypass, cross-clamping stops systemic perfusion to the brain." },
  clamp: { sev: 3, t: "Uncontrolled hemorrhage", m: "The aorta is under full arterial pressure. Cross-clamp and arrest the heart before incising a coronary or the aorta." },
  root: { sev: 2, t: "No cardioplegia route", m: "You need an antegrade cardioplegia cannula in the aortic root to arrest and protect the myocardium." },
  cplegia: { sev: 2, t: "Beating target lacerated", m: "You incised a coronary artery on a vigorously beating heart without cardioplegia arrest. Arrest the heart first.", bl: 220 },
  lima_harv: { sev: 1, t: "Conduit not harvested", m: "You haven't mobilized the left internal mammary artery from the chest wall yet." },
  svg_ready: { sev: 1, t: "Vein graft not ready", m: "Confirm the reversed saphenous vein graft has been flushed and checked for leaks first." },
  distal: { sev: 1, t: "Distal anastomosis missing", m: "Complete the distal coronary anastomosis before opening the ascending aorta or unclamping." },
  grafts_open: { sev: 3, t: "Anastomotic hemorrhage", m: "You released the cross-clamp with an open arteriotomy or unfinished proximal aortic anastomosis." },
  aria: { sev: 3, t: "Cerebral air embolism", m: "Air trapped in the aortic root went up the carotids. Lower the head (Trendelenburg) and vent the root before releasing the clamp." },
  unclamp: { sev: 1, t: "Too soon", m: "Release the aortic cross-clamp and restore coronary flow first." },
  ritmo: { sev: 1, t: "Heart in fibrillation", m: "Defibrillate to establish an organized sinus rhythm first." },
  caldo: { sev: 2, t: "Hypothermia", m: "At 34 °C coagulopathy and arrhythmias worsen. Rewarm to 37 °C before weaning from bypass." },
  vent_on: { sev: 2, t: "Hypoxia", m: "You cannot wean from bypass with the lungs deflated. Resume mechanical ventilation first." },
  tee: { sev: 1, t: "No echo check", m: "Confirm wall motion recovery and absence of residual air on TEE before weaning." },
  ttf: { sev: 1, t: "Graft flow unverified", m: "Verify diastolic flow and pulsatility index across both bypass grafts with transit-time flowmetry first." },
  off: { sev: 3, t: "Cannula pulled on bypass", m: "The heart-lung machine was still supporting the circulation." },
  venosa: { sev: 1, t: "Venous cannula first", m: "Remove the venous cannula before giving protamine, or the bypass circuit will clot." },
  protamina: { sev: 2, t: "Diffuse bleeding", m: "The patient is still fully heparinized. Give protamine before pulling the aortic cannula.", bl: 300 },
  aortica: { sev: 1, t: "Aortic cannula still in", m: "Remove the aortic cannula and confirm hemostasis first." },
  drenaggi: { sev: 2, t: "Post-op tamponade", m: "Place two mediastinal drains before closing the sternum." },
  conta: { sev: 2, t: "Count not done", m: "Sponges, needles and instruments must be counted before closure." },
  apre: { sev: 1, t: "Retractor still in", m: "Remove the sternal retractor before wiring the sternum." },
  vent_wait: { sev: 2, t: "Desaturation", m: "Ventilation has been held for too long." },
  dietro: { sev: 1, t: "Start at the heel", m: "Place the first stitch at the heel of the arteriotomy so the toe doesn't narrow." },
  strappo: { sev: 1, t: "Vessel wall tore", m: "Coronary tissue is fragile. Release while the needle is in the white zone.", bl: 35 },
  costa: { sev: 2, t: "Rib fractured", m: "You spread the sternum too fast. Crank steadily and let the chest wall yield." },
  dose: { sev: 2, t: "Wrong agent or dose", m: "" },
  destro: { sev: 2, t: "Ventricular overload", m: "You dropped pump flow too fast and filling pressures spiked. Perfusion went back to 3 L/min." },
  wires: { sev: 1, t: "Unstable sternum", m: "Six steel wires are required for stable sternal approximation." },
};

const STEPS = [
  // ---- Phase 0: Opening & Conduit Harvest
  { id: 'cute', ph: 0, type: 'trace', tool: ['bisturi'], path: 'midline', tol: .55, t: "Incise the skin", how: "Scalpel. Straight down the midline from the suprasternal notch to the xiphoid.", why: "A true midline sternotomy keeps both sternal halves symmetric for healing.", src: 'MMS', cam: 'chest', min: 2 },
  { id: 'fascia', ph: 0, type: 'trace', tool: ['bovie'], path: 'midline', tol: .5, req: ['cute'], t: "Divide presternal fascia", how: "Cautery. Carry the dissection down to the sternum and score the periosteum.", why: "Controls presternal bleeding and marks the exact saw line.", src: 'MMS', cam: 'chest', min: 4 },
  R('vent_off', 0, 'Anesthesia', 'vent_off', { t: "Hold ventilation", how: "Ask anesthesia to hold ventilation before sawing.", why: "Deflated lungs drop posteriorly away from the sternum, protecting the pleura.", src: 'MMS', min: 0 }),
  { id: 'sterno', ph: 0, type: 'trace', tool: ['sega'], path: 'midline', tol: .45, req: ['fascia', ['vent_off', 'vent_off']], t: "Median sternotomy", how: "Sternal saw. Keep upward traction from notch to xiphoid.", why: "The innominate vein and ascending aorta lie immediately beneath the bone.", src: 'MMS', cam: 'chest', min: 2 },
  R('vent_on', 0, 'Anesthesia', 'vent_on', { req: ['sterno'], t: "Resume ventilation", how: "Restart the ventilator as soon as the saw is out.", why: "Prevents unnecessary hypoxia while preparing the retractor.", src: 'MMS', min: 1 }),
  { id: 'divarica', ph: 0, type: 'crank', tool: ['divaricatore'], at: [-1, 4.6, 1], req: ['sterno'], t: "Spread the sternum", how: "Retractor. Crank open steadily without jerking.", why: "Gradual spreading avoids rib fractures and brachial plexus stretch.", src: 'MMS', cam: 'crank', min: 4 },
  { id: 'lima_harv', ph: 0, type: 'trace', tool: ['bovie'], path: 'lima_wall', tol: .85, req: ['divarica'], t: "Harvest the LIMA", how: "Cautery. Free the left internal mammary artery, with its veins and fat, from the inside of the chest wall.", why: "At ten years 85% of mammary grafts were still open, against 40% of vein grafts. On the LAD it is the graft all the others are compared with.", src: 'BAI', cam: 'lima', min: 18 },
  { id: 'pericardio', ph: 0, type: 'trace', tool: ['forbici', 'bovie'], path: 'peri', tol: .8, req: ['divarica'], t: "Open the pericardium", how: "Scissors. Cut the pericardial sac lengthwise.", why: "It comes after the mammary harvest and before the cannulas: the aorta, the right atrium and the coronaries are right underneath.", src: 'TOZ', cam: 'main', min: 3 },
  { id: 'culla', ph: 0, type: 'place', tool: ['seta'], pts: 'stay', tol: 1.3, req: ['pericardio'], t: "Hang the pericardial cradle", how: "2-0 silk. Place four stay sutures on the pericardial edges.", why: "The pericardial cradle lifts the heart and keeps the lungs out of the way.", src: 'LOU', cam: 'main', min: 3 },

  // ---- Phase 1: Cardiopulmonary Bypass
  R('eparina', 1, 'Anesthesia', 'eparina', { req: ['culla'], opt: [['5,000 U', 0], ['30,000 U', 1], ['90,000 U', 0]], t: "Give IV heparin", how: "Patient weighs 75 kg. Target 300-400 U/kg prior to cannulation.", why: "Full systemic anticoagulation prevents catastrophic thrombosis in the bypass circuit.", src: 'ACT', bad: '400 U/kg × 75 kg = 30,000 U.', min: 2 }),
  R('act', 1, 'Perfusion', 'act', { req: ['eparina'], t: "Check the ACT", how: "Confirm ACT exceeds 480 seconds before inserting any cannula.", why: "Published guidance asks for an ACT above 480 seconds before going on bypass.", src: 'ACT', min: 1 }),
  { id: 'can_ao', ph: 1, type: 'place', tool: ['canArt'], pts: 'canAo', tol: .9, req: ['culla', ['act', 'act']], t: "Cannulate the aorta", how: "Aortic cannula. High on the ascending aorta, away from any plaque.", why: "Below it you still need room for the clamp and the vein graft. A cannula set on a plaque can split the aortic wall.", src: 'UYA', src2: 'SIN', cam: 'vessels', min: 4 },
  { id: 'can_ra', ph: 1, type: 'place', tool: ['canVen'], pts: 'canRa', tol: 1.0, req: ['culla', ['act', 'act']], t: "Two-stage venous cannula", how: "Venous cannula. In through the right atrial appendage.", why: "One two-stage cannula drains the heart here. A heart transplant needs two, one in each cava.", src: 'UYA', src2: 'LOU', cam: 'main', min: 3 },
  { id: 'root', ph: 1, type: 'place', tool: ['vent'], pts: 'root', tol: .95, req: ['culla', ['act', 'act']], t: "Antegrade cardioplegia cannula", how: "Vent/needle. Insert into the anterior ascending aorta, below the cross-clamp site.", why: "Cardioplegia goes into the aortic root through this cannula. Later the same cannula lets the air out.", src: 'UYA', src2: 'DEC', cam: 'vessels', min: 2 },
  R('cec', 1, 'Perfusion', 'cec_on', { req: [['can_ao', 'cannule'], ['can_ra', 'cannule'], ['act', 'act']], t: "Initiate cardiopulmonary bypass", how: "Have perfusion ramp up to full 5.0 L/min flow.", why: "The machine takes over from the heart and lungs. Full flow is about 2.4 to 2.6 L/min for every square meter of body surface.", src: 'UYA', src2: 'SAR', min: 2 },),
  R('freddo', 1, 'Perfusion', 'cool', { req: [['cec', 'cannule']], t: "Cool to 34 °C", how: "Order mild hypothermia on bypass.", why: "Mild cooling, between 30 and 34 °C, lowers the metabolism of the heart.", src: 'GEO', min: 4 }),

  // ---- Phase 2: Arrest & Coronary Targets
  { id: 'clamp', ph: 2, type: 'place', tool: ['clamp'], pts: 'clamp', tol: .85, req: [['cec', 'cec'], ['root', 'root']], t: "Cross-clamp the aorta", how: "Aortic clamp. Place across the ascending aorta between the aortic cannula and the cardioplegia needle.", why: "It separates the heart from the rest of the circulation, so the cardioplegia stays in the coronaries. Pump flow is turned down for a moment while the clamp goes on.", src: 'DEC', src2: 'SIN', cam: 'vessels', min: 1 },
  R('cplegia', 2, 'Perfusion', 'cplegia', { req: [['clamp', 'clamp'], ['root', 'root']], opt: [['0.9% Normal saline', 0], ['Cold K⁺ blood cardioplegia', 1], ['Epinephrine 1 mg', 0]], t: "Give antegrade cardioplegia", how: "Pick the solution that stops the heart in diastole.", why: "Potassium stops the heart in diastole and the cold lowers its metabolism. You get a still, bloodless field.", src: 'GEO', bad: "Only the potassium solution stops the heart in diastole.", min: 3 }),
  R('svg_ready', 2, 'Nurse', 'svg_ready', { req: ['cec'], t: "Inspect saphenous vein graft", how: "Ask the scrub nurse to confirm that the vein has been flushed, has no leaks and is reversed.", why: "Clipped branches can leak, and a vein sewn in the wrong way round carries no flow.", src: 'BAV', min: 1 }),
  { id: 'art_rca', ph: 2, type: 'trace', tool: ['bisturi'], path: 'rca_cut', tol: .34, req: [['clamp', 'clamp'], ['cplegia', 'cplegia'], ['svg_ready', 'svg_ready']], t: "Incise the right coronary artery", how: "Scalpel. A clean lengthwise cut on the distal RCA, beyond the stenosis.", why: "The best target is a healthy stretch at least 2 mm wide. Going far enough to find one matters most for keeping the graft open.", src: 'BAV', cam: 'rca', min: 3 },
  { id: 'art_lad', ph: 2, type: 'trace', tool: ['bisturi'], path: 'lad_cut', tol: .34, req: [['clamp', 'clamp'], ['cplegia', 'cplegia'], ['lima_harv', 'lima_harv']], t: "Incise the mid-LAD", how: "Scalpel. Open the front wall of the mid LAD for 4 to 5 mm.", why: "A blocked proximal LAD causes fatal heart attacks more often than any other coronary except the left main.", src: 'BAI', src2: 'HAR', cam: 'lad', min: 3 },

  // ---- Phase 3: Distal & Proximal Anastomoses
  { id: 'an_svg_d', ph: 3, type: 'suture', tool: ['p70', 'p60', 'p50'], rim: 'svg_d', n: 6, start: 'back', tol: .36, req: [['art_rca', 'distal']], t: "SVG to RCA distal anastomosis", how: "7-0 Prolene. Six running stitches, from the heel around the toe.", why: "Most surgeons use 7-0 here, in one running suture that starts next to the heel and comes back around the circle.", src: 'BAV', cam: 'rca', min: 12 },
  { id: 'an_lima', ph: 3, type: 'suture', tool: ['p70', 'p60'], rim: 'lima_d', n: 6, start: 'back', tol: .36, req: [['art_lad', 'distal'], ['lima_harv', 'lima_harv']], t: "LIMA to LAD anastomosis", how: "7-0 Prolene. Six even stitches joining the mammary artery to the mid LAD.", why: "The heel and the toe are the critical points and need the most care. The sides go faster.", src: 'BAI', cam: 'lad', min: 14 },
  { id: 'aortotomy', ph: 3, type: 'place', tool: ['bisturi'], pts: 'aorto', tol: .85, req: [['an_svg_d', 'distal'], ['clamp', 'clamp']], t: "Punch proximal aortic site", how: "Scalpel. A clean 4 mm round opening on the front of the ascending aorta, below the clamp.", why: "Sewing under the same clamp avoids a second one, which can break off plaque and send it to the brain. In 2,000 patients without aortic plaque, strokes were equally rare either way.", src: 'BAV', src2: 'UYA', cam: 'aortotomy', min: 2 },
  { id: 'an_svg_p', ph: 3, type: 'suture', tool: ['p60', 'p50'], rim: 'svg_p', n: 6, start: 'back', tol: .85, req: ['aortotomy'], t: "SVG proximal aortic anastomosis", how: "6-0 Prolene. Six running stitches around the opening in the aorta.", why: "The vein is cut to match the opening, then sewn with one continuous 6-0 suture.", src: 'BAV', cam: 'aortotomy', min: 9 },
  R('trend', 3, 'Anesthesia', 'trend', { req: ['an_svg_p'], t: "Trendelenburg & de-air root", how: "Lower the head and vent the aortic root before unclamping.", why: "With the head down and root suctioning, trapped air escapes through the vent instead of the carotids.", src: 'DEC', min: 1 }),
  { id: 'unclamp', ph: 3, type: 'place', tool: ['mano'], pts: 'clamp', tol: 1.1, req: [['an_svg_d', 'grafts_open'], ['an_lima', 'grafts_open'], ['an_svg_p', 'grafts_open'], ['trend', 'aria']], t: "Release the aortic cross-clamp", how: "By hand. Reperfuse the native coronaries and both bypass grafts.", why: "The cross-clamp time ends here. Blood goes back to the coronaries and down both grafts.", src: 'DEC', cam: 'vessels', min: 1 },

  // ---- Phase 4: Reperfusion & Weaning
  { id: 'defib', ph: 4, type: 'place', tool: ['piastre'], pts: 'heart', tol: 2.6, req: [['unclamp', 'unclamp']], t: "Defibrillate", how: "Internal paddles, 20 joules across the ventricles.", why: "If the heart fibrillates when the clamp comes off, lidocaine is tried first. If that fails, 20 to 30 J from internal paddles.", src: 'GEO', cam: 'main', min: 1 },
  R('caldo', 4, 'Perfusion', 'warm', { req: [['unclamp', 'unclamp']], t: "Rewarm to 37 °C", how: "Ask perfusion to rewarm, without rushing.", why: "Cooling has to be undone before weaning. Rewarming too fast, or too far, is linked to brain injury.", src: 'SAR', min: 3 }),
  R('graft_flow', 4, 'Nurse', 'ttf', { req: [['defib', 'ritmo'], ['an_lima', 'grafts_open'], ['an_svg_p', 'grafts_open']], t: "Check graft flow (TTF)", how: "Transit-time flowmetry on both grafts: LIMA–LAD and SVG–RCA.", why: "A registry of 1,616 patients used these limits: mean flow above 15 mL/min and pulsatility index of 5 or less. European guidelines recommend the check.", src: 'LAA', min: 2 }),
  R('vent_on2', 4, 'Anesthesia', 'vent_on', { req: ['defib'], t: "Resume ventilation", how: "Re-expand the lungs before coming off bypass.", why: "Ventilation starts again before the pump flow comes down.", src: 'SAR', min: 1 }),
  { id: 'pacing', ph: 4, type: 'place', tool: ['pacing'], pts: 'pace', tol: 1.2, req: [['defib', 'ritmo']], t: "Epicardial pacing wires", how: "One on the right atrium, one on the right ventricle.", why: "Rhythm problems are frequent after this operation and some patients need pacing. Whether everyone should get the wires is still debated.", src: 'ALW', src2: 'DEC', cam: 'main', min: 3 },
  R('tee', 4, 'Anesthesia', 'tee', { req: [['defib', 'ritmo'], ['graft_flow', 'ttf']], t: "Transesophageal echo", how: "Ask about air in the left heart and how the walls are moving.", why: "Echo is the standard way to make sure no air is left in the heart.", src: 'DEC', min: 2 }),
  { id: 'svezza', ph: 4, type: 'wean', order: 'wean', who: 'Perfusion', req: [['caldo', 'caldo'], ['vent_on2', 'vent_on'], ['graft_flow', 'ttf'], ['tee', 'tee']], t: "Wean from bypass", how: "Lower pump flow gradually to zero while keeping venous pressure in range.", why: "Perfusion fills the heart by closing the venous line little by little, while the pump flow comes down.", src: 'SAR', min: 5 },
  { id: 'dec_ven', ph: 4, type: 'place', tool: ['mano'], pts: 'decVenCabg', tol: 1.6, req: [['svezza', 'off']], t: "Remove venous & root cannulas", how: "By hand. Pull the atrial cannula and the root vent.", why: "The order is venous cannula, protamine, aortic cannula.", src: 'DEC', cam: 'main', min: 3 },
  R('protamina', 4, 'Anesthesia', 'protamine', { req: [['svezza', 'off'], ['dec_ven', 'venosa']], opt: [['30 mg', 0], ['300 mg', 1], ['3 g', 0]], t: "Give protamine", how: "1 mg per 100 U of heparin (30,000 U given).", why: "It neutralizes heparin. The dose should not go above 1 mg per 100 U of the first heparin dose: more makes bleeding worse.", src: 'ACT', bad: '30,000 U ÷ 100 = 300 mg protamine.', min: 4 }),
  { id: 'dec_ao', ph: 4, type: 'place', tool: ['mano'], pts: 'decAo', tol: 1.6, req: [['svezza', 'off'], ['protamina', 'protamina']], t: "Remove the aortic cannula", how: "By hand. Tie down the aortic purse-string once protamine is tolerated.", why: "It stays in until the protamine is finished: a bad reaction can mean going back on bypass.", src: 'DEC', src2: 'SAR', cam: 'vessels', min: 2 },

  // ---- Phase 5: Closure
  { id: 'drenaggi', ph: 5, type: 'place', tool: ['drenaggio'], pts: 'drains', tol: 1.6, req: [['dec_ao', 'aortica']], alt: { off: { req: [['emostasi', 'off_hemo']] } }, t: "Two mediastinal drains", how: "Drain. Place substernal tubes on both sides of the mediastinum.", why: "Blood that collects around the heart after closure needs a way out.", src: 'DEC', cam: 'main', min: 3 },
  R('conta', 5, 'Nurse', 'count', { req: [['drenaggi', 'drenaggi']], t: "Sponge & instrument count", how: "Confirm all sponges, needles and instruments are accounted for.", why: "Mandatory WHO surgical safety check prior to sternal closure.", src: 'OMS', min: 2 }),
  { id: 'chiudi', ph: 5, type: 'grab', tool: ['mano'], at: [-8.8, 5.6, 9], req: [['drenaggi', 'drenaggi'], ['conta', 'conta']], t: "Remove the retractor", how: "By hand on the crank. Unwind and lift the sternal retractor.", why: "Allows the sternal edges to re-approximate cleanly.", src: 'MMS', cam: 'crank', min: 1 },
  { id: 'fili', ph: 5, type: 'place', tool: ['filo'], pts: 'wires', tol: 1.1, req: [['chiudi', 'apre']], t: "Wire the sternum", how: "Steel wire. Six sternal wires evenly spaced down the midline.", why: "Rigid sternal fixation prevents dehiscence and deep sternal wound infection.", src: 'MMS', cam: 'chest', min: 7 },
  { id: 'pelle', ph: 5, type: 'trace', tool: ['p30', 'p40', 'seta'], path: 'closing', tol: .7, req: [['fili', 'wires']], t: "Close fascia and skin", how: "Prolene. Continuous subcuticular closure along the sternotomy incision.", why: "Completes the double-vessel CABG.", src: 'MMS', cam: 'chest', min: 9 },
];

// apertura (fase 0) e chiusura (fase 5) sono comuni; tutto quello che sta in mezzo dipende dalla tecnica
const ACTIONS = [
  ...STEPS.filter(a => a.ph === 0),
  ...STEPS.filter(a => a.ph > 0 && a.ph < 5).map(a => ({ ...a, iff: 'tech:on' })),
  ...OFF_ACTIONS,
  ...STEPS.filter(a => a.ph === 5),
];

const ORDERS = [
  ['Anesthesia', [
    ['vent_off', 'Hold ventilation'],
    ['vent_on', 'Resume ventilation'],
    ['eparina', 'IV heparin'],
    ['trend', 'Trendelenburg & de-air'],
    ['tee', 'Transesophageal echo'],
    ['protamine', 'Protamine'],
  ]],
  ['Perfusion', [
    ['act', 'ACT value'],
    ['cec_on', 'Initiate bypass'],
    ['cool', 'Cool to 34 °C'],
    ['cplegia', 'Antegrade cardioplegia'],
    ['warm', 'Rewarm to 37 °C'],
    ['wean', 'Wean from bypass'],
  ]],
  ['Nurse', [
    ['svg_ready', 'Inspect saphenous vein'],
    ['ttf', 'Check graft flow (TTF)'],
    ['count', 'Sponge & instrument count'],
  ]],
];

const SAY = {
  vent_off: "Ventilation held. Be quick, lungs are deflated.",
  vent_on: "Ventilator back on, saturation recovering.",
  eparina: "Thirty thousand units of heparin in.",
  act: v => `ACT ${v} seconds. Safe to cannulate.`,
  act_low: v => `ACT ${v} seconds. Still climbing, wait a moment.`,
  cec: "Full bypass at 5 liters per minute. Stopping ventilation.",
  freddo: "Cooling to 34 degrees.",
  cplegia: "Cold potassium blood cardioplegia infused. Complete electromechanical arrest.",
  svg_ready: "Vein flushed, branches clipped, no leaks. It is reversed and ready.",
  trend: "Head down, root vent open. Air clearing.",
  caldo: "Rewarming back to 37 degrees.",
  graft_flow: "TTF looks great: LIMA–LAD 48 mL/min (PI 1.7), SVG–RCA 54 mL/min (PI 1.9).",
  vent_on2: "Lungs re-expanded and ventilating.",
  tee: "Anterior and inferior wall motion markedly improved. No residual air.",
  protamina: "Three hundred milligrams of protamine slowly in. Hemodynamics steady.",
  conta: "All sponges, needles and instruments accounted for.",
};

const TRAY = [
  ['bisturi', 'bovie', 'sega', 'divaricatore', 'forbici', 'pinza', 'seta', 'aspira'],
  ['canArt', 'canVen', 'vent', 'clamp', 'bovie', 'pinza', 'aspira'],
  ['clamp', 'bisturi', 'forbici', 'pinza', 'bovie', 'aspira'],
  ['p70', 'p60', 'p50', 'bisturi', 'pinza', 'mano', 'aspira'],
  ['piastre', 'pacing', 'mano', 'clamp', 'bovie', 'aspira'],
  ['drenaggio', 'mano', 'filo', 'p30', 'seta', 'bovie', 'aspira'],
];

const VIEWS = [
  ['main', 'Field'],
  ['vessels', 'Ascending aorta', 'aortotomy'],
  ['lad', 'LAD / LIMA', 'lima'],
  ['rca', 'RCA target'],
  ['chest_all', 'Patient'],
  ['chest', 'Chest'],
];

export const CABG = {
  id: 'cabg',
  code: 'CASE 02',
  title: 'Coronary Artery Bypass Graft (CABG)',
  shortTitle: 'CABG (LIMA–LAD & SVG–RCA)',
  aka: 'Double-Vessel Bypass',
  specialty: 'Cardiac Surgery',
  estTime: '12–18 min',
  lead: 'Severe multivessel coronary disease with critical proximal LAD and RCA stenoses. Harvest the LIMA, arrest the heart with cardioplegia, and construct both LIMA–LAD and SVG–RCA bypass grafts.',
  techniques: [
    { id: 'on', label: 'On-pump', short: 'on-pump', desc: 'Heart-lung machine, aorta clamped, heart stopped. A still, dry field.' },
    { id: 'off', label: 'Off-pump', short: 'off-pump (beating heart)', desc: 'No heart-lung machine. The heart keeps beating under a stabilizer, one coronary at a time.', over: { ...OFF_OVER, SAY: { ...SAY, ...OFF_SAY } } },
  ],
  clockMode: 'xclamp',
  clockMetricLabel: 'Cross-clamp',
  hasBench: false,
  hasPFO: false,
  coolTemp: 34,
  SRC: { ...SRC, ...OFF_SRC },
  PHASES,
  FAIL: { ...FAIL, ...OFF_FAIL },
  ACTIONS,
  ORDERS,
  SAY,
  TRAY,
  VIEWS,
  sutureKeys: ['svg_d', 'lima_d', 'svg_p'],
  initFromPhase(st, phase) {
    st.isch = phase <= 2 ? 0 : phase === 3 ? 6 : 42;
    st.perf = phase > 4 ? 15 : 0;
    st.vent = phase === 1 || phase === 5 ? 1 : phase ? 0 : 1;
    st.flow = phase > 1 && phase < 5 ? 5 : 0;
    st.crank = 1;
  },
  perfNeed() {
    return 0; // CABG weans once rewarmed, ventilated, TTF & TEE confirmed
  },
  scoreTime(st) {
    return Math.max(0, Math.min(1, 1 - Math.max(0, st.isch - 65) / 55));
  },
  endTitles: ['Excellent revascularization', 'Successful CABG', 'Successful, with complications', 'Alive. Barely.'],
  shareVerb: (from) => `Opus Med — CABG: I ${from ? 'finished' : 'performed'} a double-vessel coronary artery bypass (LIMA–LAD & SVG–RCA).`,
};
