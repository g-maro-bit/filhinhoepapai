import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel, heightAt } from '../js/level.js';
import { newPug, stepPug } from '../js/pug.js';

const level = buildLevel();
const DT = 1 / 60;
const run = (pug, players, seconds) => { for (let t = 0; t < seconds; t += DT) stepPug(pug, players, DT, level); };
const dist = (a, b) => Math.hypot(a.x - b.x, a.s - b.s);

test('corre até o jogador e para antes de encostar', () => {
  const pug = newPug(level);
  const player = { x: -1, s: 6 };
  run(pug, [player], 0.2);
  assert.equal(pug.anim, 'run');
  run(pug, [player], 3);
  assert.ok(dist(pug, player) <= 1.7 && dist(pug, player) >= 1.2, `d=${dist(pug, player)}`);
  assert.equal(pug.anim, 'idle');
});

test('segue quem estiver mais perto', () => {
  const pug = newPug(level);
  const far = { x: 0, s: 20 }, near = { x: 2, s: 5 };
  run(pug, [far, near], 3);
  assert.ok(dist(pug, near) < dist(pug, far));
  near.s = 40;
  run(pug, [far, near], 5);
  assert.ok(dist(pug, far) < 2);
});

test('teleporta quando fica muito para trás e comemora no acampamento', () => {
  const pug = newPug(level);
  const player = { x: 0, s: level.camps[0].s };
  stepPug(pug, [player], DT, level);
  assert.ok(dist(pug, player) < 3);
  run(pug, [player], 1);
  assert.equal(pug.anim, 'happy');
  assert.ok(Math.abs(pug.y - heightAt(level, pug.s)) < 0.01);
});

test('pula por cima de tronco e não quebra sem jogadores', () => {
  const pug = newPug(level);
  const log = level.logs[0];
  pug.s = log.s;
  run(pug, [{ x: pug.x, s: log.s }], 0.5);
  assert.ok(pug.y > heightAt(level, pug.s) + 0.5);
  const before = { ...pug };
  stepPug(pug, [], DT, level);
  stepPug(pug, [null, { x: NaN, s: 1 }], DT, level);
  assert.deepEqual(pug, before);
});
