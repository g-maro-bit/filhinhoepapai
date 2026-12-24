import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../estrelas/trama.js';
import { NOMES, CAPS, SONS } from '../estrelas/trama.js';
const caps = Object.keys(CAPS).map(Number), cenas = () => caps.flatMap((n) => CAPS[n].cenas.map((c, i) => ({ n, i, c })));
const letras = (s) => [...s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()].filter((x) => /[a-z]/.test(x));

// joga a cena certa, com quem deve jogar
function passo(e, so) {
  const c = T.cenaDe(e), r = c.rodadas?.[e.passo], P = so ? 'filho' : 'pai', F = 'filho', a = (q, k, v) => T.agir(e, q, k, v, so);
  switch (c.t) {
    case 'bordo': return a(F, 'pousar'); case 'filme': return a(P, 'filme', c.qual); case 'seq': return a(F, 'toca', r.alvo[e.k]); case 'montar': return a(F, 'montou', c.grupos[e.passo].pares.find((_, j) => !(e.k & (1 << j))));
    case 'encher': return e[P] ? a(P, 'soprou') : a(P, 'segura', true); case 'historia': return a(P, 'pagina', e.passo + 1); case 'danca': case 'conversa': case 'dormir': return a(P, 'segue'); case 'escolher': return a(F, 'escolheu', r.certo); case 'ler': return a(P, 'escolheu', r.certo);
    case 'contar': return a(F, 'contou', r.partes.length); case 'tracar': return a(F, 'tracou', c.letras[e.passo]); case 'juntar': return e.k ? a(P, 'leu') : a(F, 'juntou'); case 'texto': return a(F, 'palavra', e.k); default: return e;
  }
}
for (const so of [false, true]) test(`todos os capítulos vão até o fim ${so ? 'sozinho' : 'em dupla'}`, () => {
  for (const n of caps) { let e = T.inicio(n), i = 0; while (T.cenaDe(e).t !== 'fim') { const x = passo(e, so); assert.notEqual(x, e, `cap ${n} parou em ${e.i}.${e.passo}.${e.k}`); assert.ok(T.estadoOk(JSON.parse(JSON.stringify(x)))); e = x; assert.ok(++i < 300); } assert.equal(e.i, CAPS[n].cenas.length - 1); }
});
test('ele só lê letras que já desenhou, e cada som foi brincado antes de virar letra', () => {
  const vistas = new Set(), ouvidos = new Set(['a']);
  for (const { n, c } of cenas()) {
    if (c.t === 'encher') for (const s of c.sons) { assert.ok(SONS[s], s); ouvidos.add(s); }
    if (c.t === 'tracar') for (const l of c.letras) { assert.ok(ouvidos.has(l), `cap ${n}: letra ${l} antes do som`); vistas.add(l); }
    const lidas = c.t === 'juntar' ? c.rodadas.flat() : c.t === 'ler' || (c.t === 'escolher' && c.modo === 'escrita') ? c.rodadas.map((r) => r.txt) : c.t === 'texto' ? c.frases : c.t === 'escolher' && c.modo === 'letra' ? c.rodadas.flatMap((r) => r.ops) : [];
    for (const t of lidas) for (const l of letras(t)) assert.ok(vistas.has(l), `cap ${n}: “${t}” usa ${l}, ainda não ensinada`);
  }
  assert.deepEqual([...vistas].sort(), Object.keys(SONS).sort());
});
test('respostas: uma só certa, opções diferentes, pedaços que formam a palavra', () => {
  const lugar = [0, 0, 0];
  for (const { n, c } of cenas()) for (const r of c.rodadas || []) {
    if (r.ops) { assert.equal(r.ops.length, 3); assert.ok(r.certo >= 0 && r.certo < 3); assert.equal(new Set(r.ops.map((o) => (Array.isArray(o) ? o[0] : o))).size, 3, `cap ${n} ${r.txt}`); lugar[r.certo]++; }
    if (c.t === 'contar') assert.equal(c.modo === 'palmas' ? r.partes.join('') : r.partes.join(' ') + '.', r.txt);
    if (c.modo === 'comeco') { const ini = (s) => letras(s)[0]; assert.equal(ini(r.ops[r.certo][1]), r.som); r.ops.forEach((o, i) => i !== r.certo && assert.notEqual(ini(o[1]), r.som)); }
    if (c.modo === 'letra') assert.equal(r.ops[r.certo], r.som); if (c.modo === 'fonemas') assert.ok(r.voz.every((s) => SONS[s]));
  }
  assert.ok(Math.min(...lugar) >= 6, `a posição certa se repete demais: ${lugar}`);
});
test('na página da resposta o filho só escuta, e o trecho de reler é da história', () => {
  for (const n of caps) { const h = CAPS[n].cenas.find((c) => c.t === 'historia'), q = CAPS[n].cenas.find((c) => c.modo === 'historia'); assert.equal(h.pag[h.escuta].fig, undefined); assert.ok(h.pag.every((p, i) => i === h.escuta || p.fig)); assert.ok(q.rodadas[0].ajuda.length > 10); assert.ok(NOMES[n]); }
});
test('memória auditiva cresce: uma, duas e três ordens', () => {
  const s = CAPS[2].cenas.filter((c) => c.t === 'seq').map((c) => c.rodadas.map((r) => r.alvo.length)); assert.deepEqual(s, [[1, 2, 2, 3], [2, 3, 3]]); assert.equal(CAPS[2].cenas.find((c) => c.t === 'montar').grupos[0].pares.length, 2); assert.equal(CAPS[3].cenas.find((c) => c.t === 'montar').grupos[0].pares.length, 3);
});
test('um não faz a parte do outro, errar não avança e não quebra', () => {
  for (const { n, i, c } of cenas()) { const e = T.inicio(n, i), ok = passo(e, false); if (c.t === 'bordo' || c.t === 'fim') continue; for (const v of [undefined, null, {}, NaN, -1, 99, '__proto__', 'x>y']) for (const a of ['toca', 'montou', 'escolheu', 'contou', 'tracou', 'palavra', 'pagina', 'filme', 'constructor']) { const x = T.agir(e, 'filho', a, v); assert.deepEqual([x.cap, x.i, x.passo], [n, i, 0]); assert.ok(T.estadoOk(x)); } assert.notEqual(ok, e); }
  const l = CAPS[7].cenas.findIndex((c) => c.t === 'ler'); assert.equal(T.agir(T.inicio(7, l), 'filho', 'escolheu', 1).passo, 0);
});
test('estados estranhos são recusados', () => { const e = T.inicio(2); assert.ok(T.estadoOk(e)); for (const m of [null, 1, {}, { ...e, cap: 9 }, { ...e, cap: 'toString' }, { ...e, i: 99 }, { ...e, passo: 9 }, { ...e, k: -1 }, { ...e, pai: 1 }, { ...e, ult: {} }]) assert.equal(T.estadoOk(m), false); });
