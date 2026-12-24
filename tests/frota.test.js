import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Mundo } from '../polvo/mundo.js';
import * as R from '../polvo/resgate.js';
import * as F from '../polvo/frota.js';
const b = readFileSync(new URL('../polvo/dados/mapa.bin', import.meta.url)), mundo = new Mundo(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), DT = 1 / 30, sorte = () => { let k = 3; return () => (k = (k * 16807) % 2147483647) / 2147483647; };
const barco = (x, z, a = 0) => Object.assign(R.novoBarco(), { x, z, a }), dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), raio = (q) => Math.hypot(q.x, q.z);

test('mar aberto: sai dos recifes, corre mais lá fora e para na beirada do mapa', () => {
  const w = barco(300, 0, 0); let vm = 0, longe = 0; for (let i = 0; i < 30 * 60; i++) { R.passoBarco(w, 0, 1, DT, mundo); longe = Math.max(longe, raio(w)); vm = Math.max(vm, w.v); } assert.ok(vm > 16, `v ${vm}`); assert.ok(longe > 640 && longe < R.RAIO_MAR + 45 && raio(w) < R.RAIO_MAR && !w.bateu, `r ${longe}`);
  for (let r = 345; r < 800; r += 15) for (let k = 0; k < 90; k++) assert.ok(mundo.topoPedra(Math.cos(k * .07) * r, Math.sin(k * .07) * r) < -20); // sem nada para bater
});
test('a frota chega no horizonte, no mar aberto, de qualquer lugar', () => {
  for (const [x, z] of [[204, 0], [0, 230], [-420, 100], [0, -690], [480, 480]]) for (const n of [8, 10]) { const w = barco(x, z), f = F.chega(F.novaFrota(), w, n); assert.equal(f.nav.length, n); for (const q of f.nav) { assert.ok(raio(q) >= F.FROTA.dentro - .1 && raio(q) <= F.FROTA.fora + .1); assert.ok(dist(q, w) > 140, `${x} ${z}: ${dist(q, w)}`); } }
  assert.deepEqual([F.quantos(0), F.quantos(1), F.quantos(9)], [8, 9, 10]);
});
test('três lutam por vez, ninguém encosta nem entra no raso, e outro toma o lugar de quem se rende', () => {
  const w = barco(480, 0, 1), f = F.chega(F.novaFrota(), w, 8), r = sorte(); let t = 0, tiros = 0, max = 0, perto = 1e9; const roda = (s) => { for (let i = 0; i < s * 30; i++) { t += DT; R.passoBarco(w, Math.sin(t * .1), .6, DT, mundo, t); tiros += F.passoFrota(f, w, true, t, DT, r).tiros.length; const l = f.nav.filter((q) => q.est === 'luta').length; max = Math.max(max, l); for (const q of f.nav) { assert.ok(raio(q) > F.FROTA.dentro - 1); perto = Math.min(perto, F.doCasco(w, q.x, q.z)[0]); } } };
  roda(70); assert.equal(max, 3); assert.ok(tiros > 8 && tiros < 45, `tiros ${tiros}`); assert.ok(perto > 18, `perto ${perto}`);
  const q = f.nav.find((x) => x.est === 'luta'); for (let i = 0; i < 3; i++) assert.equal(F.bateFrota(f, q.id, t), 'acertou'); assert.equal(F.bateFrota(f, q.id, t), 'rendeu'); assert.equal(F.bateFrota(f, q.id, t), ''); roda(20); assert.equal(f.nav.filter((x) => x.est === 'luta').length, 3); roda(60); assert.ok(!f.nav.includes(q), 'o rendido foi embora');
  let fim = ''; for (const x of [...f.nav]) while (x.vida > 0) fim = F.bateFrota(f, x.id, t); assert.equal(fim, 'venceu'); assert.ok(!f.on && Math.abs(f.prox - t - F.FROTA.descanso) < .01);
});
test('barco parado no recife: a frota espera lá fora e não atira; sem ninguém nos postos, vai embora', () => {
  const w = barco(204, 0, 1.57), f = F.chega(F.novaFrota(), w, 8); let t = 0, n = 0, foi = false; for (let i = 0; i < 30 * 90; i++) { t += DT; n += F.passoFrota(f, w, true, t, DT).tiros.length; } assert.equal(n, 0); assert.ok(f.on);
  for (let i = 0; i < 30 * 160; i++) { t += DT; foi ||= F.passoFrota(f, w, false, t, DT).foi; } assert.ok(foi && !f.on && f.prox > 0); for (let i = 0; i < 30 * 80; i++) { t += DT; F.passoFrota(f, w, false, t, DT); } assert.equal(f.nav.length, 0);
});
test('rede: o outro tablet vê igual, recusa lixo e consegue assumir a frota', () => {
  const w = barco(480, 0), f = F.chega(F.novaFrota(), w, 8), g = F.novaFrota(); let t = 0; for (let i = 0; i < 900; i++) { t += DT; F.passoFrota(f, w, true, t, DT); if (i % 6 === 0) assert.ok(F.recebeFrota(g, JSON.parse(JSON.stringify(F.pacoteFrota(f, t))), t)); else F.seguir(g, DT); } for (const q of f.nav) assert.ok(dist(q, g.nav.find((x) => x.id === q.id)) < 3);
  for (const x of [null, {}, { n: [[1, 2]], p: 0 }, { n: [[0, NaN, 0, 0, 0, 0, 4, 0]], p: 0 }, { n: Array(40).fill([0, 0, 0, 0, 0, 0, 4, 0]), p: 0 }]) assert.ok(!F.recebeFrota(g, x, t)); for (let i = 0; i < 900; i++) { t += DT; F.passoFrota(g, w, true, t, DT); } for (const q of g.nav) assert.ok(Number.isFinite(q.x + q.z + q.a)); assert.equal(g.nav.length, 8);
});
test('canhão: a bala acerta o navio certo, na posição dele', () => {
  const w = barco(480, 0), f = F.chega(F.novaFrota(), w, 8), q = f.nav[3]; assert.equal(F.quemLevou(f, { x: q.x, y: 2, z: q.z }), q); assert.equal(F.quemLevou(f, { x: q.x + Math.cos(q.a) * 12, y: 2, z: q.z - Math.sin(q.a) * 12 }), q); assert.equal(F.quemLevou(f, { x: q.x, y: 30, z: q.z }), null); assert.equal(F.quemLevou(f, { x: w.x, y: 2, z: w.z }), null);
});
test('piloto automático: fica de lado para o inimigo, perto dele, sem encalhar', () => {
  for (const [x, z, a] of [[480, 0, 0], [-300, 400, 2], [204, 0, 1.57], [0, -640, -1]]) {
    const w = barco(x, z, a), f = F.chega(F.novaFrota(), w, 8), p = {}, r = sorte(); let t = 0, lado = 0, n = 0, preso = 0; for (let i = 0; i < 30 * 150; i++) { t += DT; F.passoFrota(f, w, true, t, DT, r); const al = f.nav.filter((q) => q.vida > 0), c = F.piloto(p, w, al, mundo, DT); R.passoBarco(w, c.leme, c.motor, DT, mundo, t); if (w.bateu > 0) preso++; if (t > 60) { const e = p.e, u = Math.abs(((e.x - w.x) * Math.cos(w.a) - (e.z - w.z) * Math.sin(w.a)) / dist(e, w)); n++; if (u < .6 && dist(e, w) < 140) lado++; } }
    assert.ok(lado / n > .7, `de ${x},${z}: de lado ${lado / n}`); assert.ok(preso < 30 * 6, `encostado ${preso}`); assert.ok(raio(w) < R.RAIO_MAR);
  }
});
