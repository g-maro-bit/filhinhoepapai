// Peças usadas em mais de uma cena: céu, brilho, Lume, Oito e a nave.
import * as THREE from '../vendor/three.module.js';
import { prepararTexturas, U } from '../polvo/material.js';
import { carregarCorpo, PolvoTela } from '../polvo/polvo.js';
import { novoCorpo } from '../polvo/movimento.js';
import { rng, fbm, passo, mix } from '../polvo/ruido.js';
export { THREE, rng, fbm, passo, mix };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const lim = (x, a, b) => Math.min(b, Math.max(a, x));
export const suave = (a, b, dt, k) => a + (b - a) * (1 - Math.exp(-dt * k));

const RUIDO = /* glsl */`
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const FIM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>';

// céu de noite: estrelas e Via Láctea. uE apaga as estrelas; uH é o clarão perto do horizonte
export function ceu({ horizonte = 0 } = {}) {
  const u = { uE: { value: 1 }, uH: { value: horizonte }, t: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform float uE,uH,t;${RUIDO}
    float est(vec3 v,float n,float lim){vec3 p=v*n,i=floor(p),f=fract(p)-.5;float r=h3(i);if(r<lim)return 0.;vec3 o=(vec3(h3(i+3.),h3(i+5.),h3(i+9.))-.5)*.6;float k=length(f-o);return smoothstep(.17,.0,k)*(.25+.75*h3(i+11.))*(.75+.25*sin(t*(1.+3.*h3(i+2.))+r*90.));}
    void main(){vec3 v=normalize(d);float y=v.y;vec3 c=mix(vec3(.0025,.004,.010),vec3(.0008,.0012,.004),smoothstep(0.,.7,y));c+=uH*mix(vec3(.030,.050,.095),vec3(.004,.008,.022),smoothstep(-.02,.55,y));
     float b=dot(v,normalize(vec3(.55,.45,.5)));float faixa=exp(-b*b*9.);float q=f3(v*3.5+2.),q2=f3(v*9.);float vl=faixa*smoothstep(.25,.75,q)*(.35+q2);c+=uE*vl*vec3(.055,.050,.075)*1.3;c*=1.-uE*faixa*smoothstep(.48,.66,f3(v*6.+9.))*.45;
     float s=est(v,95.,.962)*.9+est(v,190.,.965)*.45+est(v,46.,.988)*1.8;s*=1.+faixa*1.2;c+=uE*s*mix(vec3(.75,.85,1.),vec3(1.,.86,.7),h3(floor(v*60.)));gl_FragColor=vec4(c,1.);${FIM}}` }));
  m.frustumCulled = false; m.renderOrder = -10; m.u = u; return m;
}

let _brilho = null, _raios = null, _fumo = null;
const tela = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export { tela };
export const texBrilho = () => _brilho ||= tela(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.12, 'rgba(255,255,255,.75)'); g.addColorStop(.35, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
const texRaios = () => _raios ||= tela(256, 256, (x) => { x.translate(128, 128); for (let i = 0; i < 8; i++) { x.save(); x.rotate(i * Math.PI / 4); const l = i % 2 ? 70 : 126, g = x.createLinearGradient(0, 0, l, 0); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -5); x.lineTo(l, 0); x.lineTo(0, 5); x.fill(); x.restore(); } });
// nuvem ou poeira macia
export const texFumo = () => _fumo ||= tela(256, 256, (x) => { const im = x.createImageData(256, 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const a = (i - 128) / 128, b = (j - 128) / 128, r = Math.hypot(a, b), f = fbm(i / 38 + 3, j / 38 + 8, 0, 5); const v = passo(1, .15, r + (.5 - f) * .9), k = (j * 256 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 200 + 55 * f; im.data[k + 3] = 255 * v * passo(.98, .7, r); } x.putImageData(im, 0, 0); });
export const brilho = (cor, tam, op = 1, map = texBrilho()) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: cor, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op })); s.scale.setScalar(tam); return s; };

// pontinhos de luz que sobem, caem ou somem
export class Faiscas {
  constructor(n, tam = .12, cor = 0xffe2a0) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-9999); this.v = new Float32Array(n * 3); this.a = new Float32Array(n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c = new Float32Array(n * 3), 3));
    this.g = new THREE.Points(g, new THREE.PointsMaterial({ size: tam, map: texBrilho(), color: cor, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); this.g.frustumCulled = false; this.grav = 0;
  }
  solta(q, x, y, z, esp = .1, vel = .5, sobe = 0, vida = 1.5) { for (let k = 0; k < q; k++) { const i = this.i = (this.i + 1) % this.n, r = () => Math.random() - .5; this.p.set([x + r() * esp, y + r() * esp, z + r() * esp], i * 3); this.v.set([r() * vel, r() * vel + sobe, r() * vel], i * 3); this.a[i] = vida * (.6 + Math.random() * .4); } }
  passo(dt) { for (let i = 0; i < this.n; i++) { if (this.a[i] <= 0) { this.p[i * 3 + 1] = -9999; continue; } this.a[i] -= dt; this.v[i * 3 + 1] -= this.grav * dt; const c = Math.min(1, this.a[i] * 1.6); for (let k = 0; k < 3; k++) { this.p[i * 3 + k] += this.v[i * 3 + k] * dt; this.c[i * 3 + k] = c; } } this.g.geometry.attributes.position.needsUpdate = this.g.geometry.attributes.color.needsUpdate = true; }
}

// Lume, a estrelinha: um grão de luz com dois olhinhos
export class Lume {
  constructor() {
    const g = this.g = new THREE.Group();
    const forma = new THREE.SphereGeometry(.16, 72, 48), p = forma.attributes.position, v = V();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const a = Math.atan2(v.y, v.x), pl = Math.hypot(v.x, v.y); v.multiplyScalar(.13 + .085 * pl * pl * Math.pow(.5 + .5 * Math.cos(5 * (a - Math.PI / 2)), 1.6)); v.z *= .72; p.setXYZ(i, v.x, v.y, v.z); } forma.computeVertexNormals();
    this.m = new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb648, emissiveIntensity: 1.1, roughness: .35 }); this.c = new THREE.Mesh(forma, this.m); g.add(this.c);
    const o = new THREE.MeshPhysicalMaterial({ color: 0x120a06, roughness: .08, clearcoat: 1 }), og = new THREE.SphereGeometry(.024, 16, 12), pg = new THREE.SphereGeometry(.007, 8, 6), pm = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.olhos = [-1, 1].map((q) => { const e = new THREE.Group(), a = new THREE.Mesh(og, o), b = new THREE.Mesh(pg, pm); a.scale.set(1, 1.25, .6); b.position.set(.008, .012, .014); e.add(a, b); e.position.set(q * .046, .015, .098); this.c.add(e); return e; });
    const boca = this.boca = new THREE.Mesh(new THREE.SphereGeometry(.016, 12, 8), new THREE.MeshBasicMaterial({ color: 0x5a1c0c })); boca.position.set(0, -.038, .100); boca.scale.set(1.2, .5, .4); this.c.add(boca);
    this.b = brilho(0xffc46a, 1.6, .55); this.r = brilho(0xffe9bd, 1.3, .35, texRaios()); g.add(this.b, this.r); this.luz = new THREE.PointLight(0xffc070, 5, 14, 1.8); g.add(this.luz);
    this.forca = .3; this.alvo = .3; this.fala = 0; this.pisca = 2; this.t = 0; this.pousada = false;
  }
  passo(dt, cam) {
    this.t += dt; this.forca = suave(this.forca, this.alvo, dt, 2.5); const f = this.forca * (1 + .07 * Math.sin(this.t * 5) + .04 * Math.sin(this.t * 13)); this.m.emissiveIntensity = .25 + 1.0 * f; this.b.scale.setScalar(.7 + 2 * f); this.b.material.opacity = .32 + .5 * f; this.r.scale.setScalar(.3 + 1.7 * f); this.r.material.rotation = this.t * .12; this.r.material.opacity = .45 * f; this.luz.intensity = 6 * f;
    this.c.position.y = this.pousada ? 0 : .05 * Math.sin(this.t * 1.9); this.c.rotation.z = (this.pousada ? .22 : .10) * Math.sin(this.t * 1.3); if (cam) { this.c.rotation.y = suave(this.c.rotation.y, Math.atan2(cam.position.x - this.g.position.x, cam.position.z - this.g.position.z) - this.g.rotation.y, dt, 6); }
    this.pisca -= dt; if (this.pisca < 0) this.pisca = 1.6 + Math.random() * 3; const y = this.pisca < .12 ? .1 : this.sono ? .3 : 1; for (const e of this.olhos) e.scale.y = y;
    this.boca.scale.y = this.fala ? .5 + 1.1 * Math.abs(Math.sin(this.t * 11)) : .45;
  }
}

// Oito: o corpo do Mar do Polvo, flutuando fora d'água
export function prepararOito(r, buf, leve) { prepararTexturas(r, leve ? 128 : 256); carregarCorpo(buf); U.ar.value = 1; U.tempo.value = 0; }
export class Oito {
  constructor(s = .4) {
    this.tela = new PolvoTela('coral'); this.c = novoCorpo(0, 0, 0); this.c.s = s; this.c.nado = .12; this.g = new THREE.Group(); this.g.add(this.tela.g); this.alvo = V(); this.pos = V(); this.rumo = 0; this.fala = 0; this.t = 0; this.giro = 0; this.tremor = 0;
    const m = new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: .06, metalness: .3, clearcoat: 1 }), oc = this.oculos = new THREE.Group(); for (const q of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .03, 28), m); l.rotation.set(Math.PI / 2, 0, -q * .55, 'YXZ'); l.rotation.y = q * .55; l.position.set(q * .175, .40, .245); oc.add(l); } const b = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .12, 8), m); b.rotation.z = Math.PI / 2; b.position.set(0, .42, .285); oc.add(b); oc.visible = false; this.tela.g.add(oc);
  }
  em(x, y, z, rumo = 0) { this.pos.set(x, y, z); this.c.p.copy(this.pos); this.rumo = rumo; this.c.ponta = null; this.tela.bracos.novo = true; }
  passo(dt) {
    const c = this.c; this.t += dt; c.tempo += dt; c.fase += dt * (this.fala ? .55 : .3); const x = this.pos.x, y = this.pos.y + .05 * Math.sin(this.t * 1.4), z = this.pos.z; c.v.set((x - c.p.x) / Math.max(dt, .001), (y - c.p.y) / Math.max(dt, .001), (z - c.p.z) / Math.max(dt, .001)).clampLength(0, 4); c.p.set(x, y, z); if (this.tremor > 0) { this.tremor -= dt; c.p.x += .03 * Math.sin(this.t * 70); }
    c.q.setFromEuler(new THREE.Euler(this.giro ? 0 : .08 * Math.sin(this.t * .9) + (this.fala ? .10 * Math.sin(this.t * 7) : 0), this.rumo, this.giro + .07 * Math.sin(this.t * 1.1), 'YXZ')); c.sopro = suave(c.sopro, this.incha || .03 * Math.sin(this.t * 1.7), dt, 8);
    this.mole(dt); this.tela.bracos.atualizar(c, Math.max(dt, .001), null); this.tela.desenhar(c); U.tempo.value += dt;
  }
  mole(dt) { const c = this.c, k = this.fala ? .10 : .05; c.mole.set(k * Math.sin(this.t * 2.1), .04 * Math.sin(this.t * 3.1), k * Math.cos(this.t * 1.7)); void dt; }
}

// luz do ambiente refletida no metal: um estúdio simples, assado uma vez
export function reflexos(r) {
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 v=normalize(d);vec3 c=mix(vec3(.05,.045,.04),vec3(.10,.14,.26),smoothstep(-.3,.6,v.y));c+=vec3(3.,2.8,2.4)*smoothstep(.93,.98,dot(v,normalize(vec3(-.6,.5,.6))));c+=vec3(.5,.7,1.4)*smoothstep(.8,.97,dot(v,normalize(vec3(.8,.4,-.3))));gl_FragColor=vec4(c,1.);}' })));
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, .02).texture; p.dispose(); return t;
}

export class Nave {
  constructor(env) {
    const g = this.g = new THREE.Group(), met = (color, roughness, metalness = 1, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, envMap: env, envMapIntensity: 1.1, ...o });
    const creme = met(0xe9dfc6, .32, .25, { clearcoat: .7, clearcoatRoughness: .2 }), cobre = met(0xb8693a, .30), aco = met(0x8a9099, .38), escuro = met(0x23262c, .55), sombra = (m) => { m.castShadow = m.receiveShadow = true; return m; }, po = (o, m, x = 0, y = 0, z = 0) => { const k = sombra(new THREE.Mesh(o, m)); k.position.set(x, y, z); g.add(k); return k; };
    const per = (l) => new THREE.LatheGeometry(new THREE.SplineCurve(l.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(40), 48);
    po(per([[.52, .75], [.80, 1.15], [.90, 1.75], [.80, 2.4], [.60, 2.85]]), creme); po(per([[.60, 2.85], [.44, 3.12], [.22, 3.36], [.02, 3.5]]), cobre); po(new THREE.CylinderGeometry(.012, .02, .45, 8), aco, 0, 3.68); const pta = po(new THREE.SphereGeometry(.045, 12, 8), cobre, 0, 3.92); void pta;
    for (const [y, r] of [[1.0, .705], [2.62, .705]]) { const t = po(new THREE.TorusGeometry(r, .035, 12, 56), cobre, 0, y); t.rotation.x = Math.PI / 2; }
    { const n = 34, m = new THREE.InstancedMesh(new THREE.SphereGeometry(.016, 8, 6), aco, n * 2), o = new THREE.Object3D(); for (let i = 0; i < n * 2; i++) { const a = i / n * 6.283, y = i < n ? 1.09 : 2.52, r = i < n ? .775 : .755; o.position.set(Math.sin(a) * r, y, Math.cos(a) * r); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } g.add(m); }
    po(new THREE.CylinderGeometry(.34, .50, .34, 32, 1, true), escuro, 0, .60).material.side = THREE.DoubleSide; po(new THREE.CylinderGeometry(.52, .36, .16, 32), aco, 0, .80);
    for (const [a, r, y] of [[0, .27, 1.95], [2.0, .19, 1.9], [-2.0, .19, 1.9]]) { const j = new THREE.Group(); j.rotation.y = a; const aro = sombra(new THREE.Mesh(new THREE.TorusGeometry(r, .05, 14, 40), cobre)), v = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 14, 0, 6.283, 0, 1.1), new THREE.MeshPhysicalMaterial({ color: 0x4a3010, emissive: 0xffa840, emissiveIntensity: .8, roughness: .05, clearcoat: 1, envMap: env })); aro.position.set(0, y, .865); v.rotation.x = Math.PI / 2; v.scale.set(1.1, .45, 1.1); v.position.set(0, y, .80); j.add(aro, v); g.add(j); this.vidro ||= v.material; }
    const ale = new THREE.Shape(); ale.moveTo(0, 1.5); ale.quadraticCurveTo(.62, 1.1, .80, .10); ale.lineTo(.58, .10); ale.quadraticCurveTo(.42, .72, 0, .78); const ag = new THREE.ExtrudeGeometry(ale, { depth: .05, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 3, curveSegments: 16 }); ag.translate(.72, 0, -.025);
    for (let i = 0; i < 3; i++) { const h = new THREE.Group(); h.rotation.y = i * Math.PI * 2 / 3 - Math.PI / 6; h.add(sombra(new THREE.Mesh(ag, cobre))); const pe = sombra(new THREE.Mesh(new THREE.CylinderGeometry(.13, .17, .08, 20), aco)); pe.position.set(1.42, .05, 0); h.add(pe); g.add(h); }
    this.fogo = new THREE.Group(); for (let i = 0; i < 7; i++) { const s = brilho(i < 2 ? 0xfff2d0 : i < 5 ? 0xff9a3a : 0xff5a20, 1 - i * .06, .8); s.position.y = .35 - i * .32; this.fogo.add(s); } this.luz = new THREE.PointLight(0xff9040, 0, 40, 1.6); this.luz.position.y = -.4; this.fogo.add(this.luz); this.fogo.visible = false; g.add(this.fogo); this.t = 0;
  }
  motor(f, dt) { this.t += dt; this.fogo.visible = f > .01; this.fogo.children.forEach((s, i) => { if (s.isSprite) { const k = f * (1 + .25 * Math.sin(this.t * 43 + i * 2.1)) * (1.25 - i * .08); s.scale.set(k * .9, k * 1.4, 1); s.position.y = .4 - i * .34 * f; } }); this.luz.intensity = 60 * f * (1 + .15 * Math.sin(this.t * 37)); }
}
