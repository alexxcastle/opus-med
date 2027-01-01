# Opus Med

**Interactive 3D Surgical Procedure Simulator in the Browser**

Perform real cardiac, vascular and pediatric procedures step by step in WebGL 2 — following published clinical sources, clinical prerequisites, live hemodynamics, and anatomical 3D models.

- **Live 3D Simulator:** https://opusmed.app
- **Community Hub, Updates & Clinical Feedback:** https://opusmed.app/hub
- **Direct Links:**
  - Case 01 — Orthotopic Heart Transplantation (*Four Hours*, 58 steps): https://opusmed.app/?case=heart-transplant
  - Case 02 — Coronary Artery Bypass Graft (*CABG: LIMA–LAD & SVG–RCA, on-pump or off-pump*, 42 / 40 steps): https://opusmed.app/?case=cabg
  - Case 03 — Carotid Endarterectomy (*TEA with patch* or *eversion EEA*, 38 / 37 steps): https://opusmed.app/?case=carotid-cea
  - Case 04 — Femoro-Popliteal Bypass (*reversed saphenous vein, above or below the knee*, 40 steps): https://opusmed.app/?case=fempop-bypass
  - Case 05 — Neonatal Coarctation Repair (*extended end-to-end* or *subclavian flap*, 34 steps): https://opusmed.app/?case=coarctation
  - Case 06 — Pyloromyotomy (*open* or *laparoscopic*, 15 steps): https://opusmed.app/?case=pyloromyotomy
  - Case 07 — Chronic Subdural Hematoma (*power perforator* or *hand drill*, 26 steps): https://opusmed.app/?case=chronic-subdural
  - Case 08 — Ventriculoperitoneal Shunt (*mini-laparotomy*, 39 steps, or *laparoscopy*, 41 steps): https://opusmed.app/?case=vp-shunt
  - Case 09 — Acute Epidural Hematoma (*powered craniotome*, 34 steps, or *Gigli wire saw*, 36 steps): https://opusmed.app/?case=acute-epidural
- **Support Development:** https://buymeacoffee.com/alex.castle

> **Educational Disclaimer:** Opus Med is an interactive educational simulation designed for studying operative sequence, instrumentation, and clinical reasoning. **It does not replace accredited medical education, clinical supervision, residency, or certified surgical training.**

---

## Included Procedures

### 01 · Orthotopic Heart Transplantation (*Four Hours*)
- **58 clinical steps** across 6 operative phases: median sternotomy & pericardial cradle, bicaval cardiopulmonary bypass, cardiectomy & back-table donor preparation, biatrial/bicaval + great-vessel anastomoses, de-airing / reperfusion / defibrillation / weaning, and sternal closure.
- Real-time cold ischemia countdown, ACT/heparin anticoagulation checks, venous/arterial cannulation prerequisites, and suture integrity scoring.

### 02 · Coronary Artery Bypass Graft (*CABG — LIMA–LAD & SVG–RCA*)
- **42 clinical steps** across 6 operative phases: sternotomy & internal mammary artery mobilization, cardiopulmonary bypass with a single two-stage right-atrial venous cannula, antegrade cardioplegic arrest & coronary arteriotomies, distal microvascular anastomoses in **7-0 Prolene** (SVG→RCA, LIMA→LAD) + proximal aortic anastomosis in **6-0 Prolene**, reperfusion / transit-time flowmetry (TTF) / TEE / weaning, and closure.
- Live ischemic ST-depression pre-bypass, diastolic cardioplegic arrest (`HR 0`), cross-clamp timer, and reperfusion physiology.

### 03 · Carotid Endarterectomy (*TEA with patch* or *eversion EEA*)
- **38 clinical steps** (37 by eversion) across 6 operative phases on a dedicated 3D neck: exposure along the sternocleidomastoid, vagus and hypoglossal nerve identification, vessel loops, heparin and pressure augmentation, clamping with EEG/SSEP check, plaque removal and distal endpoint, Dacron patch or reimplantation in **6-0 Prolene**, flushing, ordered declamping (external → common → internal last), duplex, and closure.
- EEG symmetry on the monitor, carotid clamp timer, ACT target 250 s. Emergencies: carotid sinus reflex, EEG drop with shunt, distal intimal flap, suture line leak.

### 04 · Femoro-Popliteal Bypass (*reversed great saphenous vein*)
- **40 clinical steps** across 6 operative phases on a dedicated 3D leg: groin exposure, vein harvest through skip incisions, reversal and ink marking, above-knee or below-knee popliteal exposure, tunneling, femoral anastomosis in **5-0** and popliteal anastomosis in **6-0 Prolene**, flushing, declamping, Doppler and completion imaging, and closure in layers.
- Graft flow on the monitor, limb clamp timer. Emergencies: popliteal vein bleeding, anastomotic leak, twisted graft, stuck valve with a missed branch.

### 05 · Neonatal Coarctation Repair (*extended end-to-end* or *subclavian flap*)
- **35 clinical steps** across 6 operative phases on a dedicated 3D newborn chest: left thoracotomy, vagus and recurrent nerve identification, ductus ligation, weight-based heparin, arch and descending aortic clamps, repair in **7-0 Prolene**, distal-first declamping, arm–leg gradient, and closure.
- Leg pressure on the monitor, aortic clamp timer. Emergencies: chyle leak, suture line leak, residual gradient, paradoxical hypertension.

### 06 · Pyloromyotomy (*open* or *laparoscopic*)
- **16 clinical steps** across 5 operative phases on a five-week-old: electrolyte check, stomach emptying, open incision or three-port laparoscopy with a camera view, serosal incision, muscle spreading, mobility test, air leak test, and closure.
- Capnography on the monitor. Emergencies: desaturation, mucosal perforation, incomplete myotomy.

### 07 · Chronic Subdural Hematoma (*power perforator* or *hand drill*)
- **26 clinical steps** across 6 operative phases on an awake 76-year-old: side check on the scan, local anesthesia, scalp arteries sealed with bipolar forceps, burr hole with an automatic perforator or a Hudson brace, dural artery, cross-shaped dural opening (the dura alone, or the dura and the outer membrane together), slow drainage, irrigation at 37 °C, subdural drain, and closure.
- Drill gauge with the three layers of the skull. Emergencies: perforator plunge, seizure, fresh bleeding from the scalp, tension pneumocephalus.

### 08 · Ventriculoperitoneal Shunt (*mini-laparotomy* or *laparoscopy*)
- **39 or 41 clinical steps** across 7 operative phases on a man with normal pressure hydrocephalus: choice of side on the scan, curved scalp flap, burr hole at Kocher's point, glove change, freehand ventricular catheter aimed with two landmarks, fluid sample, pocket behind the ear, tunnel from the head to the belly, adjustable valve, then the abdomen opened layer by layer or a camera and two silk stitches on the ligaments of the liver, closure, and the scans after two hours and six weeks.
- Depth scale for the catheter and a gauge for the tip of the tunneler. Emergencies: missed ventricle, blocked valve, catheter outside the peritoneum, hole in the bowel, bleeding along the catheter, overdrainage.

### 09 · Acute Epidural Hematoma (*powered craniotome* or *Gigli wire saw*)
- **34 or 36 clinical steps** across 6 operative phases on a patient who is herniating: mannitol and ventilation targets, scalp flap in one piece, Raney clips, burr holes, bone flap cut with a craniotome or sawn with a wire, clot evacuation, middle meningeal artery, bone wax, dural tack-up stitches, bone flap fixed with plates or sutures, drain, and closure.
- A clock counts the minutes of herniation. Emergencies: herniation before the bone is open, dural tear, low blood pressure at decompression, brain swelling, new bleeding.

---

## Architecture & Tech Stack

- **Zero-build vanilla ES Modules** (`js/`) + **Three.js `0.187.0`** + **N8AO** ambient occlusion
- **Custom WebGL shaders:** GPU blood heightfield simulation (`js/blood.js`), Beer-Lambert layered tissue rendering (`js/tissue.js`), articulated 3D surgical hand & instrument rig (`js/tools.js`, `js/grip.js`)
- **Modular procedure registry:** `js/procedures/index.js` — each operation defines its clinical step graph, prerequisites, lethal errors, camera views, team orders, and published bibliography; vascular cases also declare their technique variants, clamp clock, ACT target and emergencies as data
- **Anatomical regions:** `js/scene.js` switches between the thorax and the procedural neck / leg / newborn chest / infant abdomen fields in `js/regions/`, built on first use from implicit surfaces (`js/iso.js`)
- **Serverless backend (Vercel):**
  - `api/og.js` — dynamic Edge Open Graph preview banner (`/og-image.png`)
  - `api/hub.js` — clinician/student feedback submitted from `/hub`, kept in private Vercel Blob storage, and sign-up for release alerts
  - `api/alerts.js` — release alerts at `/alerts`: sign-ups confirmed by email, one-click unsubscribe that deletes the address, and a form only the owner can use to write to the list. Emails leave from `alerts@opusmed.app` (override with `RESEND_ALERTS_FROM`), at most 80 a day to stay inside Resend's free plan (override with `ALERTS_PER_DAY`)
  - `api/forum.js` — public mini forum on `/hub`: topics and replies in one private Blob JSON, conditional writes, rate limit, signed hide/publish links by email
  - `api/forum-auth.js` — forum sign-up with an emailed 6-digit code or a passkey, no passwords; emails are kept only as salted hashes. Codes are sent from `forum@opusmed.app` (override with `RESEND_FROM_EMAIL`), so the domain must be verified in Resend. Passkeys work only on `opusmed.app`
  - `api/_forum-ai.js` — AI moderation of forum posts with `gpt-oss-20b` on Cloudflare Workers AI (free daily allowance). Needs `CF_ACCOUNT_ID` and `CF_AI_TOKEN`; without them, or if the AI does not answer, posts with links wait for the owner and the rest are published

---

## Running Locally

Because the simulator uses ES Modules and fetches local JSON/3D assets, serve the repository with any static HTTP server:

```bash
python3 -m http.server 8765
```

Then open:
- Simulator: `http://localhost:8765/`
- Community Hub: `http://localhost:8765/hub.html`

### Adding or Replacing the Hub Demo Video
The demo panel on `/hub` plays `assets/gameplay.mp4` with `assets/gameplay-poster.jpg` as its poster. Files in `assets/` are cached for a day, so give a replacement a new name and update it in `hub.html`.

---

## Clinical Sources & Attributions

- **Anatomical 3D models:** Derived from [BodyParts3D](https://lifesciencedb.jp/bp3d/), © The Database Center for Life Science, licensed under [CC Attribution-Share Alike 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/). Modified meshes and derived data (`assets/anatomy-3d.json` and `assets/anatomy.json`) are shared under the same license.
- **Patient bodies:** [MakeHuman](http://www.makehumancommunity.org/) base mesh (CC0), posed for each operation (`assets/bodies-3d.json`).
- **Hand skeleton:** WebXR Input Profiles (Amazon, MIT License).
- **Rendering:** Three.js & N8AO.
- **Team voices** (CABG on-pump): generated with [ElevenLabs](https://elevenlabs.io).
- **Clinical references:** Cited per step inside the simulator and in the in-app *Sources and credits* dialog (EACTS/MMCTS, ESVS, SVS, BJA Education, WHO and individual surgical papers). Every step links the published source it is based on.

---

## License

**Free to use and study for non-commercial purposes. For commercial use, [contact me on X](https://x.com/Alexxcastlee).**

This project is **source-available**: free for non-commercial use under [PolyForm Noncommercial 1.0.0](./LICENSE), with one extra condition: any public version or derivative must visibly show 'Based on OpusMed by Alex Castle' with a link to [opusmed.app](https://opusmed.app) (see [ATTRIBUTION.md](./ATTRIBUTION.md)).

- **Copyright:** Copyright (c) 2026 Alex Castle
- **Commercial inquiries & institutional licensing:** Reach out via [X (@Alexxcastlee)](https://x.com/Alexxcastlee) or the [Opus Med Hub](https://opusmed.app/hub).
