// Membrana che si taglia davvero: foglio di punti legati da vincoli elastici. Il taglio divide i punti lungo la traiettoria
// dello strumento, la tensione che il tessuto aveva gia' apre i lembi, oltre l'allungamento di rottura il taglio si strappa da solo.
// Metodo: molle nel tratto molle, vincoli XPBD nel tratto rigido (Macklin, Mueller, Chentanez 2016, matthias-research.github.io/pages/publications/XPBD.pdf).
import * as THREE from 'three';
const { clamp, lerp, smoothstep } = THREE.MathUtils;

// Numeri misurati (cm, g, s; 1 MPa = 1e7 dyn/cm2)
export const PERICARDIO = {
  E: 3.4e7,          // pericardio umano fresco, 3,4 MPa          Lashkarinia 2018, doi 10.1007/s10439-018-2043-5
  h: .055,           // spessore 0,55 mm, quasi isotropo          Lee MC 1987, doi 10.1152/ajpheart.1987.253.1.h75
  teso: 1.36,        // in sede contro asportato: E1+E2 = 0,86 nella regione anteriore, quindi sqrt(1+0,86); cane. Chew 1993, doi 10.1152/ajpheart.1993.264.1.h97
  P: 4.3 * 1333,     // pressione pericardica 4,3 mmHg sul ventricolo destro, cane. Hamilton 1994, doi 10.1161/01.cir.90.5.2492
  rotto: 1.89,       // allungamento a rottura 89%                Schott 2022, doi 10.1177/09544119221077739
};
// Scelte per l'immagine, non misure: smorzamento, velocita' massima dei lembi, densita' dei punti.
// MASSA: i punti pesano piu' del vero (mass scaling), cosi' la tensione si propaga in modo stabile; i rapporti fra le rigidezze restano quelli misurati.
// Anche il peso e' ridotto: nella realta' e' trascurabile rispetto alla tensione, e cosi' resta.
const DAMP = 9, VMAX = 22, G = 60, MASSA = .12, H60 = 1 / 360;

export class Membrane {
  constructor(mat, { nu = 45, nv = 64, k = PERICARDIO } = {}) {
    this.nu = nu; this.nv = nv; this.k = k; const N = this.N = nu * nv + nv; this.n0 = nu * nv;
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); this.r = new Float32Array(N * 3); this.nm = new Float32Array(N * 3); this.im = new Float32Array(N).fill(1); this.a = new Float32Array(N);
    this.s = new Float32Array(nu * nv); this.cu = new Int16Array(nv); this.tw = new Uint8Array(nv); this.tri = []; this.awake = 0; this.v0 = this.v1 = -1;
    const nt = 2 * N + nv * 8, g = this.g = new THREE.BufferGeometry(), at = (n, w) => { const b = new THREE.BufferAttribute(new Float32Array(nt * w), w); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    this.A = { p: at('position', 3), n: at('normal', 3), w: at('_w', 4), r: at('aR', 3), rn: at('aRn', 3) };
    this.ix = new THREE.BufferAttribute(new Uint16Array((nu - 1) * (nv - 1) * 12 + nv * 12), 1); this.ix.setUsage(THREE.DynamicDrawUsage); g.setIndex(this.ix);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.close();
  }
  // foglio intero, senza taglio
  close() { const { nu, nv } = this; this.v0 = this.v1 = -1; this.cu.fill(-1); this.tw.fill(0); this.awake = 0; for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) this.s[v * nu + u] = u / (nu - 1) * 2 - 1; this.topo = 1; }
  get cut() { return this.v1 > this.v0; }
  dup(v) { return v > this.v0 && v < this.v1; }
  id(u, v, sd) { return sd > 0 && this.cu[v] === u && this.dup(v) ? this.n0 + v : v * this.nu + u; }
  sg(u, v) { return v < this.v0 || v > this.v1 || !this.cut ? 0 : Math.sign(u - this.cu[v]); }

  // posa di riposo: f(s, z, out) con s = -1..1 da un bordo all'altro
  pose(f, z0, z1) {
    const { nu, nv, r } = this, o = [0, 0, 0]; this.z0 = z0; this.z1 = z1; this.f = f;
    for (let v = 0; v < nv; v++) { const z = lerp(z0, z1, v / (nv - 1)); for (let u = 0; u < nu; u++) { const i = v * nu + u; f(this.s[i], z, o); r[i * 3] = o[0]; r[i * 3 + 1] = o[1]; r[i * 3 + 2] = o[2]; } const c = this.cu[v] >= 0 ? v * nu + this.cu[v] : v * nu, j = (this.n0 + v) * 3; for (let k = 0; k < 3; k++) r[j + k] = r[c * 3 + k]; }
  }
  settle() { this.p.set(this.r); this.q.set(this.r); }
  // materiale: a che punto del tessuto corrisponde ogni punto, cosi' la grana resta attaccata mentre i lembi si muovono
  skin() { this.#normals(this.r); const { A, N, r, nm } = this; for (const o of [0, N]) { A.r.array.set(r, o * 3); A.rn.array.set(nm, o * 3); } A.r.needsUpdate = A.rn.needsUpdate = true; this.dressed = 1; }

  row(z) { return (z - this.z0) / (this.z1 - this.z0) * (this.nv - 1); }
  // porta il taglio fino alla quota z, passando per la x dove si trova lo strumento
  cutTo(z, x) {
    const v = Math.round(this.row(z)); if (this.v0 < 0) { const a = clamp(v, 1, this.nv - 3); this.v0 = this.v1 = a; this.#snap(a, x); this.topo = 1; }
    while (this.v1 < Math.min(v, this.nv - 2)) { const n = this.v1 + 1, t = clamp(1 / Math.max(1, v - this.v1), 0, 1), c = this.v1 * this.nu + this.cu[this.v1]; this.#snap(n, lerp(this.r[c * 3], x, t), this.v1); this.v1 = n; this.topo = 1; }
    if (this.topo) this.awake = 2.5;
  }
  // allunga il taglio verso la testa
  cutUp(z, x) { const v = Math.max(1, Math.round(this.row(z))); if (this.v0 < 0) return; while (this.v0 > v) { const n = this.v0 - 1; this.#snap(n, x, this.v0); this.v0 = n; this.topo = 1; } if (this.topo) this.awake = 2.5; }
  // sposta sulla traiettoria il punto della riga piu' vicino, in modo che il bordo passi dove e' passata la lama
  #snap(v, x, from) {
    const { nu, r, s } = this, o = v * nu; let c = 2; for (let u = 2; u < nu - 2; u++) if (Math.abs(r[(o + u) * 3] - x) < Math.abs(r[(o + c) * 3] - x)) c = u;
    if (from !== undefined) c = clamp(c, this.cu[from] - 1, this.cu[from] + 1); c = clamp(c, 2, nu - 3);
    const i = o + c, a = r[(i - 1) * 3], b = r[(i + 1) * 3], t = clamp((x - a) / (b - a || 1), .22, .78), ds = lerp(s[i - 1], s[i + 1], t) - s[i], j = this.n0 + v, k3 = i * 3, q = [0, 0, 0];
    s[i] += ds; this.f(s[i], r[k3 + 2], q); for (let k = 0; k < 3; k++) { const d = q[k] - r[k3 + k]; r[k3 + k] = q[k]; this.p[k3 + k] += d; this.q[k3 + k] += d; r[j * 3 + k] = r[k3 + k]; this.p[j * 3 + k] = this.p[k3 + k]; this.q[j * 3 + k] = this.q[k3 + k]; }
    const A = this.A; for (const [d, e] of [[i, i], [j, i], [this.N + i, i], [this.N + j, i]]) for (let k = 0; k < 3; k++) { A.r.array[d * 3 + k] = r[e * 3 + k]; A.rn.array[d * 3 + k] = A.rn.array[e * 3 + k]; }
    A.r.needsUpdate = A.rn.needsUpdate = true; this.cu[v] = c;
  }

  // triangoli e vincoli: chi attraversa il taglio sparisce, chi ci corre sopra si raddoppia
  #build() {
    const { nu, nv, r, p, q, im } = this, T = [], C = [], L = [], K = [], R = this.rim = []; this.topo = 0;
    im.fill(1); for (let v = 0; v < nv; v++) im[v * nu] = im[v * nu + nu - 1] = 0; for (let u = 0; u < nu; u++) im[u] = im[(nv - 1) * nu + u] = 0;
    // il gemello nasce dove sta il suo punto in questo momento
    for (let v = 0; v < nv; v++) { const j = this.n0 + v, on = this.dup(v); if (on && !this.tw[v]) { const i = v * nu + this.cu[v]; for (let k = 0; k < 3; k++) { p[j * 3 + k] = p[i * 3 + k]; q[j * 3 + k] = q[i * 3 + k]; } } this.tw[v] = on ? 1 : 0; if (!on) im[j] = 0; }
    const len = (i, j) => Math.hypot(r[i * 3] - r[j * 3], r[i * 3 + 1] - r[j * 3 + 1], r[i * 3 + 2] - r[j * 3 + 2]);
    const link = (u, v, u2, v2, k) => {
      const a = this.sg(u, v), b = this.sg(u2, v2); if (a * b < 0) return; const s = a || b; if (k && this.cut) { const m = this.sg((u + u2) / 2, (v + v2) / 2); if (m * s < 0 || (!m && s && u !== u2)) return; }
      const add = q => { const i = this.id(u, v, q), j = this.id(u2, v2, q); C.push(i, j); L.push(len(i, j) / this.k.teso); K.push(k); };
      if (s) add(s); else { add(-1); if (this.id(u, v, 1) !== this.id(u, v, -1) || this.id(u2, v2, 1) !== this.id(u2, v2, -1)) add(1); }
    };
    for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) {
      if (u < nu - 1) link(u, v, u + 1, v, 0); if (v < nv - 1) { link(u, v, u, v + 1, 0); if (u < nu - 1) { link(u, v, u + 1, v + 1, 0); link(u + 1, v, u, v + 1, 0); } }
      if (u < nu - 2) link(u, v, u + 2, v, 1); if (v < nv - 2) link(u, v, u, v + 2, 1);
    }
    for (let v = 0; v < nv - 1; v++) for (let u = 0; u < nu - 1; u++) {
      const inn = this.cut && v >= this.v0 && v < this.v1, c0 = this.cu[v], c1 = this.cu[v + 1], id = (a, b, s) => this.id(a, b, s);
      if (inn && c0 !== c1 && u === Math.min(c0, c1)) {
        if (c1 > c0) T.push(id(u, v, 1), id(u + 1, v + 1, 1), id(u + 1, v, 1), id(u, v, -1), id(u, v + 1, -1), id(u + 1, v + 1, -1));
        else T.push(id(u, v, -1), id(u, v + 1, -1), id(u + 1, v, -1), id(u + 1, v, 1), id(u, v + 1, 1), id(u + 1, v + 1, 1));
      } else { const s = inn ? (u >= Math.max(c0, c1) ? 1 : -1) : 1, sA = inn ? s : v >= this.v1 || v < this.v0 ? 1 : s, a = id(u, v, sA), b = id(u + 1, v, sA), c = id(u, v + 1, sA), d = id(u + 1, v + 1, sA); (u + v) & 1 ? T.push(a, c, b, b, c, d) : T.push(a, c, d, a, d, b); }
      if (inn && u === 0) { const g = s => [id(c0, v, s), id(c1, v + 1, s)]; R.push([...g(-1), -1], [...g(1), 1]); }
    }
    this.tri = T; this.C = Uint16Array.from(C); this.L = Float32Array.from(L); this.K = Uint8Array.from(K);
    // indici: faccia esterna, faccia interna, spessore lungo il taglio
    const I = this.ix.array, N = this.N, e = 2 * N; let n = 0; for (let i = 0; i < T.length; i += 3) { I[n++] = T[i]; I[n++] = T[i + 1]; I[n++] = T[i + 2]; I[n++] = N + T[i]; I[n++] = N + T[i + 2]; I[n++] = N + T[i + 1]; }
    R.forEach((q, i) => { const o = e + i * 4, [a, b] = q[2] < 0 ? [1, 2] : [2, 1]; I[n++] = o; I[n++] = o + a; I[n++] = o + b; I[n++] = o + 3; I[n++] = o + b; I[n++] = o + a; }); this.g.setDrawRange(0, n); this.ix.needsUpdate = true;
    const W = this.A.w.array; for (let i = 0; i < N; i++) for (const [o, y] of [[i, 0], [N + i, 1]]) { W[o * 4] = 0; W[o * 4 + 1] = y; W[o * 4 + 3] = .8; }
    for (const [a, b] of R) for (const i of [a, b]) W[i * 4] = W[(N + i) * 4] = 1;
    const M = this.A.r.array, Mn = this.A.rn.array; R.forEach(([a, b], i) => { [a, b, a, b].forEach((j, h) => { const o = e + i * 4 + h; W.set([1, h > 1 ? 1 : 0, W[j * 4 + 2], .8], o * 4); for (let k = 0; k < 3; k++) { M[o * 3 + k] = r[j * 3 + k] + (k === 1 && h > 1 ? -.055 : 0); Mn[o * 3 + k] = Mn[j * 3 + k]; } }); }); this.A.w.needsUpdate = this.A.r.needsUpdate = this.A.rn.needsUpdate = true;
  }

  // un fotogramma. H(x,z): quota di cio' che sta sotto; hold(p, dt): prese, bordi fissati, pareti
  step(dt, H, hold, sub = 6) {
    if (this.topo) this.#build(); if (this.awake <= 0) return false;
    const { p, q, r, im, a, C, L, K, N, k } = this, h = Math.min(dt, 1 / 30) / sub, dmp = Math.exp(-(DAMP + 40 * smoothstep(1 - this.awake, .3, 1)) * h), vm = VMAX * h, hh = h * h, F = this.F ??= new Float32Array(N * 3), n = L.length;
    // tratto molle: la tensione in sede (Laplace, sfera di raggio 5 cm) si raggiunge al 36% ed e' una forza applicata insieme a tutti i punti;
    // oltre, il tessuto e' decine di volte piu' rigido (k.E * k.h contro k.P * 5 / 2 / 0,36) ed e' un vincolo
    const kt = MASSA * (h / H60) ** 2, l1 = k.teso, rig = 1 / (kt * k.E * k.h / (k.P * 5 / 2 / (l1 - 1))); let mv = 0;
    for (let s = 0; s < sub; s++) {
      F.fill(0);
      for (let e = 0; e < n; e++) {
        const io = C[e * 2] * 3, jo = C[e * 2 + 1] * 3, dx = p[io] - p[jo], dy = p[io + 1] - p[jo + 1], dz = p[io + 2] - p[jo + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, l0 = L[e], x = l / l0; let g;
        if (K[e]) { if (x > .97) continue; g = kt * .25 * (l - l0) / l; } else g = kt * (Math.min(x, l1) - 1) * (x < 1 ? .5 : 1) * l0 / l;
        F[io] -= dx * g; F[io + 1] -= dy * g; F[io + 2] -= dz * g; F[jo] += dx * g; F[jo + 1] += dy * g; F[jo + 2] += dz * g;
      }
      for (let i = 0; i < N; i++) { const o = i * 3; if (!im[i]) { q[o] = p[o]; q[o + 1] = p[o + 1]; q[o + 2] = p[o + 2]; continue; } for (let c = 0; c < 3; c++) { let v = (p[o + c] - q[o + c]) * dmp + F[o + c] - (c === 1 ? G * hh : 0); v = v > vm ? vm : v < -vm ? -vm : v; q[o + c] = p[o + c]; p[o + c] += v; } }
      for (let e = 0; e < n; e++) {
        if (K[e]) continue; const i = C[e * 2], j = C[e * 2 + 1], io = i * 3, jo = j * 3, dx = p[io] - p[jo], dy = p[io + 1] - p[jo + 1], dz = p[io + 2] - p[jo + 2], l2 = dx * dx + dy * dy + dz * dz, lm = L[e] * l1 * 1.01; if (l2 < lm * lm) continue;
        const wi = im[i], wj = im[j], sw = wi + wj; if (!sw) continue; const l = Math.sqrt(l2), g = (l - lm) / (sw + rig) / l; p[io] -= dx * g * wi; p[io + 1] -= dy * g * wi; p[io + 2] -= dz * g * wi; p[jo] += dx * g * wj; p[jo + 1] += dy * g * wj; p[jo + 2] += dz * g * wj;
      }
      for (let i = 0; i < N; i++) { if (!im[i]) continue; const o = i * 3, k0 = a[i]; if (k0 > 0) { p[o] += (r[o] - p[o]) * k0; p[o + 1] += (r[o + 1] - p[o + 1]) * k0; p[o + 2] += (r[o + 2] - p[o + 2]) * k0; } const y = H(p[o], p[o + 2]), d = y - p[o + 1]; if (d > 0 && d < 1.4) { p[o + 1] = y; q[o] += (p[o] - q[o]) * .12; q[o + 2] += (p[o + 2] - q[o + 2]) * .12; q[o + 1] = Math.max(q[o + 1], y - .002); } }
      hold(p, q, h);
    }
    for (let i = 0; i < N * 3; i++) { const d = Math.abs(p[i] - q[i]); if (d > mv) mv = d; }
    // dopo qualche secondo senza nuovi tagli il foglio si ferma e non costa piu' nulla
    this.vel = mv / h; this.awake -= dt * (this.vel > .35 ? .55 : 2); return true;
  }
  // allungamento piu' forte in punta al taglio, rispetto al tessuto scarico
  strain(end) { const v = end > 0 ? this.v1 : this.v0, c = this.cu[v]; if (c < 0) return 1; const { p, r, nu } = this, d = (A, i, j) => Math.hypot(A[i * 3] - A[j * 3], A[i * 3 + 1] - A[j * 3 + 1], A[i * 3 + 2] - A[j * 3 + 2]), i = v * nu + c; return this.k.teso * Math.max(d(p, i, i - 1) / d(r, i, i - 1), d(p, i, i + 1) / d(r, i, i + 1)); }

  #normals(P) { const { nm, tri: T, N } = this; nm.fill(0); for (let t = 0; t < T.length; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const o of [a, b, c]) { nm[o] += x; nm[o + 1] += y; nm[o + 2] += z; } } for (let i = 0; i < N; i++) { const o = i * 3, l = Math.hypot(nm[o], nm[o + 1], nm[o + 2]); if (l > 1e-9) { nm[o] /= l; nm[o + 1] /= l; nm[o + 2] /= l; } else nm[o + 1] = 1; } }

  // dai punti alla superficie disegnata
  draw() {
    if (this.topo) this.#build(); if (!this.dressed) this.skin(); this.#normals(this.p);
    const { p, nm, N, A } = this, P = A.p.array, M = A.n.array, t = this.k.h / 2, e = 2 * N;
    for (let i = 0; i < N * 3; i++) { P[i] = p[i] + nm[i] * t; P[N * 3 + i] = p[i] - nm[i] * t; M[i] = nm[i]; M[N * 3 + i] = -nm[i]; }
    this.rim.forEach(([a, b, s], i) => { const o = (e + i * 4) * 3, dx = p[b * 3] - p[a * 3], dy = p[b * 3 + 1] - p[a * 3 + 1], dz = p[b * 3 + 2] - p[a * 3 + 2], nx = nm[a * 3], ny = nm[a * 3 + 1], nz = nm[a * 3 + 2]; let x = dy * nz - dz * ny, y = dz * nx - dx * nz, z = dx * ny - dy * nx; const l = Math.hypot(x, y, z) || 1, g = s / l; x *= g; y *= g; z *= g; [a, b, N + a, N + b].forEach((j, h) => { for (let k = 0; k < 3; k++) P[o + h * 3 + k] = P[j * 3 + k]; M[o + h * 3] = x; M[o + h * 3 + 1] = y; M[o + h * 3 + 2] = z; }); });
    A.p.needsUpdate = A.n.needsUpdate = true;
  }
}
