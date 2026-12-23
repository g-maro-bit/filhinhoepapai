// Carcaça do tubarão vencido: afunda, deita no fundo e vai sendo comida mordida por mordida até sobrar o esqueleto.
import * as THREE from 'three';
import { mergeGeometries } from './utils.js';
import { molhar } from './material.js';
import { modelo, contornoDe } from './peixes.js';
import { passo, mix } from './ruido.js';
import { MORDIDAS } from './luta.js';
export const CARCACA_DURA = 130;
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), X = new V3(), Y = new V3(), Z = new V3(), Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), EX = new V3(1, 0, 0);

// lugares das mordidas no corpo (tamanho 1, focinho em +x): seis de cada lado, do peito até perto da cauda
export function lugaresMordida(k) {
  const [topo, baixo, larg] = contornoDe(k), l = [];
  for (let i = 0; i < MORDIDAS; i++) { const u = .27 + (i >> 1) * .098, s = i % 2 ? 1 : -1; l.push({ x: .5 - u, y: (topo(u) - baixo(u)) / 2, z: s * larg(u) * .85, r: Math.hypot(larg(u), Math.max(topo(u), baixo(u))) * .98 + .012 }); }
  return l;
}
// onde ela está em cada instante: só depende da hora da vitória, então é igual nos dois tablets
export function trajeto(c, tam, mundo) {
  let x = c.x, z = c.z; for (let n = 0; n < 30; n++) { let m = 0; for (const p of mundo.pedras) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || .01, f = p.e * 1.1 + tam * .45 - d; if (f > 0) { x += dx / d * f * .6; z += dz / d * f * .6; m = 1; } } if (!m) break; } // cai na areia, ao lado das pedras
  const n = Math.hypot(c.dx, c.dz) || 1, dx = c.dx / n, dz = c.dz / n, a = mundo.alt(x + dx * tam * .3, z + dz * tam * .3), b = mundo.alt(x - dx * tam * .3, z - dz * tam * .3), chao = Math.max((a + b) / 2, mundo.alt(x, z)), inc = (a - b) / (tam * .6);
  const y1 = chao + tam * .058, cai = Math.max(1.5, (c.y - y1) / .95);
  return (t) => { const g = passo(0, cai, t), u = Math.min(1, t / cai), y = Math.max(y1, mix(c.y, y1, u * (.75 + .25 * u))), deita = passo(.45, 1, u); return { x: mix(c.x, x, g), y, z: mix(c.z, z, g), dx, dy: mix(-.18 * passo(0, .3, u), inc, deita), dz, rola: mix(2.9, 1.62, deita) + .16 * Math.sin(t * 1.1) * (1 - deita), chegou: u >= 1 }; };
}
const curvo = (g, fase, soPos = false) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const xx = .5 - p.getX(i); p.setZ(i, p.getZ(i) + .055 * (.15 + .85 * xx * xx) * Math.sin(xx * 4.2 - fase)); } if (!soPos) g.computeVertexNormals(); return g; };
function osso(a, b, ra, rb, n = 6) { const d = X.copy(b).sub(a), L = d.length(), g = new THREE.CylinderGeometry(rb, ra, L, n, 1); g.applyQuaternion(Q.setFromUnitVectors(UP, d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; }
function esqueleto(k) { // espinha com vértebras, costelas curvas e raios das nadadeiras
  const [topo, baixo, larg] = contornoDe(k), l = [], E = (u) => (topo(u) - baixo(u)) / 2 + topo(u) * .15, esc = topo(.36) / .092;
  for (let u = .16; u < .985; u += .021) { const r = mix(.0125, .005, u) * esc, g = new THREE.CylinderGeometry(r, r, .013, 9, 1); g.rotateZ(Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < .001) p.setY(i, p.getY(i) * .7); g.translate(.5 - u, E(u), 0); l.push(g); l.push(osso(new V3(.5 - u, E(u) + r * .6, 0), new V3(.482 - u, E(u) + topo(u) * .52, 0), .0034 * esc, .0012 * esc, 5)); }
  for (let u = .16; u < .95; u += .04) l.push(osso(new V3(.5 - u, E(u), 0), new V3(.46 - u, E(u + .04), 0), mix(.0075, .003, u) * esc, mix(.0075, .003, u + .04) * esc, 7));
  for (let u = .235; u < .74; u += .038) for (const s of [1, -1]) { const e = E(u), t = passo(.80, .60, u) * passo(.18, .27, u), w = larg(u) * .80, h = (e + baixo(u) * .80) * t; let a = new V3(.5 - u, e, 0); for (let i = 1; i <= 5; i++) { const q = i / 5 * 2.5, b = new V3(.5 - u - .020 * i / 5 * 2, e - h * (1 - Math.cos(q)) / 1.8, s * w * Math.sin(q) * mix(.4, 1, t)); l.push(osso(a, b, mix(.0046, .0020, (i - 1) / 5) * esc, mix(.0046, .0020, i / 5) * esc, 5)); a = b; } }
  return mergeGeometries(l.map((g) => { g.deleteAttribute('uv'); return g; }));
}
// onde os caranguejos ficam em volta do esqueleto deitado: do lado da barriga e das costas, com as garras alcançando os ossos (metros)
export function lugaresOssos(k, tam) { const [topo, baixo] = contornoDe(k); return [.36, .42, .56, .62, .76, .80, .24].map((u, i) => { const lado = i % 2 ? 1 : -1; return { ao: (.5 - u) * tam, lado, fora: tam * (lado > 0 ? topo(u) * .95 : baixo(u) * .55) + .13, folga: tam * .03 }; }); }
const GLSL = `uniform vec4 mord[${MORDIDAS}];float ruidoM(vec3 p){return sin(p.x*61.+p.y*37.)*.5+sin(p.y*83.-p.z*49.)*.3+sin(p.z*97.+p.x*41.)*.2;}`;
const falta = (enc, ach, alt = '1.') => `vec3 q=vObj*vec3(1.,${ach}*${alt},${ach});float m=1.;for(int i=0;i<${MORDIDAS};i++){if(mord[i].w>0.){float d=length(q-mord[i].xyz*vec3(1.,${ach}*${alt},${ach}))/mord[i].w*${enc};m=min(m,d+.07*ruidoM(vObj));}}`;
const CARNE = 'vec3(.70,.20,.17)', carneCor = (e) => `float fb=.5+.5*sin(vObj.x*330.+sin(vObj.y*70.)*2.5+sin(vObj.z*60.)*2.);diffuseColor.rgb=mix(${e},${e}*1.45+vec3(.10,.07,.06),fb*.55);rug=.34;`;
const guarda = {};
function pecas(k) {
  if (guarda[k]) return guarda[k]; const m = modelo(k); return guarda[k] = { m, ossos: esqueleto(k) };
}
export class Carcaca {
  constructor(cena, k, fase = 1.2) {
    const { m, ossos } = pecas(k); this.k = k; this.tam = m.e.tam; this.cena = cena; this.g = new THREE.Group(); this.g.scale.setScalar(this.tam);
    this.lug = lugaresMordida(k).map((q) => { const xx = .5 - q.x; return { ...q, z: q.z + .055 * (.15 + .85 * xx * xx) * Math.sin(xx * 4.2 - fase) }; }); this.mord = this.lug.map((q) => new THREE.Vector4(q.x, q.y, q.z, 0)); this.meta = this.lug.map(() => 0);
    this.resto = { value: 1 }; /* carne grudada nos ossos: os caranguejos vão limpando */ const un = { mord: { value: this.mord } }, base = { comum: GLSL + 'varying vec2 vU;', vertComum: 'varying vec2 vU;', vert: 'vU=uv;', uniforms: un }, add = (geo, mat, o, sombra = true) => { const x = new THREE.Mesh(curvo(geo.clone(), fase, geo !== m.corpo), molhar(mat, { ...base, ...o })); x.castShadow = sombra; this.g.add(x); return x; };
    // pele: some onde morderam; a borda rasgada fica clara e avermelhada, e por dentro é carne
    add(m.corpo, new THREE.MeshPhysicalMaterial({ map: m.tex, roughness: .5, clearcoat: .1, side: THREE.DoubleSide }), { nome: 'carc-pele', causticas: .8, cor: falta('1.', '1.') + `if(m<.86)discard;diffuseColor.rgb*=.86;if(!gl_FrontFacing){${carneCor('vec3(.52,.13,.12)')}}else{diffuseColor.rgb=mix(vec3(.86,.62,.55),diffuseColor.rgb,smoothstep(.86,.95,m));}` });
    // carne por baixo da pele, comida um pouco mais fundo
    for (const [f, enc, nome] of [[.86, '1.16', 'a'], [.60, '1.34', 'b']]) { const carne = m.corpo.clone(), p = carne.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), p.getY(i) * f, p.getZ(i) * f); const x = add(carne, new THREE.MeshPhysicalMaterial({ roughness: .34, clearcoat: .45, clearcoatRoughness: .35, side: THREE.DoubleSide }), { nome: 'carc-carne' + nome, causticas: .6, cor: falta(enc, '1.') + `if(m<.86)discard;${carneCor(CARNE)}diffuseColor.rgb*=mix(.62,1.,smoothstep(.86,1.02,m));if(!gl_FrontFacing)diffuseColor.rgb*=.55;` }, false); x.geometry.computeVertexNormals(); }
    const nd = { causticas: .6, cor: falta('1.55', '.22', '.1') + 'if(m<.86)discard;' }; if (m.nad) add(m.nad, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .6 }), { ...nd, nome: 'carc-nad' }); if (m.grossa) add(m.grossa, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .6 }), { ...nd, nome: 'carc-nad' });
    add(m.olhos, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3 }), { nome: 'carc-olho', causticas: .3, cor: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.66,.66),.55);' }, false);
    ossos.attributes.uv || ossos.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ossos.attributes.position.count * 2), 2));
    add(ossos, new THREE.MeshStandardMaterial({ color: 0xe9dfc6, roughness: .6 }), { nome: 'carc-osso', causticas: .8, uniforms: { ...un, resto: this.resto }, comum: base.comum + 'uniform float resto;', cor: 'float rs=.5+.36*ruidoM(vObj*1.3)+.14*sin(vObj.x*190.+vObj.y*150.);float fi=smoothstep(0.,.14,rs-resto*.62);diffuseColor.rgb=mix(vec3(.50,.10,.08)*(.7+.6*rs),diffuseColor.rgb,fi);' }); cena.add(this.g);
  }
  por(o) { X.set(o.dx, o.dy, o.dz).normalize(); Z.crossVectors(X, UP).normalize(); Y.crossVectors(Z, X); this.g.quaternion.setFromRotationMatrix(Mx.makeBasis(X, Y, Z)).multiply(Q.setFromAxisAngle(EX, o.rola)); this.g.position.set(o.x, o.y, o.z); this.g.updateMatrixWorld(); }
  ponto(i, alvo) { const q = this.lug[i]; return alvo.set(q.x, q.y, q.z).applyMatrix4(this.g.matrixWorld); }
  morder(i, ja = false) { this.meta[i] = this.lug[i].r; if (this.meta.every((v) => v > 0)) this.meta = this.lug.map((q) => q.r * 1.32); /* fim: somem os últimos retalhos */ if (ja) this.meta.forEach((v, n) => { this.mord[n].w = this.meta.every((w) => w > 0) || n === i ? v : this.mord[n].w; }); }
  passo(dt) { for (let i = 0; i < this.mord.length; i++) if (this.mord[i].w < this.meta[i]) this.mord[i].w = Math.min(this.meta[i], Math.max(Math.min(this.meta[i], this.lug[i].r) * .45, this.mord[i].w + dt * this.meta[i] * 3)); }
  tirar() { this.cena.remove(this.g); this.g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
}
let gNaco; // o naco de carne que o braço leva à boca, com um pedaço de pele
export function naco() {
  if (!gNaco) { gNaco = new THREE.IcosahedronGeometry(.13, 3); const p = gNaco.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { X.fromBufferAttribute(p, i); const f = 1 + .20 * Math.sin(X.x * 31 + X.y * 19) * Math.cos(X.z * 27) + .08 * Math.sin(X.y * 70); X.multiplyScalar(f); const pele = X.y > .070; if (pele) X.y = .070 + (X.y - .070) * .25; p.setXYZ(i, X.x * 1.15, X.y * .85, X.z); const b = .5 + .5 * Math.sin(X.x * 130 + Math.sin(X.y * 60)); c.set(pele ? [.20, .25, .27] : [.66 + b * .16, .17 + b * .16, .15 + b * .14], i * 3); } gNaco.setAttribute('color', new THREE.BufferAttribute(c, 3)); gNaco.computeVertexNormals(); }
  const o = new THREE.Mesh(gNaco, molhar(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, clearcoat: .4 }), { nome: 'naco' })); o.castShadow = true; return o;
}
