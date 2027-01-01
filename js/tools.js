// Mano guantata con scheletro, prese per ogni strumento, materiali degli strumenti.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { U, BLOOD } from './tissue.js';
import { GRIP, FN, gripM, fingers, setPose, snap, mixPose, frame, relax } from './grip.js';
const V3 = THREE.Vector3, { lerp, clamp } = THREE.MathUtils;
const std = (o) => new THREE.MeshPhysicalMaterial(o);
export const TB = { value: 0 };   // sangue sugli strumenti in mano, 0..1
// film di sangue sugli strumenti (coordinate dell'oggetto, punta in y=0) o, con field, dal campo operatorio
function bloodify(m, k, field) {
  m.customProgramCacheKey = () => 'met' + k + (field ? 1 : 0);
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uTB: TB }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vG=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP,vG;uniform sampler2D uN,uN2;uniform float uTB,uRaw;${BLOOD}\nvec3 tr(sampler2D t,vec3 p){return texture2D(t,p.yz).rgb*.34+texture2D(t,p.zx).rgb*.33+texture2D(t,p.xy).rgb*.33;}`)
      .replace('#include <map_fragment>', `vec3 n1=tr(uN,vP*.13),n2=tr(uN2,vP*.31); ${field ? `vec4 bq=bloodAt(vG); float hk=smoothstep(.9,-1.6,vP.y); float th=bq.x+bq.y*.5+max(0.,hk*.75+n1.r*.75+n2.g*.25-.92)*.075*uRaw;` : `float tp=exp(-max(vP.y,0.)/4.6); float th=max(0.,uTB*(tp*1.25+.12)+(n1.r-.5)*.95+(n2.g-.5)*.4-.42)*.085*step(.01,uTB);`} float bC=smoothstep(.003,.022,th); float mk=smoothstep(.45,.75,n1.r)*.10; diffuseColor.rgb*=1.-mk*.6; diffuseColor.rgb=bloodCol(diffuseColor.rgb*(1.-bC*.75),th*1.7);`)
      .replace('#include <roughnessmap_fragment>', `float scr=texture2D(uN,vec2(vP.y*.9,vP.x*.05+vP.z*.05)).g; float roughnessFactor=mix(roughness*(.80+.28*scr+.5*mk+.25*n2.b),.09,bC);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-bC*.96);'); }; return m;
}
export const MAT = {
  steel: std({ color: 0x70757c, metalness: 1, roughness: .32, envMapIntensity: 2.1 }), steel_dark: std({ color: 0x9a9da3, metalness: 1, roughness: .36, envMapIntensity: 1.8 }), steel_burnt: std({ color: 0x5a4a40, metalness: .9, roughness: .45 }),
  gold: std({ color: 0xe2b04e, metalness: 1, roughness: .2, envMapIntensity: 2 }), yellow: std({ color: 0xe8b81e, roughness: .4, clearcoat: .4 }), blue_plastic: std({ color: 0x1f5fae, roughness: .34, clearcoat: .6 }), sky: std({ color: 0x54b7ea, roughness: .4 }), black: std({ color: 0x17181a, roughness: .5 }),
  clear: std({ color: 0xdfeef2, roughness: .08, transparent: true, opacity: .42, clearcoat: 1, side: THREE.DoubleSide, envMapIntensity: 1.8, depthWrite: false }),
  silk: std({ color: 0x15171c, roughness: .6 }), prolene: std({ color: 0x1c55c9, roughness: .25, clearcoat: .8 }), cotton: std({ color: 0xe9e4d6, roughness: .95 }), rubber: std({ color: 0x9c2f22, roughness: .55, clearcoat: .2 }), wire: std({ color: 0xd4d7db, metalness: 1, roughness: .18, envMapIntensity: 2.2 }), white: std({ color: 0xf2f2ee, roughness: .5 }),
};
for (const k of ['steel', 'steel_dark', 'gold']) bloodify(MAT[k], k); MAT.fieldSteel = bloodify(MAT.steel.clone(), 'f', 1); MAT.bareSteel = std({ color: 0x868b92, metalness: .9, roughness: .3 });
export function metalEnv(tex) { for (const k of ['steel', 'steel_dark', 'gold', 'wire', 'clear', 'fieldSteel', 'bareSteel']) { MAT[k].envMap = tex; MAT[k].envMapIntensity = k === 'steel_dark' ? .95 : k === 'clear' ? .6 : 1.05; } MAT.steel_dark.metalness = MAT.steel.metalness = MAT.fieldSteel.metalness = .9; }
// tubo trasparente con spirale d'acciaio e colonna di sangue che avanza (uFillT 0..1)
export function tubeMat(color, spiral = 1) {
  const m = std({ color: 0xffffff, roughness: .1, clearcoat: 1, clearcoatRoughness: .05, transparent: true, side: THREE.FrontSide, envMapIntensity: 1.5 }); m.un = { uFillT: { value: 0 }, uCol: { value: new THREE.Color(...color) }, uTime: U.uTime };
  m.customProgramCacheKey = () => 'tube' + spiral;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, m.un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD;varying float vD;varying vec2 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=aD;vU=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD;varying vec2 vU;uniform float uFillT,uTime;uniform vec3 uCol;').replace('#include <map_fragment>', `float f=step(vU.x,uFillT); float sp=${spiral ? 'smoothstep(.30,.42,abs(fract(vD*2.6+vU.y)-.5))' : '0.'}; float ed=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
      vec3 b=uCol*(.85+.3*sin(vD*1.7-uTime*9.)*.4); diffuseColor.rgb=mix(vec3(.62,.70,.72),b,f*(1.-.35*ed)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.75,.78),sp*.55); diffuseColor.a=mix(.30+.5*ed*ed,.97,f); diffuseColor.a=max(diffuseColor.a,sp*.8);`); };
  return m;
}
export function pipe(pts, r, mat, seg = 90, rad = 14) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new V3(...p)), false, 'centripetal'), g = new THREE.TubeGeometry(c, seg, r, rad); const L = c.getLength(), uv = g.attributes.uv, d = new Float32Array(uv.count); for (let i = 0; i < d.length; i++) d[i] = uv.getX(i) * L; g.setAttribute('aD', new THREE.BufferAttribute(d, 1)); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.curve = c; return m;
}
const F = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'], J = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
// mano libera: flessioni (gradi) per dito e opposizione del pollice
const LIBERA = { thumb: [6, 14, 16, 4], index: [22, 28, 14, 0], middle: [28, 32, 18, 0], ring: [34, 36, 20, 0], pinky: [36, 36, 20, 0] }; GRIP.libera = [null, LIBERA];
// long: cm aggiunti al fusto (strumenti lunghi da cardiochirurgia): [da, a, quanto]
const LONG = { scissors: [5, 12.4, 4.5], needleholder: [5, 12, 4.5], forceps: [1, 8, 4], cautery: [1.3, 2.7, 4], suction: [1, 9, 3], scalpel: [8, 12, 5] };
// presa (grip.js), nodo del modello, apertura (nodi _a/_b), perno, angolo attorno all'asse
export const TOOLS = {
  mano: { n: 'Hand', grip: 'libera', free: 1 },
  bisturi: { n: 'Scalpel', node: 'scalpel', grip: 'bisturi', slide: 5 },
  bovie: { n: 'Cautery', node: 'cautery', grip: 'bovie', ext: 4 },
  sega: { n: 'Sternal saw', node: 'saw', grip: 'sega', dir: [.2, 1, .1], yaw: -Math.PI / 2 },
  divaricatore: { n: 'Retractor', grip: 'manovella', crank: 1, dir: [0, 1, 0] },
  forbici: { n: 'Scissors', node: 'scissors', grip: 'forbici', ext: 4.5, open: .112, piv: 4.2 },
  pinza: { n: 'Forceps', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20 },
  seta: { n: '2-0 silk', node: 'needleholder', grip: 'portaaghi', ext: 4.5, needle: 'silk' },
  p30: { n: '3-0 Prolene', node: 'needleholder', grip: 'portaaghi', ext: 4.5, needle: 'prolene' },
  p40: { n: '4-0 Prolene', node: 'needleholder', grip: 'portaaghi', ext: 4.5, needle: 'prolene' },
  p50: { n: '5-0 Prolene', node: 'needleholder', grip: 'portaaghi', ext: 4.5, needle: 'prolene' },
  fettuccia: { n: 'Tapes', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'tape' },
  canArt: { n: 'Aortic cannula', grip: 'canna', ext: 2.5, extra: 'canArt' },
  canVen: { n: 'Venous cannula', grip: 'canna', ext: 2.5, extra: 'canVen' },
  vent: { n: 'Vent', grip: 'vent', ext: 2.5, extra: 'vent' },
  clamp: { n: 'Aortic clamp', node: 'clamp', grip: 'clamp', open: .10, piv: 4.2 },
  piastre: { n: 'Internal paddles', node: 'paddles', grip: 'piastra', two: 1, dir: [0, 1, .34], yaw: 0 },
  pacing: { n: 'Pacing wire', node: 'needleholder', grip: 'portaaghi', ext: 4.5, needle: 'sky' },
  aspira: { n: 'Suction', node: 'suction', grip: 'aspira', ext: 3 },
  drenaggio: { n: 'Drain', grip: 'canna', ext: 2.5, extra: 'drain' },
  filo: { n: 'Steel wire', node: 'needleholder', grip: 'portaaghi', ext: 4.5, needle: 'wire' },
  p60: { n: '6-0 Prolene', node: 'needleholder', grip: 'portaaghi', ext: 4.5, needle: 'prolene' },
  p70: { n: '7-0 Prolene', node: 'needleholder', grip: 'portaaghi', ext: 4.5, needle: 'prolene' },
  // chirurgia vascolare
  weit: { n: 'Self-retainer', node: 'needleholder', grip: 'portaaghi', ext: 4.5, extra: 'weit' },
  laccio: { n: 'Vessel loop', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'laccio' },
  bulldog: { n: 'Bulldog clamp', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'bulldog' },
  vclamp: { n: 'Vascular clamp', node: 'clamp', grip: 'clamp', open: .10, piv: 4.2 },
  spatola: { n: 'Elevator', grip: 'bisturi', ext: 1.5, extra: 'spatola' },
  shunt: { n: 'Carotid shunt', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'shunt' },
  toppa: { n: 'Dacron patch', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'toppa' },
  siringa: { n: 'Heparin saline', grip: 'canna', ext: 3, extra: 'siringa' },
  penna: { n: 'Marking pen', grip: 'bisturi', ext: 1, extra: 'penna' },
  tunnel: { n: 'Tunneler', grip: 'canna', ext: 4.5, extra: 'tunnel' },
  valvulo: { n: 'Valvulotome', grip: 'bisturi', ext: 3, extra: 'valvulo' },
  doppler: { n: 'Doppler probe', grip: 'bisturi', ext: 1.5, extra: 'doppler' },
  // cuore battente e chirurgia pediatrica
  stabil: { n: 'Tissue stabilizer', grip: 'canna', ext: 3, extra: 'stabil' },
  cshunt: { n: 'Coronary shunt', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'cshunt' },
  divtor: { n: 'Rib spreader', node: 'needleholder', grip: 'portaaghi', ext: 4.5, extra: 'divtor' },
  aprip: { n: 'Pyloric spreader', grip: 'bisturi', ext: 2.5, extra: 'aprip' },
  trocar: { n: 'Trocar', grip: 'canna', ext: 3, extra: 'trocar' },
  // laparoscopia: aste lunghe che entrano sempre dal trocar di sinistra
  lgrasp: { n: 'Lap grasper', grip: 'canna', ext: 3, extra: 'lgrasp' },
  lknife: { n: 'Arthrotomy knife', grip: 'canna', ext: 3, extra: 'lknife' },
  lsprd: { n: 'Lap spreader', grip: 'canna', ext: 3, extra: 'lsprd' },
  lhook: { n: 'Hook cautery', grip: 'canna', ext: 3, extra: 'lhook' },
  // neurochirurgia. spin: la punta gira attorno all'asse; orbit: raggio della manovella che la mano segue
  aneste: { n: 'Local anesthetic', grip: 'canna', ext: 3, extra: 'aneste' },
  bipolare: { n: 'Bipolar forceps', grip: 'pinza', ext: 8, extra: 'bipolare' },
  trapano: { n: 'Hudson brace', grip: 'pugno', ext: 3.7, extra: 'trapano', dir: [.02, 1, .05], spin: 1, orbit: 5.4, via: -.30 },   // via: da che parte arriva l'avambraccio, in radianti da +x
  perfora: { n: 'Power perforator', grip: 'sega', ext: 1.2, extra: 'perfora', dir: [.02, 1, .05], spin: 1, via: -.15 },
  uncino: { n: 'Blunt hook', grip: 'bisturi', ext: 3, extra: 'uncino' },
  curette: { n: 'Curette', grip: 'bisturi', ext: 3, extra: 'curette' },
  kerr: { n: 'Kerrison rongeur', grip: 'canna', ext: 6, extra: 'kerr' },
  osscera: { n: 'Bone wax', grip: 'bisturi', ext: 2.5, extra: 'osscera' },
  lama: { n: 'Fresh blade', node: 'scalpel', grip: 'bisturi', ext: 3, slide: 3 },
  fisio: { n: 'Warm saline', grip: 'canna', ext: 4.5, extra: 'fisio' },
  drensub: { n: 'Subdural drain', grip: 'canna', ext: 3, extra: 'drensub' },
  gelat: { n: 'Gelatin sponge', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'gelat' },
  // derivazione ventricolo-peritoneale. sonda: l'inclinazione la decide il distretto; palpa: mano libera che segue una punta sotto la pelle
  vpcat: { n: 'Ventricular catheter', grip: 'vpcat', ext: 3.6, extra: 'vpcat', dir: [.34, 1, .44], sonda: 1 },
  vpsir: { n: 'Saline syringe', grip: 'canna', ext: 4.5, extra: 'fisio', dir: [-.28, .80, .53] },
  vpprov: { n: 'Sample tube', grip: 'canna', ext: 1, extra: 'vpprov', dir: [-.50, .12, .86] },
  vppass: { n: 'Shunt passer', grip: 'libera', free: 1, palpa: 1, extra: 'vppass' },
  vpvalv: { n: 'Shunt valve', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'vpvalv' },
  vpdista: { n: 'Peritoneal catheter', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'vpdista', sonda: 1 },
  vpago: { n: 'Lap needle holder', grip: 'canna', ext: 3, extra: 'vpago' },
};
// strumenti vascolari fatti di solidi semplici, punta nell'origine e manico verso +Y
const turn = (pts, m, n = 24) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n), m), brick = (w, h, d, m, x, y, z, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.z = rz; return o; };
const VASC = {
  weit: () => [1, -1].flatMap(s => [pipe([[.15 * s, 6, 0], [.5 * s, 4.2, 0], [1.25 * s, 2.6, 0], [1.35 * s, 1.1, 0]], .15, MAT.steel, 30, 8), ...[-.35, 0, .35].map(z => pipe([[1.35 * s, 1.2, z * .4], [1.45 * s, .6, z], [1.75 * s, 0, z], [2.0 * s, .1, z]], .075, MAT.steel, 14, 6))]),
  laccio: () => [pipe([[-.2, .1, 0], [.4, -1.1, .2], [1.7, -1.3, .8], [3.6, .5, 2.2], [8, 2, 7]], .085, std({ color: 0xc4281c, roughness: .34, clearcoat: .5 }), 50, 7)],
  bulldog: () => [brick(1.7, .1, .2, MAT.steel, -.2, .10, 0), brick(1.7, .1, .2, MAT.steel, -.2, -.12, 0), brick(1.1, .12, .18, MAT.steel, 1.05, .16, 0, .18), brick(1.1, .12, .18, MAT.steel, 1.05, -.18, 0, -.18), pipe([[.6, .12, 0], [.85, .3, 0], [1.0, 0, 0], [.85, -.3, 0], [.6, -.14, 0]], .05, MAT.steel, 16, 6)],
  spatola: () => { const b = brick(.42, 1.3, .07, MAT.steel, 0, .62, .10); b.rotation.x = -.18; return [b, turn([[0, .9], [.10, 1], [.12, 3.2], [.24, 4.2], [.34, 5], [.34, 12.5], [.26, 14], [0, 14.2]], MAT.steel)]; },
  shunt: () => [pipe([[-.1, 0, 0], [-.6, -.9, .2], [.3, -1.9, .6], [2.0, -1.8, 1.2], [3.2, -.4, 1.4], [3.0, 1.0, 1.0]], .15, tubeMat([.52, .016, .012], 0), 60, 10), ...[[-.1, 0, 0, .3], [3.0, 1.0, 1.0, .24]].map(([x, y, z, r]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), MAT.clear); m.position.set(x, y, z); return m; })],
  toppa: () => { const n = 20, P = [], I = []; for (let i = 0; i <= n; i++) { const k = i / n * 2 - 1, w = .5 * Math.sqrt(Math.max(0, 1 - k * k)); P.push(k * 2.4 + .9, -.15 + .25 * k * k, -w, k * 2.4 + .9, -.15 + .25 * k * k, w); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return [new THREE.Mesh(g, std({ color: 0xf0eee6, roughness: .9, side: THREE.DoubleSide }))]; },
  siringa: () => [turn([[.05, 0], [.07, .1], [.07, 3], [.16, 3.3], [.2, 3.9], [.5, 4.2]], MAT.steel), turn([[.5, 4.2], [.54, 4.3], [.54, 11.6], [.85, 11.7], [.85, 11.9], [.54, 11.95]], MAT.clear), turn([[0, 4.3], [.47, 4.35], [.47, 9.2], [0, 9.25]], std({ color: 0xd7e6ea, roughness: .1, transparent: true, opacity: .55, clearcoat: 1 })), turn([[0, 9.2], [.48, 9.25], [.48, 9.7], [.18, 9.8], [.18, 14], [.62, 14.1], [.62, 14.3], [0, 14.35]], MAT.white)],
  penna: () => [turn([[.04, 0], [.10, .25], [.16, .7]], std({ color: 0x3a1c6e, roughness: .6 })), turn([[.16, .7], [.38, 1.6], [.42, 2.4], [.42, 12.6], [.36, 13.4], [0, 13.5]], MAT.white), turn([[.43, 9.4], [.43, 12.7], [.37, 13.5], [0, 13.62]], std({ color: 0x4b2a86, roughness: .4, clearcoat: .5 }))],
  tunnel: () => [turn([[0, 0], [.16, .12], [.30, .5], [.34, 1], [.30, 1.6], [.27, 2.4], [.27, 13]], MAT.steel), turn([[.27, 12], [.5, 12.4], [.62, 13.4], [.62, 19], [.5, 19.8], [0, 20]], MAT.steel_dark)],
  valvulo: () => [pipe([[.32, .5, 0], [.26, .1, 0], [0, 0, 0], [0, .8, 0], [0, 6, 0]], .06, MAT.steel, 40, 7), turn([[.06, 5], [.2, 5.4], [.34, 6], [.34, 13], [.24, 13.8], [0, 14]], MAT.steel)],
  doppler: () => [turn([[0, 0], [.16, .03], [.2, .3], [.2, 1.8]], MAT.steel), turn([[.2, 1.6], [.36, 2.6], [.42, 3.4], [.42, 11.6], [.3, 12.4], [0, 12.6]], MAT.white), turn([[.43, 4.2], [.43, 4.7]], MAT.yellow), pipe([[0, 12.4, 0], [.3, 14.5, .2], [3, 18, 2], [9, 19, 5], [22, 18, 9]], .13, MAT.black, 60, 8)],
};
Object.assign(VASC, {
  stabil: () => [...[-1, 1].map(s => brick(.24, .16, 1.9, MAT.steel, .55 * s, .1, 0)), pipe([[-.55, .16, .9], [-.5, .7, 1.2], [0, .95, 1.2], [.5, .7, 1.2], [.55, .16, .9]], .12, MAT.steel, 40, 8), pipe([[0, .95, 1.2], [0, 2.2, .9], [0, 4, .2], [0, 6, 0], [0, 14, 0]], .24, MAT.steel, 60, 12)],
  cshunt: () => [pipe([[-.7, 0, 0], [-.3, .05, 0], [.3, .05, 0], [.7, 0, 0]], .09, MAT.clear, 30, 10), pipe([[0, .05, 0], [.3, -.6, .3], [1.6, -.7, .9], [3, .6, 1.8]], .02, MAT.silk, 40, 5)],
  divtor: () => [1, -1].flatMap(s => [brick(.14, 1.6, 1.3, MAT.steel, .22 * s, .8, 0), brick(.5, .12, 1.3, MAT.steel, .42 * s, .05, 0), pipe([[.22 * s, 1.5, 0], [.4 * s, 2.3, 0], [.5 * s, 3.4, 0]], .13, MAT.steel, 24, 8)]).concat([brick(2.2, .24, .24, MAT.steel, 0, 3.3, 0)]),
  aprip: () => [1, -1].map(s => pipe([[.05 * s, 0, 0], [.09 * s, .4, 0], [.10 * s, 1.4, 0], [.16 * s, 3, 0], [.34 * s, 5.5, 0], [.4 * s, 9, 0], [.3 * s, 13, 0]], .085, MAT.steel, 50, 8)),
  trocar: () => [turn([[0, 0], [.10, .3], [.20, .75]], MAT.steel), turn([[.20, .7], [.26, .8], [.26, 5.2]], MAT.clear), turn([[.26, 5], [.62, 5.4], [.70, 5.9], [.70, 8.2], [.5, 8.7], [0, 8.8]], std({ color: 0x2a5d9c, roughness: .35, clearcoat: .6 })), turn([[.5, 8.6], [.66, 9.2], [.66, 10.2], [0, 10.4]], MAT.black)],
});
const asta = () => turn([[0, 1.1], [.13, 1.15], [.15, 1.4], [.15, 34]], MAT.black);
Object.assign(VASC, {
  lgrasp: () => [asta(), ...[1, -1].map(s => pipe([[0, 1.3, 0], [.16 * s, .8, 0], [.15 * s, .3, 0], [.03 * s, 0, 0]], .065, MAT.steel, 24, 8))],
  lknife: () => [asta(), turn([[0, .3], [.08, .35], [.09, 1.2]], MAT.steel), pipe([[0, .5, 0], [.03, .2, 0], [0, 0, 0]], .035, MAT.steel, 10, 6)],
  lsprd: () => [asta(), ...[1, -1].map(s => pipe([[0, 1.3, 0], [.22 * s, .8, 0], [.24 * s, .3, 0], [.20 * s, 0, 0]], .075, MAT.steel, 24, 8))],
  lhook: () => [asta(), pipe([[0, 1.3, 0], [0, .15, 0], [.03, 0, 0], [.16, .02, 0], [.18, .16, 0]], .045, MAT.steel, 24, 8)],
});
// trapano a mano, perforatore a motore e strumenti da neurochirurgia. Le parti che girano stanno nel gruppo 'spin'
const giro = (...a) => { const g = new THREE.Group(); g.name = 'spin'; g.add(...a); return g; };
// punta del perforatore: 14 mm fuori, 11 mm dentro, tre taglienti
const PASTA = std({ color: 0xcdb089, roughness: .85 });   // polvere d'osso impastata nelle scanalature
const punta = () => [turn([[0, -.02], [.06, 0], [.53, .10], [.55, .16], [.55, .30]], MAT.bareSteel, 36), turn([[.55, .28], [.69, .34], [.70, .40], [.70, 1.05], [.62, 1.2], [.34, 1.45], [.30, 2.1]], MAT.bareSteel, 36), ...[0, 1, 2].flatMap(i => { const a = i * Math.PI * 2 / 3, b = brick(.05, .30, .46, MAT.bareSteel, Math.cos(a) * .30, .10, Math.sin(a) * .30), c = brick(.16, .74, .10, PASTA, Math.cos(a + .5) * .66, .74, Math.sin(a + .5) * .66); b.rotation.y = -a + .5; c.rotation.y = -a - .5; return [b, c]; })];
Object.assign(VASC, {
  aneste: () => [turn([[.02, 0], [.028, .06], [.028, 3.4], [.14, 3.5], [.22, 4.1], [.42, 4.3]], MAT.steel, 12), turn([[.42, 4.3], [.46, 4.4], [.46, 10.6], [.8, 10.7], [.8, 10.9], [.46, 10.95]], MAT.clear), turn([[0, 4.4], [.40, 4.45], [.40, 8.4], [0, 8.45]], std({ color: 0xe8eef0, roughness: .1, transparent: true, opacity: .5, clearcoat: 1 })), turn([[0, 8.4], [.41, 8.45], [.41, 8.9], [.15, 9], [.15, 13], [.55, 13.1], [.55, 13.3], [0, 13.35]], MAT.white)],
  bipolare: () => { const ins = std({ color: 0x1c4f9e, roughness: .38, clearcoat: .5 }); return [...[1, -1].flatMap(s => [pipe([[.035 * s, 0, 0], [.055 * s, .9, 0], [.10 * s, 2.2, 0]], .042, MAT.steel, 20, 8), pipe([[.10 * s, 2.1, 0], [.16 * s, 5.2, 0], [.20 * s, 7.2, .1], [.25 * s, 8.4, 1.1], [.30 * s, 9.6, 1.5], [.36 * s, 13, 1.55], [.22 * s, 17, 1.5], [.03 * s, 19.6, 1.5]], .105, ins, 90, 10)]), turn([[0, 19], [.30, 19.1], [.34, 21.4], [.2, 21.8], [0, 21.9]], MAT.black).translateZ(1.5), pipe([[0, 21.6, 1.5], [.4, 24, 2], [5, 28, 6], [16, 28, 12]], .12, ins, 60, 8)]; },
  // trapano a manubrio di Hudson: punta, mandrino, manovella a gomito e pomello in alto
  trapano: () => [giro(turn([[0, 0], [.10, .05], [.42, .52], [.68, .92], [.70, 1.05], [.66, 1.35], [.34, 1.7], [.26, 2.2], [.26, 4.4]], MAT.bareSteel, 32), ...[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2, b = brick(.07, 1.1, .07, PASTA, Math.cos(a) * .42, .68, Math.sin(a) * .42); b.rotation.set(Math.sin(a) * .62, 0, -Math.cos(a) * -.62); return b; }), turn([[.26, 4.2], [.62, 4.35], [.66, 4.7], [.66, 6.3], [.5, 6.7], [.30, 6.9]], MAT.steel_dark, 28), turn([[.68, 4.9], [.72, 5], [.72, 6], [.68, 6.1]], MAT.steel, 14), pipe([[0, 6.6, 0], [0, 7.5, 0], [.8, 8.3, 0], [4.4, 8.6, 0], [5.35, 9.4, 0], [5.4, 10.6, 0], [5.4, 19.2, 0], [5.35, 20.4, 0], [4.4, 21.2, 0], [.8, 21.5, 0], [0, 22.3, 0], [0, 24.4, 0]], .27, MAT.steel, 200, 14), turn([[.30, 10.3], [.54, 10.6], [.60, 11.4], [.60, 18.4], [.54, 19.2], [.30, 19.5]], MAT.steel_dark, 24).translateX(5.4)), turn([[.30, 23.8], [.42, 24], [1.0, 24.5], [2.3, 25.1], [2.5, 25.6], [2.2, 26.3], [1.1, 26.7], [0, 26.8]], MAT.steel, 40)],
  perfora: () => [giro(...punta(), turn([[.30, 2], [.42, 2.1], [.42, 3.0], [.32, 3.1], [.32, 3.9]], MAT.steel, 28)), turn([[.32, 3.6], [.74, 3.75], [.80, 4.1], [.80, 5.6], [.95, 5.9], [1.0, 6.4], [1.0, 14.6], [.88, 15.4], [.5, 15.9], [0, 16]], MAT.bareSteel, 36), turn([[1.01, 7.4], [1.03, 7.5], [1.03, 7.9], [1.01, 8]], MAT.blue_plastic, 36), turn([[1.01, 12.8], [1.03, 12.9], [1.03, 13.2], [1.01, 13.3]], MAT.black, 36), pipe([[0, 15.6, 0], [.2, 18, .2], [3, 23, 3], [12, 24, 9], [24, 20, 14]], .42, MAT.black, 80, 12)],
  uncino: () => [pipe([[.24, .05, 0], [.17, 0, 0], [.03, .03, 0], [0, .22, 0], [0, 3, 0], [0, 6, 0]], .042, MAT.steel, 50, 8), turn([[.05, 5.4], [.18, 5.8], [.30, 6.6], [.30, 13], [.2, 13.8], [0, 14]], MAT.steel_dark)],
  curette: () => { const c = turn([[0, 0], [.09, .02], [.17, .09], [.20, .19], [.175, .19], [.14, .10], [.06, .05], [0, .05]], MAT.steel, 24); c.rotation.z = .7; return [c, pipe([[.02, .12, 0], [.05, .5, 0], [.02, 1.6, 0], [0, 3, 0], [0, 6, 0]], .06, MAT.steel, 40, 8), turn([[.06, 5.2], [.22, 5.7], [.34, 6.6], [.36, 9], [.34, 12.6], [.24, 13.6], [0, 13.8]], MAT.steel_dark)]; },
  kerr: () => [brick(.26, .09, .34, MAT.steel, 0, .05, .06), brick(.22, .34, .10, MAT.steel, 0, .24, .20), brick(.22, 9.5, .16, MAT.steel, 0, 4.9, -.06), brick(.22, 9.1, .15, MAT.steel, 0, 5.1, .12), pipe([[0, 9.2, 0], [0, 10.6, .3], [0, 13.8, 2.6], [0, 16.4, 4.6]], .20, MAT.steel, 40, 10), pipe([[0, 9.6, 0], [0, 11.4, -.2], [0, 14.6, .5], [0, 17.2, 2.0]], .20, MAT.steel, 40, 10)],
  osscera: () => { const w = new THREE.Mesh(new THREE.SphereGeometry(.24, 20, 14), std({ color: 0xe9dcb4, roughness: .55, clearcoat: .15 })); w.scale.set(1.1, .7, .85); w.position.y = .14; const b = brick(.36, 1.3, .06, MAT.steel, 0, .85, .02); return [w, b, turn([[0, 1.3], [.10, 1.4], [.12, 3.2], [.24, 4.2], [.32, 5], [.32, 12.5], [.24, 14], [0, 14.2]], MAT.steel)]; },
  // siringa da 50 mL con sondino morbido in punta
  fisio: () => [pipe([[.14, 0, 0], [.03, .5, 0], [0, 1.6, 0], [0, 3.4, 0], [0, 4.6, 0]], .11, std({ color: 0xe7a23a, roughness: .35, clearcoat: .5, transparent: true, opacity: .88 }), 40, 10), turn([[.12, 4.4], [.24, 4.7], [.30, 5.4], [.9, 5.8]], MAT.white), turn([[.9, 5.8], [1.18, 6.1], [1.2, 6.4], [1.2, 14.6], [1.75, 14.7], [1.75, 14.95], [1.2, 15]], MAT.clear, 36), turn([[0, 6.2], [1.12, 6.3], [1.12, 12.6], [0, 12.65]], std({ color: 0xd9e9ee, roughness: .08, transparent: true, opacity: .5, clearcoat: 1 }), 36), turn([[0, 12.6], [1.13, 12.65], [1.13, 13.3], [.4, 13.4], [.4, 18.6], [1.3, 18.7], [1.3, 18.95], [0, 19]], MAT.white, 30)],
  drensub: () => [pipe([[.05, 0, 0], [0, .6, 0], [0, 4, 0], [0, 10, 0], [2, 15, 1], [9, 19, 4], [22, 19, 8]], .165, std({ color: 0xe9ecea, roughness: .28, clearcoat: .7, transparent: true, opacity: .92 }), 110, 12), ...Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), MAT.black); m.position.set(.13 * Math.cos(i * 2.1), .35 + i * .42, .13 * Math.sin(i * 2.1)); return m; })],
  gelat: () => { const g = new THREE.CylinderGeometry(.66, .62, .5, 28, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) * (1 + .05 * Math.sin(P.getY(i) * 19 + P.getZ(i) * 13)), P.getY(i) + .03 * Math.sin(P.getX(i) * 17 + P.getZ(i) * 11), P.getZ(i) * (1 + .05 * Math.sin(P.getX(i) * 23))); g.computeVertexNormals(); const m = new THREE.Mesh(g, std({ color: 0xf1e6cd, roughness: .95 })); m.position.y = -.12; return [m]; },
});
// catetere ventricolare con il suo mandrino, provetta, passacatetere, valvola regolabile, clip laparoscopica
const SIL = std({ color: new THREE.Color(.86, .56, .26), roughness: .30, clearcoat: .75, clearcoatRoughness: .18 }), SILC = std({ color: 0xe9ece8, roughness: .22, clearcoat: .9, transparent: true, opacity: .58, depthWrite: false }), ring = (r, y, h = .05) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20, 1, true).translate(0, y, 0), MAT.black);
// valvola: corpo lungo l'asse x, alta circa mezzo centimetro. La usa anche il distretto
// provetta: vetro sottile, si vede attraverso
const vetro = (o = .20) => new THREE.MeshPhysicalMaterial({ color: 0xd4e2e6, roughness: .05, transparent: true, opacity: o, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .7, side: THREE.DoubleSide, depthWrite: false });
export function vpValve() {
  const g = new THREE.Group(), T = std({ color: 0xb9bdc2, metalness: .85, roughness: .34 }), W = std({ color: 0xe6e3da, roughness: .42, clearcoat: .5 }), put = (m, x, y = 0, z = 0) => { m.position.set(x, y, z); g.add(m); return m; }, flat = (r, h, m, n = 40) => new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, h, n), m);
  { const s = new THREE.Shape(), a = 1.75, b = .52; s.moveTo(-a, -b * .5); s.quadraticCurveTo(-a, -b, -a + .4, -b); s.lineTo(a - .4, -b); s.quadraticCurveTo(a, -b, a, -b * .5); s.lineTo(a, b * .5); s.quadraticCurveTo(a, b, a - .4, b); s.lineTo(-a + .4, b); s.quadraticCurveTo(-a, b, -a, b * .5); const e = new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 4, curveSegments: 10 }); e.rotateX(-Math.PI / 2); put(new THREE.Mesh(e, SILC), 0, -.20).renderOrder = 1; }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.44, 30, 16, 0, Math.PI * 2, 0, Math.PI / 2), SILC); dome.scale.y = .62; put(dome, -.86, -.04); put(flat(.40, .05, T), -.86, -.09);
  put(flat(.47, .26, W), .28, .02); put(flat(.33, .04, T), .28, .165); { const b = new THREE.Mesh(new THREE.BoxGeometry(.44, .03, .09), MAT.black); b.rotation.y = .6; put(b, .28, .19); }
  const tr = new THREE.Mesh(new THREE.CapsuleGeometry(.17, .46, 8, 18), T); tr.rotation.z = Math.PI / 2; put(tr, 1.22, .0);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.085, .11, .55, 16), T); c.rotation.z = Math.PI / 2; put(c, s * 2.0, -.02); }
  { const a = new THREE.Shape(); a.moveTo(.16, 0); a.lineTo(-.10, .10); a.lineTo(-.04, 0); a.lineTo(-.10, -.10); const m = new THREE.Mesh(new THREE.ShapeGeometry(a), MAT.black); m.rotation.x = -Math.PI / 2; put(m, -.22, .005); }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}
Object.assign(VASC, {
  vpcat: () => [turn([[0, -.01], [.05, .01], [.10, .05], [.125, .13], [.125, 18]], SIL, 22), ring(.1265, 5), ring(.1265, 10), ring(.1265, 10.14), ...Array.from({ length: 12 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.026, 8, 6), MAT.black); m.position.set(.118 * Math.cos(i * 1.571), .30 + (i >> 1) * .17, .118 * Math.sin(i * 1.571)); return m; }), turn([[.045, 17.9], [.045, 18.5], [.16, 18.55], [.19, 18.7], [.19, 19.1], [.12, 19.25], [0, 19.3]], MAT.steel, 20)],
  vpprov: () => [turn([[.56, 0], [.60, .04], [.60, 7.2], [.52, 7.75], [.30, 8.1], [0, 8.2]], vetro(), 32), turn([[.57, .02], [.64, .03], [.64, .16], [.60, .20]], vetro(.5), 32), turn([[.55, 6.3], [.55, 7.2], [.48, 7.7], [.28, 8.0], [0, 8.1]], vetro(.35), 28), brick(.02, 2.4, .7, MAT.white, .605, 4, 0)],
  vppass: () => [pipe([[0, 0, 0], [.02, 5, 0], [0, 10, 0]], .24, MAT.steel, 30, 12), turn([[0, -.35], [.14, -.3], [.24, 0]], MAT.steel), turn([[.24, 9.6], [.55, 9.9], [.75, 10.8], [.78, 13], [.62, 14.2], [0, 14.5]], MAT.steel_dark)],
  vpvalv: () => { const v = vpValve(); v.position.set(-.3, -.22, .1); v.rotation.y = 2.84; return [v]; },
  vpdista: () => [pipe([[-.05, -1.1, .03], [-.02, -.5, 0], [0, .1, 0], [.06, .6, .08], [.25, 1.0, .28]], .125, SILC, 40, 12)],
  vpago: () => [asta(), ...[1, -1].map(s => pipe([[0, 1.3, 0], [.13 * s, .9, 0], [.10 * s, .35, 0], [.035 * s, .05, 0]], .075, MAT.steel, 24, 8)), pipe(Array.from({ length: 13 }, (_, i) => { const a = -2.5 + i * .26; return [0, .12 + .52 * Math.sin(a) + .30, .52 * Math.cos(a)]; }), .030, MAT.steel, 40, 8), pipe([[0, .55, .46], [.10, .9, .70], [.25, .5, 1.0], [.1, -.1, 1.25], [.35, -.5, 1.5]], .020, MAT.silk, 40, 6)],
});
// craniotomia per ematoma epidurale. mid: altezza della presa quando lo strumento si tiene per il centro; pair: la seconda mano, speculare, all'altro capo; put/tac/snd/fx: suoni ed effetti quando si usa
Object.assign(MAT, { edvicryl: std({ color: 0x6a3fa0, roughness: .5, clearcoat: .3 }) });
Object.assign(TOOLS, {
  edclip: { n: 'Scalp clips', node: 'needleholder', grip: 'portaaghi', ext: 4.5, extra: 'edclip', tac: [2100, .05, .28] },
  edhook: { n: 'Elastic hook', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'edhook', put: ['hit', 700, .10, .3] },
  eddiss: { n: 'Penfield dissector', grip: 'bisturi', ext: 2.5, extra: 'eddiss', put: ['hit', 900, .07, .2] },
  edcran: { n: 'Craniotome', grip: 'canna', ext: 4, extra: 'edcran', snd: 'perfora', fx: 'kerf', ico: [7.4, 6.8] },
  edguide: { n: 'Saw guide', grip: 'canna', ext: 3, extra: 'edguide', put: ['hit', 1500, .12, .22] },
  edgigli: { n: 'Gigli saw', grip: 'pugno', extra: 'edgigli', dir: [0, 1, 0], mid: 12.5, pair: 1, ico: [12.2, 5.6] },
  edsucc: { n: 'Clot suction', grip: 'bisturi', ext: 2.5, extra: 'edsucc', put: ['run', 'aspira', 620] },
  edoxy: { n: 'Oxidized cellulose', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'edoxy', put: ['hit', 480, .08, .2] },
  edseta: { n: '4-0 silk', node: 'needleholder', grip: 'portaaghi', ext: 9, needle: 'silk' },
  edtoppa: { n: 'Pericranial patch', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'edtoppa', put: ['hit', 480, .08, .2] },
  edspat: { n: 'Brain spatula', grip: 'bisturi', ext: 3, extra: 'edspat', put: ['hit', 480, .10, .2] },
  edplate: { n: 'Plates and screws', node: 'forceps', grip: 'pinza', ext: 4, open: .024, piv: 20, extra: 'edplate', put: ['hit', 2600, .07, .35] },
  edvic: { n: '2-0 Vicryl', node: 'needleholder', grip: 'portaaghi', ext: 9, needle: 'edvicryl' },
  eddren: { n: 'Silicone drain', grip: 'canna', ext: 3, extra: 'drensub', put: ['hit', 480, .08, .25] },
  edstap: { n: 'Skin stapler', grip: 'pugno', extra: 'edstap', dir: [.28, 1, .42], tac: [1500, .05, .45], ico: [8.4, 7.4] },
});
Object.assign(VASC, {
  // clip di Raney in punta al portaclip: plastica azzurra a C
  edclip: () => [pipe([[-.16, .30, 0], [-.24, .05, 0], [-.20, -.32, 0], [-.05, -.52, 0], [.10, -.50, 0], [.20, -.30, 0], [.24, .05, 0], [.16, .30, 0]].map(([x, y]) => [x, y, 0]), .075, std({ color: 0x3f7fc4, roughness: .38, clearcoat: .5 }), 40, 8), brick(.50, .10, .78, std({ color: 0x3f7fc4, roughness: .38, clearcoat: .5 }), 0, .10, 0)],
  edhook: () => [pipe([[.05, .45, 0], [-.10, .20, 0], [-.12, -.22, 0], [.06, -.40, 0], [.22, -.24, 0], [.20, -.05, 0]], .045, MAT.steel, 40, 8), pipe([[.05, .45, 0], [.22, .85, .10], [.62, 1.02, .34], [1.05, .70, .62]], .075, std({ color: 0xc9b98a, roughness: .55, clearcoat: .2 }), 50, 8)],
  // aspiratore metallico sottile: cannula da 3 mm appena curva, piastrina col foro per il pollice, tubo
  edsucc: () => { const h = new THREE.Mesh(new THREE.CircleGeometry(.105, 18), MAT.black); h.rotation.x = Math.PI / 2; h.position.y = -.004; return [h, pipe([[0, 0, 0], [0, 1.2, .10], [0, 2.8, .12], [0, 4.4, .03], [0, 5.8, 0]], .15, MAT.steel, 60, 14), turn([[.15, 5.6], [.26, 6.0], [.30, 6.6], [.30, 11.6], [.24, 12.2], [.32, 12.5], [.32, 13.6], [.20, 13.8]], MAT.steel, 22), brick(.70, 1.5, .10, MAT.steel, 0, 7.0, .30), pipe([[0, 13.4, 0], [.1, 15.5, .1], [1.6, 19, 2], [8, 22, 8], [18, 18, 14]], .36, MAT.clear, 70, 12)]; },
  // dissettore di Penfield: paletta sottile appena curva, manico zigrinato
  eddiss: () => { const b = new THREE.Mesh(new THREE.SphereGeometry(.5, 20, 12), MAT.steel); b.scale.set(.50, 1.05, .09); b.position.set(0, .46, .06); b.rotation.x = -.20; return [b, pipe([[0, .85, .12], [0, 1.6, .06], [0, 3.2, 0], [0, 5.4, 0]], .085, MAT.steel, 40, 10), turn([[.085, 5.2], [.20, 5.7], [.30, 6.5], [.31, 11.6], [.22, 12.5], [.10, 13.4], [.10, 15.2], [0, 15.3]], MAT.steel_dark, 20)]; },
  // craniotomo: fresa a spirale che sporge sotto l'osso e piedino che la separa dalla dura
  edcran: () => { const r = .085, H = []; for (let i = 0; i <= 60; i++) { const y = -.62 + i / 60 * 1.7, a = i * .62; H.push([Math.cos(a) * r * .9, y, Math.sin(a) * r * .9]); } return [giro(turn([[0, -.66], [r * .8, -.62], [r * .8, 1.9]], MAT.bareSteel, 14), pipe(H, .024, MAT.bareSteel, 160, 5)), pipe([[.05, -.72, 0], [-.10, -.74, 0], [-.24, -.70, 0], [-.27, -.50, 0], [-.27, .9, 0], [-.20, 1.9, 0]], .062, MAT.steel, 50, 10), turn([[.15, 1.7], [.30, 1.9], [.34, 2.4], [.34, 3.4], [.50, 4.0], [.56, 4.6]], MAT.steel, 28), turn([[.56, 4.5], [.62, 4.7], [.62, 14.4], [.54, 15.4], [.30, 15.9], [0, 16]], MAT.bareSteel, 32), ...[6.4, 6.8, 7.2, 7.6].map(y => turn([[.625, y], [.645, y + .05], [.645, y + .18], [.625, y + .23]], MAT.black, 32)), pipe([[0, 15.6, 0], [.1, 18, .1], [3, 23, 3], [12, 24, 9], [24, 20, 14]], .34, MAT.black, 80, 12)]; },
  // guida di Poppen: lamina flessibile smussa con l'occhiello per il filo
  edguide: () => { const b = brick(.34, 1, .05, MAT.steel, 0, 0, 0), g = b.geometry; g.dispose(); b.geometry = (() => { const n = 40, P = [], I = []; for (let i = 0; i <= n; i++) { const k = i / n, y = k * 12 - .35, z = -.55 * Math.pow(Math.max(0, 1 - k * 4), 2), w = .20 * Math.min(1, .35 + k * 14); P.push(-w, y, z, w, y, z, -w, y, z + .05, w, y, z + .05); if (i < n) { const a = i * 4; I.push(a, a + 1, a + 4, a + 1, a + 5, a + 4, a + 2, a + 6, a + 3, a + 3, a + 6, a + 7, a, a + 4, a + 2, a + 2, a + 4, a + 6, a + 1, a + 3, a + 5, a + 3, a + 7, a + 5); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); return q; })(); b.position.set(0, 0, 0); return [b, turn([[0, 9.2], [.42, 9.3], [.48, 9.8], [.48, 15.6], [.40, 16.2], [0, 16.3]], MAT.steel_dark, 24), pipe([[0, .05, .05], [.25, 1.2, .5], [.8, 3.2, 1.4], [1.9, 5.2, 3.2], [3.5, 5.6, 6]], .035, MAT.wire, 60, 6)]; },
  // maniglia della sega a filo: barra da 9 cm e gancio al centro
  edgigli: () => [turn([[0, 8.0], [.30, 8.1], [.42, 8.5], [.40, 9.4], [.33, 10.4], [.33, 14.6], [.40, 15.6], [.42, 16.5], [.30, 16.9], [0, 17]], MAT.steel, 28), turn([[.34, 12.1], [.44, 12.2], [.44, 12.8], [.34, 12.9]], MAT.steel_dark, 24)],
  edoxy: () => { const n = 18, P = [], I = []; for (let i = 0; i <= n; i++) { const k = i / n * 2 - 1; for (const s of [-1, 1]) P.push(k * 1.05 + .15, -.12 + .16 * k * k + .05 * Math.sin(i * 1.3 + s), s * (.36 + .03 * Math.sin(i * 2.1 + s))); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return [new THREE.Mesh(g, std({ color: 0xe6d5b2, roughness: .95, side: THREE.DoubleSide }))]; },
  edtoppa: () => { const n = 24, P = [0, -.10, 0], I = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = 1 + .05 * Math.sin(a * 3 + 1); P.push(Math.cos(a) * .95 * r + .1, -.10 + .10 * Math.cos(a * 2) + .04 * Math.sin(a * 5), Math.sin(a) * .58 * r); if (i < n) I.push(0, i + 2, i + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return [new THREE.Mesh(g, std({ color: 0xd9a48c, roughness: .55, clearcoat: .5, side: THREE.DoubleSide }))]; },
  edspat: () => { const b = brick(.95, 9.5, .05, MAT.steel, 0, 4.7, 0), P = b.geometry.attributes.position; void P; const e = new THREE.Mesh(new THREE.CylinderGeometry(.475, .475, .05, 28), MAT.steel); e.rotation.x = Math.PI / 2; return [b, e, turn([[0, 9.2], [.30, 9.3], [.30, 13.8], [0, 14]], MAT.steel, 20)]; },
  edplate: () => [turn([[.16, -.06], [.72, -.10], [.80, -.05], [.80, .0], [.16, .04]], MAT.wire, 30), ...[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + .4, m = new THREE.Mesh(new THREE.CylinderGeometry(.10, .10, .05, 14), MAT.bareSteel); m.position.set(Math.cos(a) * .58, .0, Math.sin(a) * .58); return m; })],
  // cucitrice per cute: testa stretta, impugnatura a pistola di plastica
  edstap: () => { const p = std({ color: 0xeef0ef, roughness: .42, clearcoat: .4 }), q = std({ color: 0x3c8f8a, roughness: .45, clearcoat: .4 }), m = brick(1.0, 6.5, .9, p, 0, 15.2, -1.2); m.rotation.x = -.5; return [brick(.62, 1.5, .42, p, 0, .75, 0), brick(.55, .12, .36, MAT.steel, 0, .03, 0), brick(.74, 5.5, .8, p, 0, 4.1, 0), turn([[0, 6.4], [.42, 6.6], [.46, 7.4], [.44, 15.4], [.5, 16.6], [.3, 17.2], [0, 17.3]], p, 26), brick(.34, 7.2, .34, q, 0, 11.4, .72), void m].filter(Boolean); },
});
export class Hand {
  constructor(got) {
    this.root = new THREE.Group(); this.hold = new THREE.Group(); this.root.add(this.hold); this.src = {}; this.tools = {};
    got.tools.scene.traverse(o => { if (o.isMesh || o.children?.length) { if (o.isMesh) { o.material = MAT[o.material.name] || MAT.steel; o.castShadow = true; } } }); got.tools.scene.children.slice().forEach(o => this.src[o.name] = o);
    const dn = new Set(); for (const n in this.src) { const L = LONG[n.replace(/_[ab]$/, '')]; if (L) this.src[n].traverse(o => { const g = o.isMesh && o.geometry; if (!g || dn.has(g)) return; dn.add(g); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setY(i, y + L[2] * clamp((y - L[0]) / (L[1] - L[0]), 0, 1)); } P.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); }); }
    this.#skin(got); for (const k in TOOLS) this.tools[k] = this.make(k); this.fr = frame(this); this.poses = {}; for (const k in GRIP) this.poses[k] = fingers(this, k); this.set('mano'); this.#left();
  }
  make(k) {
    const t = TOOLS[k], g = new THREE.Group(), add = n => { const o = this.src[n]?.clone(); if (o) { o.position.set(0, 0, 0); g.add(o); } return o; };
    if (t.node) { if (this.src[t.node]) add(t.node); else { g.a = this.#pivot(g, add(t.node + '_a'), t.piv || 0); g.b = this.#pivot(g, add(t.node + '_b'), t.piv || 0); } }
    if (t.needle) { const n = add('needle'); n.scale.setScalar(t.needle === 'silk' || t.needle === 'wire' ? 1.25 : k === 'p30' ? 1.15 : k === 'p50' ? .8 : k === 'p60' || k === 'p70' ? .62 : .95); n.position.set(0, .3, 0); g.needle = n; const m = t.needle === 'wire' ? MAT.wire : MAT[t.needle]; g.add(pipe([[.6, .3, 0], [1.4, -.1, .3], [2.6, .4, 1.2], [4.6, 2, 2.2], [9, 3, 7]], t.needle === 'wire' ? .04 : .018, m, 40, 6)); }
    if (t.extra === 'tape') g.add(pipe([[0, 0, 0], [.4, -1.2, .2], [1.8, -1.4, .8], [3.6, .4, 2.2], [8, 2, 7]], .13, MAT.cotton, 50, 6));
    if (t.extra === 'canArt') g.add(pipe([[-.9, .2, -.3], [-.2, .3, 0], [0, 1.6, 0], [0, 5, 0], [0, 11, 0], [2, 17, 1], [9, 22, 4], [22, 22, 8]], .38, tubeMat([.36, .012, .01])));
    if (t.extra === 'canVen') g.add(pipe([[.2, -.6, 1.3], [0, .1, .4], [0, 1.6, 0], [0, 6, 0], [0, 12, 0], [2, 18, 1], [9, 23, 4], [22, 23, 8]], .5, tubeMat([.13, .006, .012])));
    if (t.extra === 'vent' || t.extra === 'drain') { const r = t.extra === 'vent' ? .2 : .45; g.add(pipe([[0, 0, 0], [0, 2, 0], [0, 7, 0], [0, 12, 0], [2, 17, 1], [9, 21, 4], [22, 21, 8]], r, t.extra === 'vent' ? tubeMat([.3, .01, .01], 0) : std({ color: 0xe9ecea, roughness: .3, clearcoat: .5, transparent: true, opacity: .8 }))); }
    if (VASC[t.extra]) g.add(...VASC[t.extra]());
    g.spin = g.getObjectByName('spin'); g.traverse(o => { o.frustumCulled = false; if (o.isMesh) o.castShadow = true; }); return g;
  }
  #pivot(g, o, y) { const p = new THREE.Group(); p.position.y = y; o.position.y = -y; p.add(o); g.add(p); return p; }
  #skin(got) {
    const s = got.hand.scene; s.scale.setScalar(100); s.updateMatrixWorld(true); this.b = {}; s.traverse(o => { if (o.isBone || F.concat('wrist').some(f => o.name.startsWith(f))) this.b[o.name] = o; if (o.isSkinnedMesh) this.mesh = o; });
    const w = this.b.wrist; for (const f of F) { let par = w; for (const j of J) { const n = this.b[`${f}-${j}`]; if (!n) continue; par.attach(n); par = n; } }
    this.rest = {}; for (const k in this.b) this.rest[k] = this.b[k].quaternion.clone();
    const glove = (k, sc) => { const m = std({ color: 0xdcc6a0, roughness: .36, clearcoat: .7, clearcoatRoughness: .22, sheen: .25, sheenColor: new THREE.Color(.6, .45, .3), sheenRoughness: .5 }); m.customProgramCacheKey = () => 'glove' + k;
      m.onBeforeCompile = q => { Object.assign(q.uniforms, this.un); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=position*${sc.toFixed(1)}${k ? '+vec3(0.,2.,0.)' : ''};`);
        q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform float uBl;uniform sampler2D uN,uN2;${BLOOD}\nvec3 tr(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.yz).rgb*w.x+texture2D(t,p.zx).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
          varying vec3 vNg; vec3 gw; float hh(vec3 p){vec3 a=tr(uN,p*vec3(.16,.055,.16),gw),c=tr(uN2,p*vec3(.10,.24,.10),gw);return tr(uN2,p*vec3(.075,.035,.075)+.5,gw).b*.16+c.b*.085+smoothstep(.40,.80,tr(uN2,p*vec3(.022,.075,.022)+.3,gw).g)*.040+a.r*.012;}`)
          .replace('#include <map_fragment>', `gw=pow(abs(normalize(vNg)),vec3(3.)); gw/=gw.x+gw.y+gw.z; vec3 n1=tr(uN,vP*.085,gw),n2=tr(uN2,vP*.23,gw); float tipz=smoothstep(1.,-9.,vP.y); float strk=tr(uN,vP*vec3(.20,.045,.20)+.2,gw).r;
            // lattice sottile: la pelle traspare un poco, piu' chiaro dove tira
            diffuseColor.rgb*=mix(vec3(.93,.84,.76),vec3(1.05,1.04,1.02),smoothstep(.3,.7,n1.r*.6+tr(uN2,vP*.05,gw).b*.4)); diffuseColor.rgb*=.95+.08*n2.g;
            float amt=uBl*(.42+.95*tipz)+(n1.r-.5)*1.15+(strk-.5)*.75+(n2.g-.5)*.34-.52; float th=max(0.,amt)*.062*smoothstep(.02,.12,uBl); float spk=smoothstep(.80,.88,tr(uN2,vP*.27+.4,gw).g+.10*uBl)*smoothstep(.02,.2,uBl)*.020; th=max(th,spk);
            float crs=smoothstep(.55,.2,tr(uN2,vP*vec3(.10,.24,.10),gw).b); th*=1.+.5*crs; float bC=smoothstep(.004,.026,th); diffuseColor.rgb=bloodCol(diffuseColor.rgb,th);`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.10,bC);')
          .replace('#include <normal_fragment_maps>', `vec3 nSm=normal; { vec3 dx=dFdx(vP),dy=dFdy(vP); float h0=hh(vP)+th*.35,hx=hh(vP+dx)-hh(vP),hy=hh(vP+dy)-hh(vP); hx+=dFdx(th)*.5; hy+=dFdy(th)*.5; vec3 sp=-vViewPosition,sx=dFdx(sp),sy=dFdy(sp),R1=cross(sy,normal),R2=cross(normal,sx); float dt=dot(sx,R1); normal=normalize(abs(dt)*normal-sign(dt)*(hx*R1+hy*R2)); }`)
          .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,.75));')
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat=mix(material.clearcoat,1.,bC); material.clearcoatRoughness=mix(material.clearcoatRoughness,.05,bC);')
          .replace('#include <aomap_fragment>', '{ float fr=pow(1.-clamp(dot(nSm,normalize(vViewPosition)),0.,1.),2.2); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.62,.42)*fr*.22; }');
        q.vertexShader = q.vertexShader.replace('varying vec3 vP;', 'varying vec3 vP,vNg;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvNg=normal;'); }; return m; };
    this.un = { ...U, uBl: { value: 0 } }; const m = glove(0, 100);
    this.mesh.material = m; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.arm = new THREE.Group(); this.arm.add(s); this.root.add(this.arm);
    // manica del camice, rigida al polso: polsino a coste e telo
    const cloth = std({ color: 0x2b7f97, roughness: .92, sheen: .4, side: THREE.DoubleSide }), cuff = std({ color: 0xe7e6e0, roughness: .95, side: THREE.DoubleSide }); this.sleeve = new THREE.Group();
    const lathe = (pts, n, fold, mat) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), k = 1 + fold * (Math.sin(a * 3 + y * .5) * .05 + Math.sin(y * 1.7 + a * 2) * .035 + Math.sin(a * 7 - y * .9) * .018); P.setXYZ(i, x * k, y, z * k * .86); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
    this.sleeve.add(lathe([[2.95, -.5], [3.1, .1], [3.22, .8], [3.3, 2.2], [3.42, 4], [3.5, 5.2], [3.66, 5.5], [3.72, 5.72], [3.62, 5.9], [3.4, 5.8]], 64, .55, glove(1, 1)), lathe(Array.from({ length: 34 }, (_, i) => [i ? 3.55 + i * .115 + .18 * Math.sin(i * .9) : 3.05, 5.0 + i * 1.15]), 64, 1, cloth));
  }
  at(n) { return this.b[n].getWorldPosition(new V3()); }
  // seconda mano, speculare: serve per le piastre
  #left() {
    const m = this.mirror = new THREE.Group(); m.scale.x = -1; m.add(this.armL = clone(this.arm), this.sleeveL = this.sleeve.clone()); this.root.add(m); this.bL = {}; m.traverse(o => { o.frustumCulled = false; if (this.b[o.name]) this.bL[o.name] = o; }); m.visible = false;
  }
  // mette in mano lo strumento k: la presa e' gia' calcolata nel riferimento dello strumento (punta nell'origine, manico verso +Y)
  set(k) {
    const t = TOOLS[k]; this.k = k; this.hold.clear(); this.cur = this.tools[k]; if (!t.free && !t.crank) this.hold.add(this.cur); setPose(this, this.poses[t.grip]); this.mem = {}; this.up = 0; this.gr = null; this.orb0 = this.tdir = null;
    this.root.position.set(0, 0, 0); this.root.quaternion.identity(); this.arm.position.set(0, 0, 0); this.arm.quaternion.identity(); this.arm.scale.setScalar(1); this.root.updateMatrixWorld(true);
    if (t.free) { const th = this.at('thumb-tip'), ix = this.at('index-finger-tip'), ip = this.at('index-finger-phalanx-proximal'), pp = this.at('pinky-finger-phalanx-proximal'), wr = this.at('wrist'), P = th.clone().multiplyScalar(.4).addScaledVector(ix, .6), ax = wr.clone().sub(P).normalize(), side = ip.clone().sub(pp); side.addScaledVector(ax, -side.dot(ax)).normalize(); const z = new V3().crossVectors(side, ax).normalize(); new THREE.Matrix4().makeBasis(side, ax, z).setPosition(P).invert().decompose(this.arm.position, this.arm.quaternion, this.arm.scale); this.yaw = -.9; }
    else { gripM(t.grip).decompose(this.arm.position, this.arm.quaternion, this.arm.scale); this.arm.position.y += t.ext || 0; this.armX = this.arm.position.x; this.root.updateMatrixWorld(true); const f = this.at('wrist').sub(this.at('middle-finger-phalanx-proximal')); this.yaw = t.yaw ?? Math.atan2(f.z, f.x) - (t.via ?? (t.crank ? .6 : .9)); }
    this.root.updateMatrixWorld(true); const w2 = this.at('wrist'), d = w2.clone().sub(this.at('middle-finger-phalanx-proximal')).normalize(); if (!this.sleeve.parent) this.root.add(this.sleeve); this.sleeve.position.copy(w2).addScaledVector(d, -1.2); this.sleeve.quaternion.setFromUnitVectors(new V3(0, 1, 0), d); this.arm.updateMatrix(); this.armI = this.arm.matrix.clone().invert(); this.spr = 0; this.sl = 0; this.pl = null; this.y0 = [this.arm.position.y, this.sleeve.position.y]; this.fresh = 1; this.foreN = d.clone(); this.palmN = this.fr.n.clone().applyQuaternion(this.arm.quaternion).normalize(); this.probe = Object.keys(this.b).map(n => [this.at(n), /metacarpal|wrist/.test(n) ? 1.35 : .8]); for (const [l, r] of [[3, 2.9], [8, 3.6], [13, 4.1], [19, 4.6]]) this.probe.push([w2.clone().addScaledVector(d, l), r]); this.probe.top = this.at('index-finger-phalanx-distal').y; if (t.two) this.probe.push(...this.probe.map(([p, r]) => [new V3(-p.x, p.y, p.z), r]));
    if (this.mirror) { this.mirror.visible = !!t.two; if (t.two) { for (const n in this.bL) this.bL[n].quaternion.copy(this.b[n].quaternion); for (const [a, b] of [[this.armL, this.arm], [this.sleeveL, this.sleeve]]) { a.position.copy(b.position); a.quaternion.copy(b.quaternion); } } }
  }
  // seconda mano all'altro capo di uno strumento a due maniglie: d = direzione fra le due mani, D = distanza, via = da dove arriva l'avambraccio
  pair(d, D, f) {
    const m = this.mirror, t = TOOLS[this.k]; if (!t.pair) { if (m.position.lengthSq()) { m.position.set(0, 0, 0); m.quaternion.identity(); } return; } const a = Math.atan2(d.z, d.x), psi = (t.via ?? .9) - Math.atan2(f.z, f.x) + this.yaw, Y = new V3(0, 1, 0);
    this.root.quaternion.setFromAxisAngle(Y, psi); m.quaternion.setFromAxisAngle(Y, -2 * psi - 2 * a); m.position.copy(D).applyAxisAngle(Y, -psi); m.visible = true; this.rise = 0;
    if (this.pk !== this.k) { this.pk = this.k; } for (const n in this.bL) this.bL[n].quaternion.copy(this.b[n].quaternion); for (const [x, y] of [[this.armL, this.arm], [this.sleeveL, this.sleeve]]) { x.position.copy(y.position); x.quaternion.copy(y.quaternion); }
  }
  // sceglie come arrivare sul punto: costo = cm dentro il campo + quanto la mano copre la visuale + posa innaturale. eye = camera
  plan(tip, field, eye, dt) {
    const t = TOOLS[this.k], Y = new V3(0, 1, 0), C = Hand.cand ??= (() => { const L = []; for (const th of [14, 27, 40, 52]) for (let f = 0; f < 10; f++) for (let y = 0; y < 12; y++) { const a = th * Math.PI / 180, b = f * Math.PI / 5; L.push({ th, q: new THREE.Quaternion().setFromUnitVectors(Y, new V3(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b))).multiply(new THREE.Quaternion().setFromAxisAngle(Y, y * Math.PI / 6)) }); } return L; })();
    this.wait = (this.wait ?? 0) - dt; if (this.wait > 0 && !this.fresh) return; this.wait = .2; const P = this.probe, m = new THREE.Matrix4(), v = new V3(), ex = tip.x - eye.x, ey = tip.y - eye.y, ez = tip.z - eye.z, D = Math.hypot(ex, ey, ez), nl = this.palmN, fl = this.foreN;
    const J = (c, s) => { const e = m.makeRotationFromQuaternion(c.q).elements; let pen = 0, occ = 0, cov = 0; for (let i = 0; i < P.length; i++) { const p = P[i][0], r = P[i][1], y = p.y + s; v.set(e[0] * p.x + e[4] * y + e[8] * p.z + tip.x, e[1] * p.x + e[5] * y + e[9] * p.z + tip.y, e[2] * p.x + e[6] * y + e[10] * p.z + tip.z); const g = r - field(v); if (g > pen) pen = g; const x = v.x - eye.x, yy = v.y - eye.y, z = v.z - eye.z, l = Math.hypot(x, yy, z), a = Math.acos(clamp((x * ex + yy * ey + z * ez) / (l * D), -1, 1)), w = Math.asin(Math.min(.98, r / l)); const o = (w - a) * D; if (o + 2.6 > occ) occ = o + 2.6; if (o + 8 > 0) cov += o + 8; }
      for (let q = 5; q < P.top + s; q += 1.5) { v.set(e[4] * q + tip.x, e[5] * q + tip.y, e[6] * q + tip.z); const g = .25 - field(v); if (tip.y + q * e[5] > field.top && g > pen) pen = g; }
      const fx = e[0] * fl.x + e[4] * fl.y + e[8] * fl.z, fy = e[1] * fl.x + e[5] * fl.y + e[9] * fl.z, fz = e[2] * fl.x + e[6] * fl.y + e[10] * fl.z, ny = e[1] * nl.x + e[5] * nl.y + e[9] * nl.z;
      return Math.max(0, pen - .05) * 3 + occ * .9 + cov / P.length * .11 + (1 - fx * .55 - fz * .83) * 1.9 + Math.max(0, fy - .55) * 4 + Math.max(0, -.1 - fy) * 4 + Math.max(0, ny - .2) * 2 + Math.abs(c.th - 36) * .012 + (s ? .5 : 0) + (this.pq ? Math.acos(Math.min(1, Math.abs(c.q.dot(this.pq)))) * .5 : 0); };
    let b = null, bc = 1e9, bs = 0; for (const s of t.slide ? [0, t.slide] : [0]) for (const c of C) { const j = J(c, s); if (j < bc) { bc = j; b = c; bs = s; } } if (this.pl && !this.fresh) { const j = J(this.pl, this.ps); if (j < bc + 2) return; } this.pl = b; this.ps = bs; this.pc = bc;
  }
  // punta in posizione, manico verso l'operatore. field(p) = distanza dal campo in cm
  place(tip, yaw = 0, tilt = 0, press = 0, open = 0, field = null, dt = 0, eye = null) {
    const t = TOOLS[this.k], lap = !this.arm.visible, td = lap ? [.92, .72, .30] : (t.dir ? this.tdir || t.dir : this.via), R = this.root, Y = new V3(0, 1, 0), r = new THREE.Quaternion().setFromAxisAngle(Y, yaw + (t.free || td || !eye ? this.yaw : 0)); R.position.copy(tip); const dir = td ? new V3(...td) : t.free ? new V3(.95 + tilt, .95, 1.15) : new V3(.62 + tilt, 1, .72); dir.normalize();
    if (t.free || td || !eye || !field) R.quaternion.setFromUnitVectors(Y, dir).multiply(r);
    else { this.plan(tip, field, eye, dt); const q = this.pq ??= this.pl.q.clone(); if (this.fresh) q.copy(this.pl.q); else q.slerp(this.pl.q, 1 - Math.exp(-dt * 6)); R.quaternion.copy(q).multiply(r); if (t.slide) { this.sl = this.fresh ? this.ps : this.sl + (this.ps - this.sl) * (1 - Math.exp(-dt * 9)); this.arm.position.y = this.y0[0] + this.sl; this.sleeve.position.y = this.y0[1] + this.sl; } this.fresh = 0; }
    if (lap) this.rise = 0; else if (field && !t.free && !t.crank) { const q = R.quaternion, p = new V3(); let c = 0; for (const [v, rr] of this.probe) { p.copy(v); p.y += this.sl; p.applyQuaternion(q).add(tip); c = Math.max(c, rr - field(p)); } c = c < .15 ? 0 : Math.min(press ? .5 : 9, c); const o = this.rise || 0; this.rise = c > o ? o + (c - o) * (1 - Math.exp(-dt * 45)) : o + (c - o) * (1 - Math.exp(-dt * 5)); R.position.y += this.rise; }
    // punta che gira; nel trapano a mano la mano segue la manovella
    if (t.spin && this.cur?.spin) { const a = this.ang || 0; this.cur.spin.rotation.y = -a; if (t.orbit) { const x = Math.cos(a) * t.orbit, z = Math.sin(a) * t.orbit, o = this.orb0 ??= [this.arm.position.clone(), this.sleeve.position.clone()]; this.arm.position.set(o[0].x + x, o[0].y, o[0].z + z); this.sleeve.position.set(o[1].x + x, o[1].y, o[1].z + z); } }
    if (this.cur?.a && t.open) { this.cur.a.rotation.z = open * t.open; this.cur.b.rotation.z = -open * t.open; }
    if (t.two) { this.cur.a.position.x = open; this.cur.b.position.x = -open; this.arm.position.x = open + this.armX; this.sleeve.position.x += open - (this.spr || 0); this.spr = open; this.armL.position.x = this.arm.position.x; this.sleeveL.position.x = this.sleeve.position.x; }
  }
  // mano libera: si alza quanto serve per non entrare nel campo e le dita si appoggiano sulla superficie. field(p) = distanza in cm
  rest_(field, dt) {
    const dts = Math.min(dt, .05);
    setPose(this, this.poses.libera); this.root.updateMatrixWorld(true); const m = this.arm.matrixWorld, p = new V3(), S = this.fr.palm, d0 = this.wdir ??= this.fr.w.clone().sub(this.fr.m).normalize(); let up = 0; const need = (r, q) => { for (let i = 0; i < 4; i++) { const e = r - field(q); if (e <= .04) break; up += e * 1.05; q.y += e * 1.05; } };
    for (const [q, r] of S) { p.copy(q).applyMatrix4(m); p.y += up; need(r, p); } for (const l of [4, 8, 13, 19]) { p.copy(this.fr.w).addScaledVector(d0, l).applyMatrix4(m); p.y += up; need(3.4 + l * .05, p); }
    const o = this.up || 0; this.up = this.fresh ? up : o + (up - o) * (1 - Math.exp(-dts * (up > o ? 16 : 6))); this.fresh = 0; this.root.position.y += this.up; this.root.updateMatrixWorld(true);
    // Probe extra vertical clearance without snapping finger memory, then smoothly apply finger relax ONCE at final height
    const baseY = this.root.position.y;
    let y = 0; for (let i = 0; i < 3; i++) { const I = relax(this, field, this.poses.libera, this.mem, dts, true), e = Math.max(...Object.values(I)); if (e < .06) break; y += e; this.root.position.y = baseY + y; this.root.updateMatrixWorld(true); }
    const f = this.fu || 0, g = f + (y - f) * (1 - Math.exp(-dts * (y > f ? 14 : 6)));
    this.fu = g; this.root.position.y = baseY + g; this.root.updateMatrixWorld(true);
    relax(this, field, this.poses.libera, this.mem, dts, false);
  }
  // mano che palpa: dita verso il capo, palmo in giu', l'indice sulla pelle nel punto p. Il polso si alza quanto serve per non entrare nel corpo
  tocca_(p, field, dt) {
    const R = this.root, t = this.at('index-finger-tip'), w = this.at('wrist'), a = t.clone().sub(w).normalize(), n = this.fr.n.clone().transformDirection(this.arm.matrixWorld), M = (x, y) => { y.addScaledVector(x, -y.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(x, y, new V3().crossVectors(x, y)); }, B = M(a, n).invert(), c = p.clone(); c.y -= field(p) - .74;
    const S = this.fr.palm.map(([q, r]) => [q.clone().applyMatrix4(this.arm.matrixWorld), r]), d0 = w.clone().sub(this.at('middle-finger-phalanx-proximal')).normalize(); for (const l of [2, 6, 11, 17]) S.push([w.clone().addScaledVector(d0, l), 3.1]); const m = new THREE.Matrix4(), v = new V3(); let e = .12;
    for (; e < .95; e += .07) { m.copy(M(new V3(-.40 * Math.cos(e), -Math.sin(e), -.92 * Math.cos(e)).normalize(), new V3(0, -1, 0))).multiply(B); if (!S.some(([q, r]) => { v.copy(q).sub(t).applyMatrix4(m).add(c); return field(v) < r - .25; })) break; }
    this.pal = this.pal === undefined ? e : this.pal + (e - this.pal) * (1 - Math.exp(-Math.min(dt, .05) * 8)); e = this.pal; m.copy(M(new V3(-.40 * Math.cos(e), -Math.sin(e), -.92 * Math.cos(e)).normalize(), new V3(0, -1, 0))).multiply(B);
    R.position.sub(t).applyMatrix4(m).add(c); R.quaternion.premultiply(new THREE.Quaternion().setFromRotationMatrix(m)); R.updateMatrixWorld(true);
  }
  // aggancia la mano a un oggetto (matrice m): si avvicina da fuori, poi chiude le dita
  grab(k, m, dt) {
    let g = this.gr; if (k && (!g || g.k !== k)) g = this.gr = { k, w: 0 }; if (!g) return; if (k) g.m = m.clone(); g.w += ((k ? 1 : 0) - g.w) * (1 - Math.exp(-dt * (k ? 11 : 6))); if (k && g.w > .985) g.w = 1; if (!k && g.w < .01) { this.gr = null; return; }
    const T = g.m.clone(); if (!TOOLS[this.k].crank) T.multiply(gripM(g.k)).multiply(this.armI); const p = new V3(), q = new THREE.Quaternion(), s = new V3(); T.decompose(p, q, s); const e = g.w * g.w * (3 - 2 * g.w); p.addScaledVector(g.out ??= new V3(.5, .8, .35), (1 - e) * 4.5); this.root.position.lerp(p, e); this.root.quaternion.slerp(q, e);
    if (!TOOLS[this.k].crank) { const u = clamp((g.w - .5) / .45, 0, 1); mixPose(this, snap(this), this.poses[g.k], u * u * (3 - 2 * u)); }
  }
}
