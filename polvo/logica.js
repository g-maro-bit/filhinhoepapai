// Regras do jogo (sem tela): crescer, poderes, peixes e predadores.
import { rng, passo, mix } from './ruido.js';
export const FASES = ['Filhote', 'Jovem', 'Adulto', 'Gigante'], TAM_MIN = .55, TAM_MAX = 1.25, META = 420;
export const PEIXES = { // comida: quanto alimenta e em que fase dá para pegar
  palhaco: { nome: 'peixe-palhaço', val: 8, fase: 0, foge: 1.5 }, amarelo: { nome: 'tang-amarelo', val: 10, fase: 0, foge: 2.0 }, fuzileiro: { nome: 'fuzileiro', val: 9, fase: 0, foge: 2.2 },
  borboleta: { nome: 'peixe-borboleta', val: 12, fase: 0, foge: 2.0 }, cirurgiao: { nome: 'cirurgião-azul', val: 14, fase: 0, foge: 2.3 }, anjo: { nome: 'anjo-imperador', val: 24, fase: 1, foge: 2.6 }, papagaio: { nome: 'peixe-papagaio', val: 32, fase: 1, foge: 2.8 },
};
export const PREDADORES = { tubarao: { nome: 'tubarão', dano: 34, vel: 4.6, cruza: 1.9, ve: 15, r: 1.5 }, barracuda: { nome: 'barracuda', dano: 22, vel: 5.0, cruza: 1.7, ve: 12, r: .9 }, moreia: { nome: 'moreia', dano: 20, vel: 3.6, cruza: .5, ve: 6.5, r: .9 } };
export const RECARGA = { turbo: 2.6, tinta: 6, camo: 3, braco: 20 }, CAMO_DURA = 30, BRACO_CRESCE = 45;
export const novoPolvo = () => ({ vida: 100, fome: 80, comeu: 0, rec: { turbo: 0, tinta: 0, camo: 0, braco: 0 }, camo: 0, seco: 0 });
export const tamanho = (comeu) => mix(TAM_MIN, TAM_MAX, Math.sqrt(Math.min(1, comeu / META)));
export const faseDe = (comeu) => { const u = Math.sqrt(Math.min(1, comeu / META)); return u < .34 ? 0 : u < .67 ? 1 : u < .995 ? 2 : 3; };
export const alcance = (s) => 3.0 * s + .7;
export const podePegar = (o, k) => faseDe(o.comeu) >= PEIXES[k].fase;
export function comer(o, val) { const a = faseDe(o.comeu); o.comeu = Math.min(META, o.comeu + val); o.fome = Math.min(100, o.fome + val * 1.6); o.vida = Math.min(100, o.vida + val * .6); return faseDe(o.comeu) > a; }
export function passar(o, dt, { ar = false, toca = false } = {}) { // fome, fôlego fora d'água, recargas
  o.fome = Math.max(0, o.fome - dt * .32); o.seco = ar ? o.seco + dt : Math.max(0, o.seco - dt * 6);
  if (o.fome <= 0) o.vida = Math.max(12, o.vida - dt * 1.2); else if (o.fome > 35) o.vida = Math.min(100, o.vida + dt * (toca ? 5 : 1)); // a fome enfraquece, mas não derruba
  if (o.seco > 40) o.vida -= dt * 6;
  for (const k in o.rec) o.rec[k] = Math.max(0, o.rec[k] - dt); if (o.camo > 0) { o.camo -= dt; if (o.camo <= 0) { o.camo = 0; o.rec.camo = RECARGA.camo; } }
}
export function usar(o, k) { if (o.rec[k] > 0) return false; if (k === 'camo') { if (o.camo > 0) { o.camo = 0; o.rec.camo = .8; return true; } o.camo = CAMO_DURA; return true; } o.rec[k] = RECARGA[k]; return true; }
export const machucar = (o, d) => { o.vida -= d; o.camo = 0; if (o.vida > 0) return false; o.vida = 100; o.fome = Math.max(50, o.fome); return true; };

// Peixes: o trajeto é conta pura do relógio comum, então os dois tablets veem o mesmo cardume no mesmo lugar.
export function criarCardumes(mundo, sem = 77) {
  const r = rng(sem), l = []; const por = (k, n, dmin, dmax, q, rr, alt) => { let t = 0; for (let c = 0; c < q && t < 6000; t++) { const x = (r() - .5) * 560, z = (r() - .5) * 560, p = -mundo.alt(x, z); if (Math.hypot(x, z) > 280 || p < dmin || p > dmax) continue; l.push({ k, n: n[0] + (r() * (n[1] - n[0] + 1) | 0), x, z, alt: alt[0] + r() * (alt[1] - alt[0]), rr: rr * (.7 + r() * .6), w: (.10 + r() * .07) * (r() < .5 ? -1 : 1), f: r() * 6.28, s: r() * 1e6 | 0 }); c++; } };
  por('fuzileiro', [16, 26], 4, 30, 46, 7, [2, 5]); por('amarelo', [4, 8], 2.4, 16, 60, 3.5, [.6, 1.8]); por('cirurgiao', [4, 7], 3, 18, 56, 4, [.7, 2]); por('borboleta', [2, 3], 2.4, 16, 60, 2.6, [.5, 1.5]); por('palhaco', [2, 4], 2.4, 14, 50, .9, [.4, .8]); por('anjo', [1, 2], 4, 22, 44, 4, [.8, 2]); por('papagaio', [1, 3], 4, 22, 44, 5, [.8, 2]);
  for (const [ang, d, k, n] of [[.9, 4, 'amarelo', 6], [2.4, 5, 'borboleta', 3], [4, 6, 'palhaco', 3], [5.4, 7, 'cirurgiao', 5]]) l.push({ k, n, x: mundo.inicio.x + Math.cos(ang) * d, z: mundo.inicio.z + Math.sin(ang) * d, alt: 1, rr: 2.4, w: .12, f: ang, s: 100 + n }); // sempre tem comida perto da toca
  let id = 0; for (const c of l) { const q = rng(c.s); c.id0 = id; id += c.n; c.p = Array.from({ length: c.n }, () => { const a = q() * 6.28, b = Math.sqrt(q()), e = c.n > 10 ? 1.7 : c.n > 3 ? .9 : .6; return { x: Math.cos(a) * b * e * 1.5, y: (q() - .5) * e, z: Math.sin(a) * b * e, f: q() * 6.28, w: .5 + q() * .6, t: .8 + q() * .4 }; }); } l.total = id; return l;
}
export function lugarPeixe(c, i, t, mundo, o) { // escreve o.x,y,z
  const p = c.p[i], a = c.f + t * c.w * 2 / Math.max(1, c.rr * .45) + .5 * Math.sin(t * .13 + c.f * 3), R = c.rr * (1 + .35 * Math.sin(t * .09 + c.f)), ca = Math.cos(a), sa = Math.sin(a), d = p.x + .25 * Math.sin(t * p.w + p.f), e = p.z + .2 * Math.cos(t * p.w * .8 + p.f);
  o.x = c.x + ca * (R + e) - sa * d * Math.sign(c.w); o.z = c.z + sa * (R + e) * .85 + ca * d * Math.sign(c.w); o.y = Math.min(-.35, mundo.topo(o.x, o.z) + c.alt + p.y + .15 * Math.sin(t * .7 * p.w + p.f)); return o;
}
// desvio de fuga: soma a um peixe conforme os polvos por perto ({x,y,z,vel,camo,toca})
export function fugir(f, x, y, z, polvos, foge, dt) {
  let ax = 0, ay = 0, az = 0; for (const o of polvos) { if (o.toca) continue; const dx = x + f.x - o.x, dy = y + f.y - o.y, dz = z + f.z - o.z, d = Math.hypot(dx, dy, dz) || 1, r = o.camo ? .5 : foge * (.75 + Math.min(1.1, o.vel * .16)); if (d < r) { const k = (1 - d / r) * 22 / d; ax += dx * k; ay += dy * k * .5; az += dz * k; } }
  f.vx = (f.vx + ax * dt - f.x * 1.1 * dt) * Math.exp(-1.6 * dt); f.vy = (f.vy + ay * dt - f.y * 1.1 * dt) * Math.exp(-1.6 * dt); f.vz = (f.vz + az * dt - f.z * 1.1 * dt) * Math.exp(-1.6 * dt); f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; return Math.hypot(ax, ay, az);
}

// Predadores: só quem criou a sala simula; o outro recebe as posições.
export function criarPredadores(mundo, sem = 5) {
  const r = rng(sem), l = []; const por = (k, q, a, b) => { let t = 0, c = 0; while (c < q && t++ < 8000) { const x = (r() - .5) * 520, z = (r() - .5) * 520, p = -mundo.alt(x, z); if (p < a || p > b || Math.hypot(x, z) > 265 || Math.hypot(x - mundo.inicio.x, z - mundo.inicio.z) < 48) continue; l.push(novoPred(k, x, mundo.topo(x, z) + (k === 'moreia' ? .5 : 3.5), z, r)); c++; } };
  por('tubarao', 5, 14, 40); por('barracuda', 7, 7, 26); por('moreia', 9, 4, 18); return l.map((p, i) => ({ ...p, id: i }));
}
const novoPred = (k, x, y, z, r) => ({ k, x, y, z, cx: x, cz: z, dx: 1, dy: 0, dz: 0, v: 1, a: r() * 6.28, est: 'ronda', t: 0, alvo: null });
// alvos: [{id,x,y,z,camo,toca,ar,imune}], iscas: braços soltos, nuvens: tinta. Devolve quem foi mordido.
export function passoPredador(p, alvos, iscas, nuvens, dt, mundo) {
  const E = PREDADORES[p.k]; p.t += dt; let mordida = null, tx, ty, tz, vel = E.cruza; const dist = (o) => Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z);
  if (p.est !== 'tonto' && p.est !== 'volta') for (const n of nuvens) if (dist(n) < n.r + 1.2) { p.est = 'tonto'; p.t = 0; break; }
  const isca = iscas.filter((i) => dist(i) < 24).sort((a, b) => dist(a) - dist(b))[0];
  if (isca && (p.est === 'caca' || p.est === 'ronda')) { p.est = 'isca'; p.t = 0; }
  const ve = (o) => !o.toca && !o.ar && !o.imune && dist(o) < (o.camo ? 1.6 : E.ve) && -mundo.alt(o.x, o.z) > (p.k === 'moreia' ? 2 : 4.2);
  if (p.est === 'ronda') { const o = alvos.filter(ve).sort((a, b) => dist(a) - dist(b))[0]; if (o && p.t > 1.5) { p.est = 'caca'; p.t = 0; p.alvo = o.id; } }
  if (p.est === 'caca') { const o = alvos.find((a) => a.id === p.alvo); const longe = Math.hypot(p.x - p.cx, p.z - p.cz) > (p.k === 'moreia' ? 14 : 48); if (!o || o.toca || o.ar || o.imune || (o.camo && dist(o) > 2) || dist(o) > E.ve * 1.7 || p.t > 14 || longe) { p.est = 'volta'; p.t = 0; } else { tx = o.x; ty = o.y; tz = o.z; vel = E.vel * mix(.55, 1, passo(0, 1.2, p.t)); if (dist(o) < E.r) { mordida = o.id; p.est = 'volta'; p.t = 0; } } }
  if (p.est === 'isca') { if (!isca || p.t > 26) { p.est = 'volta'; p.t = 0; } else { tx = isca.x; ty = isca.y; tz = isca.z; vel = dist(isca) < 1.3 ? .35 : E.vel * .95; if (dist(isca) < E.r + .5) isca.comido = (isca.comido || 0) + dt; } }
  if (p.est === 'tonto') { p.a += dt * 3.2; tx = p.x + Math.cos(p.a) * 3; ty = p.y; tz = p.z + Math.sin(p.a) * 3; vel = 1.3; if (p.t > 8) { p.est = 'volta'; p.t = 0; } }
  if (p.est === 'volta') { tx = p.cx; tz = p.cz; ty = null; vel = E.cruza * 1.5; if (p.t > 7) { p.est = 'ronda'; p.t = 0; } }
  if (p.est === 'ronda') { const R = p.k === 'moreia' ? 1.8 : p.k === 'tubarao' ? 20 : 12; p.a += dt * E.cruza / R; tx = p.cx + Math.cos(p.a + .25) * R; tz = p.cz + Math.sin(p.a + .25) * R * .8; ty = null; }
  const chao = mundo.topo(p.x + p.dx * 2, p.z + p.dz * 2), folga = p.k === 'moreia' ? .35 : p.k === 'tubarao' ? 1.3 : .8; if (ty === null || ty === undefined) ty = Math.min(-1.2, chao + (p.k === 'moreia' ? .5 : 3 + Math.sin(p.a * 2)));
  ty = Math.max(ty, chao + folga); if (p.k !== 'moreia') ty = Math.min(ty, -1);
  let ax = tx - p.x, ay = ty - p.y, az = tz - p.z; const d = Math.hypot(ax, ay, az) || 1; const g = 1 - Math.exp(-dt * (p.est === 'caca' || p.est === 'isca' ? 2.6 : 1.3)); p.dx += (ax / d - p.dx) * g; p.dy += (ay / d * .9 - p.dy) * g; p.dz += (az / d - p.dz) * g; const l = Math.hypot(p.dx, p.dy, p.dz) || 1; p.dx /= l; p.dy /= l; p.dz /= l;
  p.v += (vel - p.v) * (1 - Math.exp(-dt * 2)); p.x += p.dx * p.v * dt; p.y += p.dy * p.v * dt; p.z += p.dz * p.v * dt; const min = mundo.topo(p.x, p.z) + folga * .6; if (p.y < min) p.y += (min - p.y) * Math.min(1, dt * 6); if (p.y > -.8) p.y = -.8;
  return mordida;
}
