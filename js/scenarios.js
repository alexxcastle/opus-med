// Clinical Scenario & Intraoperative Complications Engine for Opus Med.
// Supports three simulation profiles:
//   - 'basic'    : Canonical protocol without randomized intraoperative crises
//   - 'advanced' : Randomized intraoperative crises weighted by real clinical incidence
//   - 'custom'   : Full user control over individual complications and trigger probability
import { carotidPack, fempopPack } from './procedures/vascular-crises.js';
import { coarctPack, pyloricPack } from './procedures/pediatric-crises.js';
import { subduralPack } from './procedures/neuro-crises.js';
import { shuntPack } from './procedures/vp-shunt-crises.js';
import { epiduralPack } from './procedures/epidural-crises.js';

// Incidenze reali. `p` e' la probabilita' usata nei sorteggi, `txt` cio' che si legge a schermo,
// `what` che cosa ha contato lo studio, `by`/`url` la fonte. Ogni intervento ha il suo valore.
// Criterio unico: si contano i casi che hanno richiesto un trattamento, non il semplice riscontro.
//   est  : stima ricavata da due dati pubblicati (il calcolo e' scritto in `what`)
//   none : nessuno studio trovato che riporti la frequenza; si usa NO_RATE e lo si dichiara
export const NO_RATE = 0.01;
const none = (what, o = {}) => ({ p: NO_RATE, txt: 'rate not published', none: true, what, ...o });
const DISSECTION = {
  p: 0.0006, txt: '0.06%',
  what: '1,294 iatrogenic dissections in 2,219,991 cardiac operations',
  by: 'Williams et al., Ann Thorac Surg 2010', url: 'https://doi.org/10.1016/j.athoracsur.2010.05.023',
};
const SUCKDOWN = none('Described as frequent during bypass, but no study found reports how often');

export const COMPLICATIONS = [
  {
    id: 'suckdown',
    title: 'Venous suck-down & cannula chatter',
    short: 'Venous suck-down',
    rates: { 'heart-transplant': [SUCKDOWN], cabg: [SUCKDOWN] },
    cases: ['heart-transplant', 'cabg'],
    techs: { cabg: ['on'] },
    desc: 'Negative venous pressure, violent line chatter, and falling CPB flow requiring reservoir volume and cannula repositioning.',
  },
  {
    id: 'dissection',
    title: 'Iatrogenic aortic dissection',
    titleCabg: 'Iatrogenic aortic dissection (calcified plaque)',
    short: 'Aortic dissection',
    rates: { 'heart-transplant': [DISSECTION], cabg: [DISSECTION] },
    cases: ['heart-transplant', 'cabg'],
    techs: { cabg: ['on'] },
    desc: 'The aortic wall splits where the cannula goes in. The arterial line has to move to the femoral or axillary artery, then the tear is repaired.',
  },
  {
    id: 'leak',
    title: 'Post-unclamp aortic anastomotic leak',
    titleCabg: 'Proximal SVG–aortic anastomotic leak',
    short: 'Anastomotic leak',
    rates: {
      'heart-transplant': [{
        p: 0.013, txt: '~1.3%', est: true,
        what: 'Estimate: 7.6% re-explored for bleeding (62 of 813 transplants) × 17% of bleeding sources at an anastomosis, a share measured in coronary surgery',
        by: 'Kim et al., Korean Circ J 2026', url: 'https://doi.org/10.4070/kcj.2025.0405',
      }],
      cabg: [{
        p: 0.0065, txt: '~0.65%', est: true,
        what: 'Estimate: 3.8% re-explored for bleeding (1,071 of 27,957) × 17% of bleeding sources at an anastomosis',
        by: 'Dimberg et al., Interact Cardiovasc Thorac Surg 2019', url: 'https://doi.org/10.1093/icvts/ivy245',
      }],
    },
    cases: ['heart-transplant', 'cabg'],
    techs: { cabg: ['on'] },
    desc: 'Bleeding from the aortic suture line after reperfusion. The pump flow is turned down for a moment and an extra stitch goes in.',
  },
  {
    id: 'tee_crisis',
    title: 'Dynamic TEE finding (LV air / RV failure)',
    titleCabg: 'Dynamic TEE finding (LIMA spasm / RCA air)',
    short: 'Dynamic TEE crisis',
    rates: {
      'heart-transplant': [
        {
          k: 'tee_air', label: 'LV air', p: 0.077, txt: '7.7%',
          what: 'Air pocket aspirated from the LV apex in 1 of 13 open-heart operations; TEE showed some air there in 9 of 13',
          by: 'Orihashi et al., Ann Thorac Surg 1993', url: 'https://doi.org/10.1016/0003-4975(93)91089-6',
        },
        {
          k: 'tee_rv', label: 'RV failure', p: 0.016, txt: '1.6%',
          what: 'Isolated right ventricular graft dysfunction, pooled from 36 studies',
          by: 'Buchan et al., J Heart Lung Transplant 2021', url: 'https://doi.org/10.1016/j.healun.2021.03.015',
        },
      ],
      cabg: [
        {
          k: 'tee_rv', label: 'LIMA spasm', p: 0.0043, txt: '0.43%',
          what: 'Perioperative spasm of grafts or coronary arteries, all CABG (figure quoted by a case report)',
          by: 'Vyas et al., Cureus 2020', url: 'https://doi.org/10.7759/cureus.7045',
        },
        none('Air is often seen on TEE after CABG, but no study found reports how often it blocks the right coronary', { k: 'tee_air', label: 'RCA air' }),
      ],
    },
    cases: ['heart-transplant', 'cabg'],
    techs: { cabg: ['on'] },
    desc: 'Unplanned TEE discovery before weaning requiring targeted rescue and repeat echo.',
  },
  // --- Vascular cases. `last` = latest phase you can start from and still meet the emergency.
  {
    id: 'cea_brady',
    title: 'Carotid sinus reflex (heart rate 38)',
    short: 'Carotid sinus reflex',
    rates: { 'carotid-cea': [{
      p: 0.039, txt: '3.9%',
      what: 'Atropine needed during surgery (heart rate below 50) in 5 of 129 patients',
      by: 'Çetinkaya et al., Medicine 2025', url: 'https://doi.org/10.1097/MD.0000000000041353',
    }] },
    cases: ['carotid-cea'],
    last: 0,
    desc: 'Sudden bradycardia and hypotension while dissecting the bifurcation: stop the traction, then atropine and a vasopressor.',
  },
  {
    id: 'cea_eeg_drop',
    title: 'EEG drop after clamping',
    short: 'EEG drop',
    rates: { 'carotid-cea': [{
      p: 0.16, txt: '16%',
      what: 'Ischemic EEG changes at clamping, 219 endarterectomies under general anesthesia',
      by: 'Whittemore et al., Ann Surg 1983', url: 'https://doi.org/10.1097/00000658-198306000-00009',
    }] },
    cases: ['carotid-cea'],
    last: 2,
    desc: 'The hemisphere does not tolerate the clamp: raise the pressure at once and insert a carotid shunt.',
  },
  {
    id: 'cea_flap',
    title: 'Loose distal intimal flap',
    short: 'Intimal flap',
    rates: { 'carotid-cea': [{
      p: 0.021, txt: '2.1%',
      what: 'Distal intimal flap found and repaired before closure, series of 1,600 endarterectomies',
      by: 'Sharpe et al., Eur J Vasc Endovasc Surg 2012', url: 'https://doi.org/10.1016/j.ejvs.2011.09.011',
    }] },
    cases: ['carotid-cea'],
    last: 3,
    desc: 'The step at the end of the plaque lifts with flow and has to be tacked with 7-0 Prolene before closing.',
  },
  {
    id: 'cea_patch_leak',
    title: 'Suture line leak after declamping',
    short: 'Suture line leak',
    rates: { 'carotid-cea': [{
      p: 0.0047, txt: '0.47%',
      what: 'Suture line bleeding that needed urgent revision, 41 of 8,743 endarterectomies (75% eversion)',
      by: 'Chiesa et al., HSR Proc Intensive Care Cardiovasc Anesth 2009', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3484556/',
    }] },
    cases: ['carotid-cea'],
    last: 4,
    desc: 'Arterial jet from the patch or from the reimplanted artery: ease the pressure down and place a 6-0 rescue stitch.',
  },
  {
    id: 'fp_pop_bleed',
    title: 'Popliteal vein bleeding',
    short: 'Popliteal vein bleeding',
    rates: { 'fempop-bypass': [none('Known hazard of the exposure, but no study found reports how often')] },
    cases: ['fempop-bypass'],
    last: 2,
    desc: 'Dark blood fills the popliteal space during exposure: finger pressure, suction, and a 6-0 lateral repair.',
  },
  {
    id: 'fp_anast_leak',
    title: 'Proximal anastomosis leak',
    short: 'Anastomosis leak',
    rates: { 'fempop-bypass': [{
      p: 0.015, txt: '1.5%',
      what: 'Bleeding from any site that needed a return to theatre, 2,336 leg bypasses with cryopreserved vein',
      by: 'Cheng et al., J Vasc Surg 2025', url: 'https://doi.org/10.1016/j.jvs.2025.04.001',
    }] },
    cases: ['fempop-bypass'],
    last: 4,
    desc: 'The vein hood sprays when the clamps come off: clamp the common femoral briefly and place a 6-0 rescue stitch.',
  },
  {
    id: 'fp_twist',
    title: 'Graft twisted in the tunnel',
    short: 'Twisted graft',
    rates: { 'fempop-bypass': [{
      p: 0.009, txt: '0.9%',
      what: 'Graft kinked or twisted in 2 of 214 leg vein bypasses, 209 of them reversed vein',
      by: 'Mills et al., Am J Surg 1992', url: 'https://doi.org/10.1016/s0002-9610(05)81190-0',
    }] },
    cases: ['fempop-bypass'],
    last: 4,
    desc: 'Weak Doppler and an ink line that spirals around the vein: turn the graft back and check it again.',
  },
  {
    id: 'fp_valve',
    title: 'Stuck valve & missed branch',
    short: 'Stuck valve',
    rates: { 'fempop-bypass': [{
      p: 0.019, txt: '1.9%',
      what: 'Mid-graft stenosis at a valve or a tied branch in 4 of 214 leg vein bypasses',
      by: 'Mills et al., Am J Surg 1992', url: 'https://doi.org/10.1016/s0002-9610(05)81190-0',
    }] },
    cases: ['fempop-bypass'],
    last: 4,
    desc: 'A scarred leaflet narrows the vein and an open branch steals flow: valvulotome, 2-0 silk, repeat Doppler.',
  },
  // --- CABG off-pump
  {
    id: 'op_isch',
    title: 'Ischemia when the LAD is snared',
    short: 'LAD ischemia',
    rates: { cabg: [none('Known to happen while the coronary is occluded, but no study found reports how often')] },
    cases: ['cabg'], techs: { cabg: ['off'] },
    last: 2,
    desc: 'ST segments rise while the coronary is closed: raise the pressure and put a shunt in the artery.',
  },
  {
    id: 'op_collapse',
    title: 'Hemodynamic collapse on positioning',
    short: 'Collapse on positioning',
    rates: { cabg: [{
      p: 0.025, txt: '2.5%',
      what: 'Bleeding or hemodynamic instability severe enough to convert to bypass, 797 of 31,361 off-pump operations',
      by: 'Ueki et al., Semin Thorac Cardiovasc Surg 2020', url: 'https://doi.org/10.1053/j.semtcvs.2020.08.019',
    }] },
    cases: ['cabg'], techs: { cabg: ['off'] },
    last: 3,
    desc: 'The pressure falls to 45 when the heart is moved: lay it back, refill it and support the pressure.',
  },
  {
    id: 'op_leak',
    title: 'Proximal SVG–aortic anastomotic leak',
    short: 'Anastomotic leak',
    rates: { cabg: [{
      p: 0.0065, txt: '~0.65%', est: true,
      what: 'Estimate, all CABG: 3.8% re-explored for bleeding (1,071 of 27,957) × 17% of bleeding sources at an anastomosis',
      by: 'Dimberg et al., Interact Cardiovasc Thorac Surg 2019', url: 'https://doi.org/10.1093/icvts/ivy245',
    }] },
    cases: ['cabg'], techs: { cabg: ['off'] },
    last: 3,
    desc: 'The vein hood sprays when the side clamp comes off: ease the pressure and place a 6-0 rescue stitch.',
  },
  // --- Pediatric cases. A rate with `tech` applies only to that technique.
  {
    id: 'coa_chyle',
    title: 'Chyle leak from the thoracic duct',
    short: 'Chyle leak',
    rates: { 'coarctation': [{
      p: 0.028, txt: '2.8%',
      what: 'Chylothorax after coarctation repair in children without a genetic syndrome, STS database',
      by: 'Chew et al., Ann Thorac Surg 2019', url: 'https://doi.org/10.1016/j.athoracsur.2019.05.047',
    }] },
    cases: ['coarctation'],
    last: 1,
    desc: 'Milky fluid wells up beside the aorta: find the open lymphatic and tie it on both sides.',
  },
  {
    id: 'coa_leak',
    title: 'Suture line leak after declamping',
    short: 'Suture line leak',
    rates: { 'coarctation': [none('Known hazard of any aortic suture, but no study found reports how often in infants')] },
    cases: ['coarctation'],
    last: 4,
    desc: 'A jet from the aortic suture in a baby with 300 mL of blood: finger, lower pressure, one 7-0 stitch.',
  },
  {
    id: 'coa_grad',
    title: 'Residual gradient across the repair',
    short: 'Residual gradient',
    rates: { 'coarctation': [{
      p: 0.015, txt: '1.5%',
      what: 'Early arch revision in 3 of 201 repairs, 2 of them during the same operation (extended end-to-end)',
      by: 'Kaushal et al., Ann Thorac Surg 2009', url: 'https://doi.org/10.1016/j.athoracsur.2009.08.035',
    }] },
    cases: ['coarctation'],
    last: 4,
    desc: 'The leg pressure stays 28 mmHg lower than the arm: clamp again, widen the narrow corner, measure again.',
  },
  {
    id: 'coa_bp',
    title: 'Paradoxical hypertension',
    short: 'Paradoxical hypertension',
    rates: { 'coarctation': [{
      p: 0.56, txt: '56%',
      what: 'High pressure right after repair in a review of 25 patients of all ages; probably less common in newborns',
      by: 'Fox et al., Ann Thorac Surg 1980', url: 'https://doi.org/10.1016/s0003-4975(10)61651-7',
    }] },
    cases: ['coarctation'],
    last: 5,
    desc: 'Pressure shoots up on a fresh suture line once the obstruction is gone: short-acting vasodilator or beta-blocker.',
  },
  {
    id: 'py_desat',
    title: 'Desaturation under anesthesia',
    short: 'Desaturation',
    rates: { 'pyloromyotomy': [{
      p: 0.11, txt: '11%',
      what: 'Hypoxemia during surgery in 43 of 406 infants operated on for pyloric stenosis',
      by: 'van den Bunder et al., Eur J Pediatr Surg 2023', url: 'https://doi.org/10.1055/a-1984-9803',
    }] },
    cases: ['pyloromyotomy'],
    last: 1,
    desc: 'Saturation falls to 80%: take the pressure off the diaphragm, then let anesthesia reopen the lungs.',
  },
  {
    id: 'py_perf',
    title: 'Mucosal perforation',
    short: 'Mucosal perforation',
    rates: { 'pyloromyotomy': [
      { tech: 'open', p: 0.008, txt: '0.8%', what: '8 per 1,000 open operations, seven randomized trials with 720 infants', by: 'Staerkle et al., Cochrane Database Syst Rev 2021', url: 'https://doi.org/10.1002/14651858.CD012827.pub2' },
      { tech: 'lap', p: 0.013, txt: '1.3%', what: '13 per 1,000 laparoscopic operations, seven randomized trials with 720 infants', by: 'Staerkle et al., Cochrane Database Syst Rev 2021', url: 'https://doi.org/10.1002/14651858.CD012827.pub2' },
    ] },
    cases: ['pyloromyotomy'],
    last: 2,
    desc: 'A bubble and a drop of bile at the duodenal end: close the hole, cover it with omentum, test again.',
  },
  {
    id: 'py_incomplete',
    title: 'Incomplete myotomy',
    short: 'Incomplete myotomy',
    rates: { 'pyloromyotomy': [
      { tech: 'open', p: 0.008, txt: '0.8%', what: 'Insufficient myotomy in pooled open series', by: 'Caceres & Liu, JSLS 2003 (pooled series)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3015479/' },
      { tech: 'lap', p: 0.024, txt: '2.4%', what: 'Incomplete pyloromyotomy in 6 of 247 laparoscopic operations, four randomized trials', by: 'Staerkle et al., Cochrane Database Syst Rev 2021', url: 'https://doi.org/10.1002/14651858.CD012827.pub2' },
    ] },
    cases: ['pyloromyotomy'],
    last: 2,
    desc: 'The two halves still move together: extend the cut onto the antrum and spread again.',
  },
  {
    id: 'cs_plunge',
    title: 'Perforator plunge',
    short: 'Perforator plunge',
    rates: { 'chronic-subdural': [{
      p: 0.0054, txt: '0.54%',
      what: 'The automatic clutch failed to stop the drill in 9 of 1,652 cranial procedures',
      by: 'Vogel et al., J Neurosurg 2011', url: 'https://doi.org/10.3171/2011.3.jns101310',
    }] },
    cases: ['chronic-subdural'],
    techs: { 'chronic-subdural': ['power'] },
    last: 2,
    desc: 'The clutch does not release and the bit goes through the dura: wash the hole, find the torn vessel, seal it.',
  },
  {
    id: 'cs_seiz',
    title: 'Seizure',
    short: 'Seizure',
    rates: { 'chronic-subdural': [{
      p: 0.054, txt: '5.4%',
      what: 'Seizures within three weeks of burr hole drainage in 7 of 128 patients. The game brings them into the operation',
      by: 'Chen et al., J Clin Neurosci 2004', url: 'https://doi.org/10.1016/j.jocn.2004.03.019',
    }] },
    cases: ['chronic-subdural'],
    last: 3,
    desc: 'The right arm starts to jerk: hands out of the wound, oxygen, then a benzodiazepine.',
  },
  {
    id: 'cs_bleed',
    title: 'Fresh bleeding from the scalp',
    short: 'Fresh bleeding',
    rates: { 'chronic-subdural': [{
      p: 0.026, txt: '2.6%',
      what: 'Acute subdural hematoma from incomplete hemostasis of the scalp in 13 of 500 patients',
      by: 'Mori & Maeda, Neurol Med Chir 2001', url: 'https://doi.org/10.2176/nmc.41.371',
    }] },
    cases: ['chronic-subdural'],
    last: 4,
    desc: 'The washout turns bright red: a skin edge has opened again and drips into the hole. Dry it, then wash again.',
  },
  {
    id: 'cs_air',
    title: 'Tension pneumocephalus',
    short: 'Trapped air',
    rates: { 'chronic-subdural': [{
      p: 0.008, txt: '0.8%',
      what: 'Tension pneumocephalus after burr hole drainage in 4 of 500 patients',
      by: 'Mori & Maeda, Neurol Med Chir 2001', url: 'https://doi.org/10.2176/nmc.41.371',
    }] },
    cases: ['chronic-subdural'],
    last: 4,
    desc: 'Air trapped inside the head presses on the brain: draw it out and fill the space with saline.',
  },
  {
    id: 'vp_miss',
    title: 'Catheter misses the ventricle',
    short: 'Missed ventricle',
    rates: { 'vp-shunt': [{
      p: 0.058, txt: '5.8%',
      what: 'Malpositioned catheters in 10 freehand shunt operations, 5.8% of the freehand group',
      by: 'Leu et al., J Neurol Surg A 2021', url: 'https://doi.org/10.1055/s-0040-1714388',
    }] },
    cases: ['vp-shunt'],
    last: 2,
    desc: 'The stylet comes out and no fluid follows: take the catheter out, check both landmarks, one careful pass.',
  },
  {
    id: 'vp_block',
    title: 'Blocked valve',
    short: 'Blocked valve',
    rates: { 'vp-shunt': [{
      p: 0.039, txt: '3.9%',
      what: 'Valve malfunction in 9 of 232 adults with a new shunt, found during a follow-up of 33 months on average. The game brings it into the operation',
      by: 'Nigim et al., Asian J Neurosurg 2014', url: 'https://doi.org/10.4103/1793-5482.136717',
    }] },
    cases: ['vp-shunt'],
    last: 4,
    desc: 'Nothing drips from the lower end: test above the valve, flush below it, change the valve.',
  },
  {
    id: 'vp_extra',
    title: 'Catheter outside the peritoneum',
    short: 'Outside the peritoneum',
    rates: { 'vp-shunt': [{
      p: 0.026, txt: '2.6%',
      what: 'Malposition of the lower catheter in 2 of 77 open operations, found later because of abdominal pain. The game brings it into the operation',
      by: 'Nigim et al., Asian J Neurosurg 2014', url: 'https://doi.org/10.4103/1793-5482.136717',
    }] },
    cases: ['vp-shunt'],
    techs: { 'vp-shunt': ['open'] },
    last: 5,
    desc: 'The catheter curls up in the wall of the abdomen: take it out, find the real opening, feed it in again.',
  },
  {
    id: 'vp_bowel',
    title: 'Hole in the bowel',
    short: 'Bowel injury',
    rates: { 'vp-shunt': [{
      p: 0.0049, txt: '0.5%',
      what: 'Small bowel injured in 2 of 405 laparoscopic shunt operations, and repaired at once',
      by: 'Alyeldien et al., Int J Surg 2016', url: 'https://doi.org/10.1016/j.ijsu.2016.07.052',
    }] },
    cases: ['vp-shunt'],
    techs: { 'vp-shunt': ['lap'] },
    last: 5,
    desc: 'The first look with the camera shows a hole in a loop of bowel under the trocar: hold the loop, sew the hole, then bring the catheter in.',
  },
  {
    id: 'vp_hem',
    title: 'Bleeding along the catheter',
    short: 'Bleeding in the brain',
    rates: { 'vp-shunt': [{
      p: 0.0585, txt: '5.85%',
      what: 'Bleeding inside the skull after a ventriculoperitoneal shunt in 49 of 838 patients',
      by: 'Wang et al., Sci Rep 2025', url: 'https://doi.org/10.1038/s41598-025-08799-1',
    }] },
    cases: ['vp-shunt'],
    last: 6,
    desc: 'The CT after two hours shows blood along the catheter: examine him, then choose between watching and operating.',
  },
  {
    id: 'vp_over',
    title: 'Overdrainage',
    short: 'Overdrainage',
    rates: { 'vp-shunt': [{
      p: 0.12, txt: '12%',
      what: 'Subdural hematoma within three months in 6 of 49 patients with an open shunt',
      by: 'Luciano et al., N Engl J Med 2025', url: 'https://doi.org/10.1056/NEJMoa2503109',
    }] },
    cases: ['vp-shunt'],
    last: 6,
    desc: 'Headache on standing and a thin layer of blood over the brain at six weeks: change the valve setting from outside, then scan again.',
  },
  {
    id: 'ed_deter',
    title: 'Herniation before the bone is open',
    short: 'Herniation',
    rates: { 'acute-epidural': [{
      p: 0.22, txt: '22%',
      what: 'Neurological deterioration after reaching the hospital in 19 of 85 operated patients. The game brings it into the operation',
      by: 'Marchesini et al., Brain Spine 2026', url: 'https://doi.org/10.1016/j.bas.2026.105963',
    }] },
    cases: ['acute-epidural'],
    last: 1,
    desc: 'The pulse falls, the pressure climbs and the second pupil opens: buy time with CO₂ and mannitol, then suck clot through the first hole.',
  },
  {
    id: 'ed_dural',
    title: 'Dura torn by the craniotome',
    short: 'Dural tear',
    rates: { 'acute-epidural': [{
      p: 0.30, txt: '30%',
      what: 'Accidental dural tears in 30 of 100 craniotomies of every kind and with every tool, 64 of them for lesions inside the brain. The game gives them to the powered craniotome',
      by: 'Engelhardt et al., Zentralbl Neurochir 2005', url: 'https://doi.org/10.1055/s-2005-836476',
    }] },
    cases: ['acute-epidural'],
    techs: { 'acute-epidural': ['power'] },
    last: 2,
    desc: 'Clear fluid leaks from under the bone edge: take the clot out, then close the tear with a patch of pericranium.',
  },
  {
    id: 'ed_hypo',
    title: 'Low blood pressure at decompression',
    short: 'Low pressure',
    rates: { 'acute-epidural': [{
      p: 0.38, txt: '38%',
      what: 'Low blood pressure at any time during emergency surgery for moderate to severe head injury, with any clot, in 384 of 1,018 patients, 17 to 67% depending on the study. The game places it at decompression',
      by: 'Gomez et al., Anesth Analg 2026', url: 'https://doi.org/10.1213/ane.0000000000008508',
    }] },
    cases: ['acute-epidural'],
    last: 3,
    desc: 'The clot comes out and the blood pressure falls: volume first, then a vasopressor.',
  },
  {
    id: 'ed_swell',
    title: 'Brain swelling after the clot is out',
    short: 'Brain swelling',
    rates: { 'acute-epidural': [{
      p: 0.076, txt: '7.6%',
      what: 'Swelling or bleeding from excess blood flow within 6 hours of evacuation in 12 of 157 patients, all with herniation before surgery. The game shows it during the operation',
      by: 'Huang et al., Front Neurol 2023', url: 'https://doi.org/10.3389/fneur.2023.1141395',
    }] },
    cases: ['acute-epidural'],
    last: 3,
    desc: 'The dura rises, tight, through the opening: head up, CO₂ down, cold saline, mannitol, and the dura stays closed.',
  },
  {
    id: 'ed_rebleed',
    title: 'Bleeding starts again',
    short: 'Rebleeding',
    rates: { 'acute-epidural': [{
      p: 0.144, txt: '14.4%',
      what: 'Bleeding again after craniotomy, from any source, in 14 of 97 patients. The game brings it into the operation and puts it at the meningeal artery',
      by: 'Zhang et al., Front Neurol 2025', url: 'https://doi.org/10.3389/fneur.2025.1502408',
    }] },
    cases: ['acute-epidural'],
    last: 4,
    desc: 'Bright blood wells up from under the low edge: find the foramen spinosum and plug it with bone wax.',
  },
];

// La complicanza riguarda questo intervento, con questa tecnica? (senza tecnica: basta una qualsiasi)
export const applies = (c, procId, tech) => c.cases.includes(procId) && (!tech || !c.techs?.[procId] || c.techs[procId].includes(tech));
const rates = (c, procId, tech) => (c.rates[procId] || []).filter(r => !r.tech || !tech || r.tech === tech);

// Probabilita' che l'emergenza capiti in questo intervento (almeno una delle sue varianti)
export const rateOf = (c, procId, tech) => 1 - rates(c, procId, tech).reduce((q, r) => q * (1 - r.p), 1);
// Testo breve per il quaderno, e testo lungo con la fonte
export const badgeOf = (c, procId, tech) => rates(c, procId, tech).map(r => (r.label ? r.label + ' ' : '') + r.txt).join(' · ');
export const ratesOf = rates;
export const sourceOf = (c, procId, tech) => rates(c, procId, tech).map(r => `${r.label ? r.label + ': ' : ''}${r.what}${r.by ? ` (${r.by})` : ''}.`).join(' ');

export const DEFAULT_SCENARIO = () => ({
  preset: 'basic',        // 'basic' | 'advanced' | 'custom'
  trigger: 'always',      // in custom mode: 'always' (100% drill) | 'incidence' (weighted %)
  flags: Object.fromEntries(COMPLICATIONS.map(c => [c.id, true])),
  pfo: 'auto',            // 'auto' (25% HTx) | 'on' | 'off'
  tech: {},               // chosen technique per case, e.g. { 'carotid-cea': 'eea' }
});

export function normalizeScenario(raw) {
  const base = DEFAULT_SCENARIO();
  if (!raw || typeof raw !== 'object') return base;
  const preset = ['basic', 'advanced', 'custom'].includes(raw.preset) ? raw.preset : 'basic';
  const trigger = raw.trigger === 'incidence' ? 'incidence' : 'always';
  const pfo = ['auto', 'on', 'off'].includes(raw.pfo) ? raw.pfo : 'auto';
  const flags = { ...base.flags };
  if (raw.flags && typeof raw.flags === 'object') {
    for (const c of COMPLICATIONS) {
      if (c.id in raw.flags) flags[c.id] = !!raw.flags[c.id];
    }
  }
  const tech = {};
  if (raw.tech && typeof raw.tech === 'object') {
    for (const k in raw.tech) if (/^[a-z-]{3,30}$/.test(k) && /^[a-z]{2,8}$/.test(raw.tech[k])) tech[k] = raw.tech[k];
  }
  return { preset, trigger, flags, pfo, tech };
}

/**
 * Resolves which complications are armed for a given run based on preset, published incidence,
 * and starting phase.
 * Returns { pfo: 0|1, armed: { suckdown, dissection, leak, tee_air, tee_rv } } for cardiac cases,
 * and { armed: { <complication id>: bool } } for cases whose crises are declared in CRISES.
 */
export function rollScenario(scenarioInput, proc, startPhase = 0) {
  const sc = normalizeScenario(scenarioInput);
  const isCabg = proc.id === 'cabg';

  // PFO resolution (Heart Transplant only). 25%: 25.4% of 965 autopsied hearts between the 4th and
  // 8th decade (Hagen et al., Mayo Clin Proc 1984, doi 10.1016/s0025-6196(12)60336-x)
  let pfo = 0;
  if (proc.hasPFO) {
    if (sc.preset === 'custom') {
      pfo = sc.pfo === 'on' ? 1 : sc.pfo === 'off' ? 0 : (Math.random() < 0.25 ? 1 : 0);
    } else {
      pfo = Math.random() < 0.25 ? 1 : 0;
    }
  }

  const armed = { suckdown: false, dissection: false, leak: false, tee_air: false, tee_rv: false };
  if (sc.preset === 'basic') return { pfo, armed };

  const eligible = (id) => {
    const def = COMPLICATIONS.find(c => c.id === id);
    if (!def || !applies(def, proc.id, proc.technique)) return false;
    if (def.last !== undefined && startPhase > def.last) return false;
    // Skip crises whose trigger phase was already skipped by "Start from phase"
    if (id === 'dissection' && startPhase > 1) return false;
    if (id === 'suckdown' && startPhase > 2) return false;
    if (id === 'leak' && startPhase > (isCabg ? 4 : 5)) return false;
    if (id === 'tee_crisis' && startPhase > (isCabg ? 4 : 5)) return false;
    return true;
  };

  const rollOne = (c) => {
    if (!eligible(c.id)) return false;
    if (sc.preset === 'custom') {
      if (!sc.flags[c.id]) return false;
      return sc.trigger === 'always' ? true : Math.random() < rateOf(c, proc.id, proc.technique);
    }
    // Advanced preset: roll by published incidence
    return Math.random() < rateOf(c, proc.id, proc.technique);
  };

  const chosen = {};
  for (const c of COMPLICATIONS) chosen[c.id] = rollOne(c);

  // In Advanced mode at least 1 crisis always occurs if any are eligible. The real rates are low,
  // so this is what makes most runs eventful: the pick keeps the real proportions between crises.
  if (sc.preset === 'advanced' && !Object.values(chosen).some(Boolean)) {
    const pool = COMPLICATIONS.filter(c => eligible(c.id));
    if (pool.length) {
      const total = pool.reduce((s, c) => s + rateOf(c, proc.id, proc.technique), 0);
      let r = Math.random() * total;
      let pick = pool[0];
      for (const c of pool) { r -= rateOf(c, proc.id, proc.technique); if (r <= 0) { pick = c; break; } }
      chosen[pick.id] = true;
    }
  }

  if (proc.CRISES) {
    for (const k in proc.CRISES) armed[k] = !!chosen[k];
    return { pfo, armed };
  }

  armed.suckdown = !!chosen.suckdown;
  armed.dissection = !!chosen.dissection;
  armed.leak = !!chosen.leak;
  if (chosen.tee_crisis) {
    // One of the two TEE findings: by their real rates, or 50/50 when the user drills it at 100%
    const parts = COMPLICATIONS.find(c => c.id === 'tee_crisis').rates[proc.id];
    const air = parts.find(r => r.k === 'tee_air').p, rv = parts.find(r => r.k === 'tee_rv').p;
    const drill = sc.preset === 'custom' && sc.trigger === 'always';
    if (Math.random() < (drill ? 0.5 : air / (air + rv))) armed.tee_air = true;
    else armed.tee_rv = true;
  }

  return { pfo, armed };
}

export function scenarioSummary(raw, procId = null, tech = null) {
  const sc = normalizeScenario(raw);
  if (sc.preset === 'basic') return 'Basic (standard protocol)';
  if (sc.preset === 'advanced') return 'Advanced (incidence-weighted crises)';
  const active = COMPLICATIONS.filter(c => sc.flags[c.id] && (!procId || applies(c, procId, tech))).map(c => c.short);
  const modeLbl = sc.trigger === 'always' ? 'drill' : 'weighted %';
  return active.length ? `Custom (${active.length} · ${modeLbl})` : 'Custom (no crises)';
}

/**
 * Build procedure-compatible crisis actions, orders, failure definitions, and voice lines
 * so every procedure natively supports its own emergencies: 4 for the cardiac cases, 4 for each vascular case.
 */
export function buildCrisisPack(procId) {
  if (procId === 'carotid-cea') return carotidPack();
  if (procId === 'fempop-bypass') return fempopPack();
  if (procId === 'coarctation') return coarctPack();
  if (procId === 'pyloromyotomy') return pyloricPack();
  if (procId === 'chronic-subdural') return subduralPack();
  if (procId === 'vp-shunt') return shuntPack();
  if (procId === 'acute-epidural') return epiduralPack();
  const isCabg = procId === 'cabg';
  const phBypass = 1;
  const phChatter = 2;
  const phReperf = isCabg ? 4 : 5;
  const venTarget = isCabg ? 'canRa' : 'canIvc';
  const venCam = isCabg ? 'main' : 'low';
  const leakTarget = isCabg ? 'aorto' : 'root';
  const leakCam = isCabg ? 'aortotomy' : 'vessels';
  const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, crisis: true, ...o });

  const FAIL = {
    suckdown_ignore: {
      sev: 2,
      t: 'Venous chatter & hypoperfusion',
      m: 'The venous line is sucking down and CPB flow has dropped below 3.5 L/min. Add volume via Perfusion and reposition the venous cannula before continuing.',
      bl: 60,
    },
    diss_press: {
      sev: 3,
      t: 'Catastrophic aortic rupture',
      m: 'You sutured or pressurized a dissecting ascending aorta under full line pressure. Always halt ascending aortic perfusion and switch to femoral/axillary true-lumen return first.',
    },
    diss_ignore: {
      sev: 3,
      t: 'Type A dissection propagation',
      m: 'Starting bypass or clamping across an unrepaired iatrogenic aortic dissection propagates the false lumen into the arch and coronaries.',
    },
    leak_tear: {
      sev: 2,
      t: isCabg ? 'Proximal hood tore under pressure' : 'Aortic wall tore under pressure',
      m: isCabg
        ? 'Stitching a pressurized proximal vein graft hood tears the aortic rim. Ask Perfusion to turn the flow down before you place a 6-0 stitch.'
        : 'Stitching a pressurized ascending aorta tears the friable rim. Ask Perfusion to turn the flow down before you place the stitch.',
      bl: 280,
    },
    leak_ignore: {
      sev: 2,
      t: 'Active anastomotic hemorrhage',
      m: isCabg
        ? 'Blood is jetting from the proximal SVG–aortic anastomosis. Have the pump flow turned down and place a 6-0 stitch before moving on.'
        : 'Blood is jetting from the aortic suture line. Have the pump flow turned down and place an extra stitch before moving on.',
      bl: 240,
    },
    tee_air_wean: isCabg
      ? {
          sev: 3,
          t: 'Right ventricular ischemia & arrest',
          m: 'You attempted to wean with active right coronary (RCA) air embolism on TEE. Have Perfusion raise the pressure to push the air through, vent the aortic root, and verify resolution on repeat TEE first.',
        }
      : {
          sev: 3,
          t: 'Massive air embolism on weaning',
          m: 'You attempted to wean with a retained LV apex air pocket visible on TEE. Always re-vent the aortic root and confirm clearance on repeat TEE first.',
        },
    tee_rv_wean: isCabg
      ? {
          sev: 2,
          t: 'Perioperative myocardial infarction',
          m: 'TEE showed new anterior wall hypokinesia with ST elevation from LIMA graft spasm. Give nitroglycerin and papaverine and confirm wall motion recovery on repeat TEE before weaning.',
        }
      : {
          sev: 2,
          t: 'Acute right ventricular collapse',
          m: 'TEE showed severe RV dilatation and tricuspid regurgitation. Start milrinone/epinephrine support and confirm improvement on repeat TEE before weaning.',
        },
  };

  const ACTIONS = [
    // --- 1. Iatrogenic Aortic Dissection from Cannulation / Plaque Fracture ---
    R('cr_ao_halt', phBypass, 'Perfusion', 'halt_ao', {
      iff: 'crisis:dissection',
      t: 'Move the arterial line to the femoral or axillary artery',
      how: 'Ask Perfusion to stop the flow through the ascending cannula and return the blood through the femoral or axillary artery.',
      why: 'The new site has to feed the true lumen of the aorta, or the brain, heart and kidneys lose their blood supply. Echo is used to confirm it.',
      src: 'SIN', src2: 'SHE',
      min: 4,
    }),
    {
      id: 'cr_ao_fix',
      ph: phBypass,
      type: 'place',
      tool: ['p40', 'p30'],
      pts: 'canAo',
      tol: 1.15,
      req: [['cr_ao_halt', 'diss_press']],
      iff: 'crisis:dissection',
      crisis: true,
      t: 'Repair the aortic tear on felt',
      how: '4-0 Prolene on Teflon felt. Mattress stitches across the tear at the cannulation site.',
      why: 'A short, localized tear can be sewn directly, and it is the quickest repair. A longer one needs a patch or a new segment of aorta.',
      src: 'SIN',
      cam: 'vessels',
      min: 6,
    },

    // --- 2. Venous Suck-Down & Cannula Chatter ---
    R('cr_vol', phChatter, 'Perfusion', 'vol_bolus', {
      iff: 'crisis:suckdown',
      t: 'Add volume',
      how: 'Ask Perfusion to add volume to the circuit.',
      why: 'Low blood volume is one of the listed causes of poor venous return, together with a badly placed cannula, an air lock and a kinked line.',
      src: 'DEC',
      min: 1,
    }),
    {
      id: 'cr_ven_adj',
      ph: phChatter,
      type: 'place',
      tool: ['mano'],
      pts: venTarget,
      tol: 1.4,
      iff: 'crisis:suckdown',
      crisis: true,
      t: 'Reposition the venous cannula',
      how: isCabg
        ? 'By hand. Pull back and rotate the two-stage atrial cannula slightly off the IVC wall.'
        : 'By hand. Reposition the IVC cannula 1 cm off the caval wall to clear the side holes.',
      why: 'When venous return is poor, repositioning the cannula helps most of the time.',
      src: 'DEC',
      cam: venCam,
      min: 1,
    },

    // --- 3. Active Post-Unclamp Anastomotic Leak & Rescue Repair ---
    R('cr_hypo', phReperf, 'Perfusion', 'drop_map', {
      iff: 'crisis:leak',
      t: 'Turn the pump flow down',
      how: 'Ask Perfusion to turn the flow down for a moment, then place your stitch.',
      why: 'High pressure is what injures an aorta while it is being handled. Surgeons keep it low when they cannulate, clamp and sew it.',
      src: 'SIN',
      min: 1,
    }),
    {
      id: 'cr_leak_fix',
      ph: phReperf,
      type: 'place',
      tool: isCabg ? ['p60', 'p50'] : ['p40', 'p50'],
      pts: leakTarget,
      tol: 1.25,
      req: [['cr_hypo', 'leak_tear']],
      iff: 'crisis:leak',
      crisis: true,
      t: isCabg ? 'Rescue stitch on the vein graft' : 'Rescue stitch on the aortic suture line',
      how: isCabg
        ? '6-0 Prolene. One extra stitch where the vein joins the aorta.'
        : '4-0 or 5-0 Prolene. One extra stitch across the bleeding point.',
      why: isCabg
        ? 'An extra stitch is how a bleeding coronary anastomosis was closed in the case cited here. 6-0 is the size used for the vein on the aorta.'
        : 'In a published series of aortic root operations, all four patients reopened for bleeding at the anastomosis were treated with additional sutures.',
      ...(isCabg ? { src: 'UME', src2: 'BAV' } : { src: 'BEN' }),
      cam: leakCam,
      min: 4,
    },

    // --- 4A. Dynamic TEE Finding A: HTx = Retained LV apex air | CABG = Right coronary (RCA) air embolism ---
    ...(isCabg ? [
      R('cr_rca_map', phReperf, 'Perfusion', 'raise_map', {
        iff: 'crisis:tee_air',
        t: 'Raise the perfusion pressure',
        how: 'Ask Perfusion to raise the pressure for a few minutes.',
        why: 'Air tends to go into the right coronary because it opens at the front of the aorta. Higher pressure pushes it through.',
        src: 'NEZ', src2: 'SAR',
        min: 1,
      }),
    ] : []),
    {
      id: 'cr_deair',
      ph: phReperf,
      type: 'place',
      tool: ['vent'],
      pts: 'root',
      tol: 1.25,
      iff: 'crisis:tee_air',
      crisis: true,
      t: isCabg ? 'Vent aortic root & clear RCA air' : 'Re-vent aortic root & clear LV air',
      how: isCabg
        ? 'Aortic root vent. Keep suction on the front of the ascending aorta.'
        : 'Aortic root vent. Keep it on suction while the heart fills.',
      why: isCabg
        ? 'The root vent takes out the air that is left, before it reaches a coronary.'
        : 'The vent stays on suction until echo shows no more air. Pockets at the tip of the ventricle can be hard to reach.',
      src: 'DEC',
      cam: 'vessels',
      min: 3,
    },
    R('cr_tee_air_ok', phReperf, 'Anesthesia', 'tee_recheck', {
      req: isCabg ? ['cr_rca_map', 'cr_deair'] : ['cr_deair'],
      iff: 'crisis:tee_air',
      t: isCabg ? 'Repeat TEE inferior/RV wall check' : 'Repeat TEE air clearance check',
      how: isCabg
        ? 'Ask Anesthesia to look at the right ventricle, the inferior wall and the ST segments again.'
        : 'Ask Anesthesia to look for air again in the left atrium, at the tip of the ventricle and in the aortic root.',
      why: isCabg
        ? 'Air in a coronary causes arrhythmias, ST elevation and a weak heart. Make sure all three are gone before you wean.'
        : 'Echo is the standard way to confirm that the air is out.',
      src: isCabg ? 'SAR' : 'DEC',
      min: 1,
    }),

    // --- 4B. Dynamic TEE Finding B: HTx = Acute RV failure | CABG = LIMA arterial graft spasm ---
    R('cr_rv_drug', phReperf, 'Anesthesia', 'rv_rescue', {
      iff: 'crisis:tee_rv',
      opt: isCabg
        ? [['Phenylephrine 200 mcg', 0], ['IV nitroglycerin + papaverine on the graft', 1], ['Esmolol 20 mg', 0]]
        : [['Esmolol 20 mg', 0], ['Milrinone + Epinephrine', 1], ['0.9% Saline 1 L', 0]],
      t: isCabg ? 'Relieve the mammary spasm' : 'Treat right ventricular failure',
      how: isCabg
        ? 'The front wall is barely moving and the ST segments are up: the mammary artery is in spasm. Choose what relaxes it.'
        : 'Echo shows a dilated right ventricle and a leaking tricuspid valve. Choose the drugs that help it.',
      why: isCabg
        ? 'Nitroglycerin into the vein and papaverine on the artery are both published treatments for this spasm. Vasoconstrictors are one of its causes.'
        : 'Milrinone lowers the resistance in the lungs and strengthens the heartbeat. Epinephrine adds strength and pressure.',
      bad: isCabg
        ? 'That does not relax the artery. You need vasodilators: nitroglycerin and papaverine.'
        : 'That does not help a failing right ventricle. It needs lower resistance in the lungs and more strength: milrinone and epinephrine.',
      ...(isCabg ? { src: 'VYA', src2: 'BAI' } : { src: 'ANA' }),
      min: 2,
    }),
    R('cr_tee_rv_ok', phReperf, 'Anesthesia', 'tee_recheck', {
      req: ['cr_rv_drug'],
      iff: 'crisis:tee_rv',
      t: isCabg ? 'Repeat TEE anterior wall & TTF check' : 'Repeat TEE ventricular check',
      how: isCabg
        ? 'Ask Anesthesia to look at the front wall and the ST segments again.'
        : 'Ask Anesthesia to look again at the size of the right ventricle, its free wall and the tricuspid valve.',
      why: isCabg
        ? 'This spasm can come back, and it can end in collapse or ventricular fibrillation. Make sure it is gone before you wean.'
        : 'Right ventricular failure is the most common reason a transplanted heart cannot come off bypass.',
      src: isCabg ? 'VYA' : 'ANA',
      min: 1,
    }),
  ];

  // Dynamic emergency voice orders (shown in team popups only while their crisis is active)
  const ORDERS = {
    Perfusion: [
      ['halt_ao', 'Arterial line to femoral/axillary', 'dissection'],
      ['vol_bolus', 'Add volume', 'suckdown'],
      ['drop_map', 'Turn the pump flow down', 'leak'],
      ...(isCabg ? [['raise_map', 'Raise the perfusion pressure', 'tee_air']] : []),
    ],
    Anesthesia: [
      ['rv_rescue', isCabg ? 'Relieve LIMA spasm (vasodilator)' : 'RV failure rescue (inodilator)', 'tee_rv'],
      ['tee_recheck', 'Repeat TEE check', ['tee_air', 'tee_rv']],
    ],
  };

  const SAY = {
    cr_ao_halt: 'Ascending line off, new arterial line running. Echo shows flow in the true lumen.',
    cr_vol: 'Volume is in. Now check the position of the venous cannula.',
    cr_hypo: 'Flow is down and the pressure is low. Place your stitch now.',
    cr_rca_map: 'Perfusion pressure is up. That should push the air through the right coronary.',
    cr_rv_drug: isCabg
      ? 'Nitroglycerin is running and papaverine is on the graft. The ST segments are coming down.'
      : 'Milrinone and low-dose epinephrine running. PA pressures easing and RV wall motion improving.',
    cr_tee_air_ok: isCabg
      ? 'Repeat TEE: Inferior wall and RV contractility recovered, ST segments back to baseline. Cleared to wean.'
      : 'Repeat TEE: LV apex and aortic root completely clear of air bubbles. Cleared to wean.',
    cr_tee_rv_ok: isCabg
      ? 'Repeat TEE: Anterior wall motion vigorous, ST segments normalized, LIMA–LAD flow brisk. Safe to wean.'
      : 'Repeat TEE: RV contractility recovered, tricuspid regurgitation down to mild. Safe to wean.',
  };

  return { FAIL, ACTIONS, ORDERS, SAY };
}
