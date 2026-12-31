// Collo sinistro, testa ruotata a destra: sternocleidomastoideo, giugulare, biforcazione carotidea con placca, XII e X nervo cranico.
import * as THREE from 'three';
import { MAT, pipe, tubeMat } from '../tools.js';
import { tissue } from '../tissue.js';
import { tube, tree, topY } from '../iso.js';
import { Region, Cut, V, COL, belt, shell, lumen } from './base.js';
import { limb, egg, head, headAxes, ear, girdle, ADULT, rad } from '../body.js';
const { clamp, lerp, smoothstep: ss } = THREE.MathUtils;

export const NECK_CAMS = {
  neck_skin: [[.2, 47, 10], [.2, 1, -.9]],
  neck_all: [[-2.4, 104, 24], [-2.4, 0, 0]],
  neck: [[.5, 29, 8], [.5, -1, 0]],
  carotid_bif: [[.3, 21, 6.5], [.3, -1.6, 0]],
  carotid_cca: [[-.9, 22, 10], [-.9, -1.8, 3.2]],
  ica_distal: [[1.7, 20.5, 1.2], [1.6, -1.8, -3.3]],
};
const WALL = .145;

export class Neck extends Region {
  setup() {
    this.B = [-9.5, 9.5, -11, 11]; this.win = [-7.4, 7.6, -9.2, 9.2]; this.fall = .22;
    this.pads = [[-9.8, 5.6, 5.2, 4.2, .5, 1.3], [12.4, -4.2, 4.4, 5.2, -.35, 4.2]];
    this.c = new Cut({ x: .55, z: 0, dir: [-.31, .95], L: 6.3, W: 2.75, floor: -2.45, dip: .75, fat: .95, side: [3.0, 3.1], mark: 1 }); this.cuts = [this.c];
    this.rate = { iug: 1.4, plac: 1.5, ev: 1.6 };
  }
  // il corpo attorno, a grandezza naturale: testa girata a destra (45 gradi) e collo esteso, tronco misurato (lo stesso del torace), spalle all'altezza dello sterno.
  // In piedi dal trago allo sterno ci sono 18.7 cm: qui 20.4, per l'estensione
  anatomy() {
    const A = ADULT, M = -2.8, Z = 7.2, B = headAxes(Math.PI / 4, .26), H = head([-1.8, -3.2, -14.2], B), T = this.p.torso, E = (l, f, a, r, k) => egg(H.at(l, f, a), r, B, k), rn = rad(A.neck), rb = rad(A.neckBase);
    const neck = limb([[-.1, -5.2, -14, rn - .1], [.2, 1.5 - rn, -5, rn], [.2, 1.5 - rn, 0, rn], [-1.3, -5.7, 5, rn + .2], [M, -7.6, 10, rb]], 3.5);
    const lar = [egg([-3.1, -.75, -.6], [1.5, 1.45, 2.0], undefined, 2), limb([[-3.2, -1.3, 1.5, 1.35], [M, -1.9, Z + 1, 1.35]], 2.2)];
    // la cute locale comanda attorno all'incisione, il corpo tutto il resto
    const core = (x, z) => { const [u, v] = this.c.uv(x, z); return 1.2 - Math.hypot(u / 4.3, v / 7.4); };
    return {
      parts: [...H, neck, ...lar, ...girdle(M, Z, -.2)], torso: (x, z) => T(x - M - 1, z - Z - 15) - 14 * ss(Z + 1.5 - z, 0, 4) - 30 * ss(Z - 2 - z, 0, 4), table: [M, 29, -34], core, band: .42, win: [[-8.8, -8.0], [8.6, -20.7], [9.4, 13], [-10.4, 13]],
      props: [limb([[-10.2, -6.4, -14, 3.6], [-9.7, -5.8, -3, 3.8], [-13.5, -6.8, 5, 3]], 2), limb([[10, -7, -24, 3.6], [10.1, -5.8, -8, 3.9], [10.2, -5.6, 0, 3.9], [14, -6.8, 6, 3]], 2)], over: [E(7.6, -1.9, -.4, [1.9, 2.4, 3.4], 1)],
      solids: [[ear(H.at, B), .13]],
    };
  }
  // cute al centro del campo: cilindro obliquo e rilievo dello sternocleidomastoideo; mandibola, laringe e clavicole sono nel corpo attorno
  skin0(x, z) {
    const r = Math.abs(x - .4), base = 1.55 - .036 * r * r - .00042 * r ** 4, ax = .55 - .33 * z, scm = .55 * Math.exp(-(((x - ax - 1.7) / 1.5) ** 2)) * ss(10 - z, 0, 4), gr = -.30 * Math.exp(-(((x - ax + .6) / 1.3) ** 2)) * ss(9 - Math.abs(z), 0, 4);
    return base + scm + gr;
  }
  // il muscolo divaricato resta sotto la cute: dove il fianco del collo scende, i suoi punti si spostano verso la ferita
  dentro(m) {
    const d = this.N(1, 0, 0).sub(this.N(0, 0, 0)), P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), z = P.getZ(i), k = 0; while (k++ < 40 && this.skinY(x, z) < P.getY(i) + .22) { x -= d.x * .08; z -= d.z * .08; } P.setX(i, x); P.setZ(i, z); }
    P.needsUpdate = true; m.geometry.computeVertexNormals();
  }
  // coordinate locali (u laterale, y, v caudale) -> mondo
  N(u, y, v) { return V(this.c.X(u, v), y, this.c.Z(u, v)); }
  T(pts, ...a) { return tube(pts.map(([u, y, v, r]) => { const p = this.N(u, y, v); return [p.x, p.y, p.z, r]; }), ...a); }
  loc(x, z) { return this.c.uv(x, z); }
  top(f, u, v, dy = .05) { const p = this.N(u, 0, v); p.y = topY(f, p.x, p.z) + dy; return p; }

  build() {
    const cca = this.T([[-.34, -2.75, 8.6, .48], [-.32, -2.3, 5.6, .49], [-.24, -2.0, 2.8, .51], [-.06, -1.86, .8, .66], [.10, -1.84, -.05, .60]]), ica = this.fI = this.T([[.02, -1.84, .35, .58], [.28, -1.84, -.6, .55], [.56, -1.88, -1.7, .42], [.72, -1.98, -3.0, .35], [.74, -2.15, -4.4, .34], [.66, -2.6, -6.4, .33], [.5, -3.2, -8.4, .33]]);
    const eca = this.fE = this.T([[-.22, -1.80, .25, .44], [-.62, -1.66, -.75, .36], [-.94, -1.58, -2.1, .31], [-1.02, -1.70, -4.0, .29], [-.9, -2.3, -6.4, .28], [-.7, -3.0, -8.4, .27]]), sta = this.T([[-.55, -1.62, -.45, .17], [-1.15, -1.42, -.72, .14], [-1.75, -1.46, -.05, .13], [-2.15, -1.75, 1.7, .125], [-2.7, -2.3, 4.0, .12]]), fac = this.T([[-.98, -1.56, -3.3, .14], [-1.6, -1.55, -3.9, .125], [-2.5, -2.0, -4.3, .12]]);
    const all = this.fA = tree([tree([cca, ica, eca], .34), sta, fac], .10), iug = this.T([[1.62, -2.6, 8.4, .60], [1.62, -2.15, 4.4, .70], [1.72, -1.98, 1.2, .74], [1.98, -2.05, -2.0, .68], [2.2, -2.5, -5.2, .60], [2.2, -3.2, -8.4, .55]], .3, .72), stub = this.T([[1.6, -1.72, -.55, .24], [1.05, -1.32, -.52, .21], [.78, -1.18, -.55, .19]]);
    const vf = [[1.6, -1.72, -.55, .24], [1.05, -1.32, -.52, .22], [.3, -1.02, -.62, .21], [-.7, -.98, -.95, .20], [-1.7, -1.2, -1.5, .19], [-2.9, -1.8, -2.2, .18]];

    // finestra dell'arteriotomia: dalla comune alla interna, oltre la placca
    const S = [[2.75, -.24, -2.0], [1.7, -.15, -1.92], [.7, -.03, -1.86], [-.1, .13, -1.84], [-1.0, .38, -1.86], [-2.0, .60, -1.9], [-3.1, .72, -2.0]], u0 = this.su0 = v => { let i = 0; while (i < S.length - 2 && v < S[i + 1][0]) i++; const f = clamp((S[i][0] - v) / (S[i][0] - S[i + 1][0]), 0, 1); return [lerp(S[i][1], S[i + 1][1], f), lerp(S[i][2], S[i + 1][2], f)]; }, G = this.sg = v => { const t = Math.abs((v + .2) / 2.85); return t >= 1 ? 0 : .31 * Math.pow(1 - t ** 2.4, .6); };
    const slit = (x, y, z) => { const [u, v] = this.loc(x, z), [c, yc] = u0(v), g = G(v); return Math.max(Math.abs(u - c) - g, yc - y, Math.abs(v + .2) - 2.85); };
    const C0 = this.N(.24, -1.84, .02), nC = this.N(.24 + .82, -1.84 + .06, .02 - .57).sub(C0).normalize(), pl = (x, y, z) => (x - C0.x) * nC.x + (y - C0.y) * nC.y + (z - C0.z) * nC.z;
    const eA = (x, y, z) => { const [, v] = this.loc(x, z); return [ss(3.7 - v, 0, .5), ss(v - 3.7, -.5, 0)]; }, A = this.vessel(COL.art, { uAthK: this.athK = { value: .9 } }), wIn = (f, k = 1) => (x, y, z, nx, ny, nz) => { const L = lumen(f, WALL)(x, y, z), [a, b] = eA(x, y, z); return [a * (1 - L * 1.6) * k, b * (1 - L * 1.6), L, lerp(1, .74, L)]; }; void wIn;
    { const p = this.N(.12, -1.7, -.4); this.un.uAth.value.set(p.x, p.y, p.z, 2.5); }
    const box = [...all.box]; const M = (n, f, w, h = .078) => this.add(n, this.iso(f, h, A, w, box));
    M('artI', all, (x, y, z) => { const [a, b] = eA(x, y, z); return [a, b, 0, 1]; }, .085);
    this.lazy = {
      tea: () => { M('artO', shell(all, WALL, slit), wIn(all)); this.#patch(all, u0, G); },
      eea: () => {
        M('artS', shell(all, WALL, (x, y, z) => Math.max(-pl(x, y, z), ica(x, y, z) - eca(x, y, z), ica(x, y, z) - .5)), wIn(all));
        const bI = [...ica.box], bend = g => { const P = g.attributes.position, v = V(0, 0, 0); for (let i = 0; i < P.count; i++) { this.bend(v.fromBufferAttribute(P, i)); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }, mk = (n, f, w) => { const m = this.iso(f, .078, A, w, bI); bend(m.geometry); return this.add(n, m); };
        mk('icaF', shell(ica, WALL, (x, y, z) => pl(x, y, z)), wIn(ica));
        const cuff = this.T([[.44, -1.86, -1.15, .56], [.56, -1.88, -1.75, .57], [.66, -1.93, -2.5, .50], [.72, -1.98, -3.05, .37]]), hole = this.T([[.30, -1.84, -.6, .36], [.56, -1.88, -1.7, .34], [.70, -1.95, -2.6, .27]]), ev = tree([this.T([[.70, -1.95, -2.7, .37], [.74, -2.15, -4.4, .34], [.66, -2.6, -6.4, .33], [.5, -3.2, -8.4, .33]]), cuff], .12);
        const f = (x, y, z) => Math.max(ev(x, y, z), -hole(x, y, z)); mk('icaE', f, (x, y, z) => { const c = ss(-cuff(x, y, z), -.10, .02) * (1 - ss(this.loc(x, z)[1], -3.1, -2.9) * 0); return [.6, 0, c * .85, 1]; });
        const core = this.T([[.10, -1.84, -.15, .30], [.32, -1.84, -.8, .34], [.56, -1.88, -1.7, .27], [.70, -1.95, -2.7, .12]]); const pm = this.iso(core, .07, this.plaqueMat); bend(pm.geometry); this.add('plaI', pm);
        // anello del reimpianto: taglio obliquo sul bulbo
        const e1 = V(0, 1, 0).addScaledVector(nC, -nC.y).normalize(), e2 = V(0, 0, 0).crossVectors(nC, e1), pts = []; const n0 = 28; let k0 = 0, best = 9e9; for (let i = 0; i < n0; i++) { const a = i / n0 * 6.2832, d = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)); let r = .2; while (r < 1.1 && all(C0.x + d.x * r, C0.y + d.y * r, C0.z + d.z * r) < 0) r += .02; pts.push(C0.clone().addScaledVector(d, r)); const [u, v] = this.loc(pts[i].x, pts[i].z), s = v + u * .4; if (s < best) { best = s; k0 = i; } }
        this.rims.reimp = { p: C0.clone(), pts: [...pts.slice(k0), ...pts.slice(0, k0)], id: 'an_ica', on: () => true, flow: D => D('un_cca') }; this.eeaTop = pts; this.fEv = ev;
        // shunt nell'eversione: esce dalla bocca del bulbo ed entra nell'interna rovesciata; a sutura iniziata passa dal varco degli ultimi punti
        const ring = this.rims.reimp.pts, gap = ring.slice(20).reduce((a, b) => b.y > a.y ? b : a), B = (u, y, v) => this.bend(this.N(u, y, v)), at = (u, y, v) => gap.clone().add(this.N(u, y, v)).sub(this.N(0, 0, 0)), tip = this.N(.72, -1.98, -3.35);
        this.add('shE0', this.shuntTube([this.N(-.18, -1.9, 2.6), this.N(-.02, -1.84, .9), C0.clone().add(V(0, .12, 0)), this.N(-.15, -.55, -.35), this.N(-.75, .55, -.9), this.N(-.55, .75, -1.8), B(-.25, .1, -1.5), B(.22, -1.3, -1.0), B(.52, -1.88, -1.7), tip], 5), 'metal');
        this.add('shE1', this.shuntTube([this.N(-.18, -1.9, 2.6), this.N(-.04, -1.84, 1.0), at(0, -.12, .12), at(-.25, .75, .35), at(-.95, 1.7, .1), at(-.95, 1.75, -.75), at(-.15, .8, -.55), at(.02, -.12, -.1), this.N(.52, -1.88, -1.6), tip], 5), 'metal'); this.shOff = at(-.95, 1.9, -.3);
      },
    };
    // placca: calco giallastro nel lume, con un canale residuo stretto
    this.plaqueMat = tissue('placca', {}, { ccr: .2 });
    { const pI = this.T([[-.14, -1.9, 2.0, .16], [-.05, -1.86, .9, .52], [.10, -1.84, -.05, .50], [.34, -1.86, -.8, .42], [.56, -1.88, -1.7, .30], [.68, -1.94, -2.45, .10]]), pE = this.T([[-.12, -1.82, .2, .40], [-.5, -1.70, -.6, .25], [-.74, -1.63, -1.2, .10]]), f0 = tree([pI, pE], .2), ch = this.T([[-.1, -1.72, 2.1, .10], [.06, -1.62, -.1, .10], [.56, -1.72, -1.7, .08], [.66, -1.8, -2.5, .06]]); this.fP = f0; const o = this.add('plac', new THREE.Group()); const m = this.iso((x, y, z) => Math.max(f0(x, y, z), -ch(x, y, z)), .075, this.plaqueMat, null, f0.box); m.castShadow = m.receiveShadow = true; o.add(m); }

    // vene
    const ven = this.vessel(COL.ven); this.add('iug', this.iso(tree([iug, stub], .15), .11, ven, () => [.12, .12, 0, 1])); this.add('fac', this.iso(this.T(vf), .08, ven, () => [.05, .05, 0, 1])); this.add('facS', this.iso(this.T([[-1.35, -1.09, -1.28, .17], [-1.9, -1.3, -1.62, .185], [-2.9, -1.8, -2.2, .18]]), .08, ven, () => [0, 0, 0, 1])); this.facPts = [this.N(.78, -.90, -.56), this.N(-1.25, -.88, -1.24)];
    this.facPts.forEach((c, i) => { const g = this.add('tie' + i, new THREE.Group()), t = new THREE.Mesh(new THREE.TorusGeometry(.205, .035, 6, 22), MAT.silk); t.position.copy(c).add(V(0, -.19, 0)); t.rotation.y = this.c.sn - Math.PI / 2 + (i ? .5 : 0); g.add(t); for (const s of [1, -1]) g.add(pipe([c.clone().add(V(0, .03, 0)), c.clone().add(V(.12 * s, .14, .08)), c.clone().add(V(.26 * s, .05, .20))], .022, MAT.silk, 12, 5)); });

    // nervi
    const nv = (n, pts, r, seg = 80) => this.add(n, pipe(pts.map(q => this.N(...q)), r, this.nerve, seg, 10)); nv('cn10', [[.78, -2.7, 8.2], [.66, -2.25, 5], [.60, -2.10, 3], [.72, -2.12, 1.2], [1.06, -2.2, -.9], [1.36, -2.4, -3.4], [1.5, -2.9, -6.4]], .125);
    nv('cn12', [[2.5, -2.6, -6.6], [1.7, -1.75, -5.3], [.95, -1.50, -4.92], [.1, -1.36, -4.72], [-.9, -1.18, -4.62], [-1.9, -1.40, -5.0], [-2.8, -2.0, -5.7]], .095); nv('ansa', [[1.15, -1.52, -5.0], [1.02, -1.40, -4.0], [.98, -1.28, -2.0], [.86, -1.10, .4], [.62, -1.20, 2.8], [.30, -1.45, 5.0], [-.3, -1.9, 7.4]], .05);
    // muscoli
    const f1 = this.flesh([this.c.sn, .05, this.c.cs]); this.add('scm', belt([[3.55, -1.7, -7.4], [3.45, -1.05, -3.6], [3.25, -.95, 0], [3.1, -1.1, 3.8], [2.8, -1.8, 7.6]].map(q => this.N(...q)), 1.05, 1.0, f1)); this.dentro(this.o.scm);
    const omo = this.N(3, 0, 6.8).sub(this.N(-3, 0, 2)); this.add('omo', belt([[-3.3, -1.7, 2.6], [-1.9, -1.35, 4.5], [-.4, -1.25, 5.55], [1.2, -1.25, 6.2], [3.2, -1.7, 6.9]].map(q => this.N(...q)), .42, .13, this.flesh([omo.x, 0, omo.z]))); const dig = this.N(-3, 0, -5.8).sub(this.N(3, 0, -7)); this.add('dig', belt([[3.0, -2.0, -6.9], [1.1, -1.55, -6.0], [-.8, -1.5, -5.75], [-2.9, -2.0, -6.2]].map(q => this.N(...q)), .32, .20, this.flesh([dig.x, 0, dig.z])));
    this.sheath = { cut: this.c, cover: [all, iug, this.T(vf)], u0: v => .30 + .02 * v }; this.sheaths = [this.sheath];

    // lacci
    const ax = (a, b) => this.N(...b).sub(this.N(...a)), at = (f, u, v) => { const p = this.top(f, u, v, 0); return p; };
    const mid = (u, y, v) => this.N(u, y, v); this.add('lCca', this.loop(this.c, mid(-.30, -2.16, 4.9), ax([-.32, -2.3, 5.6], [-.24, -2, 2.8]), .50, 0xc4281c, -1, .35), 'metal'); this.add('lEca', this.loop(this.c, mid(-1.0, -1.63, -3.05), ax([-.94, -1.58, -2.1], [-1.02, -1.7, -4]), .30, 0xc4281c, -1, -.2), 'metal'); this.add('lSta', this.loop(this.c, mid(-1.32, -1.42, -.62), ax([-1.15, -1.42, -.72], [-1.75, -1.46, -.05]), .14, 0xc4281c, -1, .5), 'metal'); this.add('lIca', this.loop(this.c, mid(.73, -2.02, -3.45), ax([.72, -1.98, -3], [.74, -2.15, -4.4]), .35, 0xc4281c, 1, -.5), 'metal');
    // clamp: interna, comune, esterna e tiroidea superiore
    this.cl = { ica: mid(.74, -2.08, -4.05), cca: mid(-.27, -2.08, 3.72), eca: mid(-.97, -1.62, -2.35), sta: mid(-1.86, -1.50, .30) }; const ry = v => Math.atan2(this.c.sn, this.c.cs) + v;
    this.add('cIca', this.bulldog(this.cl.ica, ry(Math.PI + .12), 1.35), 'metal'); this.add('cEca', this.bulldog(this.cl.eca, ry(-.15), 1.2, .9), 'metal'); this.add('cSta', this.bulldog(this.cl.sta, ry(.5), .8, .7), 'metal'); this.add('cCca', this.clampBig(this.cl.cca, this.N(-.72, .62, .42).sub(this.N(0, 0, 0)), V(0, 1, 0), .60), 'metal');

    // shunt con colonna di sangue
    this.tShunt = tubeMat([.52, .016, .012], 0); this.add('shunt', this.shuntTube([this.N(-.16, -1.86, 2.75), this.N(-.12, -1.72, 1.9), this.N(-.30, -.7, 1.1), this.N(-1.0, .55, .3), this.N(-1.35, .85, -.9), this.N(-.7, .55, -2.0), this.N(.3, -.55, -2.1), this.N(.62, -1.62, -2.45), this.N(.72, -1.98, -3.35)], 3), 'metal');
    // lembo intimale mobile all'estremita' distale
    { const P = [], I = [], n = 14, m = 10; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const s = i / n, t = j / m * 2 - 1, q = this.N(.70 + t * .34 * (1 - s * .30) + .10 * s * s, -1.74 + .62 * Math.sin(s * 1.9) - .13 * t * t + .05 * Math.sin(t * 5 + s * 4), -2.92 + s * .74); P.push(q.x, q.y, q.z); if (i < n && j < m) { const a = i * (m + 1) + j; I.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); this.add('flap', new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.90, .66, .38), roughness: .3, clearcoat: .8, side: THREE.DoubleSide }))); }
    this.tackP = [[.50, -2.62], [.71, -2.94], [.90, -2.62]].map(([u, v]) => this.top(all, u, v, .05)); this.tackP.forEach((c, i) => this.add('tack' + i, this.group(pipe([c.clone().add(V(-.10, -.02, .06)), c.clone().add(V(0, .05, 0)), c.clone().add(V(.10, -.02, -.06))], .026, MAT.prolene, 10, 6), pipe([c.clone().add(V(0, .05, 0)), c.clone().add(V(.10, .16, .05)), c.clone().add(V(.2, .10, .16))], .016, MAT.prolene, 8, 5))));
    this.leakP = this.top(all, .66, -1.2, .04); this.add('resc', this.group(...[-.09, .09].map(d => { const c = this.leakP.clone().add(V(0, 0, d)); return pipe([c.clone().add(V(-.14, -.05, 0)), c.clone().add(V(0, .06, 0)), c.clone().add(V(.14, -.05, 0))], .024, MAT.prolene, 10, 6); })));
    // drenaggio e divaricatori
    this.add('dren', pipe([this.N(.9, -1.9, -1.5), this.N(1.0, -1.7, 2.6), this.N(.6, -1.0, 5.2), this.N(-.6, 1.2, 7.6), this.N(-1.4, 2.0, 9.4), this.N(-3, .9, 14), this.N(-6, -.6, 22)], .16, new THREE.MeshPhysicalMaterial({ color: 0xe6ebea, roughness: .25, clearcoat: .8, transparent: true, opacity: .82 }), 90, 10), 'metal');
    this.add('w0', this.weitlaner(this.c, 1, .30), 'metal'); this.add('w1', this.weitlaner(this.c, -1, .34), 'metal'); void at;
  }

  // tubo con due palloncini alle estremita' e via laterale di sfiato all'altezza del punto k
  shuntTube(e, k) { const bl = (c, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), MAT.clear); m.scale.z = 1.5; m.position.copy(c); return m; }, q = (u, d) => { const p = this.N(u, 0, 1.6); p.y = this.skinY(p.x, p.z) + d; return p; }; return this.group(pipe(e, .145, this.tShunt, 120, 12), bl(e[0], .34), bl(e.at(-1), .24), pipe([e[k], e[k].clone().add(V(-.5, .5, .2)), q(-2.9, .42), q(-4.6, .09), q(-5.4, .07)], .05, MAT.white, 40, 6)); }
  // toppa di dacron: foglia cucita sui bordi dell'arteriotomia
  #patch(f, u0, G) {
    const NV = 60, NU = 12, P = [], I = [], W = [], edge = [[], []]; for (let i = 0; i <= NV; i++) { const v = lerp(2.72, -3.12, i / NV), t = Math.abs((v + .2) / 2.92), g = t >= 1 ? 0 : .40 * Math.pow(1 - t ** 2.4, .6), [c] = u0(v); for (let j = 0; j <= NU; j++) { const s = j / NU * 2 - 1, u = c + s * g, q = this.N(u, 0, v), ye = topY(f, q.x, q.z), y = ye + .035 + .10 * (1 - s * s) * clamp(g * 4, 0, 1); P.push(q.x, y, q.z); W.push(.9, 0, 0, 1); if (!j || j === NU) edge[j ? 1 : 0].push(V(q.x, y, q.z)); if (i < NV && j < NU) { const a = i * (NU + 1) + j; I.push(a, a + 1, a + NU + 1, a + 1, a + NU + 2, a + NU + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('_w', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, tissue('toppa', { ...this.un }, { side: THREE.DoubleSide, wet: .35, ccr: .35 })); this.add('patch', m);
    // il giro parte dall'apice distale sull'interna, scende sul lato laterale e risale su quello mediale
    this.rims.patch = { p: this.N(.12, -1.3, -.2), pts: [...edge[1].slice().reverse().filter((_, i) => i % 2 === 0), ...edge[0].filter((_, i) => i % 2 === 0)], id: 'an_patch', on: () => true, flow: D => D('un_cca') };
  }
  // spostamento della carotide interna sezionata: nullo al clamp distale, pieno al moncone
  bend(p) { const [, v] = this.loc(p.x, p.z), k = ss(v, -3.7, -1.4), o = this.off ??= this.N(.40, .42, -.36).sub(this.N(0, 0, 0)); return p.addScaledVector(o, k); }
  setVariant(v) { if (this.lazy[v]) { this.lazy[v](); delete this.lazy[v]; } this.variant = v;
    // lembo, punti di fissaggio e punto che perde seguono la tecnica: nell'eversione l'intima da fissare sta sul manicotto rovesciato, la perdita sull'anello del reimpianto
    const e = v === 'eea', up = (u, w) => { const p = this.N(u, 0, w); p.y = topY(this.fEv, p.x, p.z) + .05; return this.bend(p); };
    this.tk = e ? [up(.44, -2.42), up(.68, -2.74), up(.92, -2.42)] : this.tackP; this.lk = e ? this.rims.reimp.pts.reduce((a, b) => b.y > a.y ? b : a).clone().add(V(0, .04, 0)) : this.leakP;
    this.tk.forEach((c, i) => this.o['tack' + i].position.copy(c).sub(this.tackP[i])); this.o.resc.position.copy(this.lk).sub(this.leakP); this.o.flap.position.copy(this.tk[1]).sub(this.tackP[1]);
    this.g.updateMatrixWorld(true); }

  targets(k) {
    const T = (u, v, d) => this.top(this.fA, u, v, d), S = (u, v) => { const p = this.N(u, 0, v); p.y = this.skinH(p.x, p.z) - .1; return p; };
    switch (k) {
      case 'retr': return [S(0, 3.1), S(0, -3.1)];
      case 'facial': return this.facPts.map(p => p.clone().add(V(0, .06, 0)));
      case 'cn10': return [this.N(.60, -1.94, 2.9)];
      case 'cn12': return [this.N(-.4, -1.13, -4.66), this.N(.98, -1.26, -2.0)];
      case 'loopCca': return [T(-.30, 4.9)];
      case 'loopEca': return [T(-1.0, -3.05), T(-1.32, -.62)];
      case 'loopIca': return [T(.73, -3.45)];
      case 'clampIca': return [T(.74, -4.05)];
      case 'clampCca': return [T(-.27, 3.72)];
      case 'clampEca': return [T(-.97, -2.35), T(-1.86, .30)];
      case 'stab': return [T(-.22, 2.5)];
      case 'placca': return [this.variant === 'eea' ? this.bend(this.N(.32, -1.5, -.8)) : T(.1, -.1, -.1)];
      case 'ever': return [this.bend(T(.36, -.9))];
      case 'endpoint': return [this.variant === 'eea' ? this.bend(this.N(.62, -1.35, -2.0)) : T(.70, -2.75)];
      case 'tack': return this.tk.map(p => p.clone());
      case 'shunt': return this.variant === 'eea' ? [this.N(.12, -1.55, .15), this.bend(this.N(.30, -1.35, -1.05))] : [T(-.18, 2.1), T(.66, -2.3)];
      case 'shuntOff': return [this.variant === 'eea' ? this.shOff.clone() : this.N(-1.25, .9, -.3)];
      case 'patch': return [T(.12, -.1, .1)];
      case 'flush': return [T(.74, -4.05), T(-.97, -2.35), T(-.27, 3.72)];
      case 'sinus': return [this.N(-.16, -1.38, -.95)];
      case 'leakC': return [this.lk.clone()];
      case 'doppler': return [T(-.26, 2.9), T(.73, -3.3), T(-.98, -2.8)];
      case 'bleed': return [[2.15, 1.6], [-2.05, 2.4], [1.75, -3.7]].map(([u, v]) => { const p = this.N(u, 0, v); p.y = this.height(p.x, p.z) + .05; return p; });
      case 'dren': return [this.N(.6, -1.0, 4.9)];
    } return [];
  }
  path(k, id) {
    const out = [], c = this.c; if (k === 'scm' || k === 'closing') { const dy = id === 'fascia' ? -.35 : id === 'platisma' ? -.2 : 0; for (let v = -.97; v <= .971; v += .036) { const p = this.N(0, 0, v * c.L); p.y = this.skinY(p.x, p.z) + dy + .03; out.push(p); } return out; }
    if (k === 'sheath') { for (let t = .80; t >= -.801; t -= .04) { const u = this.sheath.u0(t * c.L), p = this.N(u, 0, t * c.L); p.y = this.sheathY(this.sheath, u, t) + .04; out.push(p); } return out; }
    if (k === 'arterio') { for (let v = 2.55; v >= -3.0; v -= .15) out.push(this.top(this.fA, this.su0(v)[0], v, .04)); return out; }
    if (k === 'plane') { for (let v = 2.2; v >= -2.45; v -= .15) { const [u, y] = this.su0(v), p = this.N(u + .22 * Math.sin(v * 2.6), y + .28, v); out.push(p); } return out; }
    if (k === 'transect') { const L = this.rims.reimp.pts, n = L.length, hi = L.map((p, i) => [p, i]).sort((a, b) => b[0].y - a[0].y)[0][1], r = []; for (let i = -8; i <= 8; i++) r.push(L[(hi + i + n) % n].clone().add(V(0, .05, 0))); return this.loc(r[0].x, r[0].z)[1] < this.loc(r[16].x, r[16].z)[1] ? r : r.reverse(); }
    if (k === 'core') { for (let v = .1; v <= 2.3; v += .14) { const [u, y] = this.su0(v); out.push(this.N(u + .10 * Math.sin(v * 5), y + .42, v)); } return out; }
    return out;
  }

  sync(st, D, part, tr) {
    const e = this.variant === 'eea', S = (k, v) => this.show(k, v); this.cutState(this.c, D, tr, 'cute', D('retr'), 'pelle'); this.c.cau = D('fascia'); if (D('conta') && (D('platisma') || tr('platisma') > 0)) this.c.tb = .22 * (1 - (D('platisma') ? 1 : tr('platisma'))); this.sheathState(this.sheath, D, tr, 'guaina'); const inr = D('retr'), closing = D('platisma') || tr('platisma') > 0;
    for (const k of ['iug', 'cn10', 'cn12', 'scm', 'omo', 'dig']) S(k, inr); S('ansa', inr && !(e && D('transez') && !D('an_ica'))); S('w0', D('retr') && !closing || part('retr', 0) && !closing); S('w1', part('retr', 1) && !closing);
    S('fac', inr && !D('facciale')); S('facS', D('facciale')); S('tie0', part('facciale', 0)); S('tie1', part('facciale', 1));
    const open = D('arterio'), cut = D('transez'), sew = (st.bites.an_ica?.length || 0) > 0 || D('an_ica'); S('artI', inr && !(e ? cut && !sew : open)); S('artO', !e && open); S('artS', e && cut && !sew); S('icaF', e && cut && !D('ever') && !sew); S('icaE', e && D('ever') && !sew); S('plaI', e && cut && !D('placca')); S('plac', e ? cut && !D('core') : open && !D('placca'));
    S('patch', D('patch')); S('flap', st.crises?.cea_flap === 'active' && !part('cr_tack', 2)); for (let i = 0; i < 3; i++) S('tack' + i, part('cr_tack', i) && !D('patch') && !sew); S('resc', D('cr_leak_fix'));
    S('lCca', D('lacci_cca') && !D('emostasi')); S('lEca', part('lacci_eca', 0) && !D('emostasi')); S('lSta', part('lacci_eca', 1) && !D('emostasi')); S('lIca', D('lacci_ica') && !D('emostasi'));
    const cl = { cIca: D('clamp_ica') && !D('un_ica'), cCca: D('clamp_cca') && !D('un_cca'), cEca: part('clamp_eca', 0) && !D('un_eca'), cSta: part('clamp_eca', 1) && !D('un_eca') }; for (const k in cl) S(k, cl[k]); this.pin(0, this.cl.ica, cl.cIca); this.pin(1, this.cl.cca, cl.cCca); this.pin(2, this.cl.eca, cl.cEca); this.pin(3, this.cl.sta, cl.cSta);
    const sh = D('cr_shunt') && !D('cr_shunt_out'); S('shunt', sh && !e); S('shE0', sh && e && !sew); S('shE1', sh && e && sew); this.tg.sh = D('cr_shunt') ? 1 : 0; S('dren', D('drenaggio'));
    this.tg.ath = D('placca') ? 0 : .9; this.pulB = D('clamp_cca') && !D('un_cca') ? 0 : 1; this.pulA = 1; for (const g of this.gauze) g.visible = D('fascia');
    // linea del taglio in corso
    const cuts = [['arterio', 'arterio', !e && !open], ['transez', 'transect', e && !cut], ['piano', 'plane', false]]; for (const [id, k, ok] of cuts) { const f = tr(id), on = ok && f > 0; if (on && !this.o['ln_' + id]) { const m = pipe(this.path(k), .05, this.cutMat ??= new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.10, .004, .004), roughness: .25, clearcoat: 1 }), 60, 6); this.add('ln_' + id, m, 'none'); } const m = this.o['ln_' + id]; if (m) { m.visible = on; m.geometry.setDrawRange(0, Math.floor(60 * f) * 36); } }
    if (D('punta') && !open && !this.o.stabM) { const m = pipe([this.top(this.fA, -.22, 2.65, .02), this.top(this.fA, -.21, 2.35, .02)], .06, this.cutMat ??= new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.10, .004, .004), roughness: .25, clearcoat: 1 }), 8, 6); this.add('stabM', m, 'none'); } if (this.o.stabM) this.o.stabM.visible = D('punta') && !open;
  }
  anim() { this.athK.value = this.v.ath ?? .9; this.tShunt.un.uFillT.value = this.v.sh || 0; }
  poolY(k) { return lerp(-3.7, -.9, k); }
}
