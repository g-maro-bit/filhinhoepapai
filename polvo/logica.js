// Regras do jogo (sem tela): crescer, poderes, peixes e predadores.
import { rng, passo, mix } from './ruido.js';
export const FASES = ['Filhote', 'Jovem', 'Adulto', 'Gigante'], PASSOS = [0, 90, 450, 1850], TAMS = [.55, .80, 1.10, 1.55], META = PASSOS[3];
export const PEIXES = { // comida: quanto alimenta e em que fase dá para pegar
  palhaco: { nome: 'peixe-palhaço', val: 8, fase: 0, foge: 1.5 }, amarelo: { nome: 'tang-amarelo', val: 10, fase: 0, foge: 2.0 }, fuzileiro: { nome: 'fuzileiro', val: 9, fase: 0, foge: 2.2 },
  borboleta: { nome: 'peixe-borboleta', val: 12, fase: 0, foge: 2.0 }, cirurgiao: { nome: 'cirurgião-azul', val: 14, fase: 0, foge: 2.3 }, anjo: { nome: 'anjo-imperador', val: 24, fase: 1, foge: 2.6 }, papagaio: { nome: 'peixe-papagaio', val: 32, fase: 1, foge: 2.8 }, caranguejo: { nome: 'caranguejo', val: 15, fase: 0, foge: 1.7 },
};
// fase: a partir de qual fase o polvo consegue caçar; vida: quantos botes; q: quantos no mar; a/b: profundidade
export const PREDADORES = {
  tubarao: { nome: 'tubarão', dano: 34, vel: 4.8, cruza: 1.9, ve: 15, r: 1.5, fase: 2, vida: 4, forca: 130, val: 130, q: 8, a: 11, b: 40, R: 20, grande: true },
  barracuda: { nome: 'barracuda', um: 'Uma', dano: 22, vel: 5.2, cruza: 1.7, ve: 12, r: .9, fase: 2, vida: 2, val: 45, q: 14, a: 6, b: 28, R: 12 },
  moreia: { nome: 'moreia', um: 'Uma', dano: 20, vel: 3.6, cruza: .5, ve: 6.5, r: .9, fase: 2, vida: 1, val: 38, q: 18, a: 4, b: 20, R: 1.8 },
  garoupa: { nome: 'garoupa', um: 'Uma', dano: 18, vel: 3.7, cruza: .8, ve: 8, r: 1.0, fase: 2, vida: 2, val: 55, q: 12, a: 6, b: 24, R: 6 },
  martelo: { nome: 'tubarão-martelo', dano: 38, vel: 5.0, cruza: 2.1, ve: 17, r: 1.6, fase: 3, vida: 4, forca: 170, val: 160, q: 6, a: 16, b: 44, R: 24, grande: true },
  tigre: { nome: 'tubarão-tigre', dano: 42, vel: 4.7, cruza: 1.8, ve: 16, r: 1.7, fase: 3, vida: 5, forca: 200, val: 190, q: 4, a: 14, b: 44, R: 22, grande: true },
  branco: { nome: 'tubarão-branco', dano: 55, vel: 5.4, cruza: 2.3, ve: 20, r: 2.0, fase: 3, vida: 6, forca: 320, val: 260, q: 3, a: 24, b: 60, R: 30, grande: true },
};
export const podeCacar = (o, k, junto = false) => faseDe(o.comeu) + (junto && PREDADORES[k].grande ? 1 : 0) >= PREDADORES[k].fase; // com o amigo por perto, dá para encarar um tubarão uma fase antes
export const faseTam = (s) => (s >= 1.53 ? 3 : s >= 1.09 ? 2 : s >= .79 ? 1 : 0);
export function ferir(p, id = null) { p.raiva = id; p.vida = Math.max(1, p.vida - 1); p.est = 'tonto'; p.t = 5.2; p.alvo = null; } // o bote pegou: ele fica zonzo um instante e depois foge
export const RECARGA = { turbo: 2.6, tinta: 6, camo: 3, braco: 20 }, CAMO_DURA = 30, BRACO_CRESCE = 45;
export const novoPolvo = () => ({ vida: 100, fome: 80, comeu: 0, rec: { turbo: 0, tinta: 0, camo: 0, braco: 0 }, camo: 0, seco: 0 });
export const faseDe = (comeu) => (comeu >= PASSOS[3] ? 3 : comeu >= PASSOS[2] ? 2 : comeu >= PASSOS[1] ? 1 : 0);
export const progresso = (comeu) => { const f = faseDe(comeu); return f === 3 ? 1 : (comeu - PASSOS[f]) / (PASSOS[f + 1] - PASSOS[f]); }; // quanto falta para a próxima fase
export const tamanho = (comeu) => { const f = faseDe(comeu); return f === 3 ? TAMS[3] : mix(TAMS[f], TAMS[f + 1], progresso(comeu) * .86); };
export const ganho = (o, val, fase = 0) => val * [1, .35, .10, .04][Math.max(0, faseDe(o.comeu) - fase)] / (1 + .7 * progresso(o.comeu)); // e, quanto mais perto da próxima fase, menos cada presa rende: // presa pequena quase não faz crescer quem já é grande
export const alcance = (s) => 3.0 * s + .7;
export const podePegar = (o, k) => faseDe(o.comeu) >= PEIXES[k].fase;
export function comer(o, val, fase = 0) { const a = faseDe(o.comeu); o.comeu = Math.min(META, o.comeu + ganho(o, val, fase)); o.fome = Math.min(100, o.fome + val * 1.6 / (1 + a * .5)); o.vida = Math.min(100, o.vida + val * .6); return faseDe(o.comeu) > a; }
export function passar(o, dt, { ar = false, toca = false, pega = false } = {}) { // fome, fôlego fora d'água, recargas
  o.fome = Math.max(0, o.fome - dt * .32); o.seco = ar ? o.seco + dt : Math.max(0, o.seco - dt * 6);
  if (o.fome <= 0) o.vida = Math.max(12, o.vida - dt * 1.2); else if (o.fome > 35) o.vida = Math.min(100, o.vida + dt * (toca ? 5 : 1)); // a fome enfraquece, mas não derruba
  if (o.seco > 40) o.vida -= dt * 6;
  for (const k in o.rec) o.rec[k] = Math.max(0, o.rec[k] - dt); if (o.camo > 0) { o.camo = pega ? Math.max(.1, o.camo - dt) : o.camo - dt; /* não acaba no meio de uma captura */ if (o.camo <= 0) { o.camo = 0; o.rec.camo = RECARGA.camo; } }
}
export function usar(o, k) { if (o.rec[k] > 0) return false; if (k === 'camo') { if (o.camo > 0) { o.camo = 0; o.rec.camo = .8; return true; } o.camo = CAMO_DURA; return true; } o.rec[k] = RECARGA[k]; return true; }
export const machucar = (o, d) => { o.vida -= d; o.camo = 0; if (o.vida > 0) return false; o.vida = 100; o.fome = Math.max(50, o.fome); return true; };

// Peixes: o trajeto é conta pura do relógio comum, então os dois tablets veem o mesmo cardume no mesmo lugar.
export function criarCardumes(mundo, sem = 77) {
  const r = rng(sem), l = []; const por = (k, n, dmin, dmax, q, rr, alt) => { let t = 0; for (let c = 0; c < q && t < 6000; t++) { const x = (r() - .5) * 560, z = (r() - .5) * 560, p = -mundo.alt(x, z); if (Math.hypot(x, z) > 280 || p < dmin || p > dmax) continue; l.push({ k, n: n[0] + (r() * (n[1] - n[0] + 1) | 0), x, z, alt: alt[0] + r() * (alt[1] - alt[0]), rr: rr * (.7 + r() * .6), w: (.10 + r() * .07) * (r() < .5 ? -1 : 1), f: r() * 6.28, s: r() * 1e6 | 0 }); c++; } };
  por('fuzileiro', [16, 26], 4, 30, 46, 7, [2, 5]); por('amarelo', [4, 8], 2.4, 16, 60, 3.5, [.6, 1.8]); por('cirurgiao', [4, 7], 3, 18, 56, 4, [.7, 2]); por('borboleta', [2, 3], 2.4, 16, 60, 2.6, [.5, 1.5]); por('palhaco', [2, 4], 2.4, 14, 50, .9, [.4, .8]); por('anjo', [1, 2], 4, 22, 44, 4, [.8, 2]); por('papagaio', [1, 3], 4, 22, 44, 5, [.8, 2]);
  por('caranguejo', [1, 3], 1.6, 20, 110, 2.2, [0, 0]);
  for (const [ang, d, k, n] of [[1.6, 5, 'caranguejo', 2], [3.3, 7, 'caranguejo', 2], [.9, 4, 'amarelo', 6], [2.4, 5, 'borboleta', 3], [4, 6, 'palhaco', 3], [5.4, 7, 'cirurgiao', 5]]) l.push({ k, n, x: mundo.inicio.x + Math.cos(ang) * d, z: mundo.inicio.z + Math.sin(ang) * d, alt: 1, rr: 2.4, w: .12, f: ang, s: 100 + n }); // sempre tem comida perto da toca
  // moradores do naufrágio: três cardumes em volta e dois lá dentro (y fixo)
  for (const [k, n, x, y, z, rr, f] of [['fuzileiro', 26, 12, 0, 2, 9, 1], ['cirurgiao', 7, -20, 0, 5, 6, 2], ['anjo', 2, 24, 0, -9, 4, 3], ['amarelo', 7, 11.7, 3.6, 0, 1.1, 4], ['borboleta', 3, -11, 8.9, 0, .5, 5]]) { const p = mundo.nav.mundoDe(x, y, z); l.push({ k, n, x: p.x, z: p.z, y: y ? p.y : undefined, alt: 2, rr, w: .12, f, s: 900 + f }); }
  let id = 0; for (const c of l) { const q = rng(c.s); c.id0 = id; id += c.n; c.p = Array.from({ length: c.n }, () => { const a = q() * 6.28, b = Math.sqrt(q()), e = c.n > 10 ? 1.7 : c.n > 3 ? .9 : .6; return { x: Math.cos(a) * b * e * 1.5, y: (q() - .5) * e, z: Math.sin(a) * b * e, f: q() * 6.28, w: .5 + q() * .6, t: .8 + q() * .4 }; }); } l.total = id; return l;
}
export function lugarPeixe(c, i, t, mundo, o) { // escreve o.x,y,z
  if (c.k === 'caranguejo') { const p = c.p[i], a = c.f + p.f + c.w * .7 * (t + 2.6 * Math.sin(t * .38 + p.f)), R = c.rr * (.5 + p.w * .5); o.x = c.x + Math.cos(a) * R; o.z = c.z + Math.sin(a) * R; o.y = mundo.topoPedra(o.x, o.z) + .08; return o; } // anda, para, anda
  const p = c.p[i], a = c.f + t * c.w * 2 / Math.max(1, c.rr * .45) + .5 * Math.sin(t * .13 + c.f * 3), R = c.rr * (1 + .35 * Math.sin(t * .09 + c.f)), ca = Math.cos(a), sa = Math.sin(a), d = p.x + .25 * Math.sin(t * p.w + p.f), e = p.z + .2 * Math.cos(t * p.w * .8 + p.f);
  o.x = c.x + ca * (R + e) - sa * d * Math.sign(c.w); o.z = c.z + sa * (R + e) * .85 + ca * d * Math.sign(c.w); o.y = Math.min(-.35, (c.y ?? mundo.topoLargo(o.x, o.z) + c.alt) + p.y + .15 * Math.sin(t * .7 * p.w + p.f)); return o;
}
// Visita aos ossos: quando só sobra o esqueleto, caranguejos saem da areia um por um, vão andando até ele, beliscam os restos e no fim vão embora.
// Também é conta pura do relógio comum: basta os dois tablets saberem a hora em que sobraram os ossos.
export const OSSOS_DURA = 210, VISITAS = 7;
export const grupoVisita = (dono, id0) => ({ k: 'caranguejo', n: VISITAS, dono, visita: null, fim: 0, x: 1e6, z: 1e6, id0, p: Array.from({ length: VISITAS }, () => ({ t: 1 })) });
const andou = (v, q) => v.vel * (q + .85 * (Math.sin(q * 1.3 + v.f) - Math.sin(v.f)) / 1.3); // anda, quase para, anda
// o: esqueleto deitado {x,z,dx,dz}; lugares: [{ao, lado, fora, folga}] em metros, onde cabe um caranguejo com as garras nos ossos
export function chamarCaranguejos(c, o, lugares, t0, mundo) {
  const r = rng(c.dono * 977 + 31), h = Math.hypot(o.dx, o.dz) || 1, ax = o.dx / h, az = o.dz / h, noNavio = mundo.nav.dentro(o.x, o.z), livre = (x, z) => mundo.livre(x, z, .15) && mundo.alt(x, z) < -.6 && (noNavio || !mundo.nav.dentro(x, z, .5, .5)); c.x = o.x; c.z = o.z; c.fim = t0 + OSSOS_DURA;
  c.visita = c.p.map((p, i) => {
    const l = lugares[i % lugares.length], nx = -az * l.lado, nz = ax * l.lado, x = o.x + ax * l.ao + nx * l.fora, z = o.z + az * l.ao + nz * l.fora, longe = i < 2 ? 4.5 : 6 + r() * 2.5; let m = null;
    for (let n = 0; n < 14; n++) { const a = (r() - .5) * 2.2, ux = nx * Math.cos(a) - nz * Math.sin(a), uz = nz * Math.cos(a) + nx * Math.sin(a); let D = 1.5; while (D < longe && livre(x + ux * (D + .5), z + uz * (D + .5))) D += .5; if (!m || D > m.D) m = { ux, uz, D }; if (D >= longe) break; } // vem por onde não há pedra
    const v = { ...m, x, z, ax, az, nx, nz, vel: .50 + r() * .16, f: r() * 6.28, curva: (r() - .5) * .9, nasce: t0 + 2.5 + i * 8 + i * i * .7 + r() * 3, per: 9 + r() * 5, passa: l.folga, sai: c.fim - 27 + i * 1.5 }; let q = 0; while (andou(v, q) < v.D) q += .1; v.chega = v.nasce + 1.2 + q; p.t = .85 + r() * .4; return v;
  });
}
const FOGE = 3.4; // no fim, quanto anda antes de se enterrar de novo
export const visitaNaTela = (c, i, t) => { const v = c.visita?.[i]; return !!v && t > v.nasce && t < v.sai + 8.5; };
export function lugarVisita(c, i, t, mundo, o) { // escreve x,y,z, a direção do lado do corpo (dx,dy,dz), quanto está enterrado e quanto está comendo (0 a 1)
  const v = c.visita[i], D = Math.min(FOGE, v.D); let s = 0, vira = 1, ao = 0, come = 0, fundo = 0;
  if (t < v.chega) { s = Math.max(0, v.D - andou(v, Math.max(0, t - v.nasce - 1.2))); vira = 1 - passo(.1, .8, s); fundo = 1 - passo(0, 1.4, t - v.nasce); }
  else if (t < v.sai) { // belisca um pouco, dá uns passinhos de lado, belisca de novo
    const q = t - v.chega, k = Math.floor(q / v.per), u = q - k * v.per, l = (n) => (n > 0 ? Math.sin(n * 2.4 + v.f) * v.passa : 0); ao = mix(l(k - 1), l(k), passo(.3, 1.6, u)) * (1 - passo(v.sai - 1.5, v.sai, t)); come = passo(k ? 1.6 : .2, k ? 2.3 : .9, u) * (1 - passo(v.per - .5, v.per, u)) * (1 - passo(v.sai - 2, v.sai - 1.4, t)); }
  else { const q = t - v.sai; s = Math.min(D, q * .62); vira = 1 - passo(0, .8, s); fundo = passo(D / .62 + .3, D / .62 + 2, q); }
  const w = Math.sin(Math.min(1, s / v.D) * Math.PI) * v.curva; o.x = v.x + v.ux * s - v.uz * w + v.ax * ao; o.z = v.z + v.uz * s + v.ux * w + v.az * ao;
  const fx = -v.nz, fz = v.nx, sg = v.ux * fx + v.uz * fz < 0 ? -1 : 1, dx = mix(v.ux * sg, fx, vira), dz = mix(v.uz * sg, fz, vira), n = Math.hypot(dx, dz) || 1; o.dx = dx / n; o.dz = dz / n; // anda de lado; perto dos ossos gira e fica de frente para eles
  const a = mundo.topoPedra(o.x + o.dx * .22, o.z + o.dz * .22), b = mundo.topoPedra(o.x - o.dx * .22, o.z - o.dz * .22); o.dy = Math.max(-.6, Math.min(.6, (a - b) / .44)); o.fundo = fundo * .26; o.y = mundo.topoPedra(o.x, o.z) + .08 - o.fundo; o.come = come; return o;
}
// Baleias: duas no mar inteiro, uma de cada lado do mapa, dando a volta pela água funda. Conta pura do relógio comum.
export const BALEIAS = 2, TAM_BALEIA = 60, VEL_BALEIA = 3.2, CALMA = 2.1; // CALMA: bicho grande se mexe mais devagar
const LISURA = 6, RMAX = 284;
export function criarRota(mundo) {
  const N = 120, raios = []; for (let r = 150; r <= RMAX; r += 4) raios.push(r);
  const fundo = Array.from({ length: N }, (_, i) => raios.map((r) => { const a = i / N * 2 * Math.PI, x = Math.cos(a) * r, z = Math.sin(a) * r; if (mundo.nav.dentro(x, z, 14, 9) || Math.hypot(x - mundo.inicio.x, z - mundo.inicio.z) < 16) return -60; /* longe do navio e da casa do polvo */ let d = 99; for (const q of [-7, 0, 7]) for (const l of [-10, 0, 10]) d = Math.min(d, -mundo.topoLargo(x + Math.cos(a) * q - Math.sin(a) * l, z + Math.sin(a) * q + Math.cos(a) * l)); return d; })); // onde a barriga da baleia passaria
  const custo = fundo.map((f, i) => f.map((_, k) => { const d = fundo[i][k]; return d < 21 ? (21 - d) * (21 - d) * 3 : 0; }));
  let s0 = raios.map(() => 0), cam = Array(N); const de = []; for (let i = 0; i < 3 * N; i++) { const n = [], w = []; for (let k = 0; k < raios.length; k++) { let b = 1e12, m = 0; for (let j = Math.max(0, k - 3); j <= Math.min(raios.length - 1, k + 3); j++) { const c = s0[j] + (k - j) * (k - j) * LISURA; if (c < b) { b = c; m = j; } } n.push(b + custo[i % N][k]); w.push(m); } s0 = n; de.push(w); } let k = s0.indexOf(Math.min(...s0)); for (let i = 3 * N - 1; i >= N; i--) { if (i < 2 * N) cam[i % N] = raios[k]; k = de[i][k]; } // três voltas, fica a do meio: fecha sem emenda
  const liso = (l, n, f = 1) => { for (let v = 0; v < n; v++) l = l.map((x, i) => (l[(i + l.length - f) % l.length] + 2 * x + l[(i + f) % l.length]) / 4); return l; }; cam = liso(cam, 4);
  const pt = (a) => { const q = ((a % 1) + 1) % 1 * N, i = Math.floor(q), t = q - i, g = (n) => cam[(i + n + N) % N], r = .5 * (2 * g(0) + (g(1) - g(-1)) * t + (2 * g(-1) - 5 * g(0) + 4 * g(1) - g(2)) * t * t + (3 * g(0) - g(-1) - 3 * g(1) + g(2)) * t * t * t); return [Math.cos(a * 2 * Math.PI) * r, Math.sin(a * 2 * Math.PI) * r]; };
  const F = 4000, ac = [0]; let [ax, az] = pt(0); for (let i = 1; i <= F; i++) { const [x, z] = pt(i / F); ac.push(ac[i - 1] + Math.hypot(x - ax, z - az)); ax = x; az = z; } const L = ac[F], K = Math.round(L / 3), p = []; for (let i = 0, j = 0; i < K; i++) { const s = i / K * L; while (ac[j + 1] < s) j++; p.push(pt((j + (s - ac[j]) / (ac[j + 1] - ac[j])) / F)); }
  let chao = p.map(([x, z], i) => { const q = p[(i + 1) % K], h = Math.hypot(q[0] - x, q[1] - z), nx = -(q[1] - z) / h, nz = (q[0] - x) / h; return Math.max(...[-19, -13, -7, -3.5, 0, 3.5, 7, 13, 19].map((d) => mundo.topoLargo(x + nx * d, z + nz * d))); }); const alto = chao.map((_, i) => { let m = -99; for (let k = -11; k <= 11; k++) m = Math.max(m, chao[(i + k + K) % K]); return m; }); chao = liso(alto, 40);
  const y = liso(chao.map((c, i) => Math.min(-4.0, Math.max(c + 10.8, -14 + 3.5 * Math.sin(i / K * 2 * Math.PI * 6)))), 30); let casa = 0, m = 1e9; p.forEach(([x, z], i) => { const d = Math.hypot(x - mundo.inicio.x, z - mundo.inicio.z); if (d < m) { m = d; casa = i; } }); return { L, K, x: p.map((q) => q[0]), z: p.map((q) => q[1]), y, chao, casa: casa / K * L, perto: m };
}
export function lugarBaleia(rota, i, t, o) { // a primeira passa perto da casa do polvo uns três minutos depois do começo
  const em = (v, s) => { const q = ((s / rota.L % 1) + 1) % 1 * rota.K, k = Math.floor(q), u = q - k, g = (n) => v[(k + n + rota.K) % rota.K]; return .5 * (2 * g(0) + (g(1) - g(-1)) * u + (2 * g(-1) - 5 * g(0) + 4 * g(1) - g(2)) * u * u + (3 * g(0) - g(-1) - 3 * g(1) + g(2)) * u * u * u); }, s = rota.casa + (t - 170) * VEL_BALEIA + i * rota.L / BALEIAS;
  o.x = em(rota.x, s); o.y = em(rota.y, s); o.z = em(rota.z, s); const D = 14, fx = em(rota.x, s + D), fz = em(rota.z, s + D), bx = em(rota.x, s - D), bz = em(rota.z, s - D), h = Math.hypot(fx - bx, fz - bz) || 1; o.dx = (fx - bx) / h; o.dz = (fz - bz) / h; o.dy = (em(rota.y, s + D) - em(rota.y, s - D)) / h; const cv = (fx + bx - 2 * o.x) * -o.dz + (fz + bz - 2 * o.z) * o.dx; o.rola = Math.max(-.3, Math.min(.3, cv * .06)) + .04 * Math.sin(t * .2 + i); return o;
}
export function bocaBaleia(i, t, o) { // de vez em quando abre a boca, a garganta incha de água com plâncton, e ela fecha e filtra devagar
  const P = 34; let u = (((t / CALMA + i * 14 + 10) % P) + P) % P; o.abre = passo(0, 2.4, u) * (1 - passo(5.4, 8, u)); o.papo = passo(1, 5, u) * (1 - passo(8.5, 18, u)); o.tg = u > P - 14 ? u - P : u; return o;
}
// desvio de fuga: soma a um peixe conforme os polvos por perto ({x,y,z,vel,camo,toca,alc})
// sem camuflagem ele percebe o polvo antes de o braço alcançar (nadando rápido, de mais longe ainda); camuflado, o polvo passa despercebido
// agua: a corrente empurra o cardume para o lado e ele volta quando ela afrouxa
export const FUGA = 12;
export function fugir(f, x, y, z, polvos, foge, dt, agua = null) {
  let ax = 0, ay = 0, az = 0; for (const o of polvos) { if (o.toca) continue; const dx = x + f.x - o.x, dy = y + f.y - o.y, dz = z + f.z - o.z, d = Math.hypot(dx, dy, dz) || 1, r = o.camo ? .5 : (o.alc || 2) + foge * (.5 + Math.min(1.7, o.vel * .19)); if (d < r) { const k = (o.camo ? 1 - d / r : Math.min(1, 1.6 * (1 - d / r))) * FUGA * foge / d; ax += dx * k; ay += dy * k * .5; az += dz * k; } }
  const wx = agua ? agua.x * 1.7 : 0, wy = agua ? agua.y * 1.7 : 0, wz = agua ? agua.z * 1.7 : 0; f.vx = (f.vx + (ax + wx) * dt - f.x * 1.1 * dt) * Math.exp(-1.6 * dt); f.vy = (f.vy + (ay + wy) * dt - f.y * 1.1 * dt) * Math.exp(-1.6 * dt); f.vz = (f.vz + (az + wz) * dt - f.z * 1.1 * dt) * Math.exp(-1.6 * dt); f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; return Math.hypot(ax, ay, az);
}

// Predadores: só quem criou a sala simula; o outro recebe as posições.
export function criarPredadores(mundo, sem = 5) {
  const r = rng(sem), l = []; const por = (k, q, a, b) => { let t = 0, c = 0; while (c < q && t++ < 8000) { const x = (r() - .5) * 520, z = (r() - .5) * 520, p = -mundo.alt(x, z); if (p < a || p > b || Math.hypot(x, z) > 265 || Math.hypot(x - mundo.inicio.x, z - mundo.inicio.z) < 48) continue; l.push(novoPred(k, x, mundo.topo(x, z) + (k === 'moreia' ? .5 : 3.5), z, r)); c++; } };
  for (const k in PREDADORES) por(k, PREDADORES[k].q, PREDADORES[k].a, PREDADORES[k].b); return l.map((p, i) => ({ ...p, id: i }));
}
const novoPred = (k, x, y, z, r) => ({ k, x, y, z, cx: x, cz: z, dx: 1, dy: 0, dz: 0, v: 1, a: r() * 6.28, est: 'ronda', t: 0, alvo: null, vida: PREDADORES[k].vida, morto: 0 });
// alvos: [{id,x,y,z,camo,toca,ar,imune}], iscas: braços soltos, nuvens: tinta. Devolve quem foi mordido.
export function passoPredador(p, alvos, iscas, nuvens, dt, mundo, agua = null) {
  if (p.luta) return null; const E = PREDADORES[p.k]; p.t += dt; let mordida = null, tx, ty, tz, vel = E.cruza; const dist = (o) => Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z);
  if (p.est !== 'tonto' && p.est !== 'volta') for (const n of nuvens) if (dist(n) < n.r + 1.2) { p.est = 'tonto'; p.t = 0; break; }
  const isca = iscas.filter((i) => dist(i) < 24).sort((a, b) => dist(a) - dist(b))[0];
  if (isca && (p.est === 'caca' || p.est === 'ronda')) { p.est = 'isca'; p.t = 0; }
  const ve = (o) => !o.toca && !o.ar && !o.imune && !(o.fase > E.fase) && dist(o) < (o.camo ? 1.6 : E.ve) && -mundo.alt(o.x, o.z) > (p.k === 'moreia' ? 2 : 4.2);
  if (p.est === 'ronda') { const o = alvos.filter(ve).sort((a, b) => dist(a) - dist(b))[0]; if (o && p.t > 1.5) { p.est = 'caca'; p.t = 0; p.alvo = o.id; } }
  if (p.est === 'caca') { const o = alvos.find((a) => a.id === p.alvo); const longe = Math.hypot(p.x - p.cx, p.z - p.cz) > (p.k === 'moreia' ? 14 : p.k === 'garoupa' ? 22 : 48); if (!o || o.toca || o.ar || o.imune || (o.camo && dist(o) > 2) || dist(o) > E.ve * 1.7 || p.t > 14 || longe) { p.est = 'volta'; p.t = 0; } else { tx = o.x; ty = o.y; tz = o.z; vel = E.vel * mix(.55, 1, passo(0, 1.2, p.t)); if (dist(o) < E.r) { mordida = o.id; p.est = 'volta'; p.t = 0; } } }
  if (p.est === 'isca') { if (!isca || p.t > 26) { p.est = 'volta'; p.t = 0; } else { tx = isca.x; ty = isca.y; tz = isca.z; vel = dist(isca) < 1.3 ? .35 : E.vel * .95; if (dist(isca) < E.r + .5) isca.comido = (isca.comido || 0) + dt; } }
  if (p.est === 'tonto') { p.a += dt * 3.2; tx = p.x + Math.cos(p.a) * 3; ty = p.y; tz = p.z + Math.sin(p.a) * 3; vel = 1.3; if (p.t > 8) { p.est = p.raiva ? 'caca' : 'volta'; p.alvo = p.raiva; p.raiva = null; p.t = 0; } }
  if (p.est === 'volta') { tx = p.cx; tz = p.cz; ty = null; vel = E.cruza * 1.5; if (p.t > 7) { p.est = 'ronda'; p.t = 0; } }
  if (p.est === 'ronda') { const R = E.R; if (p.t > 25) { p.vida = E.vida; p.forca = E.forca; } p.a += dt * E.cruza / R; tx = p.cx + Math.cos(p.a + .25) * R; tz = p.cz + Math.sin(p.a + .25) * R * .8; ty = null; }
  const chao = mundo.topoLargo(p.x + p.dx * 2, p.z + p.dz * 2), folga = p.k === 'moreia' ? .35 : E.grande ? 1.3 : .8; if (ty === null || ty === undefined) ty = Math.min(-1.2, chao + (p.k === 'moreia' ? .5 : 3 + Math.sin(p.a * 2)));
  ty = Math.max(ty, chao + folga); if (p.k !== 'moreia') ty = Math.min(ty, -1);
  let ax = tx - p.x, ay = ty - p.y, az = tz - p.z; const d = Math.hypot(ax, ay, az) || 1; const g = 1 - Math.exp(-dt * (p.est === 'caca' || p.est === 'isca' ? 2.6 : 1.3)); p.dx += (ax / d - p.dx) * g; p.dy += (ay / d * .9 - p.dy) * g; p.dz += (az / d - p.dz) * g; const l = Math.hypot(p.dx, p.dy, p.dz) || 1; p.dx /= l; p.dy /= l; p.dz /= l;
  p.v += (vel - p.v) * (1 - Math.exp(-dt * 2)); p.x += p.dx * p.v * dt; p.y += p.dy * p.v * dt; p.z += p.dz * p.v * dt; if (agua) { p.x += agua.x * .5 * dt; p.y += agua.y * .5 * dt; p.z += agua.z * .5 * dt; } const min = mundo.topo(p.x, p.z) + folga * .6; if (p.y < min) p.y += (min - p.y) * Math.min(1, dt * 6); if (p.y > -.8) p.y = -.8;
  return mordida;
}
