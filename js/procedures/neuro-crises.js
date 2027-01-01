// Intraoperative emergencies of the neurosurgical cases. Same format as vascular-crises.js.
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, crisis: true, ...o });

export function subduralPack() {
  const FAIL = {
    plunge_ignore: { sev: 2, t: 'Bleeding below the drill', m: 'The bit cut the dura and the cortex. You went on without looking for the bleeding.', bl: 80 },
    seiz_ignore: { sev: 2, t: 'Seizure not treated', m: 'He is convulsing with an open skull. Nothing goes near the brain until the seizure stops.' },
    seiz_drug: { sev: 2, t: 'Seizure prolonged', m: 'A benzodiazepine comes first. Every minute lost makes the seizure harder to stop.' },
    bleed_ignore: { sev: 2, t: 'Acute subdural hematoma', m: 'Fresh blood is running from the scalp into the space you have just emptied. Find the source now, or he will need a second operation tonight.', bl: 90 },
    air_ignore: { sev: 3, t: 'Brain herniation', m: 'Trapped air was pressing on the brain. The pulse was slowing and the pressure climbing: it had to come out first.', out: 1 },
  };
  const ACTIONS = [
    { id: 'cr_pl_wash', ph: 2, type: 'place', tool: ['fisio'], pts: 'centro', tol: .6, iff: 'crisis:cs_plunge', crisis: true, t: 'Wash the hole and look', how: 'Warm saline into the hole. See what the bit has cut.', why: 'Plunging can tear the dura and injure the cortex below.', src: 'VOG', cam: 'hd_deep', min: 1 },
    { id: 'cr_pl_coag', ph: 2, type: 'place', tool: ['bipolare'], pts: 'centro', tol: .6, req: ['cr_pl_wash'], iff: 'crisis:cs_plunge', crisis: true, t: 'Seal the torn vessel', how: 'Bipolar forceps, low power, right on the bleeding point.', why: 'Bright blood means a torn vessel. The bipolar forceps closes it.', src: 'VUM', cam: 'hd_deep', min: 2 },
    R('cr_sz_air', 3, 'Anesthesia', 'airway', { iff: 'crisis:cs_seiz', t: 'Oxygen and airway first', how: 'Hands out of the wound. Ask for oxygen and an open airway.', why: 'The guideline starts with airway, breathing and circulation, before any drug.', src: 'AES', min: 1 }),
    R('cr_sz_drug', 3, 'Anesthesia', 'antisz', { iff: 'crisis:cs_seiz', req: ['cr_sz_air'], opt: [['Lorazepam 4 mg', 1], ['More local anesthetic', 0], ['Wait and watch', 0]], badKey: 'seiz_drug', t: 'Stop the seizure', how: 'Tell anesthesia which drug to give.', why: 'A benzodiazepine is the first choice, with the strongest evidence.', src: 'AES', bad: 'Start with a benzodiazepine: lorazepam, diazepam or midazolam.', min: 2 }),
    { id: 'cr_bl_stop', ph: 4, type: 'place', tool: ['bipolare'], pts: 'bordo', tol: .6, iff: 'crisis:cs_bleed', crisis: true, t: 'Find the bleeding in the scalp', how: 'Bipolar forceps. Two points on the skin edges have opened again.', why: 'After 500 operations, 13 patients had a fresh hematoma, all from a scalp wound that was not dry.', src: 'MOR', cam: 'hd', min: 2 },
    { id: 'cr_bl_wash', ph: 4, type: 'place', tool: ['fisio'], pts: 'centro', tol: .6, req: ['cr_bl_stop'], iff: 'crisis:cs_bleed', crisis: true, t: 'Wash the fresh blood out', how: 'Warm saline, until it runs clear again.', why: 'If the fluid stays bright red, the source is still open.', src: 'VUM', cam: 'hd_deep', min: 3 },
    { id: 'cr_air_out', ph: 4, type: 'place', tool: ['fisio'], pts: 'centro', tol: .6, iff: 'crisis:cs_air', crisis: true, t: 'Draw the air out', how: 'Syringe and soft catheter. Aspirate gently from the top of the cavity.', why: 'In the case described here, removing 20 to 30 mL of air woke the patient up again.', src: 'SHA', cam: 'hd_deep', min: 1 },
    { id: 'cr_air_fill', ph: 4, type: 'place', tool: ['fisio'], pts: 'colma', tol: .6, req: ['cr_air_out'], iff: 'crisis:cs_air', crisis: true, t: 'Fill it with saline again', how: 'Warm saline, slowly, until it brims over.', why: 'Complete replacement with saline keeps new air from getting in.', src: 'MOR', cam: 'hd_deep', min: 2 },
  ];
  const ORDERS = { Anesthesia: [['airway', 'Oxygen and airway', 'cs_seiz'], ['antisz', 'Stop the seizure', 'cs_seiz']] };
  const SAY = {
    cr_sz_air: 'Mask on, full oxygen. Saturation is climbing: 91, 95.',
    cr_sz_drug: 'Lorazepam is in. The arm is slowing down… it has stopped.',
  };
  const CRISES = {
    cs_plunge: {
      on: 'fora',
      say: [['First assistant', 'It did not stop! The clutch did not let go. We are through the dura.']],
      ban: ['Perforator plunge', 'Wash the hole, see what was cut, and seal it.', 6600],
      ooze: 'centro', bl: 60, pool: .05,
      leak: { at: 'centro', calm: 'cr_pl_wash', rate: [5, 2], vein: 1 },
      needs: ['cr_pl_wash', 'cr_pl_coag'],
      end: ['First assistant', 'Dry. A small cut in the dura, and the cortex looks fine.'],
      block: id => (/^(lamina|cera|arteria|dura)/.test(id) ? 'plunge_ignore' : null),
    },
    cs_seiz: {
      on: 'membrana',
      say: [['Anesthesia', 'Hands off! His right arm is jerking, and now his face. He is having a seizure.']],
      ban: ['Seizure', 'Stop touching the brain. Oxygen first, then tell Anesthesia what to give.', 6600],
      needs: ['cr_sz_air', 'cr_sz_drug'],
      end: ['Anesthesia', 'He is calm and breathing. You can go on.'],
      block: id => (/^(lembi|lento|caldo|lava)/.test(id) ? 'seiz_ignore' : null),
    },
    cs_bleed: {
      on: 'lava', poor: ['sta', 'bordi'],
      say: [['First assistant', 'It was clear, and now it is bright red. That is fresh blood.']],
      ban: ['Fresh bleeding under the dura', 'It comes from the scalp. Dry the skin edges, then wash again.', 6600],
      ooze: 'bordo', bl: 70, pool: .06,
      leak: { at: 'bordo', calm: 'cr_bl_stop', rate: [9, 2], vein: 1 },
      needs: ['cr_bl_stop', 'cr_bl_wash'],
      end: ['First assistant', 'Clear again. The edges are dry.'],
      block: id => (/^(dren|aria|spugna|conta|galea)/.test(id) ? 'bleed_ignore' : null),
    },
    cs_air: {
      on: 'aria',
      say: [['Anesthesia', 'He has stopped answering. Pressure 138, pulse 46. Something is pressing on the brain.']],
      ban: ['Tension pneumocephalus', 'Air is trapped inside the head. Draw it out, then fill the space with saline.', 7000],
      needs: ['cr_air_out', 'cr_air_fill'],
      end: ['Anesthesia', 'Pulse 72. He is opening his eyes again.'],
      block: id => (/^(spugna|conta|galea)/.test(id) ? 'air_ignore' : null),
    },
  };
  return { FAIL, ACTIONS, ORDERS, SAY, CRISES };
}
