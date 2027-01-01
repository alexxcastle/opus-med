// Distretto operatorio generico fuori dal torace: cute con una o piu' incisioni rettilinee, pareti a strati, fondo, guaina, teli, sangue.
// Coordinate in cm come nel resto del gioco (+x sinistra del paziente, +y su, -z testa). Ogni incisione ha un suo riferimento (u trasversale, v lungo il taglio).
import * as THREE from 'three';
import { U, tissue } from '../tissue.js';
import { MAT, pipe } from '../tools.js';
import { net, topY } from '../iso.js';
import { Body } from '../body.js';
const { clamp, lerp, smoothstep: ss } = THREE.MathUtils;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const to = (v, t, r, dt) => { const d = t - v; return Math.abs(d) < 1e-3 ? t : v + d * (1 - Math.exp(-r * dt)); };
const DS = { side: THREE.DoubleSide };
export const COL = {
  art: [[.50, .20, .14], [.74, .44, .32]], ven: [[.060, .014, .040], [.21, .058, .115]], innesto: [[.44, .15, .15], [.66, .34, .31]], innestoV: [[.24, .070, .10], [.46, .20, .22]],
};

export class Cut {
  constructor(o) { Object.assign(this, { s: 0, b: 0, ts: 0, tb: 0, front: -1.3, close: -1.4, gape: .55, fat: 1.1, dip: .5, W: 2.7, side: [3.1, 3.1] }, o); const l = Math.hypot(...o.dir); this.sn = o.dir[0] / l; this.cs = o.dir[1] / l; }
  // da (u cm, v cm) a mondo e ritorno
  X(u, v) { return this.x + u * this.cs + v * this.sn; }
  Z(u, v) { return this.z - u * this.sn + v * this.cs; }
  uv(x, z) { const dx = x - this.x, dz = z - this.z; return [dx * this.cs - dz * this.sn, dx * this.sn + dz * this.cs]; }
  get half() { return lerp(this.gape * this.s, this.W, this.b); }
  prof(v) { const a = Math.abs(v); return a >= 1 ? 0 : Math.pow(1 - Math.pow(a, 2.6), .6); }
  w(v) { return this.prof(v) * this.half * ss((this.front - v) * this.L, 0, 1.2) * (1 - ss((this.close - v) * this.L, -.2, .9)); }
}

// nastro muscolare: tubo a sezione ellittica lungo una curva
export function belt(pts, rx, ry, mat, seg = 60, rad = 20) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), P = [], I = [], up = V(0, 1, 0), s = V(0, 0, 0), t = V(0, 0, 0), p = V(0, 0, 0);
  for (let i = 0; i <= seg; i++) { const k = i / seg; c.getPointAt(k, p); c.getTangentAt(k, t); s.crossVectors(up, t).normalize(); const n = V(0, 0, 0).crossVectors(t, s), e = .72 + .28 * Math.sin(Math.PI * clamp(k * 1.1 - .05, 0, 1)); for (let j = 0; j < rad; j++) { const a = j / rad * 6.2832, x = Math.cos(a) * rx * e, y = Math.sin(a) * ry * e * (1 + .05 * Math.sin(k * 23 + a * 2)); P.push(p.x + s.x * x + n.x * y, p.y + s.y * x + n.y * y, p.z + s.z * x + n.z * y); if (i < seg) { const q = i * rad + j, r = i * rad + (j + 1) % rad; I.push(q, r, q + rad, r, r + rad, q + rad); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, mat);
}

export class Region {
  constructor(p, hand, variant) {
    this.p = p; this.hand = hand; this.variant = variant; this.g = new THREE.Group(); this.g.visible = false; p.g.parent.add(this.g); this.o = {}; this.solid = new Set(); this.metal = new Set(); this.v = {}; this.tg = {}; this.pins = Array.from({ length: 6 }, () => new THREE.Vector4(0, -90, 0, 0)); this.rims = {}; this.dirty = 1; this.sheaths = [];
    this.un = { uPul: { value: new THREE.Vector2() }, uPin: { value: this.pins }, uAth: { value: new THREE.Vector4(0, -90, 0, 1) }, uAthK: { value: 0 } };
    this.setup(); this.body = this.anatomy ? new Body(this.anatomy(), (x, z) => this.skin0(x, z)) : null; this.#skin(); if (this.body) this.#around(); this.cuts.forEach(c => this.#wall(c)); this.#drapes(); this.#pool(); this.build(); this.sheaths.forEach(s => this.#sheath(s));
    this.bs = this.cuts.flatMap(c => Array.from({ length: Math.round(c.L * 3) }, (_, i) => ({ c, v: lerp(-.92, .92, Math.random()), q: i % 2 ? 1 : -1, w: .10 + Math.random() ** 5 * (c.small ? .8 : 2.6), f: Math.random() * 6, t: 0 })));
    this.refresh(); this.g.updateMatrixWorld(true);
  }

  // --- aiuti per costruire
  add(n, o, kind = 'solid') { o.visible = false; o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } }); this.g.add(o); if (kind === 'solid') this.solid.add(o); else if (kind === 'metal') this.metal.add(o); return this.o[n] = o; }
  group(...a) { const g = new THREE.Group(); g.add(...a); return g; }
  vessel(col, ex = {}) { return tissue('arteria', { uCa: { value: new THREE.Color(...col[0]) }, uCb: { value: new THREE.Color(...col[1]) }, ...this.un, ...ex }, { ...DS, ccr: .14, bump: .8 }); }
  flesh(dir) { return tissue('muscolo', { uFib: { value: V(...dir).normalize() } }, { hw: false, ccr: .18, wet: .85 }); }
  get nerve() { return this._n ??= tissue('nervo', {}, { hw: false, ccr: .12 }); }
  iso(f, h, mat, w, box) { const b = box || f.box, m = .35; return new THREE.Mesh(net(f, [b[0] - m, b[1] - m, b[2] - m, b[3] + m, b[4] + m, b[5] + m], h, w), mat); }
  // laccio di silicone attorno a un vaso: anello e due capi che escono dalla ferita
  loop(cut, c, axis, r, col, q = 1, dv = 0) {
    const m = this.#rub(col), a = axis.clone().normalize(), sd = V(0, 1, 0).cross(a).normalize(), up = V(0, 0, 0).crossVectors(a, sd), ring = []; if (sd.x * cut.cs - sd.z * cut.sn < 0 !== q < 0) sd.negate();
    for (let i = 0; i <= 22; i++) { const t = Math.PI * (.36 + 2 * i / 22); ring.push(c.clone().addScaledVector(sd, Math.cos(t) * (r + .06)).addScaledVector(up, Math.sin(t) * (r + .06)).addScaledVector(a, (i / 22 - .5) * .12)); }
    const [u0, v0] = cut.uv(c.x, c.z), tail = j => { const s = j ? .16 : -.10, e = q * (cut.W * cut.prof((v0 + dv) / cut.L) + .5), P = (u, v, y) => { const x = cut.X(u, v), z = cut.Z(u, v); return V(x, y ?? this.ground(x, z) + .55, z); }, lip = this.skinY(cut.X(e, v0 + dv), cut.Z(e, v0 + dv)) + .72, on = (a, b) => { const u = e + q * a, v = v0 + dv * (1 + a * .16) + s * (1.4 + a * .62), x = cut.X(u, v), z = cut.Z(u, v), W = this.win; return V(x, x > W[0] && x < W[1] ? Math.max(this.skinY(x, z), this.ground(x, z)) + .10 + b + .75 * ss(1.3 - Math.min(Math.abs(x - W[0]), Math.abs(x - W[1])), 0, .9) : this.ground(x, z) + .82, z); }; return [P(lerp(u0, e, .35), v0 + s + dv * .3, lerp(c.y + r, lip, .55)), P(e, v0 + dv + s, lip), on(1.4, .12), on(2.4, 0), on(3.4, 0), on(4.6, .05), on(5.8, .1), on(7.2, 0), on(8.6, 0)]; };
    return this.group(pipe([...tail(0).reverse(), ...ring, ...tail(1)], .052, m, 170, 7));
  }
  #rub(c) { return (this._r ??= {})[c] ??= new THREE.MeshPhysicalMaterial({ color: c, roughness: .34, clearcoat: .5 }); }
  // bulldog: due ganasce sottili di traverso sul vaso, molla e anelli da un lato
  bulldog(c, ang, len = 1.5, k = 1) {
    const M = MAT.fieldSteel, G = new THREE.Group(), box = (l, h, w, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), M); m.position.set(x, y, 0); return m; };
    for (const s of [1, -1]) { const a = this.group(box(len, .075, .15, 0, 0), box(.95, .10, .13, -len / 2 - .42, .03 * s)); a.position.y = .085 * s; a.children[1].rotation.z = -.20 * s; G.add(a); }
    const r = new THREE.Mesh(new THREE.TorusGeometry(.16, .045, 8, 20), M); r.position.set(-len / 2 - .02, 0, 0); G.add(r); for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .05, 20), M); p.position.set(-len / 2 - .95, .22 * s, 0); G.add(p); }
    G.position.copy(c); G.rotation.y = ang; G.scale.setScalar(k); return G;
  }
  // clamp vascolare angolato: il modello lungo ridotto, ganasce di traverso sul vaso
  clampBig(c, Y, X, k = .62) { const S = this.hand.src, q = this.group(S.clamp_a.clone(), S.clamp_b.clone()); q.children.forEach(o => { o.position.set(0, 0, 0); o.traverse(m => { if (m.material === MAT.steel || m.material === MAT.steel_dark) m.material = MAT.fieldSteel; }); }); Y = Y.clone().normalize(); X = X.clone().addScaledVector(Y, -X.dot(Y)).normalize(); q.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, V(0, 0, 0).crossVectors(X, Y))); q.scale.setScalar(k); q.position.copy(c).addScaledVector(Y, -.95 * k); return this.group(q); }
  // divaricatore autostatico: due bracci incernierati fuori dalla ferita, denti che agganciano i margini. dn = lunghezza dei denti
  weitlaner(cut, end, reach = .30, dn = 1) {
    const M = MAT.fieldSteel, G = new THREE.Group(), arms = [], hv = end * (cut.L + 2.1), tip = end * cut.L * reach, L = Math.abs(hv - tip), dz = -end; const hx = cut.X(0, hv), hz = cut.Z(0, hv);
    for (const q of [1, -1]) { const A = new THREE.Group(); A.add(pipe([[0, 0, 0], [q * .10, .05, dz * L * .3], [q * .06, .05, dz * L * .75], [0, 0, dz * L]], .13, M, 40, 8)); for (let i = 0; i < 4; i++) { const z = dz * (L - .15 - i * .42); A.add(pipe([[0, 0, z], [-q * .10, -.35 * dn, z], [-q * .04, -.85 * dn, z], [q * .22 * (dn < 1 ? .7 : 1), -1.08 * dn, z]], .055, M, 14, 6)); } A.add(pipe([[0, 0, 0], [-q * .25, .02, -dz * 1.6], [-q * .75, .02, -dz * 3.4]], .12, M, 20, 8)); const r = new THREE.Mesh(new THREE.TorusGeometry(.72, .12, 8, 26), M); r.rotation.x = Math.PI / 2; r.position.set(-q * 1.05, .02, -dz * 4.1); A.add(r); G.add(A); arms.push([A, q, L]); }
    const h = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, .34, 20), M); G.add(h); const y = this.ground(hx, hz); G.position.set(hx, y + .5, hz); G.rotation.y = Math.atan2(cut.sn, cut.cs); G.userData = { cut, arms, tip, dz, y, hv }; (this.wt ??= []).push(G); return G;
  }

  // --- cute
  lift(x, z) { let y = 0; for (const c of this.cuts) { if (c.b + c.s < .01) continue; const [u, v] = c.uv(x, z), t = v / c.L; if (Math.abs(t) > 1.05) continue; const w = c.w(t), d = Math.abs(u) - w; if (d < 3) y += c.prof(t) * (.30 * c.b + .06 * c.s) * Math.exp(-d * d / 1.7) * (w > .02 ? 1 : 0); } return y; }
  // skin0 e' la cute del distretto; attorno continua il corpo
  skinY(x, z) { return this.body ? this.body.skin(x, z) : this.skin0(x, z); }
  // distanza dal bordo della finestra nei teli, positiva dentro
  inside(x, z) { if (this.body) return this.body.inside(x, z); const W = this.win; return Math.min(x - W[0], W[1] - x, z - W[2], W[3] - z); }
  skinH(x, z) { return this.skinY(x, z) + this.lift(x, z) + (this.bump?.(x, z) || 0); }
  #skin() {
    const [x0, x1, z0, z1] = this.B, S = .25, nx = Math.round((x1 - x0) / S) + 1, nz = Math.round((z1 - z0) / S) + 1, g = new THREE.BufferGeometry(), n = nx * nz, W = new Float32Array(n * 4); for (let i = 0; i < n; i++) W[i * 4 + 3] = 1;
    // quote a riposo, calcolate una volta sola. on: 0 dove la pelle la disegna il volume pieno del corpo
    const y = new Float32Array(n), on = new Uint8Array(n).fill(1); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * S, z = z0 + j * S, q = j * nx + i; y[q] = this.skinY(x, z) - 3 * ss(-this.inside(x, z), .22, 1.2); if (this.body?.solid) { const o = this.body.own(x, z); if (o < -.8) on[q] = 0; else y[q] -= .15 * (1 - ss(o, -.8, -.4)); } } this.sk = { nx, nz, S, x0, z0, y, on };
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('_w', new THREE.BufferAttribute(W, 4));
    const vec = () => Array.from({ length: 4 }, () => new THREE.Vector4()); this.su = { uCA: { value: vec() }, uCB: { value: vec() }, uInk: { value: new THREE.Vector4() }, uMap: { value: new THREE.Vector4() }, uMapOn: { value: 0 }, ...(this.hair && { uHair: { value: this.hair } }) }; this.cuts.forEach((c, i) => this.su.uCA.value[i].set(c.x, c.z, c.sn, c.cs));
    this.skin = new THREE.Mesh(g, tissue('cute', this.su, { ...DS, wet: .75, ccr: .2 })); this.skin.castShadow = this.skin.receiveShadow = true; this.skin.frustumCulled = false; this.g.add(this.skin);
    const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position); this.skinHm = new THREE.Mesh(h, this.skin.material); this.skinHm.visible = false; this.g.add(this.skinHm);
  }
  // --- il corpo oltre la griglia delle incisioni
  #around() { const m = this.skin.material; for (const s of this.body.solids || []) this.still(s.isBufferGeometry ? new THREE.Mesh(s, m) : this.iso(s[0], s[1], m, () => [0, 0, 0, 1])); if (!this.body.solid) this.still(new THREE.Mesh(this.body.around(this.B), m)); }
  still(m) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.g.add(m); (this.fixed ??= []).push(m); return m; }
  // --- pareti e fondo
  #wall(c) {
    const NV = c.small ? 40 : 96, L = []; for (let j = 0; j < 4; j++) L.push(.80 + j * .085); for (let j = 0; j < 9; j++) L.push(1.25 + j * .125); for (let j = 0; j < 3; j++) L.push(2.42 + j * .11); for (let j = 0; j < 8; j++) L.push(3); const NU = L.length, NB = 26, nW = NV * NU * 2, n = nW + NV * NB, A = new Float32Array(n), W = new Float32Array(n * 4), I = [];
    for (let s = 0; s < 2; s++) for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) { const i = (s * NV + v) * NU + u; A[i] = L[u] === 3 ? c.side[s] : L[u]; W[i * 4 + 3] = lerp(1, .60, u / NU); if (v < NV - 1 && u < NU - 1) { const a = i, b = i + 1, d = i + NU, e = d + 1; s ? I.push(a, d, b, b, d, e) : I.push(a, b, d, b, e, d); } }
    for (let v = 0; v < NV; v++) for (let u = 0; u < NB; u++) { const i = nW + v * NB + u; A[i] = c.bed ?? 4.7; W[i * 4 + 3] = lerp(.5, .66, Math.abs(u / (NB - 1) * 2 - 1)); if (v < NV - 1 && u < NB - 1) { const a = i, b = i + 1, d = i + NB, e = d + 1; I.push(a, d, b, b, d, e); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aL', new THREE.BufferAttribute(A, 1)); g.setAttribute('_w', new THREE.BufferAttribute(W, 4)); g.setIndex(I); c.dim = { NV, NU, NB, L, nW };
    c.mesh = new THREE.Mesh(g, tissue('parete', { uFib: { value: V(c.sn, .05, c.cs) } }, { ...DS, ccr: .17, wet: .85 })); c.mesh.castShadow = c.mesh.receiveShadow = true; c.mesh.frustumCulled = false; this.g.add(c.mesh);
  }
  // profondita' del fondo e semilarghezza al fondo, per v normalizzato
  floor(c, t) { const w = c.w(t), o = clamp(w * 2.2, 0, 1), y = this.skinY(c.X(0, t * c.L), c.Z(0, t * c.L)); return { w, o, wf: w * lerp(.5, .82, c.b), y, d: lerp(Math.min(1, y - c.floor), y - c.floor, c.b) * o }; }
  bedY(c, u, t, F = this.floor(c, t)) { const k = clamp(u / (F.wf || 1), -1, 1); return F.y - F.d - c.dip * c.b * F.o * (1 - k * k) + .10 * F.o * Math.sin(u * 2.1 + t * c.L * 1.3) * (1 - k * k); }
  #wallUp(c) {
    const { NV, NU, NB, L, nW } = c.dim, P = c.mesh.geometry.attributes.position.array, put = (i, u, y, v) => { P[i * 3] = c.X(u, v); P[i * 3 + 1] = y; P[i * 3 + 2] = c.Z(u, v); };
    for (let v = 0; v < NV; v++) { const t = lerp(-1.02, 1.02, v / (NV - 1)), vc = t * c.L, F = this.floor(c, t), { w, o, wf, d } = F;
      for (let s = 0; s < 2; s++) { const q = s ? 1 : -1, ys = this.skinH(c.X(q * (w + .03), vc), c.Z(q * (w + .03), vc)), y1 = F.y - d, fd = Math.min(c.fat, d * .62), wo = .16 * Math.sin(vc * 1.7 + q * 2 + c.x) + .08 * Math.sin(vc * 4.1 + q);
        for (let j = 0; j < NU; j++) { const l = L[j]; let u, y; if (w < .004) { u = 0; y = ys - .03; }
          else if (l < 1.1) { const k = (l - .8) / .255; u = w + .05 - .17 * k * o; y = ys - .03 + (.09 * Math.sin(k * 3.1) - .17 * k) * o; }
          else if (l < 2.3) { const k = (l - 1.25) / 1; u = lerp(w - .13 * o, lerp(w, wf, .42), k) - (.13 + wo * .5) * Math.sin(k * 3.1) * o; y = ys - .20 * o - (fd - .1) * k; }
          else if (l < 2.7) { const k = (l - 2.42) / .22; u = lerp(w, wf, .42 + .10 * k) - .05 * o * Math.sin(k * 3.1); y = ys - .12 * o - fd - .06 * k * o; }
          else { const k = (j - (NU - 8)) / 7; u = lerp(lerp(w, wf, .52), wf, k) - .12 * o * Math.sin(k * 3.1) * (1 + wo); y = lerp(ys - .2 * o - fd, y1, k); }
          put((s * NV + v) * NU + j, q * Math.max(u, 0), y, vc); } }
      for (let j = 0; j < NB; j++) { const u = (j / (NB - 1) * 2 - 1) * wf; put(nW + v * NB + j, u, w < .004 ? F.y - .04 : this.bedY(c, u, t, F), vc); } }
    c.mesh.geometry.attributes.position.needsUpdate = true; c.mesh.geometry.computeVertexNormals(); c.mesh.visible = c.half > .01 && c.front > -1;
  }
  // --- guaina: membrana tesa sopra i vasi, che si apre lungo una linea. s: { cut, cover: [sdf], u0(v), k (nome della variabile di apertura), L }
  #sheath(s) {
    const NV = 70, NU = 20, n = NV * NU * 2, I = [], W = new Float32Array(n * 4), c = s.cut; for (let i = 0; i < n; i++) W[i * 4 + 3] = .85; for (let q = 0; q < 2; q++) for (let v = 0; v < NV - 1; v++) for (let u = 0; u < NU - 1; u++) { const a = (q * NV + v) * NU + u, b = a + 1, d = a + NU, e = d + 1; q ? I.push(a, d, b, b, d, e) : I.push(a, b, d, b, e, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('_w', new THREE.BufferAttribute(W, 4)); g.setIndex(I); s.dim = { NV, NU }; s.f = -1.3; s.m = 0;
    s.mesh = new THREE.Mesh(g, tissue('peri', { uTent: { value: 0 } }, { ...DS, wet: 1, ccr: .13 })); s.mesh.castShadow = s.mesh.receiveShadow = true; s.mesh.frustumCulled = false; this.g.add(s.mesh);
    // quota dei vasi coperti, lisciata
    const nu = 31, nv = 57, U0 = -c.W, V0 = -c.L; let H = new Float32Array(nu * nv); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const u = U0 + i / (nu - 1) * c.W * 2, v = V0 + j / (nv - 1) * c.L * 2; let y = -9; for (const f of s.cover) y = Math.max(y, topY(f, c.X(u, v), c.Z(u, v))); H[j * nu + i] = Math.max(y, c.floor - c.dip); }
    for (let k = 0; k < 7; k++) { const G = new Float32Array(H); for (let j = 1; j < nv - 1; j++) for (let i = 1; i < nu - 1; i++) { const q = j * nu + i; G[q] = Math.max(H[q] - .012, (H[q - 1] + H[q + 1] + H[q - nu] + H[q + nu]) / 4); } H = G; }
    s.top = (u, v) => { const a = clamp((u - U0) / c.W / 2 * (nu - 1), 0, nu - 1.01), b = clamp((v - V0) / c.L / 2 * (nv - 1), 0, nv - 1.01), i = a | 0, j = b | 0, f = a - i, h = b - j, q = j * nu + i; return lerp(lerp(H[q], H[q + 1], f), lerp(H[q + nu], H[q + nu + 1], f), h); };
  }
  sheathY(s, u, t) { const F = this.floor(s.cut, t), k = Math.abs(u) / (F.wf || 1); return Math.max(lerp(Math.max(s.top(u, t * s.cut.L) + .10, this.bedY(s.cut, u, t, F) + .12), F.y - F.d + .45 * F.o, ss(k, .80, 1.05)), F.y - 9); }
  #sheathUp(s) {
    const { NV, NU } = s.dim, c = s.cut, P = s.mesh.geometry.attributes.position.array; s.mesh.visible = c.b > .05 && !s.off; if (!s.mesh.visible) return;
    for (let v = 0; v < NV; v++) { const t = lerp(-.985, .985, v / (NV - 1)), F = this.floor(c, t), m = ss((s.f - t) * c.L, 0, 1.6) * lerp(.10, 1, s.m) * ss(c.prof(t), .15, .55), u0 = clamp(s.u0(t * c.L), -F.wf * .8, F.wf * .8);
      for (let q = 0; q < 2; q++) { const g = q ? 1 : -1, xe = lerp(u0, g * F.wf * .97, m); for (let j = 0; j < NU; j++) { const k = j / (NU - 1), u = lerp(xe, g * F.wf * 1.03, k), i = ((q * NV + v) * NU + j) * 3; P[i] = c.X(u, t * c.L); P[i + 1] = this.sheathY(s, u, t) + m * s.m * (.32 * (1 - k) * (.6 + .4 * Math.sin(t * c.L * 2.3 + g)) + .10 * Math.sin(k * 9 + t * 7)); P[i + 2] = c.Z(u, t * c.L); } } }
    s.mesh.geometry.attributes.position.needsUpdate = true; s.mesh.geometry.computeVertexNormals();
  }

  // --- teli: finestra sterile, asciugamani arrotolati, pezze
  ground(x, z) { if (this.body) return this.body.cloth(x, z);
    const [a, b, c, d] = this.win, dx = Math.max(a - x, 0, x - b), dz = Math.max(c - z, 0, z - d), r = Math.hypot(dx, dz), s = this.skinY(clamp(x, a, b), clamp(z, c, d)); return s - (this.fall ?? .16) * r - .012 * r * r * (r < 14 ? 1 : 14 / r) + clamp(r / 5, 0, 1) * (.32 * Math.sin(x * .42 + Math.sin(z * .21) * 1.7) + .26 * Math.sin(z * .37 + x * .13)); }
  #drapes() {
    const p = this.p, cl = p.cloth, W = this.win, B = this.body, add = (m, sh = true) => { m.castShadow = sh; m.receiveShadow = true; this.g.add(m); return m; };
    if (B) { this.drape = add(new THREE.Mesh(B.sheet(), p.sheetMat)); this.towels = B.towels().map(g => add(new THREE.Mesh(g, p.towelMat))); } else {
    { const N = 124, R = 62, xs = Array.from({ length: N + 1 }, (_, i) => { const t = i / N * 2 - 1; return Math.sign(t) * Math.pow(Math.abs(t), 1.35) * R; }), P = [], I = []; for (const z of xs) for (const x of xs) P.push(x, Math.max(this.ground(x, z), B ? -70 : -24) - .05, z); const M = N + 1, ins = (x, z) => !B?.solid && this.inside(x, z) > 1.2 && (!B || B.skin(x, z) - B.under(x, z) > 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (ins(xs[i], xs[j]) && ins(xs[i + 1], xs[j + 1]) && ins(xs[i], xs[j + 1]) && ins(xs[i + 1], xs[j])) continue; const a = j * M + i; I.push(a, a + M, a + 1, a + 1, a + M, a + M + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals();
      // sotto il bordo della finestra il telo passa sotto la cute
      const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); const d = this.inside(x, z) + .45; if (d > 0) q.setY(i, B ? Math.max(B.under(x, z), Math.min(q.getY(i), B.skin(x, z)) - Math.min(7, .5 + d * 5)) : q.getY(i) - Math.min(7, .5 + d * 5)); }
      if (B) { g.computeVertexNormals(); const c = new Float32Array(q.count * 3); B.ao.forEach((v, i) => c.fill(v, i * 3, i * 3 + 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); } this.drape = add(new THREE.Mesh(g, this._cl ??= cl({ k: B ? 'corpo' : 'plain', c: [.018, .115, .165], w: 62, v: !!B }))); }
    const E = B ? B.edges.filter(e => !B.noTowel?.includes(e.i)) : [0, 1, 2, 3].map(i => { const v = i < 2, e = W[i]; return { i, n: v ? [i ? 1 : -1, 0] : [0, i % 2 ? 1 : -1], a: v ? [e, W[2]] : [W[0], e], b: v ? [e, W[3]] : [W[1], e], l: v ? W[3] - W[2] : W[1] - W[0] }; });
    this.towels = []; for (const { a: A, b: Z, n, l, i: side } of E) { const vert = Math.abs(n[0]) > Math.abs(n[1]), L = Math.round(Math.max(64, (l + 10) * 2.6)), N = 13, dx = (Z[0] - A[0]) / l, dz = (Z[1] - A[1]) / l, P = [], T = [], I = [], rr = side * 7.1 + A[0];
      for (let i = 0; i <= L; i++) { const s = lerp(-5, l + 5, i / L), wob = .16 * Math.sin(s * .55 + rr) + .10 * Math.sin(s * 1.37 + rr * 2) + .05 * Math.sin(s * 3.1 + rr), fat = .30 + .07 * Math.sin(s * .8 + rr); for (let j = 0; j < N; j++) { let o, h; if (j < 6) { const t = j / 5 * Math.PI * .92; o = fat * (1 - Math.cos(t)); h = -.05 + fat * 1.12 * Math.sin(t); } else { const k = (j - 5) / (N - 6); o = fat * 2 + k * 6.2; h = .16 + .05 * Math.sin(s * .9 + k * 5 + rr) * k + .10 * Math.sin(k * 9 + s * .4) * k * (1 - k) * 2 + .025 * Math.sin(s * 2.1 + j + rr); } const x = A[0] + dx * s + n[0] * (o + wob), z = A[1] + dz * s + n[1] * (o + wob); P.push(x, this.ground(x, z) + h + .10 + (vert ? .07 : 0), z); T.push(s, j < 6 ? j * .16 : .8 + o); } }
      for (let i = 0; i < L; i++) for (let j = 0; j < N - 1; j++) { const a = i * N + j, b = a + 1, c = a + N, d = c + 1; I.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); this.towels.push(add(new THREE.Mesh(g, p.towelMat))); }
    }
    this.gauze = (this.pads || []).map(([cx, cz, w, d, rot, sd]) => { const g = new THREE.PlaneGeometry(w, d, 40, 30), P = g.attributes.position, T = g.attributes.uv, c = Math.cos(rot), s = Math.sin(rot); for (let i = 0; i < P.count; i++) { let x = P.getX(i), z = P.getY(i); T.setXY(i, x, z + d / 2); const f = Math.sin(x * 1.5 + sd + Math.sin(z * .9 + sd) * 1.3), f2 = Math.sin(z * 2.1 + x * .6 + sd * 2), ed = Math.min(1, (w / 2 - Math.abs(x)) * 1.6, (d / 2 - Math.abs(z)) * 1.6), h = .20 + (.24 * f * f + .15 * f2 * f2 + .10 * Math.abs(Math.sin(x * 3.3 + z * 1.4 + sd))) * (.35 + .65 * ed); x += .22 * Math.sin(z * 1.2 + sd); z += .18 * Math.sin(x * 1.1 + sd * 3); const X = cx + x * c - z * s, Z = cz + x * s + z * c; P.setXYZ(i, X, this.ground(X, Z) + h * .8 + .50, Z); } g.computeVertexNormals(); return add(new THREE.Mesh(g, p.gauzeMat)); });
  }
  // il sangue raccolto sta nelle ferite: la lamina copre solo le incisioni, non i fianchi del corpo
  #pool() { const C = this.cuts.flatMap(c => [-1, 1].flatMap(i => [-1, 1].map(j => [c.X(i * (c.W + .5), j * (c.L + .4)), c.Z(i * (c.W + .5), j * (c.L + .4))]))), m = (i, q) => Math[q](...C.map(p => p[i])), [a, b, c, d] = this.body ? [m(0, 'min'), m(0, 'max'), m(1, 'min'), m(1, 'max')] : this.B, g = new THREE.PlaneGeometry(b - a, d - c); g.rotateX(-Math.PI / 2); this.pool = new THREE.Mesh(g, this.p.pool.material); this.pool.position.set((a + b) / 2, -9, (c + d) / 2); this.pool.receiveShadow = true; this.pool.renderOrder = 2; this.g.add(this.pool); }

  // --- aggiornamento delle superfici quando un taglio cambia
  refresh() {
    const { nx, nz, S, x0, z0, y: Y, on } = this.sk, P = this.skin.geometry.attributes.position, N = this.skin.geometry.attributes.normal, I = [], J = [], st = new Uint8Array(nx * nz), H = new Float32Array(nx * nz);
    this.cuts.forEach((c, i) => { this.su.uCB.value[i].set(c.L, c.half, c.front, c.close); });
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * S, z = z0 + j * S, q = j * nx + i; H[q] = Y[q]; if (on[q]) H[q] += this.lift(x, z) + (this.bump?.(x, z) || 0); P.setXYZ(q, x, H[q], z); if (on[q]) for (const c of this.cuts) { const [u, v] = c.uv(x, z), w = c.w(v / c.L); if (w > .02 && Math.abs(u) < w) st[q] = 1; } }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i, gx = (H[q + (i < nx - 1 ? 1 : 0)] - H[q - (i ? 1 : 0)]) * (i && i < nx - 1 ? 1 : 2), gz = (H[q + (j < nz - 1 ? nx : 0)] - H[q - (j ? nx : 0)]) * (j && j < nz - 1 ? 1 : 2), l = Math.hypot(gx, 2 * S, gz); N.setXYZ(q, -gx / l, 2 * S / l, -gz / l); if (i < nx - 1 && j < nz - 1) { const k = st[q] + st[q + 1] + st[q + nx] + st[q + nx + 1], t = [q, q + nx, q + 1, q + 1, q + nx, q + nx + 1]; if (!on[q] || !on[q + 1] || !on[q + nx] || !on[q + nx + 1]) continue; if (k < 4) I.push(...t); if (!k) J.push(...t); } }
    P.needsUpdate = N.needsUpdate = true; this.skin.geometry.setIndex(I); this.skinHm.geometry.setIndex(this.frame?.k > 1 ? I : J); this.cuts.forEach(c => this.#wallUp(c)); this.sheaths.forEach(s => this.#sheathUp(s));
    for (const G of this.wt || []) { const { cut: c, arms, tip, dz, y: y0, hv } = G.userData, w = c.w(tip / c.L) + .10, yt = this.skinH(c.X(w, tip), c.Z(w, tip)) + .26; let y = y0; if (this.body) for (const f of [.15, .3, .45, .6]) for (const q of [1, -1]) { const v = lerp(hv, tip, f), u = q * Math.max(w * f, Math.abs(v) < c.L ? c.w(v / c.L) + .1 : 0); y = Math.max(y, (this.skinH(c.X(u, v), c.Z(u, v)) + .17 - yt * f) / (1 - f) - .5); } G.position.y = y + .5; for (const [A, q, L] of arms) { A.rotation.y = q * dz * Math.atan2(w, L); A.rotation.x = -dz * Math.atan2(yt - y - .5, L); } }
    this.hd = 1; this.grid();
  }

  // --- altezze: griglia CPU per il cursore e per la mano (la seconda comprende i ferri)
  grid() {
    const S = .25, X = -11, Z = -18, NX = 89, NZ = Math.round((Math.max(18, this.B[3]) - Z) / S) + 1, A = new Float32Array(NX * NZ), v = V(0, 0, 0); this.h = { S, X, Z, NX, NZ, A };
    const Y = this._y0 ??= Float32Array.from(A, (_, q) => { const x = X + q % NX * S, z = Z + (q / NX | 0) * S; return this.inside(x, z) > 0 ? this.skinY(x, z) : 1e3 + this.ground(x, z) + .3; });
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X + i * S, z = Z + j * S, s0 = Y[j * NX + i]; let y = s0 > 500 ? s0 - 1e3 : s0 + this.lift(x, z) + (this.bump?.(x, z) || 0); for (const c of this.cuts) { const [u, w0] = c.uv(x, z), t = w0 / c.L; if (Math.abs(t) >= 1) continue; const F = this.floor(c, t), a = Math.abs(u); if (a >= F.w || F.w < .05) continue; y = a < F.wf ? this.bedY(c, u, t, F) : lerp(F.y - F.d, y, (a - F.wf) / (F.w - F.wf)); for (const s of this.sheaths) if (s.cut === c && !s.off && c.b > .05 && s.m < .5 && a < F.wf) y = Math.max(y, this.sheathY(s, u, t)); } A[j * NX + i] = y; }
    const put = (set, H) => { for (const o of set) if (o.visible) o.traverse(m => { const g = m.isMesh && m.geometry.attributes.position; if (!g) return; m.updateWorldMatrix(true, false); for (let i = 0; i < g.count; i++) { v.fromBufferAttribute(g, i).applyMatrix4(m.matrixWorld); const a = Math.round((v.x - X) / S), b = Math.round((v.z - Z) / S); if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const q = b * NX + a; if (v.y > H[q]) H[q] = v.y; } }); };
    put(this.solid, A); this.h.B = new Float32Array(A); put(this.metal, this.h.B);
  }
  #at(H, x, z) { const { S, X, Z, NX, NZ } = this.h, a = clamp((x - X) / S, 0, NX - 1.01), b = clamp((z - Z) / S, 0, NZ - 1.01), i = a | 0, j = b | 0, u = a - i, w = b - j, q = j * NX + i; return [lerp(lerp(H[q], H[q + 1], u), lerp(H[q + NX], H[q + NX + 1], u), w), ((H[q + 1] - H[q]) * (1 - w) + (H[q + NX + 1] - H[q + NX]) * w) / S, ((H[q + NX] - H[q]) * (1 - u) + (H[q + NX + 1] - H[q + 1]) * u) / S]; }
  height(x, z) { return this.#at(this.h.A, x, z)[0]; }
  near() { return this._F ??= Object.assign(q => { const [y, gx, gz] = this.#at(this.h.B, q.x, q.z); return (q.y - y - .05) / Math.sqrt(1 + gx * gx + gz * gz); }, { top: 2 }); }
  heightList() { const L = [[this.skinHm, 0, this.frame?.k > 1 ? this.su : null], ...(this.fixed || []).map(m => [m]), [this.drape, 1], ...this.towels.map(t => [t, 1]), ...this.gauze.filter(g => g.visible).map(g => [g, 1])]; for (const c of this.cuts) if (c.mesh.visible) L.push([c.mesh]); for (const s of this.sheaths) if (s.mesh.visible) L.push([s.mesh]); for (const o of this.solid) if (o.visible) o.traverse(m => m.isMesh && L.push([m])); return L; }

  // --- stato
  show(k, v) { const o = this.o[k]; if (o && o.visible !== !!v) { o.visible = !!v; this.gd = 1; } }
  pin(i, at, on) { this.pins[i].set(at.x, at.y, at.z, on ? 1 : 0); }
  cutState(c, D, tr, cute, retr, chiudi) { const f = id => D(id) ? 1 : tr(id); const a = f(cute), k = chiudi ? f(chiudi) : 0; const fr = a ? lerp(-1.1, 1.35, a) : -1.3, cl = k ? lerp(-1.1, 1.35, k) : -1.4; if (fr !== c.front || cl !== c.close) { c.front = fr; c.close = cl; this.dirty = 1; } c.ts = a ? 1 : 0; c.tb = retr && !(k > 0) ? 1 : 0; }
  sheathState(s, D, tr, id) { const a = D(id) ? 1 : tr(id), f = a ? lerp(-.95, 1.3, a) : -1.3; if (f !== s.f) { s.f = f; this.dirty = 1; } s.tm = D(id) ? 1 : 0; }
  step(dt, t, beat, first) {
    const k = first ? 1e4 : 1; if (first) dt = Math.max(dt, .016); let ch = this.dirty; const S = (o, n, tg, r) => { const a = o[n]; o[n] = to(a, tg, r * k, dt); if (Math.abs(a - o[n]) > 1e-4) ch = 1; };
    for (const c of this.cuts) { S(c, 's', c.ts, 2.2); S(c, 'b', c.tb, 1.6); } for (const s of this.sheaths) S(s, 'm', s.tm || 0, 1.8);
    for (const n in this.tg) this.v[n] = to(this.v[n] ?? 0, this.tg[n], (this.rate?.[n] ?? 1.6) * k, dt);
    // il taglio avanza a ogni fotogramma, le superfici al massimo 30 volte al secondo
    if (ch && !first && t - (this.rT || 0) < .03 && t >= (this.rT || 0)) { this.dirty = 1; ch = 0; }
    if (ch) { this.rT = t; this.dirty = 0; this.refresh(); this.gd = 0; } else if (this.gd) { this.gd = 0; this.hd = 1; this.grid(); }
    this.cuts.forEach((c, i) => { const w = this.su.uInk.value; w.setComponent(i, to(w.getComponent(i), c.mark && c.front < -1 ? 1 : 0, 3 * k, dt)); });
    this.un.uPul.value.set(beat.sys * .045 * (this.pulB ?? 1), beat.sys * .045 * (this.pulA ?? 1)); this.anim?.(dt, t, beat, k);
    // sangue raccolto sul fondo: sale con st.pool, scende con l'aspiratore
    const pk = clamp(this.v.pool || 0, 0, 1); this.pool.visible = this.isOpen && pk > .015; this.pool.position.y = this.poolY(pk) + .015 * Math.sin(t * 2); this.p.poolUn.uBeat.value = Math.min(1, beat.sys);
  }
  poolY(k) { return lerp(-3.4, -.9, k); }
  get isOpen() { return this.cuts.some(c => c.b > .3); }

  // --- sangue
  bleed(F, dt, t, dry) {
    const R = Math.random; for (const b of this.bs) { const c = b.c; if (c.front < b.v || c.close > b.v || c.half < .02) { b.t = 0; continue; } b.t += dt; const w = c.w(b.v), k = b.w * (1.2 * Math.exp(-b.t / 4) + .10 * Math.exp(-b.t / 60) + .008) * (c.cau ? .4 : 1) * dry, v = b.v * c.L + (R() - .5) * .2, u = b.q * (w + .06 + R() * .16);
      F.add(c.X(u, v), c.Z(u, v), .08 + R() * .06, k * dt * .55); const u2 = b.q * w * (.62 + R() * .3); F.add(c.X(u2, v), c.Z(u2, v), .11 + R() * .08, k * dt * .30); }
  }
  preseed(F, D) {
    const R = Math.random; for (const c of this.cuts) { if (c.half < .1 || c.front < 0) continue; const n = c.small ? 6 : 30; for (let i = 0; i < n; i++) { const q = R() < .5 ? -1 : 1, v = lerp(-.95, .95, R()), u = q * (c.w(v) + .2 + R() ** 1.7 * 4); F.add(c.X(u, v * c.L), c.Z(u, v * c.L), .018 + R() ** 7 * .30, .03 + R() * .06, R() * 1.4 * q, R() - .5); } }
    for (const g of this.gauze) if (g.visible) { const a = g.geometry.attributes.position; for (let i = 0; i < 12; i++) { const k = (R() * a.count) | 0; F.add(a.getX(k), a.getZ(k), .25 + R() * .5, .05 + R() * .08); } }
    for (let i = 0; i < 20; i++) { this.bleed(F, .2, i * .2, .7); F.step(.05, 5); } void D;
  }

  // --- suture
  bites(kind, n) {
    const R = this.rims[kind], pts = R.pts, c = pts.length, cum = [0]; for (let i = 1; i <= c; i++) cum.push(cum[i - 1] + pts[i - 1].distanceTo(pts[i % c])); const L = cum[c];
    return Array.from({ length: n }, (_, k) => { const t = k / n * L; let i = 1; while (cum[i] < t) i++; const q = pts[i - 1].clone().lerp(pts[i % c], (t - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)), o = q.clone().sub(R.p); o.y = 0; o.normalize(); return { q, o, w: q.clone().add(V(0, .06, 0)) }; });
  }
  segs(st) {
    const out = []; for (const k in this.rims) { const id = this.rims[k].id, a = this.acts?.[id]; if (!a || !this.rims[k].on?.(st)) continue; const tot = a.n, n = id in st.done ? tot : st.bites[id]?.length || 0; if (!n) continue; const sub = Math.max(2, Math.round(22 / tot)), B = this.bites(k, tot * sub); let prev;
      for (let i = 0; i < n * sub; i++) { const b = B[i], e = b.q.clone().add(V(0, .045, 0)).addScaledVector(b.o, .10), f = b.q.clone().add(V(0, .05, 0)).addScaledVector(b.o, -.08); if (prev) out.push([prev, e]); out.push([e, f]); prev = f; } if (id in st.done) out.push([prev, B[0].q.clone().add(V(0, .05, 0)).addScaledVector(B[0].o, .1)]); }
    return out;
  }
  closing() { const out = []; for (const c of this.cuts) { if (c.close < -1.15) continue; let prev; const s = c.small ? .5 : .55; for (let v = -c.L + .25; v < Math.min(c.close, 1) * c.L - .1; v += s) { const P = (u, w) => { const x = c.X(u, w), z = c.Z(u, w); return V(x, this.skinY(x, z) + .07, z); }, a = P(-.36, v), b = P(.36, v + .16); if (prev) out.push([prev, a]); out.push([a, b]); prev = b; } } return out; }
}

// parete arteriosa vera: guscio di spessore wall con una finestra (slit < 0) da cui si vede il lume
export const shell = (f, wall, ...slits) => { const g = (x, y, z) => { const d = f(x, y, z); let r = Math.max(d, -d - wall); for (const s of slits) r = Math.max(r, -s(x, y, z)); return r; }; g.box = f.box; return g; };
export const lumen = (f, wall) => (x, y, z) => ss(-f(x, y, z), wall * .45, wall * .8);
