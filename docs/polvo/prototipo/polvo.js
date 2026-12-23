// O polvo: um corpo único esculpido por campo de distância (sem emendas entre braço e corpo)
// e 8 braços que se dobram por curvatura, como os de verdade.
import * as THREE from 'three';
import { molhar } from './agua.js';
import { rng, passo, mix } from './ruido.js';

const R0 = .16, LB = 1.7, RA = .1; export const LR = 3.1; const CEL = .024, M = 90;
const D = Array.from({ length: 8 }, (_, i) => { const a = (i + .5) * Math.PI / 4; return [Math.sin(a), Math.cos(a)]; }); // z+ = frente
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const elip = (x, y, z, a, b, c) => { const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / a / a, y / b / b, z / c / c); return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
export const OLHO = [.165, .375, .10];
function sdf(x, y, z) {
  let d = 9;
  const rho = Math.hypot(x, z);
  if (y < .5) {
    for (let i = 0; i < 8; i++) { const [a, b] = D[i]; let s = x * a + z * b; if (s < -.12) continue; const sc = Math.min(LB + R0, Math.max(0, s)); d = smin(d, Math.hypot(x - a * sc, y, z - b * sc) - RA, .055); }
    // membrana entre os braços
    const an = Math.atan2(x, z), sc = Math.abs(Math.cos(an * 4)), R = .56 + .18 * (1 - sc);
    const e = Math.max(rho - R, Math.abs(y + .015) - .012 - .05 * (1 - passo(.1, .6, rho))); d = smin(d, e, .11);
  }
  d = smin(d, elip(x, y - .20, z - .02, .225, .29, .22), .20);
  // manto (o "cabeção"), caído para trás
  const c = Math.cos(.80), s = Math.sin(.80), my = y - .73, mz = z + .40, yy = my * c - mz * s, zz = my * s + mz * c, lar = .345 + .07 * passo(-.4, .3, yy);
  d = smin(d, elip(x, yy, zz + .06 * yy * yy, lar, .53, lar * .88), .26);
  for (const q of [1, -1]) {
    d = smin(d, Math.hypot(x - q * OLHO[0], y - OLHO[1], z - OLHO[2]) - .112, .10);
    d = smin(d, elip(x - q * .185, y - .487, z - .085, .055, .04, .085), .06); // sobrancelha
  }
  // sifão
  { const ax = x - .2, ay = y - .2, az = z + .13; const t = Math.min(1, Math.max(0, (ax * .8 - az * .5) / .12)); d = smin(d, Math.hypot(ax - .8 * t * .13, ay, az + .5 * t * .13) - .05, .06); }
  return d;
}
function superficieNets() {
  const mn = [-1.99, -.18, -1.99], n = [Math.ceil(3.98 / CEL), Math.ceil(1.50 / CEL), Math.ceil(3.98 / CEL)];
  const [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = mn[0] + i * CEL, y = mn[1] + j * CEL, z = mn[2] + k * CEL;
    F[id(i, j, k)] = (y > .24 && Math.hypot(x, z) > 1.05) ? 1 : sdf(x, y, z);
  }
  const V = [], I = [], m = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, sx = 0, sy = 0, sz = 0; const g = []; for (let q = 0; q < 8; q++) g.push(F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
    let neg = 0; for (const v of g) if (v < 0) neg++; if (!neg || neg === 8) continue;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) { if (a & b) continue; const u = g[a], w = g[a | b]; if ((u < 0) === (w < 0)) continue; const t = u / (u - w); c++; sx += (a & 1) + (b === 1 ? t : 0); sy += (a >> 1 & 1) + (b === 2 ? t : 0); sz += (a >> 2) + (b === 4 ? t : 0); }
    let p = [mn[0] + (i + sx / c) * CEL, mn[1] + (j + sy / c) * CEL, mn[2] + (k + sz / c) * CEL];
    for (let it = 0; it < 2; it++) { const e = .004, f = sdf(...p), gx = sdf(p[0] + e, p[1], p[2]) - f, gy = sdf(p[0], p[1] + e, p[2]) - f, gz = sdf(p[0], p[1], p[2] + e) - f, l = gx * gx + gy * gy + gz * gz; if (l > 1e-9) { const w = Math.max(-CEL, Math.min(CEL, f * e / l * .8 / Math.sqrt(1))) ; const L = Math.sqrt(l); p = [p[0] - gx / L * Math.max(-.02, Math.min(.02, f)), p[1] - gy / L * Math.max(-.02, Math.min(.02, f)), p[2] - gz / L * Math.max(-.02, Math.min(.02, f))]; } }
    m[id(i, j, k)] = V.length / 3; V.push(...p);
  }
  const q = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const f = F[id(i, j, k)] < 0;
    if (f !== F[id(i + 1, j, k)] < 0) q(m[id(i, j - 1, k - 1)], m[id(i, j, k - 1)], m[id(i, j, k)], m[id(i, j - 1, k)], f);
    if (f !== F[id(i, j + 1, k)] < 0) q(m[id(i - 1, j, k - 1)], m[id(i - 1, j, k)], m[id(i, j, k)], m[id(i, j, k - 1)], f);
    if (f !== F[id(i, j, k + 1)] < 0) q(m[id(i - 1, j - 1, k)], m[id(i, j - 1, k)], m[id(i, j, k)], m[id(i - 1, j, k)], f);
  }
  return { V: new Float32Array(V), I };
}
const real = (s) => { const c = (LR - LB) / ((LB - .25) ** 2), q = Math.max(0, s - .25); return s + c * q * q; };
export const raio = (S) => { const u = Math.min(1, Math.max(0, S / LR)); return .1 * Math.pow(1 - u, .8) * (1 - .12 * u) + .0065; };

const COR = `
 vec3 q=vRest;float cor=vInfo.x; // 1 = lado de baixo
 float m1=fbm(q*3.2+3.),m2=fbm(q*8.5+8.),m3=vn(q*32.);vec2 cel=vor((q+.03*fbm(q*9.))*23.);
 vec3 esc=vec3(.10,.012,.010),med=vec3(.46,.085,.022),clr=vec3(.80,.36,.14);
 vec3 c=mix(esc,med,smoothstep(.26,.56,m1+.18*(m2-.5)));
 c=mix(c,clr,smoothstep(.52,.74,m2*.72+m1*.32)*.75);
 c*=mix(.62,1.18,smoothstep(.0,.35,cel.y-cel.x));       // rede escura entre as papilas
 c=mix(c,clr*1.05,smoothstep(.30,.08,cel.x)*.38);
 c*=.82+.36*m3;
 c=mix(c,vec3(.86,.56,.44)*(.8+.35*m2),smoothstep(.15,.85,cor)*.88);
 c=mix(c,esc,smoothstep(.62,.8,fbm(q*2.1+30.))*.5);
 diffuseColor.rgb=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(1.15,1.02,.95)+.08,palido);rug=.36+.22*m2;`;
const RELEVO = `vec2 v=vor((q+.03*fbm(q*9.))*23.);float d=1.-vInfo.x;h+=(.0075*smoothstep(.55,.0,v.x)+.007*fbm(q*30.)+.010*smoothstep(.55,.75,fbm(q*6.)))*(.25+.75*d)*(1.-.75*vInfo.y);`;

let BASE = null;
export class Polvo {
  constructor() {
    if (!BASE) BASE = superficieNets();
    const { V, I } = BASE, n = V.length / 3; this.n = n;
    this.w = new Float32Array(n * 3); this.arm = new Uint8Array(n * 2); this.loc = new Float32Array(n * 6);
    const rest = new Float32Array(n * 3), info = new Float32Array(n * 2);
    for (let v = 0; v < n; v++) {
      const x = V[v * 3], y = V[v * 3 + 1], z = V[v * 3 + 2], rho = Math.hypot(x, z);
      const ds = D.map(([a, b], i) => [Math.abs(x * b - z * a) + (x * a + z * b < 0 ? 9 : 0), i]).sort((p, q) => p[0] - q[0]);
      const t = (ds[1][0] - ds[0][0]) / (ds[1][0] + ds[0][0] + 1e-6), wa = .5 + .5 * passo(0, .38, t);
      const mole = passo(.10, .34, rho) * (1 - passo(.10, .24, y));
      this.w[v * 3] = 1 - mole; this.w[v * 3 + 1] = mole * wa; this.w[v * 3 + 2] = mole * (1 - wa);
      for (let j = 0; j < 2; j++) { const i = ds[j][1], [a, b] = D[i], s = x * a + z * b - R0; this.arm[v * 2 + j] = i; this.loc[v * 6 + j * 3] = real(s); this.loc[v * 6 + j * 3 + 1] = x * b - z * a; this.loc[v * 6 + j * 3 + 2] = y; }
      const i = ds[0][1], [a, b] = D[i], S = Math.max(0, this.loc[v * 6]), k = mix(1, raio(S) / RA, passo(.1, .5, S)), lx = this.loc[v * 6 + 1];
      const rr = R0 + this.loc[v * 6]; const f = passo(.2, .5, rho);
      rest[v * 3] = mix(x, a * rr + b * lx * k, f) + i * 0; rest[v * 3 + 1] = y * mix(1, k, f); rest[v * 3 + 2] = mix(z, b * rr - a * lx * k, f);
      info[v * 2] = passo(.0, -.07, 0) || (y < .24 ? 1 - passo(-.075, -.01, y) : 0); info[v * 2 + 1] = passo(.6, 2.6, S);
    }
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V), 3)); g.setAttribute('aRest', new THREE.BufferAttribute(rest, 3)); g.setAttribute('aInfo', new THREE.BufferAttribute(info, 2)); g.setIndex(I);
    this.palido = { value: 0 };
    const vc = { vertComum: 'attribute vec3 aRest;attribute vec2 aInfo;varying vec3 vRest;varying vec2 vInfo;', vert: 'vRest=aRest;vInfo=aInfo;', comum: 'varying vec3 vRest;varying vec2 vInfo;uniform float palido;', uniforms: { palido: this.palido } };
    const mat = molhar(new THREE.MeshPhysicalMaterial({ roughness: .5, clearcoat: .35, clearcoatRoughness: .28, sheen: .35, sheenColor: new THREE.Color(1, .5, .35), sheenRoughness: .5 }), { ...vc, cor: COR, relevo: RELEVO, q: 'vRest', causticas: .55, trans: .18 });
    this.g = new THREE.Group(); this.pele = new THREE.Mesh(g, mat); this.pele.castShadow = this.pele.receiveShadow = true; this.pele.frustumCulled = false; this.g.add(this.pele);
    this.#olhos(); this.#ventosas();
    this.fr = D.map(() => ({ P: new Float32Array(M * 3), T: new Float32Array(M * 3), N: new Float32Array(M * 3), B: new Float32Array(M * 3) }));
    this.corte = Array(8).fill(9); // comprimento do braço (menor = braço solto)
  }
  #olhos() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    // pólo do olho em u=.5,v=.5
    x.fillStyle = '#5a2e1c'; x.fillRect(0, 0, 512, 256);
    const cx = 256, cy = 128, gr = x.createRadialGradient(cx, cy, 6, cx, cy, 66); gr.addColorStop(0, '#fff0b0'); gr.addColorStop(.45, '#e8b040'); gr.addColorStop(.8, '#a85a18'); gr.addColorStop(1, '#3a180c');
    x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, 66, 0, 7); x.fill();
    const r = rng(4); for (let i = 0; i < 420; i++) { const a = r() * 6.283, l = 18 + r() * 20; x.strokeStyle = r() < .5 ? 'rgba(90,40,10,.28)' : 'rgba(255,235,150,.25)'; x.beginPath(); x.moveTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); x.lineTo(cx + Math.cos(a) * (l + 22), cy + Math.sin(a) * (l + 22)); x.stroke(); }
    x.fillStyle = '#050203'; x.beginPath(); x.ellipse(cx, cy, 43, 14, 0, 0, 7); x.fill(); x.fillRect(cx - 38, cy - 12, 76, 21);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const g = new THREE.SphereGeometry(.086, 48, 32); g.rotateY(-Math.PI / 2); // u=.5 -> +z? ajustado para +z
    const m = molhar(new THREE.MeshPhysicalMaterial({ map: t, roughness: .12, clearcoat: 1, clearcoatRoughness: .03 }), { causticas: .3, final: 'gl_FragColor.rgb+=diffuseColor.rgb*.10;' });
    this.olhos = [1, -1].map((q) => { const e = new THREE.Mesh(g, m); e.position.set(q * (OLHO[0] + .034), OLHO[1] + .002, OLHO[2] + .018); e.rotation.set(0, q * 1.08, 0); e.rotation.order = 'YXZ'; e.rotation.x = -.08; this.g.add(e); return e; });
  }
  #ventosas() {
    const p = [[.0, -.10], [.42, -.10], [.62, .10], [.70, .34], [.86, .42], [1, .30], [1.0, 0], [.82, -.5]].map(([a, b]) => new THREE.Vector2(a, b));
    const g = new THREE.LatheGeometry(p, 14); // boca para +y
    this.vs = []; for (let i = 0; i < 8; i++) { let S = .02, j = 0; while (S < LR * .985) { const r = raio(S) * (S < .3 ? .8 : 1); this.vs.push([i, S, j++ % 2 ? 1 : -1, r]); S += r * .46; } }
    this.vm = new THREE.InstancedMesh(g, molhar(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6, side: THREE.DoubleSide }), {
      cor: 'float r=length(vObj.xz);diffuseColor.rgb=mix(vec3(.42,.14,.12),vec3(.72,.34,.20),smoothstep(.45,.85,r));', causticas: .4, trans: .2 }), this.vs.length);
    this.vm.frustumCulled = false; this.vm.castShadow = this.vm.receiveShadow = true; this.g.add(this.vm);
  }
  // braço por ângulos: rumo(S) e subida(S) em radianos
  bracoAng(i, rumo, sub, esc = 1) {
    const f = this.fr[i], h0 = Math.atan2(D[i][0], D[i][1]), dS = LR / (M - 1); let x = D[i][0] * R0, y = 0, z = D[i][1] * R0;
    for (let k = 0; k < M; k++) {
      const S = k * dS, h = h0 + rumo(S), p = sub(S), ch = Math.cos(h), sh = Math.sin(h), cp = Math.cos(p), sp = Math.sin(p), o = k * 3;
      f.T.set([sh * cp, sp, ch * cp], o); f.N.set([ch, 0, -sh], o); f.B.set([-sh * sp, cp, -ch * sp], o); f.P.set([x, y, z], o);
      x += sh * cp * dS * esc; y += sp * dS * esc; z += ch * cp * dS * esc;
    }
  }
  // braço por caminho: função S -> Vector3 (já por comprimento); as ventosas seguem por transporte paralelo
  bracoCaminho(i, C, torcer = () => 0) {
    const f = this.fr[i], dS = LR / (M - 1), pts = []; for (let k = 0; k < M; k++) pts.push(C(k * dS));
    let N = new THREE.Vector3(D[i][1], 0, -D[i][0]); const T = new THREE.Vector3(), B = new THREE.Vector3(), n2 = new THREE.Vector3(), b2 = new THREE.Vector3();
    for (let k = 0; k < M; k++) {
      T.subVectors(pts[Math.min(M - 1, k + 1)], pts[Math.max(0, k - 1)]).normalize(); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
      const a = torcer(k * dS), c = Math.cos(a), s = Math.sin(a); n2.copy(N).multiplyScalar(c).addScaledVector(B, s); b2.copy(B).multiplyScalar(c).addScaledVector(N, -s);
      f.P.set(pts[k].toArray(), k * 3); f.T.set(T.toArray(), k * 3); f.N.set(n2.toArray(), k * 3); f.B.set(b2.toArray(), k * 3);
    }
  }
  soltar(i, S0) { // deixa só o pedaço de fora do braço i
    this.so = [i, S0]; const g = this.geo, I = BASE.I, J = []; const ok = (v) => this.arm[v * 2] === i && this.loc[v * 6] > S0 && this.w[v * 3] < .5; for (let k = 0; k < I.length; k += 3) if (ok(I[k]) && ok(I[k + 1]) && ok(I[k + 2])) J.push(I[k], I[k + 1], I[k + 2]); g.setIndex(J); this.pele.material.side = THREE.DoubleSide; this.olhos.forEach((o) => { o.visible = false; }); this.corteIni = S0; this.atualizar();
  }
  atualizar({ sopro = 0 } = {}) {
    const V = BASE.V, pos = this.geo.attributes.position.array, dS = LR / (M - 1), o = [0, 0, 0];
    const am = (f, S, lx, ly, out) => {
      const kk = Math.min(M - 1.001, Math.max(0, S / dS)), a = Math.floor(kk), t = kk - a, ex = S < 0 ? S : 0;
      for (let c = 0; c < 3; c++) { const p = f.P[a * 3 + c] * (1 - t) + f.P[a * 3 + 3 + c] * t, T = f.T[a * 3 + c] * (1 - t) + f.T[a * 3 + 3 + c] * t, N = f.N[a * 3 + c] * (1 - t) + f.N[a * 3 + 3 + c] * t, B = f.B[a * 3 + c] * (1 - t) + f.B[a * 3 + 3 + c] * t; out[c] = p + T * ex + N * lx + B * ly; }
    };
    for (let v = 0; v < this.n; v++) {
      const x = V[v * 3], y = V[v * 3 + 1], z = V[v * 3 + 2], w0 = this.w[v * 3]; const inc = 1 + sopro * passo(.45, .9, y);
      let X = x * inc * w0, Y = (y > .6 ? .6 + (y - .6) * inc : y) * w0, Z = z * inc * w0;
      for (let j = 0; j < 2; j++) {
        const w = this.w[v * 3 + 1 + j]; if (w < 1e-4) continue; const i = this.arm[v * 2 + j]; let S = this.loc[v * 6 + j * 3]; const lim = this.corte[i];
        let k = mix(1, raio(Math.max(0, S)) / RA, passo(.1, .5, S)); if (S > lim) { k *= Math.max(0, 1 - (S - lim) / .12); S = lim + Math.min(.05, (S - lim) * .4); if (k < .02) S = lim; }
        am(this.fr[i], S, this.loc[v * 6 + j * 3 + 1] * k, this.loc[v * 6 + j * 3 + 2] * k, o); X += o[0] * w; Y += o[1] * w; Z += o[2] * w;
      }
      pos[v * 3] = X; pos[v * 3 + 1] = Y; pos[v * 3 + 2] = Z;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
    const m = new THREE.Matrix4(), ex = new THREE.Vector3(), ey = new THREE.Vector3(), ez = new THREE.Vector3();
    this.vs.forEach(([i, S, l, r], q) => {
      const f = this.fr[i], a = Math.min(M - 2, Math.floor(S / dS)), t = S / dS - a, g = (A, e) => e.set(...[0, 1, 2].map((c) => A[a * 3 + c] * (1 - t) + A[a * 3 + 3 + c] * t));
      g(f.T, ez); g(f.N, ex); g(f.B, ey); const an = l * .52, R = raio(S) * mix(.99, .94, passo(0, .5, S)); am(f, S, Math.sin(an) * R, -Math.cos(an) * R, o);
      const up = ey.clone().multiplyScalar(-Math.cos(an)).addScaledVector(ex, Math.sin(an)).normalize(), xx = new THREE.Vector3().crossVectors(up, ez).normalize(); ez.crossVectors(xx, up);
      const s = S > this.corte[i] - .03 || (this.so && (i !== this.so[0] || S < this.so[1])) ? 1e-5 : r * .43; m.makeBasis(xx.multiplyScalar(s), up.multiplyScalar(s), ez.multiplyScalar(s)); m.setPosition(...o); this.vm.setMatrixAt(q, m);
    });
    this.vm.instanceMatrix.needsUpdate = true;
  }
}
const enrola = (S, a, ini, e = .16) => S < ini ? 0 : a * Math.log((LR - ini + e) / (LR - S + e));
export { enrola, D };
// Poses -------------------------------------------------------------
export function poseAndando(p, sem = 1, chao = -.2, pul = [], t = 0) { // braços espalhados sobre a pedra
  const r = rng(sem);
  for (let i = 0; i < 8; i++) {
    const a = (r() - .5) * .5, fr = 1.6 + r() * .9, am = .35 + r() * .35, fa = r() * 6.28 + t * .8, cs = r() < .5 ? -1 : 1, cu = 1.5 + r() * 2.2, ini = LR * (.52 + r() * .2), cima = r() < .4 ? 1.4 : .25;
    if (pul.includes(i)) continue;
    p.bracoAng(i, (S) => a * passo(0, .8, S) + am * Math.sin(S * fr + fa) * passo(.1, 1.1, S) + cs * enrola(S, cu, ini),
      (S) => -.75 * Math.exp(-(((S - .28) / .22) ** 2)) * Math.min(1, -chao / .2) + .03 * Math.sin(S * 5 + fa) + cima * enrola(S, .55, LR * .7));
  }
}
export function poseNadando(p, sem = 1, abre = .35, pul = [], t = 0) { // jato: braços juntos atrás
  const r = rng(sem);
  for (let i = 0; i < 8; i++) {
    const fa = r() * 6.28, c = 1.2 + r() * 1.5, d = (r() - .5) * .5, ini = LR * (.55 + r() * .2); if (pul.includes(i)) continue;
    p.bracoAng(i, (S) => d * passo(.3, 1.2, S) + .25 * Math.sin(S * 1.8 + fa) * passo(.4, 1.5, S), (S) => -(Math.PI / 2 - abre) * passo(-.05, .55, S) + .22 * Math.sin(S * 2.3 - t * 2 + fa) * passo(.3, 1.2, S) + enrola(S, c, ini));
  }
}
// Captura: 'ext' 0..1 desenrola o braço pela curva até o alvo; 'enl' enrola a ponta no peixe.
export function bracoCaptura(p, i, alvo, { ext = 1, enl = 0, arco = .55, raioPeixe = .16, cotovelo = 0 } = {}) {
  const h = new THREE.Vector3(D[i][0], 0, D[i][1]), P0 = h.clone().multiplyScalar(R0), d = P0.distanceTo(alvo);
  const lado = new THREE.Vector3(h.z, 0, -h.x);
  const P1 = P0.clone().addScaledVector(h, .30 + d * .28).add(new THREE.Vector3(0, -.05 + cotovelo, 0)).addScaledVector(h, cotovelo * .9), P2 = alvo.clone().addScaledVector(h, -d * .18).add(new THREE.Vector3(0, arco * d * .75 + cotovelo * 1.1, 0)).addScaledVector(h, cotovelo * .9).addScaledVector(lado, .12 * d);
  const cv = new THREE.CubicBezierCurve3(P0, P1, P2, alvo.clone()); cv.arcLengthDivisions = 300; const Lc = cv.getLength();
  const Ltot = Math.max(LR, Lc + .85), est = Ltot / LR, corre = Math.max(.12, Lc * ext); // o braço estica um pouco se precisar
  const base = cv.getPointAt(Math.min(1, corre / Lc)), T = cv.getTangentAt(Math.min(1, corre / Lc)), up = new THREE.Vector3(0, 1, 0); const eixo = new THREE.Vector3().crossVectors(T, up).normalize(); up.crossVectors(eixo, T);
  const resto = Ltot - corre, pts = [base.clone()], q = 120, ds = resto / q; let a = 0, P = base.clone();
  for (let k = 0; k < q; k++) {
    const s = k * ds, falta = resto - s; const kLivre = 1.25 / (falta + .10) * (1 - ext * .55), rr = raio(LR * (corre + s) / Ltot) + raioPeixe;
    const kap = mix(kLivre, s < .10 ? .6 : 1 / rr, enl); a += kap * ds;
    P = P.clone().addScaledVector(T, Math.cos(a) * ds).addScaledVector(up, -Math.sin(a) * ds).addScaledVector(eixo, enl * ds * .32); pts.push(P.clone());
  }
  p.bracoCaminho(i, (S) => { const s = S * est; if (s <= corre) return cv.getPointAt(Math.min(1, s / Lc)); const x = Math.min(q - .001, (s - corre) / ds), k = Math.floor(x); return pts[k].clone().lerp(pts[k + 1], x - k); });
  // centro do laço, onde o peixe fica preso
  const c = base.clone().addScaledVector(T, .12).addScaledVector(up, -(raioPeixe + raio(LR * corre / Ltot))).addScaledVector(eixo, .10); return { centro: c, eixo, T, up };
}
