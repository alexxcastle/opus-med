// Presa per contatto: le dita si chiudono finche' toccano l'oggetto e li' si fermano. Distanze in cm, d(p) > 0 fuori dall'oggetto.
import * as THREE from 'three';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4, { clamp, degToRad: D } = THREE.MathUtils, AX = new V3(1, 0, 0), AY = new V3(0, 1, 0);
const J = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'], L = f => J.map(j => `${f}-finger-${j}`);
export const FN = { thumb: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'], index: L('index'), middle: L('middle'), ring: L('ring'), pinky: L('pinky') };
const RAD = { thumb: [1.25, 1.0, .86], index: [.98, .82, .72], middle: [.98, .82, .74], ring: [.95, .80, .72], pinky: [.86, .72, .64] }, MAX = { thumb: [38, 50, 66], other: [84, 98, 58] }, SPR = { index: 1, middle: .25, ring: -.45, pinky: -1.1 };
export const cap = (a, b, r, r2 = r) => { a = new V3(...a); b = new V3(...b); const ab = b.clone().sub(a), l = ab.lengthSq(), q = new V3(); return p => { q.copy(p).sub(a); const t = clamp(q.dot(ab) / l, 0, 1); return q.addScaledVector(ab, -t).length() - (r + (r2 - r) * t); }; };
export const any = (...f) => p => { let m = 1e9; for (const g of f) m = Math.min(m, g(p)); return m; };
// posa in memoria: quaternione di ogni osso
export const snap = H => { const o = {}; for (const k in H.b) o[k] = H.b[k].quaternion.clone(); return o; };
export const mixPose = (H, a, b, k) => { for (const n in b) H.b[n].quaternion.copy(a[n]).slerp(b[n], k); };
// riferimenti del palmo nello spazio del braccio: s mignolo->indice, f polso->dita, n fuori dal palmo, m centro delle nocche
export function frame(H) {
  const keep = snap(H), A = H.arm, p = A.position.clone(), q = A.quaternion.clone(), par = A.parent; par?.remove(A); A.position.set(0, 0, 0); A.quaternion.identity(); for (const k in H.b) H.b[k].quaternion.copy(H.rest[k]); A.updateMatrixWorld(true);
  const at = n => H.at(n), ip = at(FN.index[0]), mp = at(FN.middle[0]), rp = at(FN.ring[0]), pp = at(FN.pinky[0]), w = at('wrist'), s = ip.clone().sub(pp).normalize(), f = mp.clone().add(rp).multiplyScalar(.5).sub(w); f.addScaledVector(s, -f.dot(s)).normalize(); const n = new V3().crossVectors(s, f).normalize();
  const t0 = at('middle-finger-tip'); H.b[FN.middle[0]].quaternion.multiply(new Q4().setFromAxisAngle(AX, -D(40))); A.updateMatrixWorld(true); if (at('middle-finger-tip').sub(t0).dot(n) < 0) n.negate();
  const m = ip.clone().add(mp).add(rp).add(pp).multiplyScalar(.25), palm = []; for (const [a, r] of [[ip, 1.05], [mp, 1.15], [rp, 1.1], [pp, 1.0]]) for (const t of [0, .45, .8]) palm.push([a.clone().lerp(w, t), r + t * .35]); palm.push([w.clone(), 1.7]);
  for (const k in keep) H.b[k].quaternion.copy(keep[k]); A.position.copy(p); A.quaternion.copy(q); par?.add(A); return { s, f, n, m, w, palm };
}
// matrice del braccio che porta il riferimento della mano su (S, F, N) con le nocche in P
export function armTo(fr, F, N, P, off = 0) { const n = N.clone().normalize(), f = F.clone().addScaledVector(n, -F.dot(n)).normalize(), h = Math.sign(new V3().crossVectors(fr.f, fr.n).dot(fr.s)), s = new V3().crossVectors(f, n).multiplyScalar(h); const a = new M4().makeBasis(fr.s, fr.f, fr.n), b = new M4().makeBasis(s, f, n), R = b.multiply(a.transpose()); const o = fr.m.clone().addScaledVector(fr.f, off).applyMatrix4(R); return R.setPosition(P.clone().sub(o)); }
// catena cinematica di un dito
class Chain {
  constructor(H, k) { this.H = H; this.k = k; this.n = FN[k]; this.bone = this.n.map(n => H.b[n]); this.r = RAD[k]; this.a = [0, 0, 0]; this.y = 0; this.q = [new Q4(), new Q4(), new Q4()]; this.M = new M4(); this.T = new M4(); this.p = [new V3(), new V3(), new V3(), new V3()]; this.t = new Q4(); this.v = new V3(); }
  base(m) { this.B = m; }
  fk() { const M = this.M.copy(this.B); for (let i = 0; i < 4; i++) { const b = this.bone[i]; if (i < 3) { this.q[i].copy(this.H.rest[this.n[i]]).multiply(this.t.setFromAxisAngle(AX, -D(this.a[i]))); if (!i && this.y) this.q[0].multiply(this.t.setFromAxisAngle(AY, D(this.y))); } M.multiply(this.T.compose(b.position, i < 3 ? this.q[i] : b.quaternion, b.scale)); this.p[i].setFromMatrixPosition(M); } }
  // penetrazione massima del segmento i (0 se libero)
  hit(d, i, m = 0) { let w = -1e9; for (const t of i === 2 ? [.35, .7, 1] : [.3, .65, 1]) w = Math.max(w, this.r[i] * (i === 2 && t === 1 ? .92 : 1) + m - d(this.v.copy(this.p[i]).lerp(this.p[i + 1], t))); return w; }
  put() { for (let i = 0; i < 3; i++) this.bone[i].quaternion.copy(this.q[i]); }
}
const chains = H => H.ch ??= Object.fromEntries(Object.keys(FN).map(k => [k, new Chain(H, k)]));
const baseOf = (H, c) => { const p = c.bone[0].parent; p.updateWorldMatrix(true, false); return p.matrixWorld.clone(); };
// chiude tutte le dita su d. o: open (flessione di partenza), spread, op (opposizione del pollice), max, only, m (margine)
export function curl(H, d, o = {}) {
  const C = chains(H), rep = {}; for (const k in C) {
    if (o.only && !o.only.includes(k)) continue; const c = C[k], th = k === 'thumb', mx = o.max?.[k] || (th ? MAX.thumb : MAX.other), st = o.open?.[k] ?? (th ? [-6, -4, 0] : [-12, 2, 2]); c.base(baseOf(H, c)); let best = null;
    for (const y of th ? (o.op || [-14, -4, 6, 16, 26, 36]) : [(o.spread || 0) * SPR[k]]) {
      c.a = st.slice(); c.y = y; let fr = 0, touch = 0; c.fk(); let g = 0; while (Math.max(c.hit(d, 0, o.m), c.hit(d, 1, o.m), c.hit(d, 2, o.m)) > 0 && g++ < 14) { c.a[0] -= 4; c.a[1] = Math.max(-2, c.a[1] - 3); c.fk(); }
      const w = th ? [.8, 1, 1.25] : [1, 1.15, .66]; for (let i = 0; i < 90 && fr < 3; i++) { const old = c.a.slice(); let mv = 0; for (let j = fr; j < 3; j++) { const v = Math.min(mx[j], c.a[j] + 1.6 * w[j]); if (v !== c.a[j]) mv = 1; c.a[j] = v; } if (!mv) break; c.fk(); let f = -1; for (let j = 0; j < 3; j++) if (c.hit(d, j, o.m) > .015) f = j; if (f >= 0) { c.a = old; fr = Math.max(fr, f) + 1; touch++; c.fk(); } }
      const gap = -c.hit(d, 2, o.m), sc = Math.abs(gap) + (th ? Math.abs(y - 10) * .006 - Math.min(110, c.a[0] + c.a[1] + c.a[2]) * .004 : 0); if (!best || sc < best.sc) best = { sc, gap, a: c.a.slice(), y, touch };
    } c.a = best.a; c.y = best.y; c.fk(); c.put(); rep[k] = [+best.gap.toFixed(2), best.a.map(v => Math.round(v)), best.y];
  } return rep;
}
// apre solo le dita che entrerebbero in d, partendo dalla posa attuale (per la mano libera sopra il campo). mem: memoria per lisciare
export function relax(H, d, pose, mem, dt, dryRun = false) {
  const C = chains(H), e = new Q4(), I = {};
  for (const k in C) {
    const c = C[k]; c.base(baseOf(H, c));
    const q0 = c.n.slice(0, 3).map(n => pose[n]);
    const q1 = c.n.slice(0, 3).map((n, i) => H.rest[n].clone().multiply(e.setFromAxisAngle(AX, D(i ? 2 : k === 'thumb' ? 14 : 26))));
    const test = u => {
      const M = c.M.copy(c.B);
      for (let i = 0; i < 4; i++) {
        const b = c.bone[i];
        M.multiply(c.T.compose(b.position, i < 3 ? c.q[i].copy(q0[i]).slerp(q1[i], u) : b.quaternion, b.scale));
        c.p[i].setFromMatrixPosition(M);
      }
      return Math.max(c.hit(d, 0), c.hit(d, 1), c.hit(d, 2));
    };
    let u = 0;
    if (test(0) > 0.06) {
      let a = 0, b = 1;
      if (test(1) > 0.06) u = 1;
      else {
        for (let i = 0; i < 7; i++) { const m = (a + b) * .5; if (test(m) > 0.04) a = m; else b = m; }
        u = b;
      }
    }
    if (dryRun) { I[k] = test(u); continue; }
    const o = mem[k] ?? u;
    const rate = u > o ? 12 : 5.5;
    const next = Math.abs(u - o) < 0.015 ? o : o + (u - o) * (1 - Math.exp(-Math.min(dt, .05) * rate));
    mem[k] = clamp(next, 0, 1);
    I[k] = test(mem[k]);
    c.put();
  }
  return I;
}

// prese calcolate: matrice del braccio nel riferimento dell'oggetto (colonne x, y, z, posizione) e angoli delle dita [nocca, media, punta, apertura]
export const GRIP = {
  pinza: [[0.2997, 0.4489, 0.8419, -0.9295, 0.3362, 0.1516, -0.215, -0.8279, 0.518, -4.4471, 10.9643, 3.9239], { thumb: [25.4, 8.5, 39.5, 18], index: [29, 47.5, 39.9, 8.2], middle: [19.1, 77.5, 17.4, 14.7], ring: [56, 70, 34, 0], pinky: [60, 74, 38, 0] }],
  bovie: [[0.045, 0.7477, -0.6626, 0.763, 0.4024, 0.5058, 0.6448, -0.5283, -0.5524, 5.3726, 10.055, 0.2769], { thumb: [28.8, 2.7, 4.1, 10.2], index: [22.8, 69.3, 21.8, 15.5], middle: [34, 79.1, 53.5, 12.3], ring: [56, 70, 34, 0], pinky: [60, 74, 38, 0] }],
  aspira: [[0.0362, 0.7077, -0.7055, 0.7378, 0.4572, 0.4965, 0.674, -0.5385, -0.5056, 5.528, 16.2949, -1.8159], { thumb: [22.8, 13.7, 35.2, 8.7], index: [8.1, 90.3, 8.5, 6.1], middle: [29, 78.5, 39.1, 11.2], ring: [56, 70, 34, 0], pinky: [60, 74, 38, 0] }],
  bisturi: [[-0.0397, 0.7761, -0.6293, 0.8324, 0.3741, 0.4088, 0.5527, -0.5076, -0.6609, 4.6659, 9.9447, 0.7873], { thumb: [19.3, 31.1, 11.8, 0.4], index: [14.7, 86.5, 19.6, -3.4], middle: [23.6, 92.9, 40.8, 0.4], ring: [56, 70, 34, 0], pinky: [60, 74, 38, 0] }],
  canna: [[-0.0626, 0.8261, -0.56, 0.8495, 0.3386, 0.4045, 0.5238, -0.4504, -0.723, 5.2102, 9.9564, 0.5969], { thumb: [38.3, -1.6, 25.4, 8.7], index: [19.1, 74.5, 24.2, 7.4], middle: [31.2, 73.2, 22.4, -1.4], ring: [56, 70, 34, 0], pinky: [60, 74, 38, 0] }],
  vent: [[0.9388, -0.1574, -0.3063, 0.1592, 0.9871, -0.0193, 0.3054, -0.0307, 0.9517, 2.1865, 12.0842, 0.4343], { thumb: [20.9, 44.3, 19.4, -14.6], index: [14.5, 88.2, 44.9, 9.4], middle: [16.1, 86.7, 32, 8], ring: [56, 70, 34, 0], pinky: [60, 74, 38, 0] }],
  manovella: [[-0.2025, 0.9602, -0.1925, 0.9214, 0.2533, 0.2945, 0.3316, -0.1178, -0.936, 4.7185, 6.8418, -0.0324], { thumb: [18.4, 37, 57, 3.7], index: [23.8, 43.5, 43.4, 12.9], middle: [21.2, 76, 25.9, 5.2], ring: [52, 72, 36, 0], pinky: [56, 76, 40, 0] }],
  cuore: [[0.9156, 0.1383, -0.3776, 0.0828, 0.8541, 0.5135, 0.3935, -0.5014, 0.7705, 3.9672, 3.9438, 4.5863], { thumb: [3, 7.2, 64, 34], index: [-5.6, 18.6, 46.4, 7], middle: [-5.6, 38.8, 23.1, 1.8], ring: [-2.4, 35.1, 21, -3.1], pinky: [7.2, 24.1, 14.7, -7.7] }],
  sega: [[0.9924, 0.1148, 0.0444, -0.0069, 0.4117, -0.9113, -0.1229, 0.9041, 0.4094, 0.6326, 12.5717, -2.9855], { thumb: [23.4, 32.8, 66, 22], index: [36, 57.2, 58, 0], middle: [45.6, 68.2, 40, 0], ring: [45.6, 68.2, 40, 0], pinky: [23.2, 73.8, 43.2, 0] }],
  // pugno attorno a un manico sottile: come la sega, con le dita piu' chiuse
  pugno: [[0.9924, 0.1148, 0.0444, -0.0069, 0.4117, -0.9113, -0.1229, 0.9041, 0.4094, 0.6326, 12.5717, -3.1], { thumb: [26, 34, 74, 26], index: [44, 66, 70, 0], middle: [52, 76, 54, 0], ring: [52, 76, 54, 0], pinky: [32, 82, 56, 0] }],
  piastra: [[-0.8129, 0.195, 0.5487, 0.5804, 0.3484, 0.736, -0.0477, 0.9168, -0.3964, 4.3846, 15.1883, 1.9604], { thumb: [9.4, 15.2, 58, 6], index: [56.8, 81.1, 53.7, 0], middle: [60, 84.8, 49.5, 0], ring: [61.6, 86.6, 50.6, 0], pinky: [44, 94, 54.8, 0] }],
  forbici: [[0.096, 0.2038, -0.9743, -0.8953, 0.4454, 0.005, 0.435, 0.8718, 0.2252, -3.943, 14.93, -4.641], { thumb: [37.8, 45, 1.2, 25.6], index: [64.9, 10.4, 3.5, 1], middle: [62.8, 51.8, 28.7, -0.1], ring: [41.5, 46, 13.4, -10.8], pinky: [45.5, 48, 13.4, -4] }],
  portaaghi: [[0.965, 0.2548, 0.0615, -0.1886, 0.838, -0.5121, -0.182, 0.4826, 0.8567, 2.623, 15.316, -1.499], { thumb: [27, 42.8, 60.4, 37.6], index: [47.7, 58.8, 21, 11.7], middle: [62.1, 11.5, 27.1, 2.3], ring: [68.2, 90.1, 24, 0], pinky: [72.2, 92.1, 24, -4] }],
  clamp: [[0.1419, -0.2929, -0.9455, -0.5213, 0.7899, -0.3229, 0.8415, 0.5388, -0.0406, -1.993, 17.32, -5.434], { thumb: [42, 3.8, 6, 22.3], index: [21.6, 54.7, 0.7, -2.1], middle: [33.7, 75.4, 24.6, 1.8], ring: [51, 40.2, 9.6, 3.4], pinky: [55, 42.2, 9.6, -4] }],
  // catetere sottile con mandrino: come il bisturi, con le dita chiuse fino al tubo da 2,5 mm
  vpcat: [[-0.0397, 0.7761, -0.6293, 0.8324, 0.3741, 0.4088, 0.5527, -0.5076, -0.6609, 4.6659, 9.9447, 0.7873], { thumb: [13, 20, 60, -14], index: [38, 59, 58, 0], middle: [31, 52, 31, 0], ring: [56, 70, 34, 0], pinky: [60, 74, 38, 0] }],
};
export const gripM = k => { const m = GRIP[k][0]; return new M4().set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1); };
// quaternioni delle dita per una presa
export const fingers = (H, k) => { const o = {}, q = new Q4(); for (const f in FN) { const a = GRIP[k][1][f]; for (let i = 0; i < 3; i++) { const r = o[FN[f][i]] = H.rest[FN[f][i]].clone().multiply(q.setFromAxisAngle(AX, -D(a[i]))); if (!i) r.multiply(q.setFromAxisAngle(AY, D(a[3]))); } } return o; };
export const setPose = (H, p) => { for (const n in p) H.b[n].quaternion.copy(p[n]); };
