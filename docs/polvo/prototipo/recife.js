// Recife: pedras, corais e plantas, todos gerados por código e repetidos com variação (instâncias).
import * as THREE from 'three';
import { mergeGeometries } from './addons/utils/BufferGeometryUtils.js';
import { molhar } from './agua.js';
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
    const r = rng(s), l = []; const f = (p, d, c, R, nv, t) => { const pts = [p]; let q = p.clone(), e = d.clone(); const n = 4; for (let i = 0; i < n; i++) { e.add(new V3(r() - .5, r() * .35, r() - .5).multiplyScalar(.45)).normalize(); q = q.clone().addScaledVector(e, c / n); pts.push(q); } l.push(tubo(pts, R, R * .74, 7, t, t + .25, true)); if (nv) for (let k = 0, m = 2 + (r() < .55 ? 1 : 0); k < m; k++) { const a = r() * 6.28; f(pts[2 + (r() * 3 | 0)] || q, e.clone().add(new V3(Math.cos(a), .25, Math.sin(a)).multiplyScalar(.85)).normalize(), c * (.68 + r() * .25), R * .74, nv - 1, t + .25); } };
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28 + r(); f(new V3(Math.cos(a) * .08, -.05, Math.sin(a) * .08), new V3(Math.cos(a) * .8, .8, Math.sin(a) * .8).normalize(), .34, .042, 3, 0); } return juntar(l);
  },
  mesa(s = 1) { // coral mesa
    const r = rng(s), g = new THREE.CylinderGeometry(1, .94, .07, 96, 1, false), l = []; const top = new THREE.RingGeometry(.001, 1, 96, 26); top.rotateX(-Math.PI / 2); const bot = top.clone();
    const bo = (a) => 1 + .16 * vnoise(Math.cos(a) * 1.7 + s, Math.sin(a) * 1.7, 3) + .09 * vnoise(Math.cos(a) * 6 + s, Math.sin(a) * 6, 1);
    for (const [q, off] of [[top, .035], [bot, -.035]]) { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), R = Math.hypot(x, z), a = Math.atan2(z, x), b = bo(a); p.setXYZ(i, x * b, .62 + .16 * R * R + .05 * vnoise(x * 3 + s, z * 3, 0) + off * (1 - R ** 8) * (off < 0 ? 2.4 - R * 1.4 : 1), z * b); } if (off < 0) { const I = q.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } } q.computeVertexNormals(); l.push(comT(q, (x, y, z) => passo(.55, 1.05, Math.hypot(x, z)))); }
    const tr = tubo([new V3(0, -.1, 0), new V3(.03, .2, .02), new V3(0, .45, 0), new V3(0, .64, 0)], .16, .34, 12, 0, 0, false); l.push(tr);
    for (let i = 0; i < 520; i++) { const a = r() * 6.28, R = Math.sqrt(r()) * .98, b = bo(a), x = Math.cos(a) * R * b, z = Math.sin(a) * R * b, y = .64 + .16 * R * R + .05 * vnoise(x * 3 + s, z * 3, 0); const h = .05 + r() * .055; l.push(tubo([new V3(x, y - .02, z), new V3(x * (1 + .05 * R), y + h, z * (1 + .05 * R))], .019, .012, 5, .35, 1)); }
    return juntar(l);
  },
  cerebro(s = 1) { const g = new THREE.IcosahedronGeometry(1, 26); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .16 * fbm(x * 1.1 + s, y * 1.1, z * 1.1, 3); p.setXYZ(i, x * k, y * k * .78, z * k); } return liso(g); },
  leque(s = 1) { // gorgônia: leque em rede
    const r = rng(s), l = []; const f = (x, y, a, c, R, nv) => { const pts = [new V3(x, y, .06 * vnoise(x * 2, y * 2, s))]; for (let i = 0; i < 4; i++) { a += (r() - .5) * .30; x += Math.sin(a) * c / 4; y += Math.cos(a) * c / 4; pts.push(new V3(x, y, .12 * vnoise(x * 2, y * 2, s))); } l.push(tubo(pts, R, R * .8, 4, 1 - nv / 8, 1 - nv / 8 + .1)); if (nv > 0) { const ab = .26 + r() * .22; f(x, y, a - ab, c * (.84 + r() * .14), Math.max(.006, R * .74), nv - 1); f(x, y, a + ab, c * (.84 + r() * .14), Math.max(.006, R * .74), nv - 1); } };
    f(0, -.05, 0, .2, .034, 8); return juntar(l);
  },
  esponja(s = 1) { // esponjas-tubo
    const r = rng(s), l = [], n = 6 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const a = k / n * 6.28 + r(), h = .5 + r() * .8, R = .085 + r() * .05, e = .22 + r() * .22; const L = []; for (let i = 0; i <= 18; i++) { const t = i / 18; L.push(new THREE.Vector2(R * (.72 + .42 * t + .06 * Math.sin(t * 9 + k)), t * h)); } L.push(new THREE.Vector2(R * 1.10, h + .022), new THREE.Vector2(R * .92, h + .012), new THREE.Vector2(R * .78, h - .1), new THREE.Vector2(R * .6, h - .3));
      const g = new THREE.LatheGeometry(L, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const w = 1 + .12 * vnoise(x * 9 + k, y * 5, z * 9); p.setXYZ(i, x * w + Math.cos(a) * (.09 + e * y * y / h), y, z * w + Math.sin(a) * (.09 + e * y * y / h)); } g.computeVertexNormals(); const pv = g.attributes.position, at = new Float32Array(pv.count); for (let i = 0; i < pv.count; i++) at[i] = (i % 23) > 20 ? -1 : pv.getY(i) / 1.3; g.setAttribute('aT', new THREE.BufferAttribute(at, 1)); l.push(g); } return juntar(l);
  },
  folhas(s = 1) { // coral-repolho: lâminas onduladas
    const r = rng(s), l = []; for (let k = 0; k < 9; k++) { const g = new THREE.PlaneGeometry(1, 1, 36, 12), p = g.attributes.position, a0 = r() * 6.28, ab = 1.6 + r() * 1.2, h = .42 + r() * .3, r0 = .06 + k * .028, inc = .4 + k * .06, f = 5 + r() * 4; const at = []; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i) + .5, a = a0 + u * ab, bord = 1 - .5 * Math.abs(u * 2) ** 3; const R = r0 + v * inc * h * 1.5 + .07 * v * v * Math.sin(a * f + k); p.setXYZ(i, Math.cos(a) * R, v * h * bord + .025 * v * Math.sin(a * f * 1.7), Math.sin(a) * R); at.push(v); } g.computeVertexNormals(); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1)); l.push(g); } return juntar(l);
  },
  anemona(s = 1) { const r = rng(s), l = []; for (let k = 0; k < 230; k++) { const a = k * 2.39996, R = Math.sqrt(k / 230) * .42, inc = R * 2.0; const pts = [], c = .34 + r() * .14, fa = r() * 6.28; let p = new V3(Math.cos(a) * R, .10 - R * R * .4, Math.sin(a) * R), d = inc; const ax = a + (r() - .5) * .8; for (let i = 0; i < 7; i++) { pts.push(p); p = p.clone().add(new V3(Math.cos(ax) * Math.sin(d), Math.cos(d), Math.sin(ax) * Math.sin(d)).multiplyScalar(c / 6)); d += .16 * Math.sin(i * 1.1 + fa) + .05; } l.push(tubo(pts, .018, .013, 9, 0, 1)); } l.push(comT(new THREE.SphereGeometry(.42, 24, 12).scale(1, .32, 1), () => 0)); return juntar(l); },
  capim(s = 1, alt = .8) { const r = rng(s), l = []; for (let k = 0; k < 30; k++) { const a = r() * 6.28, R = Math.sqrt(r()) * .35, h = alt * (.5 + r() * .6), g = new THREE.PlaneGeometry(.024, 1, 1, 9), p = g.attributes.position, di = r() * 6.28, cu = .15 + r() * .35, at = []; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + .5, x = p.getX(i) * (1 - t * t * .8); p.setXYZ(i, Math.cos(a) * R + x * Math.cos(di) + Math.cos(.8) * cu * h * t * t, t * h, Math.sin(a) * R + x * Math.sin(di) + Math.sin(.8) * cu * h * t * t); at.push(t); } g.computeVertexNormals(); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1)); l.push(g); } return juntar(l); },
  kelp(s = 1, alt = 9) { const r = rng(s), l = []; for (let k = 0; k < 3; k++) { const pts = [], a = r() * 6.28; for (let i = 0; i <= 26; i++) { const t = i / 26; pts.push(new V3(Math.cos(a) * .2 + .5 * Math.sin(t * 4 + k) * t + t * t * 1.2, t * alt * (.8 + .1 * k), Math.sin(a) * .2 + .4 * Math.cos(t * 3 + k * 2) * t)); } l.push(tubo(pts, .035, .015, 5, 0, .5)); for (let i = 2; i < 26; i++) for (let q = 0; q < 2; q++) { const g = new THREE.PlaneGeometry(.17, .95, 2, 8), p = g.attributes.position, di = r() * 6.28, at = []; for (let v = 0; v < p.count; v++) { const t = p.getY(v) + .5, x = p.getX(v) * Math.sin(Math.PI * Math.min(1, t * .92 + .08)) ** .6; const L = t * .95; p.setXYZ(v, pts[i].x + Math.cos(di) * L * .8 - Math.sin(di) * x, pts[i].y + L * .55 - L * L * .5 + .04 * Math.sin(t * 9 + i), pts[i].z + Math.sin(di) * L * .8 + Math.cos(di) * x + .04 * Math.sin(t * 8)); at.push(.4 + .6 * t); } g.computeVertexNormals(); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1)); l.push(g); } } return juntar(l); },
};
function liso(g) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = new Map(), p = g.attributes.position, I = [], P = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join(); let j = m.get(k); if (j === undefined) { j = P.length / 3; P.push(p.getX(i), p.getY(i), p.getZ(i)); m.set(k, j); } I.push(j); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setIndex(I); o.computeVertexNormals(); return comT(o, () => .5); }
const VT = { vertComum: 'attribute float aT;varying float vT;', comum: 'varying float vT;' };
const balanco = (a) => `vec3 io=vec3(0.);
 #ifdef USE_INSTANCING
 io=instanceMatrix[3].xyz;
 #endif
 transformed.x+=${a}*aT*aT*sin(tempo*1.1+io.x*.6+io.z*.4+position.y*1.4);transformed.z+=${a}*.6*aT*aT*cos(tempo*.9+io.x*.5+position.y);`;
const M = (o, x) => molhar(new THREE.MeshStandardMaterial({ roughness: .8, ...o }), { ...VT, vert: 'vT=aT;', ...x });
export const MATS = {
  galho: () => M({}, { cor: 'diffuseColor.rgb*=.45+.55*vT;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.93,.86),smoothstep(.72,1.05,vT)*.8);diffuseColor.rgb*=.78+.45*vn(vObj*70.);', relevo: 'vec2 v=vor(q*62.);h+=.0035*smoothstep(.5,.1,v.x);', q: 'vObj' }),
  mesa: () => M({}, { cor: 'diffuseColor.rgb*=.50+.6*vT;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.9,.8),smoothstep(.8,1.05,vT)*.55);diffuseColor.rgb*=.75+.5*vn(vObj*38.);', relevo: 'h+=.006*vn(q*48.);', q: 'vObj' }),
  cerebro: () => M({}, { comum: VT.comum + 'float meandro(vec3 q){vec3 w=q+.20*vec3(fbm(q*3.1),fbm(q*3.1+7.),fbm(q*3.1+13.));float a=sin(dot(w,vec3(34.,9.,21.))+5.*fbm(w*4.)*2.6+3.*sin(w.y*13.+w.z*9.));return smoothstep(-.75,.75,a);}', cor: 'float m=meandro(vObj);diffuseColor.rgb*=mix(.50,1.08,m);diffuseColor.rgb*=.8+.4*fbm(vObj*4.);', relevo: 'h+=.030*meandro(q)+.004*vn(q*60.);', q: 'vObj' }),
  leque: () => M({ side: THREE.DoubleSide }, { cor: 'diffuseColor.rgb*=.7+.5*vT;', vert: 'vT=aT;transformed.z+=.07*position.y*sin(tempo+position.x*2.);', trans: .35 }),
  esponja: () => M({ side: THREE.DoubleSide }, { cor: 'if(vT<0.)diffuseColor.rgb*=.12;else diffuseColor.rgb*=.55+.75*vT;diffuseColor.rgb*=.72+.5*fbm(vObj*24.);', relevo: 'h+=.010*fbm(q*22.)+.004*smoothstep(.3,.1,vor(q*34.).x)*-1.;', q: 'vObj', trans: .12 }),
  folhas: () => M({ side: THREE.DoubleSide }, { cor: 'diffuseColor.rgb*=.4+.75*vT;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.92,.80),smoothstep(.93,1.,vT)*.7);diffuseColor.rgb*=.75+.5*vn(vObj*60.);', relevo: 'h+=.004*vn(q*70.)+.004*sin(vT*60.);', q: 'vObj', trans: .25 }),
  anemona: () => M({ roughness: .45 }, { cor: 'diffuseColor.rgb*=.45+.75*vT;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.62,.80),smoothstep(.90,1.05,vT));', vert: 'vT=aT;' + balanco('.05'), trans: .5 }),
  capim: () => M({ side: THREE.DoubleSide, roughness: .6 }, { cor: 'diffuseColor.rgb*=.45+.8*vT;', vert: 'vT=aT;' + balanco('.10'), trans: .6 }),
  kelp: () => M({ side: THREE.DoubleSide, roughness: .5 }, { cor: 'diffuseColor.rgb*=.6+.6*vT;diffuseColor.rgb*=.8+.4*vn(vObj*20.);', vert: 'vT=aT;' + balanco('.25'), trans: .8 }),
};
const PEDRA = {
  cor: `vec3 q=vMundo;float a=fbm(q*.55),b=fbm(q*2.3+4.),c=fbm(q*9.);float up=vNm.y;
   vec3 k=mix(vec3(.12,.10,.085),vec3(.40,.34,.27),b*.75+c*.45);
   k=mix(k,vec3(.44,.13,.22)*(.6+.8*c),smoothstep(.50,.60,fbm(q*1.5+20.))*.85);      // alga coralina rosa
   k=mix(k,vec3(.20,.24,.07)*(.6+.9*c),smoothstep(.44,.58,fbm(q*1.1+40.))*smoothstep(-.1,.6,up)*.85); // musgo
   k=mix(k,vec3(.62,.26,.07)*(.6+.8*c),smoothstep(.58,.64,fbm(q*2.1+60.))*smoothstep(.6,-.1,up)); // esponja incrustada
   k=mix(k,vec3(.30,.16,.36)*(.6+.8*c),smoothstep(.60,.66,fbm(q*1.8+80.)));
   k=mix(k,vec3(.70,.64,.52),smoothstep(.62,.95,up)*smoothstep(.46,.6,fbm(q*1.2+7.))*.6);
   k*=mix(.35,1.1,smoothstep(.22,.55,fbm(q*3.4)));diffuseColor.rgb=k;rug=.92;`,
  relevo: 'h+=.16*fbm(q*2.3)+.045*fbm(q*9.)+.012*vn(q*42.)-.03*smoothstep(.35,.1,vor(q*4.5).x);',
};
export function pedra(s = 1, achata = .75, det = 34) {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = .62 + .50 * crista(x * .9 + s * 7, y * .9, z * .9, 5) + .30 * fbm(x * 1.7 + s, y * 1.7, z * 1.7, 5); p.setXYZ(i, x * k, y * k * achata, z * k); } return liso(g);
}
export const matPedra = molhar(new THREE.MeshStandardMaterial({ roughness: .9 }), PEDRA);
export function chao(alt, tam = 90, seg = 260) {
  const g = new THREE.PlaneGeometry(tam, tam, seg, seg); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, alt(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const m = new THREE.Mesh(g, molhar(new THREE.MeshStandardMaterial({ roughness: .95 }), {
    cor: `vec3 q=vMundo;float s=fbm(q*1.6);vec3 a=mix(vec3(.40,.33,.23),vec3(.64,.55,.41),s*.6+.5*vn(q*26.));a*=.80+.4*vn(q*90.);a=mix(a,vec3(.28,.25,.16),smoothstep(.55,.72,fbm(q*.7+9.))*.55);a=mix(a,vec3(.92,.88,.80),step(.80,vn(q*17.))*.4);diffuseColor.rgb=a;`,
    relevo: 'float w=q.x*4.6+q.z*1.6+3.2*fbm(q*.6);h+=.035*pow(.5+.5*sin(w*1.7),1.5)+.010*fbm(q*9.)+.004*vn(q*60.);',
  })); m.receiveShadow = true; return m;
}
export const CORES = { galho: [0xd9a55a, 0x8f6fd0, 0x5a8fd8, 0xe0738a, 0xc9bb6a], mesa: [0xb98a56, 0x7d9a62, 0xa77fae, 0xc9a06a], cerebro: [0xa89a58, 0xc09a68, 0x8a9a7c, 0xb58478], leque: [0xd0344e, 0x9a3fb0, 0xe8842c, 0xe0b030], esponja: [0xd8a81e, 0x9a4fc0, 0xe06a2a, 0xc84a7a], folhas: [0xb86f4a, 0x6f9a5a, 0xc98fae, 0x9a86c0], anemona: [0xb0a878, 0xc79a86], capim: [0x5a8f34, 0x7da03c], kelp: [0x8a7a24] };
// espalha peças: lista de {f, p, n, e, cor}
export function plantar(cena, itens, sem = 5) {
  const r = rng(sem), gr = {}; for (const it of itens) (gr[it.f + '|' + (it.v ?? (r() * 3 | 0))] ||= []).push(it);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), Y = new V3(0, 1, 0), c = new THREE.Color();
  for (const k in gr) { const [f, v] = k.split('|'), im = new THREE.InstancedMesh(FORMAS[f](+v + 1), MATS[f](), gr[k].length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
    gr[k].forEach((it, i) => { const n = it.n ? it.n.clone().lerp(Y, it.reto ?? .55).normalize() : Y; q.setFromUnitVectors(Y, n); q2.setFromAxisAngle(Y, it.giro ?? r() * 6.28); q.multiply(q2); const e = it.e * (.85 + r() * .3); m.compose(it.p, q, new V3(e, e * (it.alto || 1), e)); im.setMatrixAt(i, m); c.set(it.cor ?? CORES[f][r() * CORES[f].length | 0]); c.offsetHSL((r() - .5) * .04, 0, (r() - .5) * .10); im.setColorAt(i, c); }); cena.add(im); }
}
const PEDRAS = {};
export function porPedra(cena, x, y, z, e, s = 1, achata = .8, giro = 0) { const k = s + '|' + achata, g = PEDRAS[k] ||= pedra(s, achata), m = new THREE.Mesh(g, matPedra); m.position.set(x, y, z); m.scale.setScalar(e); m.rotation.y = giro; m.castShadow = m.receiveShadow = true; m.updateMatrixWorld(); cena.add(m); return m; }
// sorteia pontos na superfície de cima das pedras
export function pontos(m, n, r, minY = .1) { const p = m.geometry.attributes.position, N = m.geometry.attributes.normal, o = []; let t = 0; const nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld); while (o.length < n && t++ < n * 40) { const i = r() * p.count | 0, v = new V3().fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); if (v.y < minY) continue; o.push({ p: new V3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).addScaledVector(v, -.03), n: v }); } return o; }
