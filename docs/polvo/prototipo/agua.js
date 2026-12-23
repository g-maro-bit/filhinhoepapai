// "Água" dentro de todo material: a luz do sol dança no fundo (cáusticas), o vermelho some com a distância
// e tudo se perde no azul. É isso que faz parecer foto submarina.
import * as THREE from 'three';
import { GLSL } from './ruido.js';
export const U = {
  tempo: { value: 3 }, sol: { value: new THREE.Vector3(.35, .88, .3).normalize() },
  raso: { value: new THREE.Color(.040, .30, .55) }, fundo: { value: new THREE.Color(.003, .055, .14) },
  dens: { value: 1 }, caust: { value: 1 }, nivel: { value: 0 },
};
export const COR_AGUA = /* glsl */`
uniform float tempo,dens,caust,nivel;uniform vec3 sol,raso,fundo;
vec3 corAgua(vec3 d){float u=d.y*.5+.5;vec3 c=mix(fundo,raso,smoothstep(.30,.95,u)*.85+.10);
 float s=max(dot(d,normalize(sol+vec3(0,.25,0))),0.);return c+raso*(pow(s,5.)*.55+pow(s,26.)*.8);}
`;
// opts.cor: GLSL que altera diffuseColor/rug; opts.relevo: GLSL que calcula 'h' (altura) a partir de q
export function molhar(mat, opts = {}) {
  const { cor = '', relevo = '', comum = '', vertComum = '', vert = '', final = '', causticas = 1, trans = 0, seco = false } = opts;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, opts.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vMundo;varying vec3 vObj;varying vec3 vNm;uniform float tempo;${vertComum}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vObj=position;${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 mw=vec4(transformed,1.);vec3 nn=objectNormal;
      #ifdef USE_INSTANCING
      mw=instanceMatrix*mw;nn=mat3(instanceMatrix)*nn;
      #endif
      vNm=normalize(mat3(modelMatrix)*nn);vMundo=(modelMatrix*mw).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMundo;varying vec3 vObj;varying vec3 vNm;${GLSL}${COR_AGUA}${comum}
      vec3 ondular(vec3 sp,vec3 n,float dx,float dy,float fd){vec3 a=dFdx(sp),b=dFdy(sp);vec3 r1=cross(b,n),r2=cross(n,a);float det=dot(a,r1)*fd;
        vec3 g=sign(det)*(dx*r1+dy*r2);return normalize(abs(det)*n-g);}
      float altura(vec3 q){float h=0.;${relevo}return h;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float rug=roughness;{${cor}}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=rug;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${relevo ? '{vec3 q0=' + (opts.q || 'vMundo') + ';float h0=altura(q0);normal=ondular(-vViewPosition,normal,altura(q0+dFdx(q0))-h0,altura(q0+dFdy(q0))-h0,faceDirection);}' : ''}`)
      
      .replace('#include <lights_fragment_end>', seco ? '#include <lights_fragment_end>' : `#include <lights_fragment_end>
      { float prof=max(nivel-vMundo.y,0.);
        vec2 cu=(vMundo.xz-sol.xz/sol.y*vMundo.y);
        float k=caus(cu*.115,tempo*.5+20.)*.75+caus(cu*.071+.3,tempo*.4)*.55;
        float cima=smoothstep(-.25,.55,vNm.y);
        vec3 baixa=exp(-prof*vec3(.040,.022,.020));
        float ca=mix(1.,.42+k*2.1*exp(-prof*.03),caust*cima*float(${causticas}));
        reflectedLight.directDiffuse*=ca*baixa;reflectedLight.directSpecular*=mix(1.,ca,.6)*baixa;reflectedLight.indirectDiffuse*=mix(baixa,vec3(1.),.35);
        ${trans ? `reflectedLight.directDiffuse+=diffuseColor.rgb*baixa*${trans.toFixed(2)}*(.35+.65*max(dot(normalize(vMundo-cameraPosition),sol),0.));` : ''}
      }`)
      
      .replace('#include <opaque_fragment>', seco ? `#include <opaque_fragment>
      {${final} float d=length(vMundo-cameraPosition);gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.50,.68,.86),1.-exp(-d*.00020*dens));}` : `#include <opaque_fragment>
      {${final} vec3 v=vMundo-cameraPosition;float d=length(v);vec3 T=exp(-d*vec3(.043,.022,.019)*dens);
       gl_FragColor.rgb=gl_FragColor.rgb*T+corAgua(v/d)*(1.-T)${'' /* luz espalhada */};}`);
  };
  mat.customProgramCacheKey = () => cor + relevo + vert + final + (opts.q || '') + causticas + trans + comum + seco;
  return mat;
}
export function ceuDagua() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;${COR_AGUA}void main(){gl_FragColor=vec4(corAgua(normalize(d)),1.);}` }));
  m.frustumCulled = false; m.renderOrder = -10; return m;
}
// Superfície vista por baixo (janela de Snell: o céu aparece só num círculo brilhante lá em cima)
export function superficie() {
  const g = new THREE.PlaneGeometry(600, 600); g.rotateX(Math.PI / 2);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U,
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;${GLSL}${COR_AGUA}
    float on(vec2 p){return fbm(vec3(p*.35,tempo*.35))*1.3+vn(vec3(p*1.7+3.,tempo*.8))*.22+vn(vec3(p*4.1,tempo))*.05;}
    void main(){vec3 v=w-cameraPosition;float d=length(v);v/=d;float e=.10+d*.010;float h=on(w.xz);
     vec3 n=normalize(vec3(h-on(w.xz+vec2(e,0)),e*2.4,h-on(w.xz+vec2(0,e))));
     vec3 r=refract(v,-n,1.33);vec3 c;vec3 dentro=corAgua(reflect(v,-n))*1.1;
     if(dot(r,r)<.01)c=dentro;else{float f=pow(1.-max(dot(v,n),0.),3.);vec3 ceu=mix(vec3(.55,.85,1.),vec3(.25,.55,.95),max(r.y,0.))*1.25;
       float s=max(dot(normalize(r),normalize(sol)),0.);ceu+=vec3(1.,.95,.8)*(pow(s,60.)*1.6+pow(s,8.)*.5);c=mix(ceu,dentro,clamp(f*1.3,0.,1.));}
     vec3 T=exp(-d*vec3(.043,.022,.019)*dens*.8);gl_FragColor=vec4(c*T+corAgua(v)*(1.-T),1.);}` }));
}
// Raios de sol: percorre a água entre a câmera e o objeto somando a luz que passa pelas ondas
export const Raios = {
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, invPV: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() }, forca: { value: 1 }, sat: { value: 1.22 }, ...U },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse,tDepth;uniform mat4 invPV;uniform vec3 cam;uniform float forca,sat;${GLSL}${COR_AGUA}
  void main(){vec4 c=texture2D(tDiffuse,vUv);float z=texture2D(tDepth,vUv).r;vec4 p=invPV*vec4(vUv*2.-1.,z*2.-1.,1.);p/=p.w;
   vec3 v=p.xyz-cam;float d=min(length(v),38.);v=normalize(v);float j=h31(vec3(gl_FragCoord.xy,1.));float s=0.;
   for(int i=0;i<28;i++){float t=(float(i)+j)/28.*d;vec3 q=cam+v*t;vec2 u=q.xz-sol.xz/sol.y*q.y;
     float k=vn(vec3(u*.42,tempo*.22))*.65+vn(vec3(u*1.25+9.,tempo*.35))*.35;k=smoothstep(.52,.86,k);s+=k*exp(-t*.055)*exp(-max(nivel-q.y,0.)*.045);}
   s*=d/28.;float a=pow(max(dot(v,normalize(sol+vec3(0.,.1,0.))),0.),1.5);
   c.rgb=max(mix(vec3(dot(c.rgb,vec3(.25,.6,.15))),c.rgb,sat),0.);c.rgb+=(raso*1.1+vec3(.10,.12,.10))*s*(.05+.17*a)*forca;gl_FragColor=c;}`,
};
