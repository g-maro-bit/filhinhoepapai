// Desenho do naufrágio: chapas enferrujadas com rombos, peças e instrumentos. A forma vem de navio.js.
import * as THREE from 'three';
import { mergeGeometries } from './utils.js';
import { molhar } from './material.js';
const V3 = THREE.Vector3, Y = new V3(0, 1, 0);
export const VC = 'attribute vec3 aP;varying vec3 vP;', FC = 'varying vec3 vP;'; // aP: luz do céu, distância até a beira do rombo, tipo (0 ferro, 1 latão, 2 madeira)
const COR = `vec3 q=vMundo;vec4 a=tri(tRuido,q*.055,tw),b=tri(tRuido,q*.31+.3,tw);vec4 t=tri(tRocha,q*.42,tw);float luz=vP.x,parede=1.-abs(nw.y);
 #ifdef BURACO
 float f=vP.y+(b.g-.5)*.9+(b.a-.5)*.35;if(f<0.)discard;
 #else
 float f=3.;
 #endif
 vec3 c=diffuseColor.rgb;
 if(vP.z<.5){float esc=texture2D(tRuido,vec2((q.x+q.z)*.21,q.y*.018)).g;
  float fe=smoothstep(.45,.63,a.r*.45+b.g*.30+esc*.36*parede+.17*(1.-parede))+smoothstep(.9,.0,f);fe=clamp(fe,0.,1.);
  vec3 fr=mix(vec3(.085,.030,.014),vec3(.46,.17,.045),smoothstep(.36,.66,b.r*.6+t.a*.4));fr=mix(fr,vec3(.56,.25,.07),smoothstep(.60,.70,b.b)*.7);
  c*=.65+.6*b.a;c=mix(c,fr,fe*.94);c*=mix(1.,.42,smoothstep(.45,.0,f));
  #ifdef BURACO
  float dv=length(vMundo-cameraPosition),lg=.018+.0016*dv,fo=smoothstep(34.,10.,dv);vec2 e=vec2(abs(vObj.y)>8.1&&parede<.5?vObj.z:vObj.y,vObj.x+vObj.z);float li=floor(e.x/1.5);vec2 g=vec2(fract(e.x/1.5)*1.5,fract(e.y/4.2+li*.5)*4.2);vec2 r2=min(g,vec2(1.5,4.2)-g);float em=min(r2.x,r2.y);c*=1.-.45*fo*smoothstep(lg,.0,em);vec2 rb=vec2(r2.x<r2.y?r2.x-.09:r2.y-.09,(fract((r2.x<r2.y?g.y:g.x)/.16)-.5)*.16);c*=1.+.55*smoothstep(14.,5.,dv)*(smoothstep(.030,.018,length(rb))-.6*smoothstep(.045,.03,length(rb-vec2(.0,.012))));
  #endif

 }else if(vP.z<1.5){float z=smoothstep(.46,.62,b.g*.6+a.g*.4);c=mix(c*(.75+.5*b.r),vec3(.10,.30,.23),z*.65*step(vP.x,.95));}
 else c*=.55+.8*b.a*(.6+.8*t.a);
 float vivo=smoothstep(.08,.5,luz);if(vP.x>.95&&vP.z>.5)vivo=0.;c=mix(c,vec3(.13,.17,.05)*(.5+1.1*t.a),smoothstep(.47,.60,a.g+.10*nw.y)*smoothstep(-.1,.7,nw.y)*vivo*(vP.z<.5?.75:.30)); // limo
 c=mix(c,vec3(.45,.13,.24)*(.5+t.a),smoothstep(.60,.66,b.b*.6+a.b*.45)*.50*vivo*step(vP.z,.5)); // alga coralina
 c=mix(c,vec3(.55,.50,.40)*(.6+.6*t.a),smoothstep(.70,.95,nw.y)*smoothstep(.52,.66,a.b)*.40*step(vP.z,.5)); // areia pousada
 diffuseColor.rgb=c*(vP.z<.5?1.7:vP.x>.95?1.25:2.1)*(.55+.55*luz);rug=vP.z>.5&&vP.z<1.5?.42:.88;`;
const NOR = 'nw=triN(tRochaN,vMundo*.42,nw,tw,vP.z<.5?.50:.25);';
const FINAL = 'gl_FragColor.rgb*=.62+.38*smoothstep(0.,.6,vP.x);gl_FragColor.rgb+=diffuseColor.rgb*vec3(.10,.135,.15)*(1.35-vP.x);';
export function geo(p, luz) {
  let g; if (p.f === 'caixa') g = new THREE.BoxGeometry(p.h[0] * 2, p.h[1] * 2, p.h[2] * 2); else if (p.f === 'bola') { g = new THREE.SphereGeometry(p.r, 12, 9); g.scale(1, p.ey, 1); } else if (p.f === 'aro') g = new THREE.TorusGeometry(p.R, p.r, 6, p.seg, p.arco);
  else { const d = p.b.clone().sub(p.a), l = d.length(); g = new THREE.CylinderGeometry(p.r2, p.r, l, p.lados, 1, p.oco); if (p.oco) { const h = g.clone(), I = h.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } const n = h.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] = -n[i]; h.scale(.94, 1, .94); g = mergeGeometries([g, h]); } g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())); g.translate((p.a.x + p.b.x) / 2, (p.a.y + p.b.y) / 2, (p.a.z + p.b.z) / 2); }
  if (p.T) g.applyMatrix4(p.T); g.deleteAttribute('uv'); const P = g.attributes.position, N = g.attributes.normal, n = P.count, c = new Float32Array(n * 3), a = new Float32Array(n * 3), grande = p.f === 'caixa' && Math.max(...p.h) > .7 || p.f === 'cano' && p.r > .5; let u = 0;
  if (p.luz !== undefined) u = p.luz; else if (!grande) { g.computeBoundingSphere(); const s = g.boundingSphere.center; u = luz(s.x, s.y + g.boundingSphere.radius * .6, s.z, 0, 1, 0); } for (let i = 0; i < n; i++) { c.set(p.cor, i * 3); a.set([grande && p.luz === undefined ? luz(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)) : u * (.8 + .2 * N.getY(i)), 3, p.m], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aP', new THREE.BufferAttribute(a, 3)); return g;
}
export class NavioTela {
  constructor(cena, nav) {
    this.nav = nav; const g = this.g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(nav.mat); const n = nav.pos.length / 3, casco = new THREE.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = nav.lum[i]; a[i * 3 + 1] = nav.falta[i]; }
    casco.setAttribute('position', new THREE.Float32BufferAttribute(nav.pos, 3)); casco.setAttribute('normal', new THREE.Float32BufferAttribute(nav.nor, 3)); casco.setAttribute('color', new THREE.Float32BufferAttribute(nav.cor, 3)); casco.setAttribute('aP', new THREE.BufferAttribute(a, 3)); casco.setIndex(nav.idx);
    const mat = (nome, com, x) => molhar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, ...x }), { nome, vertComum: VC, vert: 'vP=aP;', comum: FC + com, cor: COR, normal: NOR, final: FINAL, causticas: .8, janela: true });
    const luz = (...p) => nav.luz(...p), mudas = [], miudas = []; for (const p of nav.pecas) { const r = p.f === 'caixa' ? Math.max(...p.h) : p.f === 'cano' ? Math.max(p.r * 4, p.a.distanceTo(p.b) * .5) : p.r * (p.f === 'bola' ? 2 : 4); (r > .55 ? mudas : miudas).push(geo(p, luz)); }
    const malha = (geometria, m, sombra) => { const o = new THREE.Mesh(geometria, m); o.castShadow = sombra; o.receiveShadow = true; o.matrixAutoUpdate = false; g.add(o); return o; }, mp = mat('naviop', '');
    malha(casco, mat('navioc', '\n#define BURACO\n'), true); malha(mergeGeometries(mudas), mp, true); this.miudas = malha(mergeGeometries(miudas), mp, false); nav.pos = nav.nor = nav.cor = nav.falta = nav.idx = nav.lum = nav.pecas = null; cena.add(g); g.updateMatrixWorld(true);
  }
  atualizar(cam) { if (this.fora) { this.g.visible = false; return; } const d = Math.hypot(cam.x - this.nav.o.x, cam.z - this.nav.o.z); this.g.visible = d < 160; this.miudas.visible = d < 78; }
}
