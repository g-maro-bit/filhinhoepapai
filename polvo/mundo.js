// O mundo: relevo (dados/mapa.bin), pedras, tocas e o que cresce em cima delas. Igual nos dois tablets.
import { Vector3 } from '../vendor/three.module.js';
import { rng, fbm, vnoise, crista, passo, mix } from './ruido.js';
import { Navio, ONDE, ESC } from './navio.js';
export const ACHATA = .8, NVAR = 5; const LA = 48, LO = 96;
export function formaPedra(s, x, y, z) { return .62 + .50 * crista(x * .9 + s * 7, y * .9, z * .9, 5) + .30 * fbm(x * 1.7 + s, y * 1.7, z * 1.7, 5); }
export function fenda(x, y, z) { if (z <= 0) return 0; const a = Math.atan2(x, z) / .27, b = Math.asin(Math.max(-1, Math.min(1, y + .02))) / .40; return 1 - passo(.55, 1.15, Math.hypot(a, b) + .12 * vnoise(x * 9, y * 9, 3)); } // boca da toca: racha em pé
export const formaToca = (x, y, z) => { const f = fenda(x, y, z); return mix(mix(.95, formaPedra(9, x, y, z), .55), .42, f); };
// polvo dentro da toca: onde fica o corpo e para onde aponta a cabeça (t: toca, s: tamanho do polvo)
export const DEITA = (t, o) => o.set(-t.nx * .717, .697, -t.nz * .717);
export const lugarToca = (t, s, o) => { const d = .45 * s - .26 * t.e; return o.set(t.x + t.nx * d, t.y - .12 * s, t.z + t.nz * d); };
export class Mundo {
  constructor(bin, sem = 11) {
    this.h = new Int16Array(bin.slice(0)); this.n = Math.sqrt(this.h.length) | 0; this.tab = [];
    for (let v = 0; v <= NVAR; v++) { const t = new Float32Array(LA * LO); for (let j = 0; j < LA; j++) for (let i = 0; i < LO; i++) { const p = (j + .5) / LA * Math.PI - Math.PI / 2, a = i / LO * Math.PI * 2, x = Math.cos(p) * Math.sin(a), y = Math.sin(p), z = Math.cos(p) * Math.cos(a); t[j * LO + i] = v < NVAR ? formaPedra(v + 1, x, y, z) : formaToca(x, y, z); } this.tab.push(t); }
    this.pedras = []; this.tocas = []; this.cel = new Map(); this.deco = []; this.nav = null; this.barco = null; this.moveis = []; this.#povoar(sem); this.#naufragio();
  }
  alt(x, z) { const n = this.n, u = Math.min(n - 1.001, Math.max(0, x + n / 2 - .5)), v = Math.min(n - 1.001, Math.max(0, z + n / 2 - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, h = this.h, k = j * n + i; return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + n] * (1 - a) + h[k + n + 1] * a) * b) / 256; }
  #raio(v, x, y, z) { let p = (Math.asin(Math.max(-1, Math.min(1, y))) + Math.PI / 2) / Math.PI * LA - .5, a = Math.atan2(x, z) / (Math.PI * 2) * LO; if (a < 0) a += LO; p = Math.min(LA - 1.001, Math.max(0, p)); const j = p | 0, i = a | 0, u = a - i, w = p - j, t = this.tab[v], i2 = (i + 1) % LO, i1 = i % LO; return mix(mix(t[j * LO + i1], t[j * LO + i2], u), mix(t[(j + 1) * LO + i1], t[(j + 1) * LO + i2], u), w); }
  perto(x, z, f) { const i = Math.floor(x / 10), j = Math.floor(z / 10); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = this.cel.get((i + a) * 1000 + j + b); if (l) for (const p of l) f(p); } }
  #topoPedra(p, x, z) { const c = Math.cos(p.g), s = Math.sin(p.g), dx = (x - p.x) / p.e, dz = (z - p.z) / p.e, lx = dx * c - dz * s, lz = dx * s + dz * c, q = lx * lx + lz * lz; if (q > 1.7) return -1e9; let y = 1; for (let i = 0; i < 4; i++) { const l = Math.hypot(lx, y, lz), k = this.#raio(p.v, lx / l, y / l, lz / l); const y2 = k * k - q; if (y2 <= 0) { if (i === 3) return -1e9; y *= .5; continue; } y = (y + Math.sqrt(y2)) / 2; } return p.y + y * p.e * ACHATA; }
  // o navio pousa num pedaço mais plano do fundo; o que nascia ali sai do lugar
  #naufragio() {
    const c = Math.cos(ONDE.a), s = Math.sin(ONDE.a), n = this.n, h = this.h, velho = this.alt.bind({ n, h: h.slice() }), peso = (x, z) => { const dx = x - ONDE.x, dz = z - ONDE.z, u = Math.abs(dx * c - dz * s + 3 * ESC) - 45 * ESC, v = Math.abs(dx * s + dz * c) - 11 * ESC; return 1 - passo(0, 22, Math.hypot(Math.max(0, u), Math.max(0, v))); };
    let m = 0, q = 0; for (let u = -58; u <= 50; u += 4) for (let v = -11; v <= 11; v += 5.5) { m += velho(ONDE.x + c * u + s * v, ONDE.z - s * u + c * v); q++; } m /= q; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i - n / 2 + .5, z = j - n / 2 + .5; if (Math.hypot(x - ONDE.x, z - ONDE.z) > 108) continue; const w = peso(x, z); if (w > 0) h[j * n + i] = Math.round(mix(h[j * n + i], (m + .10 * vnoise(x * .3, z * .3, 2)) * 256 + (h[j * n + i] - m * 256) * .06, w)); }
    const nav = this.nav = new Navio(m); const fora = (d, r) => !nav.dentro(d.x, d.z, r, r); this.pedras = this.pedras.filter((p) => fora(p, p.e)); const ficou = new Set(this.pedras); this.deco = this.deco.filter((d) => fora(d, d.f === 'kelp' ? 3 : .5) && (!d.pedra || ficou.has(d.pedra))); for (const l of [this.pedras, this.tocas, this.deco]) for (const p of l) { const b = p.pedra || p; if (Math.hypot(b.x - ONDE.x, b.z - ONDE.z) < 118) p.y += this.alt(b.x, b.z) - velho(b.x, b.z); } /* coral de pedra acompanha a pedra dele */ this.cel.clear(); const ps = this.pedras; this.pedras = []; for (const p of ps) this.#por(p); for (const d of nav.vida()) { d.navio = true; this.deco.push(d); }
    this.fresta = { id: 'f0', fresta: true }; this.acharFresta();
  }
  acharFresta() { const nav = this.nav, f = nav.fresta, a = nav.mundoDe(f.x, f.y, f.z), b = nav.mundoDe(f.x, f.y, f.z + 1); return Object.assign(this.fresta, { x: a.x, y: a.y, z: a.z, n: b.sub(a).normalize(), r: f.r }); } // n: para dentro do cofre
  // o chão logo abaixo de um ponto: dentro do navio é o piso da sala, e não o convés lá em cima
  piso(x, y, z) { let h = this.alt(x, z); if (this.nav.dist(x, y, z) < 8) { for (let t = y; t > h; t -= .15) if (this.nav.dist(x, t, z) < .05) return t; return h; } return this.topo(x, z); }
  topo(x, z) { return Math.max(this.topoPedra(x, z), this.nav.topo(x, z)); }
  topoLargo(x, z) { return Math.max(this.topoPedra(x, z), this.nav.largo(x, z)); }
  topoPedra(x, z) { let h = this.alt(x, z); this.perto(x, z, (p) => { const t = this.#topoPedra(p, x, z); if (t > h) h = t; }); return h; } // chão ou pedra mais alta naquele ponto
  // empurra um ponto para fora do chão e das pedras; v (opcional) perde a velocidade para dentro
  colide(o, r, v = null, chao = false) {
    this.perto(o.x, o.z, (p) => {
      if (p === this.ignora) return; const dx = (o.x - p.x) / p.e, dy = (o.y - p.y) / p.e / ACHATA, dz = (o.z - p.z) / p.e; const q = Math.hypot(dx, dy, dz); if (q > 1.6 || q < 1e-3) return; const c = Math.cos(p.g), s = Math.sin(p.g), lx = dx * c - dz * s, lz = dx * s + dz * c; const k = this.#raio(p.v, lx / q, dy / q, lz / q) + r / p.e; if (q >= k) return;
      const f = k / q; o.x = p.x + dx * f * p.e; o.y = p.y + dy * f * p.e * ACHATA; o.z = p.z + dz * f * p.e; if (v) { const nx = dx / q, ny = dy / q, nz = dz / q, vn = v.x * nx + v.y * ny + v.z * nz; if (vn < 0) { v.x -= nx * vn; v.y -= ny * vn; v.z -= nz * vn; } }
    });
    this.nav.colide(o, r, v); for (const m of this.moveis) { const d = r - m.dist(o.x, o.y, o.z); if (d <= 0) continue; const n = this.normalMovel(m, o); o.x += n.x * d; o.y += n.y * d; o.z += n.z * d; if (v) { const vn = v.x * n.x + v.y * n.y + v.z * n.z; if (vn < 0) { v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn; } } }
    if (chao) { const h = this.alt(o.x, o.z) + r; if (o.y < h) o.y = h; }
  }
  normalMovel(m, o) { const e = .2, d = m.dist(o.x, o.y, o.z), x = m.dist(o.x + e, o.y, o.z) - d, y = m.dist(o.x, o.y + e, o.z) - d, z = m.dist(o.x, o.y, o.z + e) - d, l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; }
  #por(p) { this.pedras.push(p); const k = Math.floor(p.x / 10) * 1000 + Math.floor(p.z / 10); (this.cel.get(k) || this.cel.set(k, []).get(k)).push(p); }
  #toca(x, z, e, g) { const p = { x, z, e, g, v: NVAR, y: this.alt(x, z) + e * .52 }; this.#por(p); const nx = Math.sin(g), nz = Math.cos(g); this.tocas.push({ id: this.tocas.length, pedra: p, x: x + nx * e * .70, y: p.y - .02 * e, z: z + nz * e * .70, nx, nz, e }); return p; }
  // distância até a superfície mais próxima (areia ou pedra), com emenda macia entre as duas
  vizinhos(x, z, R = 4.5) { const l = []; this.perto(x, z, (p) => { if (Math.hypot(p.x - x, p.z - z) < R + p.e * 1.5) l.push(p); }); return l; }
  movel(x, y, z) { let d = this.barco ? this.barco.dist(x, y, z) : 99; for (const m of this.moveis) d = Math.min(d, m.dist(x, y, z)); return d; } // baleias por perto: superfícies que andam
  campo(l, x, y, z) {
    let d = (y - this.alt(x, z)) * .93; if (this.moveis.length) d = Math.min(d, this.movel(x, y, z)); for (const p of l) { const dx = (x - p.x) / p.e, dy = (y - p.y) / p.e / ACHATA, dz = (z - p.z) / p.e, q = Math.hypot(dx, dy, dz); if (q > 3 || q < .05) continue; const c = Math.cos(p.g), s = Math.sin(p.g), a = (q - this.#raio(p.v, (dx * c - dz * s) / q, dy / q, (dx * s + dz * c) / q)) * p.e * .88, h = Math.max(0, .22 - Math.abs(a - d)) / .22; d = Math.min(a, d) - h * h * .055; } const a = this.nav.dist(x, y, z); if (a > 2.4) return d; const h = Math.max(0, .22 - Math.abs(a - d)) / .22; return Math.min(a, d) - h * h * .055;
  }
  normal(l, x, y, z, e, o) { const a = this.campo(l, x + e, y - e, z - e), b = this.campo(l, x - e, y - e, z + e), c = this.campo(l, x - e, y + e, z - e), d = this.campo(l, x + e, y + e, z + e); o.set(a - b - c + d, -a - b + c + d, -a + b - c + d); return o.lengthSq() < 1e-9 ? o.set(0, 1, 0) : o.normalize(); }
  #frenteDeToca(x, z) { return this.tocas.some((t) => Math.hypot(x - t.x - t.nx * 2.5, z - t.z - t.nz * 2.5) < 5.5); }
  #florestas(sem) { // moitas de algas altas, do fundo quase até a superfície, com clareiras em frente às tocas e à casa
    const r = rng(sem), centros = [], i = this.inicio, planta = (x, z, k) => { const d = -this.alt(x, z); if (d < 5.5 || d > 24 || Math.hypot(x, z) > 286 || Math.hypot(x - i.x, z - i.z) < 7 || !this.livre(x, z, -.3) || this.#frenteDeToca(x, z)) return false; const c = r(); this.deco.push({ f: 'kelp', x, y: -d - .05, z, nx: 0, nz: 0, g: r() * 6.28, e: k, a: Math.min(1.7, (d - 1.1) / 8.4) / k * (.68 + c * .30), c }); return true; };
    const perto = [i.x + this.casa.nx * 13 + this.casa.nz * 9, i.z + this.casa.nz * 13 - this.casa.nx * 9]; // uma moita à vista logo no começo
    for (let t = 0; t < 6000 && centros.length < 46; t++) { const [x, z] = t ? [(r() - .5) * 560, (r() - .5) * 560] : perto, d = -this.alt(x, z); if (t && (d < 7 || d > 22 || Math.hypot(x, z) > 280 || centros.some((c) => Math.hypot(c[0] - x, c[1] - z) < 26))) continue; centros.push([x, z]);
      const R = 5 + r() * 7, n = Math.round(R * 3.2), a = r() * 3.14, pes = []; for (let k = 0, q = 0; k < n && q < n * 6; q++) { const b = r() * 6.28, m = Math.sqrt(r()) * R, u = Math.cos(b) * m, v = Math.sin(b) * m * .55, X = x + u * Math.cos(a) - v * Math.sin(a), Z = z + u * Math.sin(a) + v * Math.cos(a), k2 = .7 + r() * .45; if (pes.some((p) => Math.hypot(p[0] - X, p[1] - Z) < 1.25)) continue; if (planta(X, Z, k2)) { pes.push([X, Z]); k++; } } }
  }
  livre(x, z, r) { let ok = true; this.perto(x, z, (p) => { if (Math.hypot(p.x - x, p.z - z) < r + p.e) ok = false; }); return ok; }
  #povoar(sem) {
    const r = rng(sem); let nt = 0;
    const C = 5.6, m = Math.ceil(292 / C);
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
      const x = (i + .15 + r() * .7) * C, z = (j + .15 + r() * .7) * C, sr = r(), se = r(), sg = r(), sv = r() * NVAR | 0, d = -this.alt(x, z); if (Math.hypot(x, z) > 292 || d < 1.7) continue;
      const man = vnoise(x * .035, z * .035, 5) * .35, pr = (d < 4.5 ? .20 : d < 20 ? .74 : d < 34 ? .30 : .08) + man; if (sr > pr) continue;
      let e = d < 4.5 ? .55 + se * .9 : d < 20 ? 1.1 + se * se * 3.0 : 1.6 + se * se * 4; e = Math.min(e, d * .42);
      if (d > 3.8 && d < 26 && ++nt % 24 === 0) { this.#toca(x, z, Math.max(1.9, Math.min(2.7, e + .6)), sg * 6.28); continue; }
      this.#por({ x, z, e, g: sg * 6.28, v: sv, y: this.alt(x, z) + e * (.10 + .25 * sr) });
    }
    // começo: em frente à toca com mais recife em volta, em água rasa
    let bom = -1e9, casa = null; for (const t of this.tocas) { const x = t.x + t.nx * 3.4, z = t.z + t.nz * 3.4, d = -this.alt(x, z); if (d < 4.5 || d > 11 || !this.livre(x, z, 1.0)) continue; const inc = Math.hypot(this.alt(x + 2, z) - this.alt(x - 2, z), this.alt(x, z + 2) - this.alt(x, z - 2)) / 4; let n = -inc * 45; for (const p of this.pedras) { const q = Math.hypot(p.x - x, p.z - z); if (q < 20) n += p.e * (1 - q / 24); } if (n > bom) { bom = n; casa = t; } }
    this.casa = casa; const ix = casa.x + casa.nx * 3.4, iz = casa.z + casa.nz * 3.4; this.inicio = new Vector3(ix, this.alt(ix, iz) + 1.5, iz);
    // corais em cima das pedras
    const T = [['galho', .75, 14], ['mesa', .72, 9], ['cerebro', .34, 9], ['leque', .75, 10], ['esponja', .62, 9], ['folhas', .62, 9], ['anemona', .62, 7], ['capim', .5, 7]], soma = T.reduce((s, t) => s + t[2], 0); const esc = () => { let k = r() * soma; for (const t of T) if ((k -= t[2]) < 0) return t; return T[0]; };
    for (const p of this.pedras) { const toca = p.v === NVAR, n = Math.round(6 + p.e * 8); for (let i = 0; i < n; i++) { const an = r() * 6.28, q = Math.sqrt(r()) * p.e * .95, x = p.x + Math.cos(an) * q, z = p.z + Math.sin(an) * q, y = this.#topoPedra(p, x, z), b = r(), cor = r(), gi = r() * 6.28, t = esc(); if (y < this.alt(x, z) + .05 || y > -.9) continue; const e = .18, nx = -(this.#topoPedra(p, x + e, z) - y) / e, nz = -(this.#topoPedra(p, x, z + e) - y) / e; if (Math.abs(nx) + Math.abs(nz) > 5) continue; if (toca && (x - p.x) * Math.sin(p.g) + (z - p.z) * Math.cos(p.g) > p.e * .30) continue;
      { const dx = (x - p.x) / p.e, dy = (y - p.y) / p.e / ACHATA, dz = (z - p.z) / p.e, l = Math.hypot(dx, dy, dz), c = Math.cos(p.g), s = Math.sin(p.g); if ((l - this.#raio(p.v, (dx * c - dz * s) / l, dy / l, (dx * s + dz * c) / l)) * p.e > .12) continue; } // na beirada íngreme ficaria solto na água
      this.deco.push({ f: t[0], x, y: y - .04, z, nx, nz, g: gi, e: t[1] * (.55 + b * .7) * Math.min(1.25, .5 + p.e * .26), c: cor, pedra: p }); } }
    this.#florestas(sem + 41);
    // plantas e coraizinhos na areia, floresta de algas a oeste
    for (let i = 0; i < 15000; i++) { const x = (r() - .5) * 584, z = (r() - .5) * 584, a1 = r(), b = r(), c = r(), g = r() * 6.28, h = this.alt(x, z), d = -h; if (Math.hypot(x, z) > 290 || d < 1.1) continue; const kelp = x < -118 && Math.abs(z + 20) < 130 && d > 8 && d < 26; if (kelp ? a1 > .8 : a1 > .50) continue; if (!this.livre(x, z, -.3)) continue;
      if (kelp && b < .62) { if (!this.#frenteDeToca(x, z)) this.deco.push({ f: 'kelp', x, y: h - .05, z, nx: 0, nz: 0, g, e: 1, a: Math.min(1.7, (d - 1.2) / 8.4) * (.75 + c * .25), c }); continue; }
      if (vnoise(x * .11, z * .11, 9) < -.1 && !kelp) continue; const f = b < .62 ? 'capim' : ['galho', 'cerebro', 'anemona', 'folhas', 'leque'][c * 5 | 0]; this.deco.push({ f, x, y: h - .03, z, nx: 0, nz: 0, g, e: f === 'capim' ? .5 + c * .7 : f === 'cerebro' ? .16 + c * .2 : .32 + c * .3, c }); }
  }
}
