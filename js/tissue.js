// Materiali dei tessuti: bump procedurale triplanare, velo umido, battito nel vertex shader.
import * as THREE from 'three';

export const U = {
  uN: { value: null }, uN2: { value: null }, uN3: { value: null }, uTime: { value: 0 },
  uZScalp: { value: -99 }, uZBovie: { value: -99 }, uZSaw: { value: -99 }, uBlood: { value: 0 }, uPool: { value: -9 }, uRaw: { value: 0 },
  uBM: { value: null }, uHM: { value: null }, uBR: { value: new THREE.Vector4() }, uBTx: { value: new THREE.Vector2(.001, .001) }, uBOn: { value: 1 }, uWarp: { value: 1 }, uAcq: { value: .95 }, uKey: { value: new THREE.Vector3(0, 1, 0) },
};
// Sangue sopra un materiale. Un film sottile lascia passare il rosso (velo aranciato), uno spesso diventa quasi nero: legge di Beer-Lambert.
export const BLOOD = `
uniform sampler2D uBM,uHM; uniform vec4 uBR; uniform vec2 uBTx; uniform float uBOn,uWarp,uAcq;
float bOld=0.,bWat=0.;   // quota di sangue vecchio (ematoma cronico, bruno) e di soluzione fisiologica: zero negli altri interventi
vec4 bloodAt(vec3 p){ vec2 u=(p.xz-uBR.xy)*uBR.zw; vec2 e=step(vec2(0.),u)*step(u,vec2(1.)); vec4 s=texture2D(uBM,u); { float q=max(s.r,0.)+max(s.g,0.)+1e-5; bOld=clamp(s.b/q,0.,1.); bWat=clamp(s.a/q,0.,1.); } float v=smoothstep(-1.5,-.6,p.y-texture2D(uHM,u).r)*e.x*e.y*uBOn;
  vec2 g=vec2(texture2D(uBM,u+vec2(uBTx.x,0.)).r-texture2D(uBM,u-vec2(uBTx.x,0.)).r,texture2D(uBM,u+vec2(0.,uBTx.y)).r-texture2D(uBM,u-vec2(0.,uBTx.y)).r)*uBR.zw/(2.*uBTx); g/=max(1.,length(g)/.5); return vec4(s.rg,g)*v; }
vec3 bloodCol(vec3 c,float t){ t*=1.-(uAcq>.99?smoothstep(.04,.25,bWat):uAcq*bWat); vec3 T=exp(-mix(vec3(16.,88.,84.),vec3(26.,44.,88.),bOld)*t); vec3 deep=mix(vec3(.118,.0032,.0040),vec3(.052,.0010,.0013),smoothstep(.010,.11,t)); deep=mix(deep,mix(vec3(.066,.0190,.0068),vec3(.0165,.0052,.0030),smoothstep(.008,.09,t)),bOld); return c*T+deep*(1.-exp(-36.*t)); }
`;
// incisioni che bucano davvero il tessuto: A centro e semilunghezza, B direzione e semilarghezza, C traverso e profondita'
export const slits = () => ({ uSA: { value: [0, 1].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uSB: { value: [0, 1].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uSC: { value: [0, 1].map(() => new THREE.Vector4(0, 0, 0, 0)) } });
const SLIT = `uniform vec4 uSA[2],uSB[2],uSC[2];
float slit(vec3 p){float e=9.;for(int i=0;i<2;i++){if(uSB[i].w<=0.)continue;vec3 d=p-uSA[i].xyz;float u=dot(d,uSB[i].xyz)/uSA[i].w,v=dot(d,uSC[i].xyz),h=dot(d,cross(uSB[i].xyz,uSC[i].xyz));if(abs(h)>uSC[i].w)continue;float k=abs(u)<1.?abs(v)-uSB[i].w*sqrt(1.-u*u):length(vec2((abs(u)-1.)*uSA[i].w,v));e=min(e,k);}return e;}`;
export function heartUniforms() {
  return {
    ...slits(),
    uSys: { value: 0 }, uAtr: { value: 0 }, uVF: { value: 0 }, uFill: { value: 1 }, uPallor: { value: 0 }, uDil: { value: 0 }, uFrost: { value: 0 },
    uC0: { value: new THREE.Vector3() }, uAx: { value: new THREE.Vector3(0, 1, 0) },
    uTouch: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 99, 0, 1)) }, uTouchA: { value: new THREE.Vector4(0, 0, 0, 0) }, uStab: { value: new THREE.Vector4(0, 99, 0, 0) },
  };
}
const NOISE = `
uniform sampler2D uN,uN2,uN3; uniform float uTime,uBlood;
vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.yz).rgb*w.x+texture2D(t,p.zx).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
float sat(float x){return clamp(x,0.,1.);}
vec3 triL(sampler2D t,vec3 p,vec3 w,float l){return textureLod(t,p.yz,l).rgb*w.x+textureLod(t,p.zx,l).rgb*w.y+textureLod(t,p.xy,l).rgb*w.z;}
// uN3 (assets/tissue.png): r lobuli di grasso, g vasi ramificati, b collagene
vec2 lobi(vec3 p,vec3 w){float h=triL(uN3,p*.15,w,1.2).r;return vec2(h,1.-smoothstep(.20,.62,h));}
float vasi(vec3 p,vec3 w,float s,float l){return smoothstep(.18,.75,tri(uN3,p*s,w).g)*smoothstep(.30,.60,tri(uN2,p*.10+l*9.,w).r);}
// fibre lungo d
float fibd(vec3 p,vec3 d,float k,float l){vec3 q=p-d*dot(p,d)*.86;vec2 u=vec2(q.x+q.y*.7,q.z-q.y*.4);u+=(textureLod(uN2,p.xz*.018,4.).rg-.5)*.8;return textureLod(uN2,u*k,l).g;}
`;
const BEAT = `
uniform float uSys,uAtr,uVF,uFill,uDil,uTime; uniform vec3 uC0,uAx; uniform vec4 uTouch[4]; uniform vec4 uTouchA; uniform vec4 uStab;
vec3 beat(vec3 p,float w){
  vec3 fermo=p;   // stabilizzatore (off-pump): attorno a uStab.xyz la parete non si muove
  vec3 q=p-uC0; float h=dot(q,uAx); vec3 r=q-uAx*h; float hp=max(h,0.);
  float big=1.+uDil*w*.17; r*=big; h*=1.+uDil*w*.10;
  float s=uSys*w, f=mix(.9,1.,uFill);
  float a=s*.16*smoothstep(0.,6.,hp); float c=cos(a),n=sin(a); r=r*c+cross(uAx,r)*n;
  r*=(1.-.15*s)*mix(1.,f,w); h*=(1.-.085*s);
  p=uC0+uAx*h+r; p.y+=.28*s;
  float at=uAtr*(1.-w); p+=(vec3(-1.6,-2.6,.4)-p)*at*.055*smoothstep(4.6,2.,distance(p,vec3(-2.6,-1.8,1.)));
  float v=uVF*w; p+=normalize(r+1e-4)*v*(.075*sin(p.x*3.1+uTime*31.)*sin(p.z*2.7-uTime*27.)+.06*sin(p.y*3.9+uTime*43.+p.x*2.));
  for(int i=0;i<4;i++){float d=distance(p,uTouch[i].xyz);p.y-=uTouchA[i]*exp(-d*d/(uTouch[i].w*uTouch[i].w));}
  if(uStab.w>0.){vec3 e=fermo-uStab.xyz; p=mix(p,fermo,uStab.w*exp(-dot(e,e)*.22));}
  return p;
}`;
// frammenti per tipo; ogni snippet definisce: vec3 col; float ro; float th (film di sangue proprio, cm); e hgt(p) per il rilievo
const FAT = `
float fatE(vec3 p,vec3 w,float k){vec3 a=tri(uN,p*.085,w),c=tri(uN,p*.19+.3,w),m=tri(uN2,p*.22,w);return k*1.12+(a.r-.5)*.62+(c.b-.62)*.22+(m.g-.5)*.22;}
float net(vec3 p,vec3 w,float s){vec3 q=p+(tri(uN2,p*.12,w)-.5)*.5;return smoothstep(.30,.02,tri(uN,q*s+.17,w).b);}`;
const KIND = {
  heart: {
    cc: .34,
    pars: `uniform float uPallor,uFrost; ${FAT} const vec3 FD=vec3(.774,-.12,.622);
    float fatM(float a,float l){return smoothstep(.88,1.20,vW.x*1.12+(a-.5)*.62+(l-.55)*.42);}
    float hgt(vec3 p,vec3 w){vec2 L=lobi(p,w);float fat=fatM(tri(uN,p*.085,w).r,L.x);float und=tri(uN2,p*.13,w).b*.05;
      return mix(fibd(p,FD,.34,2.4)*.007+fibd(p,FD,.10,2.4)*.010+triL(uN2,p*.5,w,1.6).g*.006,L.x*.062+fat*.05,fat)+und;}`,
    col: `vec3 a=tri(uN,vP*.085,bw),b=tri(uN2,vP*.3,bw),a2=tri(uN,vP*.034+.4,bw); vec2 L=lobi(vP,bw); float fat=fatM(a.r,L.x),e=vW.x*1.12+(a.r-.5)*.62,veil=smoothstep(.40,1.05,e)*(1.-vW.z);
    // miocardio: bruno rosso, fasci obliqui, zone piu' livide
    float f1=fibd(vP,FD,.36,1.6),f2=fibd(vP,FD,.10,2.4); vec3 mus=mix(vec3(.088,.0085,.0070),vec3(.255,.036,.026),smoothstep(.25,.80,f1*.40+f2*.35+a2.r*.35)); mus=mix(mus,vec3(.150,.022,.036),smoothstep(.45,.8,a.r)*.40); mus=mix(mus,vec3(.24,.05,.04)*(.7+a.r*.5),(1.-vW.y)*.75); mus+=vec3(.045,.013,.010)*smoothstep(.55,.90,f1)*.7;
    vec3 pale=mix(vec3(.36,.155,.10),vec3(.56,.31,.21),a.g*.55+a2.r*.45); col=mix(mus,pale,uPallor*.85);
    // grasso epicardico: giallo caldo sui lobuli, ambra e rosso nei solchi
    vec3 fc=mix(vec3(.58,.270,.060),vec3(.80,.535,.190),smoothstep(.15,.95,L.x*.75+b.g*.12+a2.r*.25)); fc=mix(fc,vec3(.86,.67,.37),smoothstep(.72,1.,L.x)*smoothstep(.35,.75,a2.r)*.55); fc=mix(fc,fc*vec3(.95,.70,.52),smoothstep(.40,.75,b.b*.55+a2.g*.35)*.75); fc=mix(fc,vec3(.44,.125,.036),L.y*.50*(1.-uPallor*.6)); fc=mix(fc,vec3(.60,.17,.07),smoothstep(.55,.15,a.r)*.34*(1.-uPallor*.8));
    col=mix(col,mix(col,fc,.34)+vec3(.018,.006,.003),veil*.70); col=mix(col,fc,fat*.94);
    // rete venosa e capillari sotto l'epicardio
    float v1=vasi(vP,bw,.085,.02),v2=vasi(vP+3.1,bw,.21,.07); col=mix(col,vec3(.135,.010,.026),v1*.62*(1.-vW.z)*(1.-uPallor*.5)); col=mix(col,vec3(.36,.020,.014),v2*mix(.30,.50,fat)*(1.-vW.z)*(1.-uPallor*.8));
    vec3 en=mix(vec3(.38,.075,.05),vec3(.60,.23,.15),a.r); en=mix(en,vec3(.62,.42,.33),uPallor*.6); col=mix(col,en,vW.z*(1.-fat)); col+=vec3(.022,.011,.009)*(1.-uPallor*.5)*smoothstep(.4,.8,b.b);
    ro=mix(.40,.36,fat)+.08*(b.g-.5); col=mix(col,vec3(.85,.9,.95),uFrost*smoothstep(.55,.8,b.b+bw.y*.1)*.35); th=smoothstep(.52,.95,a2.r*.5+tri(uN2,vP*.07+.3,bw).g*.45+a.b*.25)*mix(.017*uBOn,.006+.012*vW.z,uPallor);`,
  },
  vessel: {
    cc: .40,
    pars: `uniform vec3 uCa,uCb; uniform float uFib; ${FAT}
    float hgt(vec3 p,vec3 w){vec2 L=lobi(p,w);float a=tri(uN,p*.05+.2,w).r*.62+tri(uN,p*.12,w).r*.42,fat=smoothstep(.60,.90,a+(L.x-.5)*.3)*step(.9,uFib)*(1.-vW.z);return triL(uN2,p*.45,w,1.5).g*.010+triL(uN3,p*.12,w,1.8).b*.012*uFib+tri(uN2,p*.1,w).b*.05+fat*(L.x*.060+.030);}`,
    col: `vec3 a=tri(uN,vP*.12,bw),b=tri(uN2,vP*.35,bw),a2=tri(uN,vP*.05+.2,bw); vec2 L=lobi(vP,bw); float fb=triL(uN3,vP*.12,bw,1.8).b; col=mix(uCa,uCb,smoothstep(.15,.85,a.r*.30+a2.r*.40+fb*.32));
    // avventizia: velo lasso biancastro e grasso periaortico
    col=mix(col,col*.55+vec3(.30,.185,.150),smoothstep(.25,.80,fb*.7+b.b*.35)*.42*uFib*(1.-vW.z)); float fat=smoothstep(.60,.90,a2.r*.62+a.r*.42+(L.x-.5)*.3)*step(.9,uFib)*(1.-vW.z); vec3 fc=mix(vec3(.60,.275,.065),vec3(.81,.55,.215),L.x); fc=mix(fc,vec3(.44,.11,.035),L.y*.55); col=mix(col,fc,fat*.80);
    // vasa vasorum
    float v1=vasi(vP+1.7,bw,.13,.026),v2=vasi(vP,bw,.33,.034); col=mix(col,vec3(.33,.018,.018),max(v1*.62,v2*.44)*(1.-vW.z)); col=mix(col,mix(vec3(.42,.11,.07),vec3(.66,.32,.21),a.r),vW.z*.85); ro=.36+.10*(b.g-.5); th=smoothstep(.56,.92,a2.r*.55+b.g*.25+a.r*.3)*.016*uRaw;`,
  },
  coro: {
    cc: .4,
    pars: `uniform vec3 uCa,uCb; uniform float uPallor; float hgt(vec3 p,vec3 w){vec2 L=lobi(p,w);return triL(uN2,p*.6,w,1.).g*.008+L.x*.055*smoothstep(.36,.62,tri(uN,p*.13+.6,w).r+(L.x-.5)*.3);}`,
    // coronarie: a tratti scoperte, a tratti immerse nello stesso grasso che hanno intorno
    col: `vec3 a=tri(uN,vP*.2,bw); vec2 L=lobi(vP,bw); col=mix(uCa,uCb,a.r*.7+triL(uN2,vP*.5,bw,1.).g*.3); col=mix(col,vec3(.62,.42,.28),uPallor*.6); vec3 fc=mix(vec3(.52,.200,.050),vec3(.70,.400,.140),L.x); fc=mix(fc,vec3(.42,.105,.030),L.y*.5); col=mix(col,fc,smoothstep(.40,.66,tri(uN,vP*.13+.6,bw).r+(L.x-.5)*.3)*.50); ro=.32;`,
  },
  peri: {
    cc: .30,
    // vW: x bordo del taglio, y faccia interna (sierosa), z contatto col cuore, w ombra
    pars: `uniform float uTent; ${FAT} float hgt(vec3 p,vec3 w){return triL(uN3,p*.11,w,2.2).b*.010*(1.-.7*vW.y)+triL(uN2,p*.3,w,1.8).g*.007+tri(uN,p*.07,w).r*.06+tri(uN2,p*.09,w).b*.13;}`,
    col: `vec3 a=tri(uN,vP*.07,bw),a2=tri(uN,vP*.03+.5,bw),d=tri(uN2,vP*.2,bw); float fb=triL(uN3,vP*.11,bw,2.).b;
    col=mix(vec3(.240,.038,.032),vec3(.50,.165,.128),smoothstep(.2,.85,a.r*.42+a2.r*.38+d.g*.2)); col=mix(col,vec3(.66,.40,.325),smoothstep(.15,.95,fb*.75+a2.b*.25)*.30);
    // isole di grasso sulla faccia esterna
    vec2 L=lobi(vP,bw); float f=smoothstep(.70,.96,a2.b*.62+a.r*.42+(L.x-.5)*.20)*(1.-vW.y); vec3 fc=mix(vec3(.55,.24,.07),vec3(.76,.49,.20),L.x); fc=mix(fc,vec3(.40,.09,.03),L.y*.6); col=mix(col,fc,f*.62);
    col=mix(col,mix(vec3(.42,.120,.096),vec3(.64,.330,.265),a.r*.6+fb*.35),vW.y*.70);
    float v1=vasi(vP,bw,.060,.020),v2=vasi(vP+2.3,bw,.19,.030); col=mix(col,vec3(.26,.014,.022),v1*.50); col=mix(col,vec3(.40,.030,.022),v2*.45); ro=.30+.10*(d.g-.5);
    // margine appena tagliato: collagene chiaro, orlo che sanguina
    float ed=smoothstep(.55,1.,vW.x+(d.g-.5)*.25); col=mix(col,vec3(.70,.43,.35),ed*.55); 
    float low=smoothstep(-1.,-7.6,vP.y); th=max(0.,low*.55+a2.r*.42+d.g*.16+uBlood*.25-.52)*.085*uRaw+ed*smoothstep(.45,.75,triL(uN2,vP*.16+.2,bw,1.).r)*.012; ro=mix(ro,.10,smoothstep(.004,.02,th));`,
  },
  wound: {
    pars: `uniform float uZScalp,uZBovie,uZSaw;
    float por(vec3 p,vec3 w){return smoothstep(.34,.0,tri(uN,p*.52+.2,w).b);}
    float hgt(vec3 p,vec3 w){vec3 a=tri(uN,p*.1,w),b=tri(uN2,p*.45,w);float L=vL,sk=0.,fa=0.,mu=0.,bo=0.;
      if(L<1.5) sk=b.g*.010+por(p,w)*-.012+tri(uN,p*.9,w).b*.0045+tri(uN2,p*.10,w).b*.05+tri(uN,p*.05,w).r*.05+tri(uN2,p*.11,w).g*.016; if(L>1.1&&L<2.8) fa=tri(uN,p*.30,w).b*.085+tri(uN2,p*.2,w).b*.16+tri(uN,p*.62,w).b*.03; if(L>2.4) mu=a.g*.026+b.g*.012+tri(uN2,p*.12,w).b*.06; if(L>3.6) bo=tri(uN2,p*.55,w).g*.045+tri(uN,p*.6,w).b*.03;
      float r=mix(sk,fa,smoothstep(1.1,1.5,L)); r=mix(r,mu,smoothstep(2.4,2.8,L)); return mix(r,bo,smoothstep(3.6,3.9,L)*(1.-smoothstep(4.6,4.95,L)));}`,
    col: `float L=vL; vec3 a=tri(uN,vP*.1,bw),b=tri(uN2,vP*.4,bw),a2=tri(uN,vP*.03+.3,bw),lb=tri(uN,vP*.30,bw),l2=tri(uN,vP*.62,bw);
    // cute con disinfettante passato a pennellate, pori, follicoli
    vec2 bq2=mat2(.82,-.57,.57,.82)*vP.xz; float br=texture2D(uN,bq2*vec2(.045,.012)).r*.72+texture2D(uN2,bq2*vec2(.07,.012)).g*.28; float iod=.46+.42*smoothstep(.20,.80,br*.55+a2.r*.55);
    vec3 bare=mix(vec3(.44,.215,.135),vec3(.60,.345,.235),a.r*.4+a2.r*.6); bare=mix(bare,vec3(.52,.19,.13),smoothstep(.55,.85,tri(uN2,vP*.05,bw).g+b.b*.15)*.45); vec3 skin=bare*mix(vec3(1.),vec3(.80,.46,.17),iod);
    float po=por(vP,bw); skin*=1.-.22*po; skin*=.93+.14*b.g; float fol=smoothstep(.10,.0,tri(uN,vP*.155+.6,bw).b); skin=mix(skin,vec3(.10,.045,.025),fol*.30*smoothstep(.35,.7,a.r)); { vec2 mg=vP.xz*.36+3.1,mi=floor(mg),mf=fract(mg)-.5; vec2 mr=texture2D(uN2,(mi+.5)*vec2(.173,.291)).rg; float md=length((mf-(mr-.5)*.7)*vec2(1.,1.2))+.02*b.g; skin=mix(skin,vec3(.10,.035,.02),smoothstep(.035+.03*mr.y,.02,md)*step(.72,mr.x)*.75); }
    // tratto del pennarello chirurgico sulla linea mediana
    { float wob=(texture2D(uN,vec2(vP.z*.021,.3)).r-.5)*.34; float dx=abs(vP.x+2.-wob*.55); float ln=smoothstep(.085,.045,dx)*step(-9.9,vP.z)*step(vP.z,8.5); float tk=smoothstep(.075,.035,abs(fract((vP.z+9.9)/4.6)-.5)*4.6)*step(dx,.62)*step(-9.9,vP.z)*step(vP.z,8.5); float ink=max(ln,tk)*(.45+.55*smoothstep(.25,.6,b.g))*(1.-smoothstep(.05,.5,uRaw)); skin=mix(skin,vec3(.045,.022,.13),ink*.78*step(L,.8)); }
    vec3 fatc=mix(vec3(.50,.17,.030),vec3(.80,.50,.17),lb.b*.55+l2.b*.30+a.r*.15); fatc=mix(fatc,vec3(.52,.07,.03),smoothstep(.52,.85,a2.r+(1.-lb.b)*.30)*.60);
    vec3 mus=mix(vec3(.17,.012,.010),vec3(.42,.070,.050),a.g*.8+b.g*.2); vec3 per=mix(vec3(.46,.17,.09),vec3(.68,.40,.23),a.r); per=mix(per,vec3(.34,.02,.012),smoothstep(.45,.8,a2.r*.8+a.g*.25));
    float bov=1.-smoothstep(uZBovie-.25,uZBovie+.05,vP.z); vec3 top=mix(mix(fatc,mus,.35),mix(per,mus,smoothstep(.1,.5,abs(vL-3.45))*.35),bov); float ch=bov*smoothstep(.28,.02,abs(vP.x+2.+.05*sin(vP.z*3.))-.02)*(1.-smoothstep(3.55,3.6,vL)); top=mix(top,vec3(.06,.02,.012),ch*.75);
    vec3 mar=mix(vec3(.20,.018,.012),vec3(.46,.13,.075),tri(uN2,vP*.55,bw).g*.7+l2.b*.3); vec3 cor=mix(vec3(.62,.38,.21),vec3(.78,.58,.38),b.g); float sh=smoothstep(.36,.5,abs(vL-4.25)); vec3 bone=mix(mar,cor,sh*.85);
    vec3 derm=mix(vec3(.62,.27,.19),vec3(.80,.52,.40),smoothstep(.3,.7,b.g+a.r*.3)); derm=mix(derm,vec3(.40,.03,.02),smoothstep(.52,.80,texture2D(uN,vec2(vP.z*.19,vP.x*.05)).r)*.8);
    col=mix(skin,derm,smoothstep(.78,1.,L)); col=mix(col,fatc,smoothstep(1.12,1.36,L)); col=mix(col,mus,smoothstep(2.35,2.6,L)*.9); col=mix(col,top,smoothstep(2.75,3.,L)); col=mix(col,bone,smoothstep(3.72,3.84,L)); col=mix(col,vec3(.34,.09,.06),smoothstep(4.85,5.,L));
    float raw=smoothstep(.86,1.05,L); float drip=texture2D(uN,vec2(vP.z*.21,vP.y*.035+.3)).r*.55+texture2D(uN2,vec2(vP.z*.10,vP.y*.02)).g*.45; th=raw*max(0.,drip*1.05+a2.r*.38+uBlood*.3-.62+.10*smoothstep(3.7,4.2,L))*.13*(1.-.55*ch); ro=mix(.52-.16*iod*br+.10*po,mix(.36,.46,smoothstep(3.7,3.9,L)),raw); wetK=mix(.42*iod,1.,raw); ro=mix(ro,.09,smoothstep(.004,.02,th));`,
  },
  // --- distretti vascolari (collo, gamba): cute con piu' incisioni, pareti della ferita, muscoli, arterie apribili, nervi, placca
  cute: {
    out: 1,
    pars: `uniform vec4 uCA[4],uCB[4],uInk,uMap,uHair; uniform float uMapOn;
    // capelli rasati a 1-2 mm: un tratto sottile per cella, inclinato come cresce il capello. x copertura, y grigio
    vec2 rasati(vec2 p,float px){ vec2 o=vec2(0.); vec2 g=p/.066,i=floor(g); for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){ vec2 c=i+vec2(float(a),float(b)); vec3 h=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9))))*43758.5453); if(h.z>.90)continue; vec2 q=p-(c+.5+(h.xy-.5)*.9)*.066; float an=atan(uHair.z,uHair.y)+(h.x-.5)*.9+.35*sin(p.x*.9+p.y*.7); vec2 d=vec2(cos(an),sin(an)); float L=.030+.050*h.y,t=clamp(dot(q,d),0.,L),r=length(q-d*t),w=.0042*(1.-.55*t/L); float m=1.-smoothstep(w,w+max(px,.004),r); m*=min(1.,w*2.2/max(px,.004)); if(m>o.x)o=vec2(m,step(.46,h.z)); } return o; }
    float por(vec3 p,vec3 w){return smoothstep(.34,.0,tri(uN,p*.52+.2,w).b);}
    // semiapertura dell'incisione i nel punto p; q = (trasversale cm, longitudinale -1..1)
    float cutW(int i,vec2 p,out vec2 q){ vec4 a=uCA[i],b=uCB[i]; vec2 d=p-a.xy; q=vec2(d.x*a.w-d.y*a.z,(d.x*a.z+d.y*a.w)/b.x); float v=abs(q.y); if(v>=1.)return 0.; return pow(1.-pow(v,2.6),.6)*b.y*smoothstep(0.,1.2,(b.z-q.y)*b.x)*(1.-smoothstep(-.2,.9,(b.w-q.y)*b.x)); }
    float hgt(vec3 p,vec3 w){vec3 b=tri(uN2,p*.45,w);return (b.g*.010+por(p,w)*-.012+tri(uN,p*.9,w).b*.0045+tri(uN2,p*.11,w).g*.016)*(1.-.80*uHair.x)+tri(uN2,p*.10,w).b*.05*(1.-.45*uHair.x)+tri(uN,p*.05,w).r*.05;}`,
    col: `float eg=9.,inkA=0.; for(int i=0;i<4;i++){ if(uCB[i].x<.01)continue; vec2 q; float w=cutW(i,vP.xz,q); if(abs(q.x)<w)discard; if(abs(q.y)<1.&&w>.01)eg=min(eg,abs(q.x)-w); float wb=(texture2D(uN,vec2(q.y*.11+float(i)*.3,.3)).r-.5)*.16; float ln=smoothstep(.075,.035,abs(q.x-wb))*step(abs(q.y),1.); float tk=smoothstep(.065,.03,abs(fract(q.y*uCB[i].x/2.4+.5)-.5)*2.4)*step(abs(q.x-wb),.42)*step(abs(q.y),1.); inkA=max(inkA,max(ln,tk)*uInk[i]); }
    if(uMapOn>.01){ vec2 a=uMap.xy,b=uMap.zw-a; float t=clamp(dot(vP.xz-a,b)/dot(b,b),0.,1.),l=length(b); vec2 c=a+b*t; float d=length(vP.xz-c-vec2(sin(t*l*.55)*.28,0.)); inkA=max(inkA,smoothstep(.07,.03,d)*step(.42,fract(t*l*.85))*step(.001,t)*step(t,.999)*uMapOn*.8); }
    vec3 a=tri(uN,vP*.1,bw),b=tri(uN2,vP*.4,bw),a2=tri(uN,vP*.03+.3,bw);
    vec2 bq2=mat2(.82,-.57,.57,.82)*vP.xz; float br=texture2D(uN,bq2*vec2(.045,.012)).r*.72+texture2D(uN2,bq2*vec2(.07,.012)).g*.28; float iod=(.46+.42*smoothstep(.20,.80,br*.55+a2.r*.55))*(1.-.52*uHair.x);
    vec3 bare=mix(vec3(.44,.215,.135),vec3(.60,.345,.235),a.r*.4+a2.r*.6); bare=mix(bare,vec3(.52,.19,.13),smoothstep(.55,.85,tri(uN2,vP*.05,bw).g+b.b*.15)*.45); col=bare*mix(vec3(1.),vec3(.80,.46,.17),iod);
    float po=por(vP,bw); col*=1.-.22*po; col*=.93+.14*b.g; float fol=smoothstep(.10,.0,tri(uN,vP*.155+.6,bw).b); col=mix(col,vec3(.10,.045,.025),fol*.22*smoothstep(.35,.7,a.r)); { vec2 mg=vP.xz*.36+3.1,mi=floor(mg),mf=fract(mg)-.5; vec2 mr=texture2D(uN2,(mi+.5)*vec2(.173,.291)).rg; float md=length((mf-(mr-.5)*.7)*vec2(1.,1.2))+.02*b.g; col=mix(col,vec3(.10,.035,.02),smoothstep(.035+.03*mr.y,.02,md)*step(.76,mr.x)*.7); }
    if(uHair.x>.01){ float px=length(fwidth(vP.xz)),lon=smoothstep(.022,.055,px); vec2 cp=(1.-lon)*rasati(vP.xz,px)*vec2(1.,1.); float gr=cp.x>0.?cp.y/(1.-lon+1e-4):0.; vec3 hc=mix(vec3(.050,.034,.024),vec3(.42,.38,.34),gr); float zn=uHair.x*smoothstep(.05,.45,a2.r+.25); col=mix(col,vec3(dot(col,vec3(.4,.4,.2)))*vec3(1.16,.98,.88),.34*zn); col*=mix(vec3(1.),vec3(.90,.90,.92),zn); col=mix(col,hc,cp.x*zn*.92); col=mix(col,col*vec3(.70,.70,.71),lon*zn*.55); }
    col=mix(col,vec3(.045,.022,.13),inkA*(.45+.55*smoothstep(.25,.6,b.g))*.80); col=mix(col,vec3(.44,.06,.035),smoothstep(.26,.0,eg)*.42); if(uHair.x>.01&&uCB[0].w>-1.){ vec2 q; cutW(0,vP.xz,q); float cl=step(abs(q.y),1.)*smoothstep(-.02,.05,uCB[0].w-q.y)*smoothstep(1.,.96,abs(q.y)),wv=(texture2D(uN,vec2(q.y*.30,.7)).r-.5)*.07,d=abs(q.x-wv); col=mix(col,vec3(.50,.11,.075),cl*smoothstep(.34,.04,d)*.38); col=mix(col,vec3(.16,.014,.010),cl*smoothstep(.034,.012,d)*(.72+.28*b.g)); } ro=.52-.16*iod*br+.10*po; wetK=.42*iod; th=smoothstep(.10,.0,eg)*.006;`,
  },
  // vL: .8 derma, 1.2-2.3 grasso, 2.4-2.7 fascia/platisma, 2.8-3.5 muscolo, 3.7-4.3 fascia chiara, 4.5+ tessuto lasso di fondo
  parete: {
    aL: 1,
    pars: `uniform vec3 uFib; float fibr(vec3 p){vec3 d=normalize(uFib); vec3 q=p-d*dot(p,d)*.88; return texture2D(uN,vec2(q.x+q.y*.7,q.z-q.y*.4)*.34).g;}
    float hgt(vec3 p,vec3 w){float L=vL;vec3 b=tri(uN2,p*.45,w);float fa=tri(uN,p*.30,w).b*.085+tri(uN2,p*.2,w).b*.13+tri(uN,p*.62,w).b*.03,mu=fibr(p)*.055+b.g*.012+tri(uN2,p*.12,w).b*.05,lo=tri(uN,p*.22,w).b*.09+tri(uN2,p*.16,w).b*.16+b.g*.02;
      float r=mix(b.g*.02,fa,smoothstep(1.05,1.35,L)); r=mix(r,mu,smoothstep(2.35,2.8,L)); return mix(r,lo,smoothstep(4.2,4.6,L));}`,
    col: `float L=vL; vec3 a=tri(uN,vP*.1,bw),b=tri(uN2,vP*.4,bw),a2=tri(uN,vP*.03+.3,bw),lb=tri(uN,vP*.30,bw),l2=tri(uN,vP*.62,bw); float fb=fibr(vP);
    vec3 derm=mix(vec3(.62,.27,.19),vec3(.80,.52,.40),smoothstep(.3,.7,b.g+a.r*.3)); derm=mix(derm,vec3(.40,.03,.02),smoothstep(.52,.80,tri(uN,vP*.19,bw).r)*.7);
    vec3 fatc=mix(vec3(.50,.17,.030),vec3(.80,.50,.17),lb.b*.55+l2.b*.30+a.r*.15); fatc=mix(fatc,vec3(.52,.07,.03),smoothstep(.52,.85,a2.r+(1.-lb.b)*.30)*.60);
    vec3 mus=mix(vec3(.15,.012,.010),vec3(.42,.065,.045),fb*.75+b.g*.25); mus=mix(mus,vec3(.56,.26,.18),smoothstep(.62,.85,fb*.6+a.r*.5)*.35); vec3 fas=mix(vec3(.46,.17,.12),vec3(.70,.44,.34),a.r*.5+fb*.5);
    vec3 lax=mix(vec3(.33,.060,.040),vec3(.60,.25,.13),a.r*.45+lb.b*.4); lax=mix(lax,fatc,smoothstep(.46,.80,a2.b*.5+a.g*.5)*.55); lax=mix(lax,vec3(.68,.42,.33),smoothstep(.66,.9,a.g*.5+b.g*.5)*.4);
    col=mix(derm,fatc,smoothstep(1.08,1.3,L)); col=mix(col,mix(fas,mus,.5),smoothstep(2.32,2.5,L)); col=mix(col,mus,smoothstep(2.62,2.85,L)); col=mix(col,fas,smoothstep(3.5,3.75,L)); col=mix(col,lax,smoothstep(4.2,4.5,L));
    float drip=texture2D(uN,vec2((vP.x+vP.z)*.21,vP.y*.05+.3)).r*.55+a2.g*.45; th=max(0.,drip*.95+a2.r*.40+uBlood*.3-.66)*.10*smoothstep(.85,1.1,L); ro=mix(.40,.33,smoothstep(2.3,2.8,L)); ro=mix(ro,.09,smoothstep(.004,.02,th));`,
  },
  muscolo: {
    pars: `uniform vec3 uFib; float fibr(vec3 p,float k){vec3 d=normalize(uFib); vec3 q=p-d*dot(p,d)*.90; return texture2D(uN,vec2(q.x+q.y*.7,q.z-q.y*.4)*k).g;} float hgt(vec3 p,vec3 w){return fibr(p,.30)*.060+fibr(p,.75)*.018+tri(uN2,p*.12,w).b*.06+tri(uN2,p*.5,w).g*.008;}`,
    col: `vec3 a=tri(uN,vP*.1,bw),b=tri(uN2,vP*.35,bw),a2=tri(uN,vP*.04+.3,bw); float f1=fibr(vP,.30),f2=fibr(vP,.75); col=mix(vec3(.13,.010,.009),vec3(.40,.060,.042),f1*.6+f2*.3+a2.r*.2); col=mix(col,vec3(.60,.32,.24),smoothstep(.60,.86,f1*.5+a.r*.5)*.42); float fat=smoothstep(.62,.86,a2.b*.6+a.r*.4); col=mix(col,vec3(.66,.36,.13),fat*.45); ro=.33+.1*(b.g-.5); th=smoothstep(.62,.95,a2.r*.6+b.g*.3)*.012*uRaw;`,
  },
  // vW: x polso a valle del clamp, y polso a monte, z faccia interna, w ombra
  arteria: {
    pars: `uniform vec3 uCa,uCb; uniform vec4 uAth; uniform float uAthK; ${FAT} float hgt(vec3 p,vec3 w){return tri(uN,p*.16,w).g*.010*(1.-vW.z)+tri(uN2,p*.6,w).g*.007+tri(uN2,p*.13,w).b*.035;}`,
    col: `vec3 a=tri(uN,vP*.14,bw),b=tri(uN2,vP*.4,bw),a2=tri(uN,vP*.06+.2,bw); col=mix(uCa,uCb,a.r*.45+a2.r*.40+b.g*.18); float fat=smoothstep(.60,.98,a2.r*.62+a.r*.42+(tri(uN,vP*.24,bw).b-.6)*.22); col=mix(col,vec3(.70,.42,.18),fat*.40*(1.-vW.z));
    float cap=net(vP,bw,.24)*smoothstep(.36,.62,a.r+b.g*.2); col=mix(col,vec3(.40,.030,.026),cap*.55*(1.-vW.z)); float at=(1.-smoothstep(.55,1.,distance(vP,uAth.xyz)/uAth.w))*uAthK*(1.-vW.z)*smoothstep(.25,.7,a.r*.6+b.g*.5); col=mix(col,vec3(.78,.60,.30),at*.62);
    col=mix(col,mix(vec3(.60,.30,.20),vec3(.82,.60,.44),a.r*.6+b.g*.4),vW.z*.92); ro=.32+.12*(b.g-.5); th=smoothstep(.60,.95,a2.r*.55+b.g*.25+a.r*.3)*.012*uRaw*(1.-vW.z*.6);`,
  },
  nervo: {
    pars: `float hgt(vec3 p,vec3 w){return tri(uN,p*.5,w).g*.022+tri(uN2,p*.9,w).g*.008;}`,
    col: `vec3 a=tri(uN,vP*.4,bw),b=tri(uN2,vP*.7,bw); col=mix(vec3(.62,.45,.26),vec3(.86,.74,.54),a.g*.6+b.g*.4); float cap=smoothstep(.22,.02,tri(uN,vP*.45+.17,bw).b); col=mix(col,vec3(.55,.10,.07),cap*.35); ro=.30; th=smoothstep(.66,.95,a.r)*.008*uRaw;`,
  },
  placca: {
    pars: `float hgt(vec3 p,vec3 w){return tri(uN,p*.35,w).b*.075+tri(uN2,p*.8,w).g*.035+tri(uN,p*.18,w).r*.07;}`,
    col: `vec3 a=tri(uN,vP*.28,bw),b=tri(uN2,vP*.7,bw),c=tri(uN,vP*.12+.4,bw); col=mix(vec3(.60,.33,.10),vec3(.90,.74,.42),a.r*.5+b.g*.5); col=mix(col,vec3(.93,.88,.74),smoothstep(.58,.80,a.b*.5+b.b*.5)*.75); col=mix(col,vec3(.20,.022,.015),smoothstep(.60,.84,c.r*.7+b.g*.3)*.72); ro=.42; th=smoothstep(.62,.9,c.g)*.012;`,
  },
  // --- cranio. vL = profondita' dalla superficie esterna in cm: tavolato esterno, diploe spugnosa, tavolato interno. vW: x osso rimasto sotto (cm), y raschiato, z cera, w ombra
  osso: {
    aL: 1, glo: 'smoothstep(.0005,.004,vL)*(1.-smoothstep(.030,.075,vL))',   // spigolo vivo del foro: meno lucido del resto
    bp: 'bordo(vP)',
    // accanto al foro il sangue si legge un po' piu' in fuori: una cella della mappa a cavallo dello spigolo appartiene al pozzo e disegnerebbe dei denti
    pars: `uniform vec2 uTav; uniform float uRt; vec3 bordo(vec3 p){ float r=length(p.xz),q=r-uRt; return uRt<.05||vL>.016||q<-.03||q>.34?p:vec3(p.x/r*(uRt+mix(.17,.34,clamp(q/.34,0.,1.))),p.y,p.z/r*(uRt+mix(.17,.34,clamp(q/.34,0.,1.)))); }
    float dipl(float L){return smoothstep(uTav.x-.025,uTav.x+.035,L)*(1.-smoothstep(uTav.y-.035,uTav.y+.025,L));}
    float pori(vec3 p,vec3 w){return smoothstep(.62,.16,tri(uN,p*.62+.13,w).b+(tri(uN2,p*1.7,w).g-.5)*.45);}
    float hgt(vec3 p,vec3 w){float d=dipl(vL)*(1.-vW.z),r=length(p.xz),tg=step(.012,vL)*(1.-vW.z); vec3 b=tri(uN2,p*1.3,w);
      return mix(b.g*.007+tri(uN,p*.9,w).b*.006,-pori(p,w)*.055+b.g*.012,d)+tg*(1.-d)*sin(r*210.+b.g*3.)*.0011+vW.z*tri(uN2,p*.6,w).b*.03;}`,
    col: `float L=vL+(tri(uN2,vP*.8,bw).b-.5)*.05; vec3 a=tri(uN,vP*.35,bw),b=tri(uN2,vP*1.5,bw),a2=tri(uN,vP*.11+.3,bw); float d=dipl(L),taglio=step(.012,vL);
    // tavolato: avorio con chiazze rosate, forellini dei vasi emissari
    vec3 av=mix(vec3(.60,.415,.255),vec3(.83,.69,.50),a.r*.45+a2.r*.40+b.g*.15); av=mix(av,vec3(.68,.33,.22),smoothstep(.50,.86,a2.g*.55+a.g*.45)*.42*(1.-taglio*.6)); float fo=smoothstep(.16,.03,tri(uN,vP*.40+.55,bw).b)*smoothstep(.42,.70,a.r); av=mix(av,vec3(.26,.022,.016),fo*.80*(1.-taglio));
    float gr=smoothstep(.62,.80,texture2D(uN,vec2(vP.x*.9+vP.z*.25,vP.z*.07)).g)*(1.-taglio)*vW.y; av=mix(av,av*vec3(.72,.60,.50),gr*.35);
    // diploe: trabecole rosee, cavita' piene di midollo e sangue
    float po=pori(vP,bw); vec3 tr=mix(vec3(.50,.185,.105),vec3(.76,.47,.31),b.g*.6+a.g*.4); vec3 di=mix(tr,mix(vec3(.105,.0060,.0050),vec3(.27,.020,.014),b.g),po*.92);
    // l'ultimo strato e' cosi' sottile che lascia intravedere il blu della dura
    vec3 ti=mix(av*vec3(.98,.95,.93),vec3(.33,.215,.225),smoothstep(.13,.02,vW.x)*.72*taglio); col=mix(mix(av,ti,step(uTav.y-.05,L)),di,d); vec3 ce=mix(vec3(.74,.59,.36),vec3(.86,.74,.52),a.r); col=mix(col,ce,vW.z*.93);
    ro=mix(mix(.46,.33,d),.50,vW.z)+.10*(b.g-.5); wetK=mix(mix(.55,1.,d),.25,vW.z); th=d*(1.-vW.z)*(po*.020+smoothstep(.50,.80,a2.r)*.022)*uRaw+(1.-taglio)*smoothstep(.60,.95,a2.r*.6+a.b*.4)*.006*uRaw;`,
  },
  // vW: xy posizione a riposo rispetto al centro del foro, z vicinanza al margine tagliato, w ombra
  dura: {
    pars: `uniform float uCoa,uBruc,uEma,uLembi;
    // arteria meningea che attraversa il foro, con un ramo; restituisce distanza dall'asse e raggio
    vec2 mening(vec2 q){ float s=q.y*.92-q.x*.39,t=q.x*.92+q.y*.39; float c=.13*sin(s*2.6+.5)-.13; float d=abs(t-c),r=.043; float s2=s+.10; float c2=c+max(0.,-s2)*.80+.05*sin(s2*7.); float e=s2<0.?abs(t-c2):9.; return e<d?vec2(e,.027):vec2(d,r); }
    float tronco(vec2 q){ float s=q.y*.92-q.x*.39,t=q.x*.92+q.y*.39; return abs(t-.13*sin(s*2.6+.5)+.13); }
    // fasci di collagene ondulati, che cambiano verso a chiazze: non una trama regolare
    float fasci(vec2 q,float an){ vec2 d=vec2(cos(an),sin(an)); return texture2D(uN,vec2(dot(q,vec2(-d.y,d.x))*.30,dot(q,d)*.045)).g; }
    float fibre(vec2 q){ vec2 w=q+(texture2D(uN2,q*.13+.2).rb-.5)*.42; return mix(fasci(w,.95),fasci(w+3.7,1.75),smoothstep(.34,.66,texture2D(uN2,q*.10+.5).g)); }
    float hgt(vec3 p,vec3 w){vec3 b=tri(uN2,p*1.1,w); float f=fibre(p.xz); vec2 m=mening(p.xz); m.y*=1.-.30*uCoa; float ar=(1.-smoothstep(0.,m.y,m.x)); return f*.010+b.g*.004+tri(uN2,p*.30,w).b*.018+ar*.045*(1.-uCoa*.80)*(1.-uLembi);}`,
    col: `vec2 q=vW.xy; vec3 a=tri(uN,vP*.35,bw),b=tri(uN2,vP*1.2,bw),a2=tri(uN,vP*.12+.2,bw); float f=fibre(q);
    // madreperla con fibre a fasci; il liquido scuro che c'e' sotto la fa sembrare grigio azzurra
    col=mix(vec3(.47,.365,.315),vec3(.80,.715,.640),smoothstep(.20,.85,f*.50+a2.r*.50)); col=mix(col,mix(vec3(.165,.155,.190),vec3(.285,.265,.300),f*.6+a2.g*.4),uEma*(.50+.26*a2.r)); col=mix(col,vec3(.60,.20,.15),smoothstep(.55,.85,a2.g*.6+a.r*.4)*.22);
    float cp=vasi(vP+1.3,bw,.55,.03); col=mix(col,vec3(.40,.055,.050),cp*.36*(1.-uBruc*.5));
    vec2 m=mening(q); m.y*=1.-.30*uCoa; float tk=tronco(q),ar=1.-smoothstep(m.y*.72,m.y*1.12,m.x),ve=smoothstep(.036,.055,tk)*(1.-smoothstep(.052+.040*a.r,.092+.050*a.r,tk)); vec3 ro1=mix(vec3(.36,.030,.022),vec3(.62,.13,.085),1.-smoothstep(0.,m.y*.8,m.x)); vec3 br=mix(vec3(.040,.018,.010),vec3(.24,.115,.060),b.g*.7+a.r*.3);
    col=mix(col,vec3(.190,.050,.075),ve*(.30+.35*b.g)*(1.-uCoa)); col=mix(col,mix(ro1,br,uCoa),ar*(1.-uCoa*.15)); col=mix(col,mix(vec3(.62,.47,.30),br,smoothstep(.45,.8,b.g)*.7),uCoa*(1.-smoothstep(m.y*1.2,m.y*3.4,m.x))*(1.-ar)*.62);
    // margine: bianco appena tagliato, poi bruno e nero dopo la bipolare
    float ed=smoothstep(.25,1.,vW.z+(b.g-.5)*.35); col=mix(col,vec3(.80,.70,.61),ed*.55*(1.-uBruc)); col=mix(col,vec3(.50,.31,.155),smoothstep(.05,.45,vW.z)*uBruc*.75); col=mix(col,vec3(.030,.013,.007),ed*uBruc*(.55+.4*a.r));
    float cs=uCoa*(1.-smoothstep(m.y*1.2,m.y*3.4,m.x)); ro=.30+.10*(b.g-.5)+.25*ed*uBruc+.28*cs; th=(1.-uBruc)*ed*smoothstep(.45,.75,a.r)*.010; wetK=(1.-.6*ed*uBruc)*(1.-.75*cs);`,
  },
  // membrane dell'ematoma: tessuto giovane, giallo aranciato con capillari (l'esterna) o bruno chiaro. vW.z margine
  membr: {
    pars: `uniform float uBruc; float hgt(vec3 p,vec3 w){return tri(uN2,p*.9,w).g*.004+tri(uN,p*.25,w).r*.016+tri(uN2,p*.20,w).b*.03;}`,
    col: `vec3 a=tri(uN,vP*.40,bw),b=tri(uN2,vP*1.3,bw),a2=tri(uN,vP*.15+.6,bw); col=mix(vec3(.085,.034,.020),vec3(.285,.135,.050),smoothstep(.28,.80,a.r*.35+a2.r*.65)); col=mix(col,vec3(.070,.040,.048),smoothstep(.45,.75,a2.b)*.55); col=mix(col,vec3(.250,.026,.016),smoothstep(.48,.80,a2.g*.5+a.g*.3+b.g*.2)*.62); float v1=vasi(vP,bw,.40,.02),v2=vasi(vP+2.1,bw,.95,.05); col=mix(col,vec3(.36,.020,.016),max(v1*.70,v2*.50));
    float ed=smoothstep(.3,1.,vW.z+(b.g-.5)*.3); col=mix(col,vec3(.060,.026,.012),ed*uBruc*.85); ro=.26+.10*(b.g-.5); th=smoothstep(.55,.9,a2.r)*.006;`,
  },
  // corteccia vista attraverso la membrana interna. vW: x solco (0 cresta, 1 fondo), z lontananza dal foro, w ombra
  cervello: {
    lav: 1, lume: 'vec3(1.,.95,.88)*1.35*exp(-dot(vP.xz,vP.xz)*.55)',   // lampada frontale: entra nel foro lungo lo sguardo, dove le lampade di sala non arrivano
    pars: `uniform float uMi;
    // vasi della superficie: una vena scura nel solco, arteriole rosse piu' sottili che si dividono. x arterie, y vene
    float ramo(vec2 p,float an,float off,float ph,float r,float a){ vec2 d=vec2(cos(an),sin(an)); float s=dot(p,d),t=dot(p,vec2(-d.y,d.x)),c=off+a*sin(s*3.1+ph)+a*.42*sin(s*7.7+ph*2.3)+a*.16*sin(s*17.+ph); r*=.8+.3*sin(s*5.+ph); return 1.-smoothstep(r*.55,r,abs(t-c)); }
    vec2 piali(vec2 p){ float a=max(max(ramo(p,.55,.10,.4,.019,.10),ramo(p,1.35,-.22,2.1,.011,.09)),max(ramo(p,2.45,.30,4.,.010,.08),ramo(p,.10,-.36,1.2,.009,.07))); return vec2(a,max(ramo(p,1.05,-.05,3.3,.033,.12),ramo(p,2.05,-.18,.9,.016,.10))); }
    float hgt(vec3 p,vec3 w){vec2 v=piali(p.xz); return tri(uN2,p*.55,w).g*.006+tri(uN,p*.25,w).r*.016+max(v.x*.010,v.y*.013);}`,
    col: `vec3 a=tri(uN,vP*.22,bw),b=tri(uN2,vP*.9,bw),a2=tri(uN,vP*.09+.4,bw); col=mix(vec3(.46,.175,.165),vec3(.72,.400,.360),smoothstep(.2,.8,a.r*.45+a2.r*.55)); col=mix(col,vec3(.30,.075,.075),smoothstep(.15,.95,vW.x)*.85);
    float v0=max(vasi(vP+.7,bw,.20,.013),smoothstep(.35,.9,vW.x)*.5),v1=vasi(vP,bw,.45,.02),v2=vasi(vP+1.9,bw,1.05,.05); col=mix(col,vec3(.135,.014,.048),v0*.85); col=mix(col,vec3(.46,.035,.026),v1*.80); col=mix(col,vec3(.52,.070,.050),v2*.60); { vec2 pv=piali(vP.xz); col=mix(col,mix(vec3(.085,.010,.040),vec3(.20,.030,.075),b.g),pv.y*.86); col=mix(col,mix(vec3(.40,.018,.014),vec3(.62,.070,.050),b.g),pv.x*.90); }
    // membrana interna: velo giallo bruno, con depositi di emosiderina
    vec3 ve=mix(vec3(.56,.300,.095),vec3(.74,.51,.22),a2.g*.5+a.g*.5); float mm=uMi*(.10+.26*smoothstep(.3,.8,a2.b*.5+a.r*.5)); col=mix(col,ve*(.55+.6*col),mm); col=mix(col,vec3(.23,.070,.022),smoothstep(.60,.86,a2.r*.6+b.g*.4)*uMi*.60); ro=.24+.10*(b.g-.5);`,
  },
  toppa: {
    pars: `float hgt(vec3 p,vec3 w){return (sin(p.x*34.+p.z*11.)*sin(p.z*34.-p.x*11.))*.006+tri(uN2,p*.3,w).g*.02;}`,
    col: `vec3 a=tri(uN,vP*.2,bw),b=tri(uN2,vP*.6,bw); float we=sin(vP.x*34.+vP.z*11.)*sin(vP.z*34.-vP.x*11.); col=vec3(.80,.77,.70)*(.88+.10*we+.08*b.g); ro=.55; th=smoothstep(.55,.95,a.r*.7+b.g*.3)*.020;`,
  },
};
// --- craniotomia per ematoma epidurale (regions/craniotomy.js). uEd: mappa cotta una volta sola, r distanza dall'asse delle arterie meningee, g dalle vene, b dalla rima di frattura (cm); uEr: x, z di partenza e 1/lato
const EDMAP = 'uniform sampler2D uEd; uniform vec3 uEr; vec4 edm(vec2 p){ return texture2D(uEd,(p-uEr.xy)*uEr.z); }';
Object.assign(KIND, {
  // cute con l'attaccatura dei capelli: fronte e tempia nude, basetta davanti all'orecchio. Lo stesso disegno della cute comune, ma la quantita' di capelli cambia da punto a punto
  edcute: {
    out: 1,   // uInc: x avanzamento del taglio, y avanzamento della chiusura, z matita, w ferita aperta. Sulle maglie che seguono il taglio vW = distanza dal margine, posizione lungo il taglio, 1
    pars: 'uniform vec4 uInc; float hx=0.;' + KIND.cute.pars.replaceAll('uHair.x', 'hx') + ` float hairline(vec2 p){ float e=(texture2D(uN,p*.13).r-.5)*.9+(texture2D(uN2,p*.31).g-.5)*.5,z=p.y; float x0=mix(-6.6,-5.2,smoothstep(-7.,-2.6,z)); x0=mix(x0,-4.1,smoothstep(-2.4,.2,z)); x0=mix(x0,-.35,smoothstep(.4,3.,z)); float h=smoothstep(-.35,.35,p.x-x0+e); h*=1.-smoothstep(4.0,5.6,z+e)*step(p.x,2.6); return h; }`,
    col: 'hx=uHair.x*hairline(vP.xz);' + KIND.cute.col.replaceAll('uHair.x', 'hx') + `
    if(vW.z>.5){ float e=vW.x,cu=smoothstep(-.004,.004,uInc.x-vW.y),ch=smoothstep(-.004,.004,uInc.y-vW.y),wv=(texture2D(uN,vec2(vW.y*3.1,.37)).r-.5)*.05; float tk=step(abs(fract(vW.y*10.+.5)-.5),.0038*2.)*step(e,.34);
      float ik=max(smoothstep(.062,.034,e+wv),tk)*uInc.z*(.45+.55*smoothstep(.25,.6,b.g)); col=mix(col,vec3(.045,.022,.13),ik*.82*(1.-smoothstep(.0,.05,.05-e)*cu));
      float op=cu*(1.-ch); col=mix(col,vec3(.46,.060,.036),op*smoothstep(.22,.0,e)*.55); th=max(th,op*smoothstep(.07,.0,e)*.010); col=mix(col,vec3(.50,.11,.075),ch*smoothstep(.30,.03,e+wv)*.40); col=mix(col,vec3(.13,.012,.009),ch*smoothstep(.030,.010,e)*.85); }`,
  },
  // osso della squama: come osso, ma senza foro centrale; frattura lineare, solchi dei vasi sulla faccia interna. vL = profondita' riportata a .72. vW: x ombra di sangue sotto, y raschiato, z cera, w ombra
  edosso: {
    aL: 1, bp: 'vec3(vP.x-(vP.x-.15)*.38*clamp((1.-vW.w)*2.5,0.,1.)*step(vL,.01),vP.y,vP.z-(vP.z+1.6)*.38*clamp((1.-vW.w)*2.5,0.,1.)*step(vL,.01))', glo: 'smoothstep(.0005,.004,vL)*(1.-smoothstep(.030,.075,vL))',
    pars: EDMAP + KIND.osso.pars.replace(/float pori\(vec3 p,vec3 w\)\{[^}]*\}/, 'float pori(vec3 p,vec3 w){return smoothstep(.30,.72,tri(uN,p*1.05+.13,w).b-(tri(uN2,p*1.7,w).g-.5)*.55);}').replace('b.g*.007+tri(uN,p*.9,w).b*.006', 'b.g*.003+tri(uN,p*.9,w).b*.0012').replace(/uniform float uRt; vec3 bordo\(vec3 p\)\{[\s\S]*?\n/, '\n').replace('+tg*(1.-d)*sin(r*210.+b.g*3.)*.0011', '-step(.60,vL)*(1.-smoothstep(.03,.10,edm(p.xz).r))*.05-(1.-smoothstep(.012,.045,edm(p.xz).b))*.06*(1.-vW.z)'),
    col: KIND.osso.col.replace('a2.g*.55+a.g*.45', 'tri(uN2,vP*.16,bw).b*.55+a2.r*.45').replace('gr*.35', 'gr*.08') + `
    { vec4 m=edm(vP.xz); float j=(b.g-.5)*.030+(tri(uN,vP*1.1,bw).r-.5)*.030; float cr=1.-smoothstep(.006,.022,m.b+max(0.,j)*.8), al=1.-smoothstep(.03,.34,m.b+j*2.); col=mix(col,vec3(.42,.075,.050),al*.42*(.5+.5*a.r)*(1.-vW.z)); col=mix(col,mix(vec3(.030,.0025,.002),ce,vW.z),cr*.96); ro=mix(ro,.22,cr*(1.-vW.z));
      // faccia interna: solchi rosati delle arterie, velo di coagulo
      float ins=step(.655,vL); float gs=1.-smoothstep(.04,.11,m.r); col=mix(col,vec3(.46,.17,.12),ins*gs*.65); col=mix(col,vec3(.13,.008,.007),ins*smoothstep(.40,.75,a2.r*.6+a.g*.45)*vW.x*.80); }`,
  },
  // coagulo fresco: gelatina quasi nera, lucida, con zone piu' rosse dove e' sottile e fili chiari di fibrina. vW: x spessore rimasto (cm), y fronte di rottura, z strato sottile rimasto, w ombra
  edclot: {
    pars: `float gr(vec3 p,vec3 w){ return tri(uN,p*.16,w).r*.6+tri(uN2,p*.22+.3,w).g*.4; }
    // grumi lisci di misura diversa: rumore a valori interpolato con derivata continua, cosi' la gelatina non mostra ne' griglia ne' faccette
    float edh(vec2 i){ return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453); }
    float edv(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(edh(i),edh(i+vec2(1.,0.)),f.x),mix(edh(i+vec2(0.,1.)),edh(i+1.),f.x),f.y); }
    float nub(vec3 p){ vec2 q=p.xz+p.y*.35; mat2 R=mat2(.8,-.6,.6,.8); q+=(vec2(edv(q*.7+5.),edv(q*.7+19.))-.5)*.9; return edv(q*1.05)*.52+edv(R*q*2.2+7.)*.30+edv(q*R*4.6+3.)*.12+edv(q*9.+11.)*.045; }
    float hgt(vec3 p,vec3 w){ float s=tri(uN2,p*.20+.1,w).g; return nub(p)*.33+s*.0022+vW.y*(smoothstep(.38,.64,tri(uN,p*.40,w).r)*.055+s*.020); }`,
    col: `vec3 a=tri(uN,vP*.13,bw),b=tri(uN2,vP*.6,bw),a2=tri(uN,vP*.05+.3,bw); float g=gr(vP,bw),lo=nub(vP); col=mix(vec3(.026,.0019,.0022),vec3(.082,.0046,.0044),smoothstep(.30,.72,g)); col=mix(col,vec3(.150,.0085,.0068),smoothstep(.52,.80,a.r*.5+a2.r*.5)*.50+vW.y*.45*smoothstep(.4,.7,b.g)); col*=.80+.40*smoothstep(.25,.75,lo);
    float sot=1.-smoothstep(.02,.34,vW.x); col=mix(col,vec3(.23,.017,.012),sot*.65); float fi=smoothstep(.45,.95,tri(uN3,vP*.19,bw).b)*smoothstep(.52,.78,a2.r*.5+a.r*.5); col=mix(col,vec3(.30,.085,.062),fi*.34); ro=.13+.10*b.g+.10*fi; wetK=1.;`,
  },
  // dura della convessita': madreperla, con l'arteria meningea media, i suoi rami e le vene che la accompagnano. vW: x velo di coagulo rimasto, y margine scollato, z tesa contro l'osso, w ombra
  eddura: {
    lume: 'vec3(1.,.95,.88)*.34', glo: '.9*(1.-smoothstep(-.03,.0,lacer(vP.xz)))',
    pars: EDMAP + `uniform float uCoa,uPal; uniform vec4 uTear; uniform vec3 uLac;
    float fasci(vec2 q,float an){ vec2 d=vec2(cos(an),sin(an)); return texture2D(uN,vec2(dot(q,vec2(-d.y,d.x))*.20,dot(q,d)*.030)).g; }
    float fibre(vec2 q){ vec2 w=q+(texture2D(uN2,q*.09+.2).rb-.5)*.6; return mix(fasci(w,.95),fasci(w+3.7,1.75),smoothstep(.34,.66,texture2D(uN2,q*.06+.5).g)); }
    float velo(vec3 p,vec3 w){ float n=tri(uN,p*.14,w).r*.50+tri(uN2,p*.34,w).b*.40+tri(uN2,p*.12,w).g*.10; return vW.x*smoothstep(.48-.34*vW.x,.70-.20*vW.x,n); }
    float edh(vec2 i){ return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453); }
    float edv(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(edh(i),edh(i+vec2(1.,0.)),f.x),mix(edh(i+vec2(0.,1.)),edh(i+1.),f.x),f.y); }
    float lacer(vec2 q){ vec2 d=q-uLac.xy; float s=d.x*.96+d.y*.28,t=-d.x*.28+d.y*.96; return uLac.z<.01?9.:max(abs(t-.05*sin(s*5.))-.17*uLac.z*sqrt(max(0.,1.-s*s/.62)),abs(s)-.79); }
    float hgt(vec3 p,vec3 w){ vec4 m=edm(p.xz); float li=smoothstep(-.02,.06,lacer(p.xz)),v=velo(p,w)*li; return fibre(p.xz)*.0035*(1.-v)*li+edv(p.xz*mat2(.8,-.6,.6,.8)*3.1+3.)*.012+edv(p.xz*1.15+9.)*.045*(1.-vW.z)+(1.-smoothstep(0.,.10,m.r))*.055*(1.-.7*uPal)*li+v*.005+vW.x*(edv(p.xz*5.3+1.)*.016+edv(p.xz*mat2(.6,-.8,.8,.6)*11.+4.)*.006)-(1.-smoothstep(-.03,.03,lacer(p.xz)))*.13; }`,
    col: `vec2 q=vW.y>1.?vP.xz:vP.xz; vec4 m=edm(q); vec3 a=tri(uN,vP*.20,bw),b=tri(uN2,vP*.8,bw),a2=tri(uN,vP*.07+.2,bw); float f=fibre(q),ve=velo(vP,bw)*smoothstep(-.02,.06,lacer(q));
    float l2=tri(uN2,vP*.10+.2,bw).b; col=mix(vec3(.50,.370,.325),vec3(.76,.650,.570),smoothstep(.15,.90,f*.34+a2.r*.66)); col=mix(col,vec3(.46,.33,.345),smoothstep(.42,.75,l2)*.38); col=mix(col,vec3(.60,.21,.16),smoothstep(.52,.80,l2*.45+a.r*.55)*.26);
    float cp=vasi(vP+1.3,bw,.34,.02); col=mix(col,vec3(.42,.055,.050),cp*.40);
    // arteria rossa fra le due vene scure; vicino alla rottura, dopo la bipolare, il tratto diventa bruno e si restringe
    float dt=length(q-uTear.xy),co=uCoa*(1.-smoothstep(uTear.z*.55,uTear.z,dt)),ra=.074*(1.-.35*co); float ar=1.-smoothstep(ra*.75,ra*1.15,m.r),vn=(1.-smoothstep(.014,.038,abs(m.r-.118-.030*(a.r-.5))))*smoothstep(.34,.62,tri(uN,vP*.31+.5,bw).r); float gap=(1.-smoothstep(.05,.10,dt))*uTear.w;
    col=mix(col,vec3(.19,.045,.070),vn*(.42+.35*b.g)*(1.-co)); vec3 rs=mix(vec3(.30,.024,.019),vec3(.52,.085,.060),1.-smoothstep(0.,ra*.8,m.r)); rs*=.84+.32*b.g; rs=mix(rs,vec3(.47,.25,.20),uPal*.5); vec3 br=mix(vec3(.045,.020,.011),vec3(.26,.125,.065),b.g*.7+a.r*.3); col=mix(col,mix(rs,br,co),ar); col=mix(col,mix(vec3(.60,.45,.29),br,smoothstep(.45,.8,b.g)*.7),co*(1.-smoothstep(.06,.26,m.r))*(1.-ar)*.6); col=mix(col,vec3(.05,.002,.002),gap*(1.-co*.5));
    // velo di coagulo lasciato di proposito
    col=mix(col,mix(vec3(.20,.014,.010),vec3(.070,.0045,.004),smoothstep(.2,.7,ve*.6+b.g*.4)),smoothstep(.10,.55,ve)*.94);
    { float lc=lacer(q); float di=1.-smoothstep(-.02,.005,lc),pv=vasi(vP*1.6+.4,bw,.34,.03); col=mix(col,vec3(.86,.74,.66),(1.-smoothstep(.01,.07,lc))*.8); col=mix(col,mix(mix(vec3(.085,.020,.017),vec3(.150,.050,.042),b.g*.5+a.r*.5),vec3(.07,.004,.006),pv*.8)*mix(.30,1.,smoothstep(0.,.085,-lc)),di); }
    ro=mix(.30+.10*(b.g-.5)+.22*co,.20,smoothstep(.1,.5,ve)); th=ve*.010*a.r; wetK=(1.-.6*co);`,
  },
  // faccia profonda del lembo: temporale con le fibre a ventaglio verso l'arcata zigomatica, periostio roseo e lucido fuori dal muscolo. vW: x quota di muscolo, w ombra
  edlembo: {
    pars: `float ven(vec3 p,float k){ vec2 d=p.xz-vec2(-1.3,5.6); float r=length(d),an=atan(d.x,-d.y)+(texture2D(uN2,p.xz*.09).b-.5)*.22; return texture2D(uN,vec2(an*k,r*.030+k*.1)).g; }
    float hgt(vec3 p,vec3 w){ float m=smoothstep(.10,.30,vW.x); return m*(ven(p,.34)*.060+ven(p,.95)*.018+tri(uN2,p*.12,w).b*.07)+(1.-m)*(tri(uN2,p*.16,w).b*.045+tri(uN,p*.5,w).g*.008); }`,
    col: `vec3 a=tri(uN,vP*.1,bw),b=tri(uN2,vP*.35,bw),a2=tri(uN,vP*.04+.3,bw); float m=smoothstep(.10,.30,vW.x+(a.r-.5)*.10),f1=ven(vP,.34),f2=ven(vP,.95); vec3 mu=mix(vec3(.14,.011,.009),vec3(.43,.066,.045),f1*.6+f2*.35+a2.r*.15); mu=mix(mu,vec3(.66,.42,.32),smoothstep(.60,.84,f1*.55+f2*.25+a.r*.2)*.34);
    vec3 pe=mix(vec3(.55,.24,.19),vec3(.80,.55,.45),a.r*.5+b.g*.5); pe=mix(pe,vec3(.44,.05,.035),smoothstep(.55,.85,a2.r*.6+b.g*.4)*.55); float cp=vasi(vP+.9,bw,.30,.02); pe=mix(pe,vec3(.40,.040,.034),cp*.55); col=mix(pe,mu,m); ro=.34+.1*(b.g-.5); th=smoothstep(.62,.95,a2.r*.6+b.g*.3)*.010;`,
  },
});
export function tissue(kind, un = {}, opt = {}) {
  const sl = !opt.whole && (kind === 'heart' || kind === 'vessel' || kind === 'coro'); if (sl && !un.uSA) Object.assign(un, slits());
  const kk = KIND[kind], rs = !!opt.rest, k = rs ? { ...kk, col: kk.col.replace(/\bvP\b(?!\.y)/g, 'vR') } : kk, beats = !!un.uSys, wound = kind === 'wound', aL = wound || !!k.aL, puls = !!un.uPul;
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .4, clearcoat: opt.wet ?? .9, clearcoatRoughness: opt.ccr ?? .16, side: opt.side ?? THREE.FrontSide, envMapIntensity: opt.env ?? 1 });
  m.customProgramCacheKey = () => 'tis-' + kind + beats + (opt.hw ? 1 : 0) + (opt.rest ? 'R' : opt.whole ? 'I' : '') + (k.aL || k.out || puls || opt.hw === false ? `r${+(opt.hw === false)}${+puls}${(opt.bump ?? 1).toFixed(2)}` : '');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, un);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      ${opt.hw === false ? 'const vec4 _w=vec4(0.,0.,0.,1.);' : 'attribute vec4 _w;'} ${aL ? 'attribute float aL;varying float vL;' : ''}
      varying vec4 vW; varying vec3 vP,vNo; ${rs ? 'attribute vec3 aR,aRn; varying vec3 vR,vRn; uniform float uTent;' : ''} ${beats ? BEAT : ''} ${puls ? 'uniform vec2 uPul; uniform vec4 uPin[6];' : ''}`)
      .replace('#include <beginnormal_vertex>', beats ? `
      vec3 objectNormal=normal; { vec3 t=normalize(abs(normal.y)<.9?cross(normal,vec3(0.,1.,0.)):cross(normal,vec3(1.,0.,0.))),b=cross(normal,t); float e=.12;
        vec3 p0=beat(position,_w.y),p1=beat(position+t*e,_w.y),p2=beat(position+b*e,_w.y); vec3 n=cross(p1-p0,p2-p0); objectNormal=normalize(n)*sign(dot(n,normal)); }` : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', `vec3 transformed=${beats ? 'beat(position,_w.y)' : 'position'}; vW=_w; vP=position; vNo=normal; ${rs ? 'vR=aR; vRn=aRn; transformed.y+=uTent*_w.z;' : ''} ${aL ? 'vL=aL;' : ''} ${puls ? 'transformed+=normal*dot(uPul,_w.xy); for(int i=0;i<6;i++){vec2 e=transformed.xz-uPin[i].xz; float g=uPin[i].w*exp(-dot(e,e)/.16)*smoothstep(1.2,.7,abs(transformed.y-uPin[i].y)); transformed.y=mix(transformed.y,uPin[i].y,g); }' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vW; varying vec3 vP,vNo; ${rs ? 'varying vec3 vR,vRn;' : ''} ${aL ? 'varying float vL;' : ''} uniform float uRaw; uniform vec3 uKey; ${NOISE} ${BLOOD} ${k.pars} ${sl ? SLIT : ''}`)
      .replace('#include <map_fragment>', `vec3 col; float ro=.4,th=0.,wetK=1.; vec3 bw=pow(abs(normalize(${rs ? 'vRn' : 'vNo'})),vec3(4.)); bw/=bw.x+bw.y+bw.z; ${sl ? 'float se=slit(vP); if(se<0.)discard;' : ''} ${k.col} ${sl ? 'col=mix(col,vec3(.30,.016,.012),smoothstep(.07,.0,se)*.75);' : ''}
        vec2 wq=(texture2D(uN2,vP.xz*.13).gb-.5)*1.1*uWarp*smoothstep(.55,.92,abs(normalize(vNo).y)); vec4 bq=${k.lav ? 'vec4(0.)' : `bloodAt(${k.bp || 'vP'}+vec3(wq.x,0.,wq.y))`}; { float upN=smoothstep(.15,.75,abs(normalize(vNo).y)); bq.zw*=upN; bq.xy=min(bq.xy,vec2(mix(.055,9.,upN))); } float bv=texture2D(uN,vP.xz*.17).r*1.1+texture2D(uN2,vP.xz*.34).g*.7; float bT=bq.x*(.40+.72*bv)+bq.y*bv*bv*.62+th,bC=smoothstep(.004,.026,bq.x+th*.8); col=bloodCol(col,bT); ro=mix(ro,.07,bC); diffuseColor.rgb=col; float aoV=vW.w;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=ro;')
      .replace('#include <normal_fragment_maps>', `
        vec3 nSm=normal; { vec3 dx=dFdx(${rs ? 'vR' : 'vP'}),dy=dFdy(${rs ? 'vR' : 'vP'}); ${k.cc ? 'float kx=max(1.,.036/max(length(dx),1e-5)),ky=max(1.,.036/max(length(dy),1e-5));' : 'const float kx=1.,ky=1.;'} float h0=hgt(${rs ? 'vR' : 'vP'},bw),hx=(hgt(${rs ? 'vR' : 'vP'}+dx*kx,bw)-h0)/kx,hy=(hgt(${rs ? 'vR' : 'vP'}+dy*ky,bw)-h0)/ky; vec3 sp=-vViewPosition,sx=dFdx(sp),sy=dFdy(sp);
          vec3 R1=cross(sy,normal),R2=cross(normal,sx); float dt=dot(sx,R1); vec3 g=sign(dt)*(hx*R1+hy*R2); normal=normalize(abs(dt)*normal-g*${(opt.bump ?? 1).toFixed(2)}); }
        normal=normalize(mix(normal,nSm,bC*.72)+(viewMatrix*vec4(-bq.z,0.,-bq.w,0.)).xyz*1.5);`)
      .replace('#include <clearcoat_normal_fragment_begin>', `#include <clearcoat_normal_fragment_begin>
        clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,mix(${(k.cc ?? .62).toFixed(2)},1.,bC)));`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoat=mix(material.clearcoat*wetK,1.,bC); material.clearcoatRoughness=mix(material.clearcoatRoughness,.045,bC);
        ${k.glo ? `{ float gl=${k.glo}; material.clearcoat*=1.-.94*gl; material.roughness=mix(material.roughness,.85,gl); }` : ''}
        { vec3 q0=dFdx(normal),q1=dFdy(normal); float vr=min(.30*(dot(q0,q0)+dot(q1,q1)),.05); material.roughness=pow(pow(material.roughness,4.)+vr,.25); material.clearcoatRoughness=pow(pow(material.clearcoatRoughness,4.)+vr*.7,.25); }`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=aoV; reflectedLight.indirectSpecular*=aoV; reflectedLight.directDiffuse*=mix(1.,aoV,.45); clearcoatSpecularIndirect*=aoV;
        // dentro il torace i riflessi vedono altro tessuto, non la sala: rossi e scuri quando il raggio non sale
        { vec3 upv=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; float ru=dot(reflect(-geometryViewDir,normal),upv),in_=${wound ? 'smoothstep(.8,1.05,vL)' : k.out ? '0.' : '1.'}; vec3 kr=vec3(1.0,.20,.15)*.75; float km=in_*(1.-smoothstep(.05,.75,ru)); reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,vec3(dot(reflectedLight.indirectSpecular,vec3(.33)))*kr,km); clearcoatSpecularIndirect=mix(clearcoatSpecularIndirect,vec3(dot(clearcoatSpecularIndirect,vec3(.33)))*kr,km); reflectedLight.indirectDiffuse+=vec3(.015,.0005,.0006)*bC; }
        { float fr=pow(1.-sat(dot(normal,normalize(vViewPosition))),2.5); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.32,.2)*fr*.16*aoV;
          ${k.lume ? `reflectedLight.indirectDiffuse+=diffuseColor.rgb*sat(dot(normal,normalize(vViewPosition)))*${k.lume};` : ''}
          // luce che filtra oltre il terminatore: il rosso viaggia piu' lontano nel tessuto
          float nl=dot(nSm,normalize((viewMatrix*vec4(uKey,0.)).xyz)); vec3 wr=max((vec3(nl)+vec3(.42,.16,.10))/vec3(1.42,1.16,1.10),0.)-max(nl,0.); reflectedLight.indirectDiffuse+=sqrt(max(diffuseColor.rgb,0.))*diffuseColor.rgb*max(wr,0.)*1.15*aoV; }`)
      .replace('#include <opaque_fragment>', `if(!(outgoingLight.r>=0.&&outgoingLight.g>=0.&&outgoingLight.b>=0.))outgoingLight=vec3(.03,.002,.002); outgoingLight=min(outgoingLight,vec3(9.));\n#include <opaque_fragment>`);
  };
  return m;
}
