// Resgate do naufrágio: peças, conserto, barco, canhões e combate. Só contas, sem tela.
// Espaço do barco: o mesmo da planta de navio.js (x para a proa, y para cima, z para o lado), em metros da planta; ESC converte para o mundo.
import { rng, mix } from './ruido.js';
import { ONDE, ESC, conves } from './navio.js';
import { NAVIO, distNavio } from './pirata.js';
const lim = (x, a, b) => Math.min(b, Math.max(a, x)), volta = (d) => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;

// ---------- lugares do barco ----------
const A = conves(1), B = A + 3.2; // convés e piso da sala do leme
export const POSTOS = { leme: { nome: 'leme', p: [1.7, B + 1.2, 0] }, proa: { nome: 'canhão da proa', p: [30.7, conves(30.7) + 3.5, 0], giro: 0 }, popa: { nome: 'canhão da popa', p: [-33.6, conves(-32) + 3.55, 0], giro: Math.PI } };
export const RODA = [3.2, B + 1.1, 0], AQUARIO = { x0: -3, x1: 5, z: 4.3, y0: B, y1: B + 2.75 };
export const noAquario = (x, y, z) => x > AQUARIO.x0 && x < AQUARIO.x1 && Math.abs(z) < AQUARIO.z && y > AQUARIO.y0 - .2 && y < AQUARIO.y1 + .1;

// ---------- peças ----------
// onde: lugar da peça no navio; a: para que lado do mapa (radianos); r: distância do centro; guarda: perto da casa de um tubarão
export const PECAS = [
  { id: 'motor', nome: 'Motor', o: 'o motor', onde: [-10.5, 3.2, 1.6], a: 2.5, r: 215, guarda: true },
  { id: 'helice', nome: 'Hélice', o: 'a hélice', onde: [-21, 2.6, 0], a: 4.55, r: 235, guarda: true },
  { id: 'manche', nome: 'Manche do leme', o: 'o manche', onde: RODA, a: 1.15, r: 190 },
  { id: 'bussola', nome: 'Bússola', o: 'a bússola', onde: [4.2, B + 1.2, 0], a: 5.6, r: 185 },
  { id: 'chapa1', nome: 'Chapa do casco', o: 'a chapa do casco', onde: [11, 3.4, 6.0], a: 3.4, r: 180 },
  { id: 'chapa2', nome: 'Chapa da popa', o: 'a chapa da popa', onde: [-9, 5.6, 6.2], a: .55, r: 220 },
];
export const TODAS = (1 << PECAS.length) - 1;
export function lugaresPecas(mundo, predadores = []) { // iguais nos dois tablets: só dependem do mapa
  const r = rng(1940), l = [];
  for (const p of PECAS) {
    let m = null, nota = -1e9; const tub = p.guarda ? predadores.filter((q) => ['tubarao', 'martelo'].includes(q.k)) : [];
    for (let k = 0; k < 500; k++) { const a = p.a + (r() - .5) * .8, R = p.r + (r() - .5) * 50, x = Math.cos(a) * R, z = Math.sin(a) * R, d = -mundo.alt(x, z); if (d < 7 || d > 32 || R > 265 || !mundo.livre(x, z, 2.2) || mundo.nav.dentro(x, z, 30, 30)) continue; if (l.some((q) => Math.hypot(q.x - x, q.z - z) < 70)) continue;
      let n = -Math.abs(d - 15) * .2; if (tub.length) n -= Math.abs(Math.min(...tub.map((q) => Math.hypot(q.cx - x, q.cz - z))) - 14) * .5; if (n > nota) { nota = n; m = { x, z, y: mundo.alt(x, z) + .7 }; } }
    l.push(m);
  } return l;
}

// ---------- missão ----------
// fase: 0 busca · 1 consertado, falta levantar · 2 navegando
export const novoResgate = (g) => ({ viu: !!g?.viu, bits: (g?.bits | 0) & TODAS, fase: lim(g?.fase | 0, 0, 2), forca: 0, dono: PECAS.map(() => null), vai: PECAS.map(() => null), solta: PECAS.map(() => null), vitorias: Math.max(0, g?.vitorias | 0), frotas: Math.max(0, g?.frotas | 0) });
export const guardar = (m) => ({ viu: m.viu ? 1 : 0, bits: m.bits, fase: m.fase, vitorias: m.vitorias, frotas: m.frotas });
export function junta(m, g) { if (!g) return false; const b = m.bits | ((g.bits | 0) & TODAS), f = Math.max(m.fase, lim(g.fase | 0, 0, 2)), v = Math.max(m.vitorias, g.vitorias | 0), fr = Math.max(m.frotas, g.frotas | 0), viu = m.viu || !!g.viu, mudou = b !== m.bits || f !== m.fase || v !== m.vitorias || fr !== m.frotas || viu !== m.viu; m.bits = f > 0 ? TODAS : b; m.fase = f; m.vitorias = v; m.frotas = fr; m.viu = viu; for (let i = 0; i < PECAS.length; i++) if (m.bits >> i & 1) m.dono[i] = m.vai[i] = null; return mudou; }
export const tem = (m, i) => !!(m.bits >> i & 1), levando = (m, id) => m.dono.indexOf(id);
export function pega(m, i, id) { if (m.fase !== 0 || !PECAS[i] || tem(m, i) || m.dono[i] || levando(m, id) >= 0) return false; m.dono[i] = id; m.vai[i] = id; for (let k = 0; k < m.vai.length; k++) if (k !== i && m.vai[k] === id) m.vai[k] = null; return true; }
export function larga(m, id, p = null) { const i = levando(m, id); if (i < 0) return -1; m.dono[i] = null; if (p) m.solta[i] = { x: p.x, y: p.y, z: p.z }; return i; } // fica onde caiu
export function poe(m, id) { const i = levando(m, id); if (i < 0) return -1; m.dono[i] = m.vai[i] = m.solta[i] = null; m.bits |= 1 << i; return i; }
export function escolhe(m, i, id) { if (m.fase !== 0 || !PECAS[i] || tem(m, i) || m.dono[i] || m.vai[i] && m.vai[i] !== id) return false; const ja = m.vai[i] === id; for (let k = 0; k < m.vai.length; k++) if (m.vai[k] === id && !m.dono[k]) m.vai[k] = null; if (!ja) m.vai[i] = id; return true; }
export function esquece(m, id, p) { larga(m, id, p); for (let k = 0; k < m.vai.length; k++) if (m.vai[k] === id) m.vai[k] = null; }
// levantar: cada aperto soma; os dois juntos somam bem mais. Escorrega devagar se ninguém aperta
export const APERTO = 4.2, JUNTOS = 1.6;
export const aperta = (m, juntos) => { if (m.fase !== 1) return false; m.forca = Math.min(100, m.forca + APERTO * (juntos ? JUNTOS : 1)); return m.forca >= 100; };
export const afrouxa = (m, dt) => { m.forca = Math.max(0, m.forca - 5 * dt); };

// ---------- barco ----------
export const CALADO = 3.8 * ESC, FOLGA = 3.6, VEL_BARCO = 17, VEL_RASO = 11, RAIO_MAR = 700, velMar = (r) => mix(VEL_RASO, VEL_BARCO, lim((r - 290) / 60, 0, 1)); // FOLGA: quanta água o barco pede de verdade. Menos que o casco: raspa nas pontas do recife sem parar, senão a volta na ilha fica fechada
export const novoBarco = () => ({ x: ONDE.x, z: ONDE.z, a: ONDE.a, v: 0, g: 0, leme: 0, motor: 0, y: 0, rola: 0, arfa: 0, bateu: 0, susto: 0 });
const PONTOS = [-39, -32, -24, -16, -8, 0, 8, 16, 24, 32, 38].flatMap((x) => (Math.abs(x) > 34 ? [[x, 0]] : [[x, 5], [x, -5]]));
// quanto o casco entraria no fundo, fora do mapa ou no navio pirata: 0 = livre
export function aperto(mundo, x, z, a, pir = null) {
  const c = Math.cos(a), s = Math.sin(a); let n = 0; for (const [u, v] of PONTOS) { const X = x + (u * c + v * s) * ESC, Z = z + (-u * s + v * c) * ESC, f = mundo.topoPedra(X, Z) + FOLGA, R = Math.hypot(X, Z) - RAIO_MAR - 70; if (f > 0) n += f; if (R > 0) n += R; if (pir) { const d = 19 - Math.hypot(X - pir.x, Z - pir.z); if (d > 0) n += d; } } return n;
}
export function passoBarco(b, leme, motor, dt, mundo, t = 0, pir = null) {
  // perto dos recifes: se quem dirige não está virando e tem raso na frente, o navio desvia sozinho para o lado livre
  if ((b.olha = (b.olha || 0) - dt) <= 0) { b.olha = .2; b.desvia = 0; if (motor > .1 && Math.abs(leme) < .35 && Math.hypot(b.x, b.z) < 330) { const l = 16 + b.v * 2.2, raso = (a) => aperto(mundo, b.x + Math.cos(a) * l, b.z - Math.sin(a) * l, a); if (raso(b.a) > 0) { const d = raso(b.a - .45), e = raso(b.a + .45); b.desvia = d < e ? .8 : e < d ? -.8 : 0; } } } if (b.desvia && Math.abs(leme) < .35) leme = b.desvia;
  { const r = Math.hypot(b.x, b.z), s = b.v < 0 ? -1 : 1, sai = (Math.cos(b.a) * b.x - Math.sin(b.a) * b.z) / (r || 1) * s, k = lim((r - RAIO_MAR + 70) / 70, 0, 1); b.fim = k > .2 && sai > .1; if (k > 0 && sai > -.25) { const lado = b.beira ||= Math.sin(b.a) * b.x + Math.cos(b.a) * b.z > 0 ? 1 : -1; leme = mix(leme, lado * s * -1, Math.min(1, k * 1.6)); } else b.beira = 0; } // no fim do mapa o navio vai virando de volta, sem bater em nada

  b.leme += (leme - b.leme) * (1 - Math.exp(-dt * 3)); b.motor = motor; b.susto = Math.max(0, b.susto - dt); b.bateu = Math.max(0, b.bateu - dt);
  const vm = motor * (motor < 0 ? .5 : 1) * velMar(Math.hypot(b.x, b.z)) * (b.susto > 0 ? .45 : 1); b.v += (vm - b.v) * (1 - Math.exp(-dt * (Math.abs(vm) > Math.abs(b.v) ? .55 : .8)));
  const g = -b.leme * .25 * (.4 + .6 * Math.min(1, Math.abs(b.v) / 5)) * (b.v < -.3 ? -1 : 1) * (Math.abs(b.v) > .15 || Math.abs(motor) > .1 || Math.abs(leme) > .2 ? 1 : 0); b.g += (g - b.g) * (1 - Math.exp(-dt * 1.8));
  const nx = b.x + Math.cos(b.a) * b.v * dt, nz = b.z - Math.sin(b.a) * b.v * dt, na = b.a + b.g * dt, agora = aperto(mundo, b.x, b.z, b.a, pir), pode = (x, z, a) => { const q = aperto(mundo, x, z, a, pir); return q <= 0 || q < agora; }; // encostado, só anda se for para sair
  if (pode(nx, nz, na)) { b.x = nx; b.z = nz; b.a = na; } else if (pode(nx, nz, b.a)) { b.x = nx; b.z = nz; b.g = 0; } else { // encostou: escorrega para o lado livre, virando sozinho, e perde velocidade
    if (Math.abs(b.v) > 3.5 && !b.bateu) b.bateu = 2.5; let foi = false; const l0 = Math.abs(leme) > .15 ? -Math.sign(leme) : b.lado || 1;
    if (Math.abs(motor) > .1) for (const [s, k, f] of [[l0, 1, .4], [-l0, 1, .4], [l0, 2.4, 0], [-l0, 2.4, 0], [l0, 0, 0], [-l0, 0, 0]]) { const a = b.a + s * .13 * dt, px = -Math.sin(b.a) * s * k * dt, pz = -Math.cos(b.a) * s * k * dt, x = b.x + px + Math.cos(b.a) * b.v * f * dt, z = b.z + pz - Math.sin(b.a) * b.v * f * dt; if (pode(x, z, a)) { b.x = x; b.z = z; b.a = a; b.lado = s; foi = true; break; } }
    if (!foi && pode(b.x, b.z, na)) b.a = na; else b.g *= Math.exp(-dt * 3); b.v += (Math.sign(motor) * 2 - b.v) * (1 - Math.exp(-dt * 4)); if (!foi) b.v *= Math.exp(-dt * 8); }
  if (agora > 0 && pir) { const dx = b.x - pir.x, dz = b.z - pir.z, l = Math.hypot(dx, dz) || 1, x = b.x + dx / l * 2.2 * dt, z = b.z + dz / l * 2.2 * dt; if (aperto(mundo, x, z, b.a, pir) < agora) { b.x = x; b.z = z; } } // o pirata vem vindo: escorrega para o lado
  ondas(b, t); return b;
}
export function ondas(b, t) { const f = Math.min(1, Math.abs(b.v) / VEL_BARCO), s = b.susto > 0 ? Math.sin(b.susto * 9) * .035 * b.susto : 0; b.y = .16 * Math.sin(t * .55); b.rola = .016 * Math.sin(t * .47) + b.g * .28 + s; b.arfa = .007 * Math.sin(t * .39 + 1) + .010 * f + .005 * f * Math.sin(t * 1.3); }
// canal fundo em volta da ilha: a que distância do centro passar em cada direção (vai desenhado no mapa)
const CANAL = [204, 204, 204, 204, 204, 204, 204, 204, 204, 204, 204, 204, 204, 208, 216, 216, 216, 216, 216, 216, 216, 216, 216, 216, 216, 216, 216, 214, 204, 204, 204, 204];
export const canal = (a) => { const n = CANAL.length, q = ((a / (Math.PI * 2) % 1) + 1) % 1 * n, i = q | 0; return mix(CANAL[i], CANAL[(i + 1) % n], q - i); };
export const locais = (b, x, z) => { const c = Math.cos(b.a), s = Math.sin(b.a), dx = (x - b.x) / ESC, dz = (z - b.z) / ESC; return [dx * c - dz * s, dx * s + dz * c]; }; // do mundo para a planta (sem balanço)
export const doBarco = (b, x, y, z) => { const c = Math.cos(b.a), s = Math.sin(b.a); return { x: b.x + (x * c + z * s) * ESC, y: y * ESC - CALADO + b.y, z: b.z + (-x * s + z * c) * ESC }; };

// ---------- tiros ----------
export const G_TIRO = 13, FORCA = 40, RECARGA_CANHAO = 1.5, CANO = 4.2;
export const posTiro = (s, t, o = {}) => { const u = t - s.t0; o.x = s.p[0] + s.v[0] * u; o.y = s.p[1] + s.v[1] * u - .5 * G_TIRO * u * u; o.z = s.p[2] + s.v[2] * u; return o; };
export const quedaTiro = (s) => (s.v[1] + Math.sqrt(s.v[1] ** 2 + 2 * G_TIRO * Math.max(0, s.p[1]))) / G_TIRO; // segundos até a água
// velocidade para uma bala cair num ponto
export function miraEm(p, q, vel = 32) { const d = Math.hypot(q.x - p.x, q.z - p.z), T = Math.max(.8, d / vel); return [(q.x - p.x) / T, (q.y - p.y) / T + .5 * G_TIRO * T, (q.z - p.z) / T]; }
// l: bala no espaço do navio pirata (metros): casco, ou as velas
export const acertaPirata = (l) => l.y > -1 && (distNavio(l.x, l.y, l.z) < .5 || Math.abs(l.x) < 10.5 && Math.abs(l.z) < 3.6 && l.y > NAVIO.conves && l.y < 15);
export function acertaBarco(b, o) { const [x, z] = locais(b, o.x, o.z), y = (o.y + CALADO - b.y) / ESC; if (x < -39 || x > 38 || y < 0) return false; const w = x > 16 ? 6.2 * (1 - ((x - 16) / 22.6) ** 2.3) : x < -24 ? 6.2 * (1 - ((-24 - x) / 15.2) ** 2.6) : 6.2; return Math.abs(z) < w && y < conves(x) + 1 || x > -13.4 && x < 5 && Math.abs(z) < 4.4 && y < B + 3; }

// ---------- combate ----------
export const COMBATE = { vida: 9, longe: 130, perto: 175, cada: 5.2, avisa: 1.3, volta: 240, premio: 60 };
export const criarCombate = () => ({ vida: COMBATE.vida, volta: 0, prox: 4, aviso: 0, luta: false });
export const rendido = (c, t) => c.volta > t;
// quem criou a sala: decide quando o pirata atira. Mira da metade de trás de onde o barco está agora: quem acelera, desvia. Devolve um tiro ou nada
export function passoCombate(c, b, pir, tripulado, t, dt, sorte = Math.random) {
  if (c.volta && c.volta <= t) { c.volta = 0; c.vida = COMBATE.vida; } const d = Math.hypot(b.x - pir.x, b.z - pir.z);
  if (rendido(c, t) || !tripulado) { c.luta = false; c.aviso = 0; c.prox = 4; return null; } if (!c.luta) { if (d < COMBATE.longe) { c.luta = true; c.prox = 4; } return null; } if (d > COMBATE.perto) { c.luta = false; return null; }
  if ((c.prox -= dt) > 0) { c.aviso = c.prox < COMBATE.avisa ? 1 : 0; return null; } c.aviso = 0; c.prox = COMBATE.cada * mix(.85, 1.25, sorte());
  return tiroPirata(b, pir, t, sorte);
}
export function tiroPirata(b, pir, t, sorte = Math.random) {
  const l = -2 - sorte() * 38, e = (sorte() - .5) * 10, c0 = Math.cos(b.a), s0 = Math.sin(b.a), q = { x: b.x + c0 * l * ESC + s0 * e, y: 3, z: b.z - s0 * l * ESC + c0 * e }, p = { x: pir.x, y: 4.5, z: pir.z }; return { t0: t, p: [p.x, p.y, p.z], v: miraEm(p, q, 20), mau: true };
}
export function bate(c, t) { if (rendido(c, t)) return false; c.vida--; c.luta = true; if (c.vida > 0) return false; c.vida = 0; c.volta = t + COMBATE.volta; c.luta = false; c.aviso = 0; return true; } // verdadeiro: venceram
