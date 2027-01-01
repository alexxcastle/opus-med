// Testa sul lato: regione parietale sinistra, foro di trapano da 14 mm sopra un ematoma subdurale cronico.
// Il punto del foro e' l'origine (x, z) ed e' il piu' alto della testa. -x va verso il viso, +x verso la nuca, -z verso il vertice, +z verso l'orecchio.
// Misure in cm: cuoio capelluto .50 (Ungar 2018, Brandmeir 2016), osso parietale .72 (Moreira-Gonzalez 2006, Ohmura 2025), ematoma 2.0 (Bartley 2023, Majovsky 2019), foro 1.4 (Wilson 2012, Staartjes 2024).
import * as THREE from 'three';
import { MAT, pipe } from '../tools.js';
import { U, tissue } from '../tissue.js';
import { Region, Cut, V } from './base.js';
import { limb, Figure } from '../body.js';
const { clamp, lerp, smoothstep: ss } = THREE.MathUtils;

export const HEAD_CAMS = {
  hd_skin: [[.6, 31, 9], [.6, .2, -.6]],
  hd_all: [[1, 124, 54], [1, -8, 17]],
  hd: [[.1, 19.5, 6.2], [.1, .1, .1]],
  // riprese da lontano con campo stretto (terzo numero, gradi): la mano resta fuori dalla visuale
  hd_burr: [[0, 27, 10], [0, .2, 0], 14.5],
  hd_deep: [[.6, 29, 6.6], [0, -.1, 0], 7.6],
  hd_drill: [[1.4, 25, 20], [.3, 3.6, -.2], 27],
  hd_brace: [[-10, 38, 31], [2.4, 8.6, 0], 32],   // trapano a mano: si vedono la manovella, la mano e il foro
  hd_drain: [[1.6, 21, 6.4], [1.6, 0, 0], 0, 1.58],
};
const DS = { side: THREE.DoubleSide };
export const SCALP = .50, BONE = .72, DEPTH = 2.0, R1 = .70, R2 = .55, RW = .62;   // R1 foro, R2 punta interna, RW passaggio pulito fino alla dura
const OUT = [5.7, -1.1];      // uscita del drenaggio, a oltre 5 cm dal foro (Kareem & Adams 2018: 5-7 cm)
const CR = .62;               // orientamento della croce sulla dura
const TAU = Math.PI * 2;

// terna della testa: il punto parietale scelto (f -2, a 6) finisce in alto. Righe: orecchio sinistro, viso, vertice in coordinate mondo
const [AXES, HO] = (() => {
  const f = -2, a = 6, c = [0, -.8, 3.6], r = [7.7, 9.6, 8.6], v = (f - c[1]) / r[1], w = (a - c[2]) / r[2], u = Math.sqrt(1 - v * v - w * w), n0 = [u / r[0], v / r[1], w / r[2]], m = Math.hypot(...n0), n = n0.map(q => q / m), X0 = [n[1] * n[0], n[1] * n[1] - 1, n[1] * n[2]], k = Math.hypot(...X0), X = X0.map(q => q / k), Z = [n[1] * X[2] - n[2] * X[1], n[2] * X[0] - n[0] * X[2], n[0] * X[1] - n[1] * X[0]];
  const L = [0, 1, 2].map(i => [X[i], n[i], Z[i]]), s = [u * r[0], f, a], P = [0, 1, 2].map(j => s[0] * L[0][j] + s[1] * L[1][j] + s[2] * L[2][j]); return [L, [-P[0], 1 - P[1], -P[2]]];
})();
// quota del cuoio capelluto: l'ellissoide del cranio, risolto esattamente
const EC = [0, 1, 2].map(j => HO[j] - .8 * AXES[1][j] + 3.6 * AXES[2][j]), ER = [7.7, 9.6, 8.6];
const dome = (x, z) => { let A = 0, B = 0, D = -1; for (let i = 0; i < 3; i++) { const l = AXES[i], k = ((x - EC[0]) * l[0] + (z - EC[2]) * l[2] - EC[1] * l[1]) / ER[i], q = l[1] / ER[i]; A += q * q; B += 2 * k * q; D += k * k; } const d = B * B - 4 * A * D; return d > 0 ? (-B + Math.sqrt(d)) / (2 * A) : -9; };
const bone = (x, z) => dome(x, z) - SCALP;
// ruota un volume attorno all'asse lungo del corpo (spalla sinistra sollevata dal cuscino)

export class Head extends Region {
  setup() {
    this.hair = new THREE.Vector4(1, -.35, .94, 0);   // capelli rasati: quantita', verso di crescita
    this.B = [-8, 9, -7.5, 6]; this.win = [-6.2, 7.7, -5.3, 3.7]; this.frame = { x: -12, z: -10, w: 24, d: 20, k: 1.6 };
    this.pads = [[-9.6, 1.4, 4.2, 4.4, .4, 2.1], [4.6, 7.4, 4.6, 3.6, -.25, 5.3]];
    // incisione di 5 cm, retta, lungo la linea che va dall'orecchio al vertice
    this.c = new Cut({ x: 0, z: 0, dir: [.10, 1], L: 2.5, W: 1.32, floor: .5, dip: 0, fat: .26, gape: .34, side: [2.56, 2.52], mark: 1 }); this.cuts = [this.c];
    this.rate = { liv: 1.1, chi: .55, cer: .35, bom: 1.6, per: 3, wax: 2.2, dl0: 2.4, dl1: 2.4, dl2: 2.4, dl3: 2.4, ml: 1.8, dust: 1.4, fre: .8, ruga: 1.5, coa: 2.6 };
    this.hole = { p: 0, lam: [0, 0, 0] }; this.pul = 0; this.gush = 0;
  }
  // paziente supino, cuscino sotto la spalla sinistra, testa girata a destra: lo stesso punto e' il piu' alto (Kareem & Adams 2018)
  anatomy() {
    const M = .6, y0 = -25;
    return {
      fig: Figure.get('subdurale'), y0, R: 62, Z: 92, table: [M, 27, -24, 92], band: .30, lift: .4, sag: .10, it: 70, core: (x, z) => 1.25 - Math.hypot((x - .6) / 5.6, (z + .6) / 4.4), win: [[-6.2, -5.1], [7.6, -5.5], [7.8, 3.7], [-6.2, 3.6]],
      // poggiatesta a ferro di cavallo
      over: [limb([[-9.6, y0 + 4, HO[2] + 4, 4.6], [0, y0 + 4, HO[2] - 7, 4.6], [9.6, y0 + 4, HO[2] + 4, 4.6]], 4)],
    };
  }
  skin0(x, z) { return dome(x, z); }
  // fondo dell'incisione: il tavolato esterno segue la curva della testa
  floor(c, t) { const w = c.w(t), o = clamp(w * 4, 0, 1), y = this.skinY(c.X(0, t * c.L), c.Z(0, t * c.L)); return { w, o, wf: w * lerp(.72, .86, c.b), y, d: SCALP * o }; }
  bedY(c, u, t, F = this.floor(c, t)) { const x = c.X(u, t * c.L), z = c.Z(u, t * c.L); return bone(x, z) - (F.o < 1 ? 0 : this.dep(Math.hypot(x, z))) + .01; }
  // profondita' raggiunta alla distanza r dal centro (per il cursore e per la mano)
  dep(r) { const h = this.hole; if (r > R1 || !h.p) return 0; const L = (h.lam[0] + h.lam[1] + h.lam[2]) / 3; if (L > .9 && r < RW) return BONE + (this.D?.('dura') && r < .5 ? .25 : 0); return this.prof_(r, h.p); }
  // (niente metodi privati: il costruttore di Region chiama build() prima che esistano)
  // forma lasciata dalla punta. Perforatore motorizzato: 14 mm fuori, 11 dentro, un velo d'osso in fondo. Trapano a mano: punta a lancia, il centro va piu' a fondo dei lati
  prof_(r, p) {
    if (this.hand2) { const d = p * BONE - .60 * r; return clamp(d, 0, BONE); }
    const d = p * (BONE - .045); return r < R2 ? clamp(d + .018 * (1 - r / R2), 0, BONE - .022) : clamp(d - .17, 0, BONE - .15);
  }
  // la cute si solleva dove e' stato iniettato l'anestetico e sopra il tunnel del drenaggio
  bump(x, z) {
    let y = 0; const [u, v] = this.c.uv(x, z), k = this.v.pomfo || 0; if (k > .01 && this.c.front < -1) y += .085 * k * Math.exp(-(u * u) / .5) * ss(3.1 - Math.abs(v), 0, 1);
    const t = this.v.tun || 0; if (t > .01) { const L = Math.hypot(...OUT), a = (x * OUT[0] + z * OUT[1]) / L, b = (x * OUT[1] - z * OUT[0]) / L; y += .15 * t * Math.exp(-b * b / .075) * ss(a, 1.1, 1.8) * (1 - ss(a, L - .15, L + .15)); }
    return y;
  }

  build() {
    // il fondo comune non serve: qui il fondo e' l'osso
    { const g = this.c.mesh.geometry, n = this.c.dim.nW, I = [...g.index.array], J = []; for (let i = 0; i < I.length; i += 3) if (I[i] < n && I[i + 1] < n && I[i + 2] < n) J.push(I[i], I[i + 1], I[i + 2]); g.setIndex(J); }
    this.bone_(); this.periosteum_(); this.dura_(); this.deep_(); this.hardware_(); this.g.add(this.sala_());
  }
  // la sala attorno, in penombra e fuori fuoco: pavimento e due tavoli con gli strumenti sotto i teli sterili
  sala_() {
    const G = new THREE.Group(), std = o => new THREE.MeshPhysicalMaterial(o), put = (m, x, y, z, r = 0) => { m.position.set(x, y, z); m.rotation.y = r; return m; }, Y0 = -112;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), std({ color: 0x56635f, roughness: .36, envMapIntensity: 1.1 })); fl.rotation.x = -Math.PI / 2; fl.position.y = Y0; G.add(fl);
    const telo = std({ color: 0x2b6188, roughness: .92, sheen: .3, side: THREE.DoubleSide, envMapIntensity: 1.15 }), tela = std({ color: 0xcdd2ce, roughness: .95, envMapIntensity: 1 });
    // telo su un piano rettangolare, che ricade in pieghe ai lati
    const tavolo = (hx, hz, top, drop, seed) => { const NA = 200, R = [0, .35, .7, .9, .97, 1], D = [.01, .03, .08, .16, .3, .5, .75, 1], n = R.length + D.length, P = [], I = []; for (let j = 0; j < n; j++) for (let i = 0; i < NA; i++) { const a = i / NA * TAU, c = Math.cos(a), q = Math.sin(a), e = Math.pow(Math.pow(Math.abs(c) / hx, 8) + Math.pow(Math.abs(q) / hz, 8), -1 / 8), d = j < R.length ? 0 : D[j - R.length], f = d * (4 + 3.2 * Math.sin(a * 17 + seed) + 1.8 * Math.sin(a * 29 + seed * 2)) + Math.min(1, d * 20) * .6, r = e * (j < R.length ? R[j] : 1) + f; P.push(c * r, top - d * drop * (1 + .04 * Math.sin(a * 3 + seed)) - (j === R.length - 1 ? .3 : 0), q * r); } for (let j = 0; j < n - 1; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + (i + 1) % NA; I.push(a, b, a + NA, b, b + NA, a + NA); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, telo); };
    const ferri = (T, x, z, n, L) => { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.35, .22, L - (i % 3) * 2, 8), MAT.bareSteel); m.rotation.x = Math.PI / 2; T.add(put(m, x + i * 2.3, .9, z + (i % 2) * .8)); m.rotation.z = (i % 4 - 1.5) * .05; } };
    const A = new THREE.Group(); A.add(tavolo(62, 34, 0, 72, 1), put(new THREE.Mesh(new THREE.BoxGeometry(44, .5, 28), tela), -18, .3, 2)); ferri(A, -36, 2, 16, 18); A.add(put(new THREE.Mesh(new THREE.BoxGeometry(17, 4.5, 11), tela), 22, 2.3, 12, .2), put(new THREE.Mesh(new THREE.BoxGeometry(15, 3, 10), telo), 45, 1.6, 10, -.1));
    for (const [x, z, r] of [[22, -14, 9], [44, -14, 6.5]]) A.add(put(new THREE.Mesh(new THREE.LatheGeometry([[0, .2], [.55, .25], [.85, 2.2], [1, 5], [1.06, 5.1]].map(([a, b]) => new THREE.Vector2(a * r, b)), 40), Object.assign(MAT.bareSteel.clone(), { side: THREE.DoubleSide })), x, 0, z)); G.add(put(A, 84, -24, -84, -.42));
    const B = new THREE.Group(); B.add(tavolo(30, 21, 0, 46, 4)); ferri(B, -20, 0, 13, 17); B.add(put(new THREE.Mesh(new THREE.BoxGeometry(12, 1.6, 9), tela), 18, .8, 9, .3)); G.add(put(B, -60, -14, -72, .5)); return G;
  }

  // --- osso: griglia polare attorno al foro; ogni anello segue il profilo scavato dalla punta
  bone_() {
    const NA = this.nA = 112, J = this.bJ = []; for (let i = 0; i < 18; i++) J.push(['o', Math.pow(i / 17, 1.9)]); J.push(['r', 0]); for (let i = 1; i <= 9; i++) J.push(['w', i / 9]); for (let i = 1; i <= 7; i++) J.push(['l', i / 7]); for (let i = 1; i <= 7; i++) J.push(['v', i / 7]); for (let i = 1; i <= 8; i++) J.push(['f', i / 8]);
    const n = NA * J.length, g = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('_w', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(n), 1));
    for (let j = 0; j < J.length - 1; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + (i + 1) % NA; I.push(a, a + NA, b, b, a + NA, b + NA); } g.setIndex(I);
    this.uB = { uTav: { value: new THREE.Vector2(.20, .52) }, uRt: { value: 0 } }; const m = this.add('osso', new THREE.Mesh(g, tissue('osso', this.uB, { ...DS, ccr: .22, wet: .7 })));
    // piccole irregolarita' del bordo, sempre le stesse
    this.jit = Array.from({ length: NA }, (_, i) => { const a = i / NA * TAU; return [.006 * Math.sin(a * 5 + 1) + .003 * Math.sin(a * 13 + 2) + .002 * Math.sin(a * 23), .018 * Math.sin(a * 3 + .6) + .010 * Math.sin(a * 8 + 2) + .005 * Math.sin(a * 19 + 1)]; }); void m; this.boneUp_();
    // trucioli d'osso attorno al foro
    const N = 340, c = this.chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .55, clearcoat: .35 }), N), o = new THREE.Object3D(), rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(911); this.chipP = [];
    for (let i = 0; i < N; i++) { const a = rnd() * TAU, r = .74 + Math.pow(rnd(), 1.7) * .52, x = Math.cos(a) * r, z = Math.sin(a) * r, k = .012 + rnd() * rnd() * .040; o.position.set(x, bone(x, z) + k * .5 + rnd() * .07 * ss(1.15 - r, 0, .35), z); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.scale.set(k * 1.7, k * .6, k); o.updateMatrix(); c.setMatrixAt(i, o.matrix); const q = i / N; c.setColorAt(i, new THREE.Color(.80, .68, .50).lerp(new THREE.Color(.50, .13, .085), clamp((q > .28 && q < .74 ? .75 : .18) * (.4 + rnd()), 0, 1))); }
    c.count = 0; c.frustumCulled = false; c.castShadow = c.receiveShadow = true; this.g.add(c);
  }
  boneUp_() {
    const h = this.hole, NA = this.nA, J = this.bJ, g = this.o.osso.geometry, P = g.attributes.position.array, W = g.attributes._w.array, L = g.attributes.aL.array, hand = this.hand2, on = h.p > .004, wax = this.v.wax || 0;
    const p = Math.min(h.p, hand ? 1.25 : 1), dT = p * (hand ? BONE : BONE - .045), rTop = hand ? clamp(dT / .60, .03, R1) : dT > .17 ? R1 : R2 * clamp(dT / .03, .05, 1); this.uB.uRt.value = on ? rTop : 0;
    for (let i = 0; i < NA; i++) {
      const a = i / NA * TAU, ca = Math.cos(a), sa = Math.sin(a), [j1, j2] = this.jit[i]; let k = 0; for (let s = 0; s < 3; s++) { let d = Math.abs(a - (s * TAU / 3 + .5)); d = Math.min(d, TAU - d); k = Math.max(k, h.lam[s] * (1 - ss(d, 1.06, 1.34))); }
      const rt = on ? rTop + j1 : .02, d1 = this.prof_(rTop - .001, p), rb = hand ? clamp((dT - BONE) / .60, 0, .3) : 0;
      // con l'osso sottile tolto le pareti scendono fino alla dura
      const r2 = lerp(hand ? lerp(rt, rb, .55) : Math.min(R2, rt - .004) + j1 * .5, RW + j2 * .6, k), dl = lerp(hand ? this.prof_(lerp(rTop, rb, .55), p) : d1, BONE - .13, k), dv = lerp(this.prof_(Math.min(r2, rTop) - .002, p), BONE, k);
      for (let j = 0; j < J.length; j++) {
        const [t, q] = J[j]; let r, d;
        if (t === 'o') { r = lerp(3.5, rt + .02, 1 - Math.pow(1 - q, 1.0)); d = 0; } else if (t === 'r') { r = rt; d = on ? .012 : 0; }
        else if (t === 'w') { r = rt - .012 * q; d = Math.max(.013, d1 * q); } else if (t === 'l') { r = lerp(rt - .012, r2, q); d = lerp(d1, dl, q); } else if (t === 'v') { r = r2 - .01 * q * (1 - k); d = lerp(dl, dv, q); }
        else { r = lerp(lerp(r2 - .01, rb, q), r2 - .01, k); d = lerp(this.prof_(r, p), BONE, k); }
        if (!on) d = 0; const x = ca * r, z = sa * r, o = j * NA + i; P[o * 3] = x; P[o * 3 + 1] = bone(x, z) - d + (t === 'w' || t === 'v' ? 0 : t === 'l' || t === 'f' ? .004 * Math.sin(r * 60 + a * 3) : 0); P[o * 3 + 2] = z; L[o] = d; W[o * 4] = BONE - d; W[o * 4 + 1] = this.v.per || 0; W[o * 4 + 2] = wax * ss(d, .10, .17) * (1 - ss(d, .56, .64)) * (.75 + 6 * j2); W[o * 4 + 3] = t === 'o' ? lerp(.62, 1, clamp((2.2 - r) / 1.4, 0, 1)) : lerp(1, .62, d / BONE);
      }
    }
    for (const k of ['position', '_w', 'aL']) g.attributes[k].needsUpdate = true; g.computeVertexNormals(); this.gd = 1;
  }
  // periostio: membrana rosea aderente all'osso, spinta ai lati con lo scollatore
  periosteum_() {
    const NA = 96, NR = 14, n = NA * NR, g = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const W = new Float32Array(n * 4); for (let i = 0; i < n; i++) W[i * 4 + 3] = .9; g.setAttribute('_w', new THREE.BufferAttribute(W, 4)); for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + (i + 1) % NA; I.push(a, a + NA, b, b, a + NA, b + NA); } g.setIndex(I); this.pn = { NA, NR };
    this.add('periostio', new THREE.Mesh(g, this.vessel([[.56, .27, .22], [.80, .54, .45]], { uPul: { value: new THREE.Vector2() } }))); this.perUp_();
  }
  perUp_() {
    const { NA, NR } = this.pn, k = this.v.per || 0, g = this.o.periostio.geometry, P = g.attributes.position.array;
    for (let i = 0; i < NA; i++) { const a = i / NA * TAU, ca = Math.cos(a), sa = Math.sin(a), e = 1 / Math.hypot(ca / 1.12, sa / 1.75), r0 = e * k * (1 + .05 * Math.sin(a * 5 + 1) + .035 * Math.sin(a * 11)) + .001; for (let j = 0; j < NR; j++) { const t = j / (NR - 1), r = lerp(r0, 3.5, t * t), x = ca * r, z = sa * r, f = Math.exp(-((r - r0 - .07) ** 2) / .012) * k, o = (j * NA + i) * 3; P[o] = x; P[o + 1] = bone(x, z) + .022 + f * (.075 + .03 * Math.sin(a * 9)) - (j === 0 ? .035 * k : 0); P[o + 2] = z; } }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); this.gd = 1;
  }

  // --- dura e membrana esterna: un disco diviso in quattro lembi, che si ritirano verso l'osso quando se ne coagula il margine
  leaves(R, Rc, y, mat) {
    const NR = 26, NT = 24, n = 4 * NR * NT, g = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('_w', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    for (let q = 0; q < 4; q++) for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NT - 1; i++) { const a = (q * NR + j) * NT + i; I.push(a, a + 1, a + NT, a + 1, a + NT + 1, a + NT); } g.setIndex(I);
    const m = new THREE.Mesh(g, mat); m.userData = { R, Rc, y, NR, NT, rough: .5 }; return m;
  }
  // cut: avanzamento della croce 0..1 (prima un braccio intero, poi l'altro); k[q]: ritiro del lembo q
  // cut: [prima linea, seconda linea], 0..1; from: punto da cui lo strato e' stato inciso (la membrana si apre solo da dove la lama e' affondata)
  leavesUp(m, cut, k, from) {
    const { R, Rc, y, NR, NT, gap = .085 } = m.userData, P = m.geometry.attributes.position.array, W = m.geometry.attributes._w.array, arm = [0, 1, 2, 3].map(q => [cut[q % 2] * 1.12, from ? from[q % 2] : -1]);
    // bracci: 0 e 2 formano la prima linea, 1 e 3 la seconda. Il taglio parte dal braccio 0 e finisce nel 2
    const open = (q, r) => { const [f, f1] = arm[q], s = q < 2 ? (Rc - r) / (2 * Rc) : (Rc + r) / (2 * Rc); return ss(f - s, 0, .10) * (f1 < 0 ? 1 : ss(s - f1, -.03, .05)); };
    for (let q = 0; q < 4; q++) { const am = CR + q * Math.PI / 2 + Math.PI / 4, cm = Math.cos(am), sm = Math.sin(am); for (let j = 0; j < NR; j++) for (let i = 0; i < NT; i++) {
      const r = R * Math.pow(j / (NR - 1), .8), ph = (i / (NT - 1) - .5) * Math.PI / 2, o = (q * NR + j) * NT + i; let s = r * Math.cos(ph), w = r * Math.sin(ph); const X = s * cm - w * sm, Z = s * sm + w * cm, A = open(ph < 0 ? q : (q + 1) % 4, r), dl = r * Math.sin(Math.PI / 4 - Math.abs(ph)); let dy = 0;
      if (r < Rc) { const t = 1 - r / Rc, sb = Math.sqrt(Math.max(0, Rc * Rc - w * w)), e = Math.max(k[q] * .80, A * gap) * ss(t, 0, .06), n = .03 * Math.sin(X * 23 + Z * 17 + q) * k[q]; s = lerp(s, sb, clamp(e + n, 0, .95)); w *= 1 - .10 * k[q] * t; dy = k[q] * (.075 * Math.sin(Math.min(1, t * 1.3) * 2.4) + .03 * Math.sin(ph * 9 + q)) + A * .010 * t; }
      const x = s * cm - w * sm, z = s * sm + w * cm; P[o * 3] = x; P[o * 3 + 1] = bone(x, z) - y + dy; P[o * 3 + 2] = z; W[o * 4] = X; W[o * 4 + 1] = Z; W[o * 4 + 2] = r < Rc * 1.02 ? A * (1 - ss(dl, 0, .11)) : 0; W[o * 4 + 3] = lerp(1, .55, ss(r, RW - .10, RW + .06));
    } }
    m.geometry.attributes.position.needsUpdate = m.geometry.attributes._w.needsUpdate = true; m.geometry.computeVertexNormals(); this.gd = 1;
  }
  dura_() {
    this.uD = { uCoa: { value: 0 }, uBruc: { value: 0 }, uEma: { value: 1 }, uLembi: { value: 0 } }; this.uM = { uBruc: { value: 0 } };
    this.add('dura', this.leaves(.98, .60, BONE + .014, tissue('dura', this.uD, { ...DS, ccr: .14, wet: 1, bump: 1 }))); this.add('membr', this.leaves(.98, .56, BONE + .050, tissue('membr', this.uM, { ...DS, ccr: .10, wet: 1 })));
    this.o.membr.userData.gap = .17; this.leavesUp(this.o.dura, [0, 0], [0, 0, 0, 0]); this.leavesUp(this.o.membr, [0, 0], [0, 0, 0, 0]);
  }

  // --- sotto: corteccia con la membrana interna, e il liquido che la copre
  deep_() {
    const NA = 72, NR = 46, P = [], W = [], I = [], sol = (x, z) => { const s = Math.sin(1.55 * x + 1.15 * Math.sin(1.05 * z + .5) + .9) * Math.cos(1.25 * z + 1.1 * Math.sin(1.15 * x) + .35); return Math.exp(-((s / .24) ** 2)); };
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const r = 3.9 * j / (NR - 1), a = i / NA * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, q = sol(x, z); P.push(x, bone(x, z) - BONE - .06 - .30 * q + (DEPTH + .1) * ss(r, 2.6, 3.9) * .96, z); W.push(q, 0, r / 3.9, lerp(.95, .5, q) * lerp(1, .5, ss(r, .8, 2.4))); if (j < NR - 1) { const b = j * NA + i, c = j * NA + (i + 1) % NA; I.push(b, c, b + NA, c, c + NA, b + NA); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('_w', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); g.computeVertexNormals(); this.uC = { uMi: { value: 1 } }; this.add('cervello', new THREE.Mesh(g, tissue('cervello', this.uC, { ccr: .08, wet: 1 })));
    // liquido: ematoma vecchio, scuro come olio di motore; con il lavaggio schiarisce fino all'acqua. x chiarezza, y sangue fresco, z increspatura
    const u = this.uL = { uL: { value: new THREE.Vector4(0, 0, 0, 0) } }, m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, clearcoat: 1, clearcoatRoughness: .02, transparent: true, envMapIntensity: 1.1, side: THREE.DoubleSide });
    m.onBeforeCompile = q => { Object.assign(q.uniforms, U, u); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xyz;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vQ;uniform sampler2D uN,uN2;uniform float uTime;uniform vec4 uL;
        float wv(vec2 p){float t=uTime;return textureLod(uN2,p*.10+vec2(t*.010,t*.007),3.).g*.050+textureLod(uN2,p*.05-vec2(t*.006,-t*.010),3.).b*.05+sin(length(p)*14.-t*9.)*.008*uL.z*exp(-length(p)*1.6);}`)
        .replace('#include <map_fragment>', `vec2 q=vQ.xz; vec2 wa=(texture2D(uN2,q*.10+uTime*vec2(.010,-.007)).rb-.5)*.9; float cl=texture2D(uN,q*.20+wa*.5+uTime*.012).r*.65+texture2D(uN,q*.52+wa+uTime*.02).r*.45; float k=clamp(uL.x*1.35-(1.-uL.x)*uL.x*3.2*(cl-.42)-.02,0.,1.);
          vec3 ol=mix(vec3(.0150,.0048,.0028),vec3(.052,.0165,.0070),smoothstep(.35,.85,cl)); vec3 pg=vec3(.40,.215,.070),ac=vec3(.60,.52,.40); vec3 c0=mix(ol,pg,smoothstep(.15,.62,k)); c0=mix(c0,ac,smoothstep(.6,1.,k)); c0=mix(c0,mix(vec3(.17,.0045,.0030),vec3(.30,.010,.006),cl),uL.y*smoothstep(.15,.65,cl+uL.y*.6-.2)); diffuseColor.rgb=c0; diffuseColor.a=max(mix(.992,.10,smoothstep(.02,.92,k)),uL.y*.93*smoothstep(.15,.65,cl+uL.y*.6-.2));`)
        .replace('#include <normal_fragment_maps>', '{ vec2 e=vec2(.06,0.); float a=wv(vQ.xz); vec3 g=vec3(a-wv(vQ.xz+e.xy),0.,a-wv(vQ.xz+e.yx))/e.x; normal=normalize(normal+(viewMatrix*vec4(g,0.)).xyz); }').replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;'); };
    const d = new THREE.CircleGeometry(2.4, 64); d.rotateX(-Math.PI / 2); this.add('liq', new THREE.Mesh(d, m)); this.o.liq.castShadow = false; this.o.liq.renderOrder = 1; this.b0 = bone(0, 0);
  }

  hardware_() {
    const c = this.c, on = (x, z, d = 0) => V(x, this.skinY(x, z) + d, z), st = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.075, .030, .016), roughness: .8 }), art = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.50, .11, .08), roughness: .35, clearcoat: .8 });
    this.add('w0', this.weitlaner(c, 1, .30, .42), 'metal');
    // rametti della temporale superficiale tagliati sul margine: monconi rossi, bruni e chiusi dopo la bipolare
    this.sta = [[-1, -.42], [1, -.02], [-1, .47]]; this.sta.forEach(([q, t], i) => { const g = new THREE.Group(), a = pipe([[0, 0, 0], [q * .10, .010, .03], [q * .24, -.01, .05]], .050, art, 12, 10), b = new THREE.Mesh(new THREE.SphereGeometry(.062, 14, 10), st); b.scale.set(.8, .7, 1.25); g.add(a, b); g.userData = { a, b }; this.add('sta' + i, g, 'none'); });
    // drenaggio morbido: dalla cavita' risale nel foro, passa sotto il cuoio capelluto ed esce lontano dalla ferita
    const dm = new THREE.MeshPhysicalMaterial({ color: 0xe9ecea, roughness: .28, clearcoat: .7, transparent: true, opacity: .93 }), L = Math.hypot(...OUT), T = (s, d) => { const x = OUT[0] * s / L, z = OUT[1] * s / L; return V(x, dome(x, z) + d, z); }, rosso = new THREE.MeshBasicMaterial({ color: new THREE.Color(.10, .022, .010) }), g0 = y => { const p = this.b0; return V(...y, 0).setY(p + y[1]); };
    const pts = [V(-2.3, this.b0 - 1.25, .35), V(-1.0, this.b0 - 1.0, .15), V(-.28, this.b0 - .62, .03), V(.12, this.b0 - .15, -.02), T(.66, -.30), T(1.2, -.27), T(2.2, -.17), T(L - .9, -.13), T(L - .25, -.03), T(L + .15, .22), T(L + 1.1, .28)]; void g0;
    const far = [[8.6, -2.4], [11.5, -2.2], [16, 1], [23, 6], [31, 12]].map(([x, z]) => V(x, this.ground(x, z) + .95, z)); this.add('dren', this.group(pipe([...pts, ...far], .165, dm, 190, 12), pipe([...pts, ...far], .085, rosso, 150, 7)), 'metal'); this.dOut = T(L, .06);
    this.add('drenP', this.group(...[-.16, .16].map(d => { const p = T(L + .05, .20); return pipe([p.clone().add(V(-.05, -.16, d - .10)), p.clone().add(V(0, .08, d * .5)), p.clone().add(V(.05, -.16, d + .10))], .022, MAT.silk, 12, 5); })), 'none');
    // spugna di gelatina nel foro
    { const s = new THREE.CylinderGeometry(R1 - .03, RW - .02, .46, 40, 5), P = s.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = .030 * Math.sin(x * 21 + z * 17) + .024 * Math.sin(z * 31 - y * 13) + .02 * Math.sin(x * 43); P.setXYZ(i, x * (1 + n * .7), y + n * (y > 0 ? 1 : 0), z * (1 + n * .7)); } s.computeVertexNormals(); const m = new THREE.Mesh(s, tissue('placca', {}, { wet: .3, ccr: .5, hw: false })); m.position.y = this.b0 - .25; this.add('spugna', m); }
    // bolle d'aria che risalgono nel foro
    { const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .02, clearcoat: 1, transparent: true, opacity: .34, envMapIntensity: 1.6 }), G = new THREE.Group(); this.bub = Array.from({ length: 9 }, (_, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), m); b.userData = { a: i * 2.4, r: .12 + .36 * ((i * .618) % 1), s: .045 + .07 * ((i * .377) % 1), f: i * .37 }; G.add(b); return b; }); this.add('bolle', G, 'none'); }
    void on;
  }

  // cute chiusa a punti staccati di seta: ogni punto entra ed esce a 4 mm dal margine, nodo da un lato e capi corti
  get silk() { return true; }
  closing() {
    const c = this.cuts[0], out = []; if (c.close < -1.15) return out; const S = .72, n = Math.floor((2 * c.L - .5) / S);
    for (let i = 0; i <= n; i++) { const v = -c.L + .25 + i * (2 * c.L - .5) / n; if (v > Math.min(c.close, 1) * c.L - .02) break; const j = Math.sin(i * 12.9) * .5, P = (u, w, h) => { const x = c.X(u, v + w), z = c.Z(u, v + w); return V(x, this.skinY(x, z) + h, z); };
      const B = [P(-.40, .02 * j, -.05), P(-.36, .02 * j, .035), P(-.12, 0, .050), P(.14, 0, .050), P(.36, -.03 * j, .035), P(.40, -.03 * j, -.05)]; for (let q = 1; q < B.length; q++) out.push([B[q - 1], B[q]]);
      const k = P(.30, 0, .055); out.push([P(.25, -.022, .060), P(.345, .022, .066), 2.3], [P(.26, .026, .066), P(.335, -.024, .060), 2.1]); out.push([k, P(.50, .16 + .06 * j, .10)], [P(.50, .16 + .06 * j, .10), P(.66, .22 + .12 * j, .05)], [k, P(.52, -.12 + .05 * j, .09)], [P(.52, -.12 + .05 * j, .09), P(.68, -.10 + .14 * j, .045)]); }
    return out;
  }

  setVariant(v) { this.variant = v; this.hand2 = v === 'hand'; this.hole.p = 0; this.hole.lam = [0, 0, 0]; this.boneUp_(); this.dirty = 1; }
  // bordo della ferita, q lato, t frazione della lunghezza; dy sotto la cute
  lip(q, t, dy = -.22, du = 0) { const c = this.c, w = Math.max(.05, c.w(t)) + du, x = c.X(q * w, t * c.L), z = c.Z(q * w, t * c.L); return V(x, this.skinH(x, z) + dy, z); }

  // avanzamento lungo il percorso 'croce' -> quota tagliata di ciascuna linea (in mezzo la lama e' sollevata)
  lines_(f) { return [clamp(f / .3694, 0, 1), clamp((f - .6306) / .3694, 0, 1)]; }

  targets(k) {
    const c = this.c, b0 = this.b0, S = (u, v, d = .05) => { const x = c.X(u, v), z = c.Z(u, v); return V(x, this.skinH(x, z) + d, z); }, ring = (r, a, d) => { const x = Math.cos(a) * r, z = Math.sin(a) * r; return V(x, bone(x, z) - d, z); };
    switch (k) {
      case 'infiltra': return [S(0, -1.9), S(0, 0), S(0, 1.9), V(OUT[0], this.skinH(...OUT) + .05, OUT[1])];
      case 'sta': return this.sta.map(([q, t]) => this.lip(q, t, -.14, -.02));
      case 'retr': return [S(0, 1.1, -.2)];
      case 'foro': return [V(0, b0 - Math.min(BONE, this.prof_(0, this.hole.p)) + .02, 0)];
      case 'lamina': return [0, 1, 2].map(i => ring(this.hand2 ? .34 : .36, i * TAU / 3 + .5, BONE - .06));
      case 'cera': return [.2, 2.3, 4.4].map(a => ring(R1 - .05, a, .34));
      case 'mma': return [[-.30, .28], [.02, -.42]].map(([x, z]) => V(x, bone(x, z) - BONE + .03, z));
      case 'lembi': return [0, 1, 2, 3].map(q => ring(.33, CR + q * Math.PI / 2 + Math.PI / 4, BONE - .03));
      case 'membrana': return [V(.05, b0 - BONE - .03, 0)];
      case 'centro': return [V(0, b0 - .45, 0)];
      case 'lava': return [Math.PI, 0, -Math.PI / 2, Math.PI / 2].map(a => ring(.30, a, BONE - .10));
      case 'dren': return [V(OUT[0], this.skinH(...OUT) + .06, OUT[1]), V(-.15, b0 - .55, 0)];
      case 'colma': return [V(.1, b0 - .40, 0)];
      case 'spugna': return [V(0, b0 - .12, 0)];
      case 'bordo': return [this.lip(-1, .30, -.16, -.02), this.lip(1, -.38, -.16, -.02)];
    } return [];
  }
  path(k, id) {
    const c = this.c, out = [];
    if (k === 'cut') { const dy = id === 'galea' ? -.22 : 0; for (let v = -.95; v <= .951; v += .05) { const x = c.X(0, v * c.L), z = c.Z(0, v * c.L); out.push(V(x, this.skinY(x, z) + dy + .03, z)); } return out; }
    // giro dei due margini
    if (k === 'bordi') { for (let v = -.72; v <= .721; v += .08) out.push(this.lip(-1, v, -.12, -.02)); for (let v = .72; v >= -.721; v -= .08) out.push(this.lip(1, v, -.12, -.02)); return out; }
    if (k === 'perio') { for (let i = 0; i <= 60; i++) { const t = i / 60, u = .82 * Math.sin(t * Math.PI * 7), v = lerp(-1.35, 1.35, t), x = c.X(u, v), z = c.Z(u, v); out.push(V(x, bone(x, z) + .05, z)); } return out; }
    if (k === 'croce') { const L = .50, P = (a, s) => { const x = Math.cos(a) * s, z = Math.sin(a) * s; return V(x, bone(x, z) - BONE + .03, z); }; for (let i = 0; i <= 12; i++) out.push(P(CR, lerp(L, -L, i / 12))); for (let i = 0; i <= 12; i++) out.push(P(CR + Math.PI / 2, lerp(L, -L, i / 12))); return out; }
    return out;
  }

  sync(st, D, part, tr) {
    const S = (k, v) => this.show(k, v), c = this.c, C = st.crises || {}, was = this.D; this.D = D; this.st = st; this.cutState(c, D, tr, 'cute', D('retr'), 'pelle');
    if (D('galea') || tr('galea') > 0) c.tb = 0; if (D('galea')) c.ts = .35; c.cau = D('bordi');
    const inc = D('cute') || tr('cute') > 0, op = inc && !D('pelle'); S('osso', op); S('periostio', op); S('w0', D('retr') && !(D('galea') || tr('galea') > 0));
    this.tg.pomfo = part('locale', 1) ? 1 : 0; this.tg.per = D('periostio') ? 1 : ss(tr('periostio'), 0, 1) * .97; this.tg.wax = D('cera') ? 1 : [0, 1, 2].filter(i => part('cera', i)).length / 3;
    this.sta.forEach((s, i) => { const o = this.o['sta' + i], cut = c.front > s[1] + .05; S('sta' + i, op && cut && !(D('galea') || tr('galea') > 0)); o.userData.b.visible = part('sta', i); });
    // foro
    const h = this.hole, p = D('fora') ? st.foro ?? 1 : tr('fora'), lam = [0, 1, 2].map(i => part('lamina', i) ? 1 : 0); if (p !== h.p) { h.p = p; this.bd = 1; } this.tg.l0 = lam[0]; this.tg.l1 = lam[1]; this.tg.l2 = lam[2];
    this.tg.dust = D('lamina') || part('lamina', 0) ? 0 : 1; const thru = D('fora') || p > .9;
    // dura: arteria coagulata, croce, lembi
    S('dura', thru && op); S('membr', D('fora') && op && (tr('dura') > 0 || D('dura'))); this.tg.coa = [0, 1].filter(i => part('arteria', i)).length / 2; const dc = D('dura') ? 1 : tr('dura'); if (dc !== this.dc) { this.dc = dc; this.dd = 1; } for (let i = 0; i < 4; i++) this.tg['dl' + i] = part('lembi', i) ? 1 : 0; this.tg.ml = D('membrana') ? 1 : 0;
    // liquido: livello (0 sotto la dura, 1 colmo nel foro, -1 cavita' svuotata), chiarezza, sangue fresco
    const nl = D('lava') ? 4 : (st.part.lava || []).filter(Boolean).length, M = D('membrana'), dp = st.deep != null && !M; this.deep = dp ? st.deep : null; if (dp) this.dd = 1; this.both = st.deep != null && !D('lembi'); S('liq', (M || dp) && op); S('cervello', (M || dp) && op);
    this.tg.liv = !M ? 0 : D('aria') ? .72 : D('dren') || D('interna') || D('lava') ? -.25 : nl ? .45 : D('lento') ? -.55 : st.deep != null ? .12 : .80; this.tg.chi = !M ? 0 : D('lava') ? .97 : nl * .235; this.tg.cer = !M ? 0 : D('aria') ? .5 : D('lava') ? .42 : D('lento') ? .28 : .05;
    this.tg.fre = C.cs_bleed === 'active' && !D('cr_bl_wash') ? 1 : 0; if (M && was && !this.wasM) this.gush = 1; this.wasM = M; if (!M) this.gush = 0;
    S('dren', D('dren')); S('drenP', D('dren')); this.tg.tun = part('dren', 0) && D('dren') ? 1 : 0; S('spugna', D('spugna') && op); S('bolle', C.cs_air === 'active' && !D('cr_air_out'));
    this.tg.ruga = 0; for (const g of this.gauze) g.visible = D('cute');
  }

  anim(dt, t, beat, k) {
    const v = this.v, h = this.hole, near = (a, b) => Math.abs(a - b) > .002, L = [v.l0 || 0, v.l1 || 0, v.l2 || 0]; this.pul = beat.sys;
    if (L.some((q, i) => near(q, h.lam[i])) || near(v.wax || 0, this.wx ?? 9) || this.bd) { h.lam = L; this.wx = v.wax || 0; this.bd = 0; this.boneUp_(); }
    if (near(v.per || 0, this.pr ?? 9)) { this.pr = v.per || 0; this.perUp_(); this.bd = 1; }
    if ([v.pomfo || 0, v.tun || 0].some((q, i) => near(q, (this.bmp ??= [0, 0])[i]))) { this.bmp = [v.pomfo || 0, v.tun || 0]; this.dirty = 1; }
    const D4 = [0, 1, 2, 3].map(i => v['dl' + i] || 0), key = D4.reduce((a, b) => a + b, 0); if (this.dd || near(key, this.dk ?? 9)) { this.dk = key; this.mk = 9; this.dd = 0; const ln = this.lines_(this.dc || 0); this.leavesUp(this.o.dura, ln, D4); if (this.deep != null) { const [a, b] = this.lines_(this.deep), s = t => .083 + .833 * t; this.leavesUp(this.o.membr, ln, [0, 0, 0, 0], a < 1 ? [s(a), -1] : [9, s(b)]); } } if (this.deep == null && near(v.ml || 0, this.mk ?? 9)) { this.mk = v.ml || 0; this.leavesUp(this.o.membr, v.ml > .01 ? [1, 1] : [0, 0], D4.map(q => .95 * (v.ml || 0) * q))   /* la membrana si ritira insieme al lembo che la copre */; }
    this.uD.uCoa.value = v.coa || 0; this.uD.uBruc.value = clamp(key / 4 * 1.2, 0, 1); this.uD.uLembi.value = (this.dc || 0) > .5 ? 1 : 0; this.uD.uEma.value = v.ml > .5 ? .25 : 1; this.uM.uBruc.value = v.ml || 0;
    // aperte insieme dura e membrana, il sangue sale, trabocca e poi scende sotto i lembi, che restano da coagulare
    if (this.both && this.wasM) { this.tg.liv = this.gush > .4 ? .80 : -.10; if (this.gush > 0 && this.gush < .34) { this.gush = 0; this.world?.fluid.clear(); } }
    // la dura e il liquido pulsano con il cervello
    const pu = beat.sys * .012; this.o.dura.position.y = pu; this.o.membr.position.y = pu; this.o.cervello.position.y = -DEPTH + (v.cer || 0) + beat.sys * .035 * (.4 + (v.cer || 0));
    const l = v.liv ?? 0, y = l >= 0 ? lerp(-BONE - .15, -.10, l) : lerp(-BONE - .15, -BONE - 1.35, -l), ly = this.b0 + y + pu * 2; if (Math.abs(ly - (this.ly ?? 9)) > .02) { this.ly = ly; this.hd = 1; } this.o.liq.position.y = ly; this.uL.uL.value.set(v.chi || 0, v.fre || 0, clamp(this.gush + (this.wash || 0), 0, 1), 0);
    if (this.gush > 0) this.gush = Math.max(0, this.gush - dt / 5.5); if (this.wash > 0) this.wash = Math.max(0, this.wash - dt / 1.6);
    // trucioli
    const n = Math.round(this.chips.instanceMatrix.count * clamp(h.p, 0, 1) * (v.dust ?? 1)); this.chips.count = n; this.chips.visible = n > 0 && this.o.osso.visible;
    if (this.o.bolle.visible) for (const b of this.bub) { const { a, r, s, f } = b.userData, q = (t * .7 + f * 3) % 1; b.position.set(Math.cos(a) * r, ly + .02 + .05 * q, Math.sin(a) * r); b.scale.setScalar(s * Math.min(1, q * 4) * (q > .94 ? 0 : 1)); }
    if (this.c.half > .05) this.sta.forEach(([q, f], i) => { const o = this.o['sta' + i]; if (o.visible) o.position.copy(this.lip(q, f, -.15, -.03)); }); void k;
  }

  // il cuoio capelluto sanguina molto: rametti arteriosi a getto finche' non si coagulano, gemizio dai margini, midollo dall'osso forato
  bleed(F, dt, t, dry) {
    const D = this.D, st = this.st, R = Math.random, w = this.world; if (!D) return; super.bleed(F, dt, t, dry * (D('bordi') ? .35 : D('sta') ? .8 : 1.15)); if (D('galea')) return;
    this.sta.forEach(([q, f], i) => { if (this.c.front < f + .05 || D('sta') || st.part.sta?.[i]) return; const p = this.lip(q, f, -.12, -.03), a = (.25 + 1.1 * this.pul) * dry; F.add(p.x - q * .08, p.z, .07 + R() * .05, a * dt * .9); if (w && R() < dt * 42 * this.pul) w.drop(p, -q * (5 + R() * 5), 9 + R() * 9 * this.pul, (R() - .5) * 4, .018 + R() * .035); });
    if (this.hole.p > .28 && !D('cera')) { const n = [0, 1, 2].filter(i => st.part.cera?.[i]).length, a = R() * TAU, r = R1 - .10 - R() * .06; if (this.hole.p * BONE > .24) F.add(Math.cos(a) * r, Math.sin(a) * r, .05 + R() * .05, dt * .20 * (1 - n / 3)); }
    // lama entrata nella membrana: il sangue vecchio affiora lungo la fessura
    if (this.deep != null && (this.dc || 0) > this.deep && R() < dt * 44) { const f = lerp(this.deep, this.dc, R()), [a, b] = this.lines_(f); if (f < .3694 || f > .6306) { const l = f < .5 ? 0 : 1, s = lerp(.5, -.5, l ? b : a), A = CR + l * Math.PI / 2, x = Math.cos(A) * s, z = Math.sin(A) * s; F.add(x, z, .035 + R() * .03, .022, 0, 0, 1); if (w && R() < .10) w.drop(V(x, this.b0 - BONE, z), (R() - .5) * 2, 3 + R() * 4, (R() - .5) * 2, .015 + R() * .02, 1); } }
    // apertura della membrana: esce sangue vecchio sotto pressione, poi cola
    const g = this.gush; if (g > 0) { const e = g ** 1.6; for (let i = 0; i < 3; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .5; F.add(Math.cos(a) * r, Math.sin(a) * r, .16 + R() * .12, dt * (.35 + 5.2 * e), 0, 0, 1); } if (w && g > .45 && R() < dt * 90 * e) w.drop(V((R() - .5) * .5, this.b0 - .1, (R() - .5) * .5), (R() - .5) * 9, 7 + R() * 12 * e, (R() - .5) * 9, .03 + R() * .06, 1); }
    // lavaggio: esce acqua sempre meno torbida
    if (this.wash > 0) { const c = this.v.chi || 0; for (let i = 0; i < 3; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .5; F.add(Math.cos(a) * r, Math.sin(a) * r, .16 + R() * .14, dt * 2.6 * this.wash, 0, 0, 1 + clamp(.12 + c * .95, 0, .999)); } if (w && R() < dt * 26) w.drop(V((R() - .5) * .6, this.b0 - .05, (R() - .5) * .6), (R() - .5) * 7, 6 + R() * 6, (R() - .5) * 7, .02 + R() * .04, 1.2 + c * .8); }
  }
  // chiamato dal trapano a ogni passo: impasto di polvere d'osso, acqua e poco sangue
  drill(c, dt, vel, p) {
    const R = Math.random, w = this.world, red = p > .28 && p < .72; if (!w) return; for (let i = 0; i < 2; i++) { const a = R() * TAU, r = .72 + R() * .25; w.fluid.add(Math.cos(a) * r, Math.sin(a) * r, .10 + R() * .10, dt * vel * 1.3, Math.cos(a) * .3, Math.sin(a) * .3, red && R() < .4 ? 0 : 1.93); }
    if (R() < dt * vel * (this.hand2 ? 16 : 46)) { const a = R() * TAU, s = this.hand2 ? 3 : 9; w.drop(V(Math.cos(a) * .75, bone(Math.cos(a) * .75, Math.sin(a) * .75) + .06, Math.sin(a) * .75), Math.cos(a) * s * R(), 3 + R() * s, Math.sin(a) * s * R(), .012 + R() * .025, red && R() < .5 ? 0 : 1.9); }
  }
  poolY(k) { return lerp(this.b0 - .9, this.b0 + .34, k); }
}
