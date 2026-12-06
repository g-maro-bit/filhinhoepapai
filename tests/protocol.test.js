import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel } from '../js/level.js';
import { makeCode, normalizeCode, peerIdFor, encodeState, encodePug, encodeClock, decode, VERSION } from '../js/protocol.js';

const level = buildLevel();

test('código da sala tem 4 letras sem I nem O', () => {
  for (const r of [0, 0.37, 0.999999, 1]) assert.match(makeCode(() => r), /^[A-HJ-NP-Z]{4}$/);
  for (let i = 0; i < 200; i++) assert.match(makeCode(), /^[A-HJ-NP-Z]{4}$/);
  assert.equal(peerIdFor('ABCD'), 'filhinhoepapai-ABCD');
});

test('código digitado é normalizado ou recusado', () => {
  assert.equal(normalizeCode(' ab cd '), 'ABCD');
  assert.equal(normalizeCode('wxyz'), 'WXYZ');
  for (const bad of ['AB1D', 'ABIO', 'ABC', 'ABCDE', '', null, undefined, 42]) assert.equal(normalizeCode(bad), null);
});

test('estado vai e volta', () => {
  const p = { x: 1.23456, s: 77.777, y: 9.999, ry: -1.5, camp: 0 };
  assert.deepEqual(decode(encodeState(p, 'run'), level), { t: 's', x: 1.23, s: 77.78, y: 10, ry: -1.5, a: 'run', c: 0, v: VERSION });
  assert.deepEqual(decode(encodePug({ x: 0, s: 3, y: 0.5, ry: 0, anim: 'happy' }), level), { t: 'p', x: 0, s: 3, y: 0.5, ry: 0, a: 'happy' });
  assert.deepEqual(decode(encodeClock(12.345), level), { t: 'c', time: 12.35 });
  assert.deepEqual(JSON.parse(JSON.stringify(encodeState(p, 'run'))), encodeState(p, 'run'));
});

test('lixo é descartado e exageros são limitados', () => {
  for (const bad of [null, undefined, 'oi', 7, [], {}, { t: 'x' }, { t: 's', x: NaN, s: 1, y: 1, ry: 0 },
    { t: 's', x: '1', s: 1, y: 1, ry: 0 }, { t: 'p', x: 1, s: Infinity, y: 1, ry: 0 }, { t: 'c' }, { t: 'c', time: -1 }]) {
    assert.equal(decode(bad, level), null, JSON.stringify(bad));
  }
  const d = decode({ t: 's', x: 99, s: 1e9, y: -5, ry: 0, a: '<script>', c: 99 }, level);
  assert.deepEqual(d, { t: 's', x: 3, s: level.length, y: 0, ry: 0, a: 'idle', c: 4, v: 0 });
  assert.equal(decode({ t: 's', x: 0, s: 1, y: 0, ry: 0, v: 'x' }, level).v, 0, 'tablet com versão antiga');
});
