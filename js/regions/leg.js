// Gamba destra a grandezza naturale, extraruotata e semiflessa (lato mediale = +x, anteriore = -x): lunghezze e circonferenze da ADULT.
// Inguine in alto, ponte di cute integra con due incisioni per la safena, finestra poplitea in basso, sopra (ak) o sotto (bk) il ginocchio. Una istanza per tecnica.
import * as THREE from 'three';
import { MAT, pipe } from '../tools.js';
import { tube, tree, topY } from '../iso.js';
import { Region, Cut, V, COL, belt, shell, lumen } from './base.js';
import { limb, egg, join, shaft, ADULT, rad } from '../body.js';
const { clamp, lerp, smoothstep: ss } = THREE.MathUtils;

// le inquadrature che dipendono dalla distanza fra i due campi le completa setVariant
export const LEG_CAMS = {
  leg: [[.3, 78, 14], [.3, 0, 4]],
  groin_skin: [[-.4, 48, -.5], [-.4, 1, -8.6]],
  leg_all: [[0, 164, 104], [1, -4, 26]],
  groin: [[-.4, 25, -4.6], [-.4, -1.4, -10.2]],
  sfj: [[.7, 25, -3.4], [.6, -1.2, -8.4]],
  gsv: [[1.6, 46, 9], [1.6, 0, 0]],
  conduit: [[-4.6, 27, 6.5], [-4.6, 1, -.4]],
  tunnel: [[.8, 60, 12], [.8, 0, 4]],
  pop_skin: [[1.5, 38, 26.7], [1.5, 1, 19]],
  ak_pop: [[1.5, 24, 24.3], [1.5, -1.8, 19]],
  bk_pop: [[1.5, 24, 40.2], [1.5, -1.8, 34.9]],
};
// piega dell'inguine all'altezza del trocantere, rotula e malleolo alle altezze medie misurate in piedi
const ZG = -14.6, ZK = ZG + ADULT.trochanter - ADULT.knee, ZA = ZK + ADULT.knee - ADULT.malleolus;
const WALL = .14, BLU = 0x1d4fa8, RED = 0xc4281c;

export class Leg extends Region {
  static per = 1;
  setup() {
    this.variant = this.variant === 'bk' ? 'bk' : 'ak'; const bk = this.variant === 'bk', zd = bk ? ZK + 8.35 : ZK - 7.6;
    this.B = [-11, 11, -17.5, zd + 8]; this.win = [-7.4, 7.4, -16.2, zd + 7]; this.lamp = 1; this.lz = (zd + 14) / 2; this.frame = { x: -16, z: -18, w: 32, d: Math.ceil(zd + 8 + 18) };
    this.pads = [[-5.1, -.8, 3.4, 13.6, 0, 2.1], [10.4, -2.3, 4.4, 5.2, .3, 4.2]];
    this.g0 = new Cut({ x: -.55, z: -10.3, dir: [.05, 1], L: 4.6, W: 2.55, floor: -2.35, dip: .6, fat: 1.35, side: [3.0, 3.2], mark: 1 });
    this.d0 = new Cut({ x: 1.55, z: zd, dir: [-.06, 1], L: 4.8, W: 2.5, floor: -2.75, dip: .5, fat: 1.0, side: [3.0, 3.0], mark: 1 });
    // le quote della safena erano state disegnate su una coscia piu' corta: qui si allungano solo le distanze
    const zz = this.zz = z => z < -5.4 ? z : -5.4 + (z + 5.4) * (bk ? 2.6 : 1.9), K = (x, z, n, fl) => new Cut({ x, z: zz(z), dir: [n, 1], L: 1.45, W: .78, gape: .3, floor: fl, dip: .15, fat: .8, bed: 1.9, small: 1, mark: 1 }); this.k = [K(2.35, -3.5, .08, .15), K(2.7, 1.6, .05, 0)];
    this.cuts = [this.g0, this.d0, ...this.k]; this.pulG = new THREE.Vector2(); this.bp = { on: 0, t: 0 };
  }
  // arto destro ruotato in fuori e nudo fino al piede, su un rotolo dietro il ginocchio; bacino, addome e arto sinistro sotto i teli
  anatomy() {
    const A = ADULT, bk = this.variant === 'bk', y0 = -16.5, n = Math.SQRT1_2, D = [-n, n], W = [n, n], R = { th: rad(A.thigh), lo: rad(A.lowThigh), ca: rad(A.calf), an: rad(A.ankle) }, yk = bk ? -3.4 : -4.35, sl = bk ? .1 : .172, dn = z => yk - (z - ZK) * sl;
    // centro e raggio dell'arto lungo z: circonferenza della coscia sotto l'inguine, della coscia bassa sopra la rotula, del polpaccio, della caviglia
    const leg = this.leg = shaft([[-34, -1.4, -8.3, R.th + .8], [ZG, -.7, -8.1, R.th + .3], [-8, -.5, 2.1 - R.th, R.th], [5, 0, -6.9, 8.95], [15, .5, bk ? -5.35 : -5.7, 7.6], [ZK - 4, .9, bk ? -4 : -4.65, R.lo], [ZK, 1, yk, 6.2], [ZK + 4.5, 1.1, dn(ZK + 4.5), 5.75], [ZK + 13, 1.2, dn(ZK + 13), R.ca], [ZK + 21, 1.05, dn(ZK + 21), 5.35], [ZK + 31, .8, dn(ZK + 31), 4.1], [ZA - 4, .7, dn(ZA - 4), R.an], [ZA, .6, dn(ZA), R.an + .15]]);
    const on = (z, d, w, k = 0) => { const [x, y] = leg.at(z); return [x + D[0] * d + W[0] * w, y + D[1] * d + W[1] * w, z + k]; }, ax = [[...W, 0], [...D, 0], [0, 0, 1]];
    const pat = egg(on(ZK, 5.6, 0), [2.3, 1.35, 2.5], ax, 1.8), con = egg(on(ZK, .4, 3.9, -.3), [2.7, 3.2, 3.0], ax, 3), shin = limb([ZK + 5, ZK + 14, ZK + 26, ZA - 3].map((z, i) => [...on(z, [4.9, 5.1, 3.6, 2.7][i], -.6), [1.3, 1.2, 1.1, 1][i]]), 2.6);
    // piede: tallone, dorso, avampiede e dita; l'alluce guarda in alto
    const [ax0, ay0] = leg.at(ZA), q = 1.42, F = (d, w, z, r) => [ax0 + q * (D[0] * d + W[0] * w * 1.06), ay0 + q * (D[1] * d + W[1] * w * 1.06), ZA + z * q, r * q], foot = [
      limb([F(-2.6, -.2, 2.9, 2.35), F(-1.6, 0, 1.2, 2.4), F(0, 0, -.5, 2.5)], 3), limb([F(-1.6, -.2, 3.0, 2.2), F(4, -.2, 3.6, 2.3), F(8.6, .4, 4.6, 2.0)], 3.4), limb([F(0, .2, .2, 2.4), F(4.2, .6, 2.6, 2.0), F(8.6, 1.3, 4.6, 1.6)], 3.4), limb([F(4, -1.4, 3.8, 1.7), F(8.2, -1.7, 4.8, 1.5)], 2.8),
      egg(F(.2, 2.1, .2, 0).slice(0, 3), [1.6, 1.6, 2], undefined, 2), egg(F(-.4, -2.0, .7, 0).slice(0, 3), [1.6, 1.6, 2], undefined, 2), ...[[2.35, 1.08, 3.7], [.75, .76, 4.0], [-.5, .70, 3.6], [-1.65, .66, 3.1], [-2.7, .62, 2.5]].map(([w, r, l], i) => limb([F(8.4 - i * .35, w * .9, 4.6, r * 1.05), F(9.6 + l * .45 - i * .4, w, 4.7 + (i ? .1 : 0), r * .92), F(9.4 + l - i * .4, w * 1.03, 5.1, r)], .6))];
    // la striscia dall'inguine al campo distale la comanda la cute locale; il volume pieno li' e' scavato e disegna tutto il resto
    const end = this.d0.z + 6.8, own = (x, z) => { const [x0, , r] = leg.at(z); return Math.min(Math.min(5.7, r * .63) - Math.abs(x - x0 - Math.min(.9, r * .1)), end - z); }, M = 8.2, parts = [leg, pat, con, shin], up = join(parts), low = join([leg, shin, ...foot]), zf = ZA - 9;
    const s1 = Object.assign((x, y, z) => { const o = own(x, z); return Math.max(up(x, y, z) + .005 + .065 * ss(o, -.85, -.35) + .08 * ss(z, zf - .5, zf + .3), Math.min(o - .4, y + 10), z - zf - .6); }, { box: [...up.box] }), s2 = Object.assign((x, y, z) => Math.max(low(x, y, z) + .01 + .08 * (1 - ss(z, zf - .9, zf - .3)), zf - 1.2 - z), { box: [...low.box] }); s1.box[2] = -19; s1.box[5] = zf + 1; s2.box[2] = zf - 1.6;
    const L = (z, d) => { const [, y, r] = leg.at(z); return [M + 9 + d, y0 + r + (y - r - y0) * .5, z, r]; };
    return {
      parts, solids: [[s1, .8], [s2, .55]], solid: 1, y0, Z: 100, table: [M - 1, 33, -62, 94], core: own, band: 1.8,
      over: [limb([[M, y0 + A.waistD / 2, -62, A.waistB / 2], [M, y0 + A.waistD / 2, -42, A.waistB / 2 + .4], [M, y0 + A.buttockD / 2 - .8, -34, A.hipB / 2 - 1]], 4, A.waistD / A.waistB), limb([-20, -8, 5, 15, ZK, ZK + 13, ZK + 31, ZA].map((z, i) => L(z, i * .5)), 3), limb([[M + 12.6, y0 + 4, ZA + 4, 3.6], [M + 14, y0 + 12, ZA + 6, 3], [M + 16, y0 + 19.5, ZA + 7.5, 2.4]], 2)],
      props: [limb([[-10, y0 + 2.2, ZK + 1, 3.1], [12.5, y0 + 2.2, ZK + 1, 3.1]], 2), limb([[-8, y0 + 1, ZA - 9, bk ? 4 : 1.6], [10, y0 + 1, ZA - 9, bk ? 4 : 1.6]], 2)], win: [[-15, -16.2], [6.4, -16.2], [13, ZA + 15], [-18.5, ZA + 15]], noTowel: [2],
    };
  }
  // rilievi della striscia centrale, da aggiungere alla forma dell'arto
  skin0(x, z) {
    const v = z - this.d0.z;
    const crease = -.55 * Math.exp(-(((z - ZG - x * .22) / .8) ** 2)), abd = .35 * ss(-z, 15.2, 17.5), add = .30 * Math.exp(-(((x - 3.4) / 2.2) ** 2)) * ss(-z, 2, 8);
    const vm = this.variant === 'bk' ? 0 : .38 * Math.exp(-(((x + 1.6) / 1.9) ** 2) - (v / 4.2) ** 2);
    return crease + abd + add + vm;
  }
  // colpo d'aria del tunnellizzatore: la cute si solleva sulla punta che avanza
  bump(x, z) { const b = this.bp; if (!b.on) return 0; const p = this.tunP(b.t), d = Math.hypot(x - p.x, (z - p.z) * .8); return .34 * Math.exp(-d * d / 1.1) * b.on; }
  tunP(t) { const z = lerp(this.d0.z - 3.6, this.g0.z + 3.5, t), x = lerp(1.65, .35, ss(t, 0, 1)); return V(x, 0, z); }
  G(u, y, v) { return V(this.g0.X(u, v), y, this.g0.Z(u, v)); }
  D(u, y, v) { return V(this.d0.X(u, v), y, this.d0.Z(u, v)); }
  T(c, pts, ...a) { return tube(pts.map(([u, y, v, r]) => [c.X(u, v), y, c.Z(u, v), r]), ...a); }
  top(f, c, u, v, dy = .05) { const x = c.X(u, v), z = c.Z(u, v); return V(x, topY(f, x, z) + dy, z); }
  // mesh ritagliata alla finestra
  part(n, f, h, mat, w, c, kind, m = 1.1) { const b = [...f.box]; b[2] = Math.max(b[2], c.z - c.L - m); b[5] = Math.min(b[5], c.z + c.L + m); return this.add(n, this.iso(f, h, mat, w, b), kind); }
  // apertura longitudinale sul tetto dell'arteria
  slit(c, uf, v0, hl, hw, yc) { const g = v => { const t = Math.abs((v - v0) / hl); return t >= 1 ? 0 : hw * Math.pow(1 - t ** 2.4, .6); }, f = (x, y, z) => { const [u, v] = c.uv(x, z); return Math.max(Math.abs(u - uf(v)) - g(v), yc - y, Math.abs(v - v0) - hl); }; f.g = g; return f; }
  // ovale di sutura: dal tallone, un lato, la punta, l'altro lato
  oval(f, c, uf, v0, hl, hw, heel) { const n = 32, r = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, v = v0 + heel * Math.cos(a) * hl, u = uf(v) + Math.sin(a) * hw; r.push(this.top(f, c, u, v, .03)); } return r; }

  build() {
    const g = this.g0, art = this.artM = this.vessel(COL.art, { uAthK: { value: .75 } }), ven = this.venM = this.vessel(COL.ven);
    this.grUn = { uPul: { value: this.pulG } }; this.grM = this.vessel(COL.innesto, this.grUn); this.vnM = this.vessel(COL.innestoV, { uPul: { value: new THREE.Vector2() } });
    // --- inguine: femorale comune, superficiale (malata), profonda; vena mediale, nervo laterale
    const cfa = this.T(g, [[-.15, -2.9, -7.4, .44], [-.12, -2.05, -4.4, .46], [-.02, -1.78, -1.7, .47], [.03, -1.74, .1, .50]]), sfa = this.T(g, [[.03, -1.74, .1, .43], [.22, -1.76, 1.4, .34], [.42, -1.92, 3.2, .32], [.70, -2.5, 5.2, .31], [1.0, -3.4, 7.6, .30]]), pfa = this.T(g, [[-.04, -1.82, .15, .38], [-.52, -1.98, 1.35, .31], [-.88, -2.28, 2.8, .28], [-1.15, -3.0, 4.8, .27], [-1.3, -3.6, 6.4, .26]]), sci = this.T(g, [[-.3, -1.62, -3.1, .11], [-.95, -1.42, -3.6, .095], [-1.9, -1.35, -4.3, .085]]);
    const fA = this.fA = tree([tree([cfa, sfa, pfa], .3), sci], .1), fv = this.T(g, [[1.05, -3.1, -7.4, .50], [1.12, -2.3, -4.4, .58], [1.18, -2.05, -1, .60], [1.24, -2.12, 1.4, .56], [1.2, -2.6, 3.8, .52], [1.2, -3.6, 7, .5]], .3, .78);
    { const p = this.G(.15, -1.6, 1.1); this.un.uAth.value.set(p.x, p.y, p.z, 3.4); }
    const wA = v0 => (x, y, z) => { const [, v] = g.uv(x, z); return [ss(v, v0 - .3, v0 + .3), ss(-v, -v0 - .3, -v0 + .3), 0, 1]; }, uf = this.ufG = v => .02 + .02 * v, sl = this.slG = this.slit(g, uf, -.95, 1.02, .23, -1.72), lu = lumen(fA, WALL), w0 = wA(-2.75), box = [...fA.box]; void box;
    this.part('fA', fA, .085, art, w0, g);
    this.lazyO = () => this.part('fO', shell(fA, WALL, sl), .078, art, (x, y, z) => { const L = lu(x, y, z), [a, b] = w0(x, y, z); return [a * (1 - L), b * (1 - L), L, lerp(1, .72, L)]; }, g);
    this.rims.prox = { p: this.G(0, -1.3, -.95), pts: this.oval(fA, g, uf, -.95, 1.12, .30, 1), id: 'an_prox', on: () => true, flow: D => D('unclamp') };
    // safena in sede: crosse, inguine e incisioni a ponte
    const gs = [[g.X(1.24, .55), -1.72, g.Z(1.24, .55), .27], [g.X(1.42, 1.05), -1.28, g.Z(1.42, 1.05), .26], [g.X(1.7, 2.4), -.86, g.Z(1.7, 2.4), .235], [g.X(2.0, 4.4), -.35, g.Z(2.0, 4.4), .225], ...[[2.25, .22, -4.6], [2.35, .32, -3.5], [2.45, .28, -2.2], [2.62, .15, .4], [2.70, .18, 1.6], [2.80, .12, 2.9], [3.0, -.3, 5]].map(([x, y, z]) => [x, y, this.zz(z), .22])];
    const gsv = this.fS = tube(gs), stub = tube([gs[0], [g.X(1.34, .82), -1.44, g.Z(1.34, .82), .25], [g.X(1.42, 1.02), -1.30, g.Z(1.42, 1.02), .20]]), trib = this.T(g, [[1.45, -1.25, 1.2, .13], [.9, -.95, .9, .11], [.2, -.75, 1.5, .10], [-.6, -.6, 2.5, .09]]); this.gsPts = gs;
    this.part('fv', tree([fv, stub], .15), .10, ven, () => [.08, .08, 0, 1], g); this.add('gsv', this.iso(tree([gsv, trib], .1), .085, ven, () => [.04, .04, 0, 1])); { const p = this.G(1.40, -1.32, .98); this.tieAt('sfjT', p, .215); }
    const nv = (n, F, pts, r, seg = 70) => this.add(n, pipe(pts.map(q => F.call(this, ...q)), r, this.nerve, seg, 10)); nv('fn', this.G, [[-1.5, -3.0, -6.8], [-1.52, -2.1, -3.6], [-1.6, -1.9, -1.2], [-1.75, -1.95, .8], [-1.95, -2.3, 3.2], [-2.1, -3, 5.6]], .19); nv('fn2', this.G, [[-1.58, -1.92, -1.5], [-1.45, -1.9, .4], [-1.5, -2.1, 2.4], [-1.7, -2.8, 5]], .09); nv('fn3', this.G, [[-1.6, -1.9, -1.4], [-2.05, -1.75, .6], [-2.5, -1.9, 2.6]], .08);
    const dir = (F, a, b) => { const p = F.call(this, ...b).sub(F.call(this, ...a)); return [p.x, 0, p.z]; }, B = (n, F, pts, rx, ry, m) => this.add(n, belt(pts.map(q => F.call(this, ...q)), rx, ry, m));
    B('sar', this.G, [[-4.2, -1.9, -6.4], [-3.2, -1.45, -3], [-2.6, -1.35, .4], [-1.7, -1.5, 3.4], [-.4, -2.2, 6.4]], .95, .55, this.flesh(dir(this.G, [-4.2, 0, -6.4], [-.4, 0, 6.4]))); B('addl', this.G, [[3.3, -2.1, -6], [3.05, -1.55, -2.5], [2.85, -1.6, 1], [2.4, -2.0, 4], [1.8, -2.8, 7]], .95, .7, this.flesh(dir(this.G, [3.3, 0, -6], [1.8, 0, 7]))); B('ing', this.G, [[-3.4, -1.15, -4.75], [-1.2, -1.12, -4.3], [1.2, -1.2, -3.95], [3.2, -1.5, -3.7]], .24, .10, this.nerve);
    const sh = { cut: g, cover: [fA, fv], u0: v => .02 + .02 * v }; this.shG = sh;
    // lacci e clamp femorali
    const ax = (F, a, b) => F.call(this, ...b).sub(F.call(this, ...a)), L = (n, c, o, a, r, col, q, dv) => this.add(n, this.loop(c, o, a, r, col, q, dv), 'metal'), ry = (c, k) => Math.atan2(c.sn, c.cs) + k;
    L('lCfa', g, this.G(-.10, -2.0, -3.75), ax(this.G, [-.12, -2.05, -4.4], [-.02, -1.78, -1.7]), .47, RED, -1, -.3); L('lSfa', g, this.G(.40, -1.90, 2.95), ax(this.G, [.22, -1.76, 1.4], [.42, -1.92, 3.2]), .33, RED, 1, .6); L('lPfa', g, this.G(-.80, -2.20, 2.35), ax(this.G, [-.52, -1.98, 1.35], [-.88, -2.28, 2.8]), .30, RED, -1, .4);
    this.cl = { cfa: this.G(-.06, -1.90, -2.75), sfa: this.G(.30, -1.82, 2.0), pfa: this.G(-.62, -2.05, 1.62) };
    this.add('cCfa', this.clampBig(this.cl.cfa, this.G(-.80, .56, -.22).sub(this.G(0, 0, 0)), V(0, 1, 0), .58), 'metal'); this.add('cSfa', this.bulldog(this.cl.sfa, ry(g, Math.PI - .1), 1.25), 'metal'); this.add('cPfa', this.bulldog(this.cl.pfa, ry(g, .15), 1.15), 'metal');

    // --- finestra poplitea, due varianti
    const d = this.d0, AK = { a: [[-.6, -3.5, -7, .32], [-.38, -2.65, -3.6, .33], [-.22, -2.32, 0, .34], [-.24, -2.45, 3.2, .33], [-.4, -3.4, 7, .32]], v: [[[.55, -3.6, -7, .38], [.62, -2.85, -3.6, .38], [.70, -2.55, 0, .40], [.62, -2.65, 3.2, .39], [.5, -3.5, 7, .38]]], n: [[1.5, -3.6, -6.6], [1.48, -2.9, -3.2], [1.50, -2.68, 0], [1.42, -2.75, 3.2], [1.2, -3.5, 6.4]] };
    const BK = { a: [[-.4, -3.5, -7, .31], [-.42, -2.75, -3.6, .31], [-.40, -2.42, 0, .31], [-.34, -2.55, 3.2, .29], [-.2, -3.4, 7, .27]], v: [[[.35, -3.4, -7, .32], [.34, -2.60, -3.6, .32], [.36, -2.28, 0, .32], [.42, -2.45, 3.2, .30], [.5, -3.4, 7, .28]], [[-1.1, -3.5, -7, .24], [-1.12, -2.85, -3.6, .24], [-1.10, -2.55, 0, .24], [-1.0, -2.7, 3.2, .23], [-.8, -3.5, 7, .22]]], n: [[1.35, -3.5, -6.6], [1.36, -2.75, -3.2], [1.38, -2.50, 0], [1.40, -2.62, 3.2], [1.4, -3.4, 6.4]] };
    this.vs = {}; for (const [k, q] of [['ak', AK], ['bk', BK]]) {
      const a = this.T(d, q.a), v = q.v.map(p => this.T(d, p, .3, .82)), c = new THREE.CatmullRomCurve3(q.a.map(p => V(p[0], p[1], p[2])), false, 'centripetal'), ufD = vv => { let i = 0; while (i < q.a.length - 2 && vv > q.a[i + 1][2]) i++; const s = clamp((vv - q.a[i][2]) / (q.a[i + 1][2] - q.a[i][2]), 0, 1); return lerp(q.a[i][0], q.a[i + 1][0], s); }; void c;
      const s = this.vs[k] = { a, v, q, uf: ufD, ax: ufD, sh: { cut: d, cover: [a, ...v], u0: vv => ufD(vv) + .12, off: k !== 'ak' } }; s.yA = q.a[2][1]; s.rA = q.a[2][3];
    }
    this.sheaths = [sh, this.vs.ak.sh, this.vs.bk.sh];

    // --- vena prelevata, distesa su una garza umida accanto al campo
    const vt = this.vt = [[-5.05, -6.4], [-4.7, -4.4], [-5.25, -2.0], [-4.85, .6], [-5.2, 3.0], [-4.95, 5.0]].map(([x, z]) => V(x, this.ground(x, z) + 1.18, z)); const vf = this.fV = tree([tube(vt.map((p, i) => [p.x, p.y, p.z, lerp(.20, .25, i / 5)])), ...[[-4.62, -3.9, 1], [-5.15, -.9, -1], [-5.05, 2.2, 1]].map(([x, z, q]) => { const y = this.ground(x, z) + 1.18; return tube([[x, y, z, .11], [x + q * .32, y, z + .12, .085], [x + q * .55, y - .05, z + .22, .07]]); })], .1);
    this.gauze[0].position.y = .12;   // la cute si solleva un poco quando le ferite si aprono
    this.add('vein', this.iso(vf, .075, this.vnM, () => [0, 0, 0, 1])); this.brP = [[-4.62, -3.9, 1], [-5.15, -.9, -1], [-5.05, 2.2, 1]].map(([x, z, q]) => V(x + q * .34, this.ground(x, z) + 1.2, z + .13)); this.brP.forEach((p, i) => this.tieAt('br' + i, p, .105, .5));
    const ink = this.ink = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.03, .02, .16), roughness: .5 }); this.inkL = (pts, f) => pipe(pts.map(p => p.clone().setY(topY(f, p.x, p.z, 3.5) + .012)), .028, ink, 110, 5);
    { const c = new THREE.CatmullRomCurve3(vt), pts = c.getPoints(34); this.vLine = pts.map(p => p.clone().setY(topY(vf, p.x, p.z, 3.5) + .03)); this.add('vInk', this.inkL(pts, vf), 'none'); }

    // --- innesto lato inguine: cappuccio sulla comune, poi libero sulla cute oppure nel tunnel
    const yT = -1.29, hood = [[0, yT - .10, -1.98, .13], [0, yT + .06, -1.45, .26], [.01, yT + .20, -.9, .31], [.03, yT + .36, -.2, .30], [.12, yT + .52, .7, .27]];
    const free = [...hood.map(([u, y, v, r]) => [g.X(u, v), y, g.Z(u, v), r]), [g.X(.25, 2.2), -.1, g.Z(.25, 2.2), .25], [.1, 2.35, -5.8, .245], [.0, 2.55, -4.2, .245], [-.35, 2.42, -2, .24], [-.1, 2.36, .4, .235], [-.3, 2.28, 2.8, .23]], fFree = tube(free);
    const inn = [...hood, [.26, yT + .42, 1.7, .255], [.46, yT - .05, 2.9, .25], [.62, yT - .9, 4.1, .25], [.8, yT - 2.0, 5.5, .25]], fIn = this.fIn = this.T(g, inn);
    this.lazyG = () => { const w = () => [1, 0, 0, 1]; this.add('gFree', this.iso(fFree, .08, this.grM, w)); this.part('gIn', fIn, .08, this.grM, w, g, 'solid', 1.2); const l1 = new THREE.CatmullRomCurve3(free.map(p => V(p[0], p[1], p[2]))).getPoints(40).slice(8), l2 = new THREE.CatmullRomCurve3(inn.map(p => this.G(p[0], p[1], p[2]))).getPoints(30).slice(6, 23); this.add('iFree', this.inkL(l1, fFree), 'none'); this.add('iIn', this.inkL(l2, fIn), 'none'); };
    this.valP = this.top(fIn, g, .30, 1.9, .05); this.ramP = this.top(fIn, g, .46, 2.75, .05);
    this.leakP = this.top(fIn, g, .27, -.75, .02); this.add('resc', this.group(...[-.10, .10].map(k => { const c = this.leakP.clone().add(V(0, 0, k)); return pipe([c.clone().add(V(-.15, .05, 0)), c.clone().add(V(0, .07, 0)), c.clone().add(V(.14, -.08, 0))], .024, MAT.prolene, 10, 6); })));
    // tunnellizzatore in sede e divaricatori
    const tp = []; for (let i = 0; i <= 12; i++) { const p = this.tunP(i / 12); p.y = lerp(-1.9, -1.4, i / 12) + .5 * Math.sin(i / 12 * 3.14); tp.push(p); } this.add('tun', this.group(pipe([this.d0Out(5.4), this.d0Out(3.2), ...tp, this.G(-.1, -.2, 1.6), this.G(-.4, 1.6, -.4)], .20, MAT.fieldSteel, 120, 12)), 'metal');
    this.add('w0', this.weitlaner(g, -1, .28), 'metal'); this.add('w1', this.weitlaner(d, 1, .30), 'metal');
    this.lazy = { ak: () => this.#pop('ak'), bk: () => this.#pop('bk') };
  }
  d0Out(k) { const p = this.D(.2, 0, -this.d0.L + .8 + (5.4 - k) * .9 - 1.2); p.y = 2.5; return p.setZ(this.d0.z - k * .4 + 1.6); }
  tieAt(n, c, r, k = 1) { const g = this.group(new THREE.Mesh(new THREE.TorusGeometry(r, .034, 6, 22), MAT.silk)), t = g.children[0]; t.position.copy(c); t.rotation.set(.5 * k, k < 1 ? 1.2 : -.5, 0); for (const s of [1, -1]) g.add(pipe([c.clone().add(V(0, r, 0)), c.clone().add(V(.14 * s, r + .12, .08)), c.clone().add(V(.28 * s, r + .02, .2))], .021, MAT.silk, 12, 5)); return this.add(n, g); }

  // arteria, vene, nervo e muscoli della finestra poplitea
  #pop(k) {
    const d = this.d0, s = this.vs[k], S = n => n + '_' + k, bk = k === 'bk', dir = (a, b) => { const p = this.D(...b).sub(this.D(...a)); return [p.x, 0, p.z]; }, B = (n, pts, rx, ry, m) => this.add(S(n), belt(pts.map(q => this.D(...q)), rx, ry, m));
    const w0 = (x, y, z) => { const [, v] = d.uv(x, z); return [ss(v, -2.6, -2.0), ss(-v, 2.0, 2.6), 0, 1]; }, fA = s.a, lu = lumen(fA, WALL), sl = this.slit(d, s.uf, 0, 1.0, .19, s.yA + .02);
    this.part(S('pA'), fA, .075, this.artM, w0, d); this.part(S('pO'), shell(fA, WALL, sl), .075, this.artM, (x, y, z) => { const L = lu(x, y, z), [a, b] = w0(x, y, z); return [a * (1 - L), b * (1 - L), L, lerp(1, .72, L)]; }, d); s.v.forEach((f, i) => this.part(S('pV' + i), f, .09, this.venM, () => [.05, .05, 0, 1], d));
    this.add(S('tn'), pipe(s.q.n.map(q => this.D(...q)), .17, this.nerve, 70, 10));
    if (bk) {
      const bone = this.nerve;
      B('tib', [[-2.5, -1.2, -6.6], [-2.42, -.95, -2.5], [-2.38, -.95, 2], [-2.4, -1.2, 6.4]], .85, .9, bone); B('gas', [[2.4, -2.2, -6.4], [2.75, -1.55, -2.8], [2.8, -1.4, .6], [2.6, -1.65, 3.6], [2.2, -2.3, 6.8]], 1.05, 1.0, this.flesh(dir([2.6, 0, -6.4], [2.4, 0, 6.8]))); B('sol', [[-2.6, -1.9, 2.9], [-1.0, -1.95, 3.7], [.8, -2.0, 4.2], [2.4, -2.1, 5]], .55, .22, this.flesh(dir([-2.6, 0, 2.9], [2.4, 0, 5]))); B('pes', [[-2.6, -.75, -2.5], [-1.0, -.95, -3.5], [1.0, -1.15, -4.3], [2.8, -1.5, -5.2]], .20, .11, this.nerve); B('pes2', [[-2.6, -.8, -3.1], [-1.0, -1.05, -4.0], [1.0, -1.3, -4.8]], .15, .09, this.nerve);
    } else {
      B('vm', [[-1.9, -2.2, -6.8], [-2.35, -1.55, -3], [-2.42, -1.4, .4], [-2.2, -1.65, 3.6], [-1.8, -2.3, 6.6]], 1.05, .95, this.flesh(dir([-2.0, 0, -6.8], [-2.9, 0, 6.6]))); B('sat', [[2.1, -2.2, -6.8], [2.55, -1.55, -3], [2.68, -1.4, .4], [2.55, -1.6, 3.6], [2.2, -2.3, 6.6]], .90, .72, this.flesh(dir([2.2, 0, -6.8], [2.5, 0, 6.6]))); B('amt', [[-1.7, -1.7, -5.8], [-1.75, -1.55, -2.5], [-1.85, -1.7, 1.2], [-1.9, -2.1, 4.6]], .13, .12, this.nerve); B('gra', [[2.0, -2.2, -5], [2.05, -1.95, -1], [2.0, -2.1, 3.6]], .15, .13, this.nerve);
    }
    // lacci: rosso sull'arteria, blu sulla vena
    const at = (vv, c = 0) => { const Q = c ? s.q.v[0] : s.q.a; let i = 0; while (i < Q.length - 2 && vv > Q[i + 1][2]) i++; const t = clamp((vv - Q[i][2]) / (Q[i + 1][2] - Q[i][2]), 0, 1); return this.D(lerp(Q[i][0], Q[i + 1][0], t), lerp(Q[i][1], Q[i + 1][1], t), vv); }, axV = this.D(0, 0, 1).sub(this.D(0, 0, 0)); s.at = at;
    this.add(S('lA0'), this.loop(d, at(-2.85), axV, s.rA, RED, -1, -.2), 'metal'); this.add(S('lA1'), this.loop(d, at(2.75), axV, s.rA, RED, -1, .3), 'metal'); this.add(S('lV'), this.loop(d, at(-1.6, 1), axV, .35, BLU, 1, 0), 'metal');
    s.c = [at(-1.95), at(1.95)]; s.c.forEach((c, i) => this.add(S('cP' + i), this.bulldog(c, Math.atan2(d.sn, d.cs) + (i ? -.12 : .12), 1.15), 'metal'));
    // innesto lato popliteo: esce dal tunnel, capo libero e poi cappuccio (tallone in alto, punta in basso)
    const yT = topY(fA, d.X(s.uf(0), 0), d.Z(s.uf(0), 0)), u = s.uf, up = [[u(-3) + .35, yT - 1.5, -6.3, .25], [u(-3) + .30, yT - .3, -4.6, .25], [u(-2) + .22, yT + .75, -3.0, .25]], hood = [...up, [u(-1.4) + .08, yT + .72, -1.7, .255], [u(-.6), yT + .42, -.6, .275], [u(.1), yT + .20, .1, .275], [u(.6), yT + .04, .62, .22], [u(1.1), yT - .08, 1.12, .11]], fr = [...up, [u(-1.4) + .3, yT + 1.35, -1.5, .25], [u(0) + .65, yT + 1.95, .2, .245], [u(1) + 1.15, yT + 2.2, 1.6, .24]], fH = this.T(d, hood), fF = this.T(d, fr), w = () => [1, 0, 0, 1]; s.fH = fH;
    this.part(S('gH'), fH, .075, this.grM, w, d, 'solid', 1.3); this.part(S('gF'), fF, .08, this.grM, w, d, 'solid', 1.3); const pl = q => new THREE.CatmullRomCurve3(q.map(p => this.D(p[0], p[1], p[2]))).getPoints(36);
    this.add(S('iH'), this.inkL(pl(hood).slice(9, 28), fH), 'none'); this.add(S('iF'), this.inkL(pl(fr).slice(8), fF), 'none');
    // riga che gira attorno all'innesto: e' torto
    { const c = new THREE.CatmullRomCurve3(hood.map(p => this.D(p[0], p[1], p[2]))), P = []; for (let i = 0; i <= 90; i++) { const t = lerp(.2, .72, i / 90), p = c.getPoint(t), T = c.getTangent(t), a = V(0, 1, 0).cross(T).normalize(), b = V(0, 0, 0).crossVectors(T, a), h = i / 90 * 20; P.push(p.addScaledVector(a, Math.sin(h) * .272).addScaledVector(b, Math.cos(h) * .272)); } this.add(S('iT'), pipe(P, .034, this.ink, 240, 5), 'none'); }
    s.rim = { p: this.D(u(0), yT, 0), pts: this.oval(fA, d, u, 0, 1.08, .25, -1), id: 'an_dist', on: () => true, flow: D => D('un_pop') || D('unclamp') }; s.bleedP = this.D(bk ? .36 : .74, 0, .95); s.bleedP.y = topY(s.v[0], s.bleedP.x, s.bleedP.z) + .03;
    this.add(S('vr'), this.group(...[-.16, .02, .2].map(q => { const c = s.bleedP.clone().add(V(0, 0, q)); return pipe([c.clone().add(V(-.13, -.03, -.05)), c.clone().add(V(0, .04, 0)), c.clone().add(V(.13, -.03, .05))], .022, MAT.prolene, 10, 6); })));
  }
  setVariant() {
    const v = this.variant, L = LEG_CAMS, z = this.d0.z, a = this.k[0].z - 2, b = this.k[1].z + 2, fit = (k, z0, z1, x) => { const h = Math.max(42, (z1 - z0) * 1.95), m = (z0 + z1) / 2; L[k][0] = [x, h, m + h * .13]; L[k][1] = [x, 0, m]; };
    L.pop_skin[0][2] = z + 7.6; L.pop_skin[1][2] = z - .1; for (const k of ['ak_pop', 'bk_pop']) { L[k][0][2] = z + 5.2; L[k][1][2] = z - .1; } fit('gsv', Math.min(a, -8), b, 1.6); fit('tunnel', this.g0.z + 2, z - 1, .8); fit('leg', this.g0.z - 4, z + 4, .3);
    this.lazyO?.(); this.lazyG?.(); this.lazyO = this.lazyG = null; if (this.lazy[v]) { this.lazy[v](); delete this.lazy[v]; } for (const k in this.vs) this.vs[k].sh.off = k !== v; this.rims.dist = this.vs[v].rim; this.dirty = 1; this.g.updateMatrixWorld(true);
  }

  targets(k) {
    const s = this.vs[this.variant], g = this.g0, d = this.d0, S = (c, u, v) => { const x = c.X(u, v), z = c.Z(u, v); return V(x, this.skinH(x, z) - .1, z); };
    switch (k) {
      case 'retrG': return [S(g, 0, -g.L * .28)];
      case 'retrD': return [S(d, 0, d.L * .30)];
      case 'retrOff': return [S(g, 1.6, -2.4), S(d, 1.4, 2.6)].map(p => p.setY(p.y + .4));
      case 'nervF': return [this.G(-1.6, -1.70, -1.2), this.G(1.18, -1.55, -1.4)];
      case 'loopF': return [this.top(this.fA, g, -.10, -3.75), this.top(this.fA, g, .40, 2.95), this.top(this.fA, g, -.80, 2.35)];
      case 'skip': return this.k.map(c => { const p = V(c.x, 0, c.z); p.y = this.skinH(p.x, p.z) + .02; return p; });
      case 'rami': return this.brP.map(p => p.clone().add(V(0, .06, 0)));
      case 'nervP': return [this.D(...s.q.n[2]).add(V(0, .2, 0))];
      case 'venaP': return [this.top(s.v[0], d, s.q.v[0][2][0], -.9)];
      case 'loopP': return [this.top(s.a, d, s.uf(-2.85), -2.85), this.top(s.a, d, s.uf(2.75), 2.75)];
      case 'clampF': return [this.top(this.fA, g, -.62, 1.62), this.top(this.fA, g, .30, 2.0), this.top(this.fA, g, -.06, -2.75)];
      case 'unclampF': return [this.top(this.fA, g, -.06, -2.75), this.top(this.fA, g, -.62, 1.62), this.top(this.fA, g, .30, 2.0)];
      case 'doppler': return [this.top(s.fH, d, s.uf(-2) + .22, -2.6), this.top(s.a, d, s.uf(2.3), 2.3)];
      case 'clampCfa': return [this.top(this.fA, g, -.06, -2.75)];
      case 'clampP': return s.c.map(c => c.clone().add(V(0, s.rA + .04, 0)));
      case 'stabF': return [this.top(this.fA, g, 0, -.95)];
      case 'flushP': return [this.top(s.a, d, s.uf(1.9), 1.9), this.top(s.fH, d, s.uf(-1.4) + .1, -1.7)];
      case 'valve': return [this.valP.clone()];
      case 'ramo': return [this.ramP.clone()];
      case 'twist': return [this.top(s.fH, d, s.uf(-2) + .22, -2.9)];
      case 'popV': return [s.bleedP.clone()];
      case 'leakF': return [this.leakP.clone()];
      case 'bleed': return [this.at0(g, 1.9, -2.2), this.at0(g, -2.0, 1.2), this.at0(d, 1.9, 1.8), this.at0(d, -1.8, -1.6)];
    } return [];
  }
  at0(c, u, v) { const x = c.X(u, v), z = c.Z(u, v); return V(x, this.height(x, z) + .05, z); }
  line(c, dy, a = -.97, b = .971) { const out = []; for (let v = a; v <= b; v += .045) { const x = c.X(0, v * c.L), z = c.Z(0, v * c.L); out.push(V(x, this.skinY(x, z) + dy + .03, z)); } return out; }
  shp(s, a = -.8, b = .801) { const out = [], c = s.cut; for (let t = a; t <= b; t += .05) { const u = s.u0(t * c.L); out.push(V(c.X(u, t * c.L), this.sheathY(s, u, t) + .04, c.Z(u, t * c.L))); } return out; }
  path(k, id) {
    const s = this.vs[this.variant], g = this.g0, d = this.d0;
    switch (k) {
      case 'groin': case 'closing': return this.line(g, id === 'fascia' ? -.4 : id === 'strato' ? -.25 : 0);
      case 'distal': case 'closeD': return this.line(d, id === 'fascia_d' ? -.4 : 0);
      case 'femsheath': return this.shp(this.shG);
      case 'popsheath': return this.shp(s.sh, -.72, .721);
      case 'gsv': { const c = this.fS.curve, out = []; for (let i = 3; i <= 40; i++) { const p = c.getPoint(i / 44); p.y = Math.max(topY(this.fS, p.x, p.z, 3), this.height(p.x, p.z)) + .05; out.push(p); } return out; }
      case 'vein': return this.vLine.map(p => p.clone());
      case 'tunnel': case 'pull': { const out = []; for (let i = 0; i <= 26; i++) { const p = this.tunP(k === 'pull' ? 1 - i / 26 : i / 26); p.y = this.skinY(p.x, p.z) + .1; out.push(p); } return out; }
      case 'femart': { const out = []; for (let v = -1.9; v <= .02; v += .16) out.push(this.top(this.fA, g, this.ufG(v), v, .04)); return out; }
      case 'popart': { const out = []; for (let v = -.95; v <= .96; v += .15) out.push(this.top(s.a, d, s.uf(v), v, .04)); return out; }
    } return [];
  }

  sync(st, D, part, tr) {
    const S = (k, v) => this.show(k, v), g = this.g0, d = this.d0, o = this.variant, bk = o === 'bk', s = this.vs[o], n = id => (st.bites[id]?.length || 0) > 0 || D(id), cr = k => st.crises?.[k] === 'active', off = D('retr_off');
    this.cutState(g, D, tr, 'cute', D('retr_g') && !part('retr_off', 0), 'pelle'); this.cutState(d, D, tr, 'cute_d', D('retr_d') && !part('retr_off', 1), 'pelle_d'); g.cau = D('fascia'); d.cau = D('fascia_d'); this.k.forEach((c, i) => { const on = part('skip', i), f = on ? 1.35 : -1.3, cl = D('pelle_d') ? 1.35 : -1.4; if (f !== c.front || cl !== c.close) { c.front = f; c.close = cl; this.dirty = 1; } c.ts = on ? 1 : 0; c.tb = on && !D('pelle_d') ? 1 : 0; c.cau = 1; });
    this.sheathState(this.shG, D, tr, 'guaina'); this.sheathState(s.sh, D, tr, 'guaina_p');
    const ig = D('retr_g') && !part('retr_off', 0), id = D('retr_d') && !part('retr_off', 1); for (const k of ['fv', 'fn', 'fn2', 'fn3', 'sar', 'addl', 'ing']) S(k, ig); S('w0', ig); S('w1', id);
    S('gsv', (ig || part('skip', 0)) && !D('gsv')); S('sfjT', ig && D('gsv')); const sew = n('an_prox'); S('fA', ig && !D('art_f')); S('fO', ig && D('art_f'));
    S('lCfa', part('lacci_f', 0) && ig && !D('emostasi')); S('lSfa', part('lacci_f', 1) && ig && !D('emostasi')); S('lPfa', part('lacci_f', 2) && ig && !D('emostasi'));
    const c = { cPfa: part('clamp_f', 0) && !part('unclamp', 1), cSfa: part('clamp_f', 1) && !part('unclamp', 2), cCfa: part('clamp_f', 2) && !part('unclamp', 0) || cr('fp_anast_leak') && D('cr_fp_clamp') && !D('cr_fp_fix') }; for (const k in c) S(k, c[k]); this.pin(0, this.cl.cfa, c.cCfa); this.pin(1, this.cl.sfa, c.cSfa); this.pin(2, this.cl.pfa, c.cPfa);
    // condotto
    S('vein', D('gsv') && !sew); S('vInk', D('marca') && !sew); for (let i = 0; i < 3; i++) S('br' + i, part('rami', i) && !sew); this.gauze[0].visible = D('gsv') && !D('pull'); this.gauze[1].visible = D('fascia');
    const thr = D('pull'); S('gFree', sew && !thr && ig); S('iFree', sew && !thr && D('marca')); S('gIn', thr && ig); S('iIn', thr && ig && D('marca')); S('tun', D('tunnel') && !D('eparina'));
    for (const k in this.vs) { const on = k === o && id, q = this.vs[k]; if (!q.rim) continue; const X = (nm, v) => S(nm + '_' + k, on && v); for (const m of ['tn', 'tib', 'gas', 'sol', 'pes', 'pes2', 'vm', 'sat', 'amt', 'gra', 'pV0', 'pV1']) X(m, true); X('pA', !D('art_p')); X('pO', D('art_p')); X('lA0', part('lacci_p', 0) && !D('emostasi')); X('lA1', part('lacci_p', 1) && !D('emostasi')); X('lV', D('lacci_p') && !D('emostasi')); const dn = n('an_dist'); X('gF', thr && !dn); X('iF', thr && !dn && D('marca')); X('gH', dn); const tw = cr('fp_twist') && !D('cr_twist'); X('iH', dn && D('marca') && !tw); X('iT', dn && tw); for (let i = 0; i < 2; i++) X('cP' + i, part('clamp_p', i) && !part('un_pop', i)); X('vr', D('cr_pv_fix')); }
    this.pin(3, s.c?.[0] || V(0, -90, 0), part('clamp_p', 0) && !part('un_pop', 0)); this.pin(4, s.c?.[1] || V(0, -90, 0), part('clamp_p', 1) && !part('un_pop', 1)); S('resc', D('cr_fp_fix') && ig);
    this.su.uMap.value.set(1.55, -6.1, 3.1, this.k[1].z + 3.2); this.tg.map = D('cute') && !D('skip') || !st.done.cute ? 1 : D('skip') && !D('pelle_d') ? .5 : 0;
    this.pulB = part('clamp_f', 2) && !part('unclamp', 0) ? 0 : 1; this.pulA = 1; this.flowG = D('unclamp') && !cr('fp_anast_leak') ? 1 : cr('fp_anast_leak') && !D('cr_fp_clamp') ? 1 : 0; this.twK = cr('fp_twist') || cr('fp_valve') ? .35 : 1;
    const t = D('tunnel') ? 0 : st.tr.tunnel || 0, t2 = D('pull') ? 0 : st.tr.pull || 0, on = t > 0 || t2 > 0 ? 1 : 0, tt = t > 0 ? t : 1 - t2; if (on !== this.bp.on || on && Math.abs(tt - this.bp.t) > .012) { this.bp.on = on; this.bp.t = tt; this.dirty = 1; }
    const cuts = [['art_f', 'femart', ig && !D('art_f')], ['art_p', 'popart', id && !D('art_p')]]; for (const [i, k, ok] of cuts) { const f = tr(i), v = ok && f > 0, nm = 'ln_' + i + (i === 'art_p' ? o : ''); if (v && !this.o[nm]) this.add(nm, pipe(this.path(k), .045, this.cutMat ??= new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.10, .004, .004), roughness: .25, clearcoat: 1 }), 60, 6), 'none'); const m = this.o[nm]; if (m) { m.visible = v; m.geometry.setDrawRange(0, Math.floor(60 * f) * 36); } } void bk; void off;
  }
  anim(dt, t, beat) { this.su.uMapOn.value = this.v.map || 0; const k = this.flowG || 0; this.pulG.set(beat.sys * .055 * k * (this.twK ?? 1), 0); const c = this.grM; void c; }
}
