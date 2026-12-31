// Paziente: cuore, monconi, ferita sternale, pericardio, teli. Coordinate in cm (+x sinistra del paziente, +y su, -z testa).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { U, BLOOD, tissue, heartUniforms } from './tissue.js';
const V3 = THREE.Vector3, { clamp, lerp, smoothstep } = THREE.MathUtils;
export const X0 = -2, XM = -.9, Z0 = -10.2, Z1 = 8.8, WB = 6.6;   // linea mediana, centro del campo aperto, giugulo, xifoide
export const profile = z => { const t = (z - Z0) / (Z1 - Z0); return t <= 0 || t >= 1 ? 0 : Math.pow(1 - Math.pow(Math.abs(2 * t - 1), 2.7), .55); };

export async function loadAll(base, onp) {
  const L = new GLTFLoader(), files = ['anatomy', 'tools', 'hand', 'drape'], got = {}; let tot = 0;
  const tick = b => { tot += b; onp?.(tot / 9952907); };
  const buf = async f => { const r = await fetch(base + f); if (!r.ok) throw Error(f + ' ' + r.status); if (!r.body) { const b = await r.arrayBuffer(); tick(b.byteLength); return b; } const rd = r.body.getReader(), c = []; for (;;) { const { done, value } = await rd.read(); if (done) break; c.push(value); tick(value.length); } return new Blob(c).arrayBuffer(); };
  await Promise.all([...files.map(async f => { const s = atob(JSON.parse(new TextDecoder().decode(await buf(f + '-3d.json'))).dati), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); got[f] = await L.parseAsync(b.buffer, ''); }), ...['anatomy.json', 'skin.json'].map(async f => { got[f.split('.')[0] + 'J'] = JSON.parse(new TextDecoder().decode(await buf(f))); }),
    ...['noise', 'noise2'].map(async f => { const bm = await createImageBitmap(new Blob([await buf(f + '.png')], { type: 'image/png' }), { colorSpaceConversion: 'none' }); const t = new THREE.Texture(bm); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; got[f] = t; })]);
  return got;
}
const grid = (m, k) => (x, z) => { const a = clamp((x - m.x0) / (m.x1 - m.x0) * (m.nx - 1), 0, m.nx - 1.001), b = clamp((z - m.z0) / (m.z1 - m.z0) * (m.nz - 1), 0, m.nz - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, g = m[k], q = i * m.nz + j; return (g[q] * (1 - u) + g[q + m.nz] * u) * (1 - v) + (g[q + 1] * (1 - u) + g[q + m.nz + 1] * u) * v; };

export class Patient {
  constructor(got) {
    this.g = new THREE.Group(); this.info = got.anatomyJ; const sk = got.skinJ;
    U.uN.value = got.noise; U.uN2.value = got.noise2;
    this.top = grid(this.info.maps, 'top'); this.bot = grid(this.info.maps, 'bot'); this.mask = grid(this.info.maps, 'mask');
    const skg = grid({ x0: sk.x0, x1: sk.x0 + sk.nx - 1, nx: sk.nx, z0: sk.z0, z1: sk.z0 + sk.nz - 1, nz: sk.nz, y: sk.y }, 'y');
    const st = this.info.sternum; this.bone = z => { const f = clamp((z - st.z[0]) / .5, 0, st.z.length - 1.001), i = f | 0; return lerp(st.front[i], st.front[i + 1], f - i); };
    this.skin = (x, z) => Math.max(skg(x, z), this.bone(clamp(z, -9.5, 8)) + 1.25 - .02 * (x - X0) ** 2);
    this.o = { s: 0, b: 0, p: 0, scalp: Z0, saw: Z0, peri: Z0, close: -99 }; this.parts = {};
    this.#heart(got); this.#vessels(got); this.#wound(); this.#peri(); this.#drape(got); this.#sac(); this.refresh();
  }
  #mesh(geo, mat, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }
  #heart(got) {
    const s = got.anatomy.scene, geo = n => { let r; s.traverse(o => { if (o.isMesh && (o.name === n || o.parent?.name === n)) r = o.geometry; }); return r; }; this.geo = geo;
    const av = this.info.av;
    const make = (dil) => {
      const g = new THREE.Group(), un = heartUniforms(); un.uBOn = { value: dil ? 1 : 0 }; un.uC0.value.fromArray(av.p); un.uAx.value.fromArray(av.n); un.uDil.value = dil;
      const h = this.#mesh(geo('heart'), tissue('heart', un, { side: THREE.DoubleSide, bump: 1.1 }));
      const a = this.#mesh(geo('cor_a'), tissue('coro', { ...un, uCa: { value: new THREE.Color(.52, .10, .05) }, uCb: { value: new THREE.Color(.72, .30, .15) } })), v = this.#mesh(geo('cor_v'), tissue('coro', { ...un, uCa: { value: new THREE.Color(.13, .015, .04) }, uCb: { value: new THREE.Color(.26, .05, .08) } }));
      const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); h.frustumCulled = a.frustumCulled = v.frustumCulled = false;
      g.add(h, a, v); g.un = un; g.body = h; this.g.add(g); return g;
    };
    this.sick = make(1); this.donor = make(0); this.donor.visible = false; this.donor.un.uPallor.value = 1; this.donor.un.uFill.value = 0;
  }
  #vessels(got) {
    const col = (a, b, f = 1) => ({ uCa: { value: new THREE.Color(...a) }, uCb: { value: new THREE.Color(...b) }, uFib: { value: f } }), ds = { side: THREE.DoubleSide };
    const P = { ao: col([.40, .13, .075], [.66, .33, .20]), pa: col([.34, .10, .075], [.56, .25, .17]), svc: col([.085, .014, .03], [.24, .055, .07], .7), ivc: col([.09, .012, .025], [.25, .055, .06], .7), la: col([.32, .07, .045], [.54, .20, .13], .5) };
    for (const k in P) { const ao = this.geo('st_' + k).attributes._w; for (let i = 0; i < ao.count; i++) ao.setW(i, Math.max(ao.getW(i), k === 'ivc' || k === 'svc' ? .72 : .4)); const m = this.#mesh(this.geo('st_' + k), tissue('vessel', P[k], ds)); this.parts[k] = m; this.g.add(m); }
  }
  #wound() {
    // sezione: [strato, punti]. 0 cute, 1 derma, 2 grasso, 3 periostio, 4 osso spugnoso, 5 faccia posteriore
    const NV = 170, prof = []; for (let i = 0; i <= 12; i++) prof.push([0, i / 12]); for (let i = 1; i <= 3; i++) prof.push([.8 + i * .13, i / 3]); for (let i = 0; i <= 8; i++) prof.push([1.4 + i * .11, i / 8]);
    for (let i = 0; i <= 2; i++) prof.push([2.5 + i * .12, i / 2]); for (let i = 0; i <= 7; i++) prof.push([3 + i * .1, i / 7]); for (let i = 0; i <= 6; i++) prof.push([3.8 + i * .16, i / 6]); for (let i = 0; i <= 2; i++) prof.push([5, i / 2]);
    const nu = prof.length; this.w = { NV, nu, prof }; const g = new THREE.BufferGeometry(), n = NV * nu * 2, idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const L = new Float32Array(n), W = new Float32Array(n * 4);
    for (let s = 0; s < 2; s++) for (let v = 0; v < NV; v++) for (let u = 0; u < nu; u++) { const i = (s * NV + v) * nu + u; L[i] = prof[u][0]; W.set([0, 0, 0, prof[u][0] < 1 ? 1 : prof[u][0] < 3 ? .9 : .8], i * 4); if (v < NV - 1 && u < nu - 1) { const a = i, b = i + 1, c = i + nu, d = c + 1; s ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); } }
    g.setAttribute('aL', new THREE.BufferAttribute(L, 1)); g.setAttribute('_w', new THREE.BufferAttribute(W, 4)); g.setIndex(idx);
    this.wound = this.#mesh(g, tissue('wound', {}, { side: THREE.DoubleSide, wet: .75, ccr: .2 })); this.wound.frustumCulled = false; this.g.add(this.wound);
    // culla pericardica
    const NC = 84, NK = 34, c = new THREE.BufferGeometry(), ix2 = []; this.c = { NC, NK };
    c.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NC * (NK * 2 + 1) * 3), 3)); const w2 = new Float32Array(NC * (NK * 2 + 1) * 4), row = NK * 2 + 1;
    for (let v = 0; v < NC; v++) for (let u = 0; u < row; u++) { const i = v * row + u, k = Math.abs(u - NK) / NK; w2.set([0, 0, 0, lerp(.42, 1, k ** 2.2)], i * 4); if (v < NC - 1 && u < row - 1) ix2.push(i, i + row, i + 1, i + 1, i + row, i + row + 1); }
    c.setAttribute('_w', new THREE.BufferAttribute(w2, 4)); c.setIndex(ix2); this.periUn = { uTent: { value: 0 } };
    this.cradle = this.#mesh(c, tissue('peri', this.periUn, { side: THREE.DoubleSide, wet: 1, ccr: .13, bump: 1.2 })); this.cradle.frustumCulled = false; this.g.add(this.cradle);
    this.hull = Array.from({ length: 60 }, (_, i) => { const z = lerp(-10, 9, i / 59); let a = 99, b = -99; for (let x = -9; x <= 9; x += .25) if (this.mask(x, z) > .35) { a = Math.min(a, x); b = Math.max(b, x); } return a > b ? [XM - 1.4, XM + 1.4] : [a, b]; });
    for (let k = 0; k < 6; k++) this.hull = this.hull.map((h, i, A) => { const p = A[Math.max(0, i - 1)], n = A[Math.min(59, i + 1)]; return [(p[0] + h[0] * 2 + n[0]) / 4, (p[1] + h[1] * 2 + n[1]) / 4]; });
    const bk = new THREE.Mesh(new THREE.PlaneGeometry(15, 22), new THREE.MeshBasicMaterial({ color: new THREE.Color(.012, .002, .0015) })); bk.rotation.x = -Math.PI / 2; bk.position.set(XM, -9.4, -.8); this.back = bk; this.g.add(bk); const cap = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(.17, .022, .014), roughness: .5, clearcoat: .6, side: THREE.DoubleSide }); for (const [z, h] of [[Z0 - .75, 0], [Z1 + .8, 0]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), cap); const yt = this.bone(clamp(z, -9.5, 8)) + .1; q.position.set(XM - z * 0 - h, yt - 4.5, z); q.receiveShadow = true; bk.add(q); q.position.sub(bk.position); q.position.applyAxisAngle(new V3(1, 0, 0), Math.PI / 2); q.rotation.x = Math.PI / 2; }
    // pozza di sangue nel cavo: lo spessore viene dal campo di altezze, quindi la riva segue i tessuti
    const pg = new THREE.PlaneGeometry(17, 20.5, 1, 1); pg.rotateX(-Math.PI / 2); const pm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, clearcoat: 1, clearcoatRoughness: .02, transparent: true, depthWrite: false, envMapIntensity: 1.15 }); this.poolUn = { uBeat: { value: 0 } };
    pm.onBeforeCompile = q => { Object.assign(q.uniforms, U, this.poolUn); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xyz;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vQ;uniform sampler2D uN,uN2;uniform float uTime,uBeat;${BLOOD}
        float wv(vec2 p){float t=uTime;float r=length(p-vec2(.2,.6));return texture2D(uN2,p*.045+vec2(t*.011,t*.007)).g*.016+texture2D(uN2,p*.021-vec2(t*.006,-t*.010)).b*.16+sin(r*3.1-t*7.)*.011*uBeat*exp(-r*.10);}`)
        .replace('#include <map_fragment>', `vec2 hu=(vQ.xz-uBR.xy)*uBR.zw; float tk=vQ.y-texture2D(uHM,hu).r+(texture2D(uN,vQ.xz*.12).r-.5)*.10; if(tk<.005)discard; diffuseColor.rgb=mix(vec3(.26,.010,.007),vec3(.060,.0018,.0016),smoothstep(.02,.55,tk)); diffuseColor.a=1.-exp(-tk*11.);
          float foam=smoothstep(.74,.80,texture2D(uN2,vQ.xz*.19+uTime*.002).g)*smoothstep(.35,.05,tk); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.06,.045),foam*.35);`)
        .replace('#include <normal_fragment_maps>', `{ vec2 e=vec2(.14,0.); float a=wv(vQ.xz); vec3 g=vec3(a-wv(vQ.xz+e.xy),0.,a-wv(vQ.xz+e.yx))/e.x; float men=smoothstep(.20,.0,tk); vec2 hx=vec2(uBTx.x*3.,0.),hy=vec2(0.,uBTx.y*3.); g.xz+=clamp(vec2(texture2D(uHM,hu-hx).r-texture2D(uHM,hu+hx).r,texture2D(uHM,hu-hy).r-texture2D(uHM,hu+hy).r),-1.,1.)*men*.55; normal=normalize(normal+(viewMatrix*vec4(g,0.)).xyz); }`)
        .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;').replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        { vec3 q0=dFdx(normal),q1=dFdy(normal); float vr=min(.35*(dot(q0,q0)+dot(q1,q1)),.05); material.roughness=pow(pow(material.roughness,4.)+vr,.25); material.clearcoatRoughness=pow(pow(material.clearcoatRoughness,4.)+vr,.25); }`); };
    this.pool = new THREE.Mesh(pg, pm); this.pool.position.set(XM - .1, -8.4, 0); this.pool.receiveShadow = true; this.pool.renderOrder = 2; this.g.add(this.pool);
  }
  // superficie del sacco pericardico chiuso: tesa sopra il cuore dilatato e l'aorta ascendente
  #sac() {
    const S = .2, X = -11, Z = -11, N = 111, un = this.sick.un, c0 = un.uC0.value, ax = un.uAx.value, dil = un.uDil.value; let H = new Float32Array(N * N).fill(-9); const v = new THREE.Vector3(), r = new THREE.Vector3();
    const put = (x, y, z) => { const i = Math.round((x - X) / S), j = Math.round((z - Z) / S); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const m = i + a, n = j + b; if (m < 0 || n < 0 || m >= N || n >= N || a * a + b * b > 5) continue; const k = n * N + m; if (y > H[k]) H[k] = y; } };
    const keep = this.shell = { sick: [], donor: [] }; const add = (o, heart) => { o.updateMatrixWorld(true); o.traverse(m => { const g = m.geometry?.attributes; if (!g?.position) return; for (let i = 0; i < g.position.count; i++) { v.fromBufferAttribute(g.position, i); if (heart) { const w = g._w ? g._w.getY(i) : 0; v.sub(c0); let h = v.dot(ax); r.copy(v).addScaledVector(ax, -h); r.multiplyScalar(1 + dil * w * .17); h *= 1 + dil * w * .10; v.copy(c0).addScaledVector(ax, h).add(r); if (i % 5 === 0) keep.sick.push(v.x, v.y, v.z); v.y += .12; } else if (v.z < -8) continue; put(v.x, v.y, v.z); } }); };
    add(this.sick, 1); add(this.parts.ao); add(this.parts.pa); this.donor.traverse(m => { const g = m.geometry?.attributes.position; if (g) for (let i = 0; i < g.count; i += 5) keep.donor.push(g.getX(i), g.getY(i), g.getZ(i)); });
    for (let k = 0; k < 10; k++) { const G = new Float32Array(H); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const q = j * N + i, m = (H[q - 1] + H[q + 1] + H[q - N] + H[q + N]) / 4; G[q] = Math.max(H[q] - .02, m); } H = G; }
    const get = H => (x, z) => { const u = clamp((x - X) / S, 0, N - 1.01), w = clamp((z - Z) / S, 0, N - 1.01), i = u | 0, j = w | 0, a = u - i, b = w - j, q = j * N + i; return lerp(lerp(H[q], H[q + 1], a), lerp(H[q + N], H[q + N + 1], a), b); }; this.topS = get(H);
  }
  #peri() {
    const NV = 90, NU = 22, g = new THREE.BufferGeometry(), n = NV * NU * 2, idx = []; this.p = { NV, NU }; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const W = new Float32Array(n * 4).fill(0).map((_, i) => i % 4 === 3 ? 1 : 0);
    for (let s = 0; s < 2; s++) for (let v = 0; v < NV - 1; v++) for (let u = 0; u < NU - 1; u++) { const a = (s * NV + v) * NU + u, b = a + 1, c = a + NU, d = c + 1; s ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
    g.setAttribute('_w', new THREE.BufferAttribute(W, 4)); g.setIndex(idx); this.peri = this.#mesh(g, tissue('peri', this.periUn, { side: THREE.DoubleSide, wet: 1, ccr: .12 })); this.peri.frustumCulled = false; this.g.add(this.peri);
  }
  #drape(got) {
    let geo; got.drape.scene.traverse(o => { if (o.isMesh) geo = o.geometry; });
    const W = this.win = [-10.9, 7.3, -12.1, 10.7], cloth = this.cloth = (o) => { const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(...o.c), roughness: o.r ?? .9, sheen: o.s ?? .5, sheenRoughness: .6, sheenColor: new THREE.Color(...(o.sc || [.12, .3, .36])), side: THREE.DoubleSide }), un = { uBOn: { value: o.b ?? 1 }, uPre: { value: 0 } }; m.un = un; m.customProgramCacheKey = () => 'cloth' + o.k;
      m.onBeforeCompile = s => { Object.assign(s.uniforms, U, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;varying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;vF=uv;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;varying vec2 vF;uniform sampler2D uN,uN2;uniform float uPre;${BLOOD}`).replace('#include <map_fragment>', `vec2 q=vP.xz; ${o.hole ? `if(q.x>${(W[0] - 5.2).toFixed(2)}&&q.x<${(W[1] + 5.2).toFixed(2)}&&q.y>${(W[2] - 5.2).toFixed(2)}&&q.y<${(W[3] + 5.2).toFixed(2)})discard;` : ''}
          vec2 wp=vec2(texture2D(uN,q*.21).r+texture2D(uN2,q*.55).g*.35,texture2D(uN,q*.21+.4).r+texture2D(uN2,q*.55+.3).g*.35)-.67; vec4 bq=bloodAt(vP+vec3(wp.x,0.,wp.y)*.95); bq.xy*=.55+.9*texture2D(uN,q*.10+.2).r; float fade=clamp(1.-fwidth(q.x)*${o.w > 40 ? '14.' : '3.2'},0.,1.); float we=${o.w > 40 ? `sin(q.x*62.)*sin(q.y*62.)` : `(sin(vF.x*${o.w}.)*sin(vF.y*${o.w}.))`}; float cr=texture2D(uN2,q*.018).b,sp=texture2D(uN2,q*.09).r; diffuseColor.rgb*=.80+.28*cr+.1*sp+${o.w > 40 ? '.12' : '.20'}*we*fade; ${o.x || ''}
          float st=bq.y+bq.x; float dr=smoothstep(.0,.035,st); vec3 wc=diffuseColor.rgb*mix(1.,.62,dr); diffuseColor.rgb=mix(wc*exp(-vec3(8.,46.,40.)*st),vec3(.110,.0024,.0028)*mix(1.1,.36,smoothstep(.02,.20,st))*(.86+.10*we*fade+.22*sp),1.-exp(-44.*st)); float wetC=smoothstep(.05,.22,st);`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.34,wetC);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.sheenColor*=1.-.95*dr;')
          .replace('#include <normal_fragment_maps>', `{ vec2 e=vec2(.03,0.); float a=texture2D(uN,q*.03).r+texture2D(uN,q*.03).g*.35,b=texture2D(uN,(q+e.xy*4.)*.03).r+texture2D(uN,(q+e.xy*4.)*.03).g*.35,c=texture2D(uN,(q+e.yx*4.)*.03).r+texture2D(uN,(q+e.yx*4.)*.03).g*.35; vec3 d=(viewMatrix*vec4(a-b,0.,a-c,0.)).xyz; normal=normalize(normal+d*1.5${o.w > 40 ? '' : `+(viewMatrix*vec4(cos(vF.x*${o.w}.)*sin(vF.y*${o.w}.),0.,sin(vF.x*${o.w}.)*cos(vF.y*${o.w}.),0.)).xyz*.30*fade`}); }`); }; return m; };
    const m = cloth({ k: 'hole', c: [.018, .115, .165], hole: 1, w: 62 }); this.drape = this.#mesh(geo, m); this.g.add(this.drape); this.benchCloth = cloth({ k: 'bench', c: [.018, .115, .165], b: 0, w: 62 });
    const st = this.#mesh(new THREE.PlaneGeometry(34, 7, 40, 8), m, false), q = st.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i) - 1, z = -15.4 - q.getY(i); q.setXYZ(i, x, this.skin(clamp(x, -11, 9), clamp(z, -12, 9)) - .75 - .02 * x * x * .4, z); } st.geometry.computeVertexNormals(); this.g.add(st); this.st = st;
    // quota del telo su griglia rada, per appoggiarci asciugamani e garze
    this.drape.updateMatrixWorld(true); const ray = new THREE.Raycaster(), NX = 23, NZ = 21, gx0 = -23, gz0 = -19, dx = 2, H = new Float32Array(NX * NZ); this.drape.geometry.computeBoundingSphere(); for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const x = gx0 + i * dx, z = gz0 + j * dx; ray.set(new V3(x, 40, z), new V3(0, -1, 0)); const h = ray.intersectObject(this.drape, false)[0]; H[i * NZ + j] = h ? h.point.y : -99; }
    this.ground = (x, z) => { const a = clamp((x - gx0) / dx, 0, NX - 1.001), b = clamp((z - gz0) / dx, 0, NZ - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, sk = this.skin(clamp(x, -11, 9), clamp(z, -11.5, 9)) - .06 * Math.max(0, Math.abs(x + 1) - 10) ** 2 * .3 - .10 * Math.max(0, -z - 11.5) ** 2 - .05 * Math.max(0, z - 9) ** 2; let y = 0, w = 0; for (const [p, r, f] of [[i, j, (1 - u) * (1 - v)], [i + 1, j, u * (1 - v)], [i, j + 1, (1 - u) * v], [i + 1, j + 1, u * v]]) { const h = H[p * NZ + r]; if (h > -90) { y += h * f; w += f; } } return w > .15 ? Math.max(y / w, sk - .25) : sk; };
    // quattro asciugamani chirurgici con l'orlo arrotolato: definiscono il campo e bevono il sangue che cola
    const tm = this.towelMat = cloth({ k: 'towel', c: [.028, .105, .215], w: 36, sc: [.10, .18, .30], s: .7 }); this.towels = [];
    const strip = (side) => { const vert = side < 2, sg = side % 2 ? 1 : -1, L = 58, N = 13, a0 = vert ? W[2] - 5 : W[0] - 5, a1 = vert ? W[3] + 5 : W[1] + 5, e = W[side], P = [], T = [], ix = [], rr = side * 7.1;
      for (let i = 0; i <= L; i++) { const s = lerp(a0, a1, i / L), wob = .16 * Math.sin(s * .55 + rr) + .10 * Math.sin(s * 1.37 + rr * 2) + .05 * Math.sin(s * 3.1 + rr), fat = .30 + .07 * Math.sin(s * .8 + rr);
        for (let j = 0; j < N; j++) { let o, h; if (j < 6) { const t = j / 5 * Math.PI * .92; o = fat * (1 - Math.cos(t)) ; h = -.05 + fat * 1.12 * Math.sin(t); } else { const k = (j - 5) / (N - 6); o = fat * 2 + k * 6.2; h = .16 + .05 * Math.sin(s * .9 + k * 5 + rr) * k + .10 * Math.sin(k * 9 + s * .4) * k * (1 - k) * 2; } if (j >= 6) h += .05 * Math.sin(s * 2.1 + j + rr) * .5; const c = e + sg * o + wob, x = vert ? c : s, z = vert ? s : c; P.push(x, this.ground(x, z) + h + .12 + (vert ? .07 : 0), z); T.push(s * 1.0, (j < 6 ? j * .16 : .8 + o)); } }
      for (let i = 0; i < L; i++) for (let j = 0; j < N - 1; j++) { const a = i * N + j, b = a + 1, c = a + N, d = c + 1; ix.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(ix); g.computeVertexNormals(); const M = this.#mesh(g, tm); this.g.add(M); this.towels.push(M); };
    for (let i = 0; i < 4; i++) strip(i);
    // pezze laparotomiche: garza bianca spiegazzata con filo radiopaco blu
    const gm = this.gauzeMat = cloth({ k: 'gauze', c: [.72, .70, .64], w: 22, s: .3, sc: [.5, .5, .48], x: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.10,.42),smoothstep(.10,.05,abs(vF.y-.75))*.85); diffuseColor.rgb*=.90+.10*texture2D(uN2,vF*.4).g;' }); this.gauze = [];
    const pad = (cx, cz, w, d, rot, sd) => { const nx = 46, nz = 34, g = new THREE.PlaneGeometry(w, d, nx, nz), P = g.attributes.position, T = g.attributes.uv, c = Math.cos(rot), s = Math.sin(rot); for (let i = 0; i < P.count; i++) { let x = P.getX(i), z = P.getY(i); T.setXY(i, x, z + d / 2); const f = Math.sin(x * 1.5 + sd + Math.sin(z * .9 + sd) * 1.3), f2 = Math.sin(z * 2.1 + x * .6 + sd * 2), ed = Math.min(1, (w / 2 - Math.abs(x)) * 1.6, (d / 2 - Math.abs(z)) * 1.6), h = .20 + (.24 * f * f + .15 * f2 * f2 + .10 * Math.abs(Math.sin(x * 3.3 + z * 1.4 + sd))) * (.35 + .65 * ed); x += .22 * Math.sin(z * 1.2 + sd); z += .18 * Math.sin(x * 1.1 + sd * 3); const X = cx + x * c - z * s, Z = cz + x * s + z * c; P.setXYZ(i, X, this.ground(X, Z) + h * .8 + .52, Z); } g.computeVertexNormals(); const M = this.#mesh(g, gm); M.visible = false; this.g.add(M); this.gauze.push(M); };
    pad(-10.6, 6.3, 5.6, 4.4, .5, 1.3); pad(8.9, -5.4, 4.6, 5.4, -.35, 4.2);
  }
  // o.s: apertura cute (cm), o.b: divaricazione (0..1), o.p: apertura pericardio (0..1); scalp/saw/peri: fronte del taglio lungo z
  rim(z) { const o = this.o, w = profile(z), cx = lerp(X0, XM, o.b), cut = smoothstep(o.scalp - z, 0, 1.6) * (1 - smoothstep(o.close - z, -.2, .9)), sw = smoothstep(o.saw - z, 0, .5); const b = w * WB * o.b + .07 * sw * w * (o.close > -50 ? .25 : 1), s = b * (o.close > z ? 0 : 1) + w * cut * lerp(.95 * o.s, 1.15, o.b); return { cx, b, s, w }; }
  refresh() {
    const { NV, nu, prof } = this.w, P = this.wound.geometry.attributes.position.array, o = this.o;
    for (let v = 0; v < NV; v++) {
      const z = lerp(-12.7, 13.6, v / (NV - 1)), { cx, b, s, w } = this.rim(z), yb = this.bone(clamp(z, -9.5, 8)), sk = this.skin(cx, z), lift = .55 * w * o.b;
      for (let sd = 0; sd < 2; sd++) { const q = sd ? 1 : -1;
        for (let u = 0; u < nu; u++) { const [L, t] = prof[u], i = ((sd * NV + v) * nu + u) * 3; let x, y;
          const xs = cx + q * s, ys = this.skin(xs, z) + lift, open = clamp((s - b) * 3, 0, 1);
          if (L === 0) { x = lerp(cx + q * 12.6, xs, Math.pow(t, .7)); y = this.skin(x, z) - .5 * smoothstep(Math.abs(x + .4), 9.8, 12) - 4 * smoothstep(-z, 11.9, 12.5) - 1.2 * smoothstep(z, 11.4, 13) + lift * smoothstep(t, .45, 1) + .12 * open * smoothstep(t, .8, 1); }
          else if (L < 1.35) { const a = t * 1.45; x = xs - q * .16 * Math.sin(a) * open; y = ys + .12 * open - .24 * (1 - Math.cos(a)) * open; }
          else if (L < 2.4) { x = xs - q * (.16 + .20 * Math.sin(t * 3.1) * (.7 + .5 * Math.sin(z * 2.3 + q))) * open; y = lerp(ys - .12, yb + .14 + lift, t); }
          else if (L < 2.9) { x = xs - q * (.16 + .1 * t) * open; y = yb + .14 - .1 * t + lift; }
          else if (L < 3.75) { x = lerp(xs - q * .26 * open, cx + q * b, t); y = yb + lift + .05 * Math.sin(t * 3.1); }
          else if (L < 4.9) { x = cx + q * (b - .05 * Math.sin(t * 9) * o.b); y = yb + lift - 1.25 * t; }
          else { x = cx + q * (b + 1.6 * t * o.b); y = yb + lift - 1.28 - .25 * t; }
          if (s < .004 && L >= .8) { x = cx; y = this.skin(cx, z) + (z < -11.4 ? -4 * smoothstep(-z, 11.9, 12.5) : 0) - 1.2 * smoothstep(z, 11.4, 13); }
          P[i] = x; P[i + 1] = y; P[i + 2] = z; } } }
    this.wound.geometry.attributes.position.needsUpdate = true; this.wound.geometry.computeVertexNormals();
    const { NC, NK } = this.c, C = this.cradle.geometry.attributes.position.array, row = NK * 2 + 1;
    for (let v = 0; v < NC; v++) { const z = lerp(Z0 - .5, Z1 + .5, v / (NC - 1)), r0 = this.rim(z), cx = r0.cx, w = r0.w, b = Math.max(r0.b, 1.7 * o.b), yr = this.bone(clamp(z, -9.5, 8)) - 1.35 + .55 * w * o.b, h = this.hull[clamp(Math.round((z + 10) / 19 * 59), 0, 59)], e = smoothstep(w, .25, .85), e0 = smoothstep(w, .17, .4), bot = lerp(yr, lerp(yr - 1, -8.25, e), e0);
      for (let u = 0; u < row; u++) { const k = (u - NK) / NK, q = Math.sign(k) || 1, a = 1 - Math.abs(k), i = (v * row + u) * 3, lat = Math.max(b, lerp(b, q > 0 ? h[1] + .7 - cx : cx - h[0] + .7, e)), ym = lerp(yr, -2.6, e * .8);
        let x, y; if (a < .3) { const t = a / .3; x = lerp(b, lat, Math.sin(t * 1.57)); y = lerp(yr, ym, t * t * .55 + t * .45); } else { const t = (a - .3) / .7 * 1.5708; x = lat * Math.pow(Math.max(Math.cos(t), 0), .95); y = ym - (ym - bot) * Math.pow(Math.sin(t), .9); }
        C[i] = cx + q * x; C[i + 1] = y; C[i + 2] = z; } }
    this.cradle.geometry.attributes.position.needsUpdate = true; this.cradle.geometry.computeVertexNormals();
    const p = this.p, Q = this.peri.geometry.attributes.position.array;
    for (let s = 0; s < 2; s++) for (let v = 0; v < p.NV; v++) { const q = s ? 1 : -1, z = lerp(Z0 + .1, Z1 - .1, v / (p.NV - 1)), { cx, b, w } = this.rim(z), yr = this.bone(clamp(z, -9.5, 8)) - 1.3 + .55 * w * o.b, c = smoothstep(o.peri - z, -.1, 2.2) * lerp(.16, 1, o.p) * w;
      for (let u = 0; u < p.NU; u++) { const t = u / (p.NU - 1), i = ((s * p.NV + v) * p.NU + u) * 3, xe = q * (b + .55 * c * o.p) * c, x = cx + lerp(xe, q * (b + .4), t), base = Math.max(this.top(x, z) + .16, yr - 3.2), flat = lerp(base, yr, smoothstep(t, .55, 1)); const tent = yr + 1.55 + .25 * Math.sin(z * 1.9) - 2.2 * t * t; Q[i] = x + (c > .5 ? q * .1 * Math.sin(z * 3 + t * 4) : 0); Q[i + 1] = lerp(Math.max(Math.min(flat, yr + .7 + (1 - t) * .5), o.p < .98 ? this.topS(x, z) + .16 : -9), tent, c * c * o.p); Q[i + 2] = z; } }
    this.peri.geometry.attributes.position.needsUpdate = true; this.peri.geometry.computeVertexNormals();
    this.cradle.visible = this.peri.visible = o.b > .02; const inside = o.b > .02; this.sick.visible = inside && !this.sick.gone; for (const k in this.parts) this.parts[k].visible = inside; this.pool.visible = this.back.visible = inside; for (const g of this.gauze) g.visible = o.saw > 20;
    U.uZScalp.value = o.scalp; U.uZSaw.value = o.saw;
  }
  // altezza del campo sotto il cursore (cm)
  height(x, z) { const o = this.o, r = this.rim(z); if (o.b < .3) { return Math.abs(x - r.cx) < r.s ? this.bone(clamp(z, -9.5, 8)) + .1 : this.skin(x, z); }
    if (Math.abs(x - r.cx) > r.b) return this.skin(x, z) + .5; const heart = (this.sick.visible && !this.sick.away) || (this.donor.visible && this.donor.seated); if (o.p < .5) return Math.max(this.topS(x, z) + .1, -2) + .1; return heart ? Math.max(this.top(x, z), -4) : (z < -2.6 ? Math.max(-1.6, -6) : -5.8); }
}
