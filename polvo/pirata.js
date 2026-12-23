// Navio pirata: rota, formato, piratas e comida. Só contas, sem tela.
// Espaço do navio: x para a proa, y para cima (0 = linha d'água), z para o lado.
import { VEL_BALEIA } from './logica.js';
import { mix } from './ruido.js';

// ---------- rota ----------
// Mesmo caminho das baleias, sempre devagar, na metade da velocidade delas: qualquer filhote alcança.
// Assim elas o ultrapassam sempre nos mesmos dois lugares da volta, e ali ele abre para dentro (água funda e larga) e dá passagem.
export const VEL_NAVIO = VEL_BALEIA / 2, ENCONTRO = { s: 220, abre: [38, 38] }; // s: metros depois da casa do polvo
const suave = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function lugarPirata(rota, t, o, E = ENCONTRO) {
  const te = 170 + E.s / VEL_BALEIA, s = rota.casa + E.s + (t - te) * VEL_NAVIO, vai = (d) => d - Math.round(d / rota.L) * rota.L;
  const em = (v, s) => { const q = ((s / rota.L % 1) + 1) % 1 * rota.K, k = Math.floor(q), f = q - k, g = (n) => v[(k + n + rota.K) % rota.K]; return .5 * (2 * g(0) + (g(1) - g(-1)) * f + (2 * g(-1) - 5 * g(0) + 4 * g(1) - g(2)) * f * f + (3 * g(0) - g(-1) - 3 * g(1) + g(2)) * f * f * f); };
  const pt = (s) => { const x = em(rota.x, s), z = em(rota.z, s), r = Math.hypot(x, z); let b = 0; for (const i of [0, 1]) b += E.abre[i] * (1 - suave(62, 125, Math.abs(vai(s - rota.casa - E.s - i * rota.L / 2)))); return [x * (1 - b / r), z * (1 - b / r)]; };
  const D = 12, [x, z] = pt(s), [fx, fz] = pt(s + D), [bx, bz] = pt(s - D), l = Math.hypot(fx - bx, fz - bz) || 1;
  o.x = x; o.z = z; o.dx = (fx - bx) / l; o.dz = (fz - bz) / l; o.y = .12 * Math.sin(t * .62); o.arfa = .018 * Math.sin(t * .5 + 1); o.rola = .030 * Math.sin(t * .43); return o;
}

// ---------- formato ----------
export const NAVIO = { popa: -15, proa: 15, boca: 4.9, conves: 2.4, amurada: .85, grossa: .16, calado: 3, tomba: -8.6, alto: 5.5, laje: .3, parede: .35, raio: 24 };
const N = NAVIO, lim = (x, a, b) => Math.min(b, Math.max(a, x));
export const largura = (x) => x > 0 ? N.boca * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, x / N.proa), 2.4)), .75) : N.boca * (1 - .20 * Math.pow(Math.min(1, x / N.popa), 2));
export const perfil = (y) => y > .6 ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, (.6 - y) / (N.calado + .6)), 2.6))); // quanto o casco afina embaixo d'água
const caixa = (x, y, z, x0, x1, y0, y1, hz) => { const a = Math.max(x0 - x, x - x1), b = Math.max(y0 - y, y - y1), c = Math.abs(z) - hz; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(0, Math.max(a, b, c)); };
function lado(x, y, z) { // distância até o costado (negativa por dentro)
  const X = lim(x, N.popa, N.proa - .02), Y = Math.max(y, -N.calado + .02), e = .15, w = (a, b) => largura(a) * perfil(b), W = w(X, Y), ax = (w(Math.min(N.proa - .02, X + e), Y) - w(Math.max(N.popa, X - e), Y)) / (2 * e), ay = (w(X, Y + e) - w(X, Y - e)) / (2 * e), d = (Math.abs(z) - W) / Math.sqrt(1 + ax * ax + ay * ay), fora = Math.max(N.popa - x, x - N.proa + .02, 0);
  return fora > 0 ? Math.hypot(fora, Math.max(0, d)) : Math.max(d, N.popa - x);
}
const junta = (a, b) => { const d = Math.hypot(Math.max(a, 0), Math.max(b, 0)); return d + Math.min(0, Math.max(a, b)); };
export function distParede(x, y, z) { // para a câmera: só o casco e as paredes grandes
  const s = lado(x, y, z); let d = junta(s, Math.max(y - N.conves, -N.calado - y)); if (x < N.tomba + 3) d = Math.min(d, junta(junta(s, Math.max(y - N.alto, N.alto - N.laje - y)), x - N.tomba), junta(junta(Math.abs(s + N.grossa) - N.grossa, Math.max(N.conves - y, y - N.alto)), x - N.tomba), caixa(x, y, z, N.popa, N.popa + N.parede, N.conves - .2, N.alto, largura(N.popa))); return d;
}
export function distNavio(x, y, z) {
  const s = lado(x, y, z), topo = x < N.tomba ? N.alto : N.conves; let d = junta(s, Math.max(y - N.conves, -N.calado - y)); // casco até o convés
  // amurada: parede fina em volta, no convés e em cima do tombadilho
  { const a = Math.abs(s + N.grossa) - N.grossa; d = Math.min(d, junta(junta(a, Math.max(N.conves - .2 - y, y - N.conves - N.amurada)), N.tomba - x)); if (x < N.tomba + 3) d = Math.min(d, junta(junta(a, Math.max(N.conves - y, y - N.alto - N.amurada * .7)), x - N.tomba)); }
  // tombadilho: a laje de cima; embaixo dela fica a cozinha, aberta para o convés
  if (x < N.tomba + 3) { d = Math.min(d, junta(junta(s, Math.max(y - N.alto, N.alto - N.laje - y)), x - N.tomba)); d = Math.min(d, caixa(x, y, z, N.popa, N.popa + N.parede, N.conves - .2, N.alto, largura(N.popa))); }
  if (y > 1 && y < 5) for (const [a, b, c, e, h] of COISAS) d = Math.min(d, caixa(x, y, z - b, a - c, a + c, N.conves - .1, N.conves + h, e));
  for (const [a, b, h] of MASTROS) { const pe = a < N.tomba ? N.alto : N.conves; if (y > pe - 1) d = Math.min(d, junta(Math.hypot(x - a, z - b) - .3, y - h)); }
  return d;
}
// mastros, barris, caixotes e a mesa da cozinha: [x, z, meio x, meio z, altura]
export const MASTROS = [[1, 0, 17], [8.6, 0, 14.5], [-11.4, 0, 14]], COISAS = [[6.6, .5, .36, .36, .55], [-.6, -1.0, .36, .36, .55], [-6.4, 1.2, .36, .36, .55], [4.0, -.6, .42, .42, .6], [-3.2, .6, .42, .42, .6], [-10.6, -2.2, .42, .42, .6], [-12.6, .6, .75, 1.1, .75]];
// chão onde se pisa: o convés
export const noConves = (x, z, folga = .9) => x > N.popa + 1 && x < N.proa - 3 && Math.abs(z) < largura(x) - folga;

// ---------- comida ----------
export const COMIDAS = { chucrute: { nome: 'chucrute', o: 'o chucrute', val: 45, fase: 3 }, carne: { nome: 'carne', o: 'a carne', val: 60, fase: 3 }, pernil: { nome: 'pernil gigante', o: 'o PERNIL GIGANTE', val: 130, fase: 3 } }, COMIDA_VOLTA = 180;
export const criarComidas = () => [['chucrute', 6.6, .75, .5], ['chucrute', -.6, .75, -1.0], ['chucrute', -6.4, .75, 1.2], ['carne', 4.0, .95, -.6], ['carne', -3.2, .95, .6], ['carne', -10.6, .95, -2.2], ['pernil', -12.6, 1.05, .6]].map(([k, x, y, z], id) => ({ id, k, x, y: N.conves + y, z, volta: 0, dono: null }));
export const pegada = (s) => 1.15 + .75 * s; // de quão perto o polvo alcança a comida
export const temComida = (c, t) => !c.dono && c.volta <= t;

// ---------- piratas ----------
export const PIRATA = { anda: 1.0, corre: 2.1, ve: 10, guarda: 3.4, alcance: 2.1, avisa: .8, bate: .28, descansa: 1.3, cego: 5, max: 2 };
export const criarPiratas = () => [[8, -1.2], [2.4, 1.6], [-4.2, -1.8], [-9.6, 1.2]].map(([x, z], id) => ({ id, x, z, px: x, pz: z, a: id * 1.7, est: 'ronda', t: id * .9, alvo: null, v: 0, rx: x, rz: z }));
const gira = (p, a, k) => { let d = a - p.a; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; p.a += lim(d, -k, k); return Math.abs(d); };
function anda(p, x, z, vel, dt) { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); p.v = 0; if (l < .15) return true; gira(p, Math.atan2(dx, dz), 7 * dt); const m = Math.min(l, vel * dt), nx = p.x + dx / l * m, nz = p.z + dz / l * m; if (noConves(nx, nz, .7)) { p.x = nx; p.z = nz; p.v = vel; } else if (noConves(nx, p.z, .7)) { p.x = nx; p.v = vel; } else if (noConves(p.x, nz, .7)) { p.z = nz; p.v = vel; } return false; }
// braço solto no convés: fica pulando de um lado para o outro, com os piratas atrás, e no fim salta no mar. Conta pura: igual nos dois tablets
export const ISCA = { dura: 14.4, salto: 1.7, voa: .55, cai: 1.1, corre: 2.9 };
export function saltoBraco(b, i, t, o) { // b: onde foi solto {x, y, z}
  let x = b.x, y = b.y, z = b.z, ax = x, ay = y, az = z; const fim = t >= ISCA.dura, n = Math.floor(Math.min(t, ISCA.dura - .01) / ISCA.salto) + 1, chao = N.conves + .16;
  for (let k = 1; k <= n; k++) { ax = x; ay = y; az = z; const a = i * 1.7 + k * 2.2; x += Math.cos(a) * 3.8; z += Math.sin(a) * 2.6; if (x > 8 || x < -7.5) x = lim(ax - Math.cos(a) * 3.8, -7.5, 8); z = lim(z, -2.6, 2.6); y = chao; }
  if (fim) { const u = Math.min(1, (t - ISCA.dura) / ISCA.cai), l = z < 0 ? -1 : 1; o.x = x; o.z = mix(z, l * 8.5, u); o.y = mix(y, -.6, u * u) + 3 * u * (1 - u); return u < 1; }
  const u = Math.min(1, (t - (n - 1) * ISCA.salto) / ISCA.voa); o.x = mix(ax, x, u); o.z = mix(az, z, u); o.y = mix(ay, y, u) + 5 * u * (1 - u); return true;
}
// alvos: polvos no espaço do navio {id, x, y, z, r, some (camuflado e parado), livre (não leva paulada agora)}. Devolve quem levou paulada e para que lado cai.
export function passoPirata(ps, alvos, dt, iscas = []) { // iscas: braços soltos no convés {x, z}. Enquanto houver um, ninguém liga para os polvos
  const batidas = [], vistos = alvos.filter((o) => !o.livre && o.y > .3 && o.y < N.conves + 2.6 && x0(o)), aBordo = vistos.filter((o) => o.y > N.conves - .1), d2 = (p, o) => Math.hypot(o.x - p.x, o.z - p.z), ve = (p, o, R) => d2(p, o) < (o.some ? 1.1 : R);
  for (const p of ps) {
    p.t += dt; let o = vistos.find((q) => q.id === p.alvo);
    if (p.est === 'cego') { p.v = 0; p.a += Math.sin(p.t * 5) * dt * 3; if (p.t > PIRATA.cego) { p.est = 'ronda'; p.t = 0; } p.isca = false; continue; }
    if (iscas.length || p.isca) {
      let b = null; for (const q of iscas) if (!b || d2(p, q) < d2(p, b)) b = q; if (!b) { p.isca = false; p.est = 'ronda'; p.t = 0; continue; }
      if (!p.isca) { p.isca = true; p.alvo = null; p.est = 'doido'; p.t = 0; } p.v = 0;
      if (p.est === 'arma') { gira(p, Math.atan2(b.x - p.x, b.z - p.z), 6 * dt); if (p.t > .4) { p.est = 'bate'; p.t = 0; } } else if (p.est === 'bate') { if (p.t > PIRATA.bate) { p.est = 'doido'; p.t = 0; } } else if (d2(p, b) < 1.9 && p.t > .3) { p.est = 'arma'; p.t = 0; } else anda(p, b.x, b.z, ISCA.corre, dt);
      continue;
    }
    if (p.est === 'arma') { p.v = 0; if (o && p.t < PIRATA.avisa * .7) gira(p, Math.atan2(o.x - p.x, o.z - p.z), 3.2 * dt); if (p.t >= PIRATA.avisa) { p.est = 'bate'; p.t = 0; p.bateu = false; } continue; }
    if (p.est === 'bate') { p.v = 0; if (!p.bateu && p.t > .1) { p.bateu = true; for (const q of aBordo) { let a = Math.atan2(q.x - p.x, q.z - p.z) - p.a; a -= Math.round(a / (Math.PI * 2)) * Math.PI * 2; if (d2(p, q) < PIRATA.alcance + q.r && Math.abs(a) < .75 && !batidas.some((b) => b.id === q.id)) batidas.push({ id: q.id, lado: Math.abs(q.z) > .4 ? Math.sign(q.z) : Math.sign(Math.cos(p.a)) || 1, pirata: p.id }); } } if (p.t > PIRATA.bate) { p.est = 'descansa'; p.t = 0; } continue; }
    if (p.est === 'descansa') { p.v = 0; if (p.t > PIRATA.descansa) { p.est = 'ronda'; p.t = 0; p.alvo = null; } continue; }
    if (o && !ve(p, o, PIRATA.ve * 1.4)) { o = null; p.alvo = null; p.est = 'ronda'; }
    if (!o) { const caca = ps.filter((q) => q !== p && q.alvo !== null).length, R = caca >= PIRATA.max ? PIRATA.guarda : PIRATA.ve; let m = 1e9; for (const q of vistos) if (ve(p, q, R) && d2(p, q) < m) { m = d2(p, q); o = q; } p.alvo = o ? o.id : null; }
    if (o) { p.est = 'corre'; if (d2(p, o) < PIRATA.alcance * .85 + o.r && o.y > N.conves - 1.2) { p.est = 'arma'; p.t = 0; } else anda(p, o.x, o.z, PIRATA.corre, dt); continue; }
    p.est = 'ronda'; if (anda(p, p.rx, p.rz, PIRATA.anda, dt) || p.t > 6) { if (p.t > 2.5) { p.t = 0; const a = (p.n = (p.n || 0) + 1) * 2.4 + p.id; p.rx = p.px + Math.cos(a) * 1.8; p.rz = p.pz + Math.sin(a) * 1.6; } }
  }
  for (const p of ps) for (const q of ps) if (q.id > p.id) { const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1; if (l < .9) { const k = (.9 - l) / 2 / l; if (noConves(p.x - dx * k, p.z - dz * k, .7)) { p.x -= dx * k; p.z -= dz * k; } if (noConves(q.x + dx * k, q.z + dz * k, .7)) { q.x += dx * k; q.z += dz * k; } } }
  for (const p of ps) for (const [a, b, r] of [...MASTROS.slice(0, 2).map((m) => [m[0], m[1], .75]), ...COISAS.map((c) => [c[0], c[1], Math.max(c[2], c[3]) + .35])]) { const dx = p.x - a, dz = p.z - b, l = Math.hypot(dx, dz) || .01; if (l < r) { const nx = a + dx / l * r + dz / l * .04, nz = b + dz / l * r - dx / l * .04; if (noConves(nx, nz, .5)) { p.x = nx; p.z = nz; } } } // dá a volta no mastro e nos caixotes
  return batidas;
}
const x0 = (o) => o.x > N.popa && o.x < N.proa && Math.abs(o.z) < largura(o.x) + 1.4; // quem escala o casco já é visto
export function cegar(ps, x, z, r) { let n = 0; for (const p of ps) if (Math.hypot(p.x - x, p.z - z) < r) { p.est = 'cego'; p.t = 0; p.alvo = null; n++; } return n; }
