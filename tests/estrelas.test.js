import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../estrelas/logica.js';

const joga = (e, lista, so = false) => lista.reduce((x, [q, a, v]) => L.agir(x, q, a, v, so), e);
const ATE_HISTORIA = [['filho', 'achou'], ['pai', 'boanoite'], ['pai', 'filme', 'queda'], ['filho', 'folhas'], ['pai', 'contou'], ['pai', 'pronto'], ['pai', 'segura', true], ['filho', 'segura', true], ['pai', 'partiu'], ['pai', 'filme', 'voo']];
const LER = [1, 2, 3, 4, 5, 6].map((n) => ['pai', 'pagina', n]);

test('código tem três desenhos válidos', () => {
  for (const r of [0, .5, .9999999]) assert.ok(L.codigoOk(L.novoCodigo(() => r)));
  for (const c of [null, [], [1, 2], [1, 2, 9], [1, 2, -1], ['1', 2, 3], [1, 2, 3, 4]]) assert.equal(L.codigoOk(c), false);
  assert.equal(L.salaDe([1, 0, 2]), 'estrelas-102');
});
test('o capítulo vai do começo ao fim com os dois', () => {
  let e = joga(L.novoEstado(), ATE_HISTORIA); assert.equal(e.cena, 'historia');
  e = joga(e, LER); assert.equal(e.cena, 'conversa');
  e = joga(e, [['pai', 'conversou'], ['filho', 'lugar', 'caverna'], ['filho', 'faisca'], ['pai', 'filme', 'final']]); assert.equal(e.cena, 'fim');
});
test('sozinho, o filho faz tudo', () => {
  const e = joga(L.novoEstado(), [...ATE_HISTORIA, ...LER, ['', 'conversou'], ['', 'lugar', 'caverna'], ['', 'faisca'], ['', 'filme', 'final']].map(([, a, v]) => ['filho', a, v]), true); assert.equal(e.cena, 'fim');
});
test('um não faz a parte do outro', () => {
  const e = L.novoEstado(); assert.equal(L.agir(e, 'pai', 'achou'), e);
  const f = L.agir(e, 'filho', 'achou'); assert.equal(L.agir(f, 'filho', 'boanoite'), f);
});
test('a nave só parte com os dois segurando', () => {
  const e = joga(L.novoEstado(), ATE_HISTORIA.slice(0, 6)); assert.equal(e.cena, 'nave');
  for (const q of ['pai', 'filho']) assert.equal(joga(e, [[q, 'segura', true], ['pai', 'partiu']]).cena, 'nave');
  assert.equal(joga(e, [['pai', 'segura', true], ['filho', 'segura', true], ['filho', 'segura', false], ['pai', 'partiu']]).cena, 'nave');
});
test('errar o lugar não pune: relê o trecho certo e tenta de novo', () => {
  const e = joga(L.novoEstado(), [...ATE_HISTORIA, ...LER, ['pai', 'conversou']]);
  for (const l of ['cratera', 'montanha']) {
    const x = L.agir(e, 'filho', 'lugar', l); assert.deepEqual([x.cena, x.passo, x.reler], ['escolha', 1, l]); assert.match(L.RELER[l], new RegExp(l));
    assert.equal(L.agir(x, 'filho', 'lugar', 'caverna'), x); const y = L.agir(x, 'pai', 'releu'); assert.deepEqual([y.passo, y.reler], [0, null]);
  }
  for (const l of ['constructor', '__proto__', null, 7]) assert.equal(L.agir(e, 'filho', 'lugar', l), e);
});
test('páginas só andam de uma em uma, para a frente ou para trás', () => {
  const e = joga(L.novoEstado(), ATE_HISTORIA); assert.equal(L.agir(e, 'pai', 'pagina', 3), e); assert.equal(L.agir(e, 'pai', 'pagina', -1), e);
  assert.equal(joga(e, [['pai', 'pagina', 1], ['pai', 'pagina', 0]]).passo, 0);
});
test('fim de filme atrasado não pula a cena seguinte', () => { const e = joga(L.novoEstado(), ATE_HISTORIA); assert.equal(L.agir(e, 'pai', 'filme', 'voo'), e); });
test('a resposta está na página que o filho só escuta', () => { assert.match(L.HISTORIA[L.PAG_ESCUTA].join(' '), /Guardou na caverna/); });
test('mensagens estranhas são recusadas', () => {
  const e = L.novoEstado(() => .99); assert.ok(L.estadoOk(e)); assert.ok(L.estadoOk(JSON.parse(JSON.stringify(e))));
  for (const m of [null, 1, {}, { ...e, v: 0 }, { ...e, cena: 'x' }, { ...e, passo: 99 }, { ...e, reler: 'toString' }, { ...e, faisca: 5 }]) assert.equal(L.estadoOk(m), false);
  for (const a of ['constructor', 'toString', undefined]) assert.equal(L.agir(e, 'pai', a), e);
  assert.ok(L.luzOk({ x: .2, y: -1 })); for (const m of [null, {}, { x: NaN, y: 0 }, { x: 2, y: 0 }]) assert.equal(L.luzOk(m), false);
});
