// Emitorace sinistro di un neonato, decubito laterale destro: toracotomia nel quarto spazio, arco aortico, coartazione, dotto, vago e ricorrente.
// Testa in alto (-z), anteriore = -x, posteriore = +x. Tutto e' ingrandito 1.78 volte: misure di BABY (0-3 mesi) portate a un neonato (lunghezza 48.9 cm invece di 55.1), poi raddoppiate.
import * as THREE from 'three';
import { MAT, pipe } from '../tools.js';
import { tissue } from '../tissue.js';
import { tube, tree, topY } from '../iso.js';
import { Region, Cut, V, COL, belt, shell, lumen } from './base.js';
import { limb, egg, trunk, head, BABY, rad } from '../body.js';
const { clamp, lerp, smoothstep: ss } = THREE.MathUtils;

export const CHESTPED_CAMS = {
  coa_skin: [[.4, 38, 10], [.4, 1, .1]],
  coa_all: [[-1, 138, 48], [-1, -5, 6]],
  coa: [[.4, 21.5, 7.2], [.3, -2, -.3]],
  coa_iso: [[.5, 14.2, 4.6], [.4, -2.6, -.6]],
  coa_arch: [[-.1, 14.5, 3.0], [-.1, -2.5, -1.9]],
  coa_desc: [[1.1, 14.5, 7.6], [1.1, -2.7, 1.3]],
};
const WALL = .12, RED = 0xc4281c, BLU = 0x1d4fa8;
// percorso dell'aorta: arco, istmo, coartazione, discendente
const ARCH = [[-4.4, -3.9, -1.0, .62], [-2.5, -3.2, -2.25, .60], [-.8, -2.9, -2.5, .55], [.3, -2.8, -2.1, .44]];
const DESC = [[1.12, -2.75, .15, .52], [1.2, -2.85, 1.2, .66], [1.25, -3.0, 3.6, .68], [1.2, -3.7, 6.2, .66]];

export class ChestPed extends Region {
  setup() {
    this.B = [-9.5, 9.5, -9.5, 9.5]; this.win = [-7.2, 7.4, -6.8, 6.6]; this.fall = .30;
    this.pads = [[-9.6, 4.4, 4.6, 4.0, .4, 2.3], [9.8, -3.6, 4.2, 4.8, -.3, 5.1]];
    this.c = new Cut({ x: .35, z: -.35, dir: [.975, -.22], L: 5.3, W: 3.9, floor: -3.55, dip: .35, fat: .75, gape: .5, side: [3.1, 3.0], mark: 1 }); this.cuts = [this.c];
    // la pleura mediastinica ha un suo riferimento, lungo l'aorta discendente: segue l'apertura della ferita
    const w = this.w = new Cut({ x: .85, z: -.05, dir: [0, 1], L: 3.55, W: 1.75, floor: -3.6, dip: .3 }), c = this.c; Object.defineProperties(w, { b: { get: () => c.b }, s: { get: () => c.s }, front: { value: 1.4 } });
    this.rate = { lung: 1.5 };
  }
  // torace del neonato: un cilindro stretto, coste appena accennate, scapola in alto a destra
  skin0(x, z) { const r = Math.abs(x - .3); return 1.35 - .030 * r * r - .0007 * r ** 4 - .012 * Math.min(0, z) ** 2 - .003 * z * z + this.rilievi(x, z); }
  // coste appena accennate e scapola, uguali dentro e fuori dal campo
  rilievi(x, z) { return .10 * Math.cos((z + x * .22) * 2.1) * ss(12 - Math.hypot(x * 1.2, z - 1), 0, 6) + .45 * Math.exp(-(((x - 4.6) / 2) ** 2) - ((z + 4.6) / 2.2) ** 2); }
  // il neonato intero sul fianco destro: braccio sinistro in avanti e in alto (Berset 2020), gambe flesse sotto i teli
  anatomy() {
    const q = 2 * .89, A = Object.fromEntries(Object.entries(BABY).map(([k, v]) => [k, v * q])), M = .3, y1 = 1.4, y0 = y1 - A.chestB, h = A.chestD / 2, B = [[0, 1, 0], [-1, 0, 0], [0, 0, -1]], zv = -34, zr = zv + A.crownRump, s = A.headL / 19.2, H = head([-2.5, y0 + A.headB / 2 + 1, zv + 10.8 * s], B, s, 1);
    const ra = rad(A.armC), rf = rad(A.forearmC), rt = rad(A.thigh), rc = rad(A.calf), rk = rad(A.ankle), rn = rad(A.neck), ym = (y0 + y1) / 2;
    const chest = trunk(M, [[-11, -4.5, -14, 4.6], [-8, -.6, y0 + 1, 6.4], [-3, 1.15, y0, h - .2], [1, y1, y0, h], [8, 1.1, y0, h], [15, y0 + A.waistB + 1.2, y0 + 1, h + .2], [22, y0 + A.waistB + 1.2, y0 + 1, h - .4], [zr - 4.5, y0 + A.hipB, y0, A.buttockD / 2 + .3], [zr, y0 + A.hipB - 3, y0 + 3, A.buttockD / 2 - 1.4]], 3);
    const arm = limb([[-.4, -2.2, -8.2, ra + .9], [-7, -2.6, -15, ra], [-13.4, -4, -21.4, rf - .1]], 2.5), fore = limb([[-13.4, -4, -21.4, rf], [-18.6, -7, -33, rk * .8], [-21, -8.5, -44, rk * .9]], 1.5);
    return {
      parts: [chest, limb([[-1.2, ym, zv + 20, rn], [0, ym, -7, rn + .3]], 3), arm], y0, table: [0, 31, -56, 62], lift: .5, sag: .045, it: 130, shade: 1.1, band: .42, relief: (x, z) => this.rilievi(x, z), win: [[-6.6, -6.0], [7.0, -7.4], [7.4, 13.5], [-6.9, 12.5]],
      core: (x, z) => { const [u, v] = this.c.uv(x, z); return 1.2 - Math.hypot(u / 5.2, v / 6.6); },
      over: [...H, fore, limb([[-2, y0 + 5, -8, ra], [-15, y0 + 3.4, -13, rf], [-26, y0 + 3, -26, rk]], 2), limb([[1.6, y0 + A.hipB - rt - .5, zr - 5, rt + 1.6], [-8, y0 + 12.5, zr - 3, rt + .9], [-16.5, y0 + 11, zr + 1.5, rc + 1.2], [-11, y0 + 10, zr + 12, rc + .9], [-6, y0 + 9, zr + 22, rk], [-13, y0 + 8, zr + 25, 2.6]], 3), limb([[2, y0 + rt + .5, zr - 5, rt + .6], [-14, y0 + 5, zr + 10, rc + .4], [1, y0 + 4, zr + 28, rk], [-6, y0 + 3.4, zr + 32, 2.6]], 3)],
    };
  }
  T(p, ...a) { return tube(p, ...a); }
  top(f, x, z, dy = .05) { return V(x, topY(f, x, z) + dy, z); }

  build() {
    const arch = this.T(ARCH), desc = this.T(DESC), coa = this.T([[.3, -2.8, -2.1, .44], [.86, -2.75, -1.2, .34], [1.03, -2.75, -.55, .20], [1.12, -2.75, .15, .52]]);
    const lcc = this.T([[-1.3, -2.85, -2.6, .30], [-1.5, -3.0, -4.4, .28], [-1.6, -3.6, -6.6, .28]]), lsa = this.fL = this.T([[.12, -2.7, -2.3, .32], [.35, -2.6, -3.4, .30], [.7, -2.9, -4.9, .28], [1.0, -3.6, -6.6, .28]]), ic = [[1.7, 1.1], [2.9, 1.3]].map(([z, l]) => this.T([[1.3, -3.0, z, .14], [1.3 + l, -3.35, z - .25, .10], [3.6, -3.4, z - .5, .09]]));
    const all = this.fA = tree([arch, coa, desc, lcc, lsa, ...ic], .22), A = this.vessel(COL.art);
    // polso: a monte della coartazione ampio, a valle debole
    const eA = z => [ss(z, -.4, .4), ss(-z, -.4, .4)], wO = (x, y, z) => { const [a, b] = eA(z); return [a, b, 0, 1]; }, wIn = f => (x, y, z) => { const L = lumen(f, WALL)(x, y, z), [a, b] = eA(z); return [a * (1 - L), b * (1 - L), L, lerp(1, .72, L)]; };
    const M = (n, f, w = wO, box = all.box) => this.add(n, this.iso(f, .078, A, w, box));
    M('ao', all);
    // arteria polmonare e dotto di Botallo
    const pa = this.T([[-4.6, -4.0, 2.6, .8], [-3.4, -3.6, 1.4, .75], [-2.1, -3.35, .6, .62], [-1.5, -3.3, .1, .4]]), P = this.vessel([[.30, .10, .13], [.56, .27, .28]]), wP = () => [.4, .4, 0, 1]; this.add('pa', this.iso(pa, .085, P, wP));
    const dq = [[-1.9, -3.2, .5, .42], [-.6, -2.85, .15, .33], [.85, -2.8, -.05, .30]], dot = this.fD = this.T(dq); this.add('dot', this.iso(dot, .075, P, wP)); this.dCut = V(-.12, 0, .05);
    this.add('dotA', this.iso(this.T([[-1.9, -3.2, .5, .42], [-.9, -2.95, .25, .33], [-.55, -2.86, .15, .16]]), .075, P, wP)); this.add('dotB', this.iso(this.T([[.32, -2.82, .02, .15], [.6, -2.8, -.02, .28], [.9, -2.8, -.05, .30]]), .075, P, wP));
    this.dT = [this.top(dot, -.52, .13, 0), this.top(dot, .26, .03, 0)]; this.dT.forEach((c, i) => this.add('tie' + i, this.tie(c, V(1, 0, -.08), .30)));

    // --- tecniche: i pezzi pesanti si costruiscono la prima volta che servono
    this.lazy = {
      eeea: () => {
        const n = V(.62, 0, .78), p0 = V(.42, -2.8, -1.78), pl = (x, y, z) => (x - p0.x) * n.x + (z - p0.z) * n.z, up = tree([arch, this.T([[.3, -2.8, -2.1, .44], [.86, -2.75, -1.2, .36]]), lcc, lsa], .22), notch = this.T([[-.75, -2.55, -1.95, .22], [-.1, -2.5, -1.85, .32], [.6, -2.6, -1.6, .4]]);
        M('aoP0', shell(up, WALL, (x, y, z) => -pl(x, y, z)), wIn(up)); M('aoP', shell(up, WALL, (x, y, z) => Math.min(-pl(x, y, z), notch(x, y, z))), wIn(up));
        const dn = tree([desc, ...ic], .2); this.add('aoD', this.iso(shell(dn, WALL, (x, y, z) => z - .62), .078, A, wIn(dn), dn.box));
        // coartazione asportata, appoggiata sul telo
        const sp = this.iso(this.T([[.78, -2.75, -1.35, .35], [1.03, -2.75, -.55, .20], [1.12, -2.75, .3, .52]]), .08, A, () => [0, 0, 0, 1]), g = this.add('pezzo', this.group(sp)), sx = 9.3, sz = 3.2; sp.position.set(-1, 2.75, .5); g.position.set(sx, this.ground(sx, sz) + .45, sz); g.rotation.set(0, .9, -.5);
        const fR = this.fR = tree([this.T([[-.8, -2.9, -2.5, .56], [-.12, -2.86, -2.32, .62], [.72, -2.8, -1.45, .68], [1.13, -2.84, -.3, .67], [1.22, -2.9, 1.2, .67], [1.25, -3.0, 3.6, .68], [1.2, -3.7, 6.2, .66]]), arch, lcc, lsa, ...ic], .22); M('aoR', fR);
        const C = V(.62, -2.8, -1.55), N = V(.70, 0, .71); this.rims.join = this.ring(fR, C, N, 'an_ao');
        const cuts = { cutD: this.arc(dn, V(1.17, -2.8, .62), V(0, 0, 1)), cutP: this.arc(up, p0, n) }; this.px = cuts; this.px.arcoCut = [-.75, -.5, -.25, 0, .2, .38].map(x => this.top(up, x, lerp(-2.12, -1.86, (x + .75) / 1.13), .03));
      },
      flap: () => {
        const S = this.sx = [[-2.55, .14], [-1.9, .46], [-1.2, .86], [-.55, 1.02], [.15, 1.12], [1.2, 1.2], [1.8, 1.21]], u0 = this.u0 = z => { let i = 0; while (i < S.length - 2 && z > S[i + 1][0]) i++; return lerp(S[i][1], S[i + 1][1], clamp((z - S[i][0]) / (S[i + 1][0] - S[i][0]), 0, 1)); }, z0 = -2.5, z1 = 1.55, zm = (z0 + z1) / 2, H = (z1 - z0) / 2, G = z => { const t = Math.abs((z - zm) / H); return t >= 1 ? 0 : .27 * Math.pow(1 - t ** 2.6, .6); };
        const soft = tree([arch, this.T([[.3, -2.8, -2.1, .46], [.86, -2.75, -1.2, .42], [1.03, -2.75, -.55, .40], [1.12, -2.75, .15, .54]]), desc, lcc, ...ic], .22); this.fS = soft;
        // succlavia legata e divisa: moncone distale, e tratto prossimale che diventa lembo
        const base = tree([arch, coa, desc, lcc, ...ic, this.T([[.12, -2.7, -2.3, .32], [.33, -2.6, -3.3, .30], [.44, -2.6, -3.75, .30]])], .22); M('aoB', base); this.fB = base; this.add('lsaD', this.iso(this.T([[.58, -2.78, -4.35, .18], [.7, -2.9, -4.75, .28], [1.0, -3.6, -6.6, .28]]), .078, A, () => [0, 0, 0, 1])); this.lT = this.top(lsa, .56, -4.25, 0); this.add('tieL', this.tie(this.lT, V(.25, 0, -1), .27));
        const slit = (x, y, z) => Math.max(Math.abs(x - u0(z)) - G(z), -2.78 - y, Math.abs(z - zm) - H); M('aoS', shell(soft, WALL, slit), wIn(soft)); this.px = { slit: Array.from({ length: 30 }, (_, i) => { const z = lerp(-3.55, z1, i / 29); return this.top(base, z < -2.5 ? lerp(.38, .14, (z + 3.55) / 1.05) : u0(z), z, .04); }), lsaCut: [-.26, -.13, 0, .13, .26].map(d => this.top(lsa, .47 + d, -3.92 + d * .2, .04)) };
        this.leaf(soft, u0, z0, z1, A); this.flapUp(A);
      },
    };

    // nervi: vago sull'arco, ricorrente che gira attorno al dotto
    const nv = (n, p, r) => this.add(n, pipe(p, r, this.nerve, 90, 10)); nv('vago', [[-.62, -3.0, -6.4], [-.58, -2.4, -4.4], [-.5, -2.18, -3.0], [-.46, -2.20, -2.3], [-.62, -2.36, -1.6], [-1.0, -2.75, -.5], [-1.3, -2.72, .8], [-1.5, -2.9, 2.6], [-1.3, -3.5, 5]], .10); nv('ricor', [[-.80, -2.52, -1.15], [-.66, -2.44, -.5], [-.62, -2.42, .1], [-.66, -2.62, .5], [-.62, -3.2, .52], [-.55, -3.35, -.2], [-.3, -3.4, -1.1]], .055);
    // dotto toracico: filo pallido dietro l'aorta
    const dm = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.86, .78, .62), roughness: .25, clearcoat: 1 }); this.add('tdu', pipe([[2.25, -3.45, 4.6], [2.12, -3.28, 2.6], [2.05, -3.2, 1.2], [1.9, -3.18, -.2], [1.55, -3.2, -1.7], [1.2, -3.3, -3.2]], .06, dm, 60, 8));
    this.chP = [V(2.06, -3.05, 1.0), V(2.10, -3.08, 2.15)]; this.chP.forEach((c, i) => this.add('tch' + i, this.tie(c, V(0, 0, 1), .09)));
    { const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.93, .89, .78), roughness: .08, clearcoat: 1, transparent: true, opacity: .93 }); for (const [x, z, r] of [[2.15, 1.6, .62], [2.6, 2.1, .5], [2.35, 1.0, .40], [2.7, 1.45, .36]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 26, 14), m); o.scale.y = .20; o.position.set(x, -3.12, z); g.add(o); } this.add('chilo', g, 'none'); }
    // polmone retratto in avanti, con la lamina che lo tiene
    { const f = tree([this.T([[-4.9, -2.2, -3.0, 1.0], [-4.3, -2.0, -.6, 1.55], [-4.1, -2.0, 1.6, 1.7], [-3.4, -2.3, 3.6, 1.2]]), this.T([[-3.7, -2.1, .2, 1.0], [-2.9, -2.5, 1.5, .8], [-2.7, -2.7, 2.7, .7]])], .5); this.lung = this.add('lung', this.group(this.iso(f, .16, tissue('arteria', { uCa: { value: new THREE.Color(.60, .25, .23) }, uCb: { value: new THREE.Color(.88, .52, .47) }, ...this.un }, { side: THREE.DoubleSide, ccr: .16, bump: 2.2 }), () => [0, 0, 0, 1])));
      const r = new THREE.BoxGeometry(5.6, .07, 1.5, 24, 1, 1), q = r.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), t = (x + 2.8) / 5.6; q.setY(i, q.getY(i) + 1.75 - 2.75 * t ** 3.4); } r.computeVertexNormals(); const b = this.group(new THREE.Mesh(r, MAT.fieldSteel)); b.position.set(-5.3, -.35, .9); b.rotation.y = .1; this.add('lama', b, 'metal'); }
    this.sheath = { cut: this.w, cover: [all, dot], u0: v => .22 + .05 * v - .10 * ss(-v, 1, 3) }; this.sheaths = [this.sheath];

    // lacci e clamp
    const L = (n, c, a, r, col, q, dv) => this.add(n, this.loop(this.c, V(...c), V(...a), r, col, q, dv), 'metal'); this.lp = { lsa: [.5, -4.0], lcc: [-1.42, -3.6], dsc: [1.24, 2.35] };
    L('lLsa', [.28, -2.63, -3.1], [.23, .1, -1.1], .31, RED, 1, .5); L('lLcc', [-1.38, -2.9, -3.3], [-.2, -.1, -1.8], .29, RED, 1, -.5); L('lDsc', [1.23, -2.93, 2.35], [.05, -.1, 2.4], .68, BLU, -1, .4);
    this.lp = { lsa: [.28, -3.1], lcc: [-1.38, -3.3], dsc: [1.23, 2.35] };
    this.cP = { eeea: V(-.62, -2.85, -2.45), flap: V(-.42, -2.85, -2.42) }; this.cD = V(1.24, -2.95, 3.0);
    this.add('clPe', this.clampBig(this.cP.eeea, V(-.36, .90, -.20), V(0, .2, 1), .56), 'metal'); this.add('clD', this.clampBig(this.cD, V(.34, .90, .22), V(0, .2, 1), .52), 'metal');
    // divaricatore costale: due lame sui margini, barra dentata posteriore
    { const g = new THREE.Group(), Mt = MAT.fieldSteel; this.bl = [1, -1].map(q => { const a = new THREE.Group(), bx = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), Mt); m.position.set(x, y, z); a.add(m); }; bx(3.0, 1.9, .12, 0, -.55, 0); bx(3.0, .13, .55, 0, .42, -.30 * q); a.add(pipe([[1.3, .45, -.35 * q], [3.2, .8, -.35 * q], [5.4, .75, -.30 * q], [6.4, .6, -.2 * q]], .17, Mt, 40, 10)); g.add(a); return [a, q]; }); const bar = new THREE.Mesh(new THREE.BoxGeometry(.36, .34, 9.6), Mt); g.add(bar); this.bar = bar; this.add('ret', g, 'metal'); }
    this.add('dren', pipe([V(2.4, -3.1, -1.5), V(2.7, -3.0, 1.6), V(2.6, -1.8, 3.9), V(2.3, .7, 5.4), V(2.4, 1.5, 6.6), V(3.4, .9, 9), V(6, -.8, 15)], .22, new THREE.MeshPhysicalMaterial({ color: 0xe6ebea, roughness: .25, clearcoat: .8, transparent: true, opacity: .82 }), 90, 10), 'metal');
    this.add('costa0', this.rib(-1.5)); this.add('costa1', this.rib(1.5));
    this.add('resc', new THREE.Group()); this.add('respt', new THREE.Group());
  }

  // legatura di seta: anello e due capi corti
  tie(c, axis, r) { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(r, .035, 6, 24), MAT.silk); t.position.copy(c).add(V(0, -r, 0)); t.quaternion.setFromUnitVectors(V(0, 0, 1), axis.clone().normalize()); g.add(t); for (const s of [1, -1]) g.add(pipe([c.clone().add(V(0, .03, 0)), c.clone().add(V(.12 * s, .14, .08)), c.clone().add(V(.26 * s, .05, .20))], .022, MAT.silk, 12, 5)); return g; }
  // punto pericostale che riavvicina le coste
  rib(v) { const c = this.c, P = (u, d) => { const x = c.X(u, v), z = c.Z(u, v); return V(x, this.skinY(x, z) + d, z); }; return pipe([P(-1.0, -.9), P(-.7, -.25), P(0, -.12), P(.7, -.25), P(1.0, -.9)], .05, MAT.silk, 30, 6); }
  // anello di sutura: sezione del vaso f col piano per C di normale N
  ring(f, C, N, id) {
    const e1 = V(0, 1, 0), e2 = V(0, 0, 0).crossVectors(N.clone().normalize(), e1).normalize(), pts = [], n = 28; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, d = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)); let r = .2; while (r < 1.0 && f(C.x + d.x * r, C.y + d.y * r, C.z + d.z * r) < 0) r += .015; pts.push(C.clone().addScaledVector(d, r)); }
    return { p: C.clone(), pts: [...pts.slice(n / 2), ...pts.slice(0, n / 2)], id, on: () => true, flow: D => D('un_p') };   // si parte dalla parete posteriore
  }
  arc(f, C, N) { const e2 = V(0, 0, 0).crossVectors(V(0, 1, 0), N.clone().normalize()).normalize(), out = []; for (let s = -.42; s <= .43; s += .07) { const p = C.clone().addScaledVector(e2, s); if (f(p.x, p.y, p.z) < .1) out.push(this.top(f, p.x, p.z, .04)); } return out; }
  // lembo di succlavia ribaltato sull'aorta aperta, con il suo giro di sutura
  leaf(f, u0, z0, z1, mat) {
    const NV = 56, NU = 12, P = [], I = [], W = [], E = [[], []], a = z0 + .1, b = z1 + .12, m = (a + b) / 2, H = (b - a) / 2; for (let i = 0; i <= NV; i++) { const z = lerp(a, b, i / NV), t = (z - m) / H, g = .36 * Math.pow(Math.max(0, 1 - Math.abs(t) ** (t < 0 ? 5 : 2.6)), .55); for (let j = 0; j <= NU; j++) { const s = j / NU * 2 - 1, x = u0(z) + s * g, y = Math.max(topY(f, x, z), -2.72) + .04 + .24 * (1 - s * s) * clamp(g * 3.4, 0, 1); P.push(x, y, z); W.push(.5, .5, 0, 1); if (!j || j === NU) E[j ? 1 : 0].push(V(x, y, z)); if (i < NV && j < NU) { const q = i * (NU + 1) + j; I.push(q, q + NU + 1, q + 1, q + 1, q + NU + 1, q + NU + 2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('_w', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); g.computeVertexNormals(); this.add('leaf', new THREE.Mesh(g, mat));
    // dalla punta del lembo, sull'aorta sana: lato posteriore verso l'alto, poi ritorno sull'anteriore
    this.rims.leaf = { p: V(u0(m), -2.3, m), pts: [...E[1].slice().reverse().filter((_, i) => i % 2 === 0), ...E[0].filter((_, i) => i % 2 === 0)], id: 'an_fl', on: () => true, flow: D => D('un_p') };
  }
  // lembo ancora sollevato: la succlavia aperta come una linguetta
  flapUp(mat) { const NV = 24, NU = 10, P = [], I = [], W = []; for (let i = 0; i <= NV; i++) { const t = i / NV, z = lerp(-2.35, -4.0, t), x = lerp(.16, .5, t), y = -2.55 + .75 * Math.sin(t * 1.7), g = .36 * Math.pow(1 - t ** 5, .5); for (let j = 0; j <= NU; j++) { const s = j / NU * 2 - 1; P.push(x + s * g, y + .16 * s * s, z); W.push(0, 0, 1, 1); if (i < NV && j < NU) { const q = i * (NU + 1) + j; I.push(q, q + 1, q + NU + 1, q + 1, q + NU + 2, q + NU + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('_w', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); g.computeVertexNormals(); this.add('flapUp', new THREE.Mesh(g, mat)); }

  setVariant(v) {
    if (this.lazy[v]) { this.lazy[v](); delete this.lazy[v]; if (v === 'eeea') this.pxE = this.px; else this.pxF = this.px; } this.variant = v; this.px = v === 'eeea' ? this.pxE : this.pxF;
    const R = this.rims[v === 'eeea' ? 'join' : 'leaf'].pts; this.lk = (v === 'eeea' ? R.reduce((a, b) => b.y + b.x * .2 > a.y + a.x * .2 ? b : a) : R[10]).clone().add(V(0, .05, 0)); this.gr = v === 'eeea' ? this.top(this.fR, .22, -1.62, .06) : R[2].clone().add(V(0, .06, 0));
    const st = (g, c) => { g.clear(); for (const d of [-.09, .09]) g.add(pipe([c.clone().add(V(-.15, -.06, d)), c.clone().add(V(0, .06, d)), c.clone().add(V(.15, -.06, d))], .024, MAT.prolene, 10, 6)); }; st(this.o.resc, this.lk); st(this.o.respt, this.gr);
    this.g.updateMatrixWorld(true);
  }

  targets(k) {
    const T = (x, z, d) => this.top(this.fA, x, z, d), P = p => p.clone();
    switch (k) {
      case 'retr': { const p = this.c, x = p.X(0, 0), z = p.Z(0, 0); return [V(x, this.skinY(x, z), z)]; }
      case 'lung': return [V(-.9, -1.1, .9)];
      case 'vago': return [V(-.48, -2.05, -2.55), V(-.63, -2.33, .05)];
      case 'loops': return [T(...this.lp.lsa), T(...this.lp.lcc), T(...this.lp.dsc)];
      case 'dotto': return this.dT.map(p => p.clone().add(V(0, .06, 0)));
      case 'chilo': return this.chP.map(P);
      case 'clampP': return [this.top(this.fA, this.cP[this.variant].x, this.cP[this.variant].z)];
      case 'clampD': return [T(this.cD.x, this.cD.z)];
      case 'clamps': return [this.top(this.fA, this.cP[this.variant].x, this.cP[this.variant].z), T(this.cD.x, this.cD.z)];
      case 'lsaTie': return [this.lT.clone().add(V(0, .06, 0))];
      case 'accosta': return [V(1.17, -2.05, .75)];
      case 'flapTip': return [V(.5, -1.75, -3.8)];
      case 'flush': return [this.variant === 'eeea' ? this.lk.clone() : this.rims.leaf.pts[4].clone()];
      case 'leakC': return [P(this.lk)];
      case 'angolo': return [P(this.gr)];
      case 'doppler': return [T(-.75, -2.5), this.top(this.variant === 'eeea' ? this.fR : this.fS, 1.2, 1.6)];
      case 'bleed': return [[3.0, -1.9], [-2.3, 2.2], [3.2, .9]].map(([x, z]) => V(x, this.height(x, z) + .05, z));
      case 'dren': return [V(2.65, -1.9, 3.4)];
      case 'coste': return [-1.5, 1.5].map(v => { const x = this.c.X(0, v), z = this.c.Z(0, v); return V(x, this.skinY(x, z) - .2, z); });
    } return [];
  }
  path(k, id) {
    const out = [], c = this.c; if (k === 'cut') { const dy = id === 'muscoli' ? -.4 : id === 'muscoli_c' ? -.2 : 0; for (let v = -.96; v <= .961; v += .04) { const x = c.X(0, v * c.L), z = c.Z(0, v * c.L); out.push(V(x, this.skinY(x, z) + dy + .03, z)); } return out; }
    if (k === 'pleura') { const w = this.w; for (let t = .78; t >= -.781; t -= .045) { const u = this.sheath.u0(t * w.L); out.push(V(w.X(u, t * w.L), this.sheathY(this.sheath, u, t) + .04, w.Z(u, t * w.L))); } return out; }
    if (k === 'dottoCut') return [-.26, -.13, 0, .13, .26].map(d => this.top(this.fD, -.13 + d * .1, .08 + d, .04));
    return this.px?.[k] || out;
  }

  sync(st, D, part, tr) {
    const e = this.variant === 'eeea', S = (k, v) => this.show(k, v), n = k => D(k) || (st.bites[k]?.length || 0) > 0; this.cutState(this.c, D, tr, 'cute', D('retr'), 'pelle'); this.c.cau = D('muscoli');
    const inr = D('retr'), shut = part('coste', 1); if (shut) this.c.tb = tr('muscoli_c') > 0 || D('muscoli_c') ? 0 : .12; this.sheathState(this.sheath, D, tr, 'pleura'); if (D('pleura_c')) this.sheath.tm = .06; else if (tr('pleura_c') > 0) this.sheath.tm = lerp(1, .06, tr('pleura_c'));
    const cutD = D('taglio_d'), cutP = D('taglio_p'), sewE = n('an_ao'), lsaT = D('lsa_t'), op = D('apri'), dt = D('dotto_t');
    S('ao', inr && (e ? !cutP : !lsaT)); S('pa', inr); S('dot', inr && !dt); S('dotA', inr && dt); S('dotB', inr && dt && !(e && cutP)); S('tie0', part('dotto', 0)); S('tie1', part('dotto', 1) && !(e && cutP));
    S('aoP0', e && cutP && !D('arco') && !sewE); S('aoP', e && D('arco') && !sewE); S('aoD', e && cutP && !sewE); S('pezzo', e && cutP); S('aoR', e && sewE);
    S('aoB', !e && lsaT && !op); S('lsaD', !e && lsaT); S('tieL', !e && D('lsa_l')); S('aoS', !e && op); S('flapUp', !e && op && !D('gira')); S('leaf', !e && D('gira'));
    this.tg.acc = D('accosta') ? 1 : 0;
    for (const k of ['vago', 'ricor', 'tdu', 'lung']) S(k, inr); this.tg.lung = D('polmone') && !D('gonfia') ? 1 : 0; S('lama', D('polmone') && !D('gonfia')); S('ret', inr && !shut);
    S('lLsa', part('lacci', 0) && (e || !D('lsa_l')) && !D('emostasi')); S('lLcc', part('lacci', 1) && !D('emostasi')); S('lDsc', part('lacci', 2) && !D('emostasi'));
    const re = i => part('cr_gr_clamp', i) && !D('cr_gr_un'), p = D('clamp_p') && !D('un_p') || re(0), d = D('clamp_d') && !D('un_d') || re(1); S('clPe', p); S('clD', d); this.pin(0, this.cP[this.variant || 'eeea'], p); this.pin(1, this.cD, d); this.pulB = p ? .9 : 1; this.pulA = d || p ? 0 : D('un_p') ? .9 : .28;
    S('chilo', st.crises?.coa_chyle === 'active'); for (let i = 0; i < 2; i++) S('tch' + i, part('cr_chyle', i)); S('resc', D('cr_co_fix')); S('respt', D('cr_gr_fix'));
    S('dren', D('drenaggio')); for (let i = 0; i < 2; i++) S('costa' + i, part('coste', i) && !D('muscoli_c')); for (const g of this.gauze) g.visible = D('muscoli');
    for (const [id, k, ok] of [['dotto_t', 'dottoCut', !dt], ['taglio_d', 'cutD', e && !cutP], ['taglio_p', 'cutP', e && !cutP], ['arco', 'arcoCut', e && !D('arco')], ['lsa_t', 'lsaCut', !e && !lsaT], ['apri', 'slit', !e && !op]]) { const f = tr(id), on = ok && f > 0, key = 'ln_' + id; if (on && !this.o[key]) this.add(key, pipe(this.path(k), .045, this.cutMat ??= new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.10, .004, .004), roughness: .25, clearcoat: 1 }), 60, 6), 'none'); const m = this.o[key]; if (m) { m.visible = on; m.geometry.setDrawRange(0, Math.floor(60 * f) * 36); } }
  }
  anim() {
    const L = this.v.lung || 0, x = lerp(3.1, 0, L); if (Math.abs(x - this.lung.position.x) > .02) { this.lung.position.set(x, lerp(.15, 0, L), 0); this.gd = 1; } if (this.o.aoD) { const a = this.v.acc || 0; this.o.aoD.position.set(-.32 * a, .05 * a, -1.75 * a); }
    if (this.o.ret.visible) { const c = this.c, w = c.w(0) + .08; for (const [a, q] of this.bl) { a.position.set(c.X(q * w, .2), this.skinH(c.X(q * (w + .2), .2), c.Z(q * (w + .2), .2)) + .1, c.Z(q * w, .2)); a.rotation.y = Math.atan2(-c.cs, c.sn); } this.bar.position.set(c.X(0, 6.5), 1.55, c.Z(0, 6.5)); this.bar.rotation.y = Math.atan2(-c.cs, c.sn); }
  }
  poolY(k) { return lerp(-3.9, -1.5, k); }
}
void belt;
