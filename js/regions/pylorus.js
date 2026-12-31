// Addome di un lattante di cinque settimane. Due vedute dello stesso piloro:
//  - 'open': piccola incisione nel quadrante superiore destro, il piloro viene portato fuori dalla ferita
//  - 'lap': tre trocar, poi la telecamera; cute e teli spariscono e resta la cavita' addominale
// Testa in alto (-z), destra del paziente = -x (duodeno), sinistra = +x (stomaco). Tutto e' ingrandito 2.4 volte rispetto alle misure di BABY (0-3 mesi).
import * as THREE from 'three';
import { MAT, pipe } from '../tools.js';
import { tissue } from '../tissue.js';
import { tube, tree, topY } from '../iso.js';
import { Region, Cut, V, COL, shell, lumen } from './base.js';
import { limb, egg, trunk, head, headAxes, BABY, rad } from '../body.js';
const { clamp, lerp, smoothstep: ss } = THREE.MathUtils;

export const PYLORUS_CAMS = {
  pyl_skin: [[1.6, 34, 10.5], [1.6, .4, .6]],
  pyl_all: [[3.7, 196, 56], [3.7, -8, -9]],
  pyl: [[.1, 17, 7.2], [.1, .9, .1]],
  pyl_near: [[0, 11, 5.2], [0, 1.6, 0]],
  pyl_scope: [[.4, 12.5, 10.5], [.3, .7, -.5]],
  pyl_scope_near: [[.1, 8.6, 7.4], [0, 1.5, -.1]],
};
const FLOOR = -2.4, WALL = .40, DROP = 2.7;
// asse del piloro: duodeno, oliva, antro. (x, y, z, raggio)
const AX = [[-5.0, -2.6, .35, .62], [-3.9, -.5, .22, .74], [-2.7, .62, .10, .70], [-1.55, .92, 0, .98], [0, 1.0, 0, 1.20], [1.5, 1.0, -.05, 1.10], [2.9, .72, -.15, 1.0], [4.3, -.5, -.3, 1.15], [5.5, -2.5, -.4, 1.3]];
const X0 = -1.62, X1 = 1.95, XE = 2.65;   // inizio e fine della miotomia, estensione sull'antro
const mid = x => .06 * Math.sin(x * 1.6);
const UMB = [3.7, 4.7], PORTS = [UMB, [-4.9, 2.9], [10.4, -1.9]], ZOOM = 2.4, MX = UMB[0];

export class Pylorus extends Region {
  setup() {
    this.B = [-8.5, 16, -14.5, 14]; this.win = [-7.4, 7.9, -6.0, 7.2]; this.fall = .30; this.infl = 0;
    this.pads = [[-9.0, 5.4, 4.4, 4.0, .4, 2.3], [16.2, -5.2, 4.2, 4.6, -.3, 5.1]];
    this.c = new Cut({ x: .1, z: 0, dir: [1, .04], L: 4.6, W: 1.75, floor: -3.0, dip: .3, fat: .7, gape: .45, side: [3.1, 3.0], mark: 1 }); this.cuts = [this.c];
    this.rate = { del: 1.5, infl: 1.0 };
  }
  // il lattante intero, supino. Ombelico a circa il 62% fra xifoide e pube (Onal 2010); braccia lungo i fianchi e gambe divaricate sono una scelta mia
  anatomy() {
    const A = Object.fromEntries(Object.entries(BABY).map(([k, v]) => [k, v * ZOOM])), M = MX, y1 = 1, y0 = y1 - A.chestD + .4, zu = UMB[1], zp = zu + 4.52 * 1.127 * ZOOM, zx = zu - 7.41 * 1.127 * ZOOM, zr = zp + 2.2 * ZOOM, zv = zr - A.crownRump, s = A.headL / 19.2, H = head([M, y0 + 10.6 * s, zv + 10.8 * s], headAxes(0, .04), s, 1);
    const ra = rad(A.armC), rf = rad(A.forearmC), rt = rad(A.thigh), rc = rad(A.calf), rk = rad(A.ankle), rn = rad(A.neck), zs = zx - 5.2 * ZOOM, wb = A.waistB / 2, cb = A.chestB / 2, hb = A.hipB / 2, sh = A.shoulder / 2, S = f => [1, -1].map(f);
    const belly = trunk(M, [[zs - 2, -6.5, y0 + 4, 7], [zs + 3, -1.4, y0, cb - 1], [zx - 5, y1 + .3, y0, cb], [zx + 2, y1 + .2, y0, cb - .2], [-4, y1, y0, wb + .3], [2, y1, y0, wb], [8, y1 - .1, y0, wb + .2], [13, y1 - 1.0, y0, hb - .4], [zp, y1 - 3.4, y0, hb], [zr, y1 - 8, y0 + 1, hb - 1.5]], 3);
    return {
      parts: [belly, limb([[M, y0 + 10, zs - 9, rn], [M, y0 + 10, zs + 2, rn + .5]], 4)], y0, R: 70, Z: 72, table: [M, 38, -70, 72], lift: .6, sag: .035, it: 160, shade: 1.1, band: .42, relief: (x, z) => this.ombelico(x, z), win: [[M - 10.4, -13], [M + 10.4, -13], [M + 10, 12.4], [M - 10, 12.4]],
      core: (x, z) => 1.3 - Math.hypot((x - .9) / 7, (z - 1) / 6.5),
      over: [H[0], H[1], H[4], ...S(i => limb([[M + i * (sh - ra), y0 + 9.5, zs + 2.5, ra + .8], [M + i * (sh + 2.5), y0 + 6, zs + 2.5 + A.upperArm * .9, rf], [M + i * (sh - .5), y0 + 5, zs + A.upperArm * .9 + A.lowerArm * .75, rk * .85], [M + i * (sh - 1), y0 + 5, zs + A.upperArm * .9 + A.lowerArm, rk * .85]], 3)),
        ...S(i => limb([[M + i * (hb - rt), y0 + rt + 1.6, zp - 1, rt + 1.4], [M + i * (hb + 1), y0 + rt + 2.4, zp + A.rumpKnee * .36, rt + .9], [M + i * (hb + 4.4), y0 + rt + 2.4, zp + A.rumpKnee * .70, rc + 1.4], [M + i * (hb + 2.4), y0 + rc + 1, zp + A.rumpKnee * .72 + A.kneeSole * .36, rc + 1.1], [M + i * (hb - 3), y0 + rk + .5, zp + A.rumpKnee * .72 + A.kneeSole * .86, rk], [M + i * (hb - .5), y0 + rk + 5, zp + A.rumpKnee * .72 + A.kneeSole * .95, 3.6]], 3))],
    };
  }
  skin0(x, z) { const d = Math.min(.96, Math.abs(x - MX) / (BABY.waistB * ZOOM / 2)); return 1 - BABY.chestD * ZOOM / 2 * (1 - (1 - d ** 2.5) ** .4) + this.ombelico(x, z); }
  ombelico(x, z) { return -.55 * Math.exp(-((x - UMB[0]) ** 2 + (z - UMB[1]) ** 2) / .20) + .10 * Math.exp(-((Math.hypot(x - UMB[0], z - UMB[1]) - .62) ** 2) / .06); }
  bump(x, z) { const e = this.inside(x, z); return (this.infl || 0) * 1.7 * ss(e, 0, 4.5); }
  // nella veduta della telecamera non ci sono piu' cute ne' teli: il fondo e' la cavita'
  skinH(x, z) { return this.scope ? FLOOR : super.skinH(x, z); }
  ground(x, z) { return this.scope ? FLOOR - .3 : super.ground(x, z); }
  heightList() { if (!this.scope) return super.heightList(); const L = []; for (const o of this.solid) if (o.visible) o.traverse(m => m.isMesh && L.push([m])); return L; }
  get isOpen() { return this.scope || super.isOpen; }
  on(x, z, d = .05) { return V(x, topY(this.f, x, z, 3) + d, z); }

  build() {
    const f = this.f = tube(AX), P = this.vessel([[.56, .25, .22], [.82, .54, .47]]), M = this.vessel([[.52, .13, .13], [.82, .38, .33]]), w0 = () => [0, 0, 0, 1];
    this.mov = []; const add = (n, o, k) => { this.mov.push(n); return this.add(n, o, k); }, H = (X1 - X0) / 2, xm = (X0 + X1) / 2;
    // guscio muscolare intero, inciso e divaricato; sotto, la mucosa che sporge
    add('p0', this.iso(f, .085, P, w0));
    const slit = (k, e) => { const b = e || X1, h = (b - X0) / 2, m = (b + X0) / 2; return (x, y, z) => { const t = Math.abs((x - m) / h), g = t >= 1 ? 0 : k * Math.pow(1 - t ** 3, .6); return Math.max(Math.abs(z - mid(x)) - g, .9 - y, Math.abs(x - m) - h); }; }, wall = (k, e) => { const L = lumen(f, WALL); return this.iso(shell(f, WALL, slit(k, e)), .072, P, (x, y, z) => { const l = L(x, y, z); return [0, 0, l, lerp(1, .8, l)]; }, f.box); };
    this.mk = (n, k, e) => add(n, wall(k, e)); this.mk('p1', .17); this.mk('p2', .50); this.lazyExt = () => { this.mk('p3', .52, XE); };
    const muc = (n, up, r) => add(n, this.iso(tube(AX.map(([x, y, z, q]) => { const t = clamp(1 - Math.abs((x - xm) / H) ** 3, 0, 1); return [x, y + up * t, z, Math.max(.22, (q - WALL) * r)]; })), .085, M, w0)); muc('m1', .10, .95); muc('m2', .30, 1.02);
    // vasi della sierosa e vena prepilorica
    const vm = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.20, .035, .075), roughness: .3, clearcoat: 1 }), G = new THREE.Group(), arc = (x, a, b, r, wob) => { const p = []; for (let i = 0; i <= 14; i++) { const z = lerp(a, b, i / 14), X = x + wob * Math.sin(i * .28 + x * 2); p.push(this.on(X, z, r * .35)); } return pipe(p, r, vm, 40, 7); };
    G.add(arc(-1.92, -.62, .66, .085, .07)); for (const [x, a, b, r] of [[-.9, .22, .95, .035], [-.2, -.95, -.25, .035], [.55, .24, .98, .04], [1.1, -.9, -.26, .035], [3.1, -.8, .55, .05]]) G.add(arc(x, a, b, r, .10)); add('vene', G, 'none');
    { const o = new THREE.Mesh(new THREE.SphereGeometry(.13, 20, 12), new THREE.MeshStandardMaterial({ color: 0x1c0504, roughness: .5 })), at = this.pf = V(-1.12, 0, mid(-1.12)); at.y = 2.0; const g = new THREE.Group(), bile = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.42, .40, .05), roughness: .06, clearcoat: 1, transparent: true, opacity: .82 }); o.scale.y = .35; g.add(o); for (const [x, z, r] of [[.05, .12, .24], [-.18, .32, .30], [.14, .52, .22], [-.04, -.16, .15]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 12), bile); b.scale.y = .32; b.position.set(x, .0 - z * z * .35, z); g.add(b); } g.position.copy(at); add('buco', g, 'none'); this.bile = g; }
    { const g = new THREE.Group(); for (const d of [-.10, .10]) g.add(pipe([[d - .02, -.05, -.20], [d, .10, 0], [d + .02, -.05, .20]].map(p => V(...p).add(this.pf)), .026, MAT.prolene, 12, 6)); add('ppt', g, 'none'); }
    { const fat = this.vessel([[.62, .40, .10], [.90, .70, .30]]), t = tree([tube([[-1.75, 1.75, -.9, .16], [-1.35, 2.12, -.35, .30], [-1.05, 2.18, .15, .34], [-.95, 2.02, .60, .22]]), tube([[-1.5, 2.1, .1, .22], [-.7, 2.14, -.1, .24]]), tube([[-1.75, 1.75, -.9, .16], [-2.3, .6, -1.9, .3], [-2.6, -1.4, -3.0, .4]])], .3); add('omen', this.iso(t, .085, fat, w0)); }

    // --- cavita' addominale vista dalla telecamera
    const C = this.cave = []; const cv = (n, o, k) => { C.push(n); return this.add(n, o, k); };
    { const N = 60, R = 26, P0 = [], I = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = (i / N * 2 - 1) * R, z = (j / N * 2 - 1) * R, r = Math.hypot(x, z); P0.push(x, FLOOR - .15 + .012 * Math.max(0, r - 9) ** 2 + .28 * Math.sin(x * .8 + Math.sin(z * .6)) * Math.cos(z * .7), z); if (i < N && j < N) { const a = j * (N + 1) + i; I.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('_w', new THREE.Float32BufferAttribute(Float32Array.from({ length: P0.length / 3 * 4 }, (_, i) => i % 4 === 3 ? 1 : 0), 4)); g.setIndex(I); g.computeVertexNormals(); cv('fondo', new THREE.Mesh(g, this.vessel([[.50, .17, .14], [.78, .40, .32]]))); }
    cv('fegato', this.iso(tree([tube([[-11, .2, -6.0, 3.2], [-5, .9, -6.4, 3.0], [1, .6, -6.8, 2.6], [7, -.4, -7.4, 1.9]]), tube([[-10, -.8, -3.8, 1.8], [-4, -.2, -4.2, 1.5], [1, -.2, -4.9, 1.2]])], .9), .20, this.vessel([[.17, .035, .028], [.36, .10, .075]]), w0));
    cv('colecisti', this.iso(tube([[-3.6, .5, -4.4, .5], [-3.5, .1, -3.3, .72], [-3.3, -.5, -2.3, .55]]), .12, this.vessel([[.16, .26, .17], [.36, .47, .30]]), w0));
    cv('stomaco', this.iso(tree([tube([[4.3, -.5, -.3, 1.12], [5.8, -1.0, -.9, 1.7], [8.2, -1.0, -2.2, 2.5], [12, -1.0, -4, 3.0]])], .6), .17, P, w0)); cv('duodeno', this.iso(tube([[-3.9, -.5, .22, .72], [-5.0, -1.3, .9, .85], [-5.8, -1.8, 2.4, .9], [-5.6, -2.2, 4.4, .9]]), .13, P, w0));
    { const T = [[[-9, -1.9, 2.9, 1.0], [-4.4, -1.7, 4.5, 1.05], [-1.5, -1.6, 3.5, 1.0], [2.2, -1.6, 4.7, 1.05], [6, -1.7, 3.8, 1.0], [10, -2, 4.8, 1.0]], [[-8, -1.7, 6.6, 1.1], [-3, -1.5, 6.4, 1.1], [1.5, -1.5, 6.9, 1.1], [6, -1.6, 6.1, 1.1], [11, -2, 7, 1.1]]].map(p => tube(p)); cv('anse', this.group(...T.map(t => this.iso(t, .16, this.vessel([[.58, .24, .20], [.86, .54, .46]]), w0)))); }
    { const fat = this.vessel([[.60, .36, .09], [.88, .64, .27]]), t = tree([tube([[1.4, -2.3, 2.0, .35], [2.6, -1.9, 1.9, .55], [3.9, -1.5, 1.6, .5], [5.4, -1.3, 1.7, .72], [7, -1.4, 1.5, .6], [9, -1.4, 1.8, .85], [12, -1.6, 1.4, .8]]), tube([[2.9, -2.1, 2.6, .4], [4.4, -1.8, 2.5, .6], [5.7, -1.6, 2.8, .45], [7.6, -1.5, 2.6, .7], [11, -1.7, 2.8, .7]])], .5); cv('omento', this.iso(t, .14, fat, w0)); }
    // pinza che tiene il duodeno, dal trocar di destra
    { const g = new THREE.Group(), a = this.on(-2.75, .1, .02), b = V(-15, 9, 4.5), q = a.clone().lerp(b, .07); g.add(pipe([q, a.clone().lerp(b, .5), b], .15, MAT.black, 40, 12)); for (const s of [1, -1]) g.add(pipe([q, q.clone().lerp(a, .5).add(V(0, .02, .16 * s)), a.clone().add(V(.05, -.06, .20 * s))], .065, MAT.fieldSteel, 16, 8)); this.add('presaL', g, 'metal'); }

    // trocar piantati nella parete
    const blu = new THREE.MeshPhysicalMaterial({ color: 0x2a5d9c, roughness: .35, clearcoat: .6 }), cyl = (r0, r1, h, y, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 24), m); o.position.y = y; return o; }; this.tr = PORTS.map(([x, z], i) => { const k = i ? .62 : .8, g = this.group(cyl(.26, .26, 1.6, .5, MAT.clear), cyl(.55, .68, .7, 1.6, blu), cyl(.68, .68, 1.3, 2.5, blu), cyl(.5, .5, .3, 3.25, MAT.black)); g.scale.setScalar(k); g.rotation.set(-z * .03, 0, Math.min(.3, x * .05)); return this.add('tr' + i, g, 'metal'); });
    this.add('tubo', pipe([[.5, 2, 0], [1.6, 2.2, .6], [3.2, 1.0, 1.8], [6, .2, 4], [14, -2, 8]].map(([x, y, z]) => V(x + UMB[0], y + 1.6, z + UMB[1])), .16, MAT.clear, 60, 10), 'none');
    this.ps = PORTS.map((p, i) => { const g = new THREE.Group(); for (const d of [-.12, .12]) g.add(pipe([[-.2, -.02, d], [0, .10, d], [.2, -.02, d]], .03, MAT.prolene, 10, 6)); return this.add('ps' + i, g, 'none'); });
    // divaricatore autostatico piccolo
  }

  setVariant(v) { this.variant = v; this.lap = v === 'lap'; this.c.mark = this.lap ? 0 : 1; if (this.lazyExt) { this.lazyExt(); this.lazyExt = null; } this.dirty = 1; }
  outer(x, z, d = 0) { const s = this.scope; this.scope = 0; const y = this.skinH(x, z) + d; this.scope = s; return V(x, y, z); }

  targets(k) {
    const on = (x, z, d) => this.on(x, z, d);
    switch (k) {
      case 'presa': return this.lap ? [on(-2.75, .1)] : [on(.2, 0).add(V(0, -DROP, 0))];
      case 'vena': return [on(-1.92, .05, .08)];
      case 'apri': return [-.95, .15, 1.25].map(x => on(x, mid(x), .02));
      case 'apriE': return [on(2.15, mid(2.15), .02)];
      case 'meta': return [on(.1, -.78), on(.1, .80)];
      case 'perf': return [this.pf.clone().add(V(0, .06, 0))];
      case 'bleed': return [on(-.55, .72), on(1.05, -.70)];
      case 'riponi': return [on(.2, 0)];
      case 'umb': return [this.outer(...UMB, .05)];
      case 'porti': return PORTS.slice(1).map(p => this.outer(...p, .05));
      case 'fori': return PORTS.map(p => this.outer(...p, .05));
    } return [];
  }
  path(k, id) {
    const c = this.c, out = [];
    if (k === 'cut') { const dy = id === 'muscoli' ? -.35 : id === 'muscoli_c' ? -.2 : 0; for (let v = -.9; v <= .901; v += .045) { const x = c.X(0, v * c.L), z = c.Z(0, v * c.L); out.push(V(x, this.skinY(x, z) + dy + .03, z)); } return out; }
    const [a, b] = k === 'estendi' ? [1.7, XE - .08] : [X0 + .12, X1 - .08]; for (let i = 0; i <= 24; i++) { const x = lerp(a, b, i / 24); out.push(this.on(x, mid(x), .04)); } return out;
  }

  sync(st, D, part, tr) {
    const S = (k, v) => this.show(k, v), lap = this.lap, was = this.scope; this.scope = lap && D('porti') && !D('sgonfia') ? 1 : 0; if (was !== this.scope) { this.dirty = 1; this.gd = 1; }
    if (!lap) { this.cutState(this.c, D, tr, 'cute', D('muscoli'), 'pelle'); if (tr('muscoli_c') > 0 || D('muscoli_c')) this.c.tb = 0; this.c.cau = D('muscoli'); } else { this.c.front = -1.3; this.c.close = -1.4; this.c.ts = this.c.tb = 0; }
    this.tg.del = lap || D('presa') && !D('riponi') ? 1 : 0; this.tg.infl = lap && D('gas') && !D('sgonfia') ? 1 : 0;
    const vis = lap ? this.scope : D('muscoli') && !D('muscoli_c'), C = st.crises || {}, inc = C.py_incomplete === 'active' && !D('cr_spread'), full = D('apri') && !inc, ext = D('cr_spread'), some = D('apri') || part('apri', 0);
    S('p0', vis && !some); S('p1', vis && some && !full); S('p2', vis && full && !ext); S('p3', vis && full && ext); S('m1', vis && some && !full); S('m2', vis && full); S('vene', vis);
    const pf = C.py_perf; S('buco', vis && pf === 'active' && !D('cr_pf_fix')); S('ppt', vis && D('cr_pf_fix') && !D('cr_pf_om')); S('omen', vis && D('cr_pf_om'));
    for (const n of this.cave) S(n, this.scope); S('presaL', this.scope && D('presa'));
    this.skin.visible = !this.scope; this.drape.visible = !this.scope; for (const t of [...this.towels, ...(this.fixed || [])]) t.visible = !this.scope; for (const g of this.gauze) g.visible = !this.scope && (D('muscoli') || D('porto'));
    const out = lap && !this.scope && !D('sgonfia'); this.tr.forEach((g, i) => S('tr' + i, out && (i ? part('porti', i - 1) : D('porto')))); S('tubo', out && D('gas')); this.ps.forEach((g, i) => S('ps' + i, lap && part('pelle', i)));
    for (const [id, k, ok] of [['incidi', 'mio', !some], ['cr_ext', 'estendi', !ext]]) { const f = D(id) ? 1 : tr(id), on = !!(vis && ok && f > 0), key = 'ln_' + id; if (on && !this.o[key]) this.add(key, pipe(this.path(k), .05, this.cutMat ??= new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.12, .006, .006), roughness: .25, clearcoat: 1 }), 60, 6), 'none'); const m = this.o[key]; if (m) { m.visible = on; m.geometry.setDrawRange(0, Math.floor(60 * f) * 36); } }
  }
  anim(dt, t) {
    const y = -DROP * (1 - (this.v.del ?? 0)); if (Math.abs(y - (this.my ?? 9)) > .015) { this.my = y; for (const n of this.mov) if (n !== 'buco') this.o[n].position.y = y; this.gd = 1; } this.bile.position.y = this.pf.y + y; this.bile.scale.setScalar(1 + .05 * Math.sin(t * 3));
    const i = this.v.infl || 0; if (Math.abs(i - this.infl) > .006) { this.infl = i; this.dirty = 1; }
    if (!this.scope && this.lap) { this.tr.forEach((g, k) => { g.position.copy(this.outer(...PORTS[k], -.1)); }); this.ps.forEach((g, k) => g.position.copy(this.outer(...PORTS[k], .02))); }
  }
  // l'incisione di un lattante sanguina poco
  bleed(F, dt, t, dry) { super.bleed(F, dt, t, dry * .3); }
  poolY(k) { return lerp(-3.4, -.9, k); }
}
void COL;
