// Gera os dados pesados uma vez só:  node polvo/gerar/gerar.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { fbm, vnoise, crista, passo, mix } from '../ruido.js';
const DIR = new URL('../dados/', import.meta.url); mkdirSync(DIR, { recursive: true });
// ---------- mapa (1 ponto por metro, 640 x 640) ----------
const LADO = 600; let RAIO = 107;
const rio = [[-14, -6], [-6, 16], [0, 34], [-6, 56], [6, 78], [2, 128]];
const noRio = (x, z) => { let b = 1e9, t = 0; for (let i = 0; i < rio.length - 1; i++) { const [ax, az] = rio[i], [cx, cz] = rio[i + 1], dx = cx - ax, dz = cz - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - ax - dx * u, z - az - dz * u); if (d < b) { b = d; t = i + u; } } return [b, t]; };
const altRio = (t) => t < 1.05 ? 37 - t * 2 : t < 1.32 ? mix(35, 11, passo(1.05, 1.32, t)) : t < 2.45 ? 11 - (t - 1.32) * 1.2 : t < 2.62 ? mix(9.6, 4, passo(2.45, 2.62, t)) : mix(4, -1.5, (t - 2.62) / 2.38);
const ATOIS = [[-215, 120, 26], [205, -170, 30], [-190, -200, 22], [225, 150, 20], [-60, 245, 17], [60, -250, 20]]; const BURACO = [118, 92, 19];
function altura(x, z) {
  const r = Math.hypot(x, z), c = x / (r || 1), s = z / (r || 1), R = RAIO * (1 + .34 * vnoise(c * 1.25 + 4, s * 1.25, 2.3) + .13 * vnoise(c * 3.6, s * 3.6, 8) + .035 * vnoise(x * .06, z * .06, 1)) - 26 * Math.exp(-(((x - 62) ** 2 + (z - 88) ** 2) / 900)); const d = R - r; let h;
  if (d > -2) {
    h = d * .085 + 7 * passo(9, 40, d) * (.65 + .8 * fbm(x * .02, z * .02, 4, 4));
    const pk = (a, b, H, w) => H * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (2 * w * w)); const m = pk(-12, -22, 64, 26) + pk(34, -34, 34, 19) + pk(-52, -8, 27, 20) + pk(16, 14, 9, 18);
    h += m * passo(4, 38, d) * (.55 + .75 * crista(x * .028, z * .028, 6, 5)) + passo(10, 40, d) * 2.2 * fbm(x * .09, z * .09, 2, 4);
    const [b, t] = noRio(x, z); if (b < 26) { const hr = altRio(t); h = mix(hr - 1.3 * passo(5, 1, b), h, passo(3, 12 + (t < 1.5 ? 6 : 4), b)); }
  } else {
    const e = -d * (1 + .16 * vnoise(x * .02, z * .02, 7)), pas = passo(.80, .95, vnoise(c * 2 + 9, s * 2, 3) * .5 + .5); const lag = -3.6 * passo(0, 22, e) - .9 * fbm(x * .05, z * .05, 3, 4);
    const cr = Math.exp(-(((e - 58) / 9) ** 2)) * 3.0 * (1 - pas); h = lag + cr - 12 * passo(64, 88, e) - 27 * passo(92, 170, e) + 3 * fbm(x * .03, z * .03, 9, 4) * passo(60, 90, e); h = Math.min(h, -d < 3 ? d * .085 : -.55);
    for (const [a, b2, w] of ATOIS) { const q = Math.hypot(x - a, z - b2) * (1 + .35 * vnoise(x * .04, z * .04, a)); h = Math.max(h, mix(-44, -2.6 - 3.2 * passo(w * .55, w * .15, q) - 1.4 * fbm(x * .1, z * .1, 2, 3), passo(w * 2.0, w * .75, q))); }
  }
  { const q = Math.hypot(x - BURACO[0], z - BURACO[1]) * (1 + .07 * vnoise(x * .1, z * .1)); h = mix(-46, h, passo(BURACO[2] - 2, BURACO[2] + 2.5, q)); }
  return h;
}
function porcentagemTerra(n = 300) { let k = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (altura((i + .5) / n * LADO - LADO / 2, (j + .5) / n * LADO - LADO / 2) > 0) k++; return k / n / n * 100; }
function calibrar() { let a = 70, b = 150; for (let i = 0; i < 9; i++) { RAIO = (a + b) / 2; porcentagemTerra(160) > 10 ? b = RAIO : a = RAIO; } return porcentagemTerra(); }

const pct = calibrar(); const N = 640, H = new Int16Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = Math.round(altura(i + .5 - N / 2, j + .5 - N / 2) * 256);
writeFileSync(new URL('mapa.bin', DIR), new Uint8Array(H.buffer)); console.log('terra', pct.toFixed(2) + '%', 'raio', RAIO.toFixed(1));
// ---------- corpo do polvo ----------
const R0 = .16, LB = 1.7, RA = .1; const LR = 3.1; const CEL = .028, M = 90;
const D = Array.from({ length: 8 }, (_, i) => { const a = (i + .5) * Math.PI / 4; return [Math.sin(a), Math.cos(a)]; }); // z+ = frente
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const elip = (x, y, z, a, b, c) => { const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / a / a, y / b / b, z / c / c); return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
const OLHO = [.165, .375, .10];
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
const raio = (S) => { const u = Math.min(1, Math.max(0, S / LR)); return .1 * Math.pow(1 - u, .8) * (1 - .12 * u) + .0065; };


{ const { V, I } = superficieNets(), n = V.length / 3, nor = new Float32Array(n * 3), rest = new Float32Array(n * 3), w = new Float32Array(n * 3), arm = new Float32Array(n * 2), loc = new Float32Array(n * 6), info = new Float32Array(n * 2);
  for (let v = 0; v < n; v++) {
    const x = V[v * 3], y = V[v * 3 + 1], z = V[v * 3 + 2], rho = Math.hypot(x, z), e = .006;
    let a0 = sdf(x + e, y, z) - sdf(x - e, y, z), a1 = sdf(x, y + e, z) - sdf(x, y - e, z), a2 = sdf(x, y, z + e) - sdf(x, y, z - e); const l = Math.hypot(a0, a1, a2) || 1; nor.set([a0 / l, a1 / l, a2 / l], v * 3);
    const ds = D.map(([a, b], i) => [Math.abs(x * b - z * a) + (x * a + z * b < 0 ? 9 : 0), i]).sort((p, q) => p[0] - q[0]);
    const t = (ds[1][0] - ds[0][0]) / (ds[1][0] + ds[0][0] + 1e-6), wa = .5 + .5 * passo(0, .38, t), mole = passo(.10, .34, rho) * (1 - passo(.10, .24, y));
    w.set([1 - mole, mole * wa, mole * (1 - wa)], v * 3);
    for (let j = 0; j < 2; j++) { const i = ds[j][1], [a, b] = D[i]; arm[v * 2 + j] = i; loc.set([real(x * a + z * b - R0), x * b - z * a, y], v * 6 + j * 3); }
    const [a, b] = D[ds[0][1]], S = Math.max(0, loc[v * 6]), k = mix(1, raio(S) / RA, passo(.1, .5, S)), lx = loc[v * 6 + 1], rr = R0 + loc[v * 6], f = passo(.2, .5, rho);
    rest.set([mix(x, a * rr + b * lx * k, f), y * mix(1, k, f), mix(z, b * rr - a * lx * k, f)], v * 3);
    info.set([y < .24 ? 1 - passo(-.075, -.01, y) : 0, passo(.6, 2.6, S)], v * 2);
  }
  const cab = new Uint32Array([n, I.length]), partes = [cab, V, nor, rest, w, arm, loc, info, new Uint16Array(I)]; if (n > 65535) throw Error('vértices demais');
  const tot = partes.reduce((s, a) => s + a.byteLength, 0), o = new Uint8Array(tot); let q = 0; for (const a of partes) { o.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), q); q += a.byteLength; }
  writeFileSync(new URL('polvo.bin', DIR), o); console.log('polvo', n, 'vértices', I.length / 3, 'triângulos', (tot / 1024 | 0) + ' KB'); }
