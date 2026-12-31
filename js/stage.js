// Renderer, lampada scialitica, riflessi ambientali, post-produzione.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { N8AOPass } from 'n8ao';
import { U } from './tissue.js';

export class Stage {
  constructor(canvas, q = 'alta') {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(.004, .012, .015); this.cam = new THREE.PerspectiveCamera(31, 1, 2, 600);
    this.#env(); this.#lights(); this.q = q; this.scale = 1;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.comp = new EffectComposer(r, rt);
    this.ao = new N8AOPass(this.scene, this.cam, 4, 4); Object.assign(this.ao.configuration, { aoRadius: 1.6, distanceFalloff: 1.2, intensity: 3.2, color: new THREE.Color(.05, .004, .002), gammaCorrection: false, halfRes: true, depthAwareUpsampling: true, aoSamples: 12, denoiseSamples: 6, denoiseRadius: 10, transparencyAware: false }); this.ao.beautyRenderTarget && (this.ao.beautyRenderTarget.samples = 4);
    this.rp = new RenderPass(this.scene, this.cam); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .05, .45, 2.6);
    this.fin = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uR: { value: new THREE.Vector2(1, 1) }, uFlash: { value: 0 }, uDark: { value: 0 }, uExp: { value: 1.0 }, tZ: { value: null }, uFoc: { value: 42 }, uDof: { value: 0 }, uLens: { value: 0 }, uTap: { value: 20 }, uN: U.uN, uN2: U.uN2 }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse,tZ,uN,uN2;uniform vec2 uR;uniform float uTap,uT,uFlash,uDark,uExp,uFoc,uDof,uLens;
      vec3 aces(vec3 v){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);v=a*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081);return clamp(b*v,0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uT)*43758.5453);}
      float zl(vec2 q){float d=texture2D(tZ,q).r;return 1200./(600.-d*598.);}
      // cerchio di confusione in pixel: a fuoco il campo, morbido cio' che sta vicino all'obiettivo
      float coc(vec2 q){float z=zl(q);return clamp((abs(1./z-1./uFoc)-.0022)*uDof,0.,1.);}
      // gocce sulla visiera: x copertura, yz spostamento
      vec3 drops(vec2 p){vec3 r=vec3(0.);for(int k=0;k<3;k++){float s=k==0?3.1:k==1?7.:17.;vec2 g=mat2(.86,-.51,.51,.86)*p*s+float(k)*7.31;g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g),f=fract(g)-.5;vec3 rn=vec3(fract(sin(dot(i,vec2(127.1,311.7)))*43758.5),fract(sin(dot(i,vec2(269.5,183.3)))*43758.5),fract(sin(dot(i,vec2(419.2,371.9)))*43758.5));float on=step(1.-uLens*(k==0?.16:k==1?.20:.30),rn.z);vec2 d=f-(rn.xy-.5)*.42;d=mat2(.86,.51,-.51,.86)*d;d.y*=d.y>0.?.62:1.;float rad=.05+.22*rn.x*rn.x,l=length(d)+.09*(texture2D(uN,p*1.7).r-.5);float m=smoothstep(rad,rad*.66,l)*on;r=mix(r,vec3(m,d/rad),m);}return r;}
      void main(){vec2 uu=u;vec3 dr=vec3(0.);if(uLens>.01){dr=drops(u*vec2(uR.x/uR.y,1.));uu=u-dr.yz*dr.x*.035;}
        vec2 c=uu-.5;float e=dot(c*vec2(1.,.85),c*vec2(1.,.85))*4.;vec3 col=vec3(0.);float bl=smoothstep(.55,1.6,e)*.5,k0=uDof>0.?coc(uu):0.;float ma=k0;
        if(uDof>0.)for(int i=0;i<6;i++){float a=float(i)*1.0472+.3;ma=max(ma,coc(uu+vec2(cos(a),sin(a))*9./uR*(uR.y/900.))*.9);} bl=max(bl,ma);
        if(bl>.02){float w=0.,j=h(gl_FragCoord.xy)*6.283;for(int i=0;i<32;i++){if(float(i)>=uTap)break;float a=float(i)*2.39996+j,r=sqrt((float(i)+.5)/uTap);vec2 q=uu+vec2(cos(a),sin(a))*r*bl*13./uR*(uR.y/900.);float ww=uDof>0.?max(.04,min(1.,max(coc(q),bl*.35)*1.6)):1.;col+=min(texture2D(tDiffuse,q).rgb,vec3(1.7))*ww;w+=ww;}col/=w;col=mix(texture2D(tDiffuse,uu).rgb,col,smoothstep(.02,.10,bl));}
        else{vec2 ca=c*e*.0010;col=vec3(texture2D(tDiffuse,uu+ca).r,texture2D(tDiffuse,uu).g,texture2D(tDiffuse,uu-ca).b);}
        if(dr.x>.0){float rim=dot(dr.yz,dr.yz);col=mix(col,col*vec3(.62,.035,.025)+vec3(.045,.001,.001)+vec3(.5,.42,.38)*smoothstep(.10,.0,length(dr.yz-vec2(-.34,.36))),dr.x*(.62+.3*rim));}
        col*=uExp*(1.-.50*smoothstep(.22,1.9,e));col+=uFlash;col=aces(col*1.22);float L=dot(col,vec3(.3,.6,.1));float rd=smoothstep(.45,.85,(col.r-max(col.g,col.b))/max(col.r,.02));col=mix(vec3(L),col,1.05-uDark*.68*(1.-rd*.9));col=mix(col,col*vec3(.955,1.0,1.035),1.-smoothstep(.0,.35,L));col*=1.-uDark*.40;col=pow(col,vec3(1./2.2));col+=(h(gl_FragCoord.xy)-.5)*.026*(1.-.5*L);gl_FragColor=vec4(col,1.);}` });
    this.fin.uniforms.uN = U.uN; this.fin.uniforms.uN2 = U.uN2; this.setQuality(q); addEventListener('resize', () => this.resize()); this.resize();
  }
  setQuality(q) { this.q = q; const c = this.comp; c.passes.length = 0; if (q === 'bassa') { c.addPass(this.rp); } else { c.addPass(this.ao); c.addPass(this.bloom); } c.addPass(this.fin); const dz = q === 'bassa' ? null : this.ao.beautyRenderTarget?.depthTexture; this.dz = dz; this.fin.uniforms.uDof.value = dz ? 62 : 0; this.fin.uniforms.uTap.value = q === 'alta' ? 32 : 18; this.key.shadow.mapSize.setScalar(q === 'alta' ? 2048 : 1024); this.key.shadow.map?.dispose(); this.key.shadow.map = null; this.resize(); }
  resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, this.q === 'alta' ? 1.75 : this.q === 'media' ? 1.25 : 1) * this.scale; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.comp.setPixelRatio(pr); this.comp.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fin.uniforms.uR.value.set(w * pr, h * pr); }
  #env() {
    const s = new THREE.Scene(), box = new THREE.Mesh(new THREE.BoxGeometry(600, 260, 600), new THREE.MeshBasicMaterial({ color: new THREE.Color(.05, .075, .085), side: THREE.BackSide })); s.add(box);
    const lamp = (x, y, z, r, pw) => { const g = new THREE.Group(); const d = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, .5, .5), side: THREE.DoubleSide })); g.add(d); const led = new THREE.CircleGeometry(r * .105, 20), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(pw, pw * .97, pw * .9), side: THREE.DoubleSide }); for (let k = 0, n = 0; k < 4; k++) { const c = [1, 6, 12, 18][k]; for (let i = 0; i < c; i++, n++) { const a = i / c * Math.PI * 2, q = new THREE.Mesh(led, m); q.position.set(Math.cos(a) * r * k * .28, Math.sin(a) * r * k * .28, 1); g.add(q); } } g.position.set(x, y, z); g.lookAt(0, 0, 0); s.add(g); };
    lamp(-52, 100, 34, 34, 95); lamp(62, 104, -26, 30, 70); const pan = (x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.8, 1.9), side: THREE.DoubleSide })); m.rotation.x = Math.PI / 2; m.position.set(x, 128, z); s.add(m); }; pan(-190, 0); pan(190, 60); pan(0, -210); { const w = new THREE.Mesh(new THREE.PlaneGeometry(420, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(.9, 1.0, 1.05), side: THREE.DoubleSide })); w.position.set(0, 60, 298); s.add(w); const v = w.clone(); v.rotation.y = Math.PI / 2; v.position.set(298, 50, 0); s.add(v); }
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ color: new THREE.Color(.02, .07, .09) })); fl.rotation.x = -Math.PI / 2; fl.position.y = -20; s.add(fl);
    const pm = new THREE.PMREMGenerator(this.r); this.scene.environment = pm.fromScene(s, .012, 1, 900).texture; this.scene.environmentIntensity = .34; pm.dispose();
  }
  #lights() {
    const k = this.key = new THREE.SpotLight(0xfff1df, 3.05, 0, .275, .92, 0); k.position.set(-20, 78, 30); k.target.position.set(-.5, -2, 0); k.castShadow = true; Object.assign(k.shadow.camera, { near: 40, far: 110 }); k.shadow.mapSize.setScalar(2048); k.shadow.bias = -.0006; k.shadow.normalBias = .06; k.shadow.radius = 5;
    const f = this.fill = new THREE.SpotLight(0xe2edff, .62, 0, .26, .95, 0); f.position.set(40, 74, -10); f.target.position.set(0, -2, 0);
    const h = this.head = new THREE.SpotLight(0xffffff, .42, 0, .20, .95, 0); this.scene.add(k, k.target, f, f.target, h, h.target);
  }
  // la lampada segue il campo quando il distretto e' lungo (z) e si allarga quando si guarda da lontano (h)
  aim(z, h) { for (const [l, a] of [[this.key, .275], [this.fill, .26]]) { l.position.z = (l === this.key ? 30 : -10) + z; l.target.position.z = z; l.angle = a + THREE.MathUtils.clamp((h - 62) * .0048, 0, .33); } }
  render(t) { const u = this.fin.uniforms; if (this.dz) u.tZ.value = this.ao.beautyRenderTarget.depthTexture; U.uKey.value.copy(this.key.position).sub(this.key.target.position).normalize(); u.uT.value = t % 7; this.head.position.copy(this.cam.position); this.r.info.reset(); this.comp.render(); }
}
