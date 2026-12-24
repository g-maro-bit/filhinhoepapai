// Recife: pedras, corais e plantas, todos gerados por código e repetidos com variação (instâncias).
import * as THREE from 'three';
import { mergeGeometries } from './utils.js';
import { GLSL_MAR } from './corrente.js';
import { molhar } from './material.js';
import { formaPedra, formaToca, fenda, ACHATA, NVAR } from './mundo.js';
import { rng, fbm, vnoise, crista, passo, mix } from './ruido.js';
const V3 = THREE.Vector3;
// tubo que afina, com cor de vértice 'aT' (0 base, 1 ponta)
function tubo(pts, r0, r1, lados = 7, t0 = 0, t1 = 1, bola = true) {
  const P = [], N = [], T = [], I = [], n = pts.length; let u = new V3(.31, .2, .93).normalize();
  for (let i = 0; i < n + (bola ? 2 : 0); i++) {
    const k = Math.min(n - 1, i), a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], t = new V3().subVectors(b, a).normalize(); u.addScaledVector(t, -u.dot(t)); if (u.lengthSq() < 1e-4) u.set(t.y, t.z, t.x).cross(t); u.normalize(); const w = new V3().crossVectors(t, u);
    let r = mix(r0, r1, k / (n - 1)); const c = pts[k].clone(); if (i >= n) { const z = i === n ? .7 : 1; c.addScaledVector(t, r * z); r *= i === n ? .7 : .01; }
    for (let j = 0; j <= lados; j++) { const A = j / lados * 6.28318, d = u.clone().multiplyScalar(Math.cos(A)).addScaledVector(w, Math.sin(A)); P.push(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r); if (i >= n) d.addScaledVector(t, i === n ? 1 : 9).normalize(); N.push(d.x, d.y, d.z); T.push(mix(t0, t1, i / (n - 1))); }
  }
  const L = lados + 1; for (let i = 0; i < n - 1 + (bola ? 2 : 0); i++) for (let j = 0; j < lados; j++) { const a = i * L + j; I.push(a, a + 1, a + L, a + 1, a + L + 1, a + L); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I); return g;
}
const comT = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = f(p.getX(i), p.getY(i), p.getZ(i)); g.setAttribute('aT', new THREE.BufferAttribute(a, 1)); g.deleteAttribute('uv'); return g; };
const juntar = (l) => mergeGeometries(l.map((g) => { g.deleteAttribute('uv'); return g; }));
export const FORMAS = {
  galho(s = 1) { // coral chifre-de-veado
    const r = rng(s), l = []; const f = (p, d, c, R, nv, t) => { const pts = [p]; let q = p.clone(), e = d.clone(); const n = 3; for (let i = 0; i < n; i++) { e.add(new V3(r() - .5, r() * .35, r() - .5).multiplyScalar(.45)).normalize(); q = q.clone().addScaledVector(e, c / n); pts.push(q); } l.push(tubo(pts, R, R * .74, 5, t, t + .25, true)); if (nv) for (let k = 0, m = 2 + (r() < .55 ? 1 : 0); k < m; k++) { const a = r() * 6.28; f(pts[2 + (r() * 2 | 0)] || q, e.clone().add(new V3(Math.cos(a), .25, Math.sin(a)).multiplyScalar(.85)).normalize(), c * (.68 + r() * .25), R * .74, nv - 1, t + .25); } };
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + r(); f(new V3(Math.cos(a) * .08, -.05, Math.sin(a) * .08), new V3(Math.cos(a) * .8, .8, Math.sin(a) * .8).normalize(), .38, .044, 2, .12); } return juntar(l);
  },
  mesa(s = 1) { // coral mesa
    const r = rng(s), l = []; const top = new THREE.RingGeometry(.001, 1, 36, 7); top.rotateX(-Math.PI / 2); const bot = top.clone();
    const bo = (a) => 1 + .16 * vnoise(Math.cos(a) * 1.7 + s, Math.sin(a) * 1.7, 3) + .09 * vnoise(Math.cos(a) * 6 + s, Math.sin(a) * 6, 1);
    for (const [q, off] of [[top, .035], [bot, -.035]]) { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), R = Math.hypot(x, z), a = Math.atan2(z, x), b = bo(a); p.setXYZ(i, x * b, .62 + .16 * R * R + .05 * vnoise(x * 3 + s, z * 3, 0) + off * (1 - R ** 8) * (off < 0 ? 2.4 - R * 1.4 : 1), z * b); } if (off < 0) { const I = q.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } } q.computeVertexNormals(); l.push(comT(q, (x, y, z) => passo(.55, 1.05, Math.hypot(x, z)))); }
    const tr = tubo([new V3(0, -.1, 0), new V3(.03, .2, .02), new V3(0, .45, 0), new V3(0, .64, 0)], .16, .34, 8, 0, 0, false); l.push(tr);
    for (let i = 0; i < 120; i++) { const a = r() * 6.28, R = Math.sqrt(r()) * .98, b = bo(a), x = Math.cos(a) * R * b, z = Math.sin(a) * R * b, y = .64 + .16 * R * R + .05 * vnoise(x * 3 + s, z * 3, 0); const h = .07 + r() * .06; l.push(tubo([new V3(x, y - .02, z), new V3(x * (1 + .05 * R), y + h, z * (1 + .05 * R))], .034, .020, 4, .35, 1, false)); }
    return juntar(l);
  },
  cerebro(s = 1) { const g = new THREE.IcosahedronGeometry(1, 9); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .16 * fbm(x * 1.1 + s, y * 1.1, z * 1.1, 3); p.setXYZ(i, x * k, y * k * .78, z * k); } return liso(g); },
  leque(s = 1) { // gorgônia: leque em rede
    const r = rng(s), l = []; const f = (x, y, a, c, R, nv) => { const pts = [new V3(x, y, .06 * vnoise(x * 2, y * 2, s))]; for (let i = 0; i < 2; i++) { a += (r() - .5) * .34; x += Math.sin(a) * c / 2; y += Math.cos(a) * c / 2; pts.push(new V3(x, y, .12 * vnoise(x * 2, y * 2, s))); } l.push(tubo(pts, R, R * .8, 3, 1 - nv / 7, 1 - nv / 7 + .1, false)); if (nv > 0) { const ab = .26 + r() * .22; f(x, y, a - ab, c * (.84 + r() * .14), Math.max(.009, R * .74), nv - 1); f(x, y, a + ab, c * (.84 + r() * .14), Math.max(.009, R * .74), nv - 1); } };
    f(0, -.05, 0, .23, .036, 6); return juntar(l);
  },
  esponja(s = 1) { // esponjas-tubo
    const r = rng(s), l = [], n = 6 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const a = k / n * 6.28 + r(), h = .5 + r() * .8, R = .085 + r() * .05, e = .22 + r() * .22; const L = []; for (let i = 0; i <= 7; i++) { const t = i / 7; L.push(new THREE.Vector2(R * (.72 + .42 * t + .06 * Math.sin(t * 9 + k)), t * h)); } L.push(new THREE.Vector2(R * 1.10, h + .022), new THREE.Vector2(R * .92, h + .012), new THREE.Vector2(R * .78, h - .1), new THREE.Vector2(R * .6, h - .3));
      const g = new THREE.LatheGeometry(L, 11), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const w = 1 + .12 * vnoise(x * 9 + k, y * 5, z * 9); p.setXYZ(i, x * w + Math.cos(a) * (.09 + e * y * y / h), y, z * w + Math.sin(a) * (.09 + e * y * y / h)); } g.computeVertexNormals(); const pv = g.attributes.position, at = new Float32Array(pv.count); for (let i = 0; i < pv.count; i++) at[i] = (i % 12) > 9 ? -1 : pv.getY(i) / 1.3; g.setAttribute('aT', new THREE.BufferAttribute(at, 1)); l.push(g); } return juntar(l);
  },
  folhas(s = 1) { // coral-repolho: lâminas onduladas
    const r = rng(s), l = []; for (let k = 0; k < 9; k++) { const g = new THREE.PlaneGeometry(1, 1, 14, 4), p = g.attributes.position, a0 = r() * 6.28, ab = 1.6 + r() * 1.2, h = .42 + r() * .3, r0 = .06 + k * .028, inc = .4 + k * .06, f = 5 + r() * 4; const at = []; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i) + .5, a = a0 + u * ab, bord = 1 - .5 * Math.abs(u * 2) ** 3; const R = r0 + v * inc * h * 1.5 + .07 * v * v * Math.sin(a * f + k); p.setXYZ(i, Math.cos(a) * R, v * h * bord + .025 * v * Math.sin(a * f * 1.7), Math.sin(a) * R); at.push(v); } g.computeVertexNormals(); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1)); l.push(g); } return juntar(l);
  },
  anemona(s = 1) { const r = rng(s), l = []; for (let k = 0; k < 84; k++) { const a = k * 2.39996, R = Math.sqrt(k / 84) * .42, inc = R * 2.0; const pts = [], c = .34 + r() * .14, fa = r() * 6.28; let p = new V3(Math.cos(a) * R, .10 - R * R * .4, Math.sin(a) * R), d = inc; const ax = a + (r() - .5) * .8; for (let i = 0; i < 5; i++) { pts.push(p); p = p.clone().add(new V3(Math.cos(ax) * Math.sin(d), Math.cos(d), Math.sin(ax) * Math.sin(d)).multiplyScalar(c / 4)); d += .16 * Math.sin(i * 1.1 + fa) + .05; } l.push(tubo(pts, .028, .021, 5, 0, 1)); } l.push(comT(new THREE.SphereGeometry(.42, 14, 7).scale(1, .32, 1), () => 0)); return juntar(l); },
  craca(s = 1) { // cracas: vulcõezinhos amontoados
    const r = rng(s + 30), l = []; for (let k = 0; k < 9; k++) { const a = k * 2.4, R = .065 * Math.sqrt(k) * 1.25, b = .055 + r() * .055, h = b * (.9 + r() * .5), g = new THREE.LatheGeometry([[b, -.03], [b * .80, h * .55], [b * .50, h], [b * .36, h * .96], [b * .20, h * .45]].map(([x, y]) => new THREE.Vector2(x, y)), 6), at = []; for (let j = 0; j < g.attributes.position.count; j++) at.push([.35, .7, 1, .5, 0][j % 5]); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1)); g.rotateX((r() - .5) * .5); g.translate(Math.cos(a) * R, 0, Math.sin(a) * R); l.push(g); } return juntar(l);
  },
  capim(s = 1, alt = .8) { const r = rng(s), l = []; for (let k = 0; k < 20; k++) { const a = r() * 6.28, R = Math.sqrt(r()) * .35, h = alt * (.5 + r() * .6), g = new THREE.PlaneGeometry(.034, 1, 1, 4), p = g.attributes.position, di = r() * 6.28, cu = .15 + r() * .35, at = []; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + .5, x = p.getX(i) * (1 - t * t * .8); p.setXYZ(i, Math.cos(a) * R + x * Math.cos(di) + Math.cos(.8) * cu * h * t * t, t * h, Math.sin(a) * R + x * Math.sin(di) + Math.sin(.8) * cu * h * t * t); at.push(t); } g.computeVertexNormals(); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1)); l.push(g); } return juntar(l); },
  kelp(s = 1, alt = 9, longe = false) { const r = rng(s), l = []; for (let k = 0; k < 3; k++) { const pts = [], a = r() * 6.28; for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push(new V3(Math.cos(a) * .2 + .5 * Math.sin(t * 4 + k) * t + t * t * 1.2, t * alt * (.8 + .1 * k), Math.sin(a) * .2 + .4 * Math.cos(t * 3 + k * 2) * t)); } l.push(tubo(longe ? pts.filter((_, i) => !(i % 2)) : pts, .045, .02, longe ? 3 : 4, 0, .5, false)); for (let i = 2; i < 18; i++) for (let q = 0; q < 2; q++) { const g = new THREE.PlaneGeometry(.24, 1.15, 1, longe ? 2 : 4), p = g.attributes.position, di = r() * 6.28, at = []; for (let v = 0; v < p.count; v++) { const t = p.getY(v) + .5, x = p.getX(v) * Math.sin(Math.PI * Math.min(1, t * .92 + .08)) ** .6; const L = t * .95; p.setXYZ(v, pts[i].x + Math.cos(di) * L * .8 - Math.sin(di) * x, pts[i].y + L * .55 - L * L * .5 + .04 * Math.sin(t * 9 + i), pts[i].z + Math.sin(di) * L * .8 + Math.cos(di) * x + .04 * Math.sin(t * 8)); at.push(.4 + .6 * t); } g.computeVertexNormals(); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1)); l.push(g); } } return juntar(l); },
};
function liso(g) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = new Map(), p = g.attributes.position, I = [], P = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join(); let j = m.get(k); if (j === undefined) { j = P.length / 3; P.push(p.getX(i), p.getY(i), p.getZ(i)); m.set(k, j); } I.push(j); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setIndex(I); o.computeVertexNormals(); return comT(o, () => .5); }
const VT = { vertComum: 'attribute float aT;varying float vT;' + GLSL_MAR, comum: 'varying float vT;' };
const LUGAR = `vec3 io=vec3(0.);mat3 mInst=mat3(1.);
 #ifdef USE_INSTANCING
 io=instanceMatrix[3].xyz;mInst=mat3(instanceMatrix);
 #endif
 vec2 cv=corrente(io);float cs=length(cv);`;
// haste mole: a água empurra, a ponta vai mais longe que o pé e abaixa (o comprimento não muda); a ondulação sobe do pé para a ponta. alt = altura da planta, mole = quanto cede
const balanco = (a, alt, mole) => LUGAR + `{float am=${a}*(.45+min(cs,1.2));transformed.x+=am*aT*aT*sin(tempo*1.1+io.x*.6+io.z*.4+position.y*1.4);transformed.z+=am*.6*aT*aT*cos(tempo*.9+io.x*.5+position.y);
 float L=${alt}*length(mInst[1]),t=clamp(position.y/${alt},0.,1.15),k=${mole}*cs,onda=sin(tempo*1.9-t*4.2+io.x*.7+io.z*.5);
 vec2 dr=cv/max(cs,.001);float vai=L*t*t*(.80*k/(1.+k)*(1.+.13*onda));vec2 d=dr*vai+vec2(-dr.y,dr.x)*L*t*t*.05*min(cs,1.)*sin(tempo*1.3-t*3.+io.z);
 vec3 D=vec3(d.x,-min(dot(d,d)*.5/(L*max(t,.05)),.6*L*t),d.y);transformed+=(D*mInst)/vec3(dot(mInst[0],mInst[0]),dot(mInst[1],mInst[1]),dot(mInst[2],mInst[2]));}`;
const M = (o, x) => molhar(new THREE.MeshStandardMaterial({ roughness: .8, ...o }), { ...VT, vert: 'vT=aT;', janela: true, ...x });
const rq = (e) => `texture2D(tRuido,vObj.xy*${e}+vObj.z*${e}*.7).b`;
export const MATS = {
  galho: () => M({}, { cor: `diffuseColor.rgb*=.45+.55*vT;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.93,.86),smoothstep(.62,.95,vT)*.8);diffuseColor.rgb*=.6+.8*${rq('3.')};` }),
  mesa: () => M({}, { cor: `diffuseColor.rgb*=.50+.6*vT;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.9,.8),smoothstep(.8,1.05,vT)*.55);diffuseColor.rgb*=.6+.8*${rq('1.6')};` }),
  craca: () => M({ roughness: .95 }, { cor: `diffuseColor.rgb*=.22+.85*vT;diffuseColor.rgb*=.6+.8*${rq('5.')};` }),
  cerebro: () => M({}, { comum: VT.comum + 'uniform sampler2D tMeandro;', cor: `vec4 m=tri(tMeandro,vObj*.62,pesos(normalize(vObj)));diffuseColor.rgb*=mix(.42,1.10,m.r)*(.75+.5*m.g);` }),
  leque: () => M({ side: THREE.DoubleSide }, { cor: 'diffuseColor.rgb*=.7+.5*vT;', vert: 'vT=aT;' + LUGAR + '{float f=(vec3(cv.x,0.,cv.y)*mInst).z/length(mInst[2]);transformed.z+=position.y*(.03*sin(tempo+position.x*2.)+position.y*.34*f/(.8+abs(f))*(1.+.12*sin(tempo*1.7+io.x)));}', trans: .35 }),
  esponja: () => M({ side: THREE.DoubleSide }, { cor: `if(vT<0.)diffuseColor.rgb*=.12;else diffuseColor.rgb*=.55+.75*vT;diffuseColor.rgb*=.45+1.1*${rq('1.2')};`, trans: .12 }),
  folhas: () => M({ side: THREE.DoubleSide }, { cor: `diffuseColor.rgb*=.4+.75*vT;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.92,.80),smoothstep(.88,1.,vT)*.6);diffuseColor.rgb*=.6+.8*${rq('1.5')};`, trans: .25 }),
  anemona: () => M({ roughness: .45 }, { cor: 'diffuseColor.rgb*=.45+.75*vT;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.62,.80),smoothstep(.90,1.05,vT));', vert: 'vT=aT;' + balanco('.07', '.52', '.8'), trans: .5 }),
  capim: () => M({ side: THREE.DoubleSide, roughness: .6 }, { cor: 'diffuseColor.rgb*=.45+.8*vT;', vert: 'vT=aT;' + balanco('.10', '.85', '1.5'), trans: .6 }),
  kelp: () => M({ side: THREE.DoubleSide, roughness: .5 }, { cor: 'diffuseColor.rgb*=.6+.6*vT;', vert: 'vT=aT;' + balanco('.24', '9.', '.75'), trans: .8 }),
};
export const CORES = { galho: [0xd9a55a, 0x8f6fd0, 0x5a8fd8, 0xe0738a, 0xc9bb6a], mesa: [0xb98a56, 0x7d9a62, 0xa77fae, 0xc9a06a], cerebro: [0xa89a58, 0xc09a68, 0x8a9a7c, 0xb58478], leque: [0xd0344e, 0x9a3fb0, 0xe8842c, 0xe0b030], esponja: [0xd8a81e, 0x9a4fc0, 0xe06a2a, 0xc84a7a], folhas: [0xb86f4a, 0x6f9a5a, 0xc98fae, 0x9a86c0], anemona: [0xb0a878, 0xc79a86], capim: [0x5a8f34, 0x7da03c], craca: [0xc9bfa8, 0xa89c88, 0xb8a090, 0x8f8878], kelp: [0x8a7a24] };
function pedra(v, det) { // mesma forma usada nas colisões
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, esc = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; const k = v < NVAR ? formaPedra(v + 1, x, y, z) : formaToca(x, y, z); p.setXYZ(i, x * k, y * k * ACHATA, z * k); }
  const o = liso(g), q = o.attributes.position, a = o.attributes.aT; for (let i = 0; i < q.count; i++) { let x = q.getX(i), y = q.getY(i) / ACHATA, z = q.getZ(i); const l = Math.hypot(x, y, z); a.setX(i, v < NVAR ? 0 : fenda(x / l, y / l, z / l)); } return o;
}
const matPedra = () => molhar(new THREE.MeshStandardMaterial({ roughness: .92 }), { ...VT, vert: 'vT=aT;', cor: 'diffuseColor.rgb=corPedra(vMundo,nw,tw)*(1.-.94*smoothstep(.15,.85,vT));', normal: `\n#ifdef LEVE\nnw=triN(tRochaN,vMundo*.27,nw,tw,1.15);\n#else\nnw=triN(tRochaN,vMundo*.95+.3,triN(tRochaN,vMundo*.27,nw,tw,1.15),tw,.55);\n#endif\n` });
// versão com menos triângulos para ver de longe: junta os pontos vizinhos numa grade
export function simples(g, meta = .3) {
  const p = g.attributes.position, a = g.attributes.aT, I = g.index ? g.index.array : Uint32Array.from({ length: p.count }, (_, i) => i), n0 = I.length / 3; let melhor = g;
  for (let c = .02; c < .16; c *= 1.22) {
    const m = new Map(), id = new Uint32Array(p.count), S = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x / c) + ',' + Math.round(y / c) + ',' + Math.round(z / c); let j = m.get(k); if (j === undefined) { j = S.length; m.set(k, j); S.push([0, 0, 0, 0, 0]); } const s = S[j]; s[0] += x; s[1] += y; s[2] += z; s[3] += a ? a.getX(i) : 0; s[4]++; id[i] = j; }
    const T = [], ja = new Set(); for (let i = 0; i < I.length; i += 3) { const u = id[I[i]], v = id[I[i + 1]], w = id[I[i + 2]]; if (u === v || v === w || u === w) continue; const k = [u, v, w].sort((x, y) => x - y).join(); if (ja.has(k)) continue; ja.add(k); T.push(u, v, w); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(S.flatMap((s) => [s[0] / s[4], s[1] / s[4], s[2] / s[4]]), 3)); if (a) o.setAttribute('aT', new THREE.Float32BufferAttribute(S.map((s) => s[3] / s[4]), 1)); o.setIndex(T); melhor = o; if (T.length / 3 <= n0 * meta) break;
  }
  if (melhor !== g) melhor.computeVertexNormals(); return melhor;
}
// só desenha o que está perto: a cada poucos metros refaz as listas de instâncias
const PERTO = 7.5;
export class Recife {
  constructor(cena, mundo) {
    this.m = mundo; this.cena = cena; this.gr = {}; this.ult = new V3(1e9, 0, 0); this.alc = 1; this.perto = 1; this.yaw = 0; const c = new THREE.Color(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), Y = new V3(0, 1, 0), n = new V3(), p = new V3(), s = new V3(), m = new THREE.Matrix4();
    const grupo = (k, geo, mat, l, raio, sombra, min = 0) => { const o = new THREE.InstancedMesh(geo, mat, Math.min(l.length, 700)); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = sombra; o.count = 0; cena.add(o); const mt = new Float32Array(l.length * 16), cs = new Float32Array(l.length * 3), xz = new Float32Array(l.length * 2), lim = new Float32Array(l.length); l.forEach((d, i) => { lim[i] = k[0] === 'p' || k[0] === '*' ? 1 : Math.min(1, .28 + d.e * .85) ** 2; m.compose(p.set(d.x, d.y, d.z), q.copy(d.q), s.copy(d.s)); m.toArray(mt, i * 16); cs.set(d.cor, i * 3); xz.set([d.x, d.z], i * 2); if (d.navio) (this.presos ||= []).push([xz, i * 2, d.x]); }); o.setColorAt(0, c); this.gr[k] = { o, mt, cs, xz, lim, raio, min, sempre: k[0] === 'p' ? 110 : 9, n: l.length }; };
    const r = rng(9), porF = {}; for (const d of mundo.deco) { const v = d.f === 'kelp' ? r() * 2 | 0 : r() * 3 | 0; if (d.n) { n.set(...d.n); if (['leque', 'esponja', 'capim', 'mesa'].includes(d.f) && d.n[1] > 0) n.lerp(Y, .5).normalize(); } else n.set(d.nx, 1, d.nz).normalize().lerp(Y, ['leque', 'esponja', 'capim', 'mesa'].includes(d.f) ? .8 : .45).normalize(); q.setFromUnitVectors(Y, n); q2.setFromAxisAngle(Y, d.g); d.q = q.clone().multiply(q2); d.s = new V3(d.e, d.e * (d.a || 1), d.e); const l = CORES[d.f]; c.set(l[Math.min(l.length - 1, d.c * l.length | 0)]); c.offsetHSL((r() - .5) * .04, 0, (r() - .5) * .10); if (d.l) c.multiplyScalar(d.l); d.cor = [c.r, c.g, c.b]; (porF[d.f + '|' + v] ||= []).push(d); }
    const mats = {}; for (const k in porF) { const [f, v] = k.split('|'); const geo = FORMAS[f](+v + 1), mt = mats[f] ||= MATS[f](), R = f === 'kelp' ? 46 : f === 'capim' ? 24 : f === 'craca' ? 19 : 32; if (f === 'capim') grupo(k, geo, mt, porF[k], R, false); else if (f === 'kelp') { grupo('*' + k, geo, mt, porF[k], PERTO, false); grupo(k, FORMAS.kelp(+v + 1, 9, true), mt, porF[k], R, false, PERTO); } else { grupo('*' + k, geo, mt, porF[k], PERTO, f === 'mesa'); grupo(k, simples(geo), mt, porF[k], R, false, PERTO); } }
    const mp = matPedra(), pv = {}; for (const d of mundo.pedras) { d.q = new THREE.Quaternion().setFromAxisAngle(Y, d.g); d.s = new V3(d.e, d.e, d.e); d.cor = [1, 1, 1]; (pv[d.v] ||= []).push(d); } for (const v in pv) { const t = +v === NVAR; grupo('p' + v, pedra(+v, t ? 22 : 12), mp, pv[v], t ? 26 : 17, true); grupo('pl' + v, pedra(+v, t ? 9 : 5), mp, pv[v], 58, t, t ? 26 : 17); }
  }
  // os corais do naufrágio somem quando o navio é consertado
  comNavio(v) { for (const [a, i, x] of this.presos || []) a[i] = v ? x : 1e7; this.ult.set(1e9, 0, 0); }
  // cam: posição da câmera; yaw: para onde olha; meia: meia abertura horizontal
  atualizar(p, forca, cam = p, yaw = 0, meia = 9) {
    let dy = yaw - this.yaw; dy -= Math.round(dy / 6.28318) * 6.28318; if (!forca && Math.hypot(p.x - this.ult.x, p.z - this.ult.z) < 2.5 && Math.abs(dy) < .16) return; this.ult.copy(p); this.yaw = yaw;
    const sx = Math.sin(yaw), sz = Math.cos(yaw), lim = Math.cos(Math.min(3.14, meia + .34)), ox = cam.x - sx * 3, oz = cam.z - sz * 3;
    for (const k in this.gr) { const g = this.gr[k], R = (g.raio * (k[0] === 'p' ? 1 : k[0] === '*' ? this.perto : this.alc)) ** 2, r0 = (g.min === PERTO ? g.min * this.perto : g.min) ** 2, M4 = g.o.instanceMatrix, C = g.o.instanceColor, max = M4.count, xz = g.xz; let n = 0; for (let i = 0; i < g.n && n < max; i++) { const a = xz[i * 2] - p.x, b = xz[i * 2 + 1] - p.z, q = a * a + b * b; if (q > R * g.lim[i] || q < r0) continue; if (q > g.sempre) { const u = xz[i * 2] - ox, v = xz[i * 2 + 1] - oz; if (u * sx + v * sz < lim * Math.sqrt(u * u + v * v)) continue; } for (let j = 0; j < 16; j++) M4.array[n * 16 + j] = g.mt[i * 16 + j]; C.array[n * 3] = g.cs[i * 3]; C.array[n * 3 + 1] = g.cs[i * 3 + 1]; C.array[n * 3 + 2] = g.cs[i * 3 + 2]; n++; } g.o.count = n; g.o.visible = n > 0; M4.clearUpdateRanges(); M4.addUpdateRange(0, n * 16); M4.needsUpdate = true; C.clearUpdateRanges(); C.addUpdateRange(0, n * 3); C.needsUpdate = true; }
  }
}
export class Chao { // malha de areia que acompanha o jogador, mais fina perto dele
  constructor(cena, mundo) {
    this.m = mundo; const n = this.n = 110, g = new THREE.PlaneGeometry(1, 1, n, n); g.rotateX(-Math.PI / 2); this.b = new Float32Array((n + 1) * (n + 1) * 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = (v) => { const u = v * 2; return (Math.sign(u) * (.32 * Math.abs(u) + .68 * Math.abs(u) ** 2.6)) * 75; }; this.b[i * 2] = f(p.getX(i)); this.b[i * 2 + 1] = f(p.getZ(i)); }
    this.o = new THREE.Mesh(g, molhar(new THREE.MeshStandardMaterial({ roughness: .95 }), { cor: 'vec3 a=corAreia(vMundo);float s=smoothstep(.80,.62,nw.y);if(s>.01)a=mix(a,corPedra(vMundo,nw,tw),s);diffuseColor.rgb=a;', normal: 'vec2 t=texture2D(tAreiaN,vMundo.xz*.23).xy*2.-1.;nw=normalize(nw+vec3(t.x,0.,t.y)*.9);' })); this.o.frustumCulled = false; this.o.receiveShadow = true; this.o.renderOrder = 1; cena.add(this.o); this.x = 1e9;
  }
  atualizar(p) { const x = Math.round(p.x / 2) * 2, z = Math.round(p.z / 2) * 2; if (x === this.x && z === this.z) return; this.x = x; this.z = z; const g = this.o.geometry, P = g.attributes.position, N = g.attributes.normal, m = this.m; for (let i = 0; i < P.count; i++) { const a = x + this.b[i * 2], b = z + this.b[i * 2 + 1], h = m.alt(a, b); P.setXYZ(i, a, h, b); const u = m.alt(a + 1, b) - m.alt(a - 1, b), v = m.alt(a, b + 1) - m.alt(a, b - 1), l = Math.hypot(u, 2, v); N.setXYZ(i, -u / l, 2 / l, -v / l); } P.needsUpdate = N.needsUpdate = true; }
}
