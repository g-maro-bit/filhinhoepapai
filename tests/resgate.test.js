import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Matrix4, Quaternion, Vector3, Euler } from '../vendor/three.module.js';
import * as L from '../polvo/logica.js';
import * as P from '../polvo/pirata.js';
import * as R from '../polvo/resgate.js';
import { Mundo } from '../polvo/mundo.js';
import { Navio, ESC, ONDE, conves } from '../polvo/navio.js';
import { novoCorpo, passoCorpo } from '../polvo/movimento.js';
const b = readFileSync(new URL('../polvo/dados/mapa.bin', import.meta.url)), criar = () => new Mundo(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), mundo = criar(), rota = L.criarRota(mundo), DT = 1 / 30;

test('peças: seis, espalhadas, no fundo limpo, longe do navio, iguais nos dois tablets', () => {
  const l = R.lugaresPecas(mundo, L.criarPredadores(mundo)), m = R.lugaresPecas(criar(), L.criarPredadores(mundo)); assert.equal(l.length, 6); assert.deepEqual(l, m);
  l.forEach((p, i) => { assert.ok(p, R.PECAS[i].id); assert.ok(-mundo.alt(p.x, p.z) > 6.9 && mundo.livre(p.x, p.z, 2) && Math.hypot(p.x, p.z) < 266); for (const q of l) if (q !== p) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) >= 70); });
});
test('missão: uma peça por polvo, quem sai deixa a peça no fundo, e só com todas fica pronta', () => {
  const m = R.novoResgate(); assert.ok(R.escolhe(m, 0, 'a')); assert.ok(!R.escolhe(m, 0, 'b'), 'já tem quem vá'); assert.ok(R.pega(m, 0, 'a')); assert.ok(!R.pega(m, 1, 'a'), 'uma de cada vez'); assert.ok(!R.pega(m, 0, 'b'));
  R.esquece(m, 'a', { x: 1, y: -9, z: 2 }); assert.equal(m.dono[0], null); assert.deepEqual(m.solta[0], { x: 1, y: -9, z: 2 }); assert.ok(R.pega(m, 0, 'b')); assert.equal(R.poe(m, 'b'), 0); assert.ok(R.tem(m, 0) && !R.pega(m, 0, 'a'));
  for (let i = 1; i < 6; i++) { R.pega(m, i, 'a'); R.poe(m, 'a'); } assert.equal(m.bits, R.TODAS);
  assert.ok(!R.aperta(m, true), 'só levanta na fase certa'); m.fase = 1; let so = 0, dois = 0; while (!R.aperta(m, false)) so++; m.forca = 0; while (!R.aperta(m, true)) dois++; assert.ok(so < 30 && dois < so * .7, `${so} ${dois}`);
});
test('progresso guardado: soma o dos dois tablets e aguenta lixo', () => {
  const m = R.novoResgate({ bits: 3 }); assert.ok(R.junta(m, { bits: 12, fase: 0 })); assert.equal(m.bits, 15); assert.ok(R.junta(m, { bits: 0, fase: 2, vitorias: 3 })); assert.deepEqual(R.guardar(m), { viu: 0, bits: R.TODAS, fase: 2, vitorias: 3, frotas: 0 }); assert.ok(!R.junta(m, null)); assert.deepEqual(R.guardar(R.novoResgate({ bits: 'x', fase: 99 })), { viu: 0, bits: 0, fase: 2, vitorias: 0, frotas: 0 });
});
test('barco: sai do lugar, vira para o lado certo, dá a volta no mar e nunca fica preso', () => {
  const q = R.novoBarco(); assert.equal(R.aperto(mundo, q.x, q.z, q.a), 0, 'flutua onde estava'); for (let i = 0; i < 300; i++) R.passoBarco(q, 0, 1, DT, mundo); assert.ok(q.v > 7, `v ${q.v}`);
  { const w = R.novoBarco(), f = [Math.cos(w.a), -Math.sin(w.a)]; for (let i = 0; i < 90; i++) R.passoBarco(w, 1, 1, DT, mundo); const g = [Math.cos(w.a), -Math.sin(w.a)]; assert.ok(f[0] * g[1] - f[1] * g[0] > .1, 'leme para a direita vira para a direita'); }
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const w = R.novoBarco(); let andou = 0; for (let k = 0; k < 260; k++) { const le = r() * 2 - 1, mo = r() < .8 ? 1 : -1; for (let i = 0; i < 90; i++) { R.passoBarco(w, le, mo, DT, mundo); andou += Math.abs(w.v) * DT; } } assert.ok(R.aperto(mundo, w.x, w.z, w.a) < 1.5 && Math.hypot(w.x, w.z) < R.RAIO_MAR);
  // de onde quer que tenha encostado, algum comando tira o barco dali
  let presos = 0; for (let k = 0; k < 60; k++) { for (let i = 0; i < 240; i++) R.passoBarco(w, r() * .4 - .2, 1, DT, mundo); const x = w.x, z = w.z, a = w.a; let sai = 0; for (const [le, mo] of [[0, -1], [1, -1], [-1, -1], [1, 1], [-1, 1]]) { const c = { ...w }; for (let i = 0; i < 240; i++) R.passoBarco(c, le, mo, DT, mundo); sai = Math.max(sai, Math.hypot(c.x - x, c.z - z)); } if (sai < 5) presos++; for (let i = 0; i < 300; i++) R.passoBarco(w, k % 2 ? 1 : -1, -1, DT, mundo); } assert.equal(presos, 0); assert.ok(andou > 1000, `andou ${andou}`);
});
test('dá para dar a volta inteira na ilha, seguindo o canal do mapa', () => {
  const w = R.novoBarco(); let ang = Math.atan2(w.z, w.x), tot = 0; for (let i = 0; i < 30 * 600 && Math.abs(tot) < 6.2; i++) { const al = Math.atan2(w.z, w.x) - .16, r = R.canal(al), tx = Math.cos(al) * r - w.x, tz = Math.sin(al) * r - w.z; let d = Math.atan2(-tz, tx) - w.a; d -= Math.round(d / 6.28318) * 6.28318; R.passoBarco(w, Math.max(-1, Math.min(1, -d * 3)), 1, DT, mundo); const n = Math.atan2(w.z, w.x); let e = n - ang; e -= Math.round(e / 6.28318) * 6.28318; tot += e; ang = n; } assert.ok(Math.abs(tot) > 6.1, `volta ${tot} em ${w.x} ${w.z}`);
});
test('encostar no navio pirata não atravessa nem prende', () => {
  const w = R.novoBarco(), pir = { x: w.x, z: w.z - 95 }; for (let i = 0; i < 900; i++) R.passoBarco(w, 0, 1, DT, mundo, 0, pir); const [x, z] = R.locais(w, pir.x, pir.z); assert.ok(Math.abs(x) > 38 || Math.abs(z) > 6, `${x} ${z}`); const [a, b] = [w.x, w.z]; for (let i = 0; i < 300; i++) R.passoBarco(w, 0, -1, DT, mundo, 0, pir); assert.ok(Math.hypot(w.x - a, w.z - b) > 15);
});
test('canhões: a bala mirada chega no alvo; o pirata avisa, acerta quem fica parado e erra mais quem anda', () => {
  const p = { x: 0, y: 8, z: 0 }, q = { x: 70, y: 3, z: 40 }, s = { t0: 5, p: [0, 8, 0], v: R.miraEm(p, q) }, T = Math.hypot(70, 40) / 32, o = R.posTiro(s, 5 + T); assert.ok(Math.hypot(o.x - q.x, o.y - q.y, o.z - q.z) < 1e-6); assert.ok(Math.abs(R.posTiro(s, 5 + R.quedaTiro(s)).y) < 1e-6);
  const aberto = { topoPedra: () => -40 }, luta = (motor) => { const c = R.criarCombate(), w = R.novoBarco(), pir = { x: w.x - 60, z: w.z }; let t = 0, tiros = 0, ac = 0, avisos = 0, k = 3; const r = () => (k = (k * 16807) % 2147483647) / 2147483647, voo = []; for (let i = 0; i < 30 * 200; i++) { t += DT; R.passoBarco(w, 1, motor, DT, aberto, t); pir.x = w.x - 60; pir.z = w.z; const s = R.passoCombate(c, w, pir, true, t, DT, r); if (c.aviso) avisos++; if (s) { tiros++; voo.push(s); } for (const s of voo) if (!s.fim) { const o = R.posTiro(s, t); if (R.acertaBarco(w, o)) { ac++; s.fim = 1; } else if (o.y < -1) s.fim = 1; } } return { tiros, ac: ac / tiros, avisos }; };
  const a = luta(0), d = luta(1); assert.ok(a.tiros > 25 && a.avisos > 30 * 20 && a.ac > .6 && d.ac < a.ac * .75, JSON.stringify([a, d]));
  assert.ok(R.acertaPirata({ x: 0, y: 1, z: 4 }) && R.acertaPirata({ x: 3, y: 9, z: 0 }) && !R.acertaPirata({ x: 0, y: 3, z: 15 }));
});
test('combate: nove tiros e o pirata se rende; depois volta', () => { const c = R.criarCombate(), w = R.novoBarco(), pir = { x: w.x - 60, z: w.z }; let n = 0; while (!R.bate(c, 100)) n++; assert.equal(n, 8); assert.ok(R.rendido(c, 200) && !R.bate(c, 200)); assert.equal(R.passoCombate(c, w, pir, true, 200, DT), null); R.passoCombate(c, w, pir, true, 100 + R.COMBATE.volta + 1, DT); assert.equal(c.vida, 9); });

const inteiro = new Navio(-28, 1940, { inteiro: true });
const pose = (m, w) => m.compose(new Vector3(w.x, -R.CALADO, w.z), new Quaternion().setFromEuler(new Euler(0, w.a, 0, 'YXZ')), new Vector3(ESC, ESC, ESC));
test('navio inteiro: costado fechado, popa no lugar, e as paredes andam com ele', () => {
  for (const [x, y, z] of [[11, 3.4, 6.2], [-9, 5.6, 6.2], [-17, 4, 6.1], [-24, 4, -6.1]]) { let m = 9; for (let w = 4.5; w < 7; w += .1) m = Math.min(m, inteiro.d(x, y, Math.sign(z) * w)); assert.ok(m < .1, `buraco em ${x} ${y} ${z}: ${m}`); }
  for (const [x, z] of [[12, 0], [23, 0], [-1, 0], [-9, 0], [-24, 0], [33, 0]]) assert.ok(Math.abs(inteiro.d(x, 4.8, z)) < .45, `porão sem chão em ${x} ${z}`);
  const w = { x: 40, z: -200, a: .7 }, M = pose(new Matrix4(), w); inteiro.mover(M); const p = new Vector3(5, conves(5), 5).applyMatrix4(M); assert.ok(Math.abs(inteiro.dist(p.x, p.y, p.z)) < .6); assert.ok(inteiro.dist(ONDE.x, -20, ONDE.z) > 5); assert.ok(inteiro.topo(ONDE.x, ONDE.z) < -1e8 && !inteiro.dentro(ONDE.x, ONDE.z));
  for (const k in R.POSTOS) { const [x, y, z] = R.POSTOS[k].p; assert.ok(inteiro.d(x, y, z) > .15, `${k} dentro da parede: ${inteiro.d(x, y, z)}`); }
});
test('barco navegando: o polvo gigante fica de pé e anda no convés', () => {
  const m = criar(), w = R.novoBarco(), M = pose(new Matrix4(), w); inteiro.mover(M); m.nav = inteiro; m.barco = { dist: (x, y, z) => inteiro.dist(x, y, z) }; const c = novoCorpo(), q = new Vector3(); c.s = 1.55; c.p.set(28, conves(28) + .8, 2).applyMatrix4(M); for (let i = 0; i < 60; i++) passoCorpo(c, q, DT, m); assert.ok(c.bordo && c.p.y > 5, `y ${c.p.y}`); const x = c.p.clone(); for (let i = 0; i < 90; i++) passoCorpo(c, q.set(0, 0, 1), DT, m); assert.ok(c.p.distanceTo(x) > 2 && c.p.y > 5, `${c.p.y}`);
});
