// Scena dinamica multi-procedura: sync(st) ricostruisce la scena dallo stato.
// Il torace (Heart Transplant & CABG) vive qui; collo e gamba sono distretti a parte in js/regions, scelti da proc.region.
import * as THREE from 'three';
import { U, tissue } from './tissue.js';
import { X0, XM, Z0, Z1, WB } from './anatomy.js';
import { MAT, pipe, tubeMat } from './tools.js';
import { Fluid } from './blood.js';
import { Neck, NECK_CAMS } from './regions/neck.js';
import { Leg, LEG_CAMS } from './regions/leg.js';
import { ChestPed, CHESTPED_CAMS } from './regions/chestped.js';
import { Pylorus, PYLORUS_CAMS } from './regions/pylorus.js';
import { Head, HEAD_CAMS } from './regions/head.js';
import { Shunt, SHUNT_CAMS } from './regions/shunt.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep } = THREE.MathUtils;
const to = (v, t, r, dt) => { const d = t - v; return Math.abs(d) < 1e-4 ? t : v + d * (1 - Math.exp(-r * dt)); };
export const HINGE = V(2.15, -6.05, 0);

// inquadrature: posizione, punto osservato
export const CAMS = {
  title: [[-.6, 27, 15], [-.7, -1.4, .2]],
  chest: [[-2, 45, 9], [-2, 2, -.7]],
  chest_all: [[-2, 124, 36], [-2, -4, 3]],
  main: [[-.8, 41, 9], [-.8, 0, -.4]],
  vessels: [[-1.6, 25, 9.5], [-1.5, -2.2, -3.6]],
  low: [[-2.6, 27, 2], [-2.6, -2.4, 3.9]],
  low2: [[-2.8, 25, 11.5], [-2.8, -2.6, 3.6]],
  base: [[-1.3, 27, -8], [-1.2, -2.2, -2.9]],
  right: [[-9.5, 27, 2], [-2.8, -4, 0]],
  roof: [[-.8, 28, -15], [-.6, -4.4, -1.4]],
  well: [[-1, 30, 6], [-.7, -6, 0]],
  suture: [[-3.2, 30, 5], [-.4, -5.2, .2]],
  right2: [[-9, 27, 4], [-2.4, -3.6, 0]],
  bench: [[0, 34, 15], [0, 5, .6]],
  crank: [[-1.8, 47, 17], [-1.8, 1, 6.2]],
  // CABG close-up cameras
  lima: [[-3.6, 29, 8.2], [3.5, 1.4, -.5]],
  // da vicino: l'apertura delle coronarie e' di 4,5 mm (in sala si opera con gli occhiali ingrandenti)
  lad: [[2.5, 12.8, 5.5], [3.3, 1.8, 2.5]],
  rca: [[-3.9, 12.6, 5.1], [-3.1, 1.2, 2.0]],
  aortotomy: [[-1.1, 23.0, 6.5], [-.95, -1.1, -3.2]],
};

Object.assign(CAMS, NECK_CAMS, LEG_CAMS, CHESTPED_CAMS, PYLORUS_CAMS, HEAD_CAMS);
// l'inquadratura che mostra tutto il paziente: apertura del caso, vista Patient, limite dello zoom all'indietro
export const WIDE = { carotid: 'neck_all', fempop: 'leg_all', chestped: 'coa_all', pylorus: 'pyl_all', head: 'hd_all' };
const REGIONS = { carotid: Neck, fempop: Leg, chestped: ChestPed, pylorus: Pylorus, head: Head };
Object.assign(CAMS, SHUNT_CAMS); WIDE.shunt = 'vp_all'; REGIONS.shunt = Shunt;

import { Craniotomy, CRANIO_CAMS } from './regions/craniotomy.js';
Object.assign(CAMS, CRANIO_CAMS); WIDE.craniotomy = 'ed_all'; REGIONS.craniotomy = Craniotomy;

class Threads {
  constructor(mat, n, r) { const g = new THREE.CylinderGeometry(r, r, 1, 6, 1, true); this.m = new THREE.InstancedMesh(g, mat, n); this.m.count = 0; this.m.frustumCulled = false; this.m.castShadow = true; this.n = n; this.o = new THREE.Object3D(); }
  set(segs) { const Y = V(0, 1, 0); this.m.count = Math.min(segs.length, this.n); for (let i = 0; i < this.m.count; i++) { const [a, b] = segs[i], d = b.clone().sub(a), L = d.length() || 1e-3; this.o.position.copy(a).lerp(b, .5); this.o.quaternion.setFromUnitVectors(Y, d.divideScalar(L)); this.o.scale.set(segs[i][2] || 1, L, segs[i][2] || 1); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); } this.m.instanceMatrix.needsUpdate = true; }
}

// meta' dell'apertura nelle coronarie, in cm: 4,5 mm in tutto. Barner 2012: 4-5 mm per la mammaria (PMC3530720), quanto il diametro della vena per la safena (PMC3487010; qui 4,4 mm)
const CORO = .208;   // a riposo: il cuore dilatato la porta a 4,5 mm
const CABG_SUTURE_MAP = { svg_d: 'an_svg_d', lima_d: 'an_lima', svg_p: 'an_svg_p' };

export class World {
  constructor(p, hand, got, r) {
    this.procId = 'heart-transplant'; this.isCabg = false;
    this.fluid = new Fluid(r); const rn = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4021); this.rnd = rn; this.jets = []; this.leak = {}; this.hw = null; this.baseK = 1;
    this.bs = Array.from({ length: 46 }, (_, i) => ({ z: lerp(Z0 + .7, Z1 - .5, rn()), q: i % 2 ? 1 : -1, w: .10 + rn() ** 5 * 3.6, f: rn() * 6, t: 0 }));
    this.p = p; this.hand = hand; this.info = p.info; this.ray = new THREE.Raycaster(); this.field = new THREE.Group(); this.fxg = new THREE.Group(); p.g.add(this.field, this.fxg); this.reg = null; this.regs = {}; this.anim = []; this.o = {};
    this.v = { b: 0, s: 0, p: 0, sickTh: 0, roll: 0, dTh: 1.9, dLift: 5, dX: 0, cpb: 0, vent: 0, tight: 0, jolt: 0, pool: 0, base: 0, gone: 0, graft: 0, lima: 0 };
    this.gap = { ao: 0, pa: 0, svc: 0, ivc: 0 }; this.sickOff = V(0, 0, 0);
    this.rims = {};
    for (const k of ['ao', 'pa', 'svc', 'ivc', 'la']) { const rm = p.info[k]; this.rims[k] = { p: V(...rm.p), n: V(...rm.n).normalize(), len: rm.len, pts: rm.rim.map(q => V(...q)) }; }
    this.#points(); this.#cabgRims(); this.#tools(); this.#bench(); this.#fx();
  }

  setProc(proc) {
    this.procId = proc.id;
    this.isCabg = proc.id === 'cabg'; this.off = this.isCabg && proc.technique === 'off';
    // Clear cached dynamic cut lines when switching cases
    for (const k in this.lines) { this.lines[k].parent?.remove(this.lines[k]); }
    this.lines = {};
    this.leak = {};
    this.#region(null);
  }

  // si entra in sala: qui, e non alla scelta del caso, si costruisce il distretto (la prima volta serve circa un secondo)
  #key(proc) { return proc.region + (REGIONS[proc.region]?.per ? ':' + proc.technique : ''); }
  needs(proc) { const r = this.regs[this.#key(proc)]; return !!REGIONS[proc.region] && (!r || !!r.lazy?.[proc.technique]); }
  enter(proc) { this.#region(proc); this.reg?.setVariant(proc.technique); }

  // distretto: torace oppure collo/gamba. Gli effetti (gocce, fumo, fili) seguono la radice attiva
  #region(proc) {
    const C = REGIONS[proc?.region]; for (const k in this.regs) this.regs[k].g.visible = false;
    this.reg = C ? (this.regs[this.#key(proc)] ??= new C(this.p, this.hand, proc.technique)) : null; this.fluid.frame(this.reg?.frame); U.uAcq.value = this.reg?.acqua ?? .95;   // quanto e' limpida l'acqua: 1 per il liquor
    (this.reg ? this.reg.g : this.p.g).add(this.fxg);
    if (this.reg) { this.reg.world = this; this.reg.g.visible = true; this.reg.acts = Object.fromEntries(proc.ACTIONS.map(a => [a.id, a])); }
    this.p.g.visible = !this.reg; this.bench.visible = this.ben = false; this.hf = null; this.gk = null; this.jets.length = 0;
  }
  height(x, z) { return this.reg ? this.reg.height(x, z) : this.p.height(x, z); }
  get isOpen() { return this.reg ? this.reg.isOpen : this.p.o.b > .3; }

  hit(objs, x, z, dy = 0) { this.ray.set(V(x, 20, z), V(0, -1, 0)); const h = this.ray.intersectObjects(objs, false)[0]; return V(x, (h ? h.point.y : -4) + dy, z); }

  #points() {
    const p = this.p, S = p.parts; p.g.updateMatrixWorld(true); const on = (k, x, z, dy = .05) => this.hit([S[k]], x, z, dy);
    this.P = {
      svcT: on('svc', -3.5, -5.15),
      ivcT: on('ivc', -3.5, 5.1),
      canAo: on('ao', -1.5, -6),
      canSvc: on('svc', -3.6, -6.1),
      canIvc: on('ivc', -3.5, 6.2),
      clamp: on('ao', -1.5, -4.6),
      root: this.hit([p.sick.body], -1.45, -2.2, .05),
      vent: V(-3.9, -5.6, -.9),
      // CABG anatomical landmarks on the real BodyParts3D heart & aorta
      canRa: this.hit([p.sick.body], -3.45, -.75, .08),
      lad: V(0, -9, 0), rca: V(0, -9, 0),
      aorto: on('ao', -.85, -3.25, .10),
    };
    if (this.P.root.y < -3) this.P.root.set(-1.4, -1.2, -2.3);
    if (this.P.canRa.y < -3.5) this.P.canRa.set(-3.45, -.4, -.75);
    // i bersagli coronarici stanno sull'arteria vera del modello: tratto dritto lungo il vaso, piu' il punto a monte per il laccio
    // discendente anteriore oltre la biforcazione; destra nel suo solco, dove e' larga circa 2 mm
    this.cor = { lad: this.#coro(V(3.43, 0, 2.66), V(.1, 0, 1), 1.25), rca: this.#coro(V(-3.3, 0, 1.95), V(-.37, 0, .93), 1) };
    this.P.lad.copy(this.cor.lad.p); this.P.rca.copy(this.cor.rca.p);
    if (this.P.aorto.y < -3.5) this.P.aorto.set(-.85, -1.35, -3.25);
    { this.ray.set(V(-2.1, -6.3, .35), V(0, 1, 0)); const h = this.ray.intersectObject(p.sick.body, false)[0]; this.pfoP = h ? h.point.clone().add(V(0, -.04, 0)) : V(-2.1, -4.4, .35); }
    this.bleedP = [V(-3.6, -5.75, -1.9), V(.2, -5.7, -2.95), V(2.9, -5.9, 1.2)];
  }

  // segue dall'alto una coronaria: a ogni passo cerca di traverso dove il primo tessuto colpito e' l'arteria e si ricentra
  #coro(c, d, up) {
    const [B, A] = this.p.sick.children, top = (x, z) => { this.ray.set(V(x, 20, z), V(0, -1, 0)); return this.ray.intersectObjects([A, B], false)[0]; };
    const mid = (q, e) => { const w = V(e.z, 0, -e.x); let m = 0, n = 0; for (let t = -.3; t <= .301; t += .03) { const h = top(q.x + w.x * t, q.z + w.z * t); if (h?.object === A) { m += t; n++; } } return n ? q.clone().addScaledVector(w, m / n) : q.clone(); };
    const walk = (sg, L) => { const o = []; let q = mid(c, d), e = d.clone().multiplyScalar(sg); for (let s = 0; s < L - .01; s += .13) { const n = mid(q.clone().addScaledVector(e, .13), e); e.lerp(n.clone().sub(q).normalize(), .4).normalize(); q = n; o.push(q); } return o; };
    const near = [...walk(-1, .26).reverse(), mid(c, d), ...walk(1, .26)], g = near.reduce((a, v) => a.add(v), V(0, 0, 0)).divideScalar(near.length), u = near[near.length - 1].clone().sub(near[0]).setY(0).normalize();
    const at = (q, dy) => { const h = top(q.x, q.z); return V(q.x, (h ? h.point.y : 1) + dy, q.z); }, pts = []; for (let i = -5; i <= 5; i++) pts.push(at(g.clone().addScaledVector(u, i / 5 * CORO), .10));
    return { p: at(g, .10), u, pts, up: at(walk(-1, up).pop(), .08), w: pts.map(v => this.#peso(v)) };
  }

  // quanto un punto della parete segue il ventricolo (0..1), letto dal triangolo colpito dall'alto
  #peso(q) { this.ray.set(V(q.x, 20, q.z), V(0, -1, 0)); const h = this.ray.intersectObjects(this.p.sick.children.slice(0, 2), false)[0]; if (!h) return 1; const g = h.object.geometry.attributes._w, f = h.face, b = h.barycoord; return b ? g.getY(f.a) * b.x + g.getY(f.b) * b.y + g.getY(f.c) * b.z : g.getY(f.a); }

  // dal cuore a riposo al cuore disegnato: lo stesso conto di BEAT in js/tissue.js (dilatazione, riempimento, battito, stabilizzatore)
  parete(v, w = 1) {
    const u = this.p.sick.un, C = u.uC0.value, A = u.uAx.value, s = u.uSys.value * w, dil = u.uDil.value * w, r = v.clone().sub(C), sm = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; let h = r.dot(A); r.addScaledVector(A, -h);
    const a = s * .16 * sm(Math.max(h, 0), 0, 6); r.applyAxisAngle(A, a).multiplyScalar((1 + dil * .17) * (1 - .15 * s) * lerp(1, lerp(.9, 1, u.uFill.value), w)); h *= (1 + dil * .10) * (1 - .085 * s);
    const p = C.clone().addScaledVector(A, h).add(r); p.y += .28 * s;
    const at = u.uAtr.value * (1 - w) * .055; if (at) p.lerp(V(-1.6, -2.6, .4), at * sm(p.distanceTo(V(-2.6, -1.8, 1)), 4.6, 2));
    const f = u.uVF.value * w, T = U.uTime.value; if (f) p.addScaledVector(r.normalize(), f * (.075 * Math.sin(p.x * 3.1 + T * 31) * Math.sin(p.z * 2.7 - T * 27) + .06 * Math.sin(p.y * 3.9 + T * 43 + p.x * 2)));
    const Q = u.uTouch.value, I = u.uTouchA.value; for (let i = 0; i < 4; i++) { const k = I.getComponent(i); if (k) { const c = Q[i], d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2; p.y -= k * Math.exp(-d / (c.w * c.w)); } }
    const S = u.uStab.value; if (S.w > 0) p.lerp(v, S.w * Math.exp(-((v.x - S.x) ** 2 + (v.y - S.y) ** 2 + (v.z - S.z) ** 2) * .22));
    return p.applyMatrix4(this.p.sick.matrixWorld);
  }

  #cabgRims() {
    const oval = (center, rx, rz, n = 24, surfObjs = null, u = V(0, 0, 1), dy = .08) => {
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const x = center.x + Math.sin(a) * rx * u.z - Math.cos(a) * rz * u.x;
        const z = center.z - Math.sin(a) * rx * u.x - Math.cos(a) * rz * u.z;
        let y = center.y + .06;
        if (surfObjs) {
          const h = this.hit(surfObjs, x, z, dy);
          if (h.y > -3.5) y = h.y;
        }
        pts.push(V(x, y, z));
      }
      return { p: center.clone(), n: V(0, 1, 0), len: Math.PI * (rx + rz), pts };
    };
    this.rims.svg_d = oval(this.P.rca, .12, CORO + .06, 24, this.p.sick.children.slice(0, 2), this.cor.rca.u, .02);
    this.rims.lima_d = oval(this.P.lad, .12, CORO + .06, 24, this.p.sick.children.slice(0, 2), this.cor.lad.u, .02);
    for (const k of ['svg_d', 'lima_d']) this.rims[k].w = this.rims[k].pts.map(v => this.#peso(v));
    this.rims.svg_p = oval(this.P.aorto, .36, .36, 24, [this.p.parts.ao]);
  }

  edge(z, q) { return this.p.edge(z, q); }

  // --- bersagli e percorsi, in coordinate mondo
  targets(kind) {
    if (this.reg) return this.reg.targets(kind);
    const P = this.P, d = this.p.donor, loc = (g, v) => v.clone().applyMatrix4(g.matrixWorld);
    switch (kind) {
      case 'stay': return [[-5, -1], [-5, 1], [3.6, -1], [3.6, 1]].map(([z, q]) => this.edge(z, q));
      case 'tapes': case 'snares': return [P.svcT.clone(), P.ivcT.clone()];
      case 'canAo': return [P.canAo.clone()];
      case 'canSvc': return [P.canSvc.clone()];
      case 'canIvc': return [P.canIvc.clone()];
      case 'canRa': return [P.canRa.clone()];
      case 'clamp': return [P.clamp.clone()];
      case 'aorto': return [P.aorto.clone()];
      case 'lad': case 'rca': { const c = this.cor[kind]; return [this.parete(c.p, c.w[5])]; }
      case 'ladSnare': return [this.parete(this.offP.lad)];
      case 'rcaSnare': return [this.parete(this.offP.rca, this.#peso(this.offP.rca))];
      case 'bleedC': return [this.edge(-2.4, 1), this.edge(1.6, 1), this.edge(.4, -1)].map((v, i) => v.add(V(i < 2 ? -.35 : .35, -.35, 0)));
      case 'bleed': return this.bleedP.map(v => v.clone());
      case 'pfo': return [loc(d, this.pfoP)];
      case 'pfofix': return [-.42, 0, .42].map(z => loc(d, this.pfoP.clone().add(V(0, 0, z))));
      case 'vent': return [P.vent.clone()];
      case 'root': return [P.root.clone()];
      case 'heart': return [V(.3, 1.2, 1.6)];
      case 'pace': {
        const heartBody = this.isCabg ? this.p.sick.body : d.body;
        return [this.hit([heartBody], -3.1, .3, .05), this.hit([heartBody], -.4, 3.4, .05)];
      }
      case 'decVen': return [P.canSvc.clone(), P.canIvc.clone(), P.vent.clone().setY(-3)];
      case 'decVenCabg': return [P.canRa.clone(), P.root.clone()];
      case 'decAo': return [P.canAo.clone()];
      case 'drains': return [V(-3.6, 1.9, 7.4), V(1.6, 1.9, 7.4)];
      case 'wires': return [-8, -5.4, -2.8, -.2, 2.4, 5].map(z => V(X0, this.p.bone(z) + .2, z));
    } return [];
  }

  path(kind, id) {
    if (this.reg) return this.reg.path(kind, id);
    const p = this.p, out = [], sick = v => this.deform(v.clone()).applyMatrix4(p.sick.matrixWorld);
    if (kind === 'midline' || kind === 'closing') { for (let z = Z0 + .1; z <= Z1 - .1; z += .45) out.push(V(X0, id === 'sterno' ? p.bone(clamp(z, -9.5, 8)) + .1 : p.skin(X0, z) - (id === 'fascia' ? .7 : 0), z)); return out; }
    if (kind === 'peri') { for (let z = -7.6; z <= 7; z += .45) { out.push(V(XM, Math.max(p.topS(XM, z) + .25, p.bone(clamp(z, -9.5, 8)) - 3.4), z)); } return out; }
    if (kind === 'lima_wall') {
      for (let z = -5.4; z <= 3.6; z += .45) {
        const e = this.edge(z, 1);
        out.push(V(e.x - .35, e.y - .35, z));
      }
      return out;
    }
    if (kind === 'rca_cut' || kind === 'lad_cut') { const c = this.cor[kind.slice(0, 3)]; return c.pts.map((v, i) => this.parete(v, c.w[i])); }
    const R = this.rims;
    if (kind === 'la1') return [40, 41, 42, 43, 44, 45, 46, 47, 0, 1, 2].map(i => sick(R.la.pts[i]));
    if (kind === 'la2') { for (let i = 2; i <= 31; i++) out.push(sick(R.la.pts[i])); return out; }
    if (kind === 'cuff') { for (let i = 0; i <= 48; i++) out.push(R.la.pts[i % 48].clone().add(V(0, -.05, 0)).applyMatrix4(p.donor.matrixWorld)); return out; }
    const pts = R[kind].pts, n = pts.length; let a = 0, b = 0; pts.forEach((q, i) => { if (q.x < pts[a].x) a = i; if (q.x > pts[b].x) b = i; });
    const arc = (s) => { const r = []; for (let i = a; ; i = (i + s + n) % n) { r.push(pts[i]); if (i === b) break; } return r; }; const A = arc(1), B = arc(-1), my = q => q.reduce((m, v) => m + v.y, 0) / q.length; const up = my(A) > my(B) ? A : B;
    return up.map(v => { const o = v.clone().sub(R[kind].p); o.addScaledVector(R[kind].n, -o.dot(R[kind].n)).normalize(); return sick(v.clone().addScaledVector(o, .06)); });
  }

  #mw(R) { return R.w.reduce((a, b) => a + b, 0) / R.w.length; }
  bites(kind, n) {
    if (this.reg) return this.reg.bites(kind, n);
    const R = this.rims[kind], pts = R.w ? R.pts.map((v, i) => this.parete(v, R.w[i])) : R.pts, O = R.w ? this.parete(R.p, this.#mw(R)) : R.p, c = pts.length; let s = 0, dir = 1;
    if (kind === 'la') s = 19;
    else if (kind === 'svg_d' || kind === 'lima_d' || kind === 'svg_p') s = 0; // start at heel (cranial end)
    else pts.forEach((q, i) => { if (q.y < pts[s].y) s = i; });
    const cum = [0]; for (let i = 1; i <= c; i++) cum.push(cum[i - 1] + pts[(s + (i - 1) * dir + c) % c].distanceTo(pts[(s + i * dir + c) % c]));
    const L = cum[c], g = this.gap[kind] || 0;
    return Array.from({ length: n }, (_, k) => {
      const t = k / n * L; let i = 1; while (cum[i] < t) i++;
      const f = (t - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = pts[(s + (i - 1) * dir + c) % c], b = pts[(s + i * dir + c) % c];
      const q = a.clone().lerp(b, f), o = q.clone().sub(O); o.addScaledVector(R.n, -o.dot(R.n)).normalize();
      const w = (kind === 'la' || kind === 'svg_d' || kind === 'lima_d' || kind === 'svg_p') ? q.clone().add(V(0, kind.endsWith('_d') ? .03 : .06, 0)) : q.clone().addScaledVector(R.n, g * .5).addScaledVector(o, .08);
      return { q, o, w };
    });
  }

  deform(v) { const a = this.p.sick.un.uTouchA.value.y, c = this.p.sick.un.uTouch.value[1]; if (a) { const d = Math.hypot(v.x - c.x, v.y - c.y, v.z - c.z); v.y -= a * Math.exp(-d * d / (c.w * c.w)); } return v; }

  // --- oggetti fissi
  #tools() {
    const ov = (c, z1, q, r, far) => { const p0 = this.p, b = p0.o.b; p0.o.b = 1; const e = p0.rim(z1); p0.o.b = b; const ex = e.cx + q * e.b, ys = p0.skin(clamp(ex + q, -11, 9), z1) + .55 * e.w; return [V(lerp(c.x, ex, .55), lerp(c.y, ys, .52) + .2, lerp(c.z, z1, .6)), V(ex + q * .1, ys + r + .55, z1), V(ex + q * 2.6, ys + r + .3, z1), V(ex + q * 6.5, p0.ground(ex + q * 6.5, z1) + r + .75, z1), ...far.map(v => V(v.x, Math.max(v.y, p0.ground(clamp(v.x, -21, 19), v.z) + r + .55), v.z))]; };
    const S = this.hand.src, F = this.field, P = this.P, add = (n, o) => { o.visible = false; o.traverse?.(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } }); F.add(o); return this.o[n] = o; }, G = (...a) => { const g = new THREE.Group(); g.add(...a); return g; }, sk = (x, z, dy) => V(x, Math.max(this.p.skin(clamp(x, -11, 9), clamp(z, -11, 11)), this.p.ground(x, z) + .35) + dy, z);
    for (const k of ['l', 'r', 'bar', 'crank']) { const o = S['retractor_' + k].clone(); o.traverse(m => { if (m.material === MAT.steel || m.material === MAT.steel_dark) m.material = MAT.fieldSteel; }); if (k === 'crank') { const m = new THREE.Mesh(new THREE.CylinderGeometry(.36, .42, 2.6, 24), MAT.fieldSteel); m.position.set(1.5, 3.5, 0); o.add(m); } add('ret_' + k, o); }
    this.aoRig = new THREE.Group(); F.add(this.aoRig);
    // cannule e linee
    this.tm = {
      art: tubeMat([.40, .012, .008]),
      ven: tubeMat([.12, .006, .012]),
      vent: tubeMat([.24, .008, .01], 0),
      lima: tubeMat([.58, .12, .08], 0),
      svg: tubeMat([.42, .07, .09], 0),
    };
    const A = P.canAo, B = P.canSvc, C = P.canIvc, RA = P.canRa;
    add('canAo', G(pipe([A.clone().add(V(0, -.5, .1)), A.clone().add(V(0, .7, -.2)), V(-1.1, 2.6, -8.3), sk(-.4, -11.2, 1.4), sk(1.4, -15, 1.2), V(4, 3.2, -26), V(6, 2, -44)], .42, this.tm.art, 140), this.#ring(A, V(0, 1, -.15), .62)));
    add('canSvc', G(pipe([B.clone().add(V(.1, -.4, .3)), B.clone().add(V(-.3, .8, -.1)), ...ov(B, -6.6, -1, .5, [V(-24, 2.4, -4), V(-44, 1, 2)])], .5, this.tm.ven, 140), this.#ring(B, V(-.3, 1, 0), .7)));
    add('canIvc', G(pipe([C.clone().add(V(.1, -.4, -.3)), C.clone().add(V(-.3, .8, .1)), ...ov(C, 5.4, -1, .5, [V(-24, 2.2, 4), V(-44, 1, 7)])], .5, this.tm.ven, 140), this.#ring(C, V(-.3, 1, 0), .7)));
    // CABG: Single two-stage venous cannula entering the right atrial appendage
    add('canRa', G(pipe([RA.clone().add(V(.1, -.5, .1)), RA.clone().add(V(-.4, .9, .15)), ...ov(RA, .8, -1, .52, [V(-24, 2.2, 1), V(-44, 1, 5)])], .52, this.tm.ven, 140), this.#ring(RA, V(-.3, 1, .1), .72)));
    add('ventLV', pipe([P.vent, V(-5, -3.6, -.8), V(-5.9, .6, -.6), sk(-8.8, -.2, .7), sk(-13, 0, .6), V(-24, 2, .6), V(-44, 1, 4)], .2, this.tm.vent, 110, 10));
    add('ventAo', G(pipe([P.root, P.root.clone().add(V(.3, 1.4, -.3)), V(1.8, 3, -5), sk(7.2, -7.4, .8), sk(12, -10, .5), V(26, 2, -18), V(44, 1, -26)], .13, this.tm.vent, 100, 8), this.#ring(P.root, V(.2, 1, -.2), .3)));

    // CABG: 3D Bypass Grafts (LIMA pedicle to LAD + Saphenous Vein Graft from Aorta to RCA)
    const limaOrigin = V(4.4, 1.35, -5.2);
    add('limaRest', pipe([limaOrigin, V(4.8, 1.45, -2.5), V(4.7, 1.55, .6), V(4.4, 1.65, 3.1)], .18, this.tm.lima, 70, 10));
    // arrivo sulla coronaria: il graft scende da monte e si apre sull'ovale della sutura
    const calo = k => { const { p, u } = this.cor[k], a = (d, y) => p.clone().addScaledVector(u, -d).add(V(0, y, 0)); return [a(.62, .50), a(.24, .27), a(0, -.06)]; };
    add('limaGraft', this.#bocca(pipe([limaOrigin, V(4.3, 2.05, -2.0), V(4.05, 2.45, .35), ...calo('lad')], .17, this.tm.lima, 110, 14), 'lima_d', 1));
    const svgMid1 = V(-2.95, 1.95, .75), svgMid2 = V(-2.35, .85, -1.65), giu = calo('rca').reverse();
    add('svgDistal', this.#bocca(pipe([...giu, svgMid1, svgMid2, V(-1.45, -.15, -2.75)], .22, this.tm.svg, 110, 14), 'svg_d', 0));
    add('svgFull', this.#bocca(pipe([...giu, svgMid1, svgMid2, P.aorto.clone().add(V(0, .05, 0))], .22, this.tm.svg, 120, 14), 'svg_d', 0));
    this.#offpump(add, G, ov);

    // fettucce e tubicini di gomma
    this.snare = [P.svcT, P.ivcT].map((c, i) => { const cy = c.y - 1.12, loop = [], z = c.z; for (let k = 0; k <= 16; k++) { const a = Math.PI * (.62 + 1.76 * k / 16); loop.push(V(c.x + Math.cos(a) * 1.28, cy + Math.sin(a) * 1.2, z + (k / 16 - .5) * .12)); }
      const tail = [V(c.x - .55, c.y + .6, z), ...ov(V(c.x - .55, c.y + .6, z), i ? 3.9 : -4.4, -1, .13, [])]; const t1 = pipe([...loop.slice().reverse(), ...tail], .14, MAT.cotton, 120, 6), t2 = pipe([loop[16], ...tail.map((v, j) => v.clone().add(V(.1, .1, .22 + j * .1)))], .13, MAT.cotton, 60, 6);
      const curve = new THREE.CatmullRomCurve3(tail), rub = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, 3.6, 18, 1, true), MAT.rubber.clone()); rub.material.side = THREE.DoubleSide; add('tape' + i, G(t1, t2)); add('snare' + i, rub); return { c, rub, curve, loop: [t1, t2] }; });
    // clamp aortico
    const cl = G(S.clamp_a.clone(), S.clamp_b.clone()); cl.children.forEach(c => c.position.set(0, 0, 0)); const cg = add('clamp', G(cl)); cl.position.set(0, 0, 0); { const Y = V(.60, .74, -.30).normalize(), X = V(-1, 0, 0).addScaledVector(Y, Y.x).normalize(), Zc = V(0, 0, 0).crossVectors(X, Y); cg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Zc)); cg.position.copy(P.clamp).add(V(0, -.12, 0)).addScaledVector(X, -1.5).addScaledVector(Y, -.45); }
    for (const n of ['canAo', 'clamp', 'ventAo']) this.aoRig.add(this.o[n]);
    for (let i = 0; i < 4; i++) add('stay' + i, new THREE.Group());
    add('pace0', new THREE.Group()); add('pace1', new THREE.Group());
    const dm = new THREE.MeshPhysicalMaterial({ color: 0xe6ebea, roughness: .22, clearcoat: .8, transparent: true, opacity: .78 });
    add('drain0', pipe([V(-4.9, -3.4, -3), V(-5.1, -2.6, 2), V(-4.4, -.4, 6), V(-3.7, 2.4, 9.4), sk(-4.4, 11.6, .5), V(-6, 3, 17), V(-9, 1, 32)], .42, dm, 110, 14)); add('drain1', pipe([V(3.4, .2, -3), V(3.2, .9, 1), V(2.2, 1.2, 5.4), V(1.2, 2.7, 9.4), sk(1.6, 11.6, .5), V(3, 3, 17), V(5, 1, 32)], .42, dm, 110, 14));
    this.targets('wires').forEach((c, i) => { const z = c.z, y = c.y, sgn = i % 2 ? 1 : -1; add('wire' + i, G(pipe([V(X0 - 1.15, y - .9, z - .1), V(X0 - 1.05, y - .1, z - .08), V(X0 - .5, y + .1, z - .04), V(X0, y + .14, z), V(X0 + .5, y + .1, z + .04), V(X0 + 1.05, y - .1, z + .08), V(X0 + 1.15, y - .9, z + .1)], .05, MAT.wire, 50, 8), pipe(Array.from({ length: 15 }, (_, k) => V(X0 + Math.cos(k * 1.5) * .075 + k * .035 * sgn, y + .17 + Math.sin(k * 1.5) * .06, z + Math.sin(k * 1.5) * .04 + k * .02)), .045, MAT.wire, 60, 6), pipe(Array.from({ length: 15 }, (_, k) => V(X0 - Math.cos(k * 1.5) * .075 + k * .035 * sgn, y + .17 - Math.sin(k * 1.5) * .06, z - Math.sin(k * 1.5) * .04 + k * .02)), .045, MAT.wire, 60, 6))); });
    this.th = new Threads(MAT.prolene, 320, .034); this.sk = new Threads(MAT.prolene, 160, .045); this.seta = new Threads(MAT.silk, 420, .020); this.fxg.add(this.seta.m); this.fxg.add(this.th.m, this.sk.m);
    this.lineMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.07, .003, .003), roughness: .25, clearcoat: 1 }); this.lines = {};
  }

  // attrezzi dell'off-pump, appoggiati alla superficie vera del cuore
  #offpump(add, G, ov) {
    const P = this.P, M = MAT.fieldSteel, B = [this.p.sick.body], on = (x, z, d) => { const h = this.hit(B, x, z, d); return h.y < -3 ? V(x, P.lad.y - .6 + d, z) : h; };
    this.offP = { lad: this.cor.lad.up, rca: this.cor.rca.up };
    const stab = (c, q, u) => { // piedi ai due lati dell'arteria, quindi orientati (a meta' strada) come il vaso
      u = u.clone().add(V(0, 0, 1)).normalize(); const f = (s, d, y) => on(c.x + s * .66 * u.z + d * u.x, c.z - s * .66 * u.x + d * u.z, y), at = (s, d, y) => V(c.x + s * .66 * u.z + d * u.x, y, c.z - s * .66 * u.x + d * u.z);
      const su = d => .16 + .24 * Math.max(0, d - .05), feet = [-1, 1].map(s => pipe([-.95, -.45, .1, .65, 1.1].map(d => f(s, d, su(d))), .15, M, 40, 10)), T = [-1, 1].map(s => f(s, 1.1, su(1.1))), top = at(0, 1.75, Math.max(T[0].y, T[1].y) + .55);
      const yoke = pipe([T[0], at(-1, 1.55, top.y), top, at(1, 1.55, top.y), T[1]], .15, M, 50, 10), ball = new THREE.Mesh(new THREE.SphereGeometry(.30, 20, 14), M); ball.position.copy(top);
      const arm = pipe([top, V(top.x + q * .8, top.y + 1.5, top.z + 1.0), ...ov(V(top.x, top.y + 1.6, top.z + .6), 6.4, q, .26, [])], .24, M, 90, 12);
      const cups = feet.length && [-1, 1].flatMap(s => [-.7, 0, .7].map(d => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.19, .22, .12, 16), MAT.clear); m.position.copy(f(s, d, .05)); return m; }));
      return G(...feet, yoke, ball, arm, ...cups);
    };
    add('stabL', stab(P.lad, 1, this.cor.lad.u)); add('stabR', stab(P.rca, -1, this.cor.rca.u));
    const red = new THREE.MeshPhysicalMaterial({ color: 0xc4281c, roughness: .34, clearcoat: .5 });
    const snare = (c, q) => { const e = [...ov(V(c.x, c.y + .6, c.z), c.z - 1.4, q, .1, [])], at = d => pipe([V(c.x - q * .42, c.y - .22, c.z + d), V(c.x - q * .22, c.y + .04, c.z + d), V(c.x, c.y + .10, c.z + d * .5), V(c.x + q * .26, c.y + .10, c.z + d), V(c.x + q * .55, c.y + .5, c.z + d * 1.6), ...e.map(v => v.clone().add(V(0, 0, d * 2)))], .055, red, 80, 7); return G(at(.09), at(-.09)); };
    add('snareL', snare(this.offP.lad, 1)); add('snareR', snare(this.offP.rca, -1));
    // clamp laterale: prende una piega della parete anteriore dell'aorta, attorno al punto della prossimale
    { const S = this.hand.src, g = G(S.clamp_a.clone(), S.clamp_b.clone()); g.children.forEach(o => { o.position.set(0, 0, 0); o.traverse(m => { if (m.material === MAT.steel || m.material === MAT.steel_dark) m.material = M; }); });
      const Y = V(-.62, .70, -.36).normalize(), X = V(0, .2, 1).addScaledVector(Y, -V(0, .2, 1).dot(Y)).normalize(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, V(0, 0, 0).crossVectors(X, Y))); g.scale.setScalar(.62); g.position.copy(P.aorto).add(V(.62, -.22, .05)).addScaledVector(Y, -.3); add('sideCl', G(g));
      const f = pipe([-.62, -.3, 0, .3, .62].map(d => P.aorto.clone().add(V(.02 - .5 * Math.sqrt(Math.max(0, 1 - (d / .66) ** 2)), .02 - .10 * Math.abs(d), d))), .05, M, 30, 8); this.o.sideCl.add(f); }
    { const c = P.lad, u = this.cor.lad.u, q = [[-.5, -.14], [-.2, -.03], [0, .03], [.2, -.03], [.5, -.14]].map(([d, y]) => on(c.x + d * u.x, c.z + d * u.z, y)); add('cshunt', G(pipe(q, .055, MAT.clear, 40, 10), pipe([q[2], q[2].clone().add(V(.25, .5, .1)), q[2].clone().add(V(.9, .9, .5))], .018, MAT.silk, 20, 5))); }
  }

  // estremita' di un graft (end: 1 ultimo anello del tubo, 0 il primo) che si allarga fino all'ovale della sutura e poi segue la parete del cuore
  #bocca(m, rim, end) {
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, { radialSegments: n, tubularSegments: S } = g.parameters, L = m.curve.getLength(), R = this.rims[rim], k = R.pts.length, Z = .42, FA = 2.4, o = V(0, 0, 0), q = new THREE.Quaternion(), u = this.cor[rim === 'svg_d' ? 'rca' : 'lad'].u, w = V(u.z, 0, -u.x), mw = this.#mw(R), F = m.userData.segue = { i: [], v: [], w: [], k: [] };
    for (let e = 0; e * L / S < FA; e++) {
      const i = end ? S - e : e, x = e * L / S, f = Math.max(0, 1 - x / Z), b = f * f * (3 - 2 * f), c = m.curve.getPointAt(i / S), t = m.curve.getTangentAt(i / S), y = clamp((FA - x) / (FA - Z), 0, 1); if (!end) t.negate(); q.setFromUnitVectors(t, V(0, -1, 0));
      for (let j = 0; j <= n; j++) {
        const v = i * (n + 1) + j; let pw = mw;
        if (b) { o.fromBufferAttribute(P, v).sub(c).applyQuaternion(q); const a = Math.atan2(o.dot(w), -o.dot(u)) / 6.2832 * k, h = ((a % k) + k) % k, h0 = (h | 0) % k, h1 = (h0 + 1) % k; pw = lerp(mw, lerp(R.w[h0], R.w[h1], h - h0), b); o.fromBufferAttribute(P, v).lerp(R.pts[h0].clone().lerp(R.pts[h1], h - h0), b); P.setXYZ(v, o.x, o.y, o.z); }
        F.i.push(v); F.v.push(V(P.getX(v), P.getY(v), P.getZ(v))); F.w.push(pw); F.k.push(y * y * (3 - 2 * y));
      }
    }
    g.computeVertexNormals(); for (let i = 0; i <= S; i++) { const a = i * (n + 1), b = a + n; o.fromBufferAttribute(N, a).add(V(N.getX(b), N.getY(b), N.getZ(b))).normalize(); N.setXYZ(a, o.x, o.y, o.z); N.setXYZ(b, o.x, o.y, o.z); }
    return m;
  }
  #segue() { for (const k of ['limaGraft', 'svgDistal', 'svgFull']) { const m = this.o[k]; if (!m.visible) continue; const F = m.userData.segue, P = m.geometry.attributes.position; F.v.forEach((v, j) => { const d = v.clone().lerp(this.parete(v, F.w[j]), F.k[j]); P.setXYZ(F.i[j], d.x, d.y, d.z); }); P.needsUpdate = true; } }

  #ring(c, dir, r) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .05, 8, 30), MAT.prolene); m.position.copy(c).add(V(0, .1, 0)); m.quaternion.setFromUnitVectors(V(0, 0, 1), dir.clone().normalize()); return m; }

  #bench() {
    const g = this.bench = new THREE.Group(); g.visible = false; const cloth = new THREE.Mesh(new THREE.PlaneGeometry(130, 130, 90, 90), this.p.benchCloth), a = cloth.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); a.setZ(i, .35 * Math.sin(x * .23 + Math.sin(y * .17) * 2) * Math.sin(y * .19 + x * .06) + .2 * Math.sin(x * .6 + y * .35)); } cloth.geometry.rotateX(-Math.PI / 2); cloth.geometry.computeVertexNormals(); cloth.position.y = -.55; cloth.receiveShadow = true; g.add(cloth);
    const b = this.hand.src.basin.clone(); b.position.set(0, 0, 0); b.traverse(m => { m.castShadow = m.receiveShadow = true; if (m.material === MAT.steel || m.material === MAT.steel_dark) m.material = MAT.bareSteel; }); g.add(b);
    const ice = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .07, clearcoat: 1, clearcoatRoughness: .02, transparent: true, opacity: .52, envMapIntensity: 1.3 }), geo = new THREE.IcosahedronGeometry(1, 1), q = geo.attributes.position, rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77); const jit = {}; for (let i = 0; i < q.count; i++) { const k = [q.getX(i), q.getY(i), q.getZ(i)].map(v => v.toFixed(2)).join(); jit[k] ??= .72 + rnd() * .5; q.setXYZ(i, q.getX(i) * jit[k], q.getY(i) * jit[k] * .8, q.getZ(i) * jit[k]); } geo.computeVertexNormals();
    const N = 1500, im = new THREE.InstancedMesh(geo, ice, N), o = new THREE.Object3D(); for (let i = 0; i < N; i++) { const r = 11.6 * Math.sqrt(rnd()), t = rnd() * 6.283, inn = r < 5; o.position.set(Math.cos(t) * r, (inn ? 2.5 : 2.9) + rnd() * 1.4 - (r > 10 ? .3 : 0), Math.sin(t) * r); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.scale.setScalar(.16 + rnd() * rnd() * .62); o.updateMatrix(); im.setMatrixAt(i, o.matrix); const pk = Math.max(0, 1 - r / 10.5) * (.25 + rnd() * .9) + (rnd() < .08 ? .5 : 0); im.setColorAt(i, new THREE.Color(.40, .56, .63).lerp(new THREE.Color(.62, .15, .14), clamp(pk, 0, .85))); } im.receiveShadow = true; im.castShadow = true; g.add(im);
    const wm = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.05, .12, .145), roughness: .05, clearcoat: 1, transparent: true, opacity: .78 }); wm.onBeforeCompile = q => { Object.assign(q.uniforms, { uN: U.uN, uN2: U.uN2, uTime: U.uTime }); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xyz;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;uniform sampler2D uN,uN2;uniform float uTime;')
      .replace('#include <map_fragment>', `vec2 q=vQ.xz; vec2 wa=vec2(texture2D(uN2,q*.021+uTime*.0011).b,texture2D(uN2,q*.021+.5-uTime*.0009).b)-.5; float cl=texture2D(uN,q*.030+wa*.42).r*.7+texture2D(uN,q*.085+wa*.9).r*.4; float nr=exp(-dot(q,q)/62.); float bd=smoothstep(.30,.95,cl*.85+nr*.55); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.012,.010),bd*.80); diffuseColor.a=mix(.74,.95,bd);`)
      .replace('#include <normal_fragment_maps>', `{ vec2 e=vec2(.02,0.); vec2 p=q*.05+uTime*.006; float n0=texture2D(uN2,p).b; vec3 g=vec3(n0-texture2D(uN2,p+e.xy).b,0.,n0-texture2D(uN2,p+e.yx).b); normal=normalize(normal+(viewMatrix*vec4(g,0.)).xyz*1.1); }`).replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;'); };
    const w = new THREE.Mesh(new THREE.CircleGeometry(12.1, 60), wm); w.rotation.x = -Math.PI / 2; w.position.y = 3.4; w.receiveShadow = true; g.add(w);
    const d = this.p.donor, f = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.035, .004, .004), roughness: .3, clearcoat: .6 })); f.scale.set(.16, .26, .5); f.position.copy(this.pfoP); f.visible = false; this.pfoM = f; d.add(f); this.pfoT = new Threads(MAT.prolene, 12, .04); this.pfoT.m.visible = false; d.add(this.pfoT.m);
  }

  #fx() {
    const N = 760, m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.22, .006, .004), roughness: .06, clearcoat: 1, clearcoatRoughness: .03 }), N); m.frustumCulled = false; m.castShadow = true; m.count = N; this.drops = Array.from({ length: N }, () => ({ l: 0, p: V(0, -90, 0), v: V(0, 0, 0), r: .05, k: 0 })); this.dm = m; { const w = new THREE.Color(1, 1, 1); for (let i = 0; i < N; i++) m.setColorAt(i, w); } this.dN = 0; this.fxg.add(m);
    const bm = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.24, .005, .004), roughness: .1, clearcoat: 1 }), ch = new THREE.MeshStandardMaterial({ color: new THREE.Color(.045, .014, .007), roughness: .95, transparent: true, depthWrite: false, map: null }); { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 14 * Math.sqrt(i / 60), g = x.createRadialGradient(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 0, 32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 5 + (i * 7 % 6)); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); } ch.alphaMap = null; ch.map = new THREE.CanvasTexture(c); }
    this.bl = this.bleedP.map(c => { const a = new THREE.Mesh(new THREE.SphereGeometry(.42, 18, 12), bm), b = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), ch); a.scale.y = .35; a.position.copy(c); b.position.copy(c).add(V(0, .04, 0)); b.rotation.x = -Math.PI / 2; a.visible = b.visible = false; this.field.add(a, b); return { a, b, c }; });
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); const tx = new THREE.CanvasTexture(cv);
    this.smoke = Array.from({ length: 26 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color: new THREE.Color(.55, .58, .6), transparent: true, opacity: 0, depthWrite: false })); s.l = 0; s.visible = false; this.fxg.add(s); return s; });
    this.spark = new THREE.PointLight(0x9fc4ff, 0, 9, 1.6); this.fxg.add(this.spark);
  }

  // k come in Fluid.add: 0 sangue fresco, 1 sangue vecchio, 2 acqua
  drop(p, vx, vy, vz, r, k = 0) { const d = this.drops[this.dN = (this.dN + 1) % this.drops.length]; d.l = 1.6; d.r = r; if (d.k !== k) { d.k = k; this.dm.setColorAt(this.dN, (this.dC ??= new THREE.Color()).setRGB(...(k < 1 ? [1, 1, 1] : [lerp(.24, 1.5, k - 1), lerp(2.4, 55, k - 1), lerp(1.5, 78, k - 1)]))); this.dm.instanceColor.needsUpdate = true; } d.p.copy(p); d.v.set(vx, vy, vz); return d; }
  spurt(at, n = 10, f = 6) { const R = Math.random; for (let i = 0; i < n; i++) this.drop(at, (R() - .5) * f, f * (.7 + R() * .8), (R() - .5) * f, .02 + R() ** 2.2 * .085); }
  jet(at, v, rate = 140, T = .6, pulse = 0, sp = .09, big = 1) { this.jets.push({ at: at.clone(), v: v.clone(), rate, T, T0: T, pulse, sp, big, a: 0, t: 0 }); }
  ooze(at, r = .5, a = .08, n = 5) { for (let i = 0; i < n; i++) { const t = Math.random() * 6.283, k = Math.sqrt(Math.random()) * r; this.fluid.add(at.x + Math.cos(t) * k, at.z + Math.sin(t) * k, .12 + Math.random() * .22, a); } }
  suckAt(p, dt) { for (let i = 0; i < 3; i++) this.fluid.add(p.x + (Math.random() - .5) * .8, p.z + (Math.random() - .5) * .8, .85, -dt * .9); this.baseK = Math.max(0, this.baseK - dt * .45); }
  surf(x, z) { return this.reg ? this.reg.height(x, z) : Math.abs(x + 1) > 10 || Math.abs(z) > 11.5 ? this.p.ground(x, z) + .2 : this.p.height(x, z); }

  #heights() {
    if (this.reg) { this.reg.g.updateMatrixWorld(true); this.fluid.heights(this.reg.heightList(), null); this.reg.hd = this.hd = 0; return; }
    const p = this.p, O = this.o, o = p.o, L = [[p.wound], [p.around], [p.drape, 1], ...p.towels.map(t => [t, 1])], mv = [p.sick, p.donor, p.parts.ao, p.parts.pa]; if (o.saw > 20) p.gauze.forEach(g => L.push([g, 1]));
    if (o.b > .02) { L.push([p.cradle], [p.peri]); for (const k in p.parts) L.push([p.parts[k]]); if (!p.sick.gone) L.push([p.sick.body]); else if (p.donor.seated && !this.ben) L.push([p.donor.body]); if (O.ret_l.visible) for (const k of ['ret_l', 'ret_r']) O[k].traverse(m => m.isMesh && L.push([m])); }
    const keep = mv.map(m => [m.position.clone(), m.quaternion.clone()]); mv.forEach(m => { m.position.set(0, 0, 0); m.quaternion.identity(); }); p.g.updateMatrixWorld(true);
    const S = WB * o.b + (o.scalp > Z0 ? lerp(.95 * o.s, 1.15, o.b) * (o.close > 20 ? 0 : 1) : 0), n = [lerp(X0, XM, o.b), S], w = this.hw && Math.abs(this.hw[1] - S) > 1e-4 ? [...this.hw, ...n] : null; this.hw = n; this.fluid.heights(L, w); mv.forEach((m, i) => { m.position.copy(keep[i][0]); m.quaternion.copy(keep[i][1]); }); p.g.updateMatrixWorld(true); this.hd = 0;
  }

  flow(dt) {
    if (!this.st) return; if (this.reg?.hd) this.hd = 1; if (this.hd || this.seed) this.#heights(); if (this.seed) { this.seed = 0; this.#preseed(); } if (!this.ben) this.fluid.step(Math.min(dt, .05), 3);
  }

  #preseed() {
    if (this.reg) { this.fluid.clear(); this.reg.bs.forEach(b => b.t = 0); this.fluid.step(.02, 1); this.reg.preseed(this.fluid, id => id in this.st.done); return; }
    const F = this.fluid, R = this.rnd, D = id => id in this.st.done, o = this.p.o; F.clear(); this.bs.forEach(b => b.t = 0); if (!D('cute')) { F.step(.02, 1); return; }
    const n = D('sterno') ? 95 : 26; for (let i = 0; i < 9; i++) { const q = R() < .5 ? -1 : 1, z = lerp(Z0 + 2, Z1 - 2, R()), rr = this.p.rim(z); F.add(rr.cx + q * (rr.s + 1 + R() * 3), z, .10 + R() * .16, .022 + R() * .03, q * (3 + R() * 3), (R() - .5) * 4); }
    for (let i = 0; i < n; i++) { const q = R() < .5 ? -1 : 1, z = lerp(Z0, Z1 + 1, R()), rr = this.p.rim(clamp(z, Z0 + .3, Z1 - .3)); F.add(rr.cx + q * (rr.s + .3 + R() ** 1.6 * 6.5), z + (R() - .5) * 3, .018 + R() ** 7 * .34, .03 + R() * .08, R() * 1.8 * q, (R() - .5)); }
    if (D('sterno')) for (const g of this.p.gauze) { const a = g.geometry.attributes.position; for (let i = 0; i < 15; i++) { const k = (R() * a.count) | 0; F.add(a.getX(k), a.getZ(k), .25 + R() * .55, .05 + R() * .10); } }
    for (let i = 0; i < 34; i++) { this.#bleed(.22, i * .22, D, { sys: 0 }); if (o.b > .3 && i % 3 === 0) for (const b of this.bs) if (R() < .3) F.add(this.p.rim(b.z).cx + b.q * R() * 5, b.z, .10 + R() * .2, .03 + R() * .04); F.step(.05, 7); }
  }

  #bleed(dt, t, D, beat) {
    if (this.reg) {
      const r = this.reg, st = this.st, F = this.fluid, R = Math.random; r.bleed(F, dt, t, D('protamina') ? .5 : 1);
      // punti radi: gemizio dalla linea di sutura quando torna il flusso, finche' non si chiude
      for (const k in r.rims) { const S = r.rims[k], B = st.bites[S.id]; if (!B || !D(S.id) || !S.flow?.(D)) continue; const L = this.leak[k] ??= r.bites(k, B.length).map(b => ({ p: b.w.clone(), o: b.o.clone() })), pr = .35 + beat.sys; B.forEach((q, i) => { const w = Math.max(0, .84 - q) * 1.4 + .02, l = L[i]; if (!l) return; F.add(l.p.x + l.o.x * .1, l.p.z + l.o.z * .1, .08, w * dt * .22 * pr); if (q < .7 && R() < dt * 10 * w * pr) this.drop(l.p, l.o.x * 4 + (R() - .5) * 2, 4 + R() * 4, l.o.z * 4 + (R() - .5) * 2, .02 + R() * .03); }); }
      return;
    }
    const p = this.p, o = p.o, st = this.st, F = this.fluid, R = Math.random; if (this.ben || !(D('cute') || st.tr.cute)) return; const heal = D('protamina') ? .35 : 1, inside = o.b > .25;
    for (const b of this.bs) { if (b.z > o.scalp - .15 || b.z < o.close + .3) { b.t = 0; continue; } b.t += dt; const r = p.rim(b.z), cau = b.z < U.uZBovie.value ? .42 : 1, k = b.w * (1.5 * Math.exp(-b.t / 4.5) + .16 * Math.exp(-b.t / 70) + .018) * cau * heal * (.62 + .38 * Math.sin(t * 1.1 + b.f * 3));
      F.add(r.cx + b.q * (r.s + .06 + R() * .16), b.z + (R() - .5) * .14, .09 + R() * .06, k * dt * .62); if (!inside) F.add(r.cx + b.q * r.s * R(), b.z + (R() - .5) * .8, .12 + R() * .1, k * dt * .30); else F.add(r.cx + b.q * (r.b - .10 - R() * .3), b.z + (R() - .5) * .2, .13, b.w * dt * heal * (.050 * Math.exp(-b.t / 90) + .012)); }
    if (this.off ? D('un_lad') && !D('emostasi') : D('unclamp') && !(D('dec_ao') && D('protamina'))) {
      const pairs = this.isCabg ? [['svg_d', 'an_svg_d'], ['lima_d', 'an_lima'], ['svg_p', 'an_svg_p']] : [['ao', 'an_ao'], ['pa', 'an_pa'], ['svc', 'an_svc'], ['ivc', 'an_ivc'], ['la', 'an_la']];
      for (const [k, id] of pairs) {
        const B = st.bites[id]; if (!D(id) || !B || (this.off && !D({ svg_d: 'un_rca', lima_d: 'un_lad', svg_p: 'side_off' }[k]))) continue;
        const L = this.leak[k] ??= this.bites(k, B.length).map(b => ({ p: b.w.clone(), o: b.o.clone() }));
        const pr = (k === 'ao' || k === 'svg_p' ? 1.5 : .75) * (.35 + beat.sys);
        B.forEach((q, i) => { const w = Math.max(0, .84 - q) * 1.9 + .035, l = L[i]; if (!l) return; F.add(l.p.x + l.o.x * .15, l.p.z + l.o.z * .15, .13, w * dt * .34 * pr); if (q < .7 && R() < dt * 16 * w * pr) this.drop(l.p, l.o.x * 5 + (R() - .5) * 2, 5 + R() * 5, l.o.z * 5 + (R() - .5) * 2, .025 + R() * .04); });
      }
    }
  }

  // incisione aperta fino alla frazione f del percorso: buca il tessuto (js/tissue.js) e mette sotto labbra, parete interna e lume.
  // Tutto in coordinate di riposo, quindi si muove insieme al cuore che batte.
  #slit(k, i, body, f, path, W, D) {
    const un = body.material.un, S = (this.sl ??= {})[k] ??= {}; if (S.f === f) return; S.f = f; un.uSB.value[i].w = 0; if (S.m) S.m.visible = f > 0; if (!f) return;
    if (!S.p) {
      const p = S.p = path().map(v => v.clone().add(V(0, -.1, 0))), g = body.geometry.attributes, c = p[p.length >> 1], q = V(0, 0, 0); let b = 9e9, h = 0; for (let e = 0; e < g.position.count; e++) { const d = q.fromBufferAttribute(g.position, e).distanceToSquared(c); if (d < b) { b = d; h = e; } }
      S.wy = g._w.getY(h); S.n = V(g.normal.getX(h), g.normal.getY(h), g.normal.getZ(h)).normalize(); if (S.n.y < 0) S.n.negate(); const d = p[p.length - 1].clone().sub(p[0]); S.L = d.length(); S.d = d.addScaledVector(S.n, -d.dot(S.n)).normalize(); S.a = S.n.clone().cross(S.d);
      const B = S.B = [-1.6, -1.2, -1, -.86, -.62, -.32, 0, .32, .62, .86, 1, 1.2, 1.6], NA = S.NA = 25, G = new THREE.BufferGeometry(), I = [], w = new Float32Array(NA * B.length * 4); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NA * B.length * 3), 3)); G.setAttribute('_w', new THREE.BufferAttribute(w, 4));
      for (let a = 0; a < NA; a++) B.forEach((b, u) => { const o = a * B.length + u, t = Math.abs(b); w.set([0, S.wy, t > 1.3 ? .2 : 1, t >= 1 ? 1 : lerp(.16, .8, t * t)], o * 4); if (a < NA - 1 && u < B.length - 1) I.push(o, o + B.length, o + 1, o + 1, o + B.length, o + B.length + 1); }); G.setIndex(I);
      S.m = new THREE.Mesh(G, tissue(k === 'ao' ? 'vessel' : 'heart', un, { side: THREE.DoubleSide, whole: 1, ccr: .08 })); S.m.frustumCulled = false; S.m.receiveShadow = true; body.parent.add(S.m); if (k === 'ao') { S.m.position.copy(body.position); S.m.quaternion.copy(body.quaternion); }
    }
    const { p, n, d, a, L, B, NA } = S, P = S.m.geometry.attributes.position, h = L * f / 2, c = p[0].clone().addScaledVector(d, h), at = t => { const x = clamp(t, 0, 1) * (p.length - 1), j = Math.min(p.length - 2, x | 0); return p[j].clone().lerp(p[j + 1], x - j); }, mid = at(f / 2); c.addScaledVector(n, mid.sub(c).dot(n));
    un.uSA.value[i].set(c.x, c.y, c.z, h); un.uSB.value[i].set(d.x, d.y, d.z, W); un.uSC.value[i].set(a.x, a.y, a.z, .4);
    for (let e = 0; e < NA; e++) { const s = e / (NA - 1) * 2 - 1, w = Math.max(.004, W * Math.sqrt(Math.max(0, 1 - s * s))), k0 = Math.sqrt(w / W), o = at((s + 1) / 2 * f); B.forEach((b, u) => { const t = Math.abs(b), x = Math.sign(b) * (t <= 1 ? t * w : w + (t - 1) * W * .8), y = t > 1.3 ? -.012 : t >= 1 ? .012 * k0 : -D * k0 * Math.pow(1 - t * t, .55), v = o.clone().addScaledVector(a, x).addScaledVector(n, y); P.setXYZ(e * B.length + u, v.x, v.y, v.z); }); }
    P.needsUpdate = true; S.m.geometry.computeVertexNormals();
  }

  puff(at) { const s = this.smoke.find(q => q.l <= 0); if (s) { s.l = 1; s.position.copy(at); s.vx = (Math.random() - .3) * 1.4; s.visible = true; } }

  // --- stato -> scena
  sync(st, focus) {
    this.st = st; this.focus = focus; const D = id => id in st.done, part = (id, i) => D(id) || !!st.part[id]?.[i], p = this.p, O = this.o, tr = id => D(id) ? 1 : st.tr[id] || 0, zf = f => lerp(Z0 - .2, Z1 + .2, f);
    if (this.reg) { this.tg = this.reg.tg; this.tg.pool = st.pool || 0; this.reg.focus = focus; this.reg.tool = this.tool; this.reg.sync(st, D, part, tr); U.uZBovie.value = -40; U.uRaw.value = D('cute') || st.tr.cute ? 1 : 0; for (const k in this.reg.rims) if (!D(this.reg.rims[k].id)) delete this.leak[k]; return; }
    p.o.scalp = D('cute') ? 40 : st.tr.cute ? zf(tr('cute')) : Z0 - 2; U.uZBovie.value = D('fascia') ? 40 : st.tr.fascia ? zf(tr('fascia')) : -40; p.o.saw = D('sterno') ? 40 : st.tr.sterno ? zf(tr('sterno')) : Z0 - 2; p.o.peri = D('pericardio') ? 40 : st.tr.pericardio ? lerp(-8, 7.6, tr('pericardio')) : -40; p.o.close = D('pelle') ? 40 : st.tr.pelle ? zf(tr('pelle')) : -99;
    this.tg = {
      b: D('chiudi') ? 0 : D('divarica') ? 1 : st.crank || 0,
      s: D('cute') ? 1 : st.tr.cute ? .55 : 0,
      p: D('pericardio') ? 1 : 0,
      sickTh: focus === 'la2' && !D('espianto') ? .62 : 0,
      roll: focus === 'la1' && !D('la1') ? .5 : 0,
      cpb: D('cec') ? 1 : 0,
      vent: D('vent') || (this.isCabg && D('root')) ? 1 : 0,
      tight: D('lacci') && !D('lacci_off') ? 1 : 0,
      pool: st.pool || 0,
      graft: D(this.off ? 'side_off' : 'unclamp') ? 1 : .28,
      lima: D(this.off ? 'un_lad' : 'unclamp') ? 1 : .28,
    };
    const la = st.bites.an_la?.length || 0; this.tg.dTh = D('an_la') ? 0 : la >= 4 ? 1.42 : 1.72; this.tg.dLift = D('an_la') || la >= 4 ? 0 : 3.4; this.tg.dX = 0;
    for (const k of ['ao', 'pa', 'svc', 'ivc']) { const id = 'an_' + k, n = st.bites[id]?.length || 0; this.tg['g_' + k] = this.isCabg || !D('espianto') || D(id) ? 0 : .85 * (1 - n / 9); }
    const ret = D('sterno') && !D('chiudi') && ((st.crank || 0) > 0 || D('divarica') || this.tool === 'divaricatore'); if (ret !== O.ret_l.visible || !this.crankAt) this.dirty = 1; for (const k of ['l', 'r', 'bar', 'crank']) O['ret_' + k].visible = ret;
    for (let i = 0; i < 2; i++) { const s = !this.isCabg && part('nastri', i) && !D('dec_ven'); O['tape' + i].visible = O['snare' + i].visible = s; }

    O.canAo.visible = D('can_ao') && !D('dec_ao');
    O.canSvc.visible = !this.isCabg && D('can_svc') && !part('dec_ven', 0);
    O.canIvc.visible = !this.isCabg && D('can_ivc') && !part('dec_ven', 1);
    O.canRa.visible = this.isCabg && D('can_ra') && !part('dec_ven', 0);
    O.clamp.visible = D('clamp') && !D('unclamp');
    O.ventLV.visible = !this.isCabg && D('vent') && !part('dec_ven', 2);
    O.ventAo.visible = D('root') && !D('dec_ao') && !(this.isCabg && part('dec_ven', 1));

    // CABG bypass grafts visibility
    const limaStarted = D('an_lima') || (st.bites.an_lima?.length || 0) > 0;
    const svgDStarted = D('an_svg_d') || (st.bites.an_svg_d?.length || 0) > 0;
    const svgPStarted = D('an_svg_p') || (st.bites.an_svg_p?.length || 0) > 0;
    O.limaRest.visible = this.isCabg && D('lima_harv') && !limaStarted && !D('chiudi');
    O.limaGraft.visible = this.isCabg && limaStarted && !D('chiudi');
    O.svgDistal.visible = this.isCabg && svgDStarted && !svgPStarted && !D('chiudi');
    O.svgFull.visible = this.isCabg && svgPStarted && !D('chiudi');
    // off-pump: stabilizzatore, lacci sulle coronarie, clamp laterale, shunt
    const giu = D('cr_op_down') && st.crises?.op_collapse === 'active', sL = this.off && D('stab_lad') && !D('un_lad'), sR = this.off && D('stab_rca') && !D('un_rca') && !giu;
    O.stabL.visible = sL; O.stabR.visible = sR;
    O.snareL.visible = this.off && D('laccio_lad') && !D('un_lad'); O.snareR.visible = this.off && D('laccio_rca') && !D('un_rca');
    O.sideCl.visible = this.off && D('side_on') && !D('side_off');
    O.cshunt.visible = this.off && D('cr_op_shunt') && !D('an_lima') && (st.bites.an_lima?.length || 0) < 5;
    { const s = p.sick.un.uStab.value, c = sL ? this.P.lad : this.P.rca; s.set(c.x, c.y, c.z, sL || sR ? .94 : 0); }
    // aperture vere nella parete dei vasi: due arteriotomie coronariche, foro aortico da 4 mm
    { const ok = this.isCabg && !D('chiudi'), A = this.P.aorto; this.#slit('rca', 0, p.sick.body, ok && !svgDStarted ? tr('art_rca') : 0, () => this.cor.rca.pts, .06, .13); this.#slit('lad', 1, p.sick.body, ok && !limaStarted ? tr('art_lad') : 0, () => this.cor.lad.pts, .06, .13);
      this.#slit('ao', 0, p.parts.ao, ok && !svgPStarted && D('aortotomy') ? 1 : 0, () => [A.clone().add(V(0, 0, -.2)), A.clone().add(V(0, 0, .2))], .2, .42); }

    for (let i = 0; i < 4; i++) { const g = O['stay' + i]; g.visible = part('culla', i) && !D('chiudi'); }
    for (let i = 0; i < 2; i++) { O['pace' + i].visible = part('pacing', i); O['drain' + i].visible = part('drenaggi', i); if (part('pacing', i) && !O['pace' + i].children.length) this.#pace(i); }
    for (let i = 0; i < 6; i++) O['wire' + i].visible = part('fili', i);

    const gone = !this.isCabg && D('espianto'), ben = !this.isCabg && !!st.bench;
    p.sick.gone = gone;
    const place = gone && !ben && D('cuffia');
    p.donor.visible = !this.isCabg && (ben || place);
    p.donor.seated = !this.isCabg && D('an_la');
    this.bench.visible = ben;
    this.ben = ben;
    const par = ben ? this.bench : p.g; if (p.donor.parent !== par) par.add(p.donor);
    this.pfoM.visible = !this.isCabg && st.pfo && D('pfo') && !D('pfo_fix');
    const nf = !this.isCabg && D('pfo_fix') ? 3 : (st.part.pfo_fix || []).filter(Boolean).length;
    this.pfoT.m.visible = !this.isCabg && nf > 0;
    if (!this.isCabg && nf) this.pfoT.set([-.42, 0, .42].slice(0, nf).map(z => [this.pfoP.clone().add(V(-.12, -.3, z - .1)), this.pfoP.clone().add(V(.1, .3, z + .1))]));
    this.bl.forEach((b, i) => { b.a.visible = gone && !part('emostasi', i) && !D('an_la'); b.b.visible = gone && part('emostasi', i) && !D('an_la'); });

    // linee di taglio
    const cuts = this.isCabg ? [] : [['la1', 'la1'], ['cut_svc', 'svc'], ['cut_ivc', 'ivc'], ['cut_ao', 'ao'], ['cut_pa', 'pa'], ['la2', 'la2'], ['cuffia', 'cuff']];
    for (const [id, k] of cuts) {
      const f = tr(id);
      const on = f > 0 && (id === 'cuffia' ? ben && f < 1 : !gone );
      if (on && !this.lines[id]) {
        const target = id === 'cuffia' ? p.donor : p.sick;
        const src = this.path(k).map(v => target.worldToLocal(v));
        const m = pipe(src, id === 'cuffia' ? .055 : .085, this.lineMat, 60, 6);
        m.castShadow = false; target.add(m); this.lines[id] = m;
      }
      const m = this.lines[id];
      if (m) { m.visible = on; m.geometry.setDrawRange(0, Math.floor(60 * f) * 36); }
    }

    this.dirty = 1; this.stayDirty = 1;
    if (this.gk !== `${this.procId}${gone}${p.donor.seated}${ret}${ben}`) { this.gk = `${this.procId}${gone}${p.donor.seated}${ret}${ben}`; this.hd = 1; }
    if (!D('an_ao') && !D('an_la') && !D('an_svg_d') && !D('an_lima')) this.leak = {};
    U.uRaw.value = D('cute') || st.tr.cute ? 1 : 0;
    p.donor.un.uBOn.value = p.donor.seated && !ben ? 1 : 0;
  }

  #pace(i) { const c = this.targets('pace')[i], g = this.o['pace' + i], sk = (x, z) => V(x, this.p.skin(x, z) + .3, z); g.clear(); const w = pipe([c, c.clone().add(V(-.3, .5, .4)), i ? V(-3, 2.6, 7.6) : V(-5.6, 1.8, 6), sk(i ? -5 : -7.6, 9.6), sk(-9, 11.4), V(-20, 2, 16), V(-40, 0, 20)], .045, MAT.sky, 80, 6); w.castShadow = true; w.frustumCulled = false; g.add(w); }

  snap() { this.carry = null; this.first = 1; this.seed = 1; this.hw = null; this.leak = {}; this.jets.length = 0; for (const d of this.drops) d.l = 0; this.baseK = 1; }

  step(dt, t, beat) {
    const v = this.v, g = this.tg, p = this.p, st = this.st, O = this.o; if (!g) return;
    // veduta laparoscopica: niente mani, solo gli strumenti lunghi, e il bordo rotondo dell'ottica
    { const sc = !!this.reg?.scope; this.hand.arm.visible = this.hand.sleeve.visible = !sc; if (sc !== this.sc) { this.sc = sc; document.body.classList.toggle('scope', sc); } }
    if (this.reg) { this.reg.step(dt, t, beat, this.first); this.first = 0; U.uBlood.value = 0; this.th.set(this.reg.segs(st)); this[this.reg.silk ? 'seta' : 'sk'].set(this.reg.closing()); this[this.reg.silk ? 'sk' : 'seta'].set([]); this.#particles(dt, t, id => id in st.done, beat); return; }
    const D = id => id in st.done, k = this.first ? 1e4 : 1; if (this.first) dt = Math.max(dt, .016);
    let ch = this.dirty; const S = (n, r) => { const o = v[n]; v[n] = to(o, g[n], r * k, dt); if (Math.abs(o - v[n]) > 2e-5) return true; };
    if (S('b', D('chiudi') ? 1.6 : 7)) ch = 1; if (S('s', 2)) ch = 1; if (S('p', 1.6)) ch = 1;
    S('sickTh', 2.4); S('roll', 2.2); S('cpb', .45); S('vent', .8); S('tight', 3); S('dTh', D('an_la') ? 1.1 : 1.8); S('dLift', 1.3); S('pool', 1.2); S('graft', 1.4); S('lima', 1.4);
    for (const q of ['ao', 'pa', 'svc', 'ivc']) this.gap[q] = to(this.gap[q], g['g_' + q], 2.5 * k, dt);
    this.first = 0;
    if (ch) { p.o.b = v.b; p.o.s = v.s; p.o.p = v.p; p.refresh(); this.dirty = 0; this.#rigs(); this.hd = 1; }
    p.g.visible = !this.ben; p.periUn.uTent.value = -.11 * beat.sys; if (p.sac.step(dt, [0, 1, 2, 3].map(i => D('culla') || !!st.part.culla?.[i]))) this.hd = 1;
    const su = p.sick.un, du = p.donor.un;
    su.uSys.value = beat.sys; su.uAtr.value = beat.atr;
    su.uVF.value = this.isCabg ? beat.vf : 0;
    su.uPallor.value = to(su.uPallor.value, this.isCabg && !this.off && D('cplegia') && !D('unclamp') ? .45 : 0, .45 * k, dt);
    su.uFill.value = to(su.uFill.value, this.isCabg ? (D('cec') && !D('svezza') ? .55 : 1) : (D('lacci') ? .35 : 1), 1.2 * k, dt);

    du.uSys.value = beat.sys; du.uAtr.value = beat.atr; du.uVF.value = beat.vf;
    const live = D('unclamp') ? 1 : 0, wm = k > 1 ? 1e3 : .22;
    du.uPallor.value = to(du.uPallor.value, live ? 0 : 1, wm, dt);
    du.uFrost.value = to(du.uFrost.value, D('an_la') ? 0 : this.ben ? 1 : .6, 1 * k, dt);
    du.uFill.value = to(du.uFill.value, live ? (D('lacci_off') ? 1 : .6) : 0, .5 * k, dt);

    p.sick.quaternion.setFromAxisAngle(V(1, 0, 0), v.sickTh); const H = V(0, -6.05, 3.2); p.sick.position.copy(H).sub(H.clone().applyQuaternion(p.sick.quaternion)).add(this.sickOff);
    if (this.isCabg && v.jolt) { p.sick.position.y += v.jolt * .6; v.jolt = to(v.jolt, 0, 7, dt); }
    { const c = V(-3.5, -3.45, 0), q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -v.roll), o = c.clone().sub(c.clone().applyQuaternion(q)); if (v.roll > 1e-3) { p.sick.quaternion.copy(q); p.sick.position.copy(o); } for (const m of [this.aoRig, p.parts.ao, p.parts.pa]) { m.quaternion.copy(q); m.position.copy(o); } }
    p.sick.visible = p.o.b > .02 && (!p.sick.gone || !!this.carry);
    if (this.carry) { const c = this.carry; c.t += dt / .6; p.sick.position.add(c.o).add(V(-11, 9, 7).multiplyScalar(c.t * c.t)); p.sick.rotateZ(c.t * .5); if (c.t >= 1) { this.carry = null; p.sick.visible = false; } }
    if (this.ben) { p.donor.position.set(-.5, 1.9, .4); p.donor.quaternion.setFromAxisAngle(V(0, 0, 1), Math.PI); }
    else { const q = p.donor.quaternion.setFromAxisAngle(V(0, 0, 1), -v.dTh); p.donor.position.copy(HINGE).sub(HINGE.clone().applyQuaternion(q)).add(V(v.dLift * .2, v.dLift, 0)); if (!this.isCabg && v.jolt) { p.donor.position.y += v.jolt * .7; v.jolt = to(v.jolt, 0, 7, dt); } }
    p.sick.updateMatrixWorld(true); (this.ben ? this.bench : p.donor).updateMatrixWorld(true);
    for (const q of ['ao', 'pa', 'svc', 'ivc']) { if (q === 'svc' || q === 'ivc') p.parts[q].position.set(0, 0, 0); p.parts[q].position.addScaledVector(this.rims[q].n, this.gap[q]); }
    this.baseK = Math.min(1, this.baseK + dt * .035); const bs = (D('dec_ao') ? .09 : D('espianto') ? .20 : D('can_ao') ? .15 : D('pericardio') ? .10 : .04) * (.35 + .65 * this.baseK); v.base = to(v.base, bs, .7 * k, dt); p.pool.position.y = lerp(-8.4, -3.2, clamp(Math.max(v.pool, v.base), 0, 1)) + .02 * Math.sin(t * 2); p.poolUn.uBeat.value = Math.min(1, beat.sys + beat.vf * .6); U.uBlood.value = clamp(v.pool, 0, 1);
    this.tm.art.un.uFillT.value = v.cpb; this.tm.ven.un.uFillT.value = v.cpb; this.tm.vent.un.uFillT.value = v.vent;
    this.tm.lima.un.uFillT.value = v.lima; this.tm.svg.un.uFillT.value = v.graft;
    this.snare.forEach((s) => { const u = lerp(.52, .13, v.tight), a = s.curve.getPointAt(u), d = s.curve.getTangentAt(u); s.rub.position.copy(a); s.rub.quaternion.setFromUnitVectors(V(0, 1, 0), d); });
    if (this.isCabg) this.#segue(); this.#sutures(beat, t); this.#particles(dt, t, D, beat);
  }

  knob() { const c = this.o.ret_crank, a = c.rotation.y; return new THREE.Matrix4().makeTranslation(c.position.x + 1.5 * Math.cos(a), c.position.y, c.position.z - 1.5 * Math.sin(a)); }

  near(t) {
    if (this.reg) return this.reg.near();
    const N = 49, S = .5, p = this.p, O = this.o; if (!this.hf || t - this.hfT > .1 || t < this.hfT) {
      const H = this.hf ??= new Float32Array(N * N), ret = O.ret_l.visible, L = p.rim(-1); this.hfT = t;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i - 24) * S, z = (j - 24) * S; if (this.ben) { H[j * N + i] = 4.6; continue; } let h = p.height(clamp(x, -11, 11), clamp(z, -11.5, 12)) + .1; if (ret) { if (Math.abs(Math.abs(x - L.cx) - L.b - 1.35) < 1.3 && z > -6.4 && z < 13.4) h = Math.max(h, this.retY + 1.2); if (z > 12) h = Math.max(h, this.retY + 1.2); } H[j * N + i] = h; }
      const put = (A, m) => { const e = m.elements; for (let q = 0; q < A.length; q += 3) { const x = A[q], y = A[q + 1], z = A[q + 2], X = (e[0] * x + e[4] * y + e[8] * z + e[12]) / S + 24, Z = (e[2] * x + e[6] * y + e[10] * z + e[14]) / S + 24, Y = e[1] * x + e[5] * y + e[9] * z + e[13], i = X | 0, j = Z | 0; if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) continue; const k = j * N + i; for (const n of [k, k + 1, k + N, k + N + 1]) if (Y > H[n]) H[n] = Y; } };
      if (p.sick.visible && !this.carry) { p.sick.updateWorldMatrix(true, false); put(p.shell.sick, p.sick.matrixWorld); } if (p.donor.visible) { p.donor.updateWorldMatrix(true, false); put(p.shell.donor, p.donor.matrixWorld); }
      if (!this.ben) for (const k of ['canAo', 'canSvc', 'canIvc', 'canRa', 'clamp', 'ventLV', 'ventAo', 'snare0', 'snare1']) if (O[k]?.visible) O[k].traverse(m => { const g = m.isMesh && m.geometry.attributes.position; if (!g) return; let A = m.userData.sh; if (!A || m.userData.sg !== m.geometry) { A = []; for (let i = 0; i < g.count; i += 3) A.push(g.getX(i), g.getY(i), g.getZ(i)); m.userData.sh = A; m.userData.sg = m.geometry; } m.updateWorldMatrix(true, false); put(A, m.matrixWorld); });
    }
    const H = this.hf; const F = q => { const u = clamp(q.x / S + 24, 0, N - 1.01), w = clamp(q.z / S + 24, 0, N - 1.01), i = u | 0, j = w | 0, a = u - i, b = w - j, k = j * N + i, h0 = H[k], h1 = H[k + 1], h2 = H[k + N], h3 = H[k + N + 1], gx = ((h1 - h0) * (1 - b) + (h3 - h2) * b) / S, gz = ((h2 - h0) * (1 - a) + (h3 - h1) * a) / S; return (q.y - lerp(lerp(h0, h1, a), lerp(h2, h3, a), b)) / Math.sqrt(1 + gx * gx + gz * gz); }; F.top = this.ben ? 4.6 : p.o.b > .3 ? 2 : 9; return F;
  }

  #rigs() {
    const p = this.p, O = this.o, b = p.o.b, z = 1; { const L = p.rim(-1); let y = -9; for (let q = -6; q <= 12; q += 1.5) for (const sd of [-1, 1]) y = Math.max(y, p.skin(clamp(L.cx + sd * (L.b + 1.35), -11, 9), Math.min(q, 11)) - .02); y += .45 * b + .62; O.ret_l.position.set(L.cx - L.b, y, z); O.ret_r.position.set(L.cx + L.b, y, z); O.ret_bar.position.set(L.cx, y, z); O.ret_crank.position.set(L.cx - L.b - .9, y + .4, z + 12.4); O.ret_crank.rotation.y = b * 15 - (this.unwind || 0) * 5; this.retY = y; this.crankAt = [O.ret_crank.position.x, y + 4, z + 12.4]; }
    for (let i = 0; i < 4; i++) { const g = O['stay' + i]; if (!g.visible) continue; const [zz, q] = [[-5, -1], [-5, 1], [3.6, -1], [3.6, 1]][i], e = this.edge(zz, q), x2 = XM + q * 10.2, s = p.skin(clamp(x2, -11, 9), zz * 1.2) + .55, key = b.toFixed(2); if (g.userData.k === key) continue; g.userData.k = key; g.clear(); const w = pipe([e, e.clone().add(V(q * .5, 1.5, 0)), V(e.x + q * 1.7, p.skin(e.x + q * 1.7, zz) + 1.0, zz * 1.06), V(x2, s, zz * 1.2), V(x2 + q * 7, s - 1.2, zz * 1.4)], .05, MAT.silk, 40, 6); w.castShadow = true; w.frustumCulled = false; const kn = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), MAT.silk); kn.position.copy(e); g.add(w, kn); }
  }

  #sutures(beat, t) {
    const st = this.st, D = id => id in st.done, seg = [];
    if (!this.ben && !D('chiudi')) {
      if (this.isCabg) {
        for (const [k, id] of Object.entries(CABG_SUTURE_MAP)) {
          const tot = 6, n = D(id) ? tot : st.bites[id]?.length || 0;
          if (!n) continue;
          const cor = k !== 'svg_p', all = this.bites(k, tot * 2), r = cor ? .5 : 1, pt = b => (cor ? [[.035, .035], [.05, -.045]] : [[.14, .08], [.02, -.06]]).map(([y, o]) => b.q.clone().add(V(0, y, 0)).addScaledVector(b.o, o));
          let prev;
          for (let i = 0; i < n * 2; i++) {
            const b = all[i], [a, c] = pt(b);
            if (prev) seg.push([prev, a, r]);
            seg.push([a, c, r]);
            prev = c;
          }
          if (D(id) && all[0]) seg.push([prev, pt(all[0])[0], r]);
        }
      } else {
        for (const k of ['la', 'ivc', 'pa', 'ao', 'svc']) {
          const id = 'an_' + k, tot = k === 'la' ? 12 : 8, n = D(id) ? tot : st.bites[id]?.length || 0; if (!n) continue;
          if (k === 'la' && D(id) && this.v.dTh < .02) continue;
          const B = this.bites(k, tot), R = this.rims[k];
          if (k === 'la') { const m = this.p.donor.matrix; this.p.donor.updateMatrix(); let prev; for (let i = 0; i < n; i++) { const a = B[i].q.clone().add(V(0, .1, 0)), c = B[i].q.clone().add(B[i].o.clone().multiplyScalar(.05)).applyMatrix4(m); if (prev) seg.push([prev, a]); seg.push([a, c]); prev = c; } }
          else { const g = this.gap[k], sub = 2; let prev; const all = this.bites(k, tot * sub); for (let i = 0; i < n * sub; i++) { const b = all[i], a = b.q.clone().addScaledVector(R.n, g + .22).addScaledVector(b.o, .07), c = b.q.clone().addScaledVector(R.n, -.24).addScaledVector(b.o, .09); if (prev) seg.push([prev, a]); seg.push([a, c]); prev = c; } if (D(id) && all[0]) seg.push([prev, all[0].q.clone().addScaledVector(R.n, .2).addScaledVector(all[0].o, .07)]); }
        }
      }
    }
    this.th.set(seg);
    const cl = this.p.o.close, sk = [];
    if (cl > -50) { let prev; for (let z = Z0 + .3; z < Math.min(cl, Z1); z += .55) { const y = this.p.skin(X0, z) + .06, a = V(X0 - .42, y, z), b = V(X0 + .42, y, z + .18); if (prev) sk.push([prev, a]); sk.push([a, b]); prev = b; } }
    this.sk.set(sk); void beat; void t;
  }

  #particles(dt, t, D, beat) {
    const R = Math.random, F = this.fluid; this.#bleed(dt, t, D, beat);
    this.jets = this.jets.filter(j => { j.T -= dt; j.t += dt; const p = j.pulse ? Math.max(0, .22 + Math.sin(j.t * j.pulse * 6.283)) : Math.min(1, j.T / j.T0 * 2.2); j.a += j.rate * dt * p; const f = .55 + .45 * p; while (j.a >= 1) { j.a--; const u = R() * dt, s = j.sp * j.v.length(), q = j.at.clone().addScaledVector(j.v, u * f); this.drop(q, j.v.x * f + (R() - .5) * s, j.v.y * f + (R() - .5) * s, j.v.z * f + (R() - .5) * s, (.045 + R() ** 1.8 * .085) * j.big); } return j.T > 0; });
    const o = this.dO ??= new THREE.Object3D(), Y = V(0, 1, 0), dv = V(0, 0, 0); this.drops.forEach((d, i) => { if (d.l > 0) { d.l -= dt * .9; d.v.y -= 62 * dt; d.p.addScaledVector(d.v, dt); const g = d.v.y < 0 ? this.surf(d.p.x, d.p.z) : -99; if (d.p.y < g) { d.l = 0; const h = Math.hypot(d.v.x, d.v.z), e = Math.min(2.2, h * .16), r = d.r * (1.7 + R() * .9); F.add(d.p.x, d.p.z, r, .03 + d.r * .75, d.v.x / (h || 1) * e, d.v.z / (h || 1) * e, d.k); if (d.r > .05 && R() < .6) for (let n = 0; n < 3; n++) F.add(d.p.x + d.v.x * .03 + (R() - .5) * .9, d.p.z + d.v.z * .03 + (R() - .5) * .9, .025 + R() * .04, .03, 0, 0, d.k); } }
      if (d.l <= 0) { o.position.set(0, -90, 0); o.scale.setScalar(.001); o.quaternion.identity(); } else { const L = d.v.length(); o.position.copy(d.p); o.quaternion.setFromUnitVectors(Y, dv.copy(d.v).divideScalar(L || 1)); o.scale.set(d.r * .85, d.r * (1 + Math.min(2.6, L * .055)), d.r * .85); } o.updateMatrix(); this.dm.setMatrixAt(i, o.matrix); }); this.dm.instanceMatrix.needsUpdate = true;
    this.smoke.forEach(s => { if (s.l > 0) { s.l -= dt * .8; s.position.y += dt * 4; s.position.x += s.vx * dt; s.scale.setScalar(.5 + (1 - s.l) * 3); s.material.opacity = Math.max(0, s.l) * .22; s.visible = s.l > 0; } }); this.spark.intensity *= Math.exp(-dt * 18);
    if (!this.reg) this.bl.forEach((b, i) => { if (b.a.visible) { b.a.scale.setScalar(1 + .15 * Math.sin(t * 5 + i)); b.a.scale.y = .35; F.add(b.c.x + (R() - .5) * .3, b.c.z + (R() - .5) * .3, .22, dt * .5); if (Math.random() < dt * 5) this.spurt(b.c, 2, 4); } });
  }
}
