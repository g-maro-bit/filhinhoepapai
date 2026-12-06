import test from 'node:test';
import assert from 'node:assert/strict';
import { campPhase, campToPlay, CAMP_TOTAL, CAMP_STEPS } from '../js/camp.js';

test('a cena passa pelas fases na ordem e termina', () => {
  const seen = [];
  for (let u = 0; u <= CAMP_TOTAL + 1; u += 0.1) {
    const ph = campPhase(u).phase;
    if (seen.at(-1) !== ph) seen.push(ph);
  }
  assert.deepEqual(seen, ['walk', 'cook', 'tent', 'night', 'dawn', 'done']);
  assert.equal(CAMP_TOTAL, CAMP_STEPS.reduce((a, [, d]) => a + d, 0));
});

test('o sol cai, a lua sobe, e depois o sol volta', () => {
  const at = (phase, k) => {
    let u = 0;
    for (const [name, d] of CAMP_STEPS) { if (name === phase) return campPhase(u + d * k); u += d; }
  };
  assert.deepEqual([at('walk', 0.5).night, at('walk', 0.5).sun], [0, 1]);
  assert.ok(at('cook', 0.9).sun < at('cook', 0.1).sun, 'sol caindo no jantar');
  const mid = at('night', 0.5);
  assert.deepEqual([mid.night, mid.sun, mid.moon], [1, -1, 1]);
  assert.ok(at('tent', 0.9).moon > at('tent', 0.1).moon, 'lua subindo');
  assert.ok(at('dawn', 0.9).sun > 0.5 && at('dawn', 0.9).night < 0.2, 'amanhece');
  assert.deepEqual(campPhase(CAMP_TOTAL + 5), { phase: 'done', k: 1, night: 0, sun: 1, moon: -1 });
});

test('valores sempre dentro dos limites, mesmo com tempo estranho', () => {
  for (const u of [-3, NaN, Infinity, 0, 1e9]) {
    const ph = campPhase(u);
    assert.ok(typeof ph.phase === 'string');
  }
  for (let u = 0; u <= CAMP_TOTAL; u += 0.05) {
    const { k, night, sun, moon } = campPhase(u);
    for (const [v, lo] of [[k, 0], [night, 0], [sun, -1], [moon, -1]]) assert.ok(v >= lo - 1e-9 && v <= 1 + 1e-9, `${u}: ${v}`);
  }
});

test('só acampa quando os dois chegaram', () => {
  const LAST = 4;
  assert.equal(campToPlay(0, null, -1, LAST), 0, 'sozinho acampa ao chegar');
  assert.equal(campToPlay(0, -1, -1, LAST), -1, 'espera o outro');
  assert.equal(campToPlay(0, 0, -1, LAST), 0, 'os dois chegaram');
  assert.equal(campToPlay(0, 1, -1, LAST), 0, 'o outro já está na frente');
  assert.equal(campToPlay(0, 0, 0, LAST), -1, 'não repete o mesmo acampamento');
  assert.equal(campToPlay(-1, -1, -1, LAST), -1, 'ninguém chegou');
  assert.equal(campToPlay(4, 4, 3, LAST), -1, 'no cume não se acampa');
});
