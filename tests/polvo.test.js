import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from '../vendor/three.module.js';
import * as L from '../polvo/logica.js';
import { Mundo } from '../polvo/mundo.js';
import { novoCorpo, passoCorpo, Bracos, TURBO, LR } from '../polvo/movimento.js';

const b = readFileSync(new URL('../polvo/dados/mapa.bin', import.meta.url)), bin = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const mundo = new Mundo(bin), DT = 1 / 30;
const finito = (v) => [v.x, v.y, v.z].every(Number.isFinite);
const roda = (c, quer, n, br) => { for (let i = 0; i < n; i++) { passoCorpo(c, quer, DT, mundo); br?.atualizar(c, DT, mundo); } };
const altoMar = () => novoCorpo(mundo.inicio.x, mundo.inicio.y + 4, mundo.inicio.z);

test('o mapa tem perto de 10% de terra e 90% de água', () => {
  const terra = mundo.h.reduce((s, h) => s + (h > 0), 0) / mundo.h.length;
  assert.ok(terra > .085 && terra < .115, `terra ${terra}`);
});
test('os dois tablets montam exatamente o mesmo mundo', () => {
  const o = new Mundo(bin); assert.deepEqual(o.inicio, mundo.inicio); assert.equal(o.pedras.length, mundo.pedras.length); assert.deepEqual(o.tocas[7].x, mundo.tocas[7].x); assert.equal(o.deco.length, mundo.deco.length);
  const f = L.criarCardumes(o), g = L.criarCardumes(mundo), p = {}, q = {}; L.lugarPeixe(f[3], 1, 77.7, o, p); L.lugarPeixe(g[3], 1, 77.7, mundo, q); assert.deepEqual(p, q);
});
test('começa dentro d\'água, com toca e peixes por perto', () => {
  const i = mundo.inicio; assert.ok(i.y < -2 && mundo.livre(i.x, i.z, .5)); assert.ok(mundo.tocas.some((t) => Math.hypot(t.x - i.x, t.z - i.z) < 6));
  assert.ok(L.criarCardumes(mundo).some((c) => Math.hypot(c.x - i.x, c.z - i.z) < 30 && L.PEIXES[c.k].fase === 0));
});
test('o polvo nada, não atravessa chão nem pedra e não sai da água voando', () => {
  for (let k = 0; k < 8; k++) { const c = altoMar(), d = new Vector3(Math.sin(k), k % 2 ? -.5 : .4, Math.cos(k)).normalize(), p0 = c.p.clone(); roda(c, d, 240); assert.ok(finito(c.p)); assert.ok(c.p.distanceTo(p0) > 3, `direção ${k} andou ${c.p.distanceTo(p0)}`); assert.ok(c.p.y > mundo.alt(c.p.x, c.p.z)); assert.ok(c.p.y < Math.max(.1, mundo.alt(c.p.x, c.p.z) + 1.5)); }
});
test('turbo dispara bem mais rápido que o nado', () => {
  const a = altoMar(), d = new Vector3(0, 0, 1); let vn = 0, vt = 0; for (let i = 0; i < 90; i++) { passoCorpo(a, d, DT, mundo); vn = Math.max(vn, a.v.length()); } const c = altoMar(); c.turbo = 0; c.dirTurbo.copy(d); for (let i = 0; i < 20; i++) { passoCorpo(c, d, DT, mundo); vt = Math.max(vt, c.v.length()); } assert.ok(vt > vn * 1.7, `${vt} x ${vn}`); roda(c, d, 40); assert.equal(c.turbo, -1); assert.ok(TURBO.dura < 2);
});
test('os braços nunca esticam nem quebram', () => {
  const c = altoMar(), br = new Bracos(4), d = new Vector3(.6, .2, .7); roda(c, d, 60, br); c.turbo = 0; roda(c, d, 60, br); for (const n of br.n) { let l = 0; for (let j = 1; j < n.length; j++) { assert.ok(finito(n[j])); l += n[j].distanceTo(n[j - 1]); } assert.ok(Math.abs(l / (LR * c.s) - 1) < .02); }
});
test('captura: o laço chega no peixe, prende e termina na boca', () => {
  const c = altoMar(), br = new Bracos(4); roda(c, new Vector3(), 30, br); const alvo = c.p.clone().add(new Vector3(1.2, .4, .9)), q = br.capturar(c, alvo); let perto = 9; for (let i = 0; i < 60 && !q.fim; i++) { br.atualizar(c, DT, mundo); if (q.t / q.dura > .46 && q.t / q.dura < .54) perto = Math.min(perto, q.centro.distanceTo(alvo)); }
  assert.ok(q.fim && br.cap === null); assert.ok(perto < .25, `errou o peixe por ${perto}`); assert.ok(q.centro.distanceTo(c.p) < .6 * c.s + .2, 'não levou à boca'); roda(c, new Vector3(), 5, br);
});
test('come, cresce e libera peixes maiores', () => {
  const o = L.novoPolvo(); assert.ok(!L.podePegar(o, 'papagaio') || L.PEIXES.papagaio.fase === 0); let n = 0; while (L.faseDe(o.comeu) < 3 && n++ < 500) L.comer(o, 8); assert.ok(n > 15 && n < 200); for (const k in L.PEIXES) assert.ok(L.podePegar(o, k)); assert.ok(L.tamanho(o.comeu) > L.tamanho(0) * 2);
});
test('poderes recarregam, e a camuflagem liga e desliga', () => {
  const o = L.novoPolvo(); for (const k of ['turbo', 'tinta', 'braco']) { assert.ok(L.usar(o, k)); assert.ok(!L.usar(o, k)); } for (let i = 0; i < 700; i++) L.passar(o, .05); for (const k of ['turbo', 'tinta', 'braco']) assert.ok(L.usar(o, k)); L.usar(o, 'camo'); assert.ok(o.camo > 0); L.usar(o, 'camo'); assert.equal(o.camo, 0);
});
const cacada = (muda, extra = {}) => { const p = L.criarPredadores(mundo).find((q) => q.k === 'tubarao'), a = { id: 'eu', x: p.x + 4, y: p.y, z: p.z, camo: false, toca: false, ar: false, imune: false, ...muda }; Object.assign(p, extra.p || {}); for (let i = 0; i < 30 * 14; i++) { const m = L.passoPredador(p, [a], extra.iscas || [], extra.nuvens || [], DT, mundo); if (m) return m; } return null; };
test('predador morde quem está à vista, mas não quem se esconde ou se camufla', () => {
  assert.equal(cacada({}), 'eu'); assert.equal(cacada({ toca: true }), null); assert.equal(cacada({ camo: true }), null);
});
test('ser mordido nunca acaba o jogo: volta com a vida cheia', () => {
  const o = L.novoPolvo(); let caiu = false; for (let i = 0; i < 9 && !caiu; i++) caiu = L.machucar(o, 34); assert.ok(caiu); assert.equal(o.vida, 100);
});
test('a lista de arquivos da página inclui tudo o que o jogo importa', () => {
  const h = readFileSync(new URL('../polvo/index.html', import.meta.url), 'utf8'), g = (f) => readFileSync(new URL('../polvo/' + f, import.meta.url), 'utf8'), visto = new Set(['game.js']); for (const f of visto) for (const m of g(f).matchAll(/from '\.\/([\w.]+)'/g)) visto.add(m[1]); for (const f of visto) assert.ok(h.includes(`'${f}'`), f); assert.equal(+h.match(/data-v="(\d+)"/)[1], JSON.parse(g('version.json')).v);
});
test('arranca na hora, com o tablet a 20, 30 ou 60 quadros por segundo', () => {
  for (const fps of [20, 30, 60]) { const c = altoMar(); for (let i = 0; i < fps * 2; i++) passoCorpo(c, new Vector3(), 1 / fps, mundo); const y = c.p.y; for (let i = 0; i < fps * .7; i++) passoCorpo(c, new Vector3(0, .85, 0), 1 / fps, mundo); assert.ok(c.p.y > y + .45, `${fps} fps subiu só ${c.p.y - y}`); }
});
