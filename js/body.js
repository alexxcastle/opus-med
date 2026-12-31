// Il corpo attorno al campo operatorio: testa, spalle, braccia, gambe sotto i teli, e la pelle che continua oltre l'incisione.
// Le forme sono volumi semplici uniti in modo morbido; il telo e' un tessuto che si appoggia sopra e resta teso fra un appoggio e l'altro. Unita' in cm.
import * as THREE from 'three';
import { smin } from './iso.js';
const { clamp, lerp, smoothstep: ss } = THREE.MathUtils;
export const smax = (a, b, k) => -smin(-a, -b, k);
const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

// Medie di 4082 uomini adulti, in cm (circonferenze comprese): Gordon et al. 2014, 2012 Anthropometric Survey of U.S. Army Personnel, NATICK/TR-15/007.
export const ADULT = {
  stature: 175.62, headB: 15.43, headL: 19.95, tragionTop: 13.11, mentonSellion: 12.26, bizygomatic: 14.26, earL: 6.42, earB: 3.61, neck: 39.76, neckBase: 43.46,
  suprasternal: 143.86, acromial: 144.07, biacromial: 41.57, bideltoid: 51.04, nipple: 129.11, navel: 105.65, chestB: 28.94, chestD: 25.38, waistB: 32.64, waistD: 23.78, hipB: 34.57, buttockD: 24.58,
  upperArm: 33.52, forearm: 26.79, hand: 19.33, handB: 8.83, biceps: 35.81, forearmC: 31.01, wrist: 17.59,
  trochanter: 90.09, crotch: 84.59, knee: 48.84, malleolus: 7.29, thigh: 62.51, lowThigh: 40.93, calf: 39.23, ankle: 22.93, footL: 27.12, footB: 10.19, heelB: 7.25,
};
export const rad = c => c / (2 * Math.PI);

// Medie di bambini di 0-3 mesi, in cm: Snyder et al. 1975, UM-HSRI-BI-75-5 (NIST AnthroKids). Collo: mediana a 40 settimane, letta sul grafico di Abdel-Rahman 2017
export const BABY = {
  length: 55.1, crownRump: 36.8, headL: 13.3, headB: 10.3, head: 37.8, neck: 20.4, shoulder: 15.7, chestB: 11.6, chestD: 9.1, chest: 35.9, waistB: 10.4, hipB: 11.6, buttockD: 7.7,
  rumpKnee: 13.7, kneeSole: 14.2, upperArm: 10.8, lowerArm: 14.8, hand: 6.8, armC: 10.9, forearmC: 11.1, thigh: 17.8, calf: 12.6, ankle: 9.9, footL: 8.2, footB: 3.4,
};
// righe [z, a, b, c] raccordate senza gobbe lungo z: rende z -> [a, b, c]
function lut(rows) {
  const z0 = rows[0][0], S = .25, n = Math.round((rows.at(-1)[0] - z0) / S) + 1, T = new Float32Array(n * 3), h = rows.slice(1).map((r, i) => r[0] - rows[i][0]);
  for (let c = 0; c < 3; c++) { const d = h.map((v, i) => (rows[i + 1][c + 1] - rows[i][c + 1]) / v), m = rows.map((_, i) => !i ? d[0] : i === d.length ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    for (let j = 0, i = 0; j < n; j++) { const z = z0 + j * S; while (i < h.length - 1 && z > rows[i + 1][0]) i++; const t = (z - rows[i][0]) / h[i], u = t * t, v = u * t; T[j * 3 + c] = (2 * v - 3 * u + 1) * rows[i][c + 1] + (v - 2 * u + t) * h[i] * m[i] + (3 * u - 2 * v) * rows[i + 1][c + 1] + (v - u) * h[i] * m[i + 1]; } }
  return z => { const a = clamp((z - z0) / S, 0, n - 1.001), i = a | 0, u = a - i, q = i * 3; return [T[q] * (1 - u) + T[q + 3] * u, T[q + 1] * (1 - u) + T[q + 4] * u, T[q + 2] * (1 - u) + T[q + 5] * u]; };
}
// arto su misura: righe [z, x, y, raggio]. at(z) = [x, y, r]; le sezioni sono tonde con quei centri e quei raggi
export function shaft(rows, k = 3) {
  const at = lut(rows), z0 = rows[0][0], zm = rows.at(-1)[0], e = (i, q) => Math[q > 0 ? 'max' : 'min'](...rows.map(o => o[i] + q * o[3]));
  const f = (x, y, z) => { const [a, b, c] = at(z), g = z < z0 ? z0 - z : z > zm ? z - zm : 0; return (Math.hypot(x - a, y - b, g) - c) * .97; };
  return Object.assign(f, { k, at, b: [e(1, -1), z0 - rows[0][3], e(1, 1), zm + rows.at(-1)[3]], y: e(2, 1), y0: e(2, -1) });
}
// tronco su misura: righe [z, quota davanti, quota dietro, mezza larghezza], sezione fra ellisse e rettangolo, asse in x = M
export function trunk(M, rows, k = 4, p = 2.5) {
  const at = lut(rows), z0 = rows[0][0], zm = rows.at(-1)[0], w = Math.max(...rows.map(r => r[3])), m = (i, q) => Math[q](...rows.map(r => r[i]));
  const f = (x, y, z) => { const [a, b, c] = at(z), h = (a - b) / 2, g = Math.max(z0 - z, z - zm, 0), q = Math.pow(Math.pow(Math.abs(x - M) / c, p) + Math.pow(Math.abs(y - b - h) / h, p), 1 / p); return Math.hypot(Math.max((q - 1) * Math.min(c, h), 0), g) + Math.min((q - 1) * Math.min(c, h), 0); };
  return Object.assign(f, { k, at, b: [M - w, z0, M + w, zm], y: m(1, 'max'), y0: m(2, 'min') });
}
// spalle, braccia lungo i fianchi e clavicole. M = linea mediana, Z = giugulo, y = quota della cute sul giugulo, low = quanto le braccia ricadono verso il letto
export function girdle(M, Z, y, low = 0) {
  const A = ADULT, ac = A.biacromial / 2, dl = A.bideltoid / 2, az = Z + A.suprasternal - A.acromial, L = low;
  return [1, -1].flatMap(s => [limb([[M + s * 4.5, y - 6.4, Z - 6.7, 4.4], [M + s * 11, y - 6.7 - L * .2, Z - 1.8, 3.7], [M + s * (ac - 2), y - 7 - L * .6, az + 1.5, 4.4]], 4.5),
    limb([[M + s * (dl - 5.4), y - 7.2 - L * .8, az + 3.5, 5.4], [M + s * (dl - 4.9), y - 7.8 - L, az + 14, 4.9], [M + s * (dl - 4.3), y - 8.6 - L, az + A.upperArm, 4.3], [M + s * (dl - 4.6), y - 8.8 - L, az + A.upperArm + A.forearm, 3], [M + s * (dl - 5), y - 9 - L, az + A.upperArm + A.forearm + A.hand * .7, 3.2]], 3),
    limb([[M + s * 1.7, y, Z + .4, .85], [M + s * 6.5, y - .4, Z - .5, .7], [M + s * 12, y - 2 - L * .3, Z - 1.4, .65], [M + s * (ac - 2.5), y - 3.2 - L * .6, az - .2, .8]], 1.6)]);
}

// ellissoide: centro, semiassi, terna di assi. k = quanto si fonde con gli altri volumi
export function egg(c, r, B = AX, k = 2) {
  const [a, b, d] = B, f = (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const u = (x * a[0] + y * a[1] + z * a[2]) / r[0], v = (x * b[0] + y * b[1] + z * b[2]) / r[1], w = (x * d[0] + y * d[1] + z * d[2]) / r[2], n = Math.hypot(u, v, w); return n < 1e-4 ? -Math.min(...r) : n * (n - 1) / Math.hypot(u / r[0], v / r[1], w / r[2]); };
  const e = i => Math.hypot(a[i] * r[0], b[i] * r[1], d[i] * r[2]); return Object.assign(f, { k, b: [c[0] - e(0), c[2] - e(2), c[0] + e(0), c[2] + e(2)], y: c[1] + e(1), y0: c[1] - e(1) });
}
// catena di coni arrotondati: [x, y, z, raggio]. flat < 1 schiaccia la sezione in verticale
export function limb(p, k = 2, flat = 1) {
  const S = p.slice(1).map((b, i) => { const a = p[i], d = [b[0] - a[0], (b[1] - a[1]) / flat, b[2] - a[2]]; return [a, d, d[0] ** 2 + d[1] ** 2 + d[2] ** 2, b[3] - a[3]]; });
  const f = (x, y, z) => { let m = 1e9; for (const [a, d, l, r] of S) { const u = x - a[0], v = (y - a[1]) / flat, w = z - a[2], t = clamp((u * d[0] + v * d[1] + w * d[2]) / l, 0, 1), s = t * t * (3 - 2 * t); m = Math.min(m, Math.hypot(u - d[0] * t, v - d[1] * t, w - d[2] * t) - a[3] - r * s); } return m * (flat < 1 ? flat : 1); };
  const e = (i, q) => Math[q > 0 ? 'max' : 'min'](...p.map(o => o[i] + q * o[3])); return Object.assign(f, { k, b: [e(0, -1), e(2, -1), e(0, 1), e(2, 1)], y: Math.max(...p.map(o => o[1] + o[3] * flat)), y0: Math.min(...p.map(o => o[1] - o[3] * flat)) });
}
// unione morbida, con la scatola che serve a poligonizzarla
export function join(L) {
  const f = (x, y, z) => { let d = L[0](x, y, z); for (let i = 1; i < L.length; i++) d = smin(d, L[i](x, y, z), L[i].k); return d; }, m = (g, q) => Math[q](...L.map(g));
  f.box = [m(p => p.b[0], 'min'), m(p => p.y0, 'min'), m(p => p.b[1], 'min'), m(p => p.b[2], 'max'), m(p => p.y, 'max'), m(p => p.b[3], 'max')]; return f;
}
// terna della testa: l verso l'orecchio sinistro, f verso il viso, a verso il vertice. turn = rotazione verso destra, tilt = estensione del collo
export function headAxes(turn, tilt) {
  const c = Math.cos(turn), s = Math.sin(turn), C = Math.cos(tilt), S = Math.sin(tilt), l = [c, s, 0], a = [0, -S, -C], f = [a[1] * l[2] - a[2] * l[1], a[2] * l[0] - a[0] * l[2], a[0] * l[1] - a[1] * l[0]]; return f[1] < 0 ? [l, f.map(v => -v), a] : [l, f, a];
}
// testa: cranio, viso, mandibola, naso. o = centro, B = terna, s = scala
export function head(o, B, s = 1, baby = 0) {
  const P = (l, f, a) => [0, 1, 2].map(i => o[i] + s * (B[0][i] * l + B[1][i] * f + B[2][i] * a)), E = (c, r, k = 2) => egg(P(...c), r.map(v => v * s), B, k * s), C = (p, k = 1.5) => limb(p.map(q => [...P(q[0], q[1], q[2]), q[3] * s]), k * s);
  if (baby) return Object.assign([E([0, -.9, 2.6], [7.4, 9.6, 8.2]), E([0, 3.4, -3.2], [5.6, 5.2, 5.4], 3), E([3.2, 5.6, -3.9], [2.5, 2.2, 2.3], 1.5), E([-3.2, 5.6, -3.9], [2.5, 2.2, 2.3], 1.5), C([[0, 7.6, -1.0, .6], [0, 8.9, -2.7, .95]], 1), E([0, 6.9, -6.9], [2, 1.7, 1.5], 1.8)], { at: P });
  // vertice a +12.2, trago a -0.9 (13.1 sotto), mento a -11.1; larghezza 15.4, lunghezza 20, zigomi 14.3: le medie di ADULT
  return Object.assign([
    E([0, -.8, 3.6], [7.7, 9.6, 8.6]), E([0, 3.0, -2.2], [6.7, 6.0, 6.6], 3), E([0, 3.4, -6.0], [4.7, 4.9, 4.0], 2.5), E([0, 2.4, -8.0], [4.2, 5.0, 3.0], 3),
    C([[5.5, -.3, -3.6, 1.4], [5.1, .2, -6.2, 1.45], [3.3, 4.6, -8.5, 1.5], [.9, 7.4, -9.4, 1.6]], 1.6), C([[-5.5, -.3, -3.6, 1.4], [-5.1, .2, -6.2, 1.45], [-3.3, 4.6, -8.5, 1.5], [-.9, 7.4, -9.4, 1.6]], 1.6), E([0, 7.6, -9.3], [2.0, 1.7, 1.7], 1.5),
    C([[-3.6, 7.8, 2.0, .9], [0, 8.5, 1.8, .9], [3.6, 7.8, 2.0, .9]]), C([[0, 8.7, 1.0, .7], [0, 10.5, -2.4, 1.1]], 1.2), E([4.3, 5.7, -1.8], [2.0, 1.7, 1.6]), E([-4.3, 5.7, -1.8], [2.0, 1.7, 1.6]), E([0, 8.2, -5.7], [2.6, 1.3, 1.5], 1.4),
  ], { at: P });
}
// orecchio sinistro: elice, antelice, trago, lobo, conca scavata. P = coordinate locali della testa -> mondo
export function ear(P, B, s = .95, c = [6.9, -1.4, -.8]) {
  const q = (f, a, l) => P(c[0] + l, c[1] + f, c[2] + a), T = (p, r, k = .25) => limb(p.map(v => [...q(v[0], v[1], v[2]), (v[3] || r) * s]), k * s), E = (f, a, l, r, k = .3) => egg(q(f, a, l), r.map(v => v * s), B, k * s);
  const u = join([
    T([[.5, .1, .1], [.9, 1.3, .35], [.55, 2.6, .55], [-.5, 3.15, .85], [-1.6, 2.6, 1.15], [-2.1, 1.3, 1.35], [-1.95, 0, 1.3], [-1.45, -1.2, 1.1], [-.8, -2.1, .85, .34]], .30), T([[.1, 2.0, .7], [-.75, 1.4, 1.05], [-1.1, .3, 1.1], [-.8, -.9, .95], [-.2, -1.35, .7]], .30, .35),
    E(-.65, .5, .45, [.42, 1.45, 2.5], .5), E(.72, -.35, .45, [.45, .38, .55]), E(-.15, -2.45, .55, [.36, .72, .85], .45), E(-.2, 0, -.5, [.9, 1.6, 2.4], .5),
  ]), hole = egg(q(-.1, -.3, .95), [.62, .78, .95].map(v => v * s), B); return Object.assign((x, y, z) => -smin(-u(x, y, z), hole(x, y, z), .18 * s), { box: u.box });
}

export class Body {
  // def: parts, torso (quota misurata del tronco), table [centro x, semilarghezza, capo, piedi], win = quattro vertici della finestra nei teli, core/band = dove comanda la cute locale (rettangolo o distanza dal suo bordo), tuck = quanto il telo scende sotto la cute lungo il bordo, sag = quanto il telo cede fra un appoggio e l'altro, it = quanto a lungo si assesta (di piu' = pieghe piu' larghe), relief = piccoli rilievi e fossette da aggiungere al corpo, solid = i fianchi li disegna il volume pieno, la griglia delle incisioni solo la parte di core, e la cute locale e' solo un rilievo da aggiungere
  constructor(def, local) {
    Object.assign(this, { y0: -13, band: 2.5, R: 62, Z: 62, kT: 2, sag: .13, it: 40, shade: 1.9, tuck: 7, table: [0, 27, -62, 62], parts: [], lift: .35 }, def); this.local = local;
    const W = this.win, m = W.reduce((s, p) => [s[0] + p[0] / W.length, s[1] + p[1] / W.length], [0, 0]); this.edges = W.map((a, i) => { const b = W[(i + 1) % W.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; if ((m[0] - a[0]) * n[0] + (m[1] - a[1]) * n[1] > 0) n = n.map(v => -v); return { a, b, n, l, i }; });
    this.bb = [Math.min(...W.map(p => p[0])), Math.max(...W.map(p => p[0])), Math.min(...W.map(p => p[1])), Math.max(...W.map(p => p[1]))];
    { const [a, b, c, d] = this.bb, S = .5, x0 = a - 4, z0 = c - 4, nx = Math.ceil((b - a + 8) / S) + 1, nz = Math.ceil((d - c + 8) / S) + 1, H = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = this.raw(x0 + i * S, z0 + j * S);
      // due passate di lisciatura: niente gradini dove la superficie e' ripida
      for (let k = 0; k < 2; k++) { const G = new Float32Array(H); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i; H[q] = G[q] * .4 + (G[q - 1] + G[q + 1] + G[q - nx] + G[q + nx]) * .15; } } this.f = { S, x0, z0, nx, nz, H }; }
    this.#cloth();
  }
  // distanza dal bordo della finestra, positiva dentro
  inside(x, z) { let d = 1e9; for (const { a, n } of this.edges) d = Math.min(d, (a[0] - x) * n[0] + (a[1] - z) * n[1]); return d; }
  // quota piu' alta del corpo sopra (x, z); y0 dove non c'e' corpo
  raw(x, z, L = this.parts) {
    let y = -99, P = L.filter(p => x > p.b[0] - 1 && x < p.b[2] + 1 && z > p.b[1] - 1 && z < p.b[3] + 1);
    if (P.length) { let t = Math.max(...P.map(p => p.y)) + .6; for (let i = 0; i < 420 && t > this.y0; i++) { let d = P[0](x, t, z); for (let j = 1; j < P.length; j++) d = smin(d, P[j](x, t, z), P[j].k); if (d < .02) { y = t; break; } t -= Math.max(d * .85, .03); } }
    if (this.torso && L === this.parts) { const t = this.torso(x, z); y = y < -90 ? t : smax(y, t, this.kT); } return Math.max(y, this.y0);
  }
  #lin(G, x, z) { const { S, x0, z0, nx, nz, H } = G, a = clamp((x - x0) / S, 0, nx - 1.001), b = clamp((z - z0) / S, 0, nz - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * nx + i; return (H[q] * (1 - u) + H[q + 1] * u) * (1 - v) + (H[q + nx] * (1 - u) + H[q + nx + 1] * u) * v; }
  // distanza dal bordo della parte comandata dalla cute locale, positiva dentro
  own(x, z) { return this.core.call ? this.core(x, z) : Math.min(x - this.core[0], this.core[1] - x, z - this.core[2], this.core[3] - z); }
  // cute: quella locale (con incisioni e rilievi del distretto) al centro, il corpo tutto attorno
  skin(x, z) {
    const k = ss(this.own(x, z), 0, this.band); if (k >= 1 && !this.solid) return this.local(x, z);
    const f = this.f; let t = x > f.x0 && z > f.z0 && x < f.x0 + (f.nx - 1) * f.S && z < f.z0 + (f.nz - 1) * f.S ? this.#lin(f, x, z) : this.raw(x, z); if (this.relief) t += this.relief(x, z); return k <= 0 ? t : this.solid ? t + k * this.local(x, z) : lerp(t, this.local(x, z), k);
  }
  // tessuto su una griglia: parte appoggiato (H), poi si tende fra gli appoggi e ricade
  #settle(H, n, nz, it) {
    let C = new Float32Array(H); for (let k = 0; k < it; k++) { const N = new Float32Array(C); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < n - 1; i++) { const q = j * n + i; N[q] = Math.max(H[q], (C[q - 1] + C[q + 1] + C[q - n] + C[q + n]) * .2 + (C[q - n - 1] + C[q - n + 1] + C[q + n - 1] + C[q + n + 1]) * .05 - this.sag); } C = N; } return C;
  }
  // over = volumi che stanno solo sotto il telo; props = rotoli e lenzuola accanto al corpo, visibili anche dentro la finestra
  #cloth() {
    const R = this.R, n = R * 2 + 1, nz = this.nz = R + this.Z + 1, H = new Float32Array(n * nz), D = new Float32Array(n * nz), [xm, hw, z0 = -62, z1 = 62] = this.table, { props = [], over = [], y0 } = this, G = H => ({ S: 1, x0: -R, z0: -R, nx: n, nz, H });
    for (let j = 0; j < nz; j++) for (let i = 0; i < n; i++) { const x = i - R, z = j - R, q = j * n + i, t = y0 - Math.max(0, Math.abs(x - xm) - hw, z0 - z, z - z1) * 2.6, u = props.length ? this.raw(x, z, props) : y0, b = this.skin(x, z), o = over.length ? this.raw(x, z, over) : y0; D[q] = Math.max(t, u > y0 + .02 ? u : -99); const h = Math.max(u, b, o); H[q] = h > y0 + .02 ? h + this.lift : t; }
    const C = this.#settle(H, n, nz, this.it), F = new Float32Array(C), A = this.ao = new Float32Array(n * nz); this.u = G(this.#settle(D, n, nz, 24));
    // dove il telo e' sospeso si formano pieghe, dove poggia resta liscio
    for (let j = 0; j < nz; j++) for (let i = 0; i < n; i++) { const q = j * n + i, x = i - R, z = j - R, g = clamp((C[q] - H[q]) / 2.5, 0, 1), w = Math.sin(x * .55 + 1.4 * Math.sin(z * .13) + .8) * Math.sin(z * .09 + x * .05 + 1) + .7 * Math.sin(z * .47 + 1.7 * Math.sin(x * .11 + 2)) * Math.sin(x * .08 - z * .04); F[q] += (.10 + .50 * g) * w; }
    // ombra propria: scurisce gli avvallamenti e i fianchi ripidi, cosi' la sagoma si legge anche con la luce frontale
    for (let j = 0; j < nz; j++) for (let i = 0; i < n; i++) { const q = j * n + i, at = (a, b) => F[clamp(j + b, 0, nz - 1) * n + clamp(i + a, 0, n - 1)]; let o = 0; for (const r of [2, 5, 9]) for (let k = 0; k < 8; k++) { const a = k * .7854; o += clamp((at(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)) - F[q]) / r, 0, 1.5); } const sl = Math.hypot(at(1, 0) - at(-1, 0), at(0, 1) - at(0, -1)) / 2; A[q] = Math.max(.42, Math.exp(-o / 24 * this.shade) * (.55 + .45 / Math.sqrt(1 + sl * sl * 1.4)) * 1.14); }
    this.c = G(F);
  }
  // pelle fuori dal rettangolo delle incisioni [x0, x1, z0, z1]: ferma, piu' rada, con le stesse quote sul bordo. over = quanto entra sotto l'altra
  around([a, b, c, d], over = 0, S = .5) {
    const [xa, xb, za, zb] = this.bb, m = 1.6, i0 = Math.min(0, Math.floor((xa - m - a) / S)), i1 = Math.max((b - a) / S, Math.ceil((xb + m - a) / S)), j0 = Math.min(0, Math.floor((za - m - c) / S)), j1 = Math.max((d - c) / S, Math.ceil((zb + m - c) / S)), nx = Math.ceil(i1 - i0) + 1, nz = Math.ceil(j1 - j0) + 1, P = [], N = [], W = [], I = [];
    const H = (x, z) => this.skin(x, z) - 3 * ss(-this.inside(x, z), .22, 1.2) - (over && x > a - over && x < b + over && z > c - over && z < d + over ? .05 : 0);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = a + (i0 + i) * S, z = c + (j0 + j) * S, gx = H(x + .25, z) - H(x - .25, z), gz = H(x, z + .25) - H(x, z - .25), l = Math.hypot(gx, .5, gz); P.push(x, H(x, z), z); N.push(-gx / l, .5 / l, -gz / l); W.push(0, 0, 0, 1); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const x = a + (i0 + i + .5) * S, z = c + (j0 + j + .5) * S; if (x > a && x < b && z > c && z < d) continue; if (this.inside(x, z) < -2) continue; const q = j * nx + i; I.push(q, q + nx, q + 1, q + 1, q + nx, q + nx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('_w', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); return g;
  }
  // telo grande, con il foro della finestra: sotto il bordo passa sotto la cute, ai lati del corpo segue il lenzuolo
  sheet() {
    const R = this.R, n = R * 2 + 1, nz = this.nz, P = [], I = [], C = new Float32Array(n * nz * 3), hole = (x, z) => !this.solid && this.inside(x, z) > 1.2 && this.skin(x, z) - this.under(x, z) > 4;
    for (let j = 0; j < nz; j++) for (let i = 0; i < n; i++) P.push(i - R, this.cloth(i - R, j - R) - .05, j - R); for (let j = 0; j < nz - 1; j++) for (let i = 0; i < n - 1; i++) { const x = i - R, z = j - R; if (hole(x, z) && hole(x + 1, z + 1) && hole(x, z + 1) && hole(x + 1, z)) continue; const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    for (let i = 0; i < P.length; i += 3) { const d = this.inside(P[i], P[i + 2]) + .45; if (d > 0) P[i + 1] = Math.max(this.under(P[i], P[i + 2]), Math.min(P[i + 1], this.skin(P[i], P[i + 2])) - Math.min(this.tuck, .5 + d * 5)); } this.ao.forEach((v, i) => C.fill(v, i * 3, i * 3 + 3));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * nz * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // asciugamani con l'orlo arrotolato lungo i lati della finestra
  towels() {
    return this.edges.filter(e => !this.noTowel?.includes(e.i)).map(({ a: A, b: Z, n, l, i: side }) => { const vert = Math.abs(n[0]) > Math.abs(n[1]), L = Math.round(Math.max(64, (l + 10) * 2.6)), N = 13, dx = (Z[0] - A[0]) / l, dz = (Z[1] - A[1]) / l, P = [], T = [], I = [], rr = side * 7.1 + A[0];
      for (let i = 0; i <= L; i++) { const s = lerp(-5, l + 5, i / L), wob = .16 * Math.sin(s * .55 + rr) + .10 * Math.sin(s * 1.37 + rr * 2) + .05 * Math.sin(s * 3.1 + rr), fat = .30 + .07 * Math.sin(s * .8 + rr); for (let j = 0; j < N; j++) { let o, h; if (j < 6) { const t = j / 5 * Math.PI * .92; o = fat * (1 - Math.cos(t)); h = -.05 + fat * 1.12 * Math.sin(t); } else { const k = (j - 5) / (N - 6); o = fat * 2 + k * 6.2; h = .16 + .05 * Math.sin(s * .9 + k * 5 + rr) * k + .10 * Math.sin(k * 9 + s * .4) * k * (1 - k) * 2 + .025 * Math.sin(s * 2.1 + j + rr); } const x = A[0] + dx * s + n[0] * (o + wob), z = A[1] + dz * s + n[1] * (o + wob); P.push(x, this.cloth(x, z) + h + .10 + (vert ? .07 : 0), z); T.push(s, j < 6 ? j * .16 : .8 + o); } }
      for (let i = 0; i < L; i++) for (let j = 0; j < N - 1; j++) { const a = i * N + j, b = a + 1, c = a + N, d = c + 1; I.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g; });
  }
  // quota del lenzuolo sotto e accanto al corpo
  under(x, z) { return this.#lin(this.u, x, z); }
  cloth(x, z) { return this.#lin(this.c, x, z); }
}
