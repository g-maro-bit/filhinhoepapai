// Água, luz e texturas. As texturas são desenhadas uma vez pela placa de vídeo ao abrir; durante o jogo só são lidas.
import * as THREE from 'three';
import { mar } from './corrente.js';
export const U = {
  tempo: { value: 0 }, uOnda: { value: mar.ondas.map(() => new THREE.Vector4()) }, uMar: { value: new THREE.Vector4() }, deriva: { value: new THREE.Vector3() }, sol: { value: new THREE.Vector3(.35, .88, .3).normalize() }, raso: { value: new THREE.Color(.040, .30, .55) }, fundo: { value: new THREE.Color(.003, .055, .14) },
  ar: { value: 0 }, uTarde: { value: 0 }, uJan: { value: new THREE.Vector4() }, tCaus: { value: null }, tRuido: { value: null }, tRocha: { value: null }, tRochaN: { value: null }, tAreia: { value: null }, tAreiaN: { value: null }, tPele: { value: null }, tPeleN: { value: null }, tMeandro: { value: null },
};
const PER = /* glsl */`
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float pn(vec2 p,float k){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h21(mod(i,k)),h21(mod(i+vec2(1,0),k)),f.x),mix(h21(mod(i+vec2(0,1),k)),h21(mod(i+1.,k)),f.x),f.y);}
float pf(vec2 u,float k,int o){float s=0.,a=.5,t=0.;for(int i=0;i<8;i++){if(i>=o)break;s+=a*pn(u*k+float(i)*7.*0.,k);t+=a;k*=2.;a*=.5;}return s/t;}
vec2 pv(vec2 u,float k){vec2 p=u*k,i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 g=vec2(x,y),r=g+h22(mod(i+g,k))*.9-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}
float causa(vec2 uv,float t){vec2 p=mod(uv*6.2831853,6.2831853)-250.,i=p;float c=1.;for(int n=0;n<5;n++){float k=t*(1.-(3.5/float(n+1)));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005)));}c/=5.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}
float dif(vec2 u,float k){return pf(u,k,6);}
`;
const FR = {
  tRuido: 'c=vec4(pf(u,4.,6),pf(u+.37,8.,6),pf(u+.71,16.,5),pf(u+.13,32.,4));',
  tCaus: 'c=vec4(clamp(causa(u,23.4),0.,1.4)/1.4,0.,0.,1.);',
  tRocha: `float g=pf(u,4.,7),r=1.-abs(pf(u+.3,6.,6)*2.-1.),v=pv(u,14.).x,f=pf(u+.6,24.,5);float h=.45*g+.30*r+.18*smoothstep(0.,.6,v)+.12*f;
    vec3 k=mix(vec3(.11,.095,.08),vec3(.46,.40,.32),smoothstep(.2,.8,g*.5+f*.55));k=mix(k,vec3(.50,.40,.30)*(.6+.8*f),smoothstep(.52,.62,pf(u+.9,10.,5))*.5);k*=mix(.38,1.12,smoothstep(.25,.62,h));c=vec4(sqrt(k),h);`,
  tAreia: `float w=u.y*6.+.55*pf(u,3.,4)*2.+.5*pf(u+.4,7.,3);float o=pow(.5+.5*sin(w*6.2831853),1.4);float g=pn(u*220.,220.),f=pf(u+.2,5.,6);float h=.55*o+.20*f+.12*g;
    vec3 k=mix(vec3(.38,.31,.21),vec3(.66,.57,.43),f*.55+g*.45);k*=.86+.2*o;vec2 cq=u*90.,ci=floor(cq);float cr=h21(ci+7.);k=mix(k,vec3(.86,.80,.70),step(.93,h21(ci))*smoothstep(.16+.2*cr,.08,length((cq-ci-.5-(h22(ci)-.5)*.5)*vec2(1.,1.5+cr)))*.6);c=vec4(sqrt(k),h);`,
  tPele: `vec2 q=u+.03*vec2(pf(u,9.,3)-.5,pf(u+.5,9.,3)-.5);vec2 v=pv(q,17.);float d=smoothstep(0.,.38,v.y-v.x),b=smoothstep(.55,.04,v.x),f=pf(u+.2,28.,4),g=pf(u,5.,5);c=vec4(d,b,g,.55*b+.30*d+.25*f);`,
  tMeandro: `vec2 w=u+.10*vec2(pf(u,4.,4)-.5,pf(u+.5,4.,4)-.5);float a=sin(6.2831853*(w.x*7.+w.y*5.+2.6*pf(u+.2,5.,3)+.35*sin(6.2831853*w.y*3.)));float m=smoothstep(-.7,.7,a);c=vec4(m,pf(u,24.,4),0.,m);`,
};
export function prepararTexturas(r, tam = 512) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), g = new THREE.PlaneGeometry(2, 2), an = Math.min(4, r.capabilities.getMaxAnisotropy());
  const assar = (frag, t, un = {}) => { const rt = new THREE.WebGLRenderTarget(t, t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, anisotropy: an }); const m = new THREE.ShaderMaterial({ uniforms: un, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D a;${PER}void main(){vec4 c;${frag}gl_FragColor=c;}`, blending: THREE.NoBlending }), s = new THREE.Scene(); s.add(new THREE.Mesh(g, m)); r.setRenderTarget(rt); r.render(s, cam); r.setRenderTarget(null); m.dispose(); return rt.texture; };
  const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; for (const k in FR) U[k].value = assar(FR[k], k === 'tCaus' || k === 'tRuido' ? tam / 2 : tam);
  for (const [k, f] of [['tRocha', 26], ['tAreia', 14], ['tPele', 22]]) U[k + 'N'].value = assar(`float e=1./512.;float h=texture2D(a,u).a;vec3 n=normalize(vec3((texture2D(a,u-vec2(e,0.)).a-texture2D(a,u+vec2(e,0.)).a)*${f}.*.5,(texture2D(a,u-vec2(0.,e)).a-texture2D(a,u+vec2(0.,e)).a)*${f}.*.5,1.));c=vec4(n*.5+.5,h);`, tam, { a: { value: U[k].value } });
  r.toneMapping = tm;
}
export const OP = { leve: false }; // modo leve: menos leituras de textura por ponto da tela
export const COMUM = /* glsl */`
uniform float tempo,ar,uTarde;uniform vec4 uJan;uniform vec3 sol,raso,fundo;uniform sampler2D tCaus,tRuido,tRocha,tRochaN,tAreia,tAreiaN;
vec3 corAgua(vec3 d){float u=d.y*.5+.5;vec3 c=mix(fundo,raso,smoothstep(.30,.95,u)*.85+.10);float s=max(dot(d,normalize(sol+vec3(0,.25,0))),0.);float s2=s*s;return c+raso*(s2*s2*s*.55+pow(s,26.)*.8);}
vec3 absorve(float d){return exp(-d*vec3(.046,.024,.021));}
vec3 neblina(vec3 c,vec3 v,float d){vec3 T=absorve(d);vec3 a=c*T+corAgua(v)*(1.-T);a=max(mix(vec3(dot(a,vec3(.25,.6,.15))),a,1.18),0.);return mix(a,mix(c,mix(vec3(.50,.68,.86),vec3(.72,.36,.17),uTarde),1.-exp(-d*.0002)),ar);}
vec4 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z;}
#ifdef LEVE
#define tri(t,p,w) triL(t,p,w)
vec4 triL(sampler2D t,vec3 p,vec3 w){return w.y>.5?texture2D(t,p.xz):(w.x>w.z?texture2D(t,p.zy):texture2D(t,p.xy));}
#endif
vec3 pesos(vec3 n){vec3 w=pow(abs(n),vec3(4.));return w/(w.x+w.y+w.z);}
vec3 triN(sampler2D t,vec3 p,vec3 n,vec3 w,float f){vec2 x=texture2D(t,p.zy).xy*2.-1.,y=texture2D(t,p.xz).xy*2.-1.,z=texture2D(t,p.xy).xy*2.-1.;return normalize(n+f*(w.x*vec3(0.,x.y,x.x)+w.y*vec3(y.x,0.,y.y)+w.z*vec3(z.x,z.y,0.)));}
vec3 corPedra(vec3 q,vec3 n,vec3 w){vec4 t=tri(tRocha,q*.27,w);vec3 k=t.rgb*t.rgb*1.15;
#ifdef LEVE
float h2=t.a;
#else
float h2=tri(tRocha,q*.95+.3,w).a;
#endif
vec4 a=texture2D(tRuido,q.xz*.055+q.y*.041),b=texture2D(tRuido,q.zx*.083+q.y*.061+.4);float d=.40+1.1*t.a;
 k=mix(k,vec3(.46,.13,.22)*d,smoothstep(.53,.60,b.g)*.85);k=mix(k,vec3(.20,.25,.07)*d,smoothstep(.44,.54,a.g)*smoothstep(-.1,.6,n.y)*.9);k=mix(k,vec3(.62,.27,.07)*d,smoothstep(.55,.61,b.b)*smoothstep(.9,.2,n.y)*.9);k=mix(k,vec3(.30,.15,.36)*d,smoothstep(.63,.70,a.r)*.8);k=mix(k,vec3(.66,.60,.48),smoothstep(.75,.98,n.y)*smoothstep(.50,.62,b.r)*.45);return k*mix(.6,1.1,b.a)*(.45+1.05*h2);}
vec3 corAreia(vec3 q){vec4 t=texture2D(tAreia,q.xz*.23);vec3 k=t.rgb*t.rgb;float a=texture2D(tRuido,q.xz*.017).r;return mix(k,vec3(.27,.25,.15),smoothstep(.55,.72,a)*.5);}
float causticas(vec3 p){vec2 c=p.xz-sol.xz/sol.y*p.y;float a=texture2D(tCaus,c*.115+vec2(tempo*.013,tempo*.009)).r,b=texture2D(tCaus,c*.093-vec2(tempo*.011,tempo*.014)+.4).r;return min(a,b)*2.4+(a+b)*.12;}
`;
// janela: some o que fica entre a câmera e o polvo dentro do navio (uJan: lugar do polvo e raio)
const JANELA = 'if(uJan.w>.02){vec3 jd=uJan.xyz-cameraPosition,ja=vMundo-cameraPosition;float jl=length(jd),jt=dot(ja,jd)/jl;if(jt<jl-uJan.w*.55){float jr=length(ja-jd*(jt/jl)),jb=uJan.w*(.55+.45*jt/jl)+(texture2D(tRuido,(vMundo.xy+vMundo.zz)*.45).g-.5)*.5;if(jr<jb)discard;if(jr<jb+.07)diffuseColor.rgb*=.35;}}';
// cor/normal/final: pedaços de GLSL. 'nw' é a normal no mundo e pode ser mudada em 'normal'.
export function molhar(mat, o = {}) {
  const { cor = '', normal = '', comum = '', vertComum = '', vertNormal = '', vert = '', final = '', causticas = 1, trans = 0, nome = '', janela = false } = o;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vMundo,vObj,vNm;uniform float tempo;${vertComum}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${vertNormal}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj=position;${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 mw=vec4(transformed,1.);vec3 nn=objectNormal;
      #ifdef USE_INSTANCING
      mw=instanceMatrix*mw;nn=mat3(instanceMatrix)*nn;
      #endif
      vNm=normalize(mat3(modelMatrix)*nn);vMundo=(modelMatrix*mw).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo,vObj,vNm;\n${OP.leve ? '#define LEVE' : ''}\n${COMUM}${comum}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat rug=roughness;vec3 nw=normalize(vNm);vec3 tw=pesos(nw);${janela ? JANELA : ''}{${cor}}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rug;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal ? `{${normal} normal=normalize((viewMatrix*vec4(nw,0.)).xyz)*faceDirection;}` : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {float prof=max(-vMundo.y,0.);vec3 baixa=mix(exp(-prof*vec3(.036,.018,.016)),vec3(1.),ar);float ca=mix(1.,.45+causticas(vMundo)*1.9*exp(-prof*.03),smoothstep(-.25,.55,vNm.y)*float(${causticas})*(1.-ar));
       reflectedLight.directDiffuse*=ca*baixa;reflectedLight.directSpecular*=mix(1.,ca,.6)*baixa;reflectedLight.indirectDiffuse*=mix(baixa,vec3(1.),.35);
       ${trans ? `reflectedLight.directDiffuse+=diffuseColor.rgb*baixa*${trans.toFixed(2)}*(.35+.65*max(dot(normalize(vMundo-cameraPosition),sol),0.));` : ''}}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n{${final} vec3 v=vMundo-cameraPosition;float d=length(v);gl_FragColor.rgb=neblina(gl_FragColor.rgb,v/d,d);}`);
  };
  mat.customProgramCacheKey = () => nome + cor + normal + vert + vertNormal + final + causticas + trans + janela; return mat;
}
const FIM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>';
export function ceuDagua() { const m = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;${COMUM}void main(){vec3 c=corAgua(normalize(d));c=max(mix(vec3(dot(c,vec3(.25,.6,.15))),c,1.18),0.);gl_FragColor=vec4(c,1.);${FIM}}` })); m.frustumCulled = false; m.renderOrder = -10; return m; }
export function superficie() { // o céu visto de dentro d'água
  const g = new THREE.PlaneGeometry(300, 300); g.rotateX(Math.PI / 2);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;${COMUM}float on(vec2 p){return texture2D(tRuido,p*.028+tempo*.006).r*3.4+texture2D(tRuido,p*.05-tempo*.011).g*1.3;}
    void main(){vec3 v=w-cameraPosition;float d=length(v);v/=d;float e=.12+d*.012;float h=on(w.xz);vec3 n=normalize(vec3(h-on(w.xz+vec2(e,0)),e*2.2,h-on(w.xz+vec2(0,e))));
     vec3 r=refract(v,-n,1.33);vec3 dentro=corAgua(reflect(v,-n))*1.1,c=dentro;if(dot(r,r)>.01){float f=pow(1.-max(dot(v,n),0.),3.);vec3 ceu=mix(vec3(.55,.85,1.),vec3(.25,.55,.95),max(r.y,0.))*1.2;float s=max(dot(normalize(r),sol),0.);ceu+=vec3(1.,.95,.8)*(pow(s,60.)*1.8+pow(s,8.)*.5);c=mix(ceu,dentro,clamp(f*1.3,0.,1.));}
     gl_FragColor=vec4(neblina(c,v,d*.85),1.);${FIM}}` }));
}
export { FIM };
