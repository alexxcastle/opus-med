// Intraoperative emergencies of the acute epidural hematoma. Same format as neuro-crises.js.
const R = (id, ph, who, order, o) => ({ id, ph, type: 'request', who, order, crisis: true, ...o });

export function epiduralPack() {
  const FAIL = {
    det_ignore: { sev: 3, t: 'Brain herniation', m: 'The pulse was falling and the pressure climbing: the brain stem was being crushed. Ventilation, mannitol and the first hole could not wait.', out: 1 },
    det_osm: { sev: 2, t: 'Wrong drug', m: 'The guideline does not recommend steroids for head injury. At high doses more patients died.' },
    dur_ignore: { sev: 2, t: 'Dural tear left open', m: 'Spinal fluid keeps leaking through the hole. Close it before you go on.' },
    hypo_ignore: { sev: 3, t: 'Pressure lost', m: 'The systolic pressure stayed below 90, and you went on operating. In emergency surgery for head injury, patients with low pressure died almost three times as often.', out: 1 },
    hypo_dose: { sev: 2, t: 'Pressure falls further', m: 'At his age the guideline wants a systolic pressure of 110 or more. What he needs now is fluid and blood.' },
    sw_ignore: { sev: 2, t: 'The brain is swelling', m: 'You cannot close over a dura that is pushing out. Bring the pressure down first.' },
    sw_open: { sev: 3, t: 'The brain pushed out', m: 'You opened the dura over a swollen brain and it came out through the hole. The team that described this swelling kept it closed.', out: 1 },
    reb_ignore: { sev: 2, t: 'The hematoma is coming back', m: 'Bright blood is still welling up from under the bone. You cannot close over it.', bl: 120 },
  };
  const ACTIONS = [
    // peggiora prima dell'apertura dell'osso
    R('cr_ed_vent', 1, 'Anesthesia', 'ed_hv', { iff: 'crisis:ed_deter', t: 'Lower the CO₂, head up', how: 'Ask Anesthesia to ventilate a little faster and to raise the head of the table.', why: 'Mild hyperventilation and a raised head both bring the pressure in the skull down. Not for long, and never to 25.', src: 'SIB', src2: 'VLC', min: .5 }),
    R('cr_ed_osm', 1, 'Anesthesia', 'ed_osm', { iff: 'crisis:ed_deter', req: ['cr_ed_vent'], opt: [['Mannitol, second dose', 1], ['High-dose steroids', 0]], badKey: 'det_osm', t: 'Another osmotic dose', how: 'Tell Anesthesia what to give.', why: 'Without a pressure monitor, the guideline keeps mannitol for exactly this: signs of herniation, or a patient who is getting worse.', src: 'BTF', src2: 'MAR', bad: 'Steroids are not recommended after head injury. Mannitol, and watch the blood pressure.', min: .5 }),
    { id: 'cr_ed_suck', ph: 2, type: 'place', tool: ['edsucc'], pts: 'hole1', tol: .8, iff: 'crisis:ed_deter', req: ['cr_ed_osm', 'ed_h_inf'], crisis: true, t: 'Suck the clot through the first hole', how: 'Suction into the low temporal hole. Take out what comes.', why: 'In a published case, a boy of 12, draining the clot through one hole made the pupil smaller for ten minutes. That is the time you have to cut the flap.', src: 'HUA', src2: 'BIS', cam: 'ed_bone', min: 1 },
    // dura strappata dal craniotomo
    { id: 'cr_ed_du_see', ph: 3, type: 'place', tool: ['edtoppa'], pts: 'rimaC', tol: .8, iff: 'crisis:ed_dural', crisis: true, req: ['ed_mma'], t: 'Cover the tear', how: 'A piece of pericranium from the flap, laid over the hole.', why: 'In the series of 100 craniotomies the tears were sewn, in most cases together with a free piece of periosteum.', src: 'ENG', src2: 'VLC', cam: 'ed_deep', min: 2 },
    { id: 'cr_ed_du_fix', ph: 3, type: 'suture', tool: ['edseta'], rim: 'toppa', n: 6, tol: .5, iff: 'crisis:ed_dural', crisis: true, req: ['cr_ed_du_see'], t: 'Sew the patch in', how: 'Six small stitches around its edge.', why: 'A hole in the dura is a way out for spinal fluid and a way in for infection.', src: 'VLC', src2: 'ENG', cam: 'ed_deep', min: 5 },
    // pressione che crolla quando il cervello si decomprime
    R('cr_ed_vol', 3, 'Anesthesia', 'ed_vol', { iff: 'crisis:ed_hypo', opt: [['Fluid and blood, fast', 1], ['More mannitol', 0]], badKey: 'hypo_dose', t: 'Refill him', how: 'Tell Anesthesia what to give.', why: 'One study explains it like this: when the clot comes out, the nerves that kept the vessels tight can let go, and the pressure drops. First volume, then a vasopressor.', src: 'ZEW', src2: 'KRV', bad: 'Not now. His systolic pressure is below 90. Volume first.', min: 1 }),
    R('cr_ed_press', 3, 'Anesthesia', 'ed_press', { iff: 'crisis:ed_hypo', req: ['cr_ed_vol'], t: 'Support the pressure', how: 'Ask for phenylephrine. Systolic target: 110 or more.', why: 'It is reported as the vasopressor given most often during brain injury surgery. At his age the guideline sets the limit at 110.', src: 'KRV', src2: 'BTF', min: 1 }),
    // rigonfiamento da iperafflusso
    R('cr_ed_sw_co2', 3, 'Anesthesia', 'ed_hv', { iff: 'crisis:ed_swell', t: 'Head up, CO₂ down', how: 'Ask Anesthesia to raise the head and ventilate a little faster.', why: 'The team that described this swelling first ruled out another bleed with a CT in the operating room, then raised the head and hyperventilated.', src: 'HUA', src2: 'VLC', min: 1 }),
    { id: 'cr_ed_sw_ice', ph: 3, type: 'place', tool: ['fisio'], pts: 'lava', tol: .9, iff: 'crisis:ed_swell', crisis: true, req: ['cr_ed_sw_co2'], t: 'Ice-cold saline on the dura', how: 'Cold saline over the dura, in three places.', why: 'The same team covered the dura with ice-cold saline.', src: 'HUA', cam: 'ed_deep', min: 2 },
    R('cr_ed_sw_osm', 3, 'Anesthesia', 'ed_osm', { iff: 'crisis:ed_swell', req: ['cr_ed_sw_ice'], opt: [['Mannitol, dura closed', 1], ['Open the dura now', 0]], badKey: 'sw_open', t: 'Another osmotic dose', how: 'Tell the team what comes next.', why: 'The same team dehydrated the brain and did not open the dura. They warn that a hasty opening can end in disaster.', src: 'HUA', src2: 'VLC', bad: 'No. A swollen brain would push straight out through the opening.', min: 2 }),
    // l'arteria ricomincia da sotto il margine dell'osso
    { id: 'cr_ed_rb_see', ph: 4, type: 'place', tool: ['edspat'], pts: 'bordoinf', tol: .9, iff: 'crisis:ed_rebleed', crisis: true, t: 'Look under the low edge', how: 'Brain spatula. Press the dura down gently, at the low edge of the opening.', why: 'When no torn artery is left to seal, the blood can come straight from the foramen spinosum, at the base of the skull.', src: 'BIS', cam: 'ed_base', min: 1 },
    { id: 'cr_ed_rb_wax', ph: 4, type: 'place', tool: ['osscera'], pts: 'forame', tol: .55, iff: 'crisis:ed_rebleed', crisis: true, req: ['cr_ed_rb_see'], t: 'Plug the foramen spinosum', how: 'Bone wax, pressed into the small hole the artery comes from.', why: 'When the bleeding comes straight from the foramen, wax inside it stops the flow.', src: 'BIS', src2: 'VLC', cam: 'ed_base', min: 1 },
  ];
  const ORDERS = { Anesthesia: [['ed_hv', 'Head up, CO₂ down', 'ed_deter'], ['ed_osm', 'Osmotic dose', 'ed_deter'], ['ed_hv', 'Head up, CO₂ down', 'ed_swell'], ['ed_osm', 'Osmotic dose', 'ed_swell'], ['ed_vol', 'Fluid or mannitol?', 'ed_hypo'], ['ed_press', 'Vasopressor', 'ed_hypo']] };
  const SAY = {
    cr_ed_vent: 'CO₂ is down to 33. Pulse 44.',
    cr_ed_osm: 'It is in. Pulse 50. Get that hole open.',
    cr_ed_vol: 'Blood is running on the rapid infuser. Seventy, and climbing.',
    cr_ed_press: 'Phenylephrine is running. Systolic 118.',
    cr_ed_sw_co2: 'Head is up. CO₂ 32.',
    cr_ed_sw_osm: 'Mannitol is in, and the dura stays closed.',
  };
  const CRISES = {
    ed_deter: {
      on: 'ed_clip',
      say: [['Anesthesia', 'Pulse 38, pressure 200 over 120. The right pupil is opening too. We are losing him.']],
      ban: ['Herniation', 'Lower the CO₂, give an osmotic dose, then open the first hole and suck out what you can.', 7200],
      needs: ['cr_ed_vent', 'cr_ed_osm', 'cr_ed_suck'],
      end: ['Anesthesia', 'The right pupil is small again. Pulse 55. Now cut the flap.'],
      block: (id, D) => (/^ed_(deep|flap|hook|water|h_inf)$/.test(id) ? (D('cr_ed_osm') ? null : 'det_ignore') : /^ed_(h_pte|h_fro|h_sup|free|k\d|guide|saw)/.test(id) ? 'det_ignore' : null),
    },
    ed_dural: {
      on: 'ed_lift',
      say: [['First assistant', 'There is a hole in the dura, under the edge. Clear fluid. The cutter caught it.']],
      ban: ['Torn dura', 'Clot and artery first. Then cover the tear with pericranium and sew it in.', 6600],
      needs: ['cr_ed_du_see', 'cr_ed_du_fix'],
      end: ['First assistant', 'No more fluid. The patch is tight.'],
      block: id => (/^ed_(wax|oxy|tack|cen|back)/.test(id) ? 'dur_ignore' : null),
    },
    ed_hypo: {
      on: 'ed_clot',
      say: [['Anesthesia', 'Pressure 70 over 42, pulse 122. It dropped as the clot came out.']],
      ban: ['Low blood pressure', 'It fell as the clot came out. Tell Anesthesia to refill him, then support the pressure.', 6800],
      needs: ['cr_ed_vol', 'cr_ed_press'],
      end: ['Anesthesia', 'Systolic 118, pulse 84. Thank you. Go on.'],
      block: id => (/^ed_(wash|wax|dura|oxy|tack)/.test(id) ? 'hypo_ignore' : null),
    },
    ed_swell: {
      on: 'ed_wash',
      say: [['First assistant', 'The dura is coming up by itself. It is tight, and it is pushing out of the hole.']],
      ban: ['Brain swelling', 'Too much blood is rushing back into the squeezed brain. Head up, CO₂ down, cold saline, mannitol. Keep the dura closed.', 7600],
      needs: ['cr_ed_sw_co2', 'cr_ed_sw_ice', 'cr_ed_sw_osm'],
      end: ['First assistant', 'It is going down. Soft again, and pulsing.'],
      block: id => (/^ed_(wax|dura|oxy|tack|cen|back)/.test(id) ? 'sw_ignore' : null),
    },
    ed_rebleed: {
      on: 'ed_oxy', poor: ['ed_mma', 'ed_wax'],
      say: [['First assistant', 'Bright blood again, from under the low edge. The strip just floated off.']],
      ban: ['The artery is bleeding again', 'It comes from below. Press the dura down, find the foramen, and plug it with wax.', 6800],
      ooze: 'bordoinf', bl: 70, pool: .06,
      leak: { at: 'bordoinf', calm: 'cr_ed_rb_wax', rate: [10, 1], vein: 1 },
      needs: ['cr_ed_rb_see', 'cr_ed_rb_wax'],
      end: ['First assistant', 'Dry. Nothing from below.'],
      block: id => (/^ed_(tack|cen|back)/.test(id) ? 'reb_ignore' : null),
    },
  };
  return { FAIL, ACTIONS, ORDERS, SAY, CRISES };
}
