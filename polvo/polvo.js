// O corpo do polvo na tela: uma malha só, dobrada na placa de vídeo pelos braços calculados em movimento.js.
import * as THREE from 'three';
import { molhar, U } from './material.js';
import { LR, M, R0, raio, novoCorpo, Bracos } from './movimento.js';
import { rng } from './ruido.js';
import { Boca } from './boca.js';
export const CORES = { coral: ['Coral', '#d5562a', [.10, .012, .010], [.47, .070, .018], [.80, .30, .10]], dourado: ['Dourado', '#d79a2b', [.10, .035, .010], [.42, .19, .035], [.86, .60, .22]], violeta: ['Violeta', '#8a4fc0', [.045, .010, .085], [.24, .065, .34], [.72, .42, .72]], azul: ['Azul', '#2f8fb0', [.010, .035, .075], [.045, .20, .30], [.42, .72, .66]] };
let DADOS = null;
export function carregarCorpo(buf) {
  const [n, ni] = new Uint32Array(buf, 0, 2); let o = 8; const f = (k) => { const a = new Float32Array(buf, o, n * k); o += n * k * 4; return a; };
  const pos = f(3), nor = f(3), rest = f(3), peso = f(3), arm = f(2), loc = f(6), info = f(2), idx = new Uint16Array(buf, o, ni), l0 = new Float32Array(n * 3), l1 = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { l0[i * 3 + k] = loc[i * 6 + k]; l1[i * 3 + k] = loc[i * 6 + 3 + k]; }
  const g = new THREE.BufferGeometry(), at = (k, a, t) => g.setAttribute(k, new THREE.BufferAttribute(a, t)); at('position', pos, 3); at('normal', nor, 3); at('aRest', rest, 3); at('aPeso', peso, 3); at('aArm', arm, 2); at('aL0', l0, 3); at('aL1', l1, 3); at('aInfo', info, 2); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const vs = []; for (let i = 0; i < 8; i++) { let S = .03, j = 0; while (S < LR * .90) { const r = raio(S) * (S < .3 ? .8 : 1); vs.push(i, S, j++ % 2 ? 1 : -1, r); S += r * .60; } }
  const v = new THREE.InstancedBufferGeometry(), lt = new THREE.LatheGeometry([[0, -.12], [.55, -.02], [.72, .36], [1, .28], [.84, -.5]].map(([a, b]) => new THREE.Vector2(a, b)), 9); v.setAttribute('position', lt.attributes.position); v.setAttribute('normal', lt.attributes.normal); v.setIndex(lt.index); v.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(vs), 4)); v.instanceCount = vs.length / 4;
  DADOS = { g, v, olho: olhoTex() };
}
function olhoTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#4a2416'; x.fillRect(0, 0, 512, 256); const cx = 256, cy = 128, g = x.createRadialGradient(cx, cy, 6, cx, cy, 66); g.addColorStop(0, '#fff0b0'); g.addColorStop(.45, '#e8b040'); g.addColorStop(.8, '#a85a18'); g.addColorStop(1, '#3a180c'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 66, 0, 7); x.fill();
  const r = rng(4); for (let i = 0; i < 420; i++) { const a = r() * 6.283, l = 18 + r() * 20; x.strokeStyle = r() < .5 ? 'rgba(90,40,10,.28)' : 'rgba(255,235,150,.25)'; x.beginPath(); x.moveTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); x.lineTo(cx + Math.cos(a) * (l + 22), cy + Math.sin(a) * (l + 22)); x.stroke(); }
  x.fillStyle = '#050203'; x.beginPath(); x.ellipse(cx, cy, 43, 14, 0, 0, 7); x.fill(); x.fillRect(cx - 38, cy - 12, 76, 21); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const OSSO = /* glsl */`
uniform vec2 uAgua;uniform sampler2D tArm;uniform float uCorte[8];uniform vec4 uMole,uAperto;uniform float uSopro,uGola,uEsp,uSolto,uSoltoS,uCamo;uniform sampler2D tPele;
// passando por um buraco: tudo que está na altura x (no eixo do corpo) afina até caber no raio y
uniform vec2 uFresta;vec3 fresta(vec3 p){if(uFresta.y<=0.)return p;float a=(p.y-uFresta.x)/.34,f=exp(-a*a),r=length(p.xz);if(r<1e-4)return p;float k=uFresta.y*(1.-exp(-r/uFresta.y))/r;p.xz*=mix(1.,k,f);return p;}
float raioB(float S){float u=clamp(S/${LR.toFixed(2)},0.,1.);return .1*pow(1.-u,.8)*(1.-.12*u)+.0065;}
// braço cortado: ponta redonda; crescendo de novo: afina até a ponta nova
float afina(float S,float c){if(c>3.09||uSolto>=0.)return 1.;float g=smoothstep(.76,1.05,c);return mix(1.,pow(clamp((c-S)/(.6*c),0.,1.),.7),g);}
void quadro(float a,float S,out vec3 P,out vec3 T,out vec3 N,out vec3 B){float k=clamp(S*${((M - 1) / LR).toFixed(5)},0.,${(M - 1.001).toFixed(3)});int i=int(k),r=int(a+.5)*3;float t=k-float(i);
 vec3 p0=texelFetch(tArm,ivec2(i,r),0).xyz,p1=texelFetch(tArm,ivec2(i+1,r),0).xyz;P=mix(p0,p1,t);N=normalize(mix(texelFetch(tArm,ivec2(i,r+1),0).xyz,texelFetch(tArm,ivec2(i+1,r+1),0).xyz,t));B=normalize(mix(texelFetch(tArm,ivec2(i,r+2),0).xyz,texelFetch(tArm,ivec2(i+1,r+2),0).xyz,t));T=cross(N,B);}`;
const ESQ = OSSO + /* glsl */`
attribute vec3 aRest,aPeso,aL0,aL1;attribute vec2 aArm,aInfo;varying vec3 vRest,vNr,vJ0,vJ1,vJ2;varying vec2 vInfo;vec3 gP,gN;mat3 gJ;
void umBraco(float a,vec3 l,float w,inout vec3 P,inout mat3 J){if(w<.001)return;float S=l.x,c=uCorte[int(a+.5)],k=mix(1.,raioB(max(S,0.))*10.,smoothstep(.1,.5,S));
 k*=afina(S,c);float fo=min(S,0.);if(S>c){float x=min((S-c)/.11,1.);k*=sqrt(1.-x*x)*raioB(c)/raioB(S);fo=raioB(c)*.75*x;S=c;}if(uSolto>=0.){if(abs(a-uSolto)>.5||length(l.yz)>.17){k=0.;a=uSolto;S=uSoltoS;fo=0.;}else if(S<uSoltoS){float x=min((uSoltoS-S)/.11,1.);k*=sqrt(1.-x*x);fo=-raioB(uSoltoS)*.75*x;S=uSoltoS;}}
 vec3 p,T,N,B;quadro(a,S,p,T,N,B);p+=T*fo+N*l.y*k+B*l.z*k;float an=(a+.5)*.78539816;vec3 d=vec3(sin(an),0.,cos(an)),n=vec3(d.z,0.,-d.x);P+=p*w;J+=w*mat3(T*d.x+N*n.x,B,T*d.z+N*n.z);}
void esqueleto(){float w=aPeso.x;vec3 p=position;float inc=1.+uSopro*smoothstep(.45,.9,p.y);p.xz*=inc;if(p.y>.6)p.y=.6+(p.y-.6)*inc;p.xz*=mix(1.,.52,uEsp);p.y*=mix(1.,1.28,uEsp);
 p.xz*=1.-.40*uGola*smoothstep(.34,.0,p.y); // a base se espreme junto com os braços
 float ap=(p.y-uAperto.x)/.24;p.xz*=1.-.62*uAperto.y*exp(-ap*ap);
 float tm=smoothstep(.36,1.02,p.y);p.xz*=1.-.6*uMole.y*tm+.030*tm*sin(p.y*8.-uMole.w*2.4+p.x*3.)+.018*tm*sin(uMole.w*1.3+p.z*7.);p.y=.40+(p.y-.40)*(1.+uMole.y*tm);
 mat3 mR=mat3(1.);{float a=length(uMole.xz);if(a>.001){float g=a*tm,co=cos(g),se=sin(g);vec3 k=vec3(uMole.z,0.,-uMole.x)/a;mR=mat3(co)+(1.-co)*outerProduct(k,k)+se*mat3(0.,k.z,-k.y,-k.z,0.,k.x,k.y,-k.x,0.);p=vec3(0.,.40,0.)+mR*(p-vec3(0.,.40,0.));}}if(uSolto>=0.){w=0.;}
 gP=p*w;gJ=mR*w;umBraco(aArm.x,aL0,uSolto>=0.?1.:aPeso.y,gP,gJ);if(uSolto<0.)umBraco(aArm.y,aL1,aPeso.z,gP,gJ);gN=normalize(gJ*normal);gP=fresta(gP);float pa=texture2D(tPele,aRest.xy*2.3+aRest.z*1.7).b,pb=texture2D(tPele,aRest.zy*3.1+aRest.x*2.1+.3).b;float es=smoothstep(.40,.70,pa)*.045+pow(smoothstep(.52,.80,pb),2.)*.075;gP+=gN*uCamo*(1.-.75*uAgua.y)*es*(1.-aInfo.x)*(1.-.7*aInfo.y);}`;
const FCOM = `varying vec3 vRest,vNr,vJ0,vJ1,vJ2;varying vec2 vInfo;uniform vec3 cEsc,cMed,cClr;uniform vec4 uAncA,uAncB;uniform vec2 uAgua;uniform float uCamo,uFlash,uTroca,uCinza;uniform sampler2D tPele,tPeleN;`;
const COR = `vec3 q=vRest,wr=pesos(vNr);vec4 pe=tri(tPele,q*2.5,wr);vec4 rA=tri(tRuido,q*.52,wr);float m1=rA.r,m2=rA.g;
 // cromatóforos: manchas que respiram e uma onda que corre da cabeça às pontas
 float ond=.05*sin(length(q)*5.-tempo*2.2)+.10*uFlash*sin(length(q)*9.-tempo*16.);vec3 c=mix(cEsc,cMed,smoothstep(.34,.50,m1+ond+.18*(m2-.5)));vec4 rB=tri(tRuido,q*1.5+.3,wr);c=mix(c,cClr,smoothstep(.60,.68,rB.r+ond*.5)*.75);c=mix(c,cEsc,smoothstep(.56,.66,rB.g)*.55);
 c*=mix(.60,1.16,pe.r);c=mix(c,cClr*1.05,pe.g*.22);c*=.86+.3*rA.a;c=mix(c,vec3(.86,.56,.44)*(.8+.35*m2),smoothstep(.15,.85,vInfo.x)*.85);
 float bo=smoothstep(.34,.10,length(q.xz))*smoothstep(.5,.95,vInfo.x);c*=1.-.24*bo*(.5+.5*sin(atan(q.x,q.z)*26.+m2*3.));c=mix(c,c*vec3(1.06,.80,.74),bo); // pregas que chegam na boca
 // camuflagem: célula por célula copia a cor do lugar
 float ordem=.15+.30*clamp(length(q)/3.2,0.,1.)+.35*m2+.20*pe.g;float cm=smoothstep(ordem-.08,ordem+.08,uCamo*1.12);
 if(cm>.003){ // o desenho gruda na pele e é refeito em ondas, célula por célula, quando ele muda de lugar
 float tr=smoothstep(ordem-.10,ordem+.10,uTroca*1.2);vec4 an=tr>.5?uAncB:uAncA;vec3 ql=an.xyz+q*.62;vec3 nl=normalize(vNr+vec3(0.,.35,0.));vec3 wl=pesos(nl);float pd=smoothstep(.30,.70,an.w+(m2-.5)*.9);vec3 lugar=pd>.99?corPedra(ql,nl,wl):pd<.01?corAreia(ql)*vec3(1.12,1.02,.90)*mix(.8,1.12,m1):mix(corAreia(ql),corPedra(ql,nl,wl),pd);
 lugar*=.94;float sob=smoothstep(.62,.40,m1)*.42+smoothstep(.58,.66,rB.r)*-.22;lugar*=(1.-sob)*mix(.60,1.16,pe.r)*(1.+.35*pe.g*m2);lugar*=mix(1.,.72,smoothstep(.25,-.7,nw.y)); // manchas que quebram a silhueta
 c=mix(c,lugar,cm*.97);float on=smoothstep(.0,.5,cm)*smoothstep(1.,.5,cm)+smoothstep(.0,.5,tr)*smoothstep(1.,.5,tr)*cm;c+=(cClr*.35+vec3(.05,.22,.20))*on;}
 c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*1.2+.05,uCinza);diffuseColor.rgb=c;rug=mix(.36,.62,cm)+.16*m2;`;
const NOR = `vec3 wr=pesos(vNr);vec3 n=triN(tPeleN,vRest*2.5,normalize(vNr),wr,mix(.42,1.05,uCamo*(1.-.7*uAgua.y))*(1.-.65*vInfo.x)*(1.-.6*vInfo.y));nw=normalize(mat3(vJ0,vJ1,vJ2)*n);`;
export class PolvoTela {
  constructor(cor = 'coral', solto = null) {
    const D = DADOS, [, , a, b, c] = CORES[cor] || CORES.coral; this.bracos = solto ? null : new Bracos(rngSeed++); this.arr = new Float32Array(M * 24 * 4); if (this.bracos) this.arr = this.bracos.dados;
    this.tex = new THREE.DataTexture(this.arr, M, 24, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    const u = this.u = { tArm: { value: this.tex }, uCorte: { value: this.bracos ? this.bracos.corte : new Float32Array(8).fill(9) }, uSopro: { value: 0 }, uGola: { value: 0 }, uEsp: { value: 0 }, uSolto: { value: solto ? solto.i : -1 }, uSoltoS: { value: solto ? solto.S : 0 }, uCamo: { value: 0 }, uFlash: { value: 0 }, uMole: { value: new THREE.Vector4() }, uAperto: { value: new THREE.Vector4() }, uAgua: { value: new THREE.Vector2() }, uAncA: { value: new THREE.Vector4() }, uAncB: { value: new THREE.Vector4() }, uTroca: { value: 0 }, uCinza: { value: 0 }, uFresta: { value: new THREE.Vector2() }, cEsc: { value: new THREE.Vector3(...a) }, cMed: { value: new THREE.Vector3(...b) }, cClr: { value: new THREE.Vector3(...c) } };
    const vn = 'esqueleto();objectNormal=gN;vRest=aRest;vNr=normal;vInfo=aInfo;mat3 gM=mat3(modelMatrix)*gJ;vJ0=gM[0];vJ1=gM[1];vJ2=gM[2];';
    this.g = new THREE.Group(); const pele = this.pele = new THREE.Mesh(D.g, molhar(new THREE.MeshPhysicalMaterial({ roughness: .5, clearcoat: .35, clearcoatRoughness: .28, side: THREE.DoubleSide }), { nome: 'pele', vertComum: ESQ, vertNormal: vn, vert: 'transformed=gP;', comum: FCOM, cor: COR, normal: NOR, final: 'vec3 va=normalize(vMundo-cameraPosition);float fr=pow(1.-abs(dot(va,normalize(vNm))),2.);gl_FragColor.rgb=mix(gl_FragColor.rgb,corAgua(va)*(.92+.5*fr),uCamo*uAgua.y*.74);', uniforms: u, causticas: .55, trans: .18 }));
    pele.frustumCulled = false; pele.castShadow = pele.receiveShadow = true; const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, { tPele: U.tPele }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${ESQ}`).replace('#include <begin_vertex>', 'esqueleto();vec3 transformed=gP;'); }; pele.customDepthMaterial = dm; this.g.add(pele);
    const vv = `float S=aV.y;vec3 P,T,N,B;quadro(aV.x,S,P,T,N,B);float fa=afina(S,uCorte[int(aV.x+.5)]);float R=raioB(S)*fa*mix(.99,.94,smoothstep(0.,.5,S)),an=aV.z*.52;vec3 cima=N*sin(an)-B*cos(an);vec3 lado=normalize(cross(cima,T));vec3 zz=cross(lado,cima);float e=aV.w*.44*fa*mix(.5,1.,smoothstep(.02,.45,S));P-=B*.036*(1.-smoothstep(.02,.42,S));if(S>uCorte[int(aV.x+.5)]-.03||(uSolto>=0.&&(abs(aV.x-uSolto)>.5||S<uSoltoS)))e=0.;mat3 gM=mat3(lado,cima,zz);objectNormal=gM*normal;`;
    const vt = new THREE.Mesh(D.v, molhar(new THREE.MeshStandardMaterial({ roughness: .6, side: THREE.DoubleSide }), { nome: 'vent', vertComum: OSSO + 'attribute vec4 aV;', vertNormal: vv, vert: 'transformed=P+N*sin(an)*R-B*cos(an)*R+gM*(position*e);transformed=fresta(transformed);', comum: 'uniform vec4 uAncB;uniform vec2 uAgua;uniform float uCamo,uCinza;', uniforms: u, cor: 'float r=length(vObj.xz);diffuseColor.rgb=mix(vec3(.42,.14,.12),vec3(.74,.38,.25),smoothstep(.45,.85,r));diffuseColor.rgb=mix(diffuseColor.rgb,mix(corAreia(uAncB.xyz+vObj),corPedra(uAncB.xyz+vObj*.4,vec3(0.,1.,0.),vec3(0.,1.,0.)),uAncB.w)*.9,uCamo*.92);', causticas: .4, trans: .2 })); vt.frustumCulled = false; vt.receiveShadow = true; this.g.add(vt); this.vent = vt;
    if (!solto) { this.boca = new Boca(u); this.g.add(this.boca.g); }
    if (!solto) { const g = new THREE.SphereGeometry(.086, 24, 16); g.rotateY(-Math.PI / 2); const m = molhar(new THREE.MeshPhysicalMaterial({ map: D.olho, roughness: .12, clearcoat: 1, clearcoatRoughness: .03 }), { nome: 'olho', causticas: .3, final: 'gl_FragColor.rgb+=diffuseColor.rgb*.10;' }); this.olhos = [1, -1].map((q) => { const e = new THREE.Mesh(g, m); e.rotation.order = 'YXZ'; e.rotation.set(-.08, q * 1.08, 0); this.g.add(e); e.q = q; return e; }); }
  }
  // c = corpo (movimento.js)
  desenhar(c) {
    this.g.position.copy(c.p); this.g.quaternion.copy(c.q); this.g.scale.setScalar(c.s); this.tex.needsUpdate = true; const u = this.u; u.uSopro.value = c.sopro; u.uGola.value = c.gola; u.uEsp.value = c.esp; u.uMole.value.set(c.mole.x, c.mole.y, c.mole.z, c.tempo % 628.3185); u.uAperto.value.set(c.anel, c.aperto, 0, 0);
    this.boca?.passo(c); if (this.olhos) for (const e of this.olhos) e.position.set(e.q * (.165 + .034) * (1 - .48 * c.esp), .377 * (1 + .28 * c.esp), .118 * (1 - .48 * c.esp));
    const fr = c.fresta; u.uFresta.value.set(fr ? fr.y : 0, fr ? fr.r / c.s : 0); if (this.olhos) for (const e of this.olhos) { let f = 0; if (fr) { f = Math.exp(-(((e.position.y - fr.y) / .34) ** 2)); const R = fr.r / c.s, r = Math.hypot(e.position.x, e.position.z), k = 1 + (R * .55 / r - 1) * f; e.position.x *= k; e.position.z *= k; } e.scale.setScalar(1 - f * Math.max(0, 1 - (fr ? fr.r / c.s * .55 / .086 : 1))); }
    if (fr && this.boca) { const f = Math.exp(-(((fr.y + .15) / .34) ** 2)), k = 1 + (Math.min(1, fr.r / c.s / .125) - 1) * f; this.boca.g.scale.x *= k; this.boca.g.scale.z *= k; }
  }
  soltarDe(o) { this.arr.set(o.arr); this.tex.needsUpdate = true; }
  tirar() { this.g.parent?.remove(this.g); this.tex.dispose(); }
}
let rngSeed = 3;
