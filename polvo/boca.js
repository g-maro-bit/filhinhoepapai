// A boca do polvo, no meio dos braços: lábio de fora enrugado, lábio de dentro com papilas (dedinhos) e o bico escuro em duas partes.
// A parte de cima do bico encaixa dentro da de baixo, ao contrário do papagaio. Medidas no espaço do corpo; para fora da boca é -y.
import * as THREE from 'three';
import { mergeGeometries } from './utils.js';
import { molhar } from './material.js';
import { rng, mix, passo } from './ruido.js';
export const BORDA = { y: -.154, r: .090 }; // o buraco da pele
const cor = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(p.getX(i), p.getY(i), p.getZ(i), i), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; };
function grade(n, m, f) { // superfície f(u, v) com u e v de 0 a 1
  const P = [], I = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push(...f(i / n, j / m)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function anel(R, ra, rb, y, dobras, fundo, n = 72) { // rosca achatada com pregas que apontam para o centro
  return grade(n, 10, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, pr = 1 + fundo * Math.sin(a * dobras + .6 * Math.sin(a * 3)) * (.55 - .45 * Math.cos(b)), r = R + Math.cos(b) * ra; return [Math.sin(a) * r, y - Math.sin(b) * rb * pr, Math.cos(a) * r]; });
}
export function labios() {
  const r = rng(12), l = [], y = BORDA.y, claro = [.60, .37, .29], rosa = [.60, .23, .19], fundo = [.16, .035, .035], entre = (a, b, t) => a.map((v, k) => mix(v, b[k], t));
  l.push(cor(anel(.092, .031, .021, y + .004, 26, .62, 156), (x, yy, z) => { const a = Math.atan2(x, z), R = Math.hypot(x, z), d = .5 + .5 * Math.sin(a * 26 + .6 * Math.sin(a * 3)); return entre(rosa, claro, passo(.064, .108, R)).map((v) => v * mix(.62 + .38 * passo(.108, .121, R), 1.05, d)); }));
  l.push(cor(anel(.060, .014, .013, y + .004, 22, .18, 60), () => rosa));
  for (let k = 0; k < 30; k++) { // papilas: uma comprida, uma curta, todas para dentro
    const a = k / 30 * Math.PI * 2 + (r() - .5) * .06, c = (k % 2 ? .016 : .023) * (.9 + r() * .25), gr = k % 2 ? .0050 : .0062, d = grade(6, 6, (u, v) => { const t = v, w = gr * Math.sqrt(Math.max(0, 1 - t * t * .96)) * (1 + .18 * Math.sin(t * 3.1)), b = u * Math.PI * 2, R = .062 - c * .80 * t, Y = y - .004 - c * (.95 * t - .35 * t * t), s = Math.cos(b) * w, h = Math.sin(b) * w; return [Math.sin(a) * (R + h * .6) + Math.cos(a) * s, Y - h * .8, Math.cos(a) * (R + h * .6) - Math.sin(a) * s]; });
    l.push(cor(d, (x, yy, z) => entre(rosa, [.92, .66, .56], passo(.060, .040, Math.hypot(x, z)))));
  }
  l.push(cor(grade(24, 6, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI / 2, R = .064 * Math.cos(b); return [Math.sin(a) * R, y + .004 + .060 * Math.sin(b), Math.cos(a) * R]; }), (x, yy) => entre(fundo, [.02, .004, .006], passo(y + .005, y + .04, yy))));
  return mergeGeometries(l);
}
// lado: 1 = parte de cima (mais estreita, fica por dentro), -1 = parte de baixo (mais larga, abraça a outra)
export function bico(lado) {
  const cima = lado > 0, L = cima ? .058 : .062, larg = cima ? .031 : .039, prof = cima ? .031 : .039;
  return cor(grade(14, 14, (u, v) => { const s = u * 2 - 1, w = larg * Math.pow(1 - v, .62) + .0006, z = prof * (1 - Math.pow(v, 2.1)) - s * s * w * .85; return [s * w, -L * v - .004 * Math.sin(v * 3.1), lado * z]; }),
    (x, y) => { const t = passo(.10, .62, -y / L); return [mix(.36, .022, t), mix(.17, .012, t), mix(.07, .010, t)]; });
}
export class Boca {
  constructor(u) {
    this.g = new THREE.Group(); const camo = { comum: 'uniform vec4 uAncB;uniform float uCamo,uCinza;', uniforms: u, cor: 'diffuseColor.rgb=mix(diffuseColor.rgb,mix(corAreia(uAncB.xyz+vObj),corPedra(uAncB.xyz+vObj*.4,vec3(0.,1.,0.),vec3(0.,1.,0.)),uAncB.w)*.75,uCamo*.8*step(.2,diffuseColor.r));' };
    const o = new THREE.Mesh(Boca.lab ||= labios(), molhar(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, clearcoat: .45, clearcoatRoughness: .3, side: THREE.DoubleSide }), { nome: 'boca', causticas: .3, trans: .25, ...camo })); o.receiveShadow = true; this.g.add(o); this.labio = o;
    const m = molhar(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .22, clearcoat: 1, clearcoatRoughness: .12, side: THREE.DoubleSide }), { nome: 'bico', causticas: .3 });
    this.partes = [1, -1].map((l) => { const b = new THREE.Mesh(l > 0 ? Boca.b1 ||= bico(1) : Boca.b2 ||= bico(-1), m); b.position.set(0, BORDA.y + .034, 0); this.g.add(b); b.l = l; return b; }); this.abre = 0;
  }
  // respira de leve; ao comer, mastiga
  passo(c) {
    const e = c.esp, come = c.fecha || 0, alvo = .15 + .06 * Math.sin(c.tempo * 1.7) + come * (.24 + .22 * Math.sin(c.tempo * 15)); this.abre += (alvo - this.abre) * .35; const l = (1 - .48 * e) * (1 - .40 * (c.gola || 0)); this.g.scale.set(l, 1 + .28 * e, l);
    for (const b of this.partes) { b.rotation.x = -b.l * this.abre; b.position.z = b.l * this.abre * .012; } const k = 1 + .03 * Math.sin(c.tempo * 1.7) + .10 * come; this.labio.scale.set(k, 1, k);
  }
}
