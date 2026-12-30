# Opus Med

**Interactive 3D Surgical Procedure Simulator in the Browser**

Perform real cardiothoracic procedures step by step in WebGL 2 — following peer-reviewed operative protocols, clinical prerequisites, live hemodynamics, and anatomical 3D models.

- **Live 3D Simulator:** https://opusmed.vercel.app
- **Community Hub, Updates & Clinical Feedback:** https://opusmed.vercel.app/hub
- **Direct Links:**
  - Case 01 — Orthotopic Heart Transplantation (*Four Hours*, 58 steps): https://opusmed.vercel.app/?case=heart-transplant
  - Case 02 — Coronary Artery Bypass Graft (*CABG: LIMA–LAD & SVG–RCA*, 42 steps): https://opusmed.vercel.app/?case=cabg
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

---

## Architecture & Tech Stack

- **Zero-build vanilla ES Modules** (`js/`) + **Three.js `0.187.0`** + **N8AO** ambient occlusion
- **Custom WebGL shaders:** GPU blood heightfield simulation (`js/blood.js`), Beer-Lambert layered tissue rendering (`js/tissue.js`), articulated 3D surgical hand & instrument rig (`js/tools.js`, `js/grip.js`)
- **Modular procedure registry:** `js/procedures/index.js` — each operation defines its clinical step graph, prerequisites, lethal errors, camera views, team orders, and peer-reviewed bibliography
- **Serverless backend (Vercel):**
  - `api/og.js` — dynamic Edge Open Graph preview banner (`/og-image.png`)
  - `api/hub.js` — private Vercel Blob persistence for email updates and clinician/student feedback submitted from `/hub`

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
Drop an MP4 clip at `assets/demo.mp4` (or set `VIDEO_EMBED_URL` near the bottom of `hub.html` to a YouTube/Vimeo embed URL) — the hero player on `/hub` will automatically render it with `/thumb.jpg` as its poster frame.

---

## Clinical Sources & Attributions

- **Anatomical 3D models:** Derived from [BodyParts3D](https://lifesciencedb.jp/bp3d/), © The Database Center for Life Science, licensed under [CC Attribution-Share Alike 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/). Modified meshes (`assets/anatomy-3d.json`) are shared under the same license.
- **Hand skeleton:** WebXR Input Profiles (Amazon, MIT License).
- **Rendering:** Three.js & N8AO.
- **Clinical references:** Cited per step inside the simulator and in the in-app *Sources and credits* dialog (ACC/AHA, EACTS/MMCTS, ISHLT, BJA Education, WHO).

---

## License

**Free to use and study for non-commercial purposes. For commercial use, contact me.**

This project's source code is licensed under the **PolyForm Noncommercial License 1.0.0** — see [LICENSE](./LICENSE) for the complete unmodified license text.

- **Copyright:** Copyright (c) 2026 Alex Castle
- **Commercial inquiries & institutional licensing:** Reach out via [X (@Alexxcastlee)](https://x.com/Alexxcastlee) or the [Opus Med Hub](https://opusmed.vercel.app/hub).
