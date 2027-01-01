// Il corpo attorno al campo operatorio: testa, spalle, braccia, gambe sotto i teli, e la pelle che continua oltre l'incisione.
// Le forme sono modelli umani di MakeHuman (CC0) in posa, letti da assets/bodies-3d.json; il telo e' un tessuto che si appoggia sopra e resta teso fra un appoggio e l'altro. Unita' in cm.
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

// Corpi umani interi: modelli MakeHuman (CC0) cosi' come sono, con una sola scala uguale su tutti gli assi, gia' in posa e in coordinate del campo per ogni intervento (assets/bodies-3d.json).
// Il file tiene quadrilateri, maschere (1 orecchie adulto, 2 braccia, 4 orecchie neonato) e, per ogni posa, pelle senza padiglioni e padiglioni a parte
let DB = null; const FIG = {};
export function setBodies(j) {
  const s = atob(j.dati), B = new Uint8Array(s.length); for (let i = 0; i < B.length; i++) B[i] = s.charCodeAt(i); const n = new DataView(B.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(B.subarray(4, 4 + n))); let o = 4 + n;
  const Q = new Uint16Array(B.buffer, o, h.q * 4); o += h.q * 8; const M = B.subarray(o, o + h.n); o += Math.ceil(h.n / 4) * 4; const pose = {}, take = k => { const a = Float32Array.from(new Int16Array(B.buffer, o, k * 3), v => v * h.s); o += k * 6; return a; };
  for (const [k, e, bit] of h.pose) pose[k] = { V: take(h.n), E: take(e), bit }; DB = { Q, M, pose, n: h.n, shunt: h.shunt, top: null };
}
export const bodyFrames = () => DB.shunt;
// spigoli dei quadrilateri, una volta sola: servono a raddoppiare la maglia
function edges() {
  if (DB.top) return DB.top; const { Q } = DB, n = Q.length, K = new Map(), E = [], F = new Uint32Array(n); for (let q = 0; q < n; q += 4) for (let i = 0; i < 4; i++) { const a = Q[q + i], b = Q[q + (i + 1) % 4], k = Math.min(a, b) * 65536 + Math.max(a, b); let e = K.get(k); if (e === undefined) { e = E.length / 2; K.set(k, e); E.push(a, b); } F[q + i] = e; } return DB.top = { E: Uint32Array.from(E), F };
}
function normals(P, T) { const N = new Float32Array(P.length); for (let t = 0; t < T.length; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { N[i] += x; N[i + 1] += y; N[i + 2] += z; } } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; }
const quadT = Q => { const T = new Uint32Array(Q.length * 1.5); for (let q = 0, t = 0; q < Q.length; q += 4) { T[t++] = Q[q]; T[t++] = Q[q + 1]; T[t++] = Q[q + 2]; T[t++] = Q[q]; T[t++] = Q[q + 2]; T[t++] = Q[q + 3]; } return T; };
// maglia raddoppiata che passa per tutti i vertici di partenza (le misure non cambiano): i punti nuovi seguono le normali, come nei triangoli PN
function refine(V) {
  const { E, F } = edges(), { Q, n } = DB, N = normals(V, quadT(Q)), ne = E.length / 2, nq = Q.length / 4, P = new Float32Array((n + ne + nq) * 3), T = new Uint32Array(nq * 24); P.set(V);
  for (let e = 0; e < ne; e++) { const a = E[e * 2] * 3, b = E[e * 2 + 1] * 3, x = V[b] - V[a], y = V[b + 1] - V[a + 1], z = V[b + 2] - V[a + 2], p = x * N[a] + y * N[a + 1] + z * N[a + 2], q = -(x * N[b] + y * N[b + 1] + z * N[b + 2]), o = (n + e) * 3; for (let i = 0; i < 3; i++) P[o + i] = (V[a + i] + V[b + i]) / 2 - (p * N[a + i] + q * N[b + i]) / 8; }
  for (let f = 0, t = 0; f < nq; f++) { const o = (n + ne + f) * 3, q = f * 4; for (let i = 0; i < 3; i++) { let s = 0; for (let k = 0; k < 4; k++) s += P[(n + F[q + k]) * 3 + i] / 2 - V[Q[q + k] * 3 + i] / 4; P[o + i] = s; } const c = n + ne + f; for (let k = 0; k < 4; k++) { const v = Q[q + k], a = n + F[q + k], b = n + F[q + (k + 3) % 4]; T[t++] = v; T[t++] = a; T[t++] = c; T[t++] = v; T[t++] = c; T[t++] = b; } }
  return { P, T };
}
// un passo di Catmull-Clark su una maglia di quadrilateri con bordo
function smooth({ P, Q }) {
  const n = P.length / 3, nq = Q.length / 4, E = new Map(), A = [], O = P.slice(), R = [], at = (i, c) => P[i * 3 + c]; for (let f = 0; f < nq; f++) for (let c = 0; c < 3; c++) O.push((at(Q[f * 4], c) + at(Q[f * 4 + 1], c) + at(Q[f * 4 + 2], c) + at(Q[f * 4 + 3], c)) / 4);
  const e = (a, b, f) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let i = E.get(k); if (i === undefined) { E.set(k, i = A.length); A.push([a, b, f, -1]); } else A[i][3] = f; return i; }, F = Array.from({ length: nq }, (_, f) => [0, 1, 2, 3].map(i => e(Q[f * 4 + i], Q[f * 4 + (i + 1) % 4], f)));
  for (const [a, b, f, g] of A) for (let c = 0; c < 3; c++) O.push(g < 0 ? (at(a, c) + at(b, c)) / 2 : (at(a, c) + at(b, c) + O[(n + f) * 3 + c] + O[(n + g) * 3 + c]) / 4);
  const S = new Float64Array(n * 3), K = new Uint8Array(n), B = new Uint8Array(n), G = new Float64Array(n * 3); for (const [a, b, , g] of A) { for (const v of [a, b]) for (let c = 0; c < 3; c++) S[v * 3 + c] += (at(a, c) + at(b, c)) / 2; K[a]++; K[b]++; if (g < 0) { B[a] = B[b] = 1; } } for (let f = 0; f < nq; f++) for (let i = 0; i < 4; i++) for (let c = 0; c < 3; c++) G[Q[f * 4 + i] * 3 + c] += O[(n + f) * 3 + c];
  for (let v = 0; v < n; v++) if (!B[v]) for (let c = 0; c < 3; c++) O[v * 3 + c] = (G[v * 3 + c] / K[v] + 2 * S[v * 3 + c] / K[v] + (K[v] - 3) * at(v, c)) / K[v];
  for (let f = 0; f < nq; f++) for (let i = 0; i < 4; i++) R.push(Q[f * 4 + i], n + nq + F[f][i], n + f, n + nq + F[f][(i + 3) % 4]); return { P: O, Q: R };
}
// quota piu' alta della maglia su una griglia, triangolo per triangolo
function raster(P, T, x0, z0, S, nx, nz, H = new Float32Array(nx * nz).fill(-99)) {
  for (let t = 0; t < T.length; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, ax = (P[a] - x0) / S, az = (P[a + 2] - z0) / S, bx = (P[b] - x0) / S, bz = (P[b + 2] - z0) / S, cx = (P[c] - x0) / S, cz = (P[c + 2] - z0) / S, i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), i1 = Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx))), j0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), j1 = Math.min(nz - 1, Math.floor(Math.max(az, bz, cz))); if (i0 > i1 || j0 > j1) continue; const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(d) < 1e-9) continue;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const u = ((i - ax) * (cz - az) - (cx - ax) * (j - az)) / d, v = ((bx - ax) * (j - az) - (i - ax) * (bz - az)) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const y = P[a + 1] + u * (P[b + 1] - P[a + 1]) + v * (P[c + 1] - P[a + 1]), q = j * nx + i; if (y > H[q]) H[q] = y; } } return H;
}
// un paziente in posa. map = trasformazione rigida verso un altro campo, arms = 0 se le braccia stanno sui reggibraccio, fuori dal campo
export class Figure {
  static get(name, o = {}) { const k = name + (o.key || ''); return FIG[k] ??= new Figure(name, o); }
  constructor(name, { map, arms = 1 } = {}) {
    const p = DB.pose[name], mv = V => { if (!map) return V; const W = new Float32Array(V.length); for (let i = 0; i < V.length; i += 3) W.set(map(V[i], V[i + 1], V[i + 2]), i); return W; }, V = mv(p.V), R = refine(V); this.P = R.P; this.T = arms ? R.T : R.T.filter((v, i) => { const q = (i / 24 | 0) * 4; return !(DB.M[DB.Q[q]] & 2 || DB.M[DB.Q[q + 1]] & 2 || DB.M[DB.Q[q + 2]] & 2 || DB.M[DB.Q[q + 3]] & 2); });
    // padiglioni: stessi vertici della pelle, al loro posto vero
    const W = new Float32Array(V), E = mv(p.E); for (let i = 0, k = 0; i < DB.n; i++) if (DB.M[i] & p.bit) { W.set(E.subarray(k, k + 3), i * 3); k += 3; } this.W = W; this.V = V; this.bit = p.bit;
  }
  grid(x0, z0, S, nx, nz, ears) { const H = raster(this.P, this.T, x0, z0, S, nx, nz); if (ears) { const e = this.ears(); raster(e.P, e.T, x0, z0, S, nx, nz, H); } return H; }
  // maglia dei soli padiglioni, lisciata: resta cio' che si stacca dalla pelle della testa, il resto affonda sotto e dove non sporge nulla non c'e'
  ears() {
    if (this.e) return this.e; const { Q, M } = DB, QT = quadT(Q), N = normals(this.W, QT), N0 = normals(this.V, QT), m = new Map(), P = [], q = [], h = v => { let d = 0; for (let c = 0; c < 3; c++) d += (this.W[v * 3 + c] - this.V[v * 3 + c]) * N0[v * 3 + c]; return Math.abs(d); }; for (let f = 0; f < Q.length; f += 4) { let k = 0; for (let i = 0; i < 4; i++) k = Math.max(k, M[Q[f + i]] & this.bit ? h(Q[f + i]) : 0); if (k < .08) continue; for (let i = 0; i < 4; i++) { const v = Q[f + i]; let n = m.get(v); if (n === undefined) { m.set(v, n = m.size); const s = M[v] & this.bit ? .14 * (1 - ss(h(v), .06, .3)) : .14; for (let c = 0; c < 3; c++) P.push(this.W[v * 3 + c] - N[v * 3 + c] * s); } q.push(n); } }
    let r = { P, Q: q }; for (let i = 0; i < 3; i++) r = smooth(r); return this.e = { P: Float32Array.from(r.P), T: quadT(Uint32Array.from(r.Q)) };
  }
  earGeo(side) { const { P, T } = this.ears(); return geometry(P, T, t => !side || side(P[T[t] * 3], P[T[t] * 3 + 1], P[T[t] * 3 + 2])); }
  // pelle vera attorno al campo: keep dice quali vertici tenere, sink quanto affondano lungo la normale, drop quanto scendono in verticale
  geo(keep, sink, drop) { const { P, T } = this, N = normals(P, T), n = P.length / 3, K = new Uint8Array(n), D = new Float32Array(P); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if ((K[i] = keep(x, y, z) ? 1 : 0) && sink) { const s = sink(x, y, z); for (let k = 0; k < 3; k++) D[i * 3 + k] -= N[i * 3 + k] * s; } if (drop) D[i * 3 + 1] -= drop(x, y, z); } return geometry(D, T, t => K[T[t]] || K[T[t + 1]] || K[T[t + 2]], N); }
}
function geometry(P, T, ok, N = normals(P, T)) {
  const m = new Map(), p = [], n = [], I = []; for (let t = 0; t < T.length; t += 3) if (ok(t)) for (let k = 0; k < 3; k++) { const v = T[t + k]; let i = m.get(v); if (i === undefined) { i = m.size; m.set(v, i); p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); n.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); } I.push(i); }
  const g = new THREE.BufferGeometry(), w = new Float32Array(m.size * 4); for (let i = 3; i < w.length; i += 4) w[i] = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('_w', new THREE.BufferAttribute(w, 4)); g.setIndex(I); return g;
}

export class Body {
  // def: parts, torso (quota misurata del tronco), table [centro x, semilarghezza, capo, piedi], win = quattro vertici della finestra nei teli, core/band = dove comanda la cute locale (rettangolo o distanza dal suo bordo), tuck = quanto il telo scende sotto la cute lungo il bordo, sag = quanto il telo cede fra un appoggio e l'altro, it = quanto a lungo si assesta (di piu' = pieghe piu' larghe), relief = piccoli rilievi e fossette da aggiungere al corpo, solid = i fianchi li disegna il volume pieno, la griglia delle incisioni solo la parte di core, e la cute locale e' solo un rilievo da aggiungere
  constructor(def, local) {
    Object.assign(this, { y0: -13, band: 2.5, R: 62, Z: 62, kT: 2, sag: .13, it: 40, shade: 1.9, tuck: 7, table: [0, 27, -62, 62], parts: [], lift: .35 }, def); this.local = local;
    const W = this.win, m = W.reduce((s, p) => [s[0] + p[0] / W.length, s[1] + p[1] / W.length], [0, 0]); this.edges = W.map((a, i) => { const b = W[(i + 1) % W.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; if ((m[0] - a[0]) * n[0] + (m[1] - a[1]) * n[1] > 0) n = n.map(v => -v); return { a, b, n, l, i }; });
    this.bb = [Math.min(...W.map(p => p[0])), Math.max(...W.map(p => p[0])), Math.min(...W.map(p => p[1])), Math.max(...W.map(p => p[1]))];
    { const [a, b, c, d] = this.bb, S = this.fig ? .25 : .5, x0 = a - 4, z0 = c - 4, nx = Math.ceil((b - a + 8) / S) + 1, nz = Math.ceil((d - c + 8) / S) + 1, H = new Float32Array(nx * nz); this.fw = this.fig?.grid(x0, z0, S, nx, nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = Math.max(this.fw ? this.fw[j * nx + i] : -99, this.fig && !this.parts.length ? this.y0 - 2.5 : this.raw(x0 + i * S, z0 + j * S, this.parts, 1));
      // dove non c'e' corpo la pelle scende sotto il lenzuolo, cosi' le due superfici non si toccano mai
      // due passate di lisciatura: niente gradini dove la superficie e' ripida
      for (let k = 0; k < 2; k++) { const G = new Float32Array(H); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i; H[q] = G[q] * .4 + (G[q - 1] + G[q + 1] + G[q - nx] + G[q + nx]) * .15; } } this.f = { S, x0, z0, nx, nz, H }; }
    this.#cloth();
  }
  // distanza dal bordo della finestra, positiva dentro
  inside(x, z) { let d = 1e9; for (const { a, n } of this.edges) d = Math.min(d, (a[0] - x) * n[0] + (a[1] - z) * n[1]); return d; }
  // quota piu' alta del corpo sopra (x, z); y0 dove non c'e' corpo
  raw(x, z, L = this.parts, bare = 0) {
    let y = L === this.parts && this.fig && !bare ? this.#far(x, z) : -99, P = L.filter(p => x > p.b[0] - 1 && x < p.b[2] + 1 && z > p.b[1] - 1 && z < p.b[3] + 1);
    if (P.length) { let t = Math.max(...P.map(p => p.y)) + .6; for (let i = 0; i < 420 && t > Math.max(this.y0, y); i++) { let d = P[0](x, t, z); for (let j = 1; j < P.length; j++) d = smin(d, P[j](x, t, z), P[j].k); if (d < .02) { y = t; break; } t -= Math.max(d * .85, .03); } }
    if (this.torso && L === this.parts) { const t = this.torso(x, z); y = y < -90 ? t : smax(y, t, this.kT); } return Math.max(y, this.y0);
  }
  // corpo intero a mezzo centimetro, per tutto cio' che sta fuori dalla finestra
  #far(x, z) { const R = this.R + 2, G = this.ff ??= { S: .5, x0: -R, z0: -R, nx: R * 4 + 1, nz: (R + this.Z + 2) * 2 + 1 }; G.H ??= this.fig.grid(G.x0, G.z0, G.S, G.nx, G.nz, 1).map(v => Math.max(v, this.y0)); return this.#lin(G, x, z); }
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
  around([a, b, c, d], over = 0, S = this.fig ? .25 : .5) {
    const [xa, xb, za, zb] = this.bb, m = 1.6, i0 = Math.min(0, Math.floor((xa - m - a) / S)), i1 = Math.max((b - a) / S, Math.ceil((xb + m - a) / S)), j0 = Math.min(0, Math.floor((za - m - c) / S)), j1 = Math.max((d - c) / S, Math.ceil((zb + m - c) / S)), nx = Math.ceil(i1 - i0) + 1, nz = Math.ceil(j1 - j0) + 1, P = [], N = [], W = [], I = [];
    const Q = (x, z) => this.skin(x, z) - 3 * ss(-this.inside(x, z), .22, 1.2), giu = (x, z, l) => over && x > a - over && x < b + over && z > c - over && z < d + over ? Math.min(.6, .012 * l / .5 + .05 * Math.max(0, l / .5 - 1.5)) : 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = a + (i0 + i) * S, z = c + (j0 + j) * S, gx = Q(x + .25, z) - Q(x - .25, z), gz = Q(x, z + .25) - Q(x, z - .25), l = Math.hypot(gx, .5, gz); P.push(x, Q(x, z) - giu(x, z, l), z); N.push(-gx / l, .5 / l, -gz / l); W.push(0, 0, 0, 1); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const x = a + (i0 + i + .5) * S, z = c + (j0 + j + .5) * S; if (x > a && x < b && z > c && z < d) continue; if (this.inside(x, z) < -2) continue; const q = j * nx + i; I.push(q, q + nx, q + 1, q + 1, q + nx, q + nx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('_w', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); return g;
  }
  // telo grande, con il foro della finestra: sotto il bordo passa sotto la cute, ai lati del corpo segue il lenzuolo
  sheet() {
    const R = this.R, n = R * 2 + 1, nz = this.nz, P = [], I = [], C = new Float32Array(n * nz * 3), hole = (x, z) => !this.solid && this.inside(x, z) > 1.2 && this.skin(x, z) - this.under(x, z) > 4;
    for (let j = 0; j < nz; j++) for (let i = 0; i < n; i++) P.push(i - R, this.cloth(i - R, j - R) - .05, j - R); for (let j = 0; j < nz - 1; j++) for (let i = 0; i < n - 1; i++) { const x = i - R, z = j - R; if (hole(x, z) && hole(x + 1, z + 1) && hole(x, z + 1) && hole(x + 1, z)) continue; const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    // dove il corpo finisce a strapiombo conta il punto piu' basso li' attorno: il lenzuolo non taglia mai la pelle
    const giu = (x, z) => { let m = this.skin(x, z); if (this.fig) { let l = m; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) l = Math.min(l, this.skin(x + a, z + b)); if (l < this.y0) m = l; } return m; };
    for (let i = 0; i < P.length; i += 3) { const d = this.inside(P[i], P[i + 2]) + .45; if (d > 0) P[i + 1] = Math.max(this.under(P[i], P[i + 2]), Math.min(P[i + 1], giu(P[i], P[i + 2])) - Math.min(this.tuck, .5 + d * 5)); } this.ao.forEach((v, i) => C.fill(v, i * 3, i * 3 + 3));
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
