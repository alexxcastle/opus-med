// Sangue: fluido viscoso su un campo di altezze visto dall'alto (GPU). Cola per gravita', ristagna, macchia, impregna i teli, si aspira.
// Stato per cella: r = spessore mobile (cm), g = macchia o sangue assorbito, b = quanto di questo e' sangue vecchio, a = quanto e' acqua. Altezze: r = quota y, g = 1 se assorbe (stoffa).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U } from './tissue.js';

// riquadro coperto dalla mappa, in cm: cambia con il distretto (la gamba e' piu' lunga)
const R0 = { x: -22.9, z: -18, w: 44, d: 36 }, R = { ...R0 }, uW = { value: new THREE.Vector4(R.x, R.z, R.w, R.d) }, MAX = 420, V = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
U.uBR.value.set(R.x, R.z, 1 / R.w, 1 / R.d);
const quad = (fs, u) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: 'varying vec2 v;' + fs, depthTest: false, depthWrite: false }));

export class Fluid {
  constructor(r, n = 768) {
    this.r = r; this.q = []; this.acc = 0; this.on = false; this.size(n); const T = () => ({ value: null });
    this.sim = quad(`uniform vec4 uW;uniform sampler2D tS,tH,uN,uN2;uniform vec2 px;uniform float dt,uNk,uTn;   // uNk, uTn: griglia piu' fine della normale: meno asperita' e un po' di tensione superficiale
      // x: spessore, y: quota del pelo libero, z: parte che si muove, w: macchia
      vec4 c(vec2 u,out float ab,out float y){vec4 s=texture2D(tS,u),H=texture2D(tH,u);vec2 w=u*uW.zw;float n=(texture2D(uN,w*.075).r*.11+texture2D(uN2,w*.11).g*.055)*uNk;ab=H.g;y=H.r;float h=max(s.r,0.);
        float h0=mix(.034,.010,smoothstep(.0,.010,s.g))*(.45+1.1*mix(.5,texture2D(uN2,w*.19).g,uNk));return vec4(h,y+n+h,ab>.5?0.:max(h-h0,0.),max(s.g,0.));}
      float fl(vec4 a,vec4 b){float d=a.y-b.y;return d>0.?min(.21*a.z*min(d*26.,1.),.2*d):0.;}
      void main(){float ab,y,abn,yn;vec4 a=c(v,ab,y);float h=a.x,g=a.w,sp=0.,wt=0.;vec2 M=max(texture2D(tS,v).ba,0.),fa=min(M/(h+g+1e-5),1.),mm=fa*(h+g);
        for(int i=0;i<4;i++){vec2 o=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.);vec4 b=c(v+o*px,abn,yn);float qi=fl(b,a),qo=fl(a,b);if(uTn>0.&&ab<.5&&abn<.5&&abs(yn-y)<.3){float e=uTn*(b.x-a.x);qi+=max(e,0.);qo+=max(-e,0.);}h+=qi-qo;vec2 fb=min(max(texture2D(tS,v+o*px).ba,0.)/(b.x+b.w+1e-5),1.);mm+=fb*qi-fa*qo;if(abn>.5&&abs(yn-y)<.5){float s1=max(b.w-.030,0.);sp+=s1;wt+=1.;if(ab>.5)mm+=fb*s1*.05;}}
        if(ab>.5){float w=texture2D(uN2,v*uW.zw*.5).g;float tk=h*(1.-exp(-dt*7.));h-=tk;g+=tk;g+=(sp-wt*max(g-.030,0.))*.17*(.35+1.1*w);g=min(g,.5);}
        else{g=max(g*(1.-dt*.002),min(h*.7,.016));if(y<-5.)h-=max(h-.05,0.)*min(1.,dt*.25);}
        vec2 e=step(px*2.,v)*step(v,1.-px*2.);h=clamp(h,0.,1.2)*e.x*e.y;mm=clamp(mm,0.,h+g);if(ab>.5)mm.y*=1.-dt*.05;gl_FragColor=vec4(h,g,mm);}`, { uW, tS: T(), tH: T(), uN: U.uN, uN2: U.uN2, px: { value: new THREE.Vector2() }, dt: { value: .016 }, uNk: { value: 1 }, uTn: { value: 0 } });
    // quando una superficie sparisce o compare, il sangue che aveva sopra se ne va con lei; la pelle che si sposta trascina il suo
    this.fix = quad(`uniform vec4 uW;uniform sampler2D tS,tA,tB;uniform vec4 w0,w1;float pr(float z){float t=(z+10.2)/19.;return t<=0.||t>=1.?0.:pow(1.-pow(abs(2.*t-1.),2.7),.55);}
      void main(){vec2 p=v*uW.zw+uW.xy;float w=pr(p.y),s0=w*w0.y,s1=w*w1.y,d=p.x-w1.x,q=sign(d);d=abs(d);vec2 u=v;
        if(w1.z>.5&&d>s1&&d<9.4){float f=(12.6-d)/(12.6-s1);u.x=(w0.x+q*(12.6-f*(12.6-s0))-uW.x)/uW.z;}
        vec4 s=texture2D(tS,u);if(w1.z<.5||d<s1){float k=abs(texture2D(tA,v).r-texture2D(tB,v).r);s*=1.-smoothstep(.7,1.1,k);}gl_FragColor=s;}`, { uW, tS: T(), tA: T(), tB: T(), w0: { value: new THREE.Vector4() }, w1: { value: new THREE.Vector4() } });
    // schizzi
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(2, 2); g.index = b.index; g.setAttribute('position', b.attributes.position); this.a1 = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.a2 = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); g.setAttribute('a1', this.a1); g.setAttribute('a2', this.a2);
    const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
      vertexShader: `uniform vec4 uW;attribute vec4 a1,a2;varying vec2 q;varying vec2 w;varying float k;void main(){q=position.xy*1.3;w=vec2(a1.w,a2.z);k=a2.w;float L=length(a2.xy);vec2 d=L>1e-4?a2.xy/L:vec2(1.,0.);vec2 l=q*a1.z*vec2(1.+L,1.);vec2 p=a1.xy+d*l.x+vec2(-d.y,d.x)*l.y;vec2 u=(p-uW.xy)/uW.zw;gl_Position=vec4(u*2.-1.,0.,1.);}`,
      fragmentShader: `uniform sampler2D uN;varying vec2 q;varying vec2 w;varying float k;void main(){float r=length(q),a=atan(q.y,q.x);float n=texture2D(uN,vec2(a*.16+w.y,w.y*7.3)).r;float e=w.x<0.?1.:.38+1.05*n;float f=1.-smoothstep(e*.55,e,r);vec2 t=vec2(k==1.?1.:k>1.?max(0.,1.-(k-1.)*1.2):0.,k>1.?k-1.:0.);gl_FragColor=vec4(w.x*f,0.,max(w.x,0.)*f*t);}`, uniforms: { uW, uN: U.uN } });
    this.sp = new THREE.Mesh(g, m); this.sp.frustumCulled = false; this.ss = new THREE.Scene(); this.ss.add(this.sp); this.cam = new THREE.Camera();
    // quote: resa ortogonale dall'alto
    const hm = ab => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uW }, vertexShader: `uniform vec4 uW;varying float y;void main(){vec4 w=modelMatrix*vec4(position,1.);y=w.y;vec2 u=(w.xz-uW.xy)/uW.zw;gl_Position=vec4(u*2.-1.,-w.y/30.,1.);}`, fragmentShader: `varying float y;void main(){gl_FragColor=vec4(y,${ab}.,0.,1.);}` });
    this.hm = [hm(0), hm(1)];
    // cute dei distretti a griglia fine: il taglio si ritaglia punto per punto, non a quadretti interi (stessa forma di cutW in tissue.js)
    this.hc = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uW, uCA: { value: [] }, uCB: { value: [] } }, vertexShader: `uniform vec4 uW;varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;vec2 u=(w.xz-uW.xy)/uW.zw;gl_Position=vec4(u*2.-1.,-w.y/30.,1.);}`,
      fragmentShader: `uniform vec4 uCA[4],uCB[4];varying vec3 p;void main(){for(int i=0;i<4;i++){vec4 a=uCA[i],b=uCB[i];if(b.x<.01)continue;vec2 d=p.xz-a.xy;vec2 q=vec2(d.x*a.w-d.y*a.z,(d.x*a.z+d.y*a.w)/b.x);float v=abs(q.y);if(v<1.&&abs(q.x)<pow(1.-pow(v,2.6),.6)*b.y*smoothstep(0.,1.2,(b.z-q.y)*b.x)*(1.-smoothstep(-.2,.9,(b.w-q.y)*b.x)))discard;}gl_FragColor=vec4(p.y,0.,0.,1.);}` }); this.hs = new THREE.Scene(); this.hs.matrixWorldAutoUpdate = false;
  }
  frame(f) { f = f || R0; if (f.x === R.x && f.z === R.z && f.w === R.w && f.d === R.d && (f.k || 1) === (R.k || 1)) return; Object.assign(R, { k: 1 }, f); uW.value.set(R.x, R.z, R.w, R.d); U.uBR.value.set(R.x, R.z, 1 / R.w, 1 / R.d); U.uWarp.value = R.k > 1 ? .16 : 1; this.q.length = 0; const n = this.n0; this.n0 = 0; this.size(n); }
  // n = celle in larghezza per il riquadro normale: la finezza in cm resta la stessa anche negli altri, salvo dove il riquadro ne chiede di piu' (k)
  size(n0) {
    if (this.n0 === n0) return; this.n0 = n0; const n = Math.round(n0 * R.w / R0.w * (R.k || 1)), h = Math.round(n * R.d / R.w), o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; [this.A, this.B, this.H, this.H0].forEach(t => t?.dispose());
    this.A = new THREE.WebGLRenderTarget(n, h, o); this.B = new THREE.WebGLRenderTarget(n, h, o); this.H = new THREE.WebGLRenderTarget(n, h, { ...o, depthBuffer: true }); this.H0 = new THREE.WebGLRenderTarget(n, h, { ...o, depthBuffer: true }); this.px = [1 / n, 1 / h]; U.uBTx.value.set((R.k || 1) / n, (R.k || 1) / h); this.fresh = true; this.pub();
  }
  pub() { U.uBM.value = this.A.texture; U.uHM.value = this.H.texture; }
  // kind: 0 sangue fresco, 1 sangue vecchio, da 1 a 2 vecchio sempre piu' diluito, 2 acqua
  add(x, z, r, a, dx = 0, dz = 0, kind = 0) { if (this.q.length < 4000 && x > R.x && x < R.x + R.w && z > R.z && z < R.z + R.d) this.q.push(x, z, r, a, dx, dz, Math.random(), kind); }
  #save(f) { const r = this.r, t = r.getRenderTarget(), c = r.autoClear, s = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; f(r); r.setRenderTarget(t); r.autoClear = c; r.shadowMap.autoUpdate = s; }
  clear() { this.q.length = 0; this.#save(r => { const a = r.getClearAlpha(), k = r.getClearColor(new THREE.Color()); r.setClearColor(0, 0); for (const t of [this.A, this.B]) { r.setRenderTarget(t); r.clear(); } r.setClearColor(k, a); }); }
  // list: [mesh, assorbe, tagli della cute]; warp: [cx0, s0, cx1, s1] se il taglio si e' allargato
  heights(list, warp) {
    this.#save(r => {
      [this.H, this.H0] = [this.H0, this.H]; r.setRenderTarget(this.H); const a = r.getClearAlpha(), k = r.getClearColor(new THREE.Color()); r.setClearColor(new THREE.Color(-30, 0, 0), 1); r.autoClear = false; r.clear(); r.setClearColor(k, a);
      for (const ab of [0, 1, 2]) { const L = list.filter(l => l[0] && (l[2] ? ab === 2 : !!l[1] === !!ab && ab < 2)); if (ab === 2) { if (!L.length) continue; this.hc.uniforms.uCA.value = L[0][2].uCA.value; this.hc.uniforms.uCB.value = L[0][2].uCB.value; } this.hs.children = L.map(l => l[0]); this.hs.overrideMaterial = ab === 2 ? this.hc : this.hm[ab]; const pv = L.map(l => { const v = [l[0].visible, l[0].frustumCulled]; l[0].visible = true; l[0].frustumCulled = false; return v; }); r.render(this.hs, this.cam); L.forEach((l, i) => { l[0].visible = pv[i][0]; l[0].frustumCulled = pv[i][1]; }); } this.hs.children = [];
      if (!this.fresh) { const u = this.fix.material.uniforms; u.tS.value = this.A.texture; u.tA.value = this.H0.texture; u.tB.value = this.H.texture; u.w0.value.set(warp?.[0] || 0, warp?.[1] || 0, 0, 0); u.w1.value.set(warp?.[2] || 0, warp?.[3] || 0, warp ? 1 : 0, 0); r.setRenderTarget(this.B); this.fix.render(r); [this.A, this.B] = [this.B, this.A]; } this.fresh = false;
    }); this.pub();
  }
  step(dt, it = 3) {
    this.#save(r => { r.autoClear = false;
      if (this.q.length) { let n = 0; const a = this.a1.array, b = this.a2.array, q = this.q; while (q.length && n < MAX) { const [x, z, ra, am, dx, dz, s, k] = q.splice(0, 8); a.set([x, z, ra, am], n * 4); b.set([dx, dz, s, k], n * 4); n++; } this.sp.geometry.instanceCount = n; this.a1.needsUpdate = this.a2.needsUpdate = true; r.setRenderTarget(this.A); r.render(this.ss, this.cam); }
      const u = this.sim.material.uniforms; u.px.value.set(...this.px); u.dt.value = dt / it; u.tH.value = this.H.texture;
      u.uNk.value = R.k > 1 ? .22 : 1; u.uTn.value = R.k > 1 ? .04 : 0; if (R.k > 1) { it = Math.round(it * R.k); u.dt.value = dt / it; }
      for (let i = 0; i < it; i++) { u.tS.value = this.A.texture; r.setRenderTarget(this.B); this.sim.render(r); [this.A, this.B] = [this.B, this.A]; } }); this.pub();
  }
}
