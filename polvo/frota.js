// Frota pirata do mar aberto e piloto automático do nosso navio. Só contas, sem tela.
// Quem criou a sala simula a frota (passoFrota); os outros recebem as posições e completam o movimento (seguir).
// Rumo: a proa aponta para (cos a, 0, -sin a), como no barco.
import { mix } from './ruido.js';
import { ESC } from './navio.js';
import { RAIO_MAR, tiroPirata, acertaPirata, aperto } from './resgate.js';
const PI2 = Math.PI * 2, volta = (d) => d - Math.round(d / PI2) * PI2, lim = (x, a, b) => Math.min(b, Math.max(a, x)), fin = Number.isFinite;
export const FROTA = { n: 8, max: 10, vida: 4, ativos: 3, raio: 80, espera: 215, dentro: 352, fora: 740, longe: 370, cada: 8, alcance: 140, chama: 7, descanso: 150, larga: 150, premio: 120, some: 70 };
const EST = ['vem', 'luta', 'rende', 'foge'];
export const novaFrota = () => ({ on: false, nav: [], prox: 0, sem: 0 });
export const quantos = (ganhas) => Math.min(FROTA.max, FROTA.n + (ganhas | 0)), vivos = (f) => f.nav.filter((q) => q.vida > 0).length;
export const lugarChegada = (b) => { let m = null, nota = 1e9; const r = Math.atan2(b.z, b.x); for (let k = 0; k < 32; k++) { const a = r + k * PI2 / 32, x = b.x + Math.cos(a) * FROTA.longe, z = b.z + Math.sin(a) * FROTA.longe, R = Math.hypot(x, z); if (R < FROTA.dentro + 70 || R > FROTA.fora - 40) continue; const n = Math.abs(volta(a - r)); if (n < nota) { nota = n; m = { x, z }; } } return m || { x: Math.cos(r) * 600, z: Math.sin(r) * 600 }; };
export function chega(f, b, n) { // duas fileiras no horizonte, de proa para o barco
  const c = lugarChegada(b), dx = b.x - c.x, dz = b.z - c.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; f.on = true; f.sem = 0; f.prox = 0;
  f.nav = Array.from({ length: n }, (_, id) => { const fila = id % 2, lado = (id - (n - 1) / 2) * 30; return { id, x: c.x - uz * lado - ux * fila * 48, z: c.z + ux * lado - uz * fila * 48, a: Math.atan2(-uz, ux), v: 12, g: 0, vida: FROTA.vida, est: 'vem', prox: 3 + id, t: 0 }; }); for (const q of f.nav) naFaixa(q); return f;
}
const naFaixa = (q) => { const r = Math.hypot(q.x, q.z) || 1, k = lim(r, FROTA.dentro, FROTA.fora) / r; q.x *= k; q.z *= k; };
// de um ponto ao casco do nosso navio: [distância, direção para fora]
export function doCasco(b, x, z) { const c = Math.cos(b.a), s = -Math.sin(b.a), u = lim((x - b.x) * c + (z - b.z) * s, -46, 46), dx = x - b.x - c * u, dz = z - b.z - s * u, d = Math.hypot(dx, dz) || .01; return [d, dx / d, dz / d]; }
export function passoFrota(f, b, tripulado, t, dt, sorte = Math.random) { // devolve { tiros, foi }: foi = a frota desistiu
  const o = { tiros: [], foi: false }; if (!f.nav.length) return o;
  if (f.on) { f.sem = tripulado ? 0 : f.sem + dt; if (f.sem > FROTA.larga) { f.on = false; f.prox = t + 60; o.foi = true; for (const q of f.nav) if (q.vida > 0) { q.est = 'foge'; q.t = t; } } }
  const d = (q) => Math.hypot(q.x - b.x, q.z - b.z); let luta = f.nav.filter((q) => q.est === 'luta' && q.vida > 0).length; if (f.on && luta < FROTA.ativos) for (const q of f.nav.filter((w) => w.est === 'vem' && w.vida > 0 && d(w) < 290).sort((x, y) => d(x) - d(y)).slice(0, FROTA.ativos - luta)) { q.est = 'luta'; q.prox = 3 + luta++ * 2.6; }
  const fora = Math.atan2(b.z, b.x), esperam = f.nav.filter((q) => q.est === 'vem');
  for (const q of f.nav) {
    const D = d(q); let X, Z, vel; const rx = (q.x - b.x) / (D || 1), rz = (q.z - b.z) / (D || 1);
    if (q.est === 'luta') { const s = q.id % 2 ? 1 : -1, k = lim((FROTA.raio + (q.id % 3) * 12 - D) / 45, -1.6, 1.2); X = -rz * s + rx * k; Z = rx * s + rz * k; vel = D > 150 ? 15 : 8.5; }
    else if (q.est === 'vem') { const i = esperam.indexOf(q), a = fora + (i - (esperam.length - 1) / 2) * .42, px = b.x + Math.cos(a) * FROTA.espera - q.x, pz = b.z + Math.sin(a) * FROTA.espera - q.z, l = Math.hypot(px, pz); X = l < 30 ? -rx : px; Z = l < 30 ? -rz : pz; vel = l < 30 ? .6 : lim(l * .12, 3, 15); }
    else { X = rx + q.x / 900; Z = rz + q.z / 900; vel = q.est === 'foge' ? 13 : 5; }
    { const r = Math.hypot(q.x, q.z), w = lim((FROTA.dentro + 45 - r) / 45, 0, 1) * 2.4 - lim((r - FROTA.fora + 60) / 60, 0, 1) * 2.4, l = Math.hypot(X, Z) || 1; X = X / l + q.x / r * w; Z = Z / l + q.z / r * w; }
    const g = lim(volta(Math.atan2(-Z, X) - q.a) * 1.1, -.42, .42); q.g += (g - q.g) * (1 - Math.exp(-dt * 2)); q.a = volta(q.a + q.g * dt); q.v += (vel - q.v) * (1 - Math.exp(-dt * .8)); q.x += Math.cos(q.a) * q.v * dt; q.z -= Math.sin(q.a) * q.v * dt;
    const [c, nx, nz] = doCasco(b, q.x, q.z); if (c < 27) { q.x += nx * (27 - c); q.z += nz * (27 - c); } // o nosso navio empurra, nunca trava
    if (q.est === 'luta' && f.on) { if (D > 330) q.est = 'vem'; else if (!tripulado || D > FROTA.alcance) q.prox = Math.max(q.prox, 2); else if ((q.prox -= dt) <= 0) { q.prox = FROTA.cada * mix(.8, 1.3, sorte()); o.tiros.push(tiroPirata(b, q, t, sorte)); } }
  }
  for (let i = 0; i < f.nav.length; i++) for (let j = 0; j < i; j++) { const p = f.nav[i], q = f.nav[j], x = p.x - q.x, z = p.z - q.z, l = Math.hypot(x, z) || .01; if (l < 40) { const k = (40 - l) / 2 * Math.min(1, dt * 3) / l; p.x += x * k; p.z += z * k; q.x -= x * k; q.z -= z * k; } }
  for (const q of f.nav) naFaixa(q); f.nav = f.nav.filter((q) => q.vida > 0 && q.est !== 'foge' || t - q.t < FROTA.some); return o;
}
export function bateFrota(f, id, t) { const q = f.nav.find((w) => w.id === id); if (!q || q.vida <= 0 || !f.on) return ''; if (--q.vida > 0) return 'acertou'; q.est = 'rende'; q.t = t; if (vivos(f)) return 'rendeu'; f.on = false; f.prox = t + FROTA.descanso; return 'venceu'; }
export const noNavio = (q, o) => { const c = Math.cos(q.a), s = Math.sin(q.a), x = o.x - q.x, z = o.z - q.z; return { x: x * c - z * s, y: o.y, z: x * s + z * c }; };
export const quemLevou = (f, o) => (f.on ? f.nav.find((q) => q.vida > 0 && Math.hypot(o.x - q.x, o.z - q.z) < 18 && acertaPirata(noNavio(q, o))) : null) || null;
export const daqui = (q, u, o = {}) => { o.x = q.x + Math.cos(q.a + q.g * u * .5) * q.v * u; o.z = q.z - Math.sin(q.a + q.g * u * .5) * q.v * u; return o; }; // onde estará daqui a u segundos

// ---------- rede ----------
export const pacoteFrota = (f, t) => ({ on: f.on ? 1 : 0, p: +Math.max(0, f.prox - t).toFixed(1), n: f.nav.map((q) => [q.id, +q.x.toFixed(1), +q.z.toFixed(1), +q.a.toFixed(3), +q.v.toFixed(2), +q.g.toFixed(3), q.vida, EST.indexOf(q.est)]) });
export function recebeFrota(f, x, t) { // devolve falso se a mensagem veio estragada
  if (!x || !Array.isArray(x.n) || x.n.length > FROTA.max || !x.n.every((q) => Array.isArray(q) && q.length === 8 && q.every(fin) && EST[q[7]] && q[0] >= 0 && q[0] < FROTA.max) || !fin(x.p)) return false;
  f.on = !!x.on; f.prox = x.p > 0 ? t + x.p : 0; f.nav = x.n.map(([id, X, Z, a, v, g, vida, e]) => { const q = f.nav.find((w) => w.id === id), n = { id, a, v, g, vida: lim(vida, 0, FROTA.vida), est: EST[e], prox: q?.prox ?? 4 + id, t: q && q.est === EST[e] ? q.t : t, rx: X, rz: Z, ra: a }; if (q && Math.hypot(q.x - X, q.z - Z) < 40) { n.x = q.x; n.z = q.z; n.a = q.a; } else { n.x = X; n.z = Z; } return n; }); return true;
}
export function seguir(f, dt) { const k = 1 - Math.exp(-dt * 4); for (const q of f.nav) { if (q.rx === undefined) continue; q.ra += q.g * dt; q.rx += Math.cos(q.ra) * q.v * dt; q.rz -= Math.sin(q.ra) * q.v * dt; q.x += Math.cos(q.a) * q.v * dt; q.z -= Math.sin(q.a) * q.v * dt; q.x += (q.rx - q.x) * k; q.z += (q.rz - q.z) * k; q.a += volta(q.ra - q.a) * k; } }

// ---------- piloto automático ----------
// Na batalha, com o leme vazio: fica de lado para o inimigo mais perto e longe do raso. p guarda a última escolha, para não ficar indeciso
export function piloto(p, b, inimigos, mundo, dt) {
  if ((p.t = (p.t || 0) - dt) <= 0) { p.t = .5; let e = null, D = 1e9; for (const q of inimigos) { const d = Math.hypot(q.x - b.x, q.z - b.z) - (q === p.e ? 25 : 0); if (d < D) { D = d; e = q; } } p.e = e; if (!e) { p.motor = 0; p.quer = b.a; } else {
    D = Math.hypot(e.x - b.x, e.z - b.z); const ux = (e.x - b.x) / (D || 1), uz = (e.z - b.z) / (D || 1), r = Math.hypot(b.x, b.z), lado = (s) => { const k = lim((D - 75) / 60, -.9, 3), w = lim((400 - r) / 60, 0, 1.5) - lim((r - RAIO_MAR + 130) / 60, 0, 2.6); return Math.atan2(-(ux * s + uz * k + b.z / r * w), -uz * s + ux * k + b.x / r * w); };
    const [x, y] = [lado(1), lado(-1)], quer = Math.abs(volta(x - b.a)) < Math.abs(volta(y - b.a)) ? x : y; let m = 1e9; for (const o of [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.7, -1.7, 2.4, -2.4]) { const a = quer + o; let n = Math.abs(o) + Math.abs(volta(a - b.a)) * .15; if (r < RAIO_MAR - 380 + 40) for (const l of [25, 55, 90]) if (aperto(mundo, b.x + Math.cos(a) * l, b.z - Math.sin(a) * l, a) > 0) n += 4 - l / 40; if (n < m) { m = n; p.quer = a; } } p.motor = D > 150 ? 1 : D > 105 ? .75 : .5; if (m > 3) p.motor = .5; } }
  return { leme: lim(-volta(p.quer - b.a) * 1.8, -1, 1), motor: p.motor };
}
