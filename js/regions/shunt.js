// Derivazione ventricolo-peritoneale destra. Lo stesso paziente, supino e con la testa girata a sinistra, visto da tre campi:
//  - ShuntHead: il punto di Kocher, con la cute in alto (il campo e' ruotato, non il paziente)
//  - ShuntTrunk: da dietro l'orecchio all'addome, con la gravita' vera
//  - ShuntScope: la cavita' addominale vista dal laparoscopio
// Shunt li tiene insieme e mostra quello dell'inquadratura in corso.
// Misure in cm: cuoio capelluto .50 (Ungar 2018, Brandmeir 2016), osso frontale .72 (5-8 mm: Hu 2026), catetere 2.5 mm (Amirah 2025), parenchima fino al ventricolo 3.1 (Wang 2025),
// grasso della parete addominale 1.6 e retto .85 (Li 2025), corpo di ADULT (Gordon 2014).
import * as THREE from 'three';
import { MAT, pipe, vpValve } from '../tools.js';
import { U, tissue } from '../tissue.js';
import { Region, Cut, V } from './base.js';
import { Head } from './head.js';
import { tube, tree, topY, smin, net } from '../iso.js';
import { limb, egg, join, Figure, bodyFrames, headAxes, ADULT } from '../body.js';
const { clamp, lerp, smoothstep: ss } = THREE.MathUtils, TAU = Math.PI * 2, DS = { side: THREE.DoubleSide };

export const SHUNT_CAMS = {
  vp_scalp: [[.5, 31, 10], [.5, .4, .1]],
  vp_head: [[.3, 24, 9], [.3, .3, .2]],
  vp_hole: [[0, 27, 8], [0, .2, 0], 13],
  vp_deep: [[.4, 29, 6], [0, -.1, 0], 8],
  vp_drill: [[1.4, 25, 20], [.3, 3.6, -.2], 27],
  vp_pass: [[-9, 27, 24], [.2, 4.2, .6], 26],
  vp_end: [[-4.0, 24, 12], [-3.2, .2, 2.4], 24],
  vp_all: [[2, 150, 62], [2, -6, 30]],
  vp_retro: [[-2, 30, 6], [-2, -4, -1.5], 22],
  vp_tun: [[0, 46, 12], [0, 0, 4], 26],
  vp_belly: [[.8, 32, 56.2], [.8, 4, 47.4]],
  vp_wall: [[.2, 31, 53.5], [.1, 3, 49], 14],
  vp_navel: [[4.5, 32, 66], [4.5, 5, 57.5]],
  vp_in: [[-1.0, 8.6, 14.0], [-1.0, 2.5, -3.0], 54],
  vp_in_near: [[-5.4, 9.8, 5.2], [1.2, 4.3, -6.0], 34, 1.82],
  vp_in_gut: [[-.6, 7.6, 13.4], [.25, -2.6, 5.2], 34],
};
export const SCALP = .50, BONE = .72, PAR = 3.1, R1 = .70, R2 = .55, CATH = .125;
const SK = [7.7, 9.6, 8.6], KP = [-2.902, 4.299, 10.126];   // Kocher: 11 cm dal nasion lungo la volta, 3 cm a destra della linea mediana (StatPearls 2026, Wakuta 2026)

// --- terne. W: paziente supino a testa dritta (x sinistra, y avanti, z piedi). Dentro la testa: l sinistra, f viso, a vertice -> W = [l, f, -a]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const m = Math.hypot(...a); return a.map(v => v / m); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// campo H: y = normale al cranio nel punto di Kocher, x verso la destra del paziente, -z verso il viso
const AX = (() => { const n = unit(KP.map((v, i) => (v - [0, -.8, 3.6][i]) / SK[i] ** 2)), Y = [n[0], n[1], -n[2]], X = unit([-1, 0, 0].map((v, i) => v + Y[0] * Y[i])), Z = cross(X, Y), R = w => [dot(X, w), dot(Y, w), dot(Z, w)]; return [R([1, 0, 0]), R([0, 1, 0]), R([0, 0, -1])]; })();
const HO = [0, 1, 0].map((v, j) => v - KP[0] * AX[0][j] - KP[1] * AX[1][j] - KP[2] * AX[2][j]);
const inH = (l, f, a) => V(...[0, 1, 2].map(j => HO[j] + l * AX[0][j] + f * AX[1][j] + a * AX[2][j]));
// direzione giusta del catetere: verso l'angolo interno dell'occhio dello stesso lato, sul piano che passa per i meati acustici (Wakuta 2026, Wu 2026)
export const AIM = (() => { const d = [.117, -.424, -.898]; return V(...[0, 1, 2].map(j => d[0] * AX[0][j] + d[1] * AX[1][j] + d[2] * AX[2][j])).normalize(); })();
const EC = [0, 1, 2].map(j => HO[j] - .8 * AX[1][j] + 3.6 * AX[2][j]);
const dome = (x, z) => { let A = 0, B = 0, D = -1; for (let i = 0; i < 3; i++) { const l = AX[i], k = ((x - EC[0]) * l[0] + (z - EC[2]) * l[2] - EC[1] * l[1]) / SK[i], q = l[1] / SK[i]; A += q * q; B += 2 * k * q; D += k * k; } const d = B * B - 4 * A * D; return d > 0 ? (-B + Math.sqrt(d)) / (2 * A) : -9; };
const bone = (x, z) => dome(x, z) - SCALP;

// --- lembo a C: arco di raggio FR attorno a (FX, FZ); la base guarda verso l'orecchio (AH), da li' arriva il sangue e da li' passera' il catetere
const FX = -.10, FZ = -.05, FR = 2.05, AH = .42, BE = .68, HC = Math.cos(AH), HS = Math.sin(AH), SM = FR * (1 + Math.cos(BE));
const arcA = f => AH + BE + f * (TAU - 2 * BE), rIn = a => { let d = Math.abs(((a - AH) % TAU + TAU + Math.PI) % TAU - Math.PI); return d < BE ? FR * Math.cos(BE) / Math.cos(d) : FR; }, arcF = a => ((a - AH - BE) % TAU + TAU) % TAU / (TAU - 2 * BE);
const geo = (n, I, ex = []) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const W = new Float32Array(n * 4); for (let i = 0; i < n; i++) W[i * 4 + 3] = 1; g.setAttribute('_w', new THREE.BufferAttribute(W, 4)); if (ex.includes('aL')) g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setIndex(I); return g; };
// griglia na x nr, chiusa sul primo indice se loop
const quads = (na, nr, loop, flip, o = 0) => { const I = []; for (let j = 0; j < nr - 1; j++) for (let i = 0; i < (loop ? na : na - 1); i++) { const a = o + j * na + i, b = o + j * na + (i + 1) % na; flip ? I.push(a, a + na, b, b, a + na, b + na) : I.push(a, b, a + na, b, b + na, a + na); } return I; };
const done = g => { for (const k in g.attributes) g.attributes[k].needsUpdate = true; g.computeVertexNormals(); };
// strati del cuoio capelluto lungo lo spessore t 0..1: derma, grasso, galea (codifica di 'parete')
const strato = t => t < .28 ? lerp(.80, 1.1, t / .28) : t < .80 ? lerp(1.25, 2.25, (t - .28) / .52) : lerp(2.42, 2.66, (t - .80) / .20);
export const silicone = (o = 1) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.86, .56, .26), roughness: .30, clearcoat: .75, clearcoatRoughness: .18, transparent: o < 1, opacity: o, envMapIntensity: 1.1 });
export const chiaro = () => new THREE.MeshPhysicalMaterial({ color: 0xeceee9, roughness: .26, clearcoat: .8, transparent: true, opacity: .90 });

// un volume del tronco costruito nel riferimento del letto, portato nel campo H con un moto rigido
const moto = (toT, toH) => f => { const g = (x, y, z) => f(...toT(x, y, z)), c = [f.b[0], f.b[2]].flatMap(x => [f.y0, f.y].flatMap(y => [f.b[1], f.b[3]].map(z => toH(x, y, z)))), m = (i, q) => Math[q](...c.map(p => p[i])); return Object.assign(g, { k: f.k, b: [m(0, 'min'), m(2, 'min'), m(0, 'max'), m(2, 'max')], y: m(1, 'max'), y0: m(1, 'min') }); };

// il tessuto dei vasi con un rilievo diverso
const tissueV = (R, c, bump) => tissue('arteria', { uCa: { value: new THREE.Color(...c[0]) }, uCb: { value: new THREE.Color(...c[1]) }, ...R.un }, { side: THREE.DoubleSide, ccr: .14, bump });
// organi bagnati ma senza sangue sopra: niente velo rosso, grasso e vasi a scelta
const pulito = (R, c, q, cc = .45, ro = .32, bu = .8, lav = 0) => { const m = tissueV(R, c, bu), g = m.onBeforeCompile, k = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { g(s, r); s.fragmentShader = s.fragmentShader.replace('fat*.40*(1.-vW.z)', '0.').replace('cap*.55*(1.-vW.z)', 'cap*' + q.toFixed(2)).replace('*.012*uRaw*(1.-vW.z*.6)', '*0.').replace('vec3 bloodCol(vec3 c,float t){', 'vec3 bloodCol(vec3 c,float t){ t=0.;').replace('bloodAt(vP+vec3(wq.x,0.,wq.y))', lav ? 'vec4(0.)' : 'bloodAt(vP+vec3(wq.x,0.,wq.y))').replace('ro=.32+', 'ro=' + ro.toFixed(2) + '+'); }; m.clearcoat = cc; m.specularIntensity = .55; m.clearcoatRoughness = .20; m.customProgramCacheKey = () => k() + 'nudo' + q + ro + lav; return m; };
// unione morbida di tanti pezzi piccoli: una griglia in pianta valuta solo quelli entro D dal punto; oltre, la distanza vale D (D deve superare 7 passi della maglia)
const bosco = (F, k = .3, D = 1.3, c = .8) => {
  const M = new Map(), bx = F.map(f => f.box ? [f.box[0], f.box[2], f.box[3], f.box[5]] : f.b), vuoto = [], K = (x, z) => Math.floor(x / c) * 4096 + Math.floor(z / c);
  F.forEach((f, i) => { const b = bx[i]; for (let x = Math.floor((b[0] - D) / c); x <= Math.floor((b[2] + D) / c); x++) for (let z = Math.floor((b[1] - D) / c); z <= Math.floor((b[3] + D) / c); z++) { const q = x * 4096 + z; M.has(q) ? M.get(q).push(f) : M.set(q, [f]); } });
  const f = (x, y, z) => { let d = D; for (const g of M.get(K(x, z)) || vuoto) d = smin(d, g(x, y, z), k); return d; }, m = (i, q) => Math[q](...bx.map(b => b[i])), ys = F.map(f => f.box ? [f.box[1], f.box[4]] : [f.y0, f.y]);
  f.box = [m(0, 'min'), Math.min(...ys.map(v => v[0])), m(1, 'min'), m(2, 'max'), Math.max(...ys.map(v => v[1])), m(3, 'max')]; return Object.assign(f, { b: [f.box[0], f.box[2], f.box[3], f.box[5]], y0: f.box[1], y: f.box[4] });
};
// grasso dell'omento: lo stesso del pannicolo, lobulare, ma lavato
const grasso = (q = 1) => { const m = tissue('parete', { uFib: { value: V(0, .05, 1) } }, { ...DS, ccr: .22, wet: .7 }), g = m.onBeforeCompile, k = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { g(s, r); s.fragmentShader = s.fragmentShader.replace('bloodAt(vP+vec3(wq.x,0.,wq.y))', 'vec4(0.)').replace('uBlood*.3-.66)*.10*', 'uBlood*.3-.66)*' + (q * .1).toFixed(3) + '*'); }; m.customProgramCacheKey = () => k() + 'omento' + q; m.emissive = new THREE.Color(.050, .026, .007); return m; };
// vene e solchi dentro la superficie. so: [colore, forza, scala] dei solchi fra i lobuli; va: [colore, forza, scala] dei vasi
const velato = (m, so, va) => { const g = m.onBeforeCompile, k = m.customProgramCacheKey, c = q => `vec3(${q.map(v => v.toFixed(3)).join()})`; m.onBeforeCompile = (s, r) => { g(s, r); s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb=col;', `${so ? `{ float l0=triL(uN3,vP*${so[2].toFixed(3)},bw,1.6).r; col=mix(col,${c(so[0])},(1.-smoothstep(.16,.60,l0))*${so[1].toFixed(2)}); }` : ''} ${va ? `{ float v0=vasi(vP,bw,${va[2].toFixed(3)},.3); col=mix(col,${c(va[0])},v0*${va[1].toFixed(2)}); }` : ''} diffuseColor.rgb=col;`); }; m.customProgramCacheKey = () => k() + 'vel' + [so, va].join('_'); return m; };
const conGrasso = (m, v = 1.75) => { m.geometry.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count).fill(v), 1)); return m; }, caso = (i, s = 1.3) => { const q = Math.sin(i * 127.1 + s) * 43758.5; return q - Math.floor(q); };

export class ShuntHead extends Region {
  setup() {
    this.hair = new THREE.Vector4(1, .10, 1, 0);
    this.B = [-7, 7.5, -6.5, 6.5]; this.win = [-5.4, 5.8, -4.6, 4.9]; this.frame = { x: -12, z: -10, w: 24, d: 20, k: 1.6 };
    this.pads = [[-8.6, 2.2, 4.2, 4.4, .4, 2.1], [3.4, 8.2, 4.8, 3.4, -.25, 5.3]];
    // il taglio vero e' l'arco qui sotto: questo serve solo al motore
    this.c = new Cut({ x: 0, z: 0, dir: [0, 1], L: .1, W: .1, floor: .5, small: 1, mark: 0 }); this.cuts = [this.c];
    this.rate = { lem: 1.5, per: 3, wax: 2.2, dl0: 2.4, dl1: 2.4, dl2: 2.4, dl3: 2.4, dust: 1.4, coa: 2.6, cor: 2.2, l0: 6, chi: 1.2, via: 1.4, tira: 1.2 };
    this.hole = { p: 0, lam: [0, 0, 0] }; this.pul = 0; this.f = { cut: 0, close: 0, k: 0 };
  }
  anatomy() {
    // lo stesso paziente del campo del tronco, portato qui con un moto rigido attorno alla testa
    const F = bodyFrames(), T = trunkFrame(), passa = (A, a, B, b) => (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]], q = A.map(r => dot(p, r)); return [0, 1, 2].map(j => b[j] + q[0] * B[0][j] + q[1] * B[1][j] + q[2] * B[2][j]); }, toH = passa(F.B, F.HO, F.AX, F.HK), toT = passa(F.AX, F.HK, F.B, F.HO);
    return {
      fig: Figure.get('shunt', { key: 'H', map: toH }), y0: -26, R: 40, Z: 44, table: [0, 30, -26, 44], band: .30, lift: .4, sag: .10, it: 60, core: (x, z) => 1.3 - Math.hypot(x / 5, z / 4.4), win: [[-5.0, -4.3], [4.9, -4.5], [5.7, 4.6], [-4.8, 4.9]],
      over: [moto(toT, toH)(T.rotolo)],
    };
  }
  skin0(x, z) { return dome(x, z); }
  dep(r) { const h = this.hole; if (r > R1 || !h.p) return 0; if (h.lam[0] > .9 && r < .62) return BONE; return this.prof_(r, h.p); }
  prof_(r, p) { const d = p * (BONE - .045); return r < R2 ? clamp(d + .018 * (1 - r / R2), 0, BONE - .022) : clamp(d - .17, 0, BONE - .15); }
  // dentro l'arco, a lembo aperto, la superficie e' l'osso
  bump(x, z) { const k = this.f?.k || 0; if (k < .3) return 0; const dx = x - FX, dz = z - FZ, r = Math.hypot(dx, dz), a = dx * HC + dz * HS; return r < FR && a < FR * Math.cos(BE) ? -SCALP * ss(k, .3, .7) - this.dep(Math.hypot(x, z)) : 0; }

  build() {
    // la griglia della cute non disegna il disco del lembo: lo fanno l'anello e il lembo
    { const s = this.sk; for (let j = 0; j < s.nz; j++) for (let i = 0; i < s.nx; i++) if (Math.hypot(s.x0 + i * s.S - FX, s.z0 + j * s.S - FZ) < FR + 1.15) s.on[j * s.nx + i] = 0; }
    this.rd = 1; this.ring_(); this.flap_(); this.bone_(); this.periosteum_(); this.dura_(); this.deep_(); this.hardware_(); const S = this.sala = Head.prototype.sala_.call(this); this.g.add(S);
    // la sala sta nel riferimento del paziente: gira con lui attorno al campo
    { const T = trunkFrame(), m = new THREE.Matrix4(), e = [0, 1, 2].map(j => [0, 1, 2].map(i => T.B[0][j] * AX[0][i] + T.B[1][j] * AX[1][i] + T.B[2][j] * AX[2][i])); m.makeBasis(V(...e[0]), V(...e[1]), V(...e[2])); const o = V(...T.o).applyMatrix4(m), h = V(...HO).sub(o); m.setPosition(h); S.matrixAutoUpdate = false; S.matrix.copy(m); }
  }
  // --- cute attorno al lembo: anello con il margine tagliato e il suo spessore
  ring_() {
    const NA = this.nR = 168, NR = 9, ND = 9; this.rg = { NA, NR, ND }; const g = geo(NA * NR, quads(NA, NR, 1, 0)); this.add('anello', new THREE.Mesh(g, this.skin.material));
    const w = geo(NA * ND, quads(NA, ND, 1, 1), ['aL']); this.mW = tissue('parete', { uFib: { value: V(0, .05, 1) } }, { ...DS, ccr: .17, wet: .85 }); this.add('orlo', new THREE.Mesh(w, this.mW)); { const L = w.attributes.aL.array, W = w.attributes._w.array; for (let j = 0; j < ND; j++) for (let i = 0; i < NA; i++) { L[j * NA + i] = strato(j / (ND - 1)); W[(j * NA + i) * 4 + 3] = lerp(1, .62, j / (ND - 1)); } }
  }
  // apertura del taglio all'angolo a: 0 chiuso
  gap_(a) { const d = Math.abs(((a - AH) % TAU + TAU + Math.PI) % TAU - Math.PI); if (d < BE) return 0; const s = arcF(a), f = this.f, e = ss(Math.min(s, 1 - s) * 9.2, 0, .8), o = ss((f.cut - s) * 9.2, 0, .5) * (f.close > 0 ? 1 - ss((f.close - s) * 9.2, 0, .5) : 1); return o * e * lerp(.035, .13, f.k); }
  ringUp_() {
    const { NA, NR, ND } = this.rg, P = this.o.anello.geometry.attributes.position.array, Q = this.o.orlo.geometry.attributes.position.array;
    for (let i = 0; i < NA; i++) { const a = i / NA * TAU, c = Math.cos(a), s = Math.sin(a), r0 = rIn(a), o = this.gap_(a), lip = o / .13 * .05;
      for (let j = 0; j < NR; j++) { const t = j / (NR - 1), r = lerp(r0 + o + .006 * Math.sin(a * 31) * (o > .01), FR + 1.62, t ** 1.5), x = FX + c * r, z = FZ + s * r, q = (j * NA + i) * 3; P[q] = x; P[q + 1] = dome(x, z) + .004 + lip * Math.exp(-((r - r0 - o) ** 2) / .10) - (j ? 0 : lip * .5); P[q + 2] = z; }
      for (let j = 0; j < ND; j++) { const t = j / (ND - 1), r = r0 + o + .05 * Math.sin(t * 3.1) * Math.min(1, o * 12) * (1 + .5 * Math.sin(a * 23)) + .01 * Math.sin(a * 41 + j), x = FX + c * r, z = FZ + s * r, q = (j * NA + i) * 3; Q[q] = x; Q[q + 1] = dome(x, z) + .004 + lip * .5 * (1 - t) - t * SCALP; Q[q + 2] = z; } }
    done(this.o.anello.geometry); done(this.o.orlo.geometry); this.gd = 1;
  }
  // --- lembo: disco con il suo spessore (cute sopra, galea sotto), che si arrotola sulla base e si appoggia rovesciato
  flap_() {
    const NA = 132, NR = 15, ND = 8; this.fg = { NA, NR, ND }; this.add('lembo', new THREE.Mesh(geo(NA * NR, quads(NA, NR, 1, 0)), this.skin.material));
    const gal = tissue('peri', { uTent: { value: 0 } }, { ...DS, wet: .8, ccr: .24 }); this.add('galea', new THREE.Mesh(geo(NA * NR, quads(NA, NR, 1, 1)), gal)); { const W = this.o.galea.geometry.attributes._w.array; for (let i = 0; i < NA * NR; i++) { W[i * 4 + 1] = .55; W[i * 4 + 3] = .95; } }
    const w = geo(NA * ND, quads(NA, ND, 1, 0), ['aL']); this.add('bordo', new THREE.Mesh(w, this.mW)); { const L = w.attributes.aL.array; for (let j = 0; j < ND; j++) for (let i = 0; i < NA; i++) L[j * NA + i] = strato(j / (ND - 1)); }
  }
  // posizione del punto (x, z) del lembo alla profondita' d, con ribaltamento k
  fold_(x, z, d, k, out) {
    const dx = x - FX, dz = z - FZ, a = dx * HC + dz * HS, b = dz * HC - dx * HS, h0 = FR * Math.cos(BE), s = Math.max(0, h0 - a), y = dome(x, z); if (k < .003) return out.set(x, y + .004 - d, z);
    const ph = k * 3.45, sb = .78, q = Math.min(s, sb), K = ph / sb, hx = FX + HC * h0 - HS * b, hz = FZ + HS * h0 + HC * b, y0 = dome(hx, hz), fi = K * q, X = Math.sin(fi) / K + (s - q) * Math.cos(ph), Y = (1 - Math.cos(fi)) / K + (s - q) * Math.sin(ph), e = (y - y0) * lerp(1, .25, k) - d * (1 - .34 * k * ss(s, 0, .25) * (1 - ss(s, sb, sb + .5))) + .03 * k * Math.sin(b * 3.1 + s * 2), u = X - e * Math.sin(fi), v = y0 + Y + e * Math.cos(fi), px = hx - HC * u, pz = hz - HS * u;
    // rovesciato si appoggia sulla cute vicina; il bordo libero si solleva appena
    const m = dome(px, pz) + .03 + (fi > 1.6 ? d : SCALP - d) * .96 + .10 * ss(s, 2.4, 3.3), t = m - v; return out.set(px, u < .05 ? v + (t > 0 ? t : t > -.25 ? .5 * (t + .25) ** 2 * .0 : 0) : v, pz);
  }
  flapUp_() {
    const { NA, NR, ND } = this.fg, k = this.f.k, o = this.o, P = o.lembo.geometry.attributes.position.array, G = o.galea.geometry.attributes.position.array, E = o.bordo.geometry.attributes.position.array, W = o.bordo.geometry.attributes._w.array, v = V(0, 0, 0), cx = FX - HC * .45, cz = FZ - HS * .45;
    for (let i = 0; i < NA; i++) { const a = i / NA * TAU, c = Math.cos(a), s = Math.sin(a);
      // bordo del lembo lungo la semiretta dal suo centro
      const ox = cx - FX, oz = cz - FZ, B = ox * c + oz * s, q = Math.sqrt(B * B - (ox * ox + oz * oz - FR * FR)) - B, den = c * HC + s * HS, h = den > 1e-3 ? (FR * Math.cos(BE) - (ox * HC + oz * HS)) / den : 1e9, hinge = h < q, r0 = Math.min(q, h), ga = Math.atan2(cz + s * r0 - FZ, cx + c * r0 - FX), re = r0 - (hinge ? 0 : this.gap_(ga) * .35);
      for (let j = 0; j < NR; j++) { const t = Math.pow(j / (NR - 1), .8), r = re * t, x = cx + c * r, z = cz + s * r, n = (j * NA + i) * 3; this.fold_(x, z, j === NR - 1 && !hinge ? .03 : 0, k, v); P.set([v.x, v.y, v.z], n); this.fold_(x, z, SCALP - .02 + .012 * Math.sin(x * 2.3 + 1.7 * Math.sin(z * 1.9)) * Math.sin(z * 2.9 + x), k, v); G.set([v.x, v.y, v.z], n); }
      for (let j = 0; j < ND; j++) { const t = j / (ND - 1), r = re - (hinge ? 0 : .03 * Math.sin(t * 3.1) * (1 + .4 * Math.sin(a * 27)) * Math.min(1, k * 8)), n = j * NA + i; this.fold_(cx + c * r, cz + s * r, .03 * (1 - t) + t * (SCALP - .02), k, v); E.set([v.x, v.y, v.z], n * 3); W[n * 4 + 3] = lerp(.95, .7, t); } }
    for (const n of ['lembo', 'galea', 'bordo']) done(o[n].geometry); this.gd = 1;
  }

  // --- osso, periostio: come nel caso del foro parietale, qui attorno al punto di Kocher
  bone_() {
    const NA = this.nA = 112, J = this.bJ = []; for (let i = 0; i < 16; i++) J.push(['o', Math.pow(i / 15, 1.9)]); J.push(['r', 0]); for (let i = 1; i <= 9; i++) J.push(['w', i / 9]); for (let i = 1; i <= 7; i++) J.push(['l', i / 7]); for (let i = 1; i <= 7; i++) J.push(['v', i / 7]); for (let i = 1; i <= 8; i++) J.push(['f', i / 8]);
    const g = geo(NA * J.length, quads(NA, J.length, 1, 1), ['aL']); this.uB = { uTav: { value: new THREE.Vector2(.20, .52) }, uRt: { value: 0 } }; this.add('osso', new THREE.Mesh(g, tissue('osso', this.uB, { ...DS, ccr: .22, wet: .7 })));
    this.jit = Array.from({ length: NA }, (_, i) => { const a = i / NA * TAU; return [.006 * Math.sin(a * 5 + 2) + .003 * Math.sin(a * 13 + 1) + .002 * Math.sin(a * 23), .018 * Math.sin(a * 3 + 1.9) + .010 * Math.sin(a * 8 + 1) + .005 * Math.sin(a * 19 + 1)]; }); this.boneUp_();
    const N = 300, c = this.chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .55, clearcoat: .35 }), N), o = new THREE.Object3D(), rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(1733);
    for (let i = 0; i < N; i++) { const a = rnd() * TAU, r = .74 + Math.pow(rnd(), 1.7) * .50, x = Math.cos(a) * r, z = Math.sin(a) * r, k = .012 + rnd() * rnd() * .038; o.position.set(x, bone(x, z) + k * .5 + rnd() * .06 * ss(1.15 - r, 0, .35), z); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.scale.set(k * 1.7, k * .6, k); o.updateMatrix(); c.setMatrixAt(i, o.matrix); const q = i / N; c.setColorAt(i, new THREE.Color(.80, .68, .50).lerp(new THREE.Color(.50, .13, .085), clamp((q > .28 && q < .74 ? .75 : .18) * (.4 + rnd()), 0, 1))); }
    c.count = 0; c.frustumCulled = false; c.castShadow = c.receiveShadow = true; this.g.add(c);
  }
  boneUp_() {
    const h = this.hole, NA = this.nA, J = this.bJ, g = this.o.osso.geometry, P = g.attributes.position.array, W = g.attributes._w.array, L = g.attributes.aL.array, on = h.p > .004, wax = this.v.wax || 0, p = Math.min(h.p, 1), dT = p * (BONE - .045), rTop = dT > .17 ? R1 : R2 * clamp(dT / .03, .05, 1); this.uB.uRt.value = on ? rTop : 0;
    for (let i = 0; i < NA; i++) { const a = i / NA * TAU, ca = Math.cos(a), sa = Math.sin(a), [j1, j2] = this.jit[i], k = h.lam[0], rt = on ? rTop + j1 : .02, d1 = this.prof_(rTop - .001, p), r2 = lerp(Math.min(R2, rt - .004) + j1 * .5, .62 + j2 * .6, k), dl = lerp(d1, BONE - .13, k), dv = lerp(this.prof_(Math.min(r2, rTop) - .002, p), BONE, k);
      for (let j = 0; j < J.length; j++) { const [t, q] = J[j]; let r, d;
        if (t === 'o') { r = lerp(2.75, rt + .02, q); d = 0; } else if (t === 'r') { r = rt; d = on ? .012 : 0; } else if (t === 'w') { r = rt - .012 * q; d = Math.max(.013, d1 * q); } else if (t === 'l') { r = lerp(rt - .012, r2, q); d = lerp(d1, dl, q); } else if (t === 'v') { r = r2 - .01 * q * (1 - k); d = lerp(dl, dv, q); } else { r = lerp(lerp(r2 - .01, 0, q), r2 - .01, k); d = lerp(this.prof_(r, p), BONE, k); }
        if (!on) d = 0; const x = ca * r, z = sa * r, o = j * NA + i; P[o * 3] = x; P[o * 3 + 1] = bone(x, z) - d + (t === 'l' || t === 'f' ? .004 * Math.sin(r * 60 + a * 3) : 0); P[o * 3 + 2] = z; L[o] = d; W[o * 4] = BONE - d; W[o * 4 + 1] = this.v.per || 0; W[o * 4 + 2] = wax * ss(d, .10, .17) * (1 - ss(d, .56, .64)) * (.75 + 6 * j2); W[o * 4 + 3] = t === 'o' ? lerp(.66, 1, clamp((2.2 - r) / 1.4, 0, 1)) : lerp(1, .62, d / BONE); } }
    done(g); this.gd = 1;
  }
  periosteum_() { const NA = 96, NR = 14, g = geo(NA * NR, quads(NA, NR, 1, 1)), W = g.attributes._w.array; for (let i = 0; i < NA * NR; i++) W[i * 4 + 3] = .9; this.pn = { NA, NR }; this.add('periostio', new THREE.Mesh(g, this.vessel([[.56, .27, .22], [.80, .54, .45]], { uPul: { value: new THREE.Vector2() } }))); this.perUp_(); }
  perUp_() {
    const { NA, NR } = this.pn, k = this.v.per || 0, g = this.o.periostio.geometry, P = g.attributes.position.array;
    for (let i = 0; i < NA; i++) { const a = i / NA * TAU, ca = Math.cos(a), sa = Math.sin(a), r0 = 1.22 * k * (1 + .05 * Math.sin(a * 5 + 1) + .035 * Math.sin(a * 11)) + .001; for (let j = 0; j < NR; j++) { const t = j / (NR - 1), r = lerp(r0, 2.75, t * t), x = ca * r, z = sa * r, f = Math.exp(-((r - r0 - .07) ** 2) / .012) * k, o = (j * NA + i) * 3; P[o] = x; P[o + 1] = bone(x, z) + .022 + f * (.075 + .03 * Math.sin(a * 9)) - (j === 0 ? .035 * k : 0); P[o + 2] = z; } }
    done(g);
    this.gd = 1;
  }

  // --- dura: quattro lembi piccoli, quanto basta al catetere
  dura_() {
    const NR = 22, NT = 20, n = 4 * NR * NT, I = []; for (let q = 0; q < 4; q++) for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NT - 1; i++) { const a = (q * NR + j) * NT + i; I.push(a, a + 1, a + NT, a + 1, a + NT + 1, a + NT); } this.uD = { uCoa: { value: 0 }, uBruc: { value: 0 }, uEma: { value: 0 }, uLembi: { value: 0 } };
    const m = this.add('dura', new THREE.Mesh(geo(n, I), tissue('dura', this.uD, { ...DS, ccr: .14, wet: 1, bump: 1 }))); m.userData = { NR, NT }; this.duraUp_([0, 0], 0);
  }
  duraUp_(cut, k) {
    const { NR, NT } = this.o.dura.userData, g = this.o.dura.geometry, P = g.attributes.position.array, W = g.attributes._w.array, Rc = .40, CR = .62, R = .98, op = (q, r) => { const f = cut[q % 2] * 1.12, s = q < 2 ? (Rc - r) / (2 * Rc) : (Rc + r) / (2 * Rc); return ss(f - s, 0, .10); };
    for (let q = 0; q < 4; q++) { const am = CR + q * Math.PI / 2 + Math.PI / 4, cm = Math.cos(am), sm = Math.sin(am); for (let j = 0; j < NR; j++) for (let i = 0; i < NT; i++) {
      const r = R * Math.pow(j / (NR - 1), .8), ph = (i / (NT - 1) - .5) * Math.PI / 2, o = (q * NR + j) * NT + i; let s = r * Math.cos(ph), w = r * Math.sin(ph); const X = s * cm - w * sm, Z = s * sm + w * cm, A = op(ph < 0 ? q : (q + 1) % 4, r), dl = r * Math.sin(Math.PI / 4 - Math.abs(ph)); let dy = 0;
      if (r < Rc) { const t = 1 - r / Rc, sb = Math.sqrt(Math.max(0, Rc * Rc - w * w)), e = Math.max(k * .78, A * .10) * ss(t, 0, .06); s = lerp(s, sb, clamp(e + .03 * Math.sin(X * 23 + Z * 17 + q) * k, 0, .95)); w *= 1 - .10 * k * t; dy = k * (.06 * Math.sin(Math.min(1, t * 1.3) * 2.4) + .02 * Math.sin(ph * 9 + q)) + A * .010 * t; }
      const x = s * cm - w * sm, z = s * sm + w * cm; P[o * 3] = x; P[o * 3 + 1] = bone(x, z) - BONE - .014 + dy; P[o * 3 + 2] = z; W[o * 4] = X + .16; W[o * 4 + 1] = Z; W[o * 4 + 2] = r < Rc * 1.02 ? A * (1 - ss(dl, 0, .09)) : 0; W[o * 4 + 3] = lerp(1, .55, ss(r, .52, .68)); } }
    done(g); this.gd = 1;
  }
  // --- corteccia, appena sotto la dura, con il piccolo punto coagulato dove entra il catetere
  deep_() {
    const NA = 64, NR = 34, g = geo(NA * NR, quads(NA, NR, 1, 0)), P = g.attributes.position.array, W = g.attributes._w.array, sol = (x, z) => { const s = Math.sin(1.75 * x + 1.1 * Math.sin(1.2 * z + .5) + 2.3) * Math.cos(1.35 * z + 1.1 * Math.sin(1.2 * x) + .9); return Math.exp(-((s / .22) ** 2)); };
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const r = 1.3 * Math.pow(j / (NR - 1), .9), a = i / NA * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, q = sol(x, z) * ss(r, .15, .4), o = j * NA + i; P.set([x, bone(x, z) - BONE - .085 - .20 * q - .035 * Math.exp(-r * r / .008), z], o * 3); W.set([q, 0, r / 2.6, lerp(1, .5, q) * lerp(1, .55, ss(r, .5, 1.1))], o * 4); } done(g);
    this.add('cervello', new THREE.Mesh(g, tissue('cervello', { uMi: { value: 0 } }, { ccr: .08, wet: 1 }))); this.b0 = bone(0, 0);
    { const c = new THREE.CircleGeometry(.20, 30), Q = c.attributes.position; c.rotateX(-Math.PI / 2); for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), z = Q.getZ(i), k = .86 + .07 * Math.sin(Math.atan2(z, x) * 3 + 1) + .05 * Math.sin(Math.atan2(z, x) * 7 + 2) + .03 * Math.sin(Math.atan2(z, x) * 13); Q.setXYZ(i, x * k, bone(x, z) - BONE - .078 - .035 * Math.exp(-(x * x + z * z) / .008), z * k); } c.computeVertexNormals(); this.add('pia', new THREE.Mesh(c, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.13, .055, .032), roughness: .62, transparent: true, opacity: .88, polygonOffset: true, polygonOffsetFactor: -1 })), 'none'); const k = new THREE.Mesh(new THREE.CircleGeometry(.085, 20), new THREE.MeshStandardMaterial({ color: 0x120303, roughness: .5 })); k.rotation.x = -Math.PI / 2; k.position.y = this.b0 - BONE - .10; this.o.pia.add(k); }
  }

  hardware_() {
    const silk = MAT.silk, mk = new THREE.MeshStandardMaterial({ color: 0x101010, roughness: .5 }), M = this.mC = silicone();
    // disegno a penna dell'incisione: si consuma dove passa il bisturi
    { const n = 150, P = [], I = []; for (let i = 0; i <= n; i++) { const a = arcA(i / n), c = Math.cos(a), s = Math.sin(a), w = .035 + .008 * Math.sin(i * .9), e = .03 * Math.sin(i * .21 + 1); for (const q of [-1, 1]) { const r = FR + e + q * w, x = FX + c * r, z = FZ + s * r; P.push(x, dome(x, z) + .011, z); } if (i < n) { const b = i * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); this.ink = this.add('penna', new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.050, .024, .15), roughness: .55, transparent: true, opacity: .80, side: THREE.DoubleSide })), 'none'); this.inkN = n; this.ink.castShadow = false; }
    // rametti del margine
    this.sta = [.13, .47, .84]; const st = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.075, .030, .016), roughness: .8 }), art = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.50, .11, .08), roughness: .35, clearcoat: .8 }); this.sta.forEach((f, i) => { const a = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 10), art), b = new THREE.Mesh(new THREE.SphereGeometry(.062, 14, 10), st); b.scale.set(.9, .7, 1.1); const g = this.group(a, b); g.userData = { a, b }; this.add('sta' + i, g, 'none'); });
    // filo che tiene il lembo rovesciato
    this.add('tira', new THREE.Group(), 'none');
    // catetere ventricolare. Dentro: dal ventricolo al foro, sempre dritto. Fuori: prima e' libero sul telo e gocciola, poi passa sotto la cute verso l'orecchio
    const e = V(0, this.b0 - BONE - .09, 0), deep = e.clone().addScaledVector(AIM, 3.0), up = e.clone().addScaledVector(AIM, -1.3), T = (x, z, d) => V(x, dome(x, z) + d, z);
    const end = this.end = V(-4.2, 0, 3.3); end.y = dome(-4.2, 3.3) + .30; const A = [deep, e, up, up.clone().add(V(-.35, .55, .25)), T(-1.9, 1.5, .85), T(-3.0, 2.5, .30), end], B = [deep, e, e.clone().addScaledVector(AIM, -.62), T(.50, .22, -SCALP + .16), T(1.0, .45, -SCALP + .14), T(1.9, .84, -.28), T(3.0, 1.35, -.22), T(4.4, 2.1, -.16)];
    const tacca = (L, s) => { const c = new THREE.CatmullRomCurve3(L, false, 'centripetal'), n = c.getLength(), G = new THREE.Group(); for (const d of s) { const t = (3.0 + d) / n; if (t > .99) continue; const p = c.getPointAt(t), q = c.getTangentAt(t), m = new THREE.Mesh(new THREE.CylinderGeometry(CATH + .004, CATH + .004, .05, 20, 1, true), mk); m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 1, 0), q); G.add(m); } return G; };
    this.add('catL', this.group(pipe(A, CATH, M, 120, 14), tacca(A, [1.1, 5.2])), 'metal'); this.add('catS', this.group(pipe(B, CATH, M, 120, 14), tacca(B, [1.1])), 'metal'); this.axis = { e };
    { const c = new THREE.Mesh(new THREE.CircleGeometry(CATH * .62, 16), new THREE.MeshStandardMaterial({ color: 0x1a0d06, roughness: .3 })), d = end.clone().sub(T(-3.0, 2.5, .30)).normalize(); c.position.copy(end).addScaledVector(d, .006); c.quaternion.setFromUnitVectors(V(0, 0, 1), d); this.o.catL.add(c); this.endD = d; }
  }

  // --- punti e percorsi
  arc_(f, dr = 0, d = .03) { const a = arcA(f), r = FR + dr, x = FX + Math.cos(a) * r, z = FZ + Math.sin(a) * r; return V(x, dome(x, z) + d, z); }
  get silk() { return true; }
  closing() {
    const out = [], f = this.f.close; if (f <= 0) return out; const n = 12; for (let i = 0; i < n; i++) { const s = (i + .5) / n; if (s > f) break; const j = Math.sin(i * 12.9) * .5, P = (u, w, h) => { const a = arcA(s + w * .1), r = FR + u, x = FX + Math.cos(a) * r, z = FZ + Math.sin(a) * r; return V(x, dome(x, z) + h, z); };
      const B = [P(-.40, .02 * j, -.05), P(-.36, .02 * j, .035), P(-.12, 0, .055), P(.14, 0, .055), P(.36, -.03 * j, .035), P(.40, -.03 * j, -.05)]; for (let q = 1; q < B.length; q++) out.push([B[q - 1], B[q]]); const k = P(.30, 0, .06); out.push([P(.25, -.03, .065), P(.345, .03, .07), 2.3], [P(.26, .03, .07), P(.335, -.03, .065), 2.1], [k, P(.50, .14 + .06 * j, .10)], [P(.50, .14 + .06 * j, .10), P(.66, .20 + .12 * j, .05)], [k, P(.52, -.12 + .05 * j, .09)], [P(.52, -.12 + .05 * j, .09), P(.68, -.10 + .14 * j, .045)]); }
    return out;
  }
  lines_(f) { return [clamp(f / .3694, 0, 1), clamp((f - .6306) / .3694, 0, 1)]; }
  targets(k) {
    const ring = (r, a, d) => { const x = Math.cos(a) * r, z = Math.sin(a) * r; return V(x, bone(x, z) - d, z); }, b0 = this.b0;
    switch (k) {
      case 'vpanest': return [.12, .5, .88].map(f => this.arc_(f));
      case 'vpemo': return this.sta.map(f => this.arc_(f, .12, -.12));
      case 'vplembo': return [this.arc_(.5, -.22, .02)];
      case 'foro': return [V(0, b0 - Math.min(BONE, this.prof_(0, this.hole.p)) + .02, 0)];
      case 'vpcera': return [.2, 2.3, 4.4].map(a => ring(R1 - .05, a, .34));
      case 'vpcoag': return [[-.16, .17], [.17, -.15]].map(([x, z]) => V(x, bone(x, z) - BONE + .03, z));
      case 'vppia': return [V(0, b0 - BONE - .06, 0)];
      case 'vpventr': return [this.axis.e.clone().addScaledVector(AIM, -4.2)];
      case 'vpfuori': return [this.axis.e.clone().addScaledVector(AIM, -1.1)];
      case 'vpgoccia': return [this.end.clone()];
      case 'vporlo': return [this.arc_(.3, .12, -.12), this.arc_(.7, .12, -.12)];
    } return [];
  }
  path(k) {
    const out = [];
    if (k === 'vparco') { for (let i = 0; i <= 48; i++) out.push(this.arc_(.02 + .96 * i / 48)); return out; }
    if (k === 'vpperio') { for (let i = 0; i <= 54; i++) { const t = i / 54, x = .80 * Math.sin(t * Math.PI * 6), z = lerp(-1.0, 1.0, t); out.push(V(x, bone(x, z) + .05, z)); } return out; }
    if (k === 'vpcroce') { const L = .34, P = (a, s) => { const x = Math.cos(a) * s, z = Math.sin(a) * s; return V(x, bone(x, z) - BONE + .03, z); }; for (let i = 0; i <= 12; i++) out.push(P(.62, lerp(L, -L, i / 12))); for (let i = 0; i <= 12; i++) out.push(P(.62 + Math.PI / 2, lerp(L, -L, i / 12))); return out; }
    return out;
  }

  sync(st, D, part, tr) {
    const S = (k, v) => this.show(k, v), f = this.f, f0 = [f.cut, f.close].join(); this.D = D; this.st = st; const C = st.crises || {};
    f.cut = D('cute') ? 1.2 : tr('cute') > 0 ? tr('cute') * 1.02 : 0; f.close = D('pelle_t') ? 1.2 : tr('pelle_t'); if ([f.cut, f.close].join() !== f0) this.rd = 1;
    const op = D('lembo') && !(f.close > 0), cut = f.cut > 0; this.tg.lem = op ? 1 : 0; for (const k of ['anello', 'orlo', 'lembo', 'galea', 'bordo']) S(k, true); S('penna', f.cut < 1); this.ink.geometry.setDrawRange(Math.floor(clamp(f.cut, 0, 1) * this.inkN) * 6, 1e6);
    S('osso', cut); S('periostio', cut); this.tg.per = D('periostio') ? 1 : ss(tr('periostio'), 0, 1) * .97; this.tg.wax = D('cera') ? 1 : [0, 1, 2].filter(i => part('cera', i)).length / 3;
    this.sta.forEach((s, i) => { S('sta' + i, cut && f.cut > s + .03 && !(f.close > 0)); this.o['sta' + i].userData.b.visible = part('emo', i); this.o['sta' + i].userData.a.visible = !part('emo', i); });
    const h = this.hole, p = D('fora') ? 1 : tr('fora'); if (p !== h.p) { h.p = p; this.bd = 1; } this.tg.l0 = D('fora') ? 1 : 0; this.tg.dust = D('cera') || part('cera', 0) ? 0 : 1;
    S('dura', p > .9 && cut); this.tg.coa = [0, 1].filter(i => part('coag', i)).length / 2; const dc = D('dura') ? 1 : tr('dura'); if (dc !== this.dc) { this.dc = dc; this.dd = 1; } this.tg.dl0 = D('dura') ? 1 : 0;
    S('cervello', p > .9 && cut); S('pia', D('pia') && cut);
    const ms = C.vp_miss === 'active', inn = D('ventr') && !(ms && D('cr_ms_out') && !D('cr_ms_in')); S('catL', inn && !D('valvola') && !D('tasca')); S('catS', inn && (D('tasca') || D('valvola')));
    for (const g of this.gauze) g.visible = D('cute'); this.drip = inn && !(ms && !D('cr_ms_in')) && !D('tasca') ? 1 : 0;
  }
  anim(dt, t, beat) {
    const v = this.v, h = this.hole, near = (a, b) => Math.abs(a - b) > .002; this.pul = beat.sys;
    if (near(v.l0 || 0, h.lam[0]) || near(v.wax || 0, this.wx ?? 9) || this.bd) { h.lam = [v.l0 || 0, v.l0 || 0, v.l0 || 0]; this.wx = v.wax || 0; this.bd = 0; this.boneUp_(); }
    if (near(v.per || 0, this.pr ?? 9)) { this.pr = v.per || 0; this.perUp_(); this.bd = 1; }
    if (near(v.lem || 0, this.f.k) || this.rd) { this.f.k = v.lem || 0; this.rd = 0; this.ringUp_(); this.flapUp_(); this.tie_(); this.hd = 1; }
    if (this.dd || near(v.dl0 || 0, this.dk ?? 9)) { this.dd = 0; this.dk = v.dl0 || 0; this.duraUp_(this.lines_(this.dc || 0), this.dk); } this.uD.uBruc.value = (v.coa || 0) * .9;
    const pu = beat.sys * .010; this.o.dura.position.y = pu; this.o.cervello.position.y = pu * 1.4; this.o.pia.position.y = pu * 1.4;
    const n = Math.round(this.chips.instanceMatrix.count * clamp(h.p, 0, 1) * (v.dust ?? 1)); this.chips.count = n; this.chips.visible = n > 0 && this.o.osso.visible;
    this.sta.forEach((f, i) => { const o = this.o['sta' + i]; if (o.visible) o.position.copy(this.arc_(f, this.gap_(arcA(f)) + .02, -.16)); });
    // il liquor cade a gocce dall'estremo libero, al ritmo del polso
    if (this.drip && this.world) { this.dr = (this.dr || 0) + dt * (.8 + 2.2 * beat.sys); if (this.dr > 1) { this.dr -= 1; this.world.drop(this.end.clone().addScaledVector(this.endD, .05), this.endD.x * 1.2, .2, this.endD.z * 1.2, .055, 2); } }
  }
  // filo di trazione dal margine del lembo al telo
  tie_() {
    const g = this.o.tira; g.clear(); g.visible = this.f.k > .9 && this.D?.('lembo'); if (!g.visible) return; const a = arcA(.5), p = V(0, 0, 0); this.fold_(FX + Math.cos(a) * (FR - .18), FZ + Math.sin(a) * (FR - .18), SCALP, this.f.k, p); const q = p.clone().add(V(HC * 2.6, 0, HS * 2.6)), r = p.clone().add(V(HC * 6.5, 0, HS * 6.5)); q.y = Math.max(this.ground(q.x, q.z), dome(q.x, q.z)) + .55; r.y = this.ground(r.x, r.z) + .45; const m = pipe([p.clone().add(V(-HC * .12, .01, -HS * .12)), p.clone().add(V(0, .07, 0)), p.clone().lerp(q, .5).add(V(0, .12, 0)), q, r], .020, MAT.silk, 50, 6); m.castShadow = true; g.add(m);
  }
  get isOpen() { return (this.f?.k || 0) > .3; }
  get tight() { return true; }
  // il catetere in mano: passa per il foro, e lo scarto r del puntatore dal punto giusto lo inclina. p = cm dal tavolato esterno
  probe(a, r, p, hold) { const e = this.axis.e, d = this.targets('vpventr')[0].add(r).sub(e).normalize(); void hold; return { p: e.clone().addScaledVector(d, .85 - p), d }; }
  bleed(F, dt, t, dry) {
    const D = this.D, st = this.st, R = Math.random, w = this.world, f = this.f; if (!D || !(f.cut > 0) || D('pelle_t')) return; this.cT = (this.cT || 0) + dt; const q = dry * (D('emo') ? .22 : 1);
    for (let i = 0; i < 5; i++) { const s = R(); if (s > f.cut || s < f.close) continue; const p = this.arc_(s, .03 + R() * .14, 0), k = .55 * Math.exp(-this.cT / 9) + .10; F.add(p.x, p.z, .07 + R() * .06, dt * k * q); if (R() < .4) { const z = this.arc_(s, -.10 - R() * .1, 0); F.add(z.x, z.z, .06 + R() * .05, dt * k * q); } }
    this.sta.forEach((s, i) => { if (s > f.cut || D('emo') || st.part.emo?.[i]) return; const p = this.arc_(s, .05, -.10), a = (.2 + 1.0 * this.pul) * dry; F.add(p.x, p.z, .07 + R() * .05, a * dt * .8); if (w && R() < dt * 34 * this.pul) w.drop(p, (R() - .5) * 6, 8 + R() * 8 * this.pul, (R() - .5) * 6, .018 + R() * .03); });
    if (this.hole.p > .28 && !D('cera')) { const n = [0, 1, 2].filter(i => st.part.cera?.[i]).length, a = R() * TAU, r = R1 - .10 - R() * .06; if (this.hole.p * BONE > .24) F.add(Math.cos(a) * r, Math.sin(a) * r, .05 + R() * .05, dt * .20 * (1 - n / 3)); }
  }
  preseed(F, D) { const R = Math.random; if (D('cute') && !D('pelle_t')) for (let i = 0; i < 26; i++) { const p = this.arc_(R(), .15 + R() ** 1.7 * 2.2, 0); F.add(p.x, p.z, .018 + R() ** 7 * .25, .03 + R() * .05, R() - .5, R() - .5); } void D; }
  drill(c, dt, vel, p) {
    const R = Math.random, w = this.world, red = p > .28 && p < .72; if (!w) return; for (let i = 0; i < 2; i++) { const a = R() * TAU, r = .72 + R() * .25; w.fluid.add(Math.cos(a) * r, Math.sin(a) * r, .10 + R() * .10, dt * vel * 1.1, Math.cos(a) * .3, Math.sin(a) * .3, red && R() < .4 ? 0 : 1.93); }
    if (R() < dt * vel * 46) { const a = R() * TAU, s = 9; w.drop(V(Math.cos(a) * .75, bone(Math.cos(a) * .75, Math.sin(a) * .75) + .06, Math.sin(a) * .75), Math.cos(a) * s * R(), 3 + R() * s, Math.sin(a) * s * R(), .012 + R() * .025, red && R() < .5 ? 0 : 1.9); }
  }
  poolY(k) { return lerp(this.b0 - .9, this.b0 + .30, k); }
}

// --- il paziente sul letto: terna e volumi, comuni ai due campi esterni
let TF = null;
function trunkFrame() {
  if (TF) return TF; const A = ADULT, M = 5, y0 = -22, B = headAxes(-1.25, .26), o = [3.4, y0 + 12.6, -1.6], at = (l, f, a) => [0, 1, 2].map(i => o[i] + B[0][i] * l + B[1][i] * f + B[2][i] * a), Z = 21.5, zo = Z + A.suprasternal - A.navel;
  return TF = { M, y0, Z, zo, B, o, at, rotolo: limb([[-9, y0 + 2.5, -6, 3.4], [3, y0 + 2.5, -11, 3.4], [14, y0 + 2.5, -5, 3.4]], 3) };
}
export { trunkFrame };

// --- tubo flessibile che si ridisegna: pts(k) -> punti di controllo
class Filo {
  constructor(r, mat, n = 110, m = 12) { this.r = r; this.n = n; this.m = m; const g = geo((n + 1) * m, quads(m, n + 1, 1, 1)); this.mesh = new THREE.Mesh(g, mat); }
  set(pts) {
    const { n, m, r } = this, c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), P = this.mesh.geometry.attributes.position.array, N = V(0, 0, 0), B = V(0, 0, 0), p = V(0, 0, 0), t = V(0, 0, 0); c.arcLengthDivisions = 160; let pn = null; this.c = c;
    for (let i = 0; i <= n; i++) { c.getPointAt(i / n, p); c.getTangentAt(i / n, t); if (!pn) pn = Math.abs(t.y) < .9 ? V(0, 1, 0) : V(1, 0, 0); N.copy(pn).addScaledVector(t, -pn.dot(t)).normalize(); pn = N.clone(); B.crossVectors(t, N); for (let j = 0; j < m; j++) { const a = j / m * TAU, u = Math.cos(a) * r, v = Math.sin(a) * r, q = (i * m + j) * 3; P[q] = p.x + N.x * u + B.x * v; P[q + 1] = p.y + N.y * u + B.y * v; P[q + 2] = p.z + N.z * u + B.z * v; } }
    done(this.mesh.geometry); return this;
  }
}
// percorso sotto la pelle, dietro l'orecchio -> collo -> clavicola -> coste -> addome
const TUN = { open: [[-3.75, .2], [-2.9, 3.4], [-.7, 7.8], [.2, 13], [-.1, 18], [-.6, 22.5], [-1.1, 29], [-.9, 37], [-.3, 44], [0, 48.2]], lap: [[-3.75, .2], [-2.9, 3.4], [-.7, 7.8], [.2, 13], [.1, 18], [.4, 22.5], [1.3, 29], [2.8, 36], [4.2, 41], [4.9, 43.3]] };
const ZA = 49, ZX = 43.5, GRASSO = 1.60, RETTO = .85;

// Dall'orecchio all'addome: paziente supino, testa girata a sinistra, la gravita' e' quella vera
export class ShuntTrunk extends Region {
  setup() {
    const lap = this.lap = this.variant === 'lap', T = this.T = trunkFrame(); this.hair = new THREE.Vector4(1, .25, 1, 3.4); this.lamp = 1; this.lz = 40;
    this.B = [-8, 10.5, -8.5, 67]; this.win = [-7, 9.5, -7.5, 66]; this.fr = { o: { x: -15, z: -13, w: 26, d: 26, k: 1.5 }, a: { x: -11, z: 38, w: 28, d: 28, k: 1.5 } }; this.zona = 'o';
    this.pads = [[7.4, -2.6, 3.6, 4.2, .3, 1.2], lap ? [-.6, 47.6, 4.4, 4.0, .15, 3.4] : [-1.5, 54.8, 3.6, 3.2, -.16, 3.4]];
    { const q = this.T.at(-6.2, -5.6, -.2); this.R0 = [q[0], q[2]]; }
    this.R = new Cut({ x: this.R0[0], z: this.R0[1], dir: [.06, 1], L: 2.45, W: .82, dep: .62, fat: .40, gape: .30, dip: .05, side: [2.5, 2.5], bed: 3.9, mark: 1 });
    this.A = lap ? new Cut({ x: 5, z: ZX, dir: [1, 0], L: .32, W: .16, dep: .8, gape: .14, fat: 1.4, small: 1, bed: 1.8, mark: 1 }) : new Cut({ x: 0, z: ZA, dir: [1, -.06], L: 2.05, W: 1.30, dep: GRASSO + .06, fat: 1.45, gape: .5, dip: 0, side: [2.25, 2.25], bed: 2.0, mark: 1 });
    this.cuts = [this.R, this.A]; if (lap) { this.N = new Cut({ x: 5, z: T.zo + 1.25, dir: [1, 0], L: .78, W: .36, dep: 1.2, gape: .22, fat: 1.2, small: 1, bed: 1.9, mark: 1 }); this.cuts.push(this.N); }
    this.rate = { tas: 2, val: 1.5, guai: 2.6, ret: 2.2, per: 2.2, kr: 3, tro: 2, vin: 2.5, su: 3 }; this.tr_ = { p: -1, dp: 0, cat: 0 };
  }
  anatomy() {
    const T = this.T, fig = Figure.get('shunt'), zc = T.Z + 21;
    return {
      fig, props: [T.rotolo], y0: T.y0 + 2, Z: 124, R: 62, table: [T.M, 30, -40, 122], band: 1, it: 40, sag: .11, lift: .35, tuck: 7, core: () => -1,
      win: [[-5.9, -7.6], [5.2, -7.6], [8.6, 16], [9.5, 65.6], [-3.0, 65.6]], solids: [fig.earGeo((x, y) => y > -9)],
      // arcata costale, linea alba, retti e ombelico
      relief: (x, z) => { const dx = x - T.M, a = Math.abs(dx), zr = zc + .034 * a * a + .55 * a, c = .42 * (1 - ss(z - zr, -1.1, 1.3)) * ss(z, 30, 36) * ss(a, 0, 2), al = -.16 * Math.exp(-dx * dx / .7) * ss(z, zc + 1, zc + 4) * (1 - ss(z, T.zo + 6, T.zo + 12)), r = Math.hypot(dx * .85, z - T.zo), na = -1.15 * Math.exp(-r * r / .30) + .14 * Math.exp(-((r - 1.05) ** 2) / .16), ste = -.22 * Math.exp(-dx * dx / 2.2) * ss(z, 23, 26) * (1 - ss(z, 38, 42)), co = .07 * Math.sin((z - .28 * a) * 1.95) * ss(z, 25, 28) * (1 - ss(z, 40, 45)) * ss(a, 1.6, 3.5); return (c + al + na + ste + co) * ss(14 - a, 0, 4); },
    };
  }
  skin0() { return 0; }
  // la pelle tesa sull'asta fa ombra ai due lati
  refresh() { super.refresh(); if (!this.mD) return; const W = this.skin.geometry.attributes._w, L = this.mI ??= [...this.mD.keys()].filter(i => this.mD[i] < 1.5), { nx, S, x0, z0 } = this.sk; for (const i of L) { const d = this.mD[i], h = clamp(this.bump(x0 + i % nx * S, z0 + (i / nx | 0) * S) / Math.exp(-d * d / .2) / .4, 0, 1), on = this.tr_.p >= 0 ? h : this.tr_.cat * .35; W.array[i * 4 + 3] = 1 - .27 * on * Math.exp(-(((d - .62) / .28) ** 2)); } W.needsUpdate = true; }
  floor(c, t) { const w = c.w(t), o = clamp(w * 2.2, 0, 1), y = this.skinY(c.X(0, t * c.L), c.Z(0, t * c.L)), D = c === this.R ? c.dep + .22 * (this.v.tas || 0) * ss(t, .1, .8) : c.dep; return { w, o, wf: w * lerp(.6, .86, c.b), y, d: lerp(Math.min(.8, D), D, c.b) * o }; }
  // fondo della ferita addominale: l'ultimo strato ancora chiuso
  bedY(c, u, t, F = this.floor(c, t)) { const y = super.bedY(c, u, t, F); if (c !== this.A || this.lap || !this.st_) return y; const v = t * c.L; return this.fondo_(u, v, F.y); }
  ridge_(x, z) { const s = this.sk, a = clamp((x - s.x0) / s.S, 0, s.nx - 1.01), b = clamp((z - s.z0) / s.S, 0, s.nz - 1.01), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * s.nx + i, M = this.mD, L = this.mS, D = lerp(lerp(M[q], M[q + 1], u), lerp(M[q + s.nx], M[q + s.nx + 1], u), v); if (D > 2) return 0; return [D, lerp(lerp(L[q], L[q + 1], u), lerp(L[q + s.nx], L[q + s.nx + 1], u), v)]; }
  bump(x, z) {
    if (!this.mD) return 0; const r = this.ridge_(x, z); let h = 0; const T = this.tr_; if (r) { const [d, s] = r;
      if (T.p >= 0 && s < T.p + .9) { const e = T.p - s, k = ss(e, -.55, .5), f = 1 - ss(T.dp, .12, .95) * ss(3.2 - e, 0, 2.4); h = (.40 + .12 * Math.exp(-((e - .25) ** 2) / .5)) * k * f * Math.exp(-d * d / .20) * ss(s, 0, 1.4); }
      if (T.cat > 0) h = Math.max(h, T.cat * .15 * Math.exp(-d * d / .11) * ss(s, .4, 1.6)); }
    // valvola nella tasca
    const k = this.v.val || 0; if (k > .05) { const [u, v] = this.R.uv(x, z), a = ss(2.35 - Math.abs(v - .5), 0, .8) * ss(.85 - Math.abs(u), 0, .55), sh = this.R.w(v / this.R.L) > .05 ? 0 : 1; h = Math.max(h, k * a * .34 * sh); }
    // tasca: il margine basso della ferita si solleva
    return h + (this.infl || 0) * 2.2 * ss(z, 36, 50) * (1 - ss(z, 66, 84)) * ss(9.5 - Math.abs(x - this.T.M), 0, 9);
  }

  build() {
    // mappa della distanza dal tunnel
    { const c = new THREE.CatmullRomCurve3(TUN[this.lap ? 'lap' : 'open'].map(([x, z]) => V(x, 0, z)), false, 'centripetal'), n = 420, Q = c.getSpacedPoints(n), L = this.tL = c.getLength(), s = this.sk; this.tQ = Q; this.mD = new Float32Array(s.nx * s.nz).fill(9); this.mS = new Float32Array(s.nx * s.nz); for (let i = 0; i <= n; i++) { const q = Q[i], a = Math.round((q.x - s.x0) / s.S), b = Math.round((q.z - s.z0) / s.S); for (let j = Math.max(0, b - 8); j <= Math.min(s.nz - 1, b + 8); j++) for (let k = Math.max(0, a - 8); k <= Math.min(s.nx - 1, a + 8); k++) { const d = Math.hypot(s.x0 + k * s.S - q.x, s.z0 + j * s.S - q.z), e = j * s.nx + k; if (d < this.mD[e]) { this.mD[e] = d; this.mS[e] = i / n * L; } } } }
    // i capelli rasati stanno solo sul capo: attaccatura davanti all'orecchio e dietro la nuca
    { const m = this.skin.material, f = m.onBeforeCompile, k = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { f(s, r); s.fragmentShader = s.fragmentShader.replace(/uHair\.x/g, 'capo()').replace('(1.-.52*capo())', '(1.-.52*uHair.x)').replace('uniform float uMapOn;', 'uniform float uMapOn; float capo(){return uHair.x*(1.-smoothstep(uHair.w-1.3,uHair.w+1.1,vP.z+.25*max(vP.x,0.)))*(1.-smoothstep(2.6,3.9,vP.x+.30*vP.z));}'); }; m.customProgramCacheKey = () => k() + 'capo'; m.needsUpdate = true; }
    this.pozza_(); this.solid.add(this.fixed[0]); this.M_ = chiaro(); this.MV = silicone(); if (!this.lap) this.parete_(); this.tubi_(); if (this.lap) this.porte_(); this.still_();
  }
  still_() { const S = this.sala = Head.prototype.sala_.call(this); S.position.set(0, -4, 10); this.g.add(S); }
  on(x, z, d = 0) { return V(x, this.skinH(x, z) + d, z); }
  su_(x, z, d = 0) { return V(x, this.skinY(x, z) + d, z); }
  tp_(s, d = 0) { const a = clamp(s / this.tL, 0, 1) * 420, i = Math.min(419, a | 0), p = this.tQ[i].clone().lerp(this.tQ[i + 1], a - i); p.y = this.skinY(p.x, p.z) + d; return p; }

  // --- parete addominale: guaina anteriore, retto, guaina posteriore con il peritoneo. Ogni strato e' un foglio con un'asola che si allunga e si allarga
  parete_() {
    const fas = tissue('parete', { uFib: { value: V(1, .05, .35) } }, { ...DS, ccr: .15, wet: .95 }), mus = tissue('parete', { uFib: { value: V(.04, .02, 1) } }, { ...DS, ccr: .15, wet: 1 }), per = tissue('peri', { uTent: { value: 0 } }, { ...DS, wet: 1, ccr: .10 });
    const A = this.A; this.st_ = {
      guai: { d: GRASSO, th: .09, ax: 0, p: 1.62, q: .66, L: 4.0, mat: fas, R: [2.5, 1.9] },
      ret: { d: GRASSO + .12, th: RETTO, ax: 1, p: 1.15, q: .56, L: 3.1, mat: mus, R: [2.5, 2.1] },
      per: { d: GRASSO + .12 + RETTO + .03, th: .06, ax: 0, p: .74, q: .40, L: 0, mat: per, R: [2.4, 2.0] },
    };
    for (const k in this.st_) { const s = this.st_[k], NA = 84, NR = 15, NT = 7, g = geo(NA * (NR + NT), quads(NA, NR + NT, 1, 1), ['aL']), L = g.attributes.aL.array, W = g.attributes._w.array; Object.assign(s, { NA, NR, NT, f: 0, c: 0, n: k }); for (let j = 0; j < NR + NT; j++) for (let i = 0; i < NA; i++) { L[j * NA + i] = s.L; W[(j * NA + i) * 4 + 1] = k === 'per' ? .7 : 0; W[(j * NA + i) * 4 + 3] = j < NT ? lerp(.55, .9, j / NT) : lerp(1, .6, (j - NT) / NR); } this.add(k, new THREE.Mesh(g, s.mat)); }
    this.add('diva', this.weitlaner(A, -1, .10, .72), 'metal');
    // sotto il peritoneo: omento e un'ansa dell'intestino, che si muovono con il respiro
    const y = this.skinY(0, ZA) - (GRASSO + RETTO + .95), lu = (m, k) => { m.emissive = new THREE.Color(...k); return m; }, fat = lu(pulito(this, [[.68, .40, .12], [.96, .72, .34]], .55, .6, .34, .5, 1), [.060, .032, .009]), bw = lu(pulito(this, [[.60, .26, .21], [.88, .57, .48]], .45, .6, .32, .8, 1), [.05, .02, .015]), w0 = () => [0, 0, 0, .9];
    void fat; const rn = i => { const q = Math.sin(i * 127.1 + 1.3) * 43758.5; return q - Math.floor(q); }, lob = [tube([[-2.8, y - .78, ZA - .6, .62], [0, y - .74, ZA - .3, .66], [2.8, y - .8, ZA - .5, .62]]), tube([[-2.8, y - .8, ZA + .7, .6], [0, y - .78, ZA + .8, .62], [2.8, y - .85, ZA + .6, .6]])];
    for (let i = 0; i < 64; i++) { const x = (rn(i) - .5) * 4.2, z = ZA + (rn(i + 70) - .5) * 3.4, a = rn(i + 140) * 6.3, q = .16 + .14 * rn(i + 210), h = y - .30 + .10 * rn(i + 280) - .03 * x * x; lob.push(tube([[x, h, z, q], [x + .34 * Math.cos(a), h - .05, z + .34 * Math.sin(a), q * .85]])); }
    const T = bosco(lob, .10, .8, .4), mo = grasso();
    const om = this.iso(T, .075, mo, w0), an = this.iso(tube([[-3, y - 1.1, ZA + 1.0, 1.05], [-.6, y - .95, ZA + 1.5, 1.12], [1.4, y - 1.05, ZA + 1.1, 1.08], [3.2, y - 1.3, ZA + 1.9, 1.05]]), .13, bw, w0); conGrasso(om); void A;
    const ve = new THREE.Group(), mv = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.30, .035, .03), roughness: .3, clearcoat: .8 }); for (const [r, p] of [[.022, [[-1.9, -1.3], [-1.1, -.7], [-.5, -.2], [-.1, .5], [.5, 1.4]]], [.014, [[-.5, -.2], [.1, -.25], [.6, -.7], [1.3, -.9]]], [.013, [[-1.1, -.7], [-1.0, -.1], [-.7, .5], [-.8, 1.2]]], [.012, [[-.1, .5], [.4, .45], [.9, .2], [1.5, .3]]]]) ve.add(pipe(p.map(([a, c]) => [a, topY(T, a, ZA + c, y + 1, y - 2) + r * .3, ZA + c]), r, mv, 60, 7)); this.add('visceri', this.group(om, an, ve)); this.strati_();
  }
  // asola: dal centro lungo l'asse. pos(a, k): punto del bordo all'angolo a; f avanzamento, c chiusura, q apertura
  asola_(s, a) { const o = this.v[s.n] || 0, L = s.p, f = s.f, e0 = -L + 2 * L * s.c, e1 = -L + 2 * L * f, h = Math.max(0, (e1 - e0) / 2), m = (e0 + e1) / 2, [C, S] = s.ax ? [Math.sin(a), Math.cos(a)] : [Math.cos(a), Math.sin(a)], q = s.q * lerp(.10, 1, o) * ss(h / L, 0, .8), u = h * C + m, w = q * Math.sign(S) * Math.pow(Math.abs(S), 1.35); return s.ax ? [w, u] : [u, w]; }   // [v lungo il taglio cutaneo, u di traverso]
  dentro_(s, v, u) { if (!(s.f > .02)) return false; const o = this.v[s.n] || 0, e0 = -s.p + 2 * s.p * s.c, e1 = -s.p + 2 * s.p * s.f, h = (e1 - e0) / 2, m = (e0 + e1) / 2, q = s.q * lerp(.10, 1, o), [a, b] = s.ax ? [u, v] : [v, u]; return h > .05 && ((a - m) / h) ** 2 + (b / q) ** 2 < .9; }
  fondo_(u, v, ys) { const s = this.st_; void u; void v; return ys - (s.per.f > .02 ? GRASSO + RETTO + 3.2 : s.guai.f > .02 ? GRASSO + RETTO + .5 : GRASSO + .14); }
  strati_() {
    const A = this.A; for (const k in this.st_) { const s = this.st_[k], { NA, NR, NT } = s, g = this.o[k].geometry, P = g.attributes.position.array, o = this.v[k] || 0, lip = k === 'per' ? .16 : k === 'guai' ? .08 : .05;
      for (let i = 0; i < NA; i++) { const a = i / NA * TAU, [v0, u0] = this.asola_(s, a), ca = Math.cos(a), sa = Math.sin(a), V1 = s.R[0] * ca, U1 = s.R[1] * sa;
        for (let j = 0; j < NR + NT; j++) { let v, u, y; if (j < NT) { const t = 1 - j / (NT - 1), w = k === 'ret' ? .10 * Math.sin(t * 3.1) + .03 * Math.sin(v0 * 9 + u0 * 7 + t * 4) : .01; v = v0 - ca * w * o; u = u0 - sa * w * o; y = -s.d - t * s.th; } else { const t = (j - NT) / (NR - 1); v = lerp(v0, V1, t ** 1.4); u = lerp(u0, U1, t ** 1.4); y = -s.d; }
          const e = Math.hypot(v - v0, u - u0); y += lip * o * Math.exp(-e * e / .05) + (k === 'ret' ? .05 * Math.sin(v * 5.2 + .5 * Math.sin(u * 2)) * ss(e, 0, .2) : .015 * Math.sin(v * 3.1 + u * 2.3)); const x = A.X(u, v), z = A.Z(u, v), q = (j * NA + i) * 3; P[q] = x; P[q + 1] = this.skinY(x, z) + y; P[q + 2] = z; } }
      done(g); } this.gd = 1;
  }

  // --- passacatetere, cateteri, valvola, nodi
  tubi_() {
    const R = this.R, st = MAT.bareSteel, man = new THREE.MeshPhysicalMaterial({ color: 0x23262a, roughness: .42, clearcoat: .35 }); { const f = this.pf = new Filo(.24, st, 60, 14), h = new THREE.Mesh(new THREE.CapsuleGeometry(.62, 9, 8, 22), man); this.pm = h; this.add('passa', this.group(f.mesh, h), 'metal'); }
    { const tip = new THREE.Mesh(new THREE.ConeGeometry(.25, .9, 20), st); this.add('punta', this.group(tip), 'metal'); }
    this.fC = new Filo(CATH, this.M_, 150, 12); this.add('catD', this.group(this.fC.mesh, this.cap_()), 'metal');
    // moncone alto: arriva da sotto la cute del capo e si infila nella valvola. moncone basso: dalla valvola al tunnel
    this.fU = new Filo(CATH, this.MV, 50, 12); this.add('catU', this.fU.mesh, 'metal'); this.fL = new Filo(CATH, this.M_, 50, 12); this.add('catB', this.fL.mesh, 'metal');
    const v = this.vm = vpValve(); this.add('valv', this.group(v), 'solid'); this.add('lg0', this.nodo_(), 'none'); this.add('lg1', this.nodo_(), 'none'); this.add('goccia', this.goccia_(), 'none'); void R; this.valvUp_();
  }
  cap_() { const m = new THREE.Mesh(new THREE.CircleGeometry(CATH * .62, 16), new THREE.MeshStandardMaterial({ color: 0x1b1d1e, roughness: .3, side: THREE.DoubleSide })); this.cm = m; return m; }
  goccia_() { const m = new THREE.Mesh(new THREE.SphereGeometry(.10, 18, 14), new THREE.MeshPhysicalMaterial({ color: 0xf4fbff, roughness: .02, clearcoat: 1, transparent: true, opacity: .55, envMapIntensity: 1.8 })); m.scale.y = 1.25; return this.group(m); }
  nodo_() { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(CATH + .022, .026, 8, 26), MAT.silk), t2 = t.clone(); t2.position.z = .055; g.add(t, t2); for (const s of [1, -1]) g.add(pipe([[0, CATH + .03, 0], [.10 * s, CATH + .13, .05], [.28 * s, CATH + .09, .16 + .05 * s], [.40 * s, CATH - .02, .26]], .020, MAT.silk, 16, 5)); const k = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), MAT.silk); k.position.y = CATH + .035; g.add(k); return g; }
  // valvola appoggiata sulla ferita (k 0) o nella tasca (k 1): centro, asse e quote lungo il taglio
  valv_() { const R = this.R, k = this.v.val || 0, v0 = lerp(-.10, .55, k), P = (v, d) => { const x = R.X(0, v), z = R.Z(0, v); return V(x, this.skinY(x, z) + d, z); }, d = lerp(.52, -.26, k), a = P(v0 - 2, d), b = P(v0 + 2, d), c = P(v0, d + .10); return { k, a, b, c, t: b.clone().sub(a).normalize(), v0, d, P }; }
  valvUp_() {
    const q = this.valv_(), g = this.o.valv, X = q.t, Y = V(0, 1, 0).addScaledVector(X, -X.y).normalize(), Z = V(0, 0, 0).crossVectors(X, Y); g.position.copy(q.c); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); g.updateMatrixWorld(true); const at = (x, y = -.02) => q.c.clone().addScaledVector(X, x).addScaledVector(Y, y), e0 = at(-1.95), e1 = at(1.95);
    this.fU.set([q.P(-3.4, -.34), q.P(-2.5, -.36), q.P(-2.12, lerp(-.1, -.3, q.k)), e0.clone().addScaledVector(X, -.22), e0.clone().addScaledVector(X, .22)]); this.fL.set([e1.clone().addScaledVector(X, -.22), e1.clone().addScaledVector(X, .22), q.P(2.62, lerp(.16, -.3, q.k)), this.tp_(3.6, -.62), this.tp_(5.4, -.62)]);
    for (const [n, x] of [['lg0', -2.06], ['lg1', 2.06]]) { const o = this.o[n]; o.position.copy(at(x)); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Z.clone().negate(), Y, X)); } this.vP = { a: at(-2.06, .12), b: at(2.06, .12), dome: at(-.86, .32), c: at(0, .2) }; this.gd = 1;
  }
  // capo basso libero: esce dalla ferita, fa un'ansa sulla pelle e resta sollevato dalla garza; k = quanto e' gia' entrato
  distPts_(k) {
    const o = (x, z, d) => { const y = Math.max(this.skinH(x, z), this.ground(x, z)); return V(x, y + d, z); }, e = 1 - k; if (this.lap) { const q = [this.tp_(this.tL - 3, -.42), this.tp_(this.tL - .9, -.38), V(4.95, this.skinH(4.95, 43.5) + .05, 43.52)]; return [...q, o(4.7, 44.6, .30), o(6.6, 47.2, .18), o(7.1, 51, .17), o(4.6, 53.6, .17), o(1.6, 52.2, .20), o(.5, 50.2, .5), o(-.1, 49.1, .95)]; }
    const A = this.A, L = (u, v, d) => { const x = A.X(u, v), z = A.Z(u, v); return V(x, this.skinY(x, z) + d, z); }, b = A.b, lip = [this.tp_(this.tL - 3.2, -.42), this.tp_(this.tL - 1.5, -.5), L(lerp(.35, 1.02, b), .55, -.62), L(lerp(.2, .72, b), 1.2, lerp(-.2, .0, b))]; if (k < .002) return [...lip, L(lerp(.05, .42, b), 1.9, lerp(.2, .62, b)), o(3.1, 49.5, .24), o(4.7, 50.9, .17), o(5.1, 53.0, .17), o(3.8, 54.9, .17), o(2.2, 55.1, .4), o(1.1, 54.5, .85), o(.5, 54.0, 1.1)];
    const a = Math.min(1, e * 1.05), D = GRASSO + RETTO; return [...lip, ...(a > .10 ? [L(lerp(.5, .3, a), 1.7 + .5 * a, lerp(-.1, .62, a)), L(-.3 - 1.6 * a, 1.9 + 2.0 * a, .30), L(-1.2 - 3.4 * a, 1.0 + 1.6 * a, .32), L(-.9 - 1.6 * a, .15 + .3 * a, .62)] : [L(.25, .8, -.9)]), L(-.10, .02, lerp(-1.2, .35, ss(a, .05, .3))), L(0, 0, -D * .72), L(.03, .03, -D - .3), L(.1, .25, -D - 1.1)];
  }
  distUp_(k) { const P = this.distPts_(k); this.fC.set(P); const e = P.at(-1), d = e.clone().sub(P.at(-2)).normalize(); this.cm.position.copy(e).addScaledVector(d, .006); this.cm.quaternion.setFromUnitVectors(V(0, 0, 1), d); this.end = e; this.endD = d; this.gd = 1; }

  // --- laparoscopia: trocar all'ombelico, tubo del gas, punti
  porte_() {
    const g = new THREE.Group(), cy = (r, h, y, m, n = 30) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, n), m); c.position.y = y; g.add(c); return c; }; cy(.60, 5.2, .6, MAT.clear); cy(.62, 1.0, 3.3, MAT.white); cy(1.25, 1.9, 4.6, MAT.white); cy(.98, .4, 5.7, MAT.steel_dark); cy(.60, .1, 5.93, MAT.black); { const v = cy(.28, 1.1, 4.5, MAT.white, 16); v.rotation.z = Math.PI / 2; v.position.x = 1.6; }
    g.rotation.set(-.22, 0, 0); const c = this.N, p = this.su_(c.x, c.z, 0); this.pB = p; g.position.copy(p); this.add('troc', g, 'metal'); this.add('tubo', pipe([[2.1, 4.6, 0], [4.5, 4.4, 1.2], [8, 3.0, 4.5], [14, 1.0, 9], [24, -3, 12]], .36, MAT.clear, 80, 14), 'none'); this.o.tubo.position.copy(p);
    this.add('p0', this.punto_(c.x, c.z, [-.38, .1, .55]), 'none'); this.add('p1', this.punto_(this.A.x, this.A.z, [0]), 'none');
  }
  punto_(x, z, V0) { const g = new THREE.Group(), h = d => this.su_(x, z, 0).y + d; for (const v of V0) { g.add(pipe([[x + v, h(-.05), z - .26], [x + v, h(.05), z - .2], [x + v, h(.07), z], [x + v, h(.05), z + .2], [x + v, h(-.05), z + .26]], .022, MAT.silk, 20, 6), pipe([[x + v, h(.07), z + .1], [x + v + .2, h(.16), z + .3], [x + v + .42, h(.06), z + .44]], .018, MAT.silk, 12, 5), pipe([[x + v, h(.07), z + .1], [x + v - .16, h(.15), z + .33], [x + v - .28, h(.06), z + .52]], .018, MAT.silk, 12, 5)); } return g; }

  // chiusura della cute: punti staccati, con i capi del nodo da un lato
  closing() { const out = []; for (const c of this.cuts) { if (c.close < -1.15 || c.small) continue; const P = (u, w, d = .05) => { const x = c.X(u, w), z = c.Z(u, w); return V(x, this.skinH(x, z) + d, z); }; for (let v = -c.L + .28; v < Math.min(c.close, 1) * c.L - .05; v += .56) { const a = P(-.30, v), m = P(0, v, .075), b = P(.30, v); out.push([a, m], [m, b], [b, P(.47, v + .17, .09)], [b, P(.50, v - .11, .08)]); } } return out; }

  // --- punti e percorsi
  get silk() { return true; }
  cutP_(c, v, u = 0, d = .03) { const x = c.X(u, v), z = c.Z(u, v); return V(x, this.skinY(x, z) + d, z); }
  strP_(k, a, b = 0, d = .03) { const s = this.st_[k], [v, u] = s.ax ? [b, a] : [a, b]; return this.cutP_(this.A, v, u, -s.d + d); }
  targets(k) {
    switch (k) {
      case 'vpdist': return [this.lap ? V(5, this.skinH(5, ZX) + .1, ZX) : this.cutP_(this.A, 0, .8, -.5)];
      case 'vpvalvola': return [this.vP.c.clone()];
      case 'vpsopra': return [this.vP.a.clone()]; case 'vpsotto': return [this.vP.b.clone()];
      case 'vpnodi': return [this.vP.a.clone(), this.vP.b.clone()];
      case 'vpflusso': return [this.vP.dome.clone(), (this.end || V(0, 6, 55)).clone()];
      case 'vpinfila': return [this.cutP_(this.A, 0, 0, .25)];
      case 'vplembi': return [this.strP_('per', .1, .32), this.strP_('per', -.1, -.32)];
      case 'vpporta': return [this.cutP_(this.N, 0, 0, .05)];
      case 'vpfori': return [this.cutP_(this.N, 0, 0, .05), this.cutP_(this.A, 0, 0, .05)];
      case 'punta': return [this.tp_(Math.max(0, this.tr_.p), .1)];
    } return [];
  }
  path(k) {
    const out = [], lin = (c, e = .93) => { for (let i = 0; i <= 30; i++) out.push(this.cutP_(c, lerp(-c.L * e, c.L * e, i / 30))); return out; };
    if (k === 'vpretro') return lin(this.R); if (k === 'vpaddome') return lin(this.A); if (k === 'vpombel') return lin(this.N);
    if (k === 'vptasca') { for (let i = 0; i <= 48; i++) { const t = i / 48; out.push(this.cutP_(this.R, lerp(-.9, 3.9, t), .52 * Math.sin(t * Math.PI * 5), t < .55 ? -.25 : .05)); } return out; }
    if (k === 'vptunnel') { const n = Math.round(this.tL / .4); for (let i = 0; i <= n; i++) out.push(this.tp_(i / n * this.tL, .12)); return out; }
    if (k === 'vpguaina') { for (let i = 0; i <= 30; i++) out.push(this.strP_('guai', lerp(-1.5, 1.5, i / 30))); return out; }
    if (k === 'vpretto') { for (let i = 0; i <= 24; i++) { const t = i / 24; out.push(this.strP_('ret', lerp(-.62, .62, t), .10 * Math.sin(t * 18))); } return out; }
    if (k === 'vpperit') { for (let i = 0; i <= 20; i++) out.push(this.strP_('per', lerp(-.66, .66, i / 20))); return out; }
    return out;
  }
  // il catetere in pinza: si spinge a piccoli tratti verso l'apertura
  probe(a, r, p, hold) { const c = this.targets('vpinfila')[0], f = hold ? (p / 2.6) % 1 : 0, d = V(r.x * .55, -1.7, r.z * .55).normalize(); return { p: c.clone().add(V(r.x, .25 - .75 * f, r.z)), d: V(-.25, 1, .55).addScaledVector(d, -.15) }; }

  sync(st, D, part, tr) {
    const S = (k, v) => this.show(k, v), lap = this.lap, C = st.crises || {}, v = this.v, T = this.tr_, act = k => C[k] === 'active'; this.D = D; this.st = st; this.part = part; this.cutState(this.R, D, tr, 'retro', D('retro'), 'pelle_r'); this.R.tb = D('retro') && !(tr('pelle_r') > 0 || D('pelle_r')) ? 1 : 0; this.tg.tas = D('tasca') ? 1 : tr('tasca');
    this.cutState(this.A, D, tr, 'addome', null, lap ? null : 'pelle_a'); this.A.tb = !lap && D('flusso') && !(tr('pelle_a') > 0 || D('pelle_a')) ? 1 : 0; if (lap) { const q = part('pelle_a', 1) ? 1.35 : -1.4; if (q !== this.A.close) { this.A.close = q; this.dirty = 1; } this.cutState(this.N, D, tr, 'ombel'); const n = part('pelle_a', 0) ? 1.35 : -1.4; if (n !== this.N.close) { this.N.close = n; this.dirty = 1; } this.N.ts = 1; this.N.tb = D('porta') && !D('sgonfia') ? 1 : 0; }
    // passacatetere
    const go = tr('tunnel'), old = [T.p, T.dp, T.cat].join(), tun = (D('tasca') && D('addome') && (go > 0 || D('tunnel'))) && !D('distale'); T.p = tun ? (D('tunnel') ? 1 : go) * this.tL : -1; T.dp = tun && !D('tunnel') ? st.dive || 0 : 0; T.cat = D('distale') ? 1 : 0; if ([T.p, T.dp, T.cat].join() !== old) { this.dirty = 1; this.pd = 1; } S('passa', tun); S('punta', D('tunnel') && !D('distale'));
    const inn = D('infila') && !(act('vp_extra') && !D('cr_ex_in')), k = !lap ? (inn ? 1 : D('cr_ex_see') || tr('cr_ex_in') > 0 ? tr('cr_ex_in') : act('vp_extra') ? (D('cr_ex_out') ? 0 : .8) : tr('infila')) : 0; if (k !== this.kd) { this.kd = k; this.kn = 1; }
    S('catD', D('distale') && !(lap && D('gas')) && !(!lap && D('pelle_a'))); const val = D('valvola'), su = D('cr_bk_up') && !D('cr_bk_low'), fuori = act('vp_block') && D('cr_bk_low') && !D('cr_bk_new'); this.tg.val = D('nodi') && !act('vp_block') && D('flusso') ? 1 : 0; const coperta = D('pelle_r') || tr('pelle_r') >= .99;
    S('valv', val && !fuori && !coperta); S('catU', (val || D('tasca')) && !coperta && val); S('catB', val && !coperta); S('lg0', (part('nodi', 0) || D('nodi')) && !coperta && !fuori && !su); S('lg1', (part('nodi', 1) || D('nodi')) && !coperta && !fuori && !su);
    if (!lap) { const f = (k, id, cl) => { const s = this.st_[k], n = D(id) ? 1 : tr(id), c = cl ? (D(cl) ? 1 : tr(cl)) : 0; if (n !== s.f || c !== s.c) { if (n > .02 !== s.f > .02) this.dirty = 1; s.f = n; s.c = c; this.sd = 1; } this.tg[k] = D(id) ? 1 - c : n * .3; }; f('guai', 'fascia', 'guaina'); f('ret', 'retto'); f('per', 'perit'); if (D('cr_ex_out') && !D('cr_ex_see')) this.tg.per = .5; const open = this.A.b > .05 && this.A.front > 0; for (const k of ['guai', 'ret', 'per', 'visceri']) S(k, D('addome') && !D('pelle_a')); void open; S('ret', D('addome') && (D('fascia') || tr('fascia') > 0) && !D('pelle_a')); }
    else { S('troc', D('porta') && !D('sgonfia')); S('tubo', D('gas') && !D('sgonfia')); S('p0', part('pelle_a', 0)); S('p1', part('pelle_a', 1)); this.tg.su = D('gas') && !D('sgonfia') ? 1 : 0; }
    if (!lap) S('diva', this.A.tb > 0 && this.A.b > .25);
    this.gauze[0].visible = D('retro') && !D('pelle_r'); this.gauze[1].visible = D('addome') && !D('pelle_a'); this.drip = D('nodi') && !act('vp_block') && (D('flusso') || part('flusso', 0)) && !(k > .03) ? 1 : act('vp_block') && su ? 2 : act('vp_block') && D('cr_bk_low') && !D('cr_bk_new') ? 3 : 0; if (D('infila') || D('pelle_a')) this.drip = 0;
  }
  anim(dt, t, beat) {
    const v = this.v, near = (a, b) => Math.abs(a - b) > .002; if (near(v.val || 0, this.vk ?? 9)) { this.vk = v.val || 0; this.dirty = 1; this.valvUp_(); } if (near(v.su || 0, this.infl || 0)) { this.infl = v.su || 0; this.dirty = 1; }
    if (near(v.tas || 0, this.tk ?? 9)) { this.tk = v.tas || 0; this.dirty = 1; }
    if (!this.lap) { const key = (v.guai || 0) + (v.ret || 0) * 3 + (v.per || 0) * 7; if (this.sd || near(key, this.sk_ ?? 99)) { this.sd = 0; this.sk_ = key; this.strati_(); } const br = Math.sin(t * 1.25); this.o.visceri.position.set(.05 * br, .05 * br, .20 * br); }
    if (this.pd) { this.pd = 0; this.passUp_(); } if (this.o.catD.visible && (this.kn || !this.end || near(this.A.b, this.kb ?? 9)) && (this.kb = this.A.b, 1)) { this.kn = 0; this.distUp_(this.kd || 0); }
    if (this.o.passa.visible) this.passUp_();
    const g = this.o.goccia; if (this.drip && this.world) { const src = this.drip === 2 ? this.vP.a.clone().add(V(-.1, .05, -.2)) : this.end, d = this.drip === 2 ? V(0, 0, 0) : this.endD; if (src) { this.dr = (this.dr || 0) + dt * (.45 + .9 * beat.sys); const f = Math.min(1, this.dr); g.visible = true; g.position.copy(src).addScaledVector(d, .04).add(V(0, -.05 - .07 * f, 0)); g.scale.setScalar(.35 + .75 * f); if (this.dr > 1) { this.dr = 0; this.world.drop(g.position, 0, -.5, 0, .085, 2); } } } else g.visible = false;
    if (this.sala) this.sala.visible = true;
  }
  passUp_() {
    const T = this.tr_; if (T.p < 0) return; const LEN = this.tL + 6, s0 = .9, out = Math.max(3, LEN - T.p), R = this.R, p0 = this.tp_(s0 + 1.6, -.75), dir = V(-.10, .36, -.93).normalize(), m = this.cutP_(R, .1, 0, -.28), e = m.clone().addScaledVector(dir, out); this.pf.set([p0, m, m.clone().addScaledVector(dir, 2), e]); this.pm.position.copy(e).addScaledVector(dir, 4); this.pm.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    if (this.o.punta.visible) { const q = this.lap ? V(5, this.skinH(5, ZX) + .25, ZX) : this.cutP_(this.A, 0, .35, -.42), c = this.o.punta.children[0]; c.position.copy(q); c.quaternion.setFromUnitVectors(V(0, 1, 0), this.lap ? V(.2, .8, .6).normalize() : V(.06, .28, 1).normalize()); } this.gd = 1;
  }
  get isOpen() { return this.R.b > .3 || this.A.b > .3; }
  get frame() { return this.fr?.[this.zona]; } set frame(v) { void v; }
  aim(cam) { this.zona = /retro|tun$/.test(cam) ? 'o' : 'a'; this.pozza_(); }
  // la lamina del sangue raccolto sta solo nella ferita che si guarda
  pozza_() { const c = this.zona === 'o' ? this.R : this.A, [w, l] = [c.W * 1.7, c.L * 1.7], h = Math.abs(c.cs) > .7; if (this.pz === c) return; this.pz = c; this.pool.geometry.dispose(); const g = new THREE.PlaneGeometry(h ? w : l, h ? l : w); g.rotateX(-Math.PI / 2); this.pool.geometry = g; this.pool.position.set(c.x, -9, c.z); }
  poolY(k) { const c = this.zona === 'o' ? this.R : this.A, s = this.st_, d = c === this.A && s ? (s.per.f > .02 ? 9 : s.ret.f > .02 ? s.per.d + .06 : s.guai.f > .02 ? s.ret.d + .08 : s.guai.d + .05) : c.dep + .30; return this.skinY(c.x, c.z) - lerp(d, d - .4, k); }
  heightList() { const L = super.heightList(); return L; }
}

// La cavita' addominale dal trocar dell'ombelico, guardando verso il capo: diaframma, fegato, legamento falciforme, omento. y = verso la parete anteriore
const FX0 = 3.6;   // piano del legamento falciforme
export class ShuntScope extends Region {
  setup() {
    this.B = [-11, 11, -12, 12]; this.win = [-10, 10, -11, 11]; this.cuts = []; this.scope = 1; this.frame = { x: -16, z: -18, w: 32, d: 32, k: 1 };  this.drip = 0;
  }
  skin0() { return -4.5; }
  skinH() { return -4.5; } ground() { return -4.8; } get isOpen() { return true; } poolY() { return -9; }
  heightList() { const L = []; for (const o of this.solid) if (o.visible) o.traverse(m => m.isMesh && L.push([m])); return L; }
  bleed() {} preseed() {}
  build() {
    for (const o of [this.skin, this.drape, this.pool, ...this.towels]) { o.visible = false; this.g.remove(o); } const w0 = () => [0, 0, 0, 1], add = (n, o, k) => { this.add(n, o, k); o.visible = true; return o; };
    // fegato: lobo destro con la cupola, lobo sinistro sottile, margine inferiore affilato. Superficie liscia, senza il grasso dei vasi
    const AXI = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], giu = a => [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]];
    const F0 = join([egg([-7.6, -1.5, -5.4], [12.5, 2.9, 6.4], giu(.52), 2.2), egg([-8.0, -1.6, -8.8], [11.5, 4.4, 4.8], AXI, 2.4), egg([5.0, -2.2, -6.4], [6.6, 1.7, 4.6], giu(.46), 1.4), egg([2.6, -2.2, -8.8], [5.0, 3.0, 3.6], AXI, 2)]);
    // faccia viscerale: un piano che sale all'indietro taglia il margine inferiore e lo lascia affilato, con le incisure della colecisti e del legamento rotondo
    const inc = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), f = this.fe = Object.assign((x, y, z) => { const u = (-3.5 + .46 * (-z - .2) + .5 * inc(x, -2.8, 1.0) + .8 * inc(x, FX0 - .3, .7) + .18 * Math.sin(x * .9) - y) * .9; return -smin(-F0(x, y, z), -u, .30); }, { box: F0.box.slice() }); f.box[0] = -17; f.box[1] = -5.2;
    const nudo = (...q) => pulito(this, ...q);
    add('fegato', this.iso(f, .24, nudo([[.105, .020, .016], [.235, .056, .040]], .06, .55, .36, .30), w0));
    add('colec', this.iso(tube([[-3.0, -3.6, -1.6, .9], [-2.8, -3.3, -.1, 1.25], [-2.6, -3.5, 1.1, .9]]), .15, nudo([[.05, .11, .09], [.15, .23, .16]], .25, .5, .36, .4), w0));
    add('stomaco', this.iso(tree([tube([[6.2, -4.6, -1.2, 1.5], [8.6, -4.1, -2.4, 2.4], [12, -4.0, -4.2, 3.0]])], .6), .22, nudo([[.60, .27, .23], [.86, .56, .47]], .45, .6), w0));
    const adipe = () => { const m = velato(nudo([[.60, .33, .085], [.90, .64, .27]], .35, .62, .30, .9, 1), [[.50, .20, .055], .55, .24], [[.44, .055, .035], .85, .085]); m.emissive = new THREE.Color(.040, .021, .006); return m; };
    // omento maggiore: un lenzuolo di grasso a lobi che copre l'intestino
    { const T = []; for (let j = 0; j < 5; j++) T.push(tube(Array.from({ length: 9 }, (_, i) => [-13 + i * 3.3, -4.9 + .35 * Math.sin(i * 1.9 + j * 2.3), .9 + j * 2.1 + .5 * Math.sin(i * 1.3 + j), 1.15]), 1.1)); for (let i = 0; i < 170; i++) { const x = (caso(i) - .5) * 26, z = .1 + caso(i + 300) * 9.5, a = caso(i + 600) * 6.3, q = .30 + .30 * caso(i + 900), y = -4.15 + .45 * Math.sin(x * .8 + z * .5) + .35 * caso(i + 1200) - .5 * ss(1.2 - z, 0, 1); T.push(tube([[x, y, z, q], [x + .9 * Math.cos(a), y - .12, z + .7 * Math.sin(a), q * .8]])); }
      for (const [x, z, q, a] of [[-5.9, 6.2, .80, .6], [-5.2, 7.5, .74, 2.4], [-6.6, 7.0, .85, 1.5], [-4.6, 7.2, .46, .9], [6.0, 6.2, .78, 2.2], [5.3, 7.5, .70, .7], [6.7, 7.1, .85, 1.5], [4.9, 7.4, .42, 2.0]]) T.push(tube([[x, -3.95, z, q], [x + .8 * Math.cos(a), -4.05, z + .7 * Math.sin(a), q * .8]]));   // lobi che coprono i due capi dell'ansa
      const O = bosco(T, .22); add('omento', this.iso(O, .17, adipe(), w0));
    }
    // un'ansa del tenue fra i lobi dell'omento, sotto il trocar dell'ombelico. Quattro stati: bucata, due volte ristretta dai punti, chiusa
    { const T = tube([[-6.6, -7.6, 7.6, 1.10], [-5.0, -4.9, 6.5, 1.15], [-2.6, -3.55, 5.7, 1.22], [.2, -3.25, 5.2, 1.25], [2.9, -3.5, 5.5, 1.22], [5.2, -4.8, 6.7, 1.15], [6.9, -7.6, 7.9, 1.10]], .5), bx = .2, bz = 5.2, by = topY(T, bx, bz, 0, -6), m = velato(nudo([[.56, .22, .18], [.86, .52, .43]], .55, .6, .32, .7, 1), null, [[.50, .050, .040], .80, .13]); m.emissive = new THREE.Color(.045, .018, .013); this.bu = V(bx, by, bz);
      [.40, .25, .12, 0].forEach((w, i) => {
        const f = !w ? T : Object.assign((x, y, z) => { const u = (x - bx) / .46, v = (z - bz) / w, h = (y - by) / .62, d = Math.hypot(u, v, h), e = d < 1e-3 ? -w : d * (d - 1) / Math.hypot(u / .46, v / w, h / .62); return -smin(-T(x, y, z), e, .05); }, { box: T.box }), G = [new THREE.Mesh(net(f, T.box.map((v, k) => v + (k < 3 ? -.3 : .3)), .14, w0), m)];
        // bordo estroflesso e mucosa: una pelle sottile appoggiata alla superficie, che sfuma verso la sierosa
        if (w) { const NA = 56, NR = 20, P = [], K = [], I = [], c = new THREE.Color(), nero = new THREE.Color(.020, .004, .003), mu = new THREE.Color(.50, .060, .045), se = new THREE.Color(.46, .10, .08); for (let j = 0; j <= NR; j++) for (let a = 0; a <= NA; a++) { const s = j / NR * 2.1, t = a / NA * 2 * Math.PI, k = 1 + .10 * Math.sin(t * 5 + 1) + .06 * Math.sin(t * 11), x = bx + Math.cos(t) * s * .46 * k, z = bz + Math.sin(t) * (s < 1 ? s * w : w + (s - 1) * .34) * k, o = .05 * Math.exp(-(((s - 1.08) / .16) ** 2)); P.push(x, topY(f, x, z, by + .6, by - 1.2) + .012 + o, z); c.copy(nero).lerp(mu, ss(s, .55, .98)).lerp(se, ss(s, 1.15, 1.6)); K.push(c.r, c.g, c.b, s < 1.2 ? 1 : 1 - ss(s, 1.2, 2.1)); if (j < NR && a < NA) { const q = j * (NA + 1) + a; I.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1); } }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); g.computeVertexNormals(); const q = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, roughness: .30, clearcoat: .8, clearcoatRoughness: .15, side: THREE.DoubleSide, depthWrite: false })); q.renderOrder = 1; q.castShadow = false; G.push(q); }
        add('ansa' + i, this.group(...G)); });
      [-.22, 0, .22].forEach((d, i) => { const g = new THREE.Group(), x = bx + d, y = z => topY(T, x, z, 0, -6) + .022; g.add(pipe([-.36, -.20, 0, .20, .36].map(z => [x, y(bz + z) + (Math.abs(z) > .3 ? -.05 : 0), bz + z]), .018, MAT.silk, 24, 6), pipe([[x - .05, y(bz) + .03, bz - .03], [x + .05, y(bz) + .06, bz + .02], [x + .12, y(bz) + .05, bz + .16]], .018, MAT.silk, 12, 6), pipe([[x + .05, y(bz) + .03, bz - .02], [x - .05, y(bz) + .07, bz + .03], [x - .11, y(bz) + .06, bz + .15]], .018, MAT.silk, 12, 6)); add('sut' + i, g, 'none'); }); }
    { const g = new THREE.PlaneGeometry(40, 40, 50, 50); g.rotateX(-Math.PI / 2); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, -5.3 + .5 * Math.sin(x * .7 + Math.sin(z * .5)) * Math.cos(z * .8)); } g.setAttribute('_w', new THREE.Float32BufferAttribute(Float32Array.from({ length: P.count * 4 }, (_, i) => i % 4 === 3 ? .7 : 0), 4)); g.computeVertexNormals(); add('fondo', new THREE.Mesh(g, nudo([[.44, .13, .10], [.74, .38, .28]], .40))); }
    // diaframma e parete anteriore gonfiata: dentro una cupola. Le normali guardano la luce, come se venisse dall'ottica
    { const N = 110, M = 96, P = [], Q = [], K = [], I = [], ce = c => Math.pow(c, .6), at = (u, v) => { const a = (u - .5) * Math.PI, c = Math.max(0, Math.cos(a)), x = 15.5 * Math.sin(a), b = clamp(v, 0, 1) * Math.PI * .5, z = v <= 1 ? -2.5 - 12.6 * Math.cos(b) * ce(c) : -2.5 + (v - 1) * 24; return V(x, -4.6 + 16.0 * Math.pow(c, .62) * (v <= 1 ? Math.pow(Math.sin(b), .80) : 1), z); };
      const A = new THREE.Color(.40, .095, .072), B = new THREE.Color(.66, .29, .225), T = new THREE.Color(.80, .60, .50), c = new THREE.Color();
      for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = j / M * 1.75, p = at(u, v), q = (u - .5) * 62, w = v * 9, fi = .5 + .28 * Math.sin(q + .9 * Math.sin(w * .7 + u * 5)) + .22 * Math.sin(q * 2.3 + 1.7 * Math.sin(w * .9)), te = ss(v - .42 - .10 * Math.sin(u * 19), 0, .22) * (1 - ss(v - .86 - .06 * Math.cos(u * 23), 0, .25)), om = .62 + .38 * ss(p.y, -4, 5); P.push(p.x, p.y, p.z); const n = V(0, 1, .25).add(V(-p.x, 0, 3 - p.z).multiplyScalar(.022)).normalize(); n.x += .10 * Math.cos(q); Q.push(n.x, n.y, n.z); c.copy(A).lerp(B, clamp(fi, 0, 1)).lerp(T, te * .72).multiplyScalar(om); K.push(c.r, c.g, c.b); if (i < N && j < M) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); const m = add('diaf', new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .46, clearcoat: .35, clearcoatRoughness: .3, side: THREE.FrontSide })), 'none'); m.castShadow = false; this.volta = (x, z) => { const c = Math.sqrt(Math.max(0, 1 - (x / 15.5) ** 2)), b = z < -2.5 ? Math.acos(clamp((-2.5 - z) / (12.6 * ce(c)), 0, 1)) : Math.PI / 2; return -4.6 + 16.0 * Math.pow(c, .62) * Math.pow(Math.sin(b), .80); }; }
    // legamento falciforme: velo dal fegato alla parete, con il legamento rotondo nel margine libero
    { const NU = 90, NV = 40, P = [], I = [], K = [], top = z => topY(f, FX0, z, 6, -6), lo = u => u < .62 ? [lerp(-11.5, -3.4, u / .62), 0] : [-3.4, (u - .62) / .38]; this.velo = (u, v) => { const [z0, k] = lo(u), zl = lerp(z0, 8.6, k), yl = k > 0 ? lerp(top(-3.4) - .15, this.volta(FX0 + .9, 8.6) - .1, Math.pow(k, 1.15)) : top(z0) - .12, yh = this.volta(FX0 + .7, zl) + .1, x = FX0 + .9 * v + .9 * k * (1 - v) + .22 * Math.sin(v * 3.1) * Math.sin(u * 9) + .05 * Math.sin(v * 3.1) * Math.sin(u * 41 + v * 6); return V(x, lerp(yl, yh, v), zl + .5 * v * (1 - k)); };
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const p = this.velo(i / NU, j / NV); P.push(p.x, p.y, p.z); { const u = i / NU, v = j / NV, d = Math.min(v, 1 - v, (1 - u) * 2.2), e = Math.exp(-d * 9), r = Math.pow(Math.max(0, Math.sin(u * 23 + 2.2 * Math.sin(v * 5) + .8 * Math.sin(v * 13))), 26), g = .5 + .5 * Math.sin(u * 31 + 3 * Math.sin(v * 7)); K.push(lerp(.80, .55, r), lerp(lerp(.47, .60, e), .10, r), lerp(lerp(.37, .36, e), .08, r), clamp(.30 + .14 * g + .55 * e + .35 * r, 0, .94)); } if (i < NU && j < NV) { const a = j * (NU + 1) + i; I.push(a, a + 1, a + NU + 1, a + 1, a + NU + 2, a + NU + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('_w', new THREE.Float32BufferAttribute(Float32Array.from({ length: P.length / 3 * 4 }, (_, i) => i % 4 === 3 ? 1 : 0), 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); g.computeVertexNormals();
      const m = add('falce', new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, clearcoat: .6, clearcoatRoughness: .2, transparent: true, side: THREE.DoubleSide, depthWrite: false })), 'none'); m.castShadow = false; m.renderOrder = 3;
      const L = Array.from({ length: 9 }, (_, i) => { const p = this.velo(.62 + .38 * i / 8, 0); return [p.x, p.y, p.z, .25 + .05 * Math.sin(i * 2.3)]; }), rn = i => { const q = Math.sin(i * 127.1 + 3.7) * 43758.5; return q - Math.floor(q); }, lob = Array.from({ length: 44 }, (_, i) => { const u = .625 + .36 * (i + rn(i)) / 45, a = rn(i + 50) * 6.3, q = .13 + .17 * rn(i + 90) ** 2, m = .20 + .17 * rn(i + 130), o = (k, da, w) => { const p = this.velo(Math.min(1, u + k), 0), b = a + da; return [p.x + m * Math.cos(b), p.y + m * .8 * Math.sin(b), p.z, q * w]; }; return tube([o(0, 0, .6), o(.012 + .02 * rn(i + 170), .3, 1), o(.03 + .04 * rn(i + 210), .5, .7)]); }); const t = add('rotondo', this.iso(bosco([tube(L), ...lob], .24), .11, adipe(), w0), 'none'); t.castShadow = false; }
    // punta del trocar sottoxifoideo, a destra del legamento
    { const p = this.pt = V(2.5, 0, -4.4); p.y = this.volta(p.x, p.z) - .25; const g = new THREE.Group(), c = new THREE.Mesh(new THREE.CylinderGeometry(.29, .29, 2.4, 26, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xdfe6ea, roughness: .25, clearcoat: .8, side: THREE.DoubleSide })); g.add(c); g.position.copy(p); g.quaternion.setFromUnitVectors(V(0, 1, 0), V(.06, 1, .10).normalize()); add('troc', g, 'none'); }
    // percorso del catetere: dal trocar allo spazio sopra il fegato
    const su = (x, z, d = CATH * 1.9) => V(x, topY(f, x, z, 7, -6) + d, z), P = this.pt, sul = (x, z, h) => { const q = su(x, z); q.y += h; return q; };
    // scende accanto al legamento rotondo, fa un'ansa larga sulla cupola del fegato e torna al falciforme, dove la punta resta in alto
    const A = [P.clone().add(V(0, 1, .06)), P.clone().add(V(0, -.9, -.05)), sul(2.75, -4.2, 2.6), sul(2.85, -4.15, .75), su(2.0, -4.9), su(.7, -5.3), su(-.5, -5.7), su(-1.0, -6.5), su(-.3, -7.2), su(.9, -7.3), sul(2.0, -7.2, .7), sul(2.85, -7.1, 2.0)];
    this.cA = new THREE.CatmullRomCurve3(A, false, 'centripetal'); this.M_ = chiaro(); Object.assign(this.M_, { transparent: false, opacity: 1, roughness: .42, emissive: new THREE.Color(.16, .15, .14) }); this.fC = new Filo(CATH, this.M_, 190, 12); this.cm = new THREE.Mesh(new THREE.CircleGeometry(CATH * .62, 16), new THREE.MeshStandardMaterial({ color: 0x1b1d1e, roughness: .3, side: THREE.DoubleSide })); this.cat = add('cat', this.group(this.fC.mesh, this.cm), 'metal');
    // due punti di seta, come nella serie di Wu: la punta al legamento falciforme, il corpo al legamento rotondo
    const nodo = (e, v) => { const c = this.cA.getPointAt(e), d = this.cA.getTangentAt(e), g = new THREE.Group(), s = v.clone().sub(c), R = new THREE.Mesh(new THREE.TorusGeometry(CATH + .03, .030, 8, 26), MAT.silk); R.quaternion.setFromUnitVectors(V(0, 0, 1), d.clone().normalize()); R.position.copy(c); g.add(R, pipe([c.clone().addScaledVector(s, .12), c.clone().addScaledVector(s, .55).add(V(0, .05, .03)), v], .028, MAT.silk, 20, 6), pipe([c.clone().addScaledVector(s, .10), c.clone().addScaledVector(s, .55).add(V(0, -.06, .05)), v.clone().add(V(0, -.16, .03))], .028, MAT.silk, 20, 6)); for (const q of [1, -1]) g.add(pipe([c.clone().addScaledVector(s, .14), c.clone().add(V(.10 * q, .20, .30)), c.clone().add(V(.30 * q, .05, .54))], .022, MAT.silk, 18, 5)); return [g, c.clone().add(V(.10, .05, .1))]; };
    { const t = this.cA.getPointAt(.965), vicino = (c, L) => L.reduce((m, q) => (q.distanceTo(c) < m.distanceTo(c) ? q : m)), F = [], Q = []; for (let i = 0; i <= 60; i++) for (let j = 2; j <= 30; j++) F.push(this.velo(i / 97, j / 40)); for (let i = 0; i <= 40; i++) Q.push(this.velo(.62 + .2 * i / 40, 0)); let eb = .3, q = null, dm = 99; for (let e = .25; e < .62; e += .01) { const c = this.cA.getPointAt(e), v = vicino(c, Q), d = v.distanceTo(c); if (d < dm) { dm = d; eb = e; q = v; } } q = q.clone(); q.add(this.cA.getPointAt(eb).sub(q).setLength(.26)); const n = [nodo(.965, vicino(t, F)), nodo(eb, q)]; this.fz = n.map(x => x[1]); n.forEach((x, i) => this.add('punto' + i, x[0], 'none')); }
    this.add('goccia', ShuntTrunk.prototype.goccia_.call(this), 'none'); this.catUp_(.02); this.sk0 = 1;
  }
  setVariant(v) { this.variant = v; }
  catUp_(k) { const n = 34, e = clamp(k * 24 / 18, .09, 1), P = Array.from({ length: n + 1 }, (_, i) => this.cA.getPointAt(i / n * e)); this.fC.set(P); const z = P[n], d = z.clone().sub(P[n - 1]).normalize(); this.end = z; this.endD = d; this.cm.position.copy(z).addScaledVector(d, .006); this.cm.quaternion.setFromUnitVectors(V(0, 0, 1), d); this.gd = 1; }
  targets(k) {
    switch (k) {
      case 'vpinfila': return [this.cA.getPointAt(.13).add(V(0, .1, .12))];
      case 'vppunta': { const p = this.cA.getPointAt(.99); return [p.add(V(0, .12, 0))]; }
      case 'vpansa': return [this.bu.clone().add(V(1.05, -.02, .35))];
      case 'vpbuco': return [-.22, 0, .22].map(d => V(this.bu.x + d, this.bu.y + .05, this.bu.z));
      case 'vpfissa': return this.fz.map(p => p.clone());
    } return [];
  }
  path() { return []; }
  sync(st, D, part, tr) {
    const C = st.crises || {}, k = D('infila') ? 18 / 24 : tr('infila'); if (k !== this.kd) { this.kd = k; this.kn = 1; } for (let i = 0; i < 2; i++) this.show('punto' + i, D('fissa') || part('fissa', i)); this.drip = D('infila') && !D('sgonfia') ? 1 : 0;
    const rotta = C.vp_bowel === 'active' || C.vp_bowel === 'resolved', q = D('cr_bw_fix') ? 3 : [0, 1, 2].filter(i => part('cr_bw_fix', i)).length; for (let i = 0; i < 4; i++) this.show('ansa' + i, rotta ? i === q : i === 3); for (let i = 0; i < 3; i++) this.show('sut' + i, rotta && (q === 3 || part('cr_bw_fix', i)));
  }
  anim(dt, t, beat) {
    if (this.kn) { this.kn = 0; this.catUp_(this.kd || 0); }
    const b = Math.sin(t * 1.25); this.o.diaf.position.z = .10 * b; const g = this.o.goccia; if (this.drip && this.world) { this.dr = (this.dr || 0) + dt * (.45 + .9 * beat.sys); const f = Math.min(1, this.dr); g.visible = true; g.position.copy(this.end).addScaledVector(this.endD, .05).add(V(0, -.02 - .05 * f, 0)); g.scale.setScalar(.35 + .75 * f); if (this.dr > 1) { this.dr = 0; this.world.drop(g.position.clone().add(V(0, .05, 0)), this.endD.x * .6, .3, this.endD.z * .6, .085, 2); } } else g.visible = false;
  }
}

// --- involucro: un solo distretto per il motore, tre campi dentro
export class Shunt {
  static per = 1;   // incisioni e tunnel cambiano con la tecnica
  constructor(p, hand, variant) {
    this.p = p; this.hand = hand; this.g = new THREE.Group(); this.g.visible = false; p.g.parent.add(this.g); this.F = { h: new ShuntHead(p, hand, variant), t: new ShuntTrunk(p, hand, variant), ...(variant === 'lap' && { s: new ShuntScope(p, hand, variant) }) }; for (const k in this.F) { const f = this.F[k]; f.g.visible = k === 'h'; this.g.add(f.g); } this.on = 'h'; this.hd = 1;
  }
  get a() { return this.F[this.on]; }
  // quale campo appartiene a un'inquadratura
  field(cam) { return /^vp_(scalp|head|hole|deep|drill|pass|end)/.test(cam) ? 'h' : /^vp_in/.test(cam) ? 's' : 't'; }
  // il motore avverte quando cambia inquadratura; vero se cambia il campo
  via(cam, t) { return /retro/.test(cam) && !/mano|vp/.test(t) ? (t === 'seta' ? [-.6, .7, 1] : [.10, .66, 1]) : null; }   // accanto al taglio c'e' l'orecchio: gli strumenti arrivano dal collo, non di traverso
  aim(cam) { const k = this.field(cam), f = this.F[k]; if (!f) return false; const z = f.zona, n = k !== this.on; if (f.aim) f.aim(cam); if (!n && f.zona === z) return false; this.a.g.visible = false; this.on = k; f.g.visible = true; this.hd = 1; f.dirty = 1; if (this.world) { this.world.fluid.frame(f.frame); this.world.seed = 1; } return true; }
  get acqua() { return 1; }   // il liquor bagna e non colora
  setVariant(v) { this.variant = v; for (const k in this.F) this.F[k].setVariant?.(v); }
  set world(w) { this._w = w; for (const k in this.F) this.F[k].world = w; } get world() { return this._w; }
  set acts(a) { for (const k in this.F) this.F[k].acts = a; } set focus(a) { for (const k in this.F) this.F[k].focus = a; } set tool(a) { for (const k in this.F) this.F[k].tool = a; } set wash(a) { this.a.wash = a; }
  set hd(v) { for (const k in this.F || {}) this.F[k].hd = v; } get hd() { return this.a.hd; }
  get frame() { return this.a.frame; } get tg() { return this.a.tg; } get v() { return this.a.v; } get rims() { return this.a.rims; } get bs() { return this.a.bs; } get isOpen() { return this.a.isOpen; } get silk() { return this.a.silk; } get scope() { return this.a.scope; } get tight() { return this.a.tight; } get lamp() { return this.a.lamp; } get lz() { return this.a.lz; } get win() { return this.a.win; } get cuts() { return this.a.cuts; }
  height(x, z) { return this.a.height(x, z); } near(t) { return this.a.near(t); } heightList() { return this.a.heightList(); } bleed(...q) { this.a.bleed(...q); } preseed(...q) { this.a.preseed(...q); } bites(...q) { return this.a.bites(...q); } segs(st) { return this.a.segs(st); } closing() { return this.a.closing(); } drill(...q) { this.a.drill?.(...q); } ground(x, z) { return this.a.ground(x, z); }
  targets(k) { return this.a.targets(k); } path(k, id) { return this.a.path(k, id); } probe(...q) { return this.a.probe?.(...q); }
  sync(...q) { for (const k in this.F) this.F[k].sync(...q); }
  step(dt, t, beat, first) { if (first) for (const k in this.F) if (k !== this.on) this.F[k].late = 1; const f = this.a; f.step(dt, t, beat, first || f.late); f.late = 0; }
}
