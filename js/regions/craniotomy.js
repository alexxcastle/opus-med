// Craniotomia temporale sinistra per ematoma epidurale acuto: lembo di cuoio capelluto e muscolo in un solo strato, fori, taglio dell'osso, coagulo, dura con l'arteria meningea media.
// Il punto temporale piu' alto e' l'origine (x, z). -x va verso il viso, +x verso la nuca, -z verso il vertice, +z verso l'orecchio. Testa girata a destra di circa 79 gradi, compreso il cuscino sotto la spalla.
// Misure in cm: cuoio capelluto .80 (Ungar 2018), temporale medio .52 (Pesonen 2025), squama .30 davanti e piu' spessa dietro (Gupta 2025), coagulo 2.4 (Mercea 2026: mediana 2.3), arteria .15 (Salem 2023), fori 1.4, opercolo oltre 6 (Cai 2026).
import * as THREE from 'three';
import { MAT, pipe } from '../tools.js';
import { tissue } from '../tissue.js';
import { Region, Cut, V } from './base.js';
import { Head } from './head.js';
import { limb, Figure } from '../body.js';
const { clamp, lerp, smoothstep: ss } = THREE.MathUtils, TAU = Math.PI * 2, DS = { side: THREE.DoubleSide };

export const CRANIO_CAMS = {
  ed_all: [[1, 124, 54], [1, -8, 17]],
  ed_skin: [[-.2, 32, 8.5], [-.2, .2, -1.2]],
  ed: [[0, 27, 7.5], [-.1, -.4, -1.5], 0, 1.53],
  ed_flap: [[-7.4, 38.1, 17.2], [-6.4, .2, 2.2], 0, 1.35],
  ed_bone: [[.2, 34, 9], [.1, -1, -1.6], 21],
  ed_drill: [[-10, 35, -18], [.3, 2.6, -.6], 25],
  ed_brace: [[-12, 38, -24], [1.2, 6, .6], 30, 1.6],
  ed_saw: [[1.5, 46, 20], [.2, 1.2, -1.4], 27],
  ed_deep: [[.3, 33, 7], [.1, -1.6, -1.6], 18, 1.47],
  ed_mma: [[.4, 32, 4.5], [0, -2.0, .1], 11],
  ed_base: [[.6, 24, -21], [.3, -2.2, 1.9], 13],
};

// --- testa: il punto temporale scelto (f 1.4, a 2.8) finisce in alto. Righe: orecchio sinistro, viso, vertice in coordinate mondo
const [AXES, HO] = (() => {
  const f = 1.4, a = 2.8, c = [0, -.8, 3.6], r = [7.7, 9.6, 8.6], v = (f - c[1]) / r[1], w = (a - c[2]) / r[2], u = Math.sqrt(1 - v * v - w * w), n0 = [u / r[0], v / r[1], w / r[2]], m = Math.hypot(...n0), n = n0.map(q => q / m), X0 = [n[1] * n[0], n[1] * n[1] - 1, n[1] * n[2]], k = Math.hypot(...X0), X = X0.map(q => q / k), Z = [n[1] * X[2] - n[2] * X[1], n[2] * X[0] - n[0] * X[2], n[0] * X[1] - n[1] * X[0]];
  const L = [0, 1, 2].map(i => [X[i], n[i], Z[i]]), s = [u * r[0], f, a], P = [0, 1, 2].map(j => s[0] * L[0][j] + s[1] * L[1][j] + s[2] * L[2][j]); return [L, [-P[0], 1 - P[1], -P[2]]];
})();
const EC = [0, 1, 2].map(j => HO[j] - .8 * AXES[1][j] + 3.6 * AXES[2][j]), ER = [7.7, 9.6, 8.6];
const dome = (x, z) => { let A = 0, B = 0, D = -1; for (let i = 0; i < 3; i++) { const l = AXES[i], k = ((x - EC[0]) * l[0] + (z - EC[2]) * l[2] - EC[1] * l[1]) / ER[i], q = l[1] / ER[i]; A += q * q; B += 2 * k * q; D += k * k; } const d = B * B - 4 * A * D; return d > 0 ? (-B + Math.sqrt(d)) / (2 * A) : -9; };
// spessori: muscolo temporale a ventaglio (sottile alla linea temporale, spesso verso l'arcata), osso sottile in basso e davanti
const SCALP = .80;
export const musc = (x, z) => (.56 * ss(z, -5.2, .4) + .30 * ss(z, 0, 3.6)) * (1 - .65 * ss(x, 2.2, 5.6)) * (1 - .35 * ss(-x, 3.2, 6.2));
const soft = (x, z) => SCALP + musc(x, z);
export const thick = (x, z) => .30 + .36 * ss(1 - z + x * .5, -1.8, 7.4);
const outer = (x, z) => dome(x, z) - soft(x, z), inner = (x, z) => outer(x, z) - thick(x, z);

// --- disegno in pianta
const spline = (P, closed, n) => { const c = new THREE.CatmullRomCurve3(P.map(p => V(p[0], 0, p[1])), closed, 'centripetal'); return c.getSpacedPoints(n).map(p => [p.x, p.z]); };
// incisione a ferro di cavallo: 1 cm davanti al trago, sopra il padiglione, dietro l'orecchio, poi in avanti fin dentro l'attaccatura dei capelli (Vanderbilt, Lateral Craniotomy)
const NS = 168, INC = spline([[1.1, 4.0], [1.12, 2.4], [1.5, .9], [2.9, -.35], [4.6, -1.15], [5.55, -2.7], [5.1, -4.7], [3.3, -6.15], [.6, -6.75], [-2.2, -6.6], [-4.3, -5.5], [-5.4, -3.5]], false, NS - 1);
const INL = INC.reduce((s, p, i) => i ? s + Math.hypot(p[0] - INC[i - 1][0], p[1] - INC[i - 1][1]) : 0, 0);
// cerniera: corda fra i due capi, incurvata verso il viso
const HA = INC[0], HB = INC[NS - 1], HL = Math.hypot(HB[0] - HA[0], HB[1] - HA[1]), HN = [-(HB[1] - HA[1]) / HL, (HB[0] - HA[0]) / HL], HIN = (q => [lerp(HA[0], HB[0], q) - HN[0] * 3.1 * Math.pow(Math.sin(Math.PI * q), .85), lerp(HA[1], HB[1], q) - HN[1] * 3.1 * Math.pow(Math.sin(Math.PI * q), .85)]);
const HT = [(HB[0] - HA[0]) / HL, (HB[1] - HA[1]) / HL];
const HINGE = INC.map((_, i) => HIN(i / (NS - 1))), LOOP = [...INC, ...HINGE.slice(1, -1).reverse()];
const inLoop = (x, z) => { let c = false; for (let i = 0, j = LOOP.length - 1; i < LOOP.length; j = i++) { const a = LOOP[i], b = LOOP[j]; if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
// normali del taglio, verso l'esterno del lembo
const INN = INC.map((p, i) => { const a = INC[Math.max(0, i - 2)], b = INC[Math.min(NS - 1, i + 2)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), n = [-dz / l, dx / l], k = clamp(i, 3, NS - 4); return inLoop(INC[k][0] + n[0] * .15, INC[k][1] + n[1] * .15) ? [-n[0], -n[1]] : n; });
const segD = (x, z, P, closed) => { let m = 1e9; for (let i = closed ? 0 : 1; i < P.length; i++) { const a = P[(i + P.length - 1) % P.length], b = P[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };

// fori: temporale basso, pterion, frontale posteriore, temporale alto posteriore (Vanderbilt: da 3 a 4)
const HOLES = { inf: [.15, 1.85], pte: [-2.6, .05], fro: [-2.5, -4.5], sup: [3.3, -3.9] }, R1 = .70, C0 = [.15, -1.6];
const FRA = spline([[1.75, -6.2], [1.45, -4.4], [1.1, -3.1], [.45, -1.3], [-.1, .2], [-.75, 1.55], [-1.25, 2.7], [-1.5, 3.6]], false, 190).map(([x, z], i, P) => { const h = k => { const q = Math.sin(k * 127.1) * 43758.5453; return q - Math.floor(q) - .5; }, n = (f, o) => { const t = i * f + o, a = Math.floor(t), u = t - a; return lerp(h(a), h(a + 1), u); }, d = .34 * n(.055, 3) + .15 * n(.21, 40) + .05 * n(.9, 90); return [x + d * .97, z + d * .24]; });
// arteria meningea media: tronco dal forame spinoso, biforcazione a 2.5 cm (Honta 2024), ramo frontale e parietale
const MMA = [
  [[.45, 3.5], [.40, 2.4], [.22, 1.3], [-.10, .20], [-.30, -.45]], [[-.30, -.45], [-1.15, -1.15], [-1.9, -2.2], [-2.15, -3.6], [-1.75, -5.0], [-1.5, -6.6]], [[-.30, -.45], [.75, -1.15], [1.9, -1.75], [3.1, -2.7], [4.1, -4.1], [4.6, -5.8]],
  [[-1.9, -2.2], [-2.9, -3.0], [-3.5, -4.3], [-3.7, -5.6]], [[-2.15, -3.6], [-1.2, -4.3], [-.5, -5.4], [-.3, -6.6]], [[1.9, -1.75], [1.9, -3.0], [1.35, -4.3], [1.5, -5.7]], [[3.1, -2.7], [4.1, -2.6], [5.1, -3.1]], [[.75, -1.15], [1.6, -.6], [2.9, -.5], [4.0, -.9]], [[-1.15, -1.15], [-2.2, -.9], [-3.3, -1.2], [-4.2, -1.9]], [[-1.2, -4.3], [-.2, -3.9], [.4, -3.5]],
].map(p => spline(p, false, 60));
export const TEAR = [-.10, .20], FOR = [.45, 3.30];
const ER0 = [-7.5, -9, 15];   // mappa cotta: x, z di partenza e lato
// coagulo: 8 x 6.8 cm, spesso 2.4: circa 59 mL
const CC = [.1, -1.0], CA = [4.0, 3.4], CT = 2.4;
const wob = (x, z) => .5 * Math.sin(x * 1.3 + 1.1 * Math.sin(z * .9 + .4)) + .5 * Math.sin(z * 1.5 - .9 * Math.sin(x * 1.1 + 1));
const clotT = (x, z) => { const q = ((x - CC[0]) / CA[0]) ** 2 + ((z - CC[1]) / CA[1]) ** 2, e = q * (1 + .10 * wob(x * .8, z * .8)); return e >= 1 ? 0 : CT * Math.pow(1 - e, .78); };
export const clotVolume = () => { let s = 0; for (let x = -5; x < 5; x += .1) for (let z = -5; z < 4; z += .1) s += clotT(x, z) * .01; return s; };
// pezzi: prima il centro, dove il coagulo e' piu' spesso, poi la periferia (Cai 2026)
const PZ = [[.1, -1.2, 1.55], [-1.75, -1.2, 1.5], [1.9, -1.9, 1.5], [.1, -3.2, 1.45], [.5, .75, 1.4], [-2.5, -2.9, 1.7], [2.9, -3.3, 1.9], [-1.6, .9, 1.9]];

const grid = (nx, nz, flip) => { const I = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; flip ? I.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx) : I.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); } return I; };
const geo = (n, I, ex = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const w = new Float32Array(n * 4); for (let i = 3; i < n * 4; i += 4) w[i] = 1; g.setAttribute('_w', new THREE.BufferAttribute(w, 4)); for (const k in ex) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * ex[k]), ex[k])); g.setIndex(I); return g; };
const upd = g => { for (const k in g.attributes) g.attributes[k].needsUpdate = true; };
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// pezzi uguali ripetuti: matrice da posizione, normale e tangente
const M4 = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const basis = (p, n, t, k = 1) => { const y = n.clone().normalize(), x = t.clone().addScaledVector(y, -t.dot(y)).normalize(), z = V(0, 0, 0).crossVectors(x, y); return new THREE.Matrix4().makeBasis(x.multiplyScalar(k), y.multiplyScalar(k), z.multiplyScalar(k)).setPosition(p); };

export class Craniotomy extends Region {
  setup() {
    this.silk = 1;
    this.hair = new THREE.Vector4(1, .55, .84, 0);
    this.B = [-9.5, 9, -9.5, 7]; this.win = [-7.6, 7.6, -8.2, 5.2]; this.frame = { x: -13, z: -11, w: 26, d: 22, k: 1.6 };
    this.pads = [[-11.2, -4.6, 5.2, 4.6, .35, 2.1], [7.2, -9.6, 5.4, 4.2, -.3, 5.3]];
    this.cuts = [new Cut({ x: 0, z: -1.4, dir: [0, 1], L: 4.2, W: 4.2, floor: -1, dip: 0, small: 1 })];   // incisione fittizia: qui il taglio e' curvo e lo disegna questo file
    this.rate = { pe: 1.5, gap: 2.2, lift: .95, rise: .55, tack: 1.4, coa: 2.6, wax: 2.2, film: 1.2, lama: 2, mark: 3, pomfo: 1.1, clot: 1.6, pal: .5, plug: 2, ox: 2, wi: 1.8, dust: 1.4, swell: .35, lac: 3 };
    for (let i = 0; i < PZ.length; i++) this.rate['c' + i] = 2.1;
    this.S = { f: 0, deep: 0, pe: 0, close: 0, gal: 0, holes: {}, kf: [0, 0, 0, 0] }; this.pul = 0;
  }
  anatomy() {
    const M = .6, y0 = -25;
    return {
      fig: Figure.get('epidurale'), y0, R: 62, Z: 92, table: [M, 27, -24, 92], band: .6, lift: .4, sag: .10, it: 70, core: (x, z) => 1.6 - Math.hypot((x - .2) / 6.0, (z + 1.4) / 5.4), win: [[-7.5, -7.8], [7.3, -7.9], [7.5, .2], [3.4, 5.4], [-7.4, 5.2]],
      // poggiatesta a ferro di cavallo
      over: [limb([[-9.6, y0 + 4, HO[2] + 4, 4.6], [0, y0 + 4, HO[2] - 7, 4.6], [9.6, y0 + 4, HO[2] + 4, 4.6]], 4)],
    };
  }
  skin0(x, z) { return dome(x, z); }
  get isOpen() { return !!(this.D?.('ed_lift') && !this.D('ed_back')); }
  poolY(k) { return lerp(inner(.1, -1.2) - 2.3, inner(.1, -1.2) + .05, k); }

  build() {
    // il pozzetto della cute sotto il lembo resta vuoto: la griglia comune si ferma a 1.1 cm dal taglio, il resto lo disegna un anello che segue il margine
    { const { nx, nz, S, x0, z0, on } = this.sk; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * S, z = z0 + j * S; if (inLoop(x, z) || segD(x, z, LOOP, 1) < 1.05) on[j * nx + i] = 0; } }
    this.su.uInc = { value: new THREE.Vector4(0, 0, 0, 0) }; const m = tissue('edcute', this.su, { ...DS, wet: .75, ccr: .2 }); this.skin.material = this.skinHm.material = m; for (const f of this.fixed || []) f.material = m;
    this.map_(); this.outline_(); this.scalp_(); this.bone_(); this.deep_(); this.hardware_(); this.towel_(); this.g.add(Head.prototype.sala_.call(this)); this.scalpUp_(); this.boneUp_(); this.deepUp_();
  }

  // --- mappa delle distanze (arterie, vene che le accompagnano, rima di frattura): cotta una volta sola, letta dall'osso e dalla dura
  map_() {
    const N = 512, D = new Uint8Array(N * N * 4), [x0, z0, L] = ER0, k = N / L, B = [new Float32Array(N * N).fill(1), new Float32Array(N * N).fill(1)];
    const put = (b, P, r0 = 0) => { for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], R = 1.02, i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R - x0) * k)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + R - x0) * k)), j0 = Math.max(0, Math.floor((Math.min(az, bz) - R - z0) * k)), j1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + R - z0) * k)), dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz || 1, off = typeof r0 === 'function' ? r0(i / P.length) : r0; for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const x = x0 + (q + .5) / k - ax, z = z0 + (j + .5) / k - az, t = clamp((x * dx + z * dz) / ll, 0, 1), d = Math.hypot(x - dx * t, z - dz * t) + off; if (d < b[j * N + q]) b[j * N + q] = Math.max(0, d); } } };
    // i rami periferici sono piu' sottili: la distanza parte da un valore piu' alto
    MMA.forEach((P, i) => put(B[0], P, i === 0 ? 0 : i < 3 ? t => .012 + .022 * t : t => .034 + .020 * t + .060 * ss(t, .55, 1))); put(B[1], FRA);
    for (let i = 0; i < N * N; i++) { D[i * 4] = B[0][i] * 255; D[i * 4 + 2] = B[1][i] * 255; D[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.uE = { uEd: { value: t }, uEr: { value: new THREE.Vector3(x0, z0, 1 / L) } };
  }

  // --- linea di sega: curva liscia fra i fori col craniotomo, tratti dritti fra i fori con la sega a filo
  outline_() {
    const H = HOLES, g = this.gigli, ids = g ? ['pte', 'fro', 'sup', 'inf'] : ['pte', 'sup', 'inf']; this.ids = ids; this.sides = ids.length;
    const P = g ? ids.map(i => H[i]) : [H.pte, [-3.2, -2.3], H.fro, [.4, -5.25], H.sup, [2.95, -1.5], H.inf, [-1.35, 1.2]];
    const c = []; if (g) P.forEach((a, i) => { const b = P[(i + 1) % P.length], n = 300; for (let k = 0; k < n; k++) c.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }); else c.push(...spline(P, true, 1200).slice(0, -1));
    const n = c.length, cum = [0]; for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + Math.hypot(c[i % n][0] - c[i - 1][0], c[i % n][1] - c[i - 1][1])); const L = this.oL = cum[n];
    const at = s => { s = ((s % L) + L) % L; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; cum[m] <= s ? a = m : b = m; } const t = (s - cum[a]) / (cum[a + 1] - cum[a] || 1), p = c[a], q = c[(a + 1) % n]; return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]; };
    const hs = this.hs = ids.map(k => { let b = 9e9, s = 0; c.forEach((p, i) => { const d = Math.hypot(p[0] - H[k][0], p[1] - H[k][1]); if (d < b) { b = d; s = cum[i]; } }); return s; }); hs[0] = 0;
    const S = []; hs.forEach((s0, i) => { const s1 = i + 1 < hs.length ? hs[i + 1] : L; for (let a = 0; a <= 76; a += 7.5) S.push([s0 + R1 * Math.sin(a * Math.PI / 180), i]); const a = s0 + R1 + .03, b = s1 - R1 - .03, m = Math.round((b - a) / .085); for (let k = 0; k <= m; k++) S.push([lerp(a, b, k / m), i]); for (let q = 75; q > 0; q -= 7.5) S.push([s1 - R1 * Math.sin(q * Math.PI / 180), i]); });
    this.O = S.map(([s, k]) => { const p = at(s), a = at(s - .12), b = at(s + .12), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); let nx = dz / l, nz = -dx / l; if (nx * (p[0] - C0[0]) + nz * (p[1] - C0[1]) < 0) { nx = -nx; nz = -nz; } const s0 = hs[k], s1 = k + 1 < hs.length ? hs[k + 1] : L; return { x: p[0], z: p[1], nx, nz, s, k, u: (s - s0) / (s1 - s0), Lk: s1 - s0, d0: s - s0, d1: s1 - s, j: .010 * Math.sin(s * 9) + .007 * Math.sin(s * 23 + 1) }; });
    this.oAt = at; this.cum = cum;
    this.arc = ids.map((id, k) => { const [cx, cz] = H[id], p = at(hs[k] - R1), q = at(hs[k] + R1), a0 = Math.atan2(p[1] - cz, p[0] - cx), ao = Math.atan2(cz - C0[1], cx - C0[0]); let d = Math.atan2(q[1] - cz, q[0] - cx) - a0; while (d < 0) d += TAU; const m = Math.cos(a0 + d / 2 - ao) > 0; return { cx, cz, a0, out: m ? d : d - TAU, in: m ? d - TAU : d, ao }; });
  }
  // semilarghezza del varco nel punto i alla profondita' relativa q: mezzo taglio, oppure il cerchio del foro
  half_(o, q) {
    const S = this.S, n = this.sides, hand = this.gigli; let h = 0; const m = ss((S.kf[o.k] - o.u) * o.Lk, 0, .22); if (m > 0) h = (hand ? .055 : .10) * m;
    for (const [d, k] of [[o.d0, o.k], [o.d1, (o.k + 1) % n]]) { const p = S.holes[this.ids[k]] || 0; if (p < .01) continue; const R = hand ? Math.max(.12, Math.min(R1, p * R1 * 1.5)) * lerp(1, .74, q) : (p < .16 ? lerp(.3, .55, p / .16) : R1) * (q > .70 ? .80 : 1); if (d < R) h = Math.max(h, Math.sqrt(R * R - d * d)); }
    return h;
  }

  // punto del margine osseo a profondita' relativa q, lato esterno (1) o dell'opercolo (-1), quando il taglio passa per fori agli angoli; null fuori dal foro
  corner_(o, q, out) {
    if (!this.arc) return null; const n = this.sides; let best = null;
    for (const [d, k] of [[o.d0, o.k], [-o.d1, (o.k + 1) % n]]) { const p = this.S.holes[this.ids[k]] || 0; if (p < .01) continue; const R = this.gigli ? Math.max(.12, Math.min(R1, p * R1 * 1.5)) * lerp(1, .74, q) : (p < .16 ? lerp(.3, .55, p / .16) : R1) * (q > .70 ? .80 : 1); if (Math.abs(d) >= R) continue; const c = this.arc[k], w = (Math.asin(d / R) + Math.PI / 2) / Math.PI, a = c.a0 + w * (out > 0 ? c.out : c.in); best = [c.cx + Math.cos(a) * R, c.cz + Math.sin(a) * R, Math.cos(a), Math.sin(a)]; }
    return best;
  }

  // --- osso: due maglie polari che si toccano lungo la linea di sega. vL = profondita' riportata a .72 (spessore pieno)
  bone_() {
    const n = this.nO = this.O.length, JA = this.JA = []; for (let i = 0; i < 20; i++) JA.push(['o', i / 19]); for (let i = 0; i <= 8; i++) JA.push(['w', i / 8]); for (let i = 1; i <= 5; i++) JA.push(['u', i / 5]);
    const JB = this.JB = []; for (let i = 0; i < 22; i++) JB.push(['o', Math.sqrt(i / 21)]); for (let i = 0; i <= 8; i++) JB.push(['w', i / 8]); for (let i = 1; i <= 16; i++) JB.push(['u', i / 16]);
    const ring = (J, flip) => { const I = []; for (let j = 0; j < J.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; flip ? I.push(a, b, a + n, b, b + n, a + n) : I.push(a, a + n, b, b, a + n, b + n); } return geo(n * J.length, I, { aL: 1 }); };
    this.uB = { uTav: { value: new THREE.Vector2(.22, .50) }, ...this.uE }; const mat = tissue('edosso', this.uB, { ...DS, ccr: .22, wet: .7 });
    for (const k of ['osso', 'opercolo']) if (this.o[k]) { this.g.remove(this.o[k]); this.o[k].geometry.dispose(); this.solid.delete(this.o[k]); }
    this.add('osso', new THREE.Mesh(ring(JA, 0), mat)); this.add('opercolo', new THREE.Mesh(ring(JB, 1), mat));
    // confine esterno dell'osso scoperto: lungo lo stesso raggio, appena oltre il margine della cute
    this.rim = this.O.map(o => { const dx = o.x - C0[0], dz = o.z - C0[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l; let t = l; while (t < 14 && inLoop(C0[0] + ux * t, C0[1] + uz * t)) t += .06; { const e = .75 + .9 * ss(C0[1] + uz * t, .6, 2.6); return [C0[0] + ux * (t + e), C0[1] + uz * (t + e), e]; } });
    if (this.arc) { const D = .50, n = this.sides, ang = (x, z) => Math.atan2(z - C0[1], x - C0[0]), un = (a, b) => { while (a - b > Math.PI) a -= TAU; while (a - b < -Math.PI) a += TAU; return a; }, sg = Math.sign(un(this.arc[1].ao, this.arc[0].ao) - this.arc[0].ao); this.rim = this.O.map(o => { const k1 = (o.k + 1) % n, a0 = this.arc[o.k].ao, a1 = un(this.arc[k1].ao, a0), L = o.Lk; let a; if (o.d0 < R1) a = a0 + sg * D * Math.asin(o.d0 / R1) / (Math.PI / 2); else if (o.d1 < R1) a = a1 - sg * D * Math.asin(o.d1 / R1) / (Math.PI / 2); else a = lerp(a0 + sg * D, a1 - sg * D, (o.d0 - R1) / (L - 2 * R1)); const ux = Math.cos(a), uz = Math.sin(a); let t = Math.hypot(o.x - C0[0], o.z - C0[1]) * .5; while (t < 14 && inLoop(C0[0] + ux * t, C0[1] + uz * t)) t += .06; { const e = .75 + .9 * ss(C0[1] + uz * t, .6, 2.6); return [C0[0] + ux * (t + e), C0[1] + uz * (t + e), e]; } }); void ang; }
    this.rimH = this.rim.map(([x, z]) => { const a = C0[0] + (x - C0[0]) * .86, b = C0[1] + (z - C0[1]) * .86, d = L => L.reduce((m, p) => Math.min(m, Math.hypot(p[0] - a, p[1] - b)), 99); return ss(d(INC) - d(HINGE), -.4, 1.2); });
    if (!this.pits) {
      // fondo dei fori finche' la punta non e' passata
      this.pits = {}; for (const k in HOLES) { const NA = 44, NR = 10, I = []; for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + (i + 1) % NA; I.push(a, b, a + NA, b, b + NA, a + NA); } this.pits[k] = this.add('pit_' + k, new THREE.Mesh(geo(NA * NR, I, { aL: 1 }), mat)); this.pits[k].userData = { NA, NR }; }
      const N = 620, c = this.chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .55, clearcoat: .35 }), N); c.frustumCulled = false; c.castShadow = c.receiveShadow = true; this.g.add(c);
    }
    this.chips_(); this.bd = 1;
  }
  chips_() {
    const r = rnd(911), c = this.chips, N = c.instanceMatrix.count, o = new THREE.Object3D(), n = this.ids.length; this.chipP = [];
    for (let i = 0; i < N; i++) { const hole = i < n * 90, k = hole ? i % n : 0; let x, z, key; if (hole) { const a = r() * TAU, q = .74 + Math.pow(r(), 1.7) * .50; x = HOLES[this.ids[k]][0] + Math.cos(a) * q; z = HOLES[this.ids[k]][1] + Math.sin(a) * q; key = [this.ids[k], r()]; } else { const O = this.O[(r() * this.nO) | 0], q = (r() < .5 ? -1 : 1) * (.11 + Math.pow(r(), 1.8) * .34); x = O.x + O.nx * q; z = O.z + O.nz * q; key = [O.k, O.u]; }
      const s = (hole ? .012 : .009) + r() * r() * (hole ? .040 : .024); o.position.set(x, outer(x, z) + s * .5 + r() * .04, z); o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.set(s * 1.7, s * .6, s); o.updateMatrix(); this.chipP.push([key, o.matrix.clone()]); c.setColorAt(i, new THREE.Color(.80, .68, .50).lerp(new THREE.Color(.50, .13, .085), clamp(.35 * (.3 + r()), 0, 1))); }
    if (c.instanceColor) c.instanceColor.needsUpdate = true; this.chipUp_();
  }
  chipUp_() { const S = this.S, c = this.chips, d = this.v.dust ?? 1; let n = 0; this.chipP.forEach(([[k, u], m], i) => { const on = typeof k === 'string' ? (S.holes[k] || 0) > u * .9 + .05 : S.kf[k] > u; const q = on && ((i * .618) % 1) < d; c.setMatrixAt(i, q ? m : ZERO); n += q; }); c.visible = n > 0 && this.o.osso.visible; c.instanceMatrix.needsUpdate = true; }
  boneUp_() {
    const n = this.nO, wax = this.v.wax || 0, hand = this.gigli, bev = hand ? .30 : .07, N = this._nv ??= V(0, 0, 0);
    const nor = (x, z) => { const e = .05, gx = outer(x + e, z) - outer(x - e, z), gz = outer(x, z + e) - outer(x, z - e), l = Math.hypot(gx, 2 * e, gz); return N.set(-gx / l, 2 * e / l, -gz / l); };
    for (const [name, J, out] of [['osso', this.JA, 1], ['opercolo', this.JB, -1]]) {
      const g = this.o[name].geometry, P = g.attributes.position.array, W = g.attributes._w.array, L = g.attributes.aL.array, T = []; const nr = J.findIndex(j => j[0] === 'w');
      for (let j = 0; j < J.length; j++) { const [t, q] = J[j]; for (let i = 0; i < n; i++) {
        const o = this.O[i], E = d => { const A = this.corner_(o, d, out); if (A) return A; const h = this.half_(o, d), b = h > 0 ? bev * d * thick(o.x, o.z) : 0, k = h > .001 ? out * h + o.j * Math.min(1, h * 12) - b : 0; return [o.x + o.nx * k, o.z + o.nz * k]; }; let x, z, d = 0, dl = -9;
        if (t === 'o') { const e = E(0); if (out > 0) { const R = this.rim[i], k = Math.pow(1 - q, 1.5); dl = R[2] - (1 - k) * Math.hypot(R[0] - e[0], R[1] - e[1]); x = lerp(e[0], R[0], k); z = lerp(e[1], R[1], k); } else { x = lerp(C0[0], e[0], q); z = lerp(C0[1], e[1], q); } }
        else if (t === 'w') { [x, z] = E(q); d = q; } else { const e = E(1); d = 1; if (out > 0) { x = e[0] + (e[2] ?? o.nx) * q * 1.1; z = e[1] + (e[3] ?? o.nz) * q * 1.1; } else { x = lerp(e[0], C0[0], q); z = lerp(e[1], C0[1], q); } }
        const a = j * n + i, th = thick(x, z); P[a * 3] = x; P[a * 3 + 1] = outer(x, z) - d * th - (t === 'w' && q > 0 && q < 1 ? 0 : 0); P[a * 3 + 2] = z; L[a] = d * .72; W[a * 4] = out < 0 ? clamp(clotT(x, z) * 1.5, 0, 1) : clamp(clotT(x, z) * 1.2, 0, 1); W[a * 4 + 1] = 1; W[a * 4 + 2] = out > 0 ? wax * ss(d, .10, .26) * (1 - ss(d, .80, .95)) * clamp(.72 + .4 * Math.sin(o.s * 3.1) + .25 * Math.sin(o.s * 7.7), 0, 1) : 0; W[a * 4 + 3] = t === 'o' ? (out > 0 ? 1 - .4 * lerp(.62 * ss(dl, -1.2, .5), ss(dl, -2.5, .3), this.rimH[i]) : 1) : t === 'w' ? lerp(1, out > 0 ? .62 : .8, q) : .8;
      } }
      g.computeVertexNormals(); const A = g.attributes.normal.array; for (let i = 0; i < n * (nr + 0); i++) { const q = nor(P[i * 3], P[i * 3 + 2]); A[i * 3] = q.x; A[i * 3 + 1] = q.y; A[i * 3 + 2] = q.z; } upd(g); void T;
    }
    this.pitUp_(); this.gd = 1;
  }
  // profondita' scavata dalla punta alla distanza r dal centro, per il foro k
  prof_(r, p, T) { if (this.gigli) return clamp(p * T - .62 * r * (T / .5), 0, T); return r < .55 ? clamp(p * T - .01, 0, T * .97) : r < R1 ? clamp(p * T - T * .28, 0, T * .74) : 0; }
  pitUp_() {
    for (const k in HOLES) { const m = this.pits[k], p = this.S.holes[k] || 0, on = this.ids.includes(k) && p > .005 && p < .995 && this.o.osso.visible; if (m.visible !== on) { m.visible = on; this.gd = 1; } if (!on) continue; const { NA, NR } = m.userData, g = m.geometry, P = g.attributes.position.array, L = g.attributes.aL.array, W = g.attributes._w.array, [cx, cz] = HOLES[k];
      const R = this.gigli ? Math.max(.12, Math.min(R1, p * R1 * 1.5)) + .01 : p < .16 ? lerp(.3, .55, p / .16) + .01 : R1 + .01; for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const r = R * j / (NR - 1), a = i / NA * TAU, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, T = thick(x, z), d = this.prof_(Math.min(r, R - .012), p, T), q = j * NA + i; P[q * 3] = x; P[q * 3 + 1] = outer(x, z) - d + .004 * Math.sin(r * 60 + a * 3); P[q * 3 + 2] = z; L[q] = d / T * .72; W[q * 4] = T - d; W[q * 4 + 1] = 1; W[q * 4 + 3] = lerp(1, .72, d / T); } g.computeVertexNormals(); upd(g); }
  }

  // --- cuoio capelluto: anello fisso attorno al taglio, parete esterna, fondo della fessura, lembo (cute, faccia profonda, margine a strati)
  scalp_() {
    const QA = this.QA = [0, .04, .10, .20, .36, .60, .95, 1.35, 1.75], NT = this.NT = 46, mat = this.skin.material, nh = LOOP.length;
    { const I = [], n = QA.length; for (let i = 0; i < nh; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = ((i + 1) % nh) * n + j; I.push(a, a + 1, b, a + 1, b + 1, b); } this.add('anello', new THREE.Mesh(geo(nh * n, I), mat)); }
    this.LN = LOOP.map((p, i) => { if (i < NS) return INN[i]; const a = LOOP[(i + nh - 2) % nh], b = LOOP[(i + 2) % nh], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); let n = [-dz / l, dx / l]; const q = [p[0] + n[0] * .2, p[1] + n[1] * .2]; if (inLoop(...q)) n = [-n[0], -n[1]]; return n; });
    // normali lisciate nelle curve strette, perche' l'anello non si pieghi su se stesso
    for (let k = 0; k < 10; k++) this.LN = this.LN.map((_, i) => { const a = this.LN[(i + nh - 1) % nh], b = this.LN[i], c = this.LN[(i + 1) % nh], x = a[0] + b[0] * 2 + c[0], z = a[1] + b[1] * 2 + c[1], l = Math.hypot(x, z); return [x / l, z / l]; });
    const wall = tissue('parete', { uFib: { value: V(.25, .05, 1) } }, { ...DS, ccr: .17, wet: .85 }), wallR = tissue('parete', { uFib: { value: V(.25, .05, 1) }, uTent: { value: 0 } }, { ...DS, ccr: .17, wet: .85, rest: true });
    this.LW = []; for (const [a, b, n] of [[.80, 1.08, 4], [1.28, 2.26, 7], [2.44, 2.62, 3], [2.95, 3.35, 6]]) for (let i = 0; i < n; i++) this.LW.push([lerp(a, b, i / (n - 1)), a, i / (n - 1)]); const nw = this.LW.length;
    this.add('parete', new THREE.Mesh(geo(NS * nw, grid(nw, NS), { aL: 1 }), wall)); this.add('fessura', new THREE.Mesh(geo(NS * 6, grid(6, NS), { aL: 1 }), wall));
    const fm = tissue('edcute', { ...this.su, uTent: { value: 0 } }, { ...DS, wet: .75, ccr: .2, rest: true }); this.add('lembo', new THREE.Mesh(geo(NS * NT, grid(NT, NS, 1), { aR: 3, aRn: 3 }), fm)); this.add('sotto', new THREE.Mesh(geo(NS * NT, grid(NT, NS), { aR: 3, aRn: 3 }), tissue('edlembo', { uTent: { value: 0 } }, { ...DS, ccr: .16, wet: .95, rest: true }))); this.add('margine', new THREE.Mesh(geo(NS * nw, grid(nw, NS, 1), { aL: 1, aR: 3, aRn: 3 }), wallR));
    for (const k of ['anello', 'parete', 'fessura', 'lembo', 'sotto', 'margine']) this.o[k].visible = true;
    // clip di Raney: pinzetta di plastica a C a cavallo del margine
    { const s = new THREE.Shape(), P = [[-.16, .40], [-.06, .47], [.16, .47], [.62, .30], [.66, .22], [.60, .17], [.18, .30], [.05, .28], [.02, .16], [.02, -.18], [.05, -.30], [.18, -.33], [.58, -.24], [.64, -.30], [.60, -.38], [.16, -.50], [-.06, -.50], [-.16, -.42]]; new THREE.SplineCurve([...P, P[0]].map(p => new THREE.Vector2(...p))).getPoints(72).forEach((p, i) => i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .74, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, steps: 1 }); g.translate(0, 0, -.37); g.scale(.92, 1.12, 1);
      const mt = new THREE.MeshPhysicalMaterial({ color: 0x3f8fc4, roughness: .36, clearcoat: .55 }); this.nC = 23; this.clips = ['clipA', 'clipB'].map(k => { const m = new THREE.InstancedMesh(g, mt, this.nC); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.g.add(m); void k; return m; }); }
    // graffette cutanee
    { const g = pipe([[-.26, -.10, 0], [-.27, .03, 0], [-.22, .065, 0], [0, .075, 0], [.22, .065, 0], [.27, .03, 0], [.26, -.10, 0]], .026, MAT.fieldSteel, 26, 7).geometry; this.nG = Math.floor(INL / .62); this.staples = new THREE.InstancedMesh(g, MAT.bareSteel, this.nG); this.staples.frustumCulled = false; this.staples.castShadow = true; this.g.add(this.staples); }
    // posizione e normale del lembo a riposo
    const A = this.o.lembo.geometry, B = this.o.sotto.geometry; this.rl = new Float32Array(NS); this.col = []; const e = .05;
    for (let i = 0; i < NS; i++) { const h = HINGE[i], k = INC[i], dx = k[0] - h[0], dz = k[1] - h[1], l = this.rl[i] = Math.hypot(dx, dz); this.col.push(l > .01 ? [dx / l, dz / l] : [HN[0], HN[1]]); for (let j = 0; j < NT; j++) { const t = this.tt(j), x = h[0] + dx * t, z = h[1] + dz * t, q = (i * NT + j), gx = dome(x + e, z) - dome(x - e, z), gz = dome(x, z + e) - dome(x, z - e), n = Math.hypot(gx, 2 * e, gz), th = soft(x, z); for (const g of [A, B]) { g.attributes.aR.array.set([x, dome(x, z) - (g === B ? th : 0), z], q * 3); g.attributes.aRn.array.set([-gx / n, 2 * e / n, -gz / n], q * 3); } A.attributes._w.array.set([(1 - t) * l, i / (NS - 1), 1, 1], q * 4); B.attributes._w.array.set([musc(x, z), 0, 0, 1], q * 4); } }
    { const g = this.o.margine.geometry; for (let i = 0; i < NS; i++) for (let j = 0; j < nw; j++) { const q = i * nw + j, [x, z] = INC[i]; g.attributes.aR.array.set([x, dome(x, z) - this.wd(j, x, z), z], q * 3); g.attributes.aRn.array.set([INN[i][0], .15, INN[i][1]], q * 3); g.attributes.aL.array[q] = this.LW[j][0]; g.attributes._w.array[q * 4 + 3] = lerp(1, .7, j / nw); } const h = this.o.parete.geometry; for (let i = 0; i < NS; i++) for (let j = 0; j < nw; j++) { h.attributes.aL.array[i * nw + j] = this.LW[j][0]; h.attributes._w.array[(i * nw + j) * 4 + 3] = lerp(1, .55, j / nw); } const f = this.o.fessura.geometry; for (let q = 0; q < NS * 6; q++) { f.attributes.aL.array[q] = 3.9; f.attributes._w.array[q * 4 + 3] = .62; } }
  }
  tt(j) { return j / (this.NT - 1); }
  // profondita' dello strato j della parete nel punto (x, z): derma .17, grasso e galea fino a .80, poi muscolo
  wd(j, x, z) { const [, a, k] = this.LW[j], m = musc(x, z); return a < 1 ? .17 * k : a < 2 ? .18 + .50 * k : a < 2.5 ? .69 + .11 * k : SCALP + .01 + Math.max(.02, m - .01) * k; }
  // quota sotto il lembo ribaltato: cute del viso o telo
  sotto_(x, z) { return Math.max(this.skinY(x, z), this.inside(x, z) > .3 ? -99 : this.body.cloth(x, z) + .30); }
  scalpUp_() {
    const S = this.S, v = this.v, { f, deep, close } = S, pe = S.pe, L = INL, sm = (a, b) => ss((a - b) * L, 0, 1.0), ends = i => ss(i / (NS - 1) * L, 0, 1.3) * ss((1 - i / (NS - 1)) * L, 0, 1.3), nw = this.LW.length, QA = this.QA, nq = QA.length, nh = LOOP.length, NT = this.NT, gal = S.gal;
    // apertura di ogni punto del taglio: la cute si ritrae da sola, poi di piu' quando il lembo e' staccato
    const op = new Float32Array(NS), dp = new Float32Array(NS); for (let i = 0; i < NS; i++) { const s = i / (NS - 1), o = sm(f, s) * (1 - sm(gal * 1.02, s) * .96) * (1 - sm(close * 1.02, s)); op[i] = o * ends(i) * (1 + .10 * Math.sin(s * 31) + .07 * Math.sin(s * 67)); dp[i] = sm(deep, s); } this.op = op;
    const go = i => op[i] * (.15 + .05 * dp[i] + .36 * ss(pe, .1, .9)), gi = i => op[i] * (.14 + .05 * dp[i]);
    { const g = this.o.anello.geometry, P = g.attributes.position.array, W = g.attributes._w.array; for (let i = 0; i < nh; i++) { const c = i < NS, [x0, z0] = LOOP[i], [nx, nz] = this.LN[i], G = c ? go(i) : 0, up = c ? op[i] * (.05 + .16 * ss(pe, 0, 1)) : 0, dg = c ? 0 : .22 * ss(pe, .75, 1) * Math.sin(Math.PI * clamp((i - NS) / (nh - NS), 0, 1)); for (let j = 0; j < nq; j++) { const a = i * nq + j, q = QA[j], r = lerp(G + q * (1 - G / 1.75), q, q / 1.75), x = x0 + nx * r, z = z0 + nz * r; P[a * 3] = x; P[a * 3 + 1] = this.skinY(x, z) + this.bump(x, z) + up * (q < .05 ? .55 : Math.exp(-q * q / .25)) + dg * Math.exp(-q * q / .5) + .004 * (1 - ss(q, 1.2, 1.7)); P[a * 3 + 2] = z; W[a * 4] = q; W[a * 4 + 1] = c ? i / (NS - 1) : 0; W[a * 4 + 2] = c ? 1 : 0; } } g.computeVertexNormals(); upd(g); }
    { const g = this.o.parete.geometry, P = g.attributes.position.array, R = this.o.anello.geometry.attributes.position.array; for (let i = 0; i < NS; i++) { const [x0, z0] = INC[i], [nx, nz] = this.LN[i], G = go(i), yt = R[i * nq * 3 + 1], T = soft(x0, z0); for (let j = 0; j < nw; j++) { const d = this.wd(j, x0, z0), k = d / T, r = G + op[i] * (.02 * Math.sin(k * 9 + i * .3) - .10 * k * ss(pe, 0, 1) + .05 * Math.sin(k * 3.1)), a = i * nw + j, x = x0 + nx * r, z = z0 + nz * r, w = Math.min(1, G * 20); P[a * 3] = x; P[a * 3 + 1] = lerp(yt - d, lerp(yt, outer(x, z) - .03, k), ss(pe, 0, .6)) - .015 * (1 - w); P[a * 3 + 2] = z; } } g.computeVertexNormals(); upd(g); this.o.parete.visible = f > 0; }
    { const g = this.o.fessura.geometry, P = g.attributes.position.array; for (let i = 0; i < NS; i++) { const [x0, z0] = INC[i], [nx, nz] = this.LN[i], a0 = -gi(i) - .03, a1 = go(i) + .03, y = lerp(dome(x0, z0) - .62 * op[i] - .05, outer(x0, z0) - .12, dp[i]); for (let j = 0; j < 6; j++) { const r = lerp(a0, a1, j / 5), q = i * 6 + j; P[q * 3] = x0 + nx * r; P[q * 3 + 1] = y + .03 * Math.sin(i * .7 + j * 2) * op[i]; P[q * 3 + 2] = z0 + nz * r; } } g.computeVertexNormals(); upd(g); this.o.fessura.visible = f > 0 && deep < 1 && pe < .02; }
    // lembo: ogni colonna va dalla cerniera al taglio; si stacca dal margine verso la cerniera e si arrotola su se stessa
    const A = this.o.lembo.geometry, B = this.o.sotto.geometry, P = A.attributes.position.array, Q = B.attributes.position.array, R = A.attributes.aR.array, NA = A.attributes.normal.array, rc = .74, TE = 3.30, Y = new Float32Array(NT), X = new Float32Array(NT), bl = .10 * Math.sin(pe * 3.1);
    const ry = (i, j) => R[(i * NT + j) * 3 + 1];
    for (let i = 0; i < NS; i++) {
      const l = this.rl[i], [cx, cz] = this.col[i], [hx, hz] = HINGE[i], G = gi(i), q0 = l * (1 - pe) + (pe > 0 ? 0 : 1), dq = l / (NT - 1), cn = Math.max(.25, cx * HN[0] + cz * HN[1]), ct = cx * HT[0] + cz * HT[1], cl = Math.abs(cx * INN[i][0] + cz * INN[i][1]), sh = clamp((l - G / Math.max(.45, cl)) / (l || 1), .2, 1);
      let x = 0, y = ry(i, 0), th = 0, st = 0; const fx = hx, fz = hz;
      for (let j = 0; j < NT; j++) { const q = j * dq; if (q <= q0 || l < .05) { x = q * sh; y = ry(i, j) + this.bump(hx + cx * x, hz + cz * x); } else { if (!st) { st = 1; const k = Math.max(1, j); th = Math.atan2(ry(i, k) - ry(i, k - 1), dq * cn); } const r = rc * (1 + .12 * Math.sin(i * .11)), te = Math.min(TE, .6 + (l - q0) * cn / rc * .9); th = Math.min(te, th + dq * cn / r); x += Math.cos(th) * dq * sh; y += Math.sin(th) * dq * cn * sh; const tq = q * sh * ct, wx = fx + HN[0] * cn * x + HT[0] * tq, wz = fz + HN[1] * cn * x + HT[1] * tq; if (th > 1.9) y = Math.max(y, this.sotto_(wx, wz) + .16 + bl); } X[j] = x; Y[j] = y; }
      // ondulazione morbida del lembo appoggiato
      for (let j = 0; j < NT; j++) { const a = (i * NT + j) * 3, j0 = Math.max(0, j - 1), j1 = Math.min(NT - 1, j + 1), tx = (X[j1] - X[j0]) * cn, ty = Y[j1] - Y[j0], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl, tq = j * dq * sh * ct, wx = hx + HN[0] * cn * X[j] + HT[0] * tq, wz = hz + HN[1] * cn * X[j] + HT[1] * tq, T = soft(R[a], R[a + 2]) - .012, lf = ss(pe * l - (l - j * dq), .2, 2), w = lf * (.10 * Math.sin(wx * 1.1 + wz * .7) + .07 * Math.sin(wz * 2.1 - wx)) * (1 - .5 * bl); P[a] = wx; P[a + 1] = Y[j] + w; P[a + 2] = wz; const Tk = l < .05 ? .02 : T * lerp(1, .92, lf); const dx = lerp(cx, HN[0], lf), dz = lerp(cz, HN[1], lf); Q[a] = wx - nx * dx * Tk; Q[a + 1] = Y[j] + w - ny * Tk; Q[a + 2] = wz - nx * dz * Tk; }
    }
    A.computeVertexNormals(); B.computeVertexNormals(); void NA; upd(A); upd(B);
    { const g = this.o.margine.geometry, E = g.attributes.position.array; for (let i = 0; i < NS; i++) { const a = (i * NT + NT - 1) * 3, [x0, z0] = INC[i], T = soft(x0, z0), [nx, nz] = this.LN[i], lf = ss(pe, 0, .2); for (let j = 0; j < nw; j++) { const k = this.wd(j, x0, z0) / T, q = (i * nw + j) * 3, b = op[i] * (.045 * Math.sin(k * 3.1) + .018 * Math.sin(k * 11 + i * .4)); E[q] = lerp(P[a], Q[a], k) + nx * b * (1 - lf); E[q + 1] = lerp(P[a + 1], Q[a + 1], k) + b * .4 * lf; E[q + 2] = lerp(P[a + 2], Q[a + 2], k) + nz * b * (1 - lf); } } g.computeVertexNormals(); upd(g); this.o.margine.visible = f > 0; }
    this.su.uInc.value.set(f * 1.04 - .02, Math.max(close, 0) * 1.04 - .02, this.v.mark || 0, 1); this.clipUp_(); this.gd = 1;
  }
  clipUp_() {
    const S = this.S, n = this.nC, P = this.o.lembo.geometry.attributes.position.array, Q = this.o.sotto.geometry.attributes.position.array, NT = this.NT, R = this.o.anello.geometry.attributes.position.array, nq = this.QA.length, on = this.clipN ?? 0, off = this.clipOff ?? 0; let any = 0;
    for (let k = 0; k < n; k++) { const s = (k + .75) / (n + .5), i = Math.round(s * (NS - 1)), v = s < on && s > off && this.op[i] > .3; any += v; if (!v) { this.clips[0].setMatrixAt(k, ZERO); this.clips[1].setMatrixAt(k, ZERO); continue; }
      const t = V(INC[i + 1][0] - INC[i - 1][0], 0, INC[i + 1][1] - INC[i - 1][1]), a = V(R[i * nq * 3], R[i * nq * 3 + 1], R[i * nq * 3 + 2]), [nx, nz] = this.LN[i], jt = .10 * Math.sin(k * 7.3);
      // lato esterno: la C abbraccia il margine, apertura verso fuori
      this.clips[0].setMatrixAt(k, this.cm_(a.clone().add(V(-nx * .03, -.30, -nz * .03)), V(nx, .10, nz), V(0, 1, 0), jt));
      const e = (i * NT + NT - 1) * 3, e1 = (i * NT + NT - 4) * 3, p = V(P[e], P[e + 1], P[e + 2]), q = V(Q[e], Q[e + 1], Q[e + 2]), inw = V(P[e1] - P[e], P[e1 + 1] - P[e + 1], P[e1 + 2] - P[e + 2]).normalize(), up = p.clone().sub(q).normalize(); this.clips[1].setMatrixAt(k, this.cm_(p.clone().addScaledVector(up, -.30).addScaledVector(inw, -.03), inw, up, -jt)); if (S.pe > .35) { if (k < 2 || k > n - 2) this.clips[1].setMatrixAt(k, ZERO); if (k > n - 2) this.clips[0].setMatrixAt(k, ZERO); } void t; }
    for (const c of this.clips) { c.visible = any > 0; c.instanceMatrix.needsUpdate = true; }
    const g = this.staples, cl = S.close; let sg = 0; for (let k = 0; k < this.nG; k++) { const s = (k + .5) / this.nG, i = clamp(Math.round(s * (NS - 1)), 1, NS - 2), v = s < cl; if (!v) { g.setMatrixAt(k, ZERO); continue; } sg++; const [x, z] = INC[i], [nx, nz] = this.LN[i], e = .1, gx = (dome(x + e, z) - dome(x - e, z)) / (2 * e), gz = (dome(x, z + e) - dome(x, z - e)) / (2 * e); g.setMatrixAt(k, basis(V(x, this.skinY(x, z) + .012, z), V(-gx, 1, -gz), V(nx + .1 * Math.sin(k * 5), 0, nz + .1 * Math.cos(k * 3)))); } g.visible = sg > 0; g.instanceMatrix.needsUpdate = true;
  }
  cm_(p, x, y, j) { x = x.clone().normalize(); y = y.clone().addScaledVector(x, -y.dot(x)).normalize(); const z = V(0, 0, 0).crossVectors(x, y); x.addScaledVector(z, j).normalize(); z.crossVectors(x, y); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(p); }
  // rigonfiamento dell'anestetico lungo la linea
  bump(x, z) { const k = this.v?.pomfo || 0; if (k < .01) return 0; const d = segD(x, z, INC); return d > 1.6 ? 0 : .09 * k * Math.exp(-d * d / .5); }

  // --- sotto l'osso: coagulo a pezzi, dura che risale, pavimento della fossa media con il forame spinoso
  deep_() {
    const G = (x0, x1, z0, z1, S) => { const nx = Math.round((x1 - x0) / S) + 1, nz = Math.round((z1 - z0) / S) + 1; return Object.assign(geo(nx * nz, grid(nx, nz)), { userData: { x0, z0, S, nx, nz } }); };
    this.uD = { uCoa: { value: 0 }, uPal: { value: 1 }, uTear: { value: new THREE.Vector4(TEAR[0], TEAR[1], 1.0, 1) }, uLac: { value: new THREE.Vector3(1.9, -3.35, 0) }, ...this.uE };
    this.add('dura', new THREE.Mesh(G(-6, 6.2, -8, 4.4, .145), tissue('eddura', this.uD, { ...DS, ccr: .14, wet: 1 }))); this.add('coagulo', new THREE.Mesh(G(-4.5, 4.7, -5, 3, .115), tissue('edclot', {}, { ...DS, ccr: .09, wet: 1 })));
    const c = new Float32Array(this.o.dura.geometry.attributes.position.count), d = new Float32Array(c.length), { x0, z0, S, nx } = this.o.dura.geometry.userData; for (let i = 0; i < c.length; i++) { const x = x0 + i % nx * S, z = z0 + (i / nx | 0) * S; c[i] = clotT(x, z); d[i] = inner(x, z); } this.dz = { c, d };
    // osso sotto il margine inferiore: dalla squama al pavimento della fossa, con il forame spinoso e il moncone dell'arteria
    { const NU = 40, NV = 22, g = geo(NU * NV, grid(NU, NV), { aL: 1 }), P = g.attributes.position.array, L = g.attributes.aL.array, W = g.attributes._w.array; for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const x = lerp(-3.2, 3.4, i / (NU - 1)), q = j / (NV - 1), z = lerp(1.6, 3.9, Math.pow(q, .75)), y = inner(x, 1.7) - .16 - 1.9 * Math.pow(q, 1.5) - .12 * Math.sin(x * 1.7) * q, a = j * NU + i; P[a * 3] = x; P[a * 3 + 1] = y; P[a * 3 + 2] = z; L[a] = .72; W[a * 4] = .25; W[a * 4 + 1] = 0; W[a * 4 + 3] = lerp(.8, .55, q); } g.computeVertexNormals(); this.add('fossa', new THREE.Mesh(g, this.o.osso.material)); this.fy = (x, z) => { const q = Math.pow(clamp((z - 1.6) / 2.3, 0, 1), 1 / .75); return inner(x, 1.7) - .16 - 1.9 * Math.pow(q, 1.5) - .12 * Math.sin(x * 1.7) * q; };
      const nero = new THREE.MeshPhysicalMaterial({ color: 0x160302, roughness: .5 }), art = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.50, .085, .06), roughness: .35, clearcoat: .8 }), F = V(FOR[0], this.fy(...FOR), FOR[1]), t = new THREE.Mesh(new THREE.CircleGeometry(.125, 24), nero); t.scale.set(1, .84, 1); const e = .05, n = V(0, 1, -(this.fy(FOR[0], FOR[1] + e) - this.fy(FOR[0], FOR[1] - e)) / (2 * e)).normalize(); t.quaternion.setFromUnitVectors(V(0, 0, 1), n); t.position.copy(F).addScaledVector(n, .012); this.forN = n; this.forP = F.clone().addScaledVector(n, .02);
      this.add('forame', this.group(t, pipe([F.clone().addScaledVector(n, -.1), F.clone().addScaledVector(n, .10), F.clone().addScaledVector(n, .22).add(V(-.02, .10, -.16)), V(.40, this.fy(.4, 2.6) + .16, 2.6), V(.34, this.fy(.34, 2.1) + .12, 2.1)], .075, art, 30, 10)), 'none');
      const ce = new THREE.SphereGeometry(.21, 22, 16), q = ce.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i); q.setXYZ(i, x * (1 + .12 * Math.sin(z * 31)), y * .55 * (1 + .2 * Math.sin(x * 27 + z * 13)), z * (1 + .1 * Math.sin(x * 23))); } ce.computeVertexNormals(); const m = this.add('ceraF', new THREE.Mesh(ce, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.74, .59, .36), roughness: .5, clearcoat: .25 })), 'none'); m.position.copy(this.forP); m.quaternion.setFromUnitVectors(V(0, 1, 0), n); }
    // spatola malleabile tenuta dall'assistente: preme la dura sotto il margine basso ed esce verso la fronte
    { const H = 60, W = 9, g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < H - 1; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j; I.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(H * W * 3), 3)); g.setIndex(I); g.userData = { H, W }; this.add('spatF', new THREE.Mesh(g, Object.assign(MAT.steel.clone(), { side: THREE.DoubleSide, roughness: .26 })), 'none'); }
    // pezzo di coagulo che viene via con l'aspiratore
    { const g = new THREE.IcosahedronGeometry(1, 5), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = V(q.getX(i), q.getY(i), q.getZ(i)), n = .16 * Math.sin(v.x * 3.1 + 1) * Math.sin(v.z * 2.7) + .09 * Math.sin(v.y * 7 + v.x * 5) + .05 * Math.sin(v.z * 13 + v.y * 9); q.setXYZ(i, v.x * (1 + n), v.y * .45 * (1 + n), v.z * .8 * (1 + n)); } g.computeVertexNormals(); const w = new Float32Array(q.count * 4); for (let i = 0; i < q.count; i++) w.set([1, .8, 0, 1], i * 4); g.setAttribute('_w', new THREE.BufferAttribute(w, 4)); this.add('pezzo', new THREE.Mesh(g, this.o.coagulo.material), 'none'); this.pz = { t: 9 }; }
  }
  spat_() {
    const g = this.o.spatF.geometry, { H, W } = g.userData, P = g.attributes.position.array, y0 = this.duraY(.25, 1.75), y1 = this.duraY(-.10, .9), C = new THREE.CatmullRomCurve3([V(.34, y0 + .02, 2.05), V(.24, y0 + .07, 1.6), V(-.05, Math.max(y1, y0) + .10, .95), V(-.75, Math.max(y1, y0) + .75, .1), V(-2.2, 2.0, -.75), V(-5.2, 4.6, -1.5), V(-12, 9.2, -2.3)]), p = V(0, 0, 0), t = V(0, 0, 0), n = V(0, 0, 0), b = V(0, 0, 0);
    for (let i = 0; i < H; i++) { const u = Math.pow(i / (H - 1), 1.5); C.getPointAt(u, p); C.getTangentAt(u, t); b.set(-t.z, 0, t.x).normalize(); n.crossVectors(b, t).normalize(); const s = u * C.getLength(), w = .48 * Math.sqrt(Math.max(.02, 1 - Math.pow(Math.max(0, 1 - s / .48), 2))); for (let j = 0; j < W; j++) { const q = j / (W - 1) * 2 - 1, a = (i * W + j) * 3, h = -.03 * (1 - q * q); P[a] = p.x + b.x * q * w + n.x * h; P[a + 1] = p.y + b.y * q * w + n.y * h; P[a + 2] = p.z + b.z * q * w + n.z * h; } } g.computeVertexNormals(); upd(g);
  }
  // distanza dal margine dell'osso tolto, positiva verso il centro
  edge_(x, z) { let m = 1e9, s = 1; for (let i = 0; i < this.nO; i += 2) { const o = this.O[i], d = (x - o.x) ** 2 + (z - o.z) ** 2; if (d < m) { m = d; s = (o.x - x) * o.nx + (o.z - z) * o.nz; } } return Math.sqrt(m) * Math.sign(s || 1); }
  depth_(x, z, c) {
    const v = this.v, r = this.rise_ ?? 0; let d = c * (1 - r); if (v.tack > .01) { const e = this.edge_(x, z); d *= 1 - .92 * v.tack * ss(.95 - Math.abs(e), 0, .8); }
    const sw = v.swell || 0; if (sw > .01) d = lerp(d, -.16 * ss(this.edge_(x, z), 0, 1.6), sw);
    const l = v.lama || 0; if (l > .01) d += l * 1.55 * Math.exp(-((x - .4) ** 2) / 1.5) * ss(z, .2, 1.9); return d;
  }
  // coagulo rimasto sopra (x, z)
  clot_(x, z) { let k = 1, f = 0; const c = clotT(x, z); if (!c) return [0, 0]; for (let i = 0; i < PZ.length; i++) { const v = this.v['c' + i] || 0; if (v < .01) continue; const p = PZ[i], n = .16 * Math.sin(x * 5.1 + i * 2 + z * 1.7) + .11 * Math.sin(z * 7.3 - x * 3 + i), w = ss(p[2] * (1.12 - .0 * v) + n - Math.hypot(x - p[0], z - p[1]), -.14, .30) * v; k *= 1 - w; f = Math.max(f, w * (1 - w) * 4, .55 * w); } return [Math.max(0, c * (1 - (this.rise_ ?? 0) * .6) * k * (1 - (this.v.clot || 0))), f]; }
  deepUp_() {
    const v = this.v; { const g = this.o.dura.geometry, P = g.attributes.position.array, W = g.attributes._w.array, { x0, z0, S, nx } = g.userData, { c, d } = this.dz, fl = v.film || 0, tot = this.goneK || 0, lc = this.uD.uLac.value.z; void lc;
      for (let i = 0; i < c.length; i++) { const x = x0 + i % nx * S, z = z0 + (i / nx | 0) * S, D = this.depth_(x, z, c[i]), e = c[i] / CT; P[i * 3] = x; P[i * 3 + 1] = d[i] - .03 - D + .035 * D * Math.sin(x * 1.9 + z * 1.3) * Math.sin(z * 2.1 - x); P[i * 3 + 2] = z; const per = Math.hypot((x - .2) / 3.6, (z + 1.6) / 3.5); W[i * 4] = c[i] > .02 ? lerp(1, lerp(.34, .74, ss(per, .45, 1.05)) * ss(e, 0, .12) * lerp(1, .55, fl), ss(tot, 0, .6)) : .12; W[i * 4 + 1] = 0; W[i * 4 + 2] = D < .2 ? 1 : 0; W[i * 4 + 3] = lerp(1, .66, clamp(D / 2, 0, 1)) * lerp(.55, 1, ss(1.14 - per, 0, .22)); }
      g.computeVertexNormals(); upd(g); }
    if (this.o.coagulo.visible || !this.ck) { this.ck = 1; const g = this.o.coagulo.geometry, P = g.attributes.position.array, W = g.attributes._w.array, { x0, z0, S, nx, nz } = g.userData; for (let i = 0; i < nx * nz; i++) { const x = x0 + i % nx * S, z = z0 + (i / nx | 0) * S, c = clotT(x, z), D = this.depth_(x, z, c), [t, f] = this.clot_(x, z), yd = inner(x, z) - .03 - D, per = Math.hypot((x - .2) / 3.6, (z + 1.6) / 3.5); P[i * 3] = x; P[i * 3 + 1] = yd + t - .16 * (1 - ss(t, 0, .22)) + .05 * wob(x * 2.3, z * 2.1) * Math.min(1, t); P[i * 3 + 2] = z; W[i * 4] = t; W[i * 4 + 1] = f; W[i * 4 + 3] = lerp(1, .6, clamp((D - t) / 2, 0, 1)) * lerp(.5, 1, ss(1.12 - per, 0, .2)); } g.computeVertexNormals(); upd(g); }
    this.gd = 1;
  }
  duraY(x, z) { return inner(x, z) - .03 - this.depth_(x, z, clotT(x, z)); }
  topY(x, z) { return this.duraY(x, z) + this.clot_(x, z)[0]; }

  hardware_() {
    const up = (x, z) => { const e = .05; return V(-(outer(x + e, z) - outer(x - e, z)) / (2 * e), 1, -(outer(x, z + e) - outer(x, z - e)) / (2 * e)).normalize(); }, set = (o, x, z, d, a = 0) => { const n = up(x, z); o.quaternion.setFromUnitVectors(V(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a)); o.position.set(x, outer(x, z), z).addScaledVector(n, d); return o; };
    // placche di titanio: dischi che coprono i fori e placchette a due fori, viti piatte
    const ti = new THREE.MeshPhysicalMaterial({ color: 0x9a9ea6, metalness: .55, roughness: .55, envMapIntensity: 1.0 }), vite = new THREE.MeshPhysicalMaterial({ color: 0x747a86, metalness: .95, roughness: .3 }), nero = new THREE.MeshPhysicalMaterial({ color: 0x1a1a1e, roughness: .8 });
    const screw = (x, z, y = .03) => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(.105, .095, .035, 20), vite), b = new THREE.Mesh(new THREE.BoxGeometry(.13, .012, .022), nero), c = b.clone(); b.position.y = c.position.y = .018; c.rotation.y = Math.PI / 2; g.add(a, b, c); g.position.set(x, y, z); return g; };
    const disc = () => { const s = new THREE.Shape(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, r = .80 + .14 * Math.pow(Math.max(0, Math.cos(a * 3)), 3); i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .52, h = new THREE.Path(); h.absarc(Math.cos(a) * .40, Math.sin(a) * .40, .095, 0, TAU, true); s.holes.push(h); } const g = new THREE.ExtrudeGeometry(s, { depth: .035, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2, curveSegments: 10 }); g.rotateX(-Math.PI / 2); return this.group(new THREE.Mesh(g, ti), ...[0, 1, 2].map(i => screw(Math.cos(i * TAU / 3) * .78, Math.sin(i * TAU / 3) * .78, .05))); };
    const bar = () => { const g = this.group(...[-.45, .45].map(x => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .045, 24), ti); m.position.set(x, .02, 0); return m; }), new THREE.Mesh(new THREE.BoxGeometry(.6, .04, .13), ti), screw(-.45, 0, .05), screw(.45, 0, .05)); g.children[2].position.y = .02; return g; };
    this.fixP = []; Object.keys(HOLES).forEach(k => this.add('disc_' + k, set(disc(), ...HOLES[k], .02, .4), 'metal')); this.bars = bar; this.setP = set; this.up_ = up;
    // drenaggio sotto il lembo, che esce da una piccola incisione a parte dietro il taglio
    { const y = (x, z, d) => V(x, this.skinY(x, z) + d, z), ob = (x, z, d) => V(x, outer(x, z) + d, z), dm = new THREE.MeshPhysicalMaterial({ color: 0xeef1ef, roughness: .28, clearcoat: .7, transparent: true, opacity: .92 }), ro = new THREE.MeshBasicMaterial({ color: new THREE.Color(.16, .012, .008) }), E = this.dOut = [4.6, -7.1], far = [[5.6, -9.2], [8.5, -11.5], [13, -13.5], [20, -14]].map(([x, z]) => V(x, this.ground(x, z) + .8, z)), pts = [ob(-2.9, -1.4, .17), ob(-1.4, -4.6, .17), ob(.8, -5.9, .17), ob(2.9, -5.85, .18), y(3.8, -6.4, -.35), y(4.35, -6.85, -.05), y(E[0], E[1], .20), y(5.0, -7.9, .25)]; this.add('dren', this.group(pipe([...pts, ...far], .15, dm, 190, 12), pipe([...pts, ...far], .075, ro, 150, 7)), 'metal'); this.dOutP = y(E[0], E[1], .06);
      this.add('drenP', this.group(...[-.16, .16].map(d => { const p = y(E[0], E[1], .17); return pipe([p.clone().add(V(-.16, -.16, d)), p.clone().add(V(0, .12, d * .4)), p.clone().add(V(.16, -.16, d))], .022, MAT.silk, 12, 5); })), 'none'); }
    // strisce di cellulosa ossidata infilate sotto il bordo dell'osso
    this.oxy = []; for (let i = 0; i < 7; i++) { const g = new THREE.PlaneGeometry(1.5, .62, 20, 8), q = g.attributes.position; for (let j = 0; j < q.count; j++) q.setXYZ(j, q.getX(j) * (1 + .05 * Math.sin(j)), .03 * Math.sin(q.getX(j) * 9 + i) + .035 * Math.sin(q.getY(j) * 13 + q.getX(j) * 5 + i * 2), q.getY(j) + .03 * Math.sin(q.getX(j) * 11 + i)); g.computeVertexNormals(); this.oxy.push(this.add('oxy' + i, new THREE.Mesh(g, this._oxm ??= this.weave_()), 'none')); }
    // ami con elastico che tengono il lembo ribaltato
    this.hooks = [.22, .50, .76].map((s, i) => { const o = new THREE.Group(); this.add('amo' + i, o, 'none'); o.userData.s = s; return o; });
    // filo della sega di Gigli con le due maniglie
    { const o = this.add('filo', new THREE.Group(), 'none'), w = new THREE.MeshPhysicalMaterial({ color: 0xb9bdc4, metalness: .9, roughness: .35 }); this.gw = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 8), w); o.add(m); return m; }); this.gh = this.group(...[[[0, -4.5], [.30, -4.4], [.42, -4.0], [.40, -3.1], [.33, -2.1], [.33, 2.1], [.40, 3.1], [.42, 4.0], [.30, 4.4], [0, 4.5]], [[.34, -.40], [.44, -.30], [.44, .30], [.34, .40]]].map((P, i) => new THREE.Mesh(new THREE.LatheGeometry(P.map(q => new THREE.Vector2(...q)), 26), i ? MAT.steel_dark : MAT.steel))); o.add(this.gh); }
    void nero;
  }
  // garza di cellulosa ossidata: trama rada color avorio che si tinge di sangue
  weave_() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = rnd(77); x.fillStyle = 'rgba(120,36,26,.35)'; x.clearRect(0, 0, 128, 128); for (let k = 0; k < 2; k++) for (let i = 0; i < 16; i++) for (let j = 0; j < 128; j += 4) { const l = 178 + r() * 60; x.fillStyle = `rgba(${l},${l * .90},${l * .74},${.75 + r() * .25})`; const w = 4.4 + r() * 1.8, o = Math.sin(j * .2 + i) * .8; k ? x.fillRect(j, i * 8 + o, 5, w) : x.fillRect(i * 8 + o, j, w, 5); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3.2, 1.4); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshPhysicalMaterial({ map: t, transparent: true, alphaTest: .25, roughness: .85, side: THREE.DoubleSide, color: new THREE.Color(.95, .62, .52) });
  }
  // telo ripiegato sopra il padiglione dell'orecchio, che resta fuori dal campo
  towel_() {
    const A = spline([[2.05, 6.4], [2.05, 3.2], [2.2, 1.75], [3.15, .75], [4.7, .05], [6.2, -.35], [8.6, -.9]], false, 90), Z = spline([[6.0, 11], [7.5, 9], [9.3, 7], [10.8, 5], [12, 3], [13, 1]], false, 90), N = 15, P = [], T = [], I = [];
    A.forEach(([x0, z0], i) => { const [x1, z1] = Z[i], l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, fat = .30 + .06 * Math.sin(i * .31), w = .12 * Math.sin(i * .23) + .06 * Math.sin(i * .71); for (let j = 0; j < N; j++) { let o, h; if (j < 6) { const t = j / 5 * Math.PI * .92; o = fat * (1 - Math.cos(t)); h = -.05 + fat * 1.12 * Math.sin(t); } else { const k = (j - 5) / (N - 6); o = fat * 2 + k * Math.min(5.6, l - 1); h = .20 + .07 * Math.sin(i * .19 + k * 5) * k + .10 * Math.sin(k * 8 + i * .13) * k * (1 - k) * 2; } const x = x0 + ux * (o + w), z = z0 + uz * (o + w), g = Math.max(this.inside(x, z) > -.4 ? this.skinY(x, z) + .9 * ss(Math.hypot((x - 4.3) / 2.6, (z - 3.3) / 2.6), 1, .35) : -99, this.body.cloth(x, z) + (this.inside(x, z) > .5 ? -.45 : .22)); P.push(x, g + h + .10, z); T.push(i * .12, j < 6 ? j * .16 : .8 + o); } });
    const n = A.length; for (let k = 0; k < 26; k++) { const Y = P.filter((_, q) => q % 3 === 1); for (let i = 1; i < n - 1; i++) for (let j = 5; j < N - 1; j++) { const a = i * N + j, m = (Y[a - 1] + Y[a + 1] + Y[a - N] + Y[a + N]) / 4, x = P[a * 3], z = P[a * 3 + 2], lo = this.inside(x, z) > -.1 ? this.skinY(x, z) + .12 : this.body.cloth(x, z) + .12; P[a * 3 + 1] = Math.max(lo, lerp(Y[a], m, .8)); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < N - 1; j++) { const a = i * N + j, b = a + 1, c = a + N, d = c + 1; I.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, Object.assign(this.p.towelMat.clone(), { side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; this.g.add(m); this.towels.push(m);
  }

  // --- altezze per il cursore: la cute dove c'e', altrimenti osso, coagulo o dura
  grid() {
    { const a = this.solid, b = this.metal; this.solid = this.metal = []; super.grid(); this.solid = a; this.metal = b; } if (!this.o.lembo || !this.op) return; const { S, X, Z, NX, NZ, A } = this.h, s = this.S, lift = this.v.lift || 0, pe = s.pe, v = V(0, 0, 0);
    const In = this._in ??= Array.from({ length: NX * NZ }, (_, q) => inLoop(X + q % NX * S, Z + (q / NX | 0) * S)), Ed = this._ed ??= new Map(); if (Ed.k !== this.gigli) { Ed.clear(); Ed.k = this.gigli; }
    if (pe > .02) { for (let q = 0; q < A.length; q++) if (In[q]) { const x = X + q % NX * S, z = Z + (q / NX | 0) * S; let y; if (lift > .5) { let e = Ed.get(q); if (e === undefined) Ed.set(q, e = this.edge_(x, z)); y = e > 0 ? this.topY(x, z) : outer(x, z); } else y = outer(x, z) - this.pitD_(x, z); A[q] = y; }
      for (const k of ['lembo', 'sotto']) { const g = this.o[k].geometry.attributes.position; for (let i = 0; i < g.count; i++) { v.fromBufferAttribute(g, i); const a = Math.round((v.x - X) / S), b = Math.round((v.z - Z) / S); if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const q = b * NX + a; if (v.y > A[q]) A[q] = v.y; } } }
    const B = this.h.B = new Float32Array(A); for (const o of this.metal) if (o.visible) o.traverse(m => { const g = m.isMesh && m.geometry.attributes.position; if (!g) return; m.updateWorldMatrix(true, false); for (let i = 0; i < g.count; i++) { v.fromBufferAttribute(g, i).applyMatrix4(m.matrixWorld); const a = Math.round((v.x - X) / S), b = Math.round((v.z - Z) / S); if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const q = b * NX + a; if (v.y > B[q]) B[q] = v.y; } });
  }
  pitD_(x, z) { for (const k of this.ids) { const p = this.S.holes[k] || 0, r = Math.hypot(x - HOLES[k][0], z - HOLES[k][1]); if (p && r < R1) return p >= .995 ? thick(x, z) : this.prof_(r, p, thick(x, z)); } return 0; }
  heightList() {
    const o = this.o, L = [[this.skinHm, 0, this.frame?.k > 1 ? this.su : null], ...(this.fixed || []).map(m => [m]), [this.drape, 1], ...this.towels.map(t => [t, 1]), ...this.gauze.filter(g => g.visible).map(g => [g, 1])], mv = (this.v.lift || 0) > .02;
    for (const k of ['anello', 'parete', 'fessura', 'lembo', 'sotto', 'margine', 'osso', 'opercolo', 'pit_inf', 'pit_pte', 'pit_fro', 'pit_sup', 'dura', 'coagulo', 'fossa']) if (o[k].visible && !(k === 'opercolo' && mv)) L.push([o[k]]); return L;
  }

  setVariant(v) { this.variant = v; const g = v === 'gigli'; if (g !== !!this.gigli || !this.O) { this.gigli = g; this.outline_(); this.bone_(); } this.S.holes = {}; this.S.kf = [0, 0, 0, 0]; this.boneUp_(); this.chipUp_(); this.dirty = 1; }

  // --- bersagli e percorsi
  on_(x, z, d = .03) { return V(x, outer(x, z) + d, z); }
  side_(k, t) { const a = this.hs[k], b = k + 1 < this.hs.length ? this.hs[k + 1] : this.oL; return this.oAt(lerp(a, b, t)); }
  targets(k) {
    const sk = (x, z, d = .05) => V(x, this.skinH(x, z) + d, z), du = (x, z, d = .03) => V(x, this.duraY(x, z) + d, z), ed = (t, r, d) => { const s = t * this.oL, p = this.oAt(s), dx = C0[0] - p[0], dz = C0[1] - p[1], l = Math.hypot(dx, dz), x = p[0] + dx / l * r, z = p[1] + dz / l * r; return V(x, d(x, z), z); }, fl = s => { const i = Math.round(s * (NS - 1)), a = (i * this.NT + this.NT - 1) * 3, P = this.o.lembo.geometry.attributes.position.array, Q = this.o.sotto.geometry.attributes.position.array; return V((P[a] + Q[a]) / 2, (P[a + 1] + Q[a + 1]) / 2, (P[a + 2] + Q[a + 2]) / 2); };
    switch (k) {
      case 'infil': return [.07, .28, .5, .72, .93].map(s => sk(...INC[Math.round(s * (NS - 1))]));
      case 'hook': return [.22, .50, .76].map(fl);
      case 'h_inf': case 'h_pte': case 'h_fro': case 'h_sup': { const q = k.slice(2), [x, z] = HOLES[q], T = thick(x, z); return [V(x, outer(x, z) - Math.min(T, this.prof_(0, this.S.holes[q] || 0, T)) + .02, z)]; }
      case 'holes': return this.ids.map(q => V(HOLES[q][0], inner(...HOLES[q]) + .06, HOLES[q][1]));
      case 'hole1': return [V(HOLES.inf[0], inner(...HOLES.inf) + .02, HOLES.inf[1])];
      case 'guide': return [0, 1, 2].map(i => V(...this.hp_(i)));
      case 'guide2': return [V(...this.hp_(3))];
      case 'saw': return [0, 1, 2].map(i => this.on_(...this.side_(i, .5)));
      case 'saw2': return [this.on_(...this.side_(3, .5))];
      case 'lift': return (this.gigli ? [.5, .25, .76] : [.42, .18, .68]).map(t => { const p = this.oAt(t * this.oL); return this.on_(...p, -.05); });
      case 'pezzi': return PZ.map(([x, z]) => V(x, this.topY(x, z) + .05, z));
      case 'lava': return [[-1.5, -2.6], [1.7, -2.5], [.2, -.3]].map(p => du(...p, .10));
      case 'mma': return [[TEAR[0] + .13, TEAR[1] + .50], [TEAR[0] - .12, TEAR[1] - .42]].map(p => du(...p));
      case 'tear': return [du(...TEAR, .04)];
      case 'cera': { const n = this.ids.length, f = this.O.filter(o => segD(o.x, o.z, FRA) < .12), a = f.reduce((m, o) => o.z < m.z ? o : m, f[0]), b = f.reduce((m, o) => o.z > m.z ? o : m, f[0]), e = (o, d) => V(o.x + o.nx * .06, outer(o.x, o.z) - d, o.z + o.nz * .06), at = t => this.O.reduce((m, o) => Math.abs(o.s - t * this.oL) < Math.abs(m.s - t * this.oL) ? o : m, this.O[0]); void n; return [e(a, .22), e(at(.66), .2), e(b, .15), e(at(.12), .2)]; }
      case 'forame': return [this.forP.clone()];
      case 'bordoinf': { const [x, z] = this.oAt(this.hs[this.sides - 1] + .5); return [V(x, inner(x, z) - .1, z - .1)]; }
      case 'oxy': return [.02, .16, .31, .46, .60, .74, .88].map(t => ed(t, .22, (x, z) => inner(x, z) + .02));
      case 'centro': return [du(.1, -1.7)];
      case 'centroB': return [this.on_(.1, -1.7, .05)];
      case 'rima': { const o = this.uD.uLac.value; return [du(o.x - .35, o.y - .1), du(o.x + .35, o.y + .1)]; }
      case 'rimaC': return [du(this.uD.uLac.value.x, this.uD.uLac.value.y)];
      case 'torna': return [this.on_(.1, -1.6, .1)];
      case 'dischi': return this.ids.map(q => this.on_(...HOLES[q], .10));
      case 'nodi': return [0, 1, 2, 3].map(i => this.on_(...this.side_(i, .5), .06));
      case 'dren': return [this.dOutP.clone(), this.on_(-1.0, -5.0, .2)];
      case 'rebl': return [V(...(p => [p[0], inner(...p) - .05, p[1]])(this.oAt(this.hs[this.sides - 1] - .9)))];
    } return [];
  }
  hp_(i) { const [x, z] = HOLES[this.ids[i % this.ids.length]]; return [x, inner(x, z) + .08, z]; }
  path(k) {
    const out = [], L = (d, n = 84, rev) => { for (let i = 0; i < n; i++) { const [x, z] = INC[Math.round(lerp(1, NS - 2, rev ? 1 - i / (n - 1) : i / (n - 1)))]; out.push(V(x, this.skinY(x, z) + d, z)); } return out; };
    if (k === 'inc') return L(.03); if (k === 'incD') return L(-.45);
    // scollamento: avanti e indietro lungo il fronte, dal margine alla cerniera
    if (k === 'peel') { const N = 90, sw = 5; for (let i = 0; i <= N; i++) { const p = i / N, w = p * sw, f = w % 2, s = lerp(.16, .84, f < 1 ? f : 2 - f), c = Math.round(s * (NS - 1)), l = this.rl[c], q = clamp(l * (1 - p) + 1.9, 0, l + .05), h = HINGE[c], x = h[0] + this.col[c][0] * q, z = h[1] + this.col[c][1] * q; out.push(V(x, outer(x, z) + .1, z)); } return out; }
    const m = /^k(\d)$/.exec(k); if (m) { const i = +m[1], n = 70; for (let j = 0; j <= n; j++) { const [x, z] = this.side_(i, j / n); out.push(this.on_(x, z)); } return out; }
    return out;
  }
  // sega a filo: direzione del lato, e dove sta la maniglia durante la corsa
  strokeDir(a, i) { const k = a.id === 'ed_saw2' ? 3 : i, p = this.side_(k, 0), q = this.side_(k, .999), l = Math.hypot(q[0] - p[0], q[1] - p[1]); return V((q[0] - p[0]) / l, 0, (q[1] - p[1]) / l); }
  strokeAt(a, i, x) { const k = a.id === 'ed_saw2' ? 3 : i; this.stk = { k, x }; return [this.handle_(k, 1, x), this.handle_(k, -1, x)]; }
  strokeLen(a, i) { const k = a.id === 'ed_saw2' ? 3 : i; return this.O.find(o => o.k === k).Lk * .42; }
  handle_(k, q, x) { const d = this.strokeDir({ id: k === 3 ? 'ed_saw2' : '' }, k), [hx, hy, hz] = this.hp_(q > 0 ? k + 1 : k), l = 7.5 + q * x; return V(hx + d.x * q * l * .80, hy + l * .60, hz + d.z * q * l * .80); }

  // --- stato
  sync(st, D, part, tr) {
    const S = this.S, C = st.crises || {}, f = id => D(id) ? 1 : tr(id) || 0, show = (k, v) => this.show(k, v); this.D = D; this.st = st; let sc = 0; const set = (k, v) => { if (S[k] !== v) { S[k] = v; sc = 1; } };
    set('f', f('ed_skin')); set('deep', f('ed_deep')); set('gal', f('ed_galea')); set('close', f('ed_staple')); const cn = f('ed_clip'), co = S.gal; if (cn !== this.clipN || co !== this.clipOff) { this.clipN = cn; this.clipOff = co; sc = 1; }
    this.tg.pe = D('ed_count') ? 0 : f('ed_flap') * 1.0; this.rate.pe = D('ed_flap') ? 1.5 : 9; this.tg.mark = S.f >= 1 ? 1 : 1; this.tg.pomfo = S.f > .02 ? 0 : (st.part.ed_infil || []).filter(Boolean).length || D('ed_infil') ? 1 : 0; if (sc) this.sd = 1;
    // fori e taglio dell'osso
    let b = 0; for (const k of Object.keys(HOLES)) { const p = D('ed_h_' + k) ? 1 : tr('ed_h_' + k) || 0; if (p !== (S.holes[k] || 0)) { S.holes[k] = p; b = 1; } }
    const kf = this.gigli ? [0, 1, 2].map(i => part('ed_saw', i) || D('ed_saw') ? 1 : st.tr['ed_saw:' + i] || 0).concat(D('ed_saw2') ? 1 : st.tr['ed_saw2:0'] || 0) : [f('ed_k1'), f('ed_k2'), f('ed_k3'), 0]; kf.forEach((q, i) => { if (q !== S.kf[i]) { S.kf[i] = q; b = 1; } }); if (b) this.bd = 1;
    const fl = D('ed_lift'), bk = D('ed_back'), any = Object.values(S.holes).some(p => p > .9), up = fl && !bk; show('osso', S.f > 0 && !(D('ed_staple'))); show('opercolo', S.f > 0 && !D('ed_staple')); this.tg.lift = up ? 1 : 0;
    show('dura', any && !D('ed_staple')); show('fossa', up); show('coagulo', any && !D('ed_clot') && !D('ed_staple')); this.tg.dust = D('ed_lift') ? 0 : 1;
    // coagulo
    const P = PZ.map((_, i) => part('ed_clot', i) || D('ed_clot') ? 1 : 0); P.forEach((q, i) => { this.tg['c' + i] = q; if (q && this.pc && !this.pc[i] && !D('ed_clot')) { const [x, z] = PZ[i]; this.pz = { t: 0, p: V(x, this.topY(x, z), z), k: i }; } }); if (this.pc && D('ed_clot') && !this.wasC && this.pc.filter(Boolean).length < PZ.length) { const i = this.pc.indexOf(0); if (i >= 0) { const [x, z] = PZ[i]; this.pz = { t: 0, p: V(x, this.topY(x, z), z), k: i }; } } this.pc = P; this.wasC = D('ed_clot'); this.gone = P.reduce((a, q) => a + q, 0) / PZ.length; this.tg.clot = D('ed_clot') ? 1 : 0;
    this.tg.sk = C.ed_deter && D('cr_ed_suck') ? 1 : 0; this.tg.film = D('ed_wash') ? 1 : 0; this.tg.coa = D('ed_mma') ? 1 : part('ed_mma', 0) || part('ed_mma', 1) ? .55 : 0; this.tg.pal = D('ed_mma') ? .25 : D('ed_clot') ? .1 : .7;
    this.tg.wax = D('ed_wax') ? 1 : (st.part.ed_wax || []).filter(Boolean).length / 4; this.tg.re = D('ed_tack') ? .80 : D('ed_clot') ? .46 : this.gone * .34; this.tg.tack = D('ed_tack') ? 1 : (st.bites.ed_tack?.length || 0) / 8; const sw = C.ed_swell === 'active'; this.tg.swell = sw ? D('cr_ed_sw_ice') ? .30 : 1 : 0; this.tg.lama = D('cr_ed_rb_see') && !D('cr_ed_rb_wax') && up ? 1 : 0; show('forame', up && this.tg.lama > 0); show('ceraF', up && D('cr_ed_rb_wax'));
    this.tg.lac = C.ed_dural === 'active' ? D('cr_ed_du_fix') ? 0 : 1 : 0;
    for (let i = 0; i < 7; i++) show('oxy' + i, (part('ed_oxy', i) || D('ed_oxy')) && up);
    for (const k of Object.keys(HOLES)) show('disc_' + k, bk && !this.gigli && this.ids.includes(k) && (D('ed_plate') || part('ed_plate', this.ids.indexOf(k))) && !D('ed_staple'));
    show('dren', D('ed_drain')); show('drenP', D('ed_drain')); for (let i = 0; i < 3; i++) { const on = (D('ed_hook') || part('ed_hook', i)) && !D('ed_count'); if (on && !this.hooks[i].userData.ok) this.hook_(i); show('amo' + i, on); }
    for (const g of this.gauze) g.visible = D('ed_skin'); this.stN = st;
  }
  hook_(i) {
    const o = this.hooks[i], s = o.userData.s, c = Math.round(s * (NS - 1)), P = this.o.lembo.geometry.attributes.position.array, Q = this.o.sotto.geometry.attributes.position.array, a = (c * this.NT + this.NT - 1) * 3, b = (c * this.NT + this.NT - 5) * 3, e = V(P[a], P[a + 1], P[a + 2]), q = V(Q[a], Q[a + 1], Q[a + 2]), d = e.clone().sub(V(P[b], P[b + 1], P[b + 2])).setY(0).normalize(), m = e.clone().lerp(q, .5), T = .45 * (i - 1), far = V(m.x + (d.x + T * d.z) * 8, 0, m.z + (d.z - T * d.x) * 8); far.y = this.ground(far.x, far.z) + .55; const ring = m.clone().addScaledVector(d, .75); ring.y = Math.max(ring.y, this.sotto_(ring.x, ring.z) + .35);
    o.clear(); o.add(pipe([q.clone().addScaledVector(d, -.42).add(V(0, -.12, 0)), q.clone().addScaledVector(d, -.36).add(V(0, .10, 0)), q.clone().addScaledVector(d, .05).add(V(0, .10, 0)), m.clone().addScaledVector(d, .35), ring], .045, MAT.fieldSteel, 30, 8)); const g = new THREE.Mesh(new THREE.TorusGeometry(.13, .04, 8, 18), MAT.fieldSteel); g.position.copy(ring); g.rotation.x = Math.PI / 2; o.add(g); const md = ring.clone().lerp(far, .5); md.y = Math.max(md.y, this.ground(md.x, md.z) + .5); o.add(pipe([ring, md, far], .075, this._el ??= new THREE.MeshPhysicalMaterial({ color: 0xc9b98a, roughness: .55, clearcoat: .2 }), 30, 8)); const cl = new THREE.Mesh(new THREE.BoxGeometry(.35, .22, 1.5), MAT.fieldSteel); cl.position.copy(far); cl.rotation.y = Math.atan2(d.x, d.z); o.add(cl); o.traverse(x => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; x.frustumCulled = false; } }); o.userData.ok = this.S.pe > .98;
  }

  anim(dt, t, beat, k) {
    const v = this.v, S = this.S, near = (n, x) => { const a = this.lv ??= {}; if (Math.abs((a[n] ?? 9) - x) > .002) { a[n] = x; return true; } return false; }; this.pul = beat.sys; const ok = k > 1 || t - (this.hT || 0) > .032 || t < (this.hT || 0);
    if (ok) {
      this.hT = t; let s = this.sd; if (near('pe', v.pe || 0)) { S.pe = (v.pe || 0) > .997 ? 1 : v.pe || 0; s = 1; } if (near('pomfo', v.pomfo || 0)) { this.dirty = 1; s = 1; } if (near('mark', v.mark || 0)) s = 1; if (s) { this.sd = 0; this.scalpUp_(); }
      const w = near('wax', v.wax || 0); if (this.bd || w) { this.bd = 0; this.boneUp_(); this.chipUp_(); } else if (near('dust', v.dust ?? 1)) this.chipUp_();
      let d = 0; for (let i = 0; i < PZ.length; i++) if (near('c' + i, v['c' + i] || 0)) d = 1; for (const q of ['re', 'tack', 'swell', 'lama', 'film', 'clot', 'sk']) if (near(q, v[q] || 0)) d = 1; if (d && this.o.dura.visible) { this.rise_ = v.re || 0; this.goneK = PZ.reduce((a, _, i) => a + (v['c' + i] || 0), 0) / PZ.length; this.deepUp_(); } else if (d) for (const q of ['re', 'c0']) this.lv[q] = 9;
    }
    this.uD.uCoa.value = v.coa || 0; this.uD.uPal.value = v.pal ?? .7; this.uD.uLac.value.z = v.lac || 0; this.uD.uTear.value.w = 1;
    // la dura batte poco finche' il coagulo la schiaccia, poi riprende
    const a = lerp(.008, .05, clamp((v.re || 0) * 1.3 + (v.swell || 0) * .4, 0, 1)), y = beat.sys * a; this.o.dura.position.y = y; this.o.coagulo.position.y = y * .6; for (const o of this.oxy) o.position.y = y * .3;
    // opercolo: si alza facendo perno sul lato basso e va sul tavolo
    const l = v.lift || 0, F = this.o.opercolo; if (F) { const q = ss(l, 0, .45), r = ss(l, .30, 1); F.position.set(r * 15, q * 2.1 + r * 7, -q * .6 - r * 7); F.rotation.set(-q * .30, 0, r * .35); if (l > .97) F.visible = false; else if (S.f > 0 && !this.D?.('ed_staple')) F.visible = true; if (near('lift', l) && (l < .03 || Math.abs(l - .5) < .03 || l > .96)) this.gd = 1; }
    // pezzo che se ne va con l'aspiratore
    const z = this.pz, o = this.o.pezzo; if (z.t < 1 && z.p) { z.t += dt * 1.7; const e = ss(z.t, 0, 1), r = .62 * (1 - .55 * e); o.visible = z.t < 1; o.position.copy(z.p).add(V(e * 1.5, e * 3.6 + .1, e * .6)); o.scale.setScalar(r * (z.k === 0 ? 1.2 : 1)); o.rotation.set(e * .8, z.k + e, e * .5); } else o.visible = false;
    // cellulosa ossidata sotto il bordo
    const ox = this.oxV !== this.gigli || !this.oxy[0].userData.p; if (this.o.oxy0.visible || ox) { if (ox) { this.oxV = this.gigli; this.targets('oxy').forEach((p, i) => { const m = this.oxy[i], n = this.up_(p.x, p.z), dx = p.x - C0[0], dz = p.z - C0[1]; m.quaternion.setFromUnitVectors(V(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(dx, dz))); m.userData.p = p; }); } this.oxy.forEach(m => { const p = m.userData.p; m.position.set(p.x, Math.max(p.y - .05, this.duraY(p.x, p.z) + .05) + y * .5, p.z); }); }
    this.o.fossa.visible = this.o.dura.visible && (v.lama || 0) > .03; { const on = this.o.dura.visible && (v.lama || 0) > .25, m = this.o.spatF; if (on && this.spL !== v.lama) { this.spL = v.lama; this.spat_(); } m.visible = on; }
    this.wire_(); if (this.wash > 0) this.wash = Math.max(0, this.wash - dt / 1.5);
  }
  // filo sotto l'osso fra due fori: le mani tirano larghe (Vanderbilt), una maniglia per lato
  wire_() {
    const st = this.st, o = this.o.filo; if (!st || !o) return; const D = this.D, g = this.gigli && !D('ed_lift'); let k = -1; if (g) { if (D('ed_guide') && !D('ed_saw')) k = [0, 1, 2].find(i => !st.part.ed_saw?.[i]) ?? -1; if (D('ed_guide2') && !D('ed_saw2')) k = 3; } if (this.stk && k >= 0 && !D('ed_saw') && !st.part.ed_saw?.[this.stk.k] && this.stk.k < 3) k = this.stk.k; o.visible = k >= 0; if (k < 0) return;
    const x = this.stk?.k === k ? this.stk.x : 0, sc = this.S.kf[k] || 0, a = V(...this.hp_(k)), b = V(...this.hp_(k + 1)); for (const p of [a, b]) p.y += sc * .30 - .10; const A = this.handle_(k, -1, x), B = this.handle_(k, 1, x), put = (m, p, q) => { const d = q.clone().sub(p), l = d.length(); m.position.copy(p).addScaledVector(d, .5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };
    put(this.gw[0], A, a); put(this.gw[1], a, b); put(this.gw[2], b, B); this.gh.position.copy(A);   // manico verticale dentro il pugno dell'altra mano
  }

  // --- fili: punti di sospensione della dura all'osso, legature dell'opercolo, punto centrale
  get rimsT() { return this._rt ??= {}; }
  bites(kind, n) {
    if (kind === 'tack') { const off = this.gigli ? .065 : .055; return Array.from({ length: n }, (_, k) => { const s = (k / n + off) % 1 * this.oL, p = this.oAt(s), a = this.oAt(s - .1), b = this.oAt(s + .1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; if (nx * (p[0] - C0[0]) + nz * (p[1] - C0[1]) < 0) { nx = -nx; nz = -nz; } const x = p[0] - nx * .34, z = p[1] - nz * .34, q = V(x, this.duraY(x, z) + .02, z); return { q, o: V(nx, 0, nz), w: q.clone().add(V(0, .05, 0)), p }; }); }
    if (kind === 'toppa') { const o = this.uD.uLac.value; return Array.from({ length: n }, (_, k) => { const a = k / n * TAU, x = o.x + Math.cos(a) * .80, z = o.y + Math.sin(a) * .42, q = V(x, this.duraY(x, z) + .05, z); return { q, o: V(Math.cos(a), 0, Math.sin(a)), w: q.clone().add(V(0, .05, 0)) }; }); }
    return super.bites(kind, n);
  }
  knot_(out, p, d, k = 1) { out.push([p.clone().add(V(-.05, .03, 0)), p.clone().add(V(.05, .04, .02)), 2.2], [p, p.clone().addScaledVector(d, .30 * k).add(V(.05, .10, 0))], [p, p.clone().addScaledVector(d, .24 * k).add(V(-.10, .07, .08))]); }
  segs(st) {
    const out = [], D = this.D; if (!D) return out;
    if (this.gigli && D('ed_back') && !D('ed_staple')) for (let i = 0; i < 4; i++) { if (!(D('ed_tie') || st.part.ed_tie?.[i])) continue; for (const q of [.34, .66]) { const [x, z] = this.side_(i, q), d = this.strokeDir({ id: i === 3 ? 'ed_saw2' : '' }, i), n = V(-d.z, 0, d.x), a = this.on_(x + n.x * .42, z + n.z * .42, -.02), b = this.on_(x - n.x * .42, z - n.z * .42, -.02), m = this.on_(x, z, .05); out.push([a, m, 1.5], [m, b, 1.5]); this.knot_(out, m, d, .8); } }
    return out;
  }
  // seta: sospensione della dura lungo il bordo, punto centrale, toppa. Terzo valore: spessore rispetto a .2 mm di raggio
  closing() {
    const out = [], D = this.D, st = this.st; if (!D || !st) return out; const up = D('ed_lift') && !D('ed_back'), F = .62, nT = D('ed_tack') ? 8 : st.bites.ed_tack?.length || 0;
    const nodo = (p, d, t) => { const q = V(-d.z, 0, d.x); out.push([p.clone().addScaledVector(q, -.035).add(V(0, .018, 0)), p.clone().addScaledVector(q, .035).add(V(0, .022, 0)), t * 2.3], [p, p.clone().addScaledVector(d, .17).addScaledVector(q, .07).add(V(0, .05, 0)), t], [p, p.clone().addScaledVector(d, .14).addScaledVector(q, -.09).add(V(0, .035, 0)), t]); };
    if (nT && up) this.bites('tack', 8).slice(0, nT).forEach(b => { const s = V(-b.o.z, 0, b.o.x), e = V(b.p[0], outer(...b.p) + .012, b.p[1]), h = e.clone().addScaledVector(b.o, .36), A = b.q.clone().addScaledVector(s, -.10), B = b.q.clone().addScaledVector(s, .10); h.y = outer(h.x, h.z) + .012; A.y = this.duraY(A.x, A.z) + .012; B.y = this.duraY(B.x, B.z) + .012; const k = e.clone().addScaledVector(b.o, .05), i = V(k.x - b.o.x * .05, inner(k.x, k.z) + .02, k.z - b.o.z * .05); out.push([A, B, F], [A, i, F], [i, k, F], [k, h, F], [B, i.clone().addScaledVector(s, .03), F]); nodo(h, b.o, F); });
    if (D('ed_cen') && !D('ed_staple')) { const a = this.on_(-.1, -1.7, .012), b = this.on_(.3, -1.7, .012); out.push([a, b, F]); nodo(a.clone().lerp(b, .5), V(0, 0, 1), F); }
    const nP = D('cr_ed_du_fix') ? 6 : st.bites.cr_ed_du_fix?.length || 0; if (nP && up) this.bites('toppa', 6).slice(0, nP).forEach(b => { out.push([b.q.clone().addScaledVector(b.o, .10), b.q.clone().addScaledVector(b.o, -.12), F]); nodo(b.q, b.o, F * .8); });
    return out;
  }

  // --- sangue: margini del cuoio capelluto, rima di frattura e diploe, arteria meningea media a getto, gemizio sotto l'osso
  bleed(F, dt, t, dry) {
    const D = this.D, st = this.st, R = Math.random, w = this.world, S = this.S; if (!D || !this.op) return; const up = D('ed_lift') && !D('ed_back');
    if (S.f > .01 && S.gal < 1 && S.close <= 0) for (let q = 0; q < 2; q++) { const i = (R() * (NS - 2) + 1) | 0, s = i / NS; if (s > S.f || this.op[i] < .1) continue; const cl = s < (this.clipN || 0), age = S.f < 1 ? 1 : .55, a = (cl ? .035 : 1.5 * age) * dry * dt * (.5 + this.pul), g = this.op[i] * .2; if (S.pe < .05 || R() < .5) F.add(INC[i][0] + this.LN[i][0] * (g + .03), INC[i][1] + this.LN[i][1] * (g + .03), .08 + R() * .07, a * .8); if (S.pe < .05) F.add(INC[i][0] - this.LN[i][0] * (g + .02), INC[i][1] - this.LN[i][1] * (g + .02), .08 + R() * .07, a * .8); if (w && !cl && S.pe < .02 && R() < dt * 14 * this.pul * dry) w.drop(V(INC[i][0], this.skinY(...INC[i]) - .1, INC[i][1]), (R() - .5) * 12, 9 + R() * 11, (R() - .5) * 12, .016 + R() * .034); }
    // frattura e diploe
    if (S.pe > .5 && !D('ed_back')) { const wx = this.v.wax || 0; if (!up && R() < .5) { const p = FRA[(R() * FRA.length) | 0]; if (inLoop(...p) && p[1] < 2.2) F.add(p[0], p[1], .05 + R() * .05, dt * .10 * dry); } if (up && wx < .98) { const o = this.O[(R() * this.nO) | 0]; F.add(o.x + o.nx * .12, o.z + o.nz * .12, .05 + R() * .06, dt * .35 * (1 - wx) * dry); } }
    if (up) {
      // l'arteria strappata e' coperta dal coagulo finche' non si toglie il pezzo che la tappa; poi getta a ogni battito
      const open = this.clot_(...TEAR)[0] < .25, c = (st.part.ed_mma || []).filter(Boolean).length; if (open && !D('ed_mma')) { const p = V(TEAR[0], this.duraY(...TEAR) + .03, TEAR[1]), k = (c ? .35 : 1) * dry; F.add(p.x, p.z, .09 + R() * .06, dt * (.7 + 2.6 * this.pul) * k); if (w && R() < dt * 120 * this.pul * k) w.drop(p, -2 + (R() - .5) * 3, 13 + R() * 8 * this.pul, -4 + (R() - .5) * 3, .025 + R() * .035); }
      // gemizio sotto il bordo finche' non c'e' la cellulosa e la dura non e' sospesa
      const n = this.v.tack || 0, ox = D('ed_oxy'); if (!D('ed_tack') && R() < .7) { const o = this.O[(R() * this.nO) | 0]; F.add(o.x - o.nx * .22, o.z - o.nz * .22, .06 + R() * .07, dt * .5 * (1 - n) * (ox ? .18 : 1) * dry); }
      const C = st.crises || {}; if (C.ed_rebleed === 'active' && !D('cr_ed_rb_wax')) { const [p] = this.targets('rebl'); F.add(lerp(p.x, C0[0], .16), lerp(p.z, C0[1], .16), .10 + R() * .1, dt * 1.5 * (.3 + this.pul)); }
      if (C.ed_dural === 'active' && !D('cr_ed_du_fix') && R() < .5) { const u = this.uD.uLac.value; F.add(u.x + (R() - .5) * .7, u.y + (R() - .5) * .15, .07, dt * .2, 0, 0, 1.97); }
      if (this.wash > 0) for (let i = 0; i < 4; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 2.8; F.add(C0[0] + Math.cos(a) * r, C0[1] + Math.sin(a) * r, .2 + R() * .2, dt * 3 * this.wash, 0, 0, 1.97); }
    }
  }
  preseed(F, D) { const R = Math.random; if (!this.op) return; if (this.S.f > .9) for (let i = 0; i < 60; i++) { const q = (R() * NS) | 0, r = .2 + R() ** 1.7 * 2.6; F.add(INC[q][0] + this.LN[q][0] * r, INC[q][1] + this.LN[q][1] * r, .018 + R() ** 7 * .28, .03 + R() * .06); } for (const g of this.gauze) if (g.visible) { const a = g.geometry.attributes.position; for (let i = 0; i < 12; i++) { const k = (R() * a.count) | 0; F.add(a.getX(k), a.getZ(k), .25 + R() * .5, .05 + R() * .08); } } for (let i = 0; i < 24; i++) { this.bleed(F, .12, i * .2, .5); F.step(.05, 5); } void D; }
  // polvere d'osso e acqua durante foro e taglio
  drill(c, dt, vel, p) { const R = Math.random, w = this.world; if (!w) return; const red = p > .3 && p < .7; for (let i = 0; i < 2; i++) { const a = R() * TAU, r = .72 + R() * .25; w.fluid.add(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, .10 + R() * .10, dt * vel * 1.3, Math.cos(a) * .3, Math.sin(a) * .3, red && R() < .4 ? 0 : 1.93); } if (R() < dt * vel * (this.gigli ? 16 : 46)) { const a = R() * TAU, s = this.gigli ? 3 : 9, x = c.x + Math.cos(a) * .75, z = c.z + Math.sin(a) * .75; w.drop(V(x, outer(x, z) + .06, z), Math.cos(a) * s * R(), 3 + R() * s, Math.sin(a) * s * R(), .012 + R() * .025, red && R() < .5 ? 0 : 1.9); } }
  kerf(c, dt, k = 1) { const R = Math.random, w = this.world; if (!w || !c) return; for (let i = 0; i < 2; i++) w.fluid.add(c.x + (R() - .5) * .5, c.z + (R() - .5) * .5, .09 + R() * .09, dt * 1.1 * k, (R() - .5) * .4, (R() - .5) * .4, R() < .25 ? 0 : 1.93); if (R() < dt * 40 * k) w.drop(V(c.x, c.y + .05, c.z), (R() - .5) * 12, 3 + R() * 8, (R() - .5) * 12, .010 + R() * .020, R() < .25 ? 0 : 1.9); }
}
