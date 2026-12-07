import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel } from '../js/level.js';
import { makeCode, normalizeCode, peerIdFor, encodeState, encodePug, encodeClock, encodeCoop, decode, VERSION } from '../js/protocol.js';

const level = buildLevel();

test('código da sala tem 3 letras sem I nem O', () => {
  for (const r of [0, 0.37, 0.999999, 1]) assert.match(makeCode(() => r), /^[A-HJ-NP-Z]{3}$/);
  for (let i = 0; i < 200; i++) assert.match(makeCode(), /^[A-HJ-NP-Z]{3}$/);
  assert.equal(peerIdFor('ABC'), 'filhinhoepapai-ABC');
});

test('código digitado é normalizado ou recusado', () => {
  assert.equal(normalizeCode(' a bc '), 'ABC');
  assert.equal(normalizeCode('xyz'), 'XYZ');
  for (const bad of ['A1D', 'AIO', 'AB', 'ABCD', '', null, undefined, 42]) assert.equal(normalizeCode(bad), null);
});

test('estado vai e volta', () => {
  const p = { x: 1.23456, s: 77.777, y: 9.999, ry: -1.5, camp: 0 };
  assert.deepEqual(decode(encodeState(p, 'run'), level), { t: 's', x: 1.23, s: 77.78, y: 10, ry: -1.5, a: 'run', c: 0, v: VERSION, k: 0 });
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
  assert.deepEqual(d, { t: 's', x: 3, s: level.length, y: 0, ry: 0, a: 'idle', c: 3, v: 0, k: 0 });
  assert.equal(decode({ t: 's', x: 0, s: 1, y: 0, ry: 0, v: 'x' }, level).v, 0, 'tablet com versão antiga');
});

test('o número da versão é o mesmo em todo lugar', async () => {
  const { readFileSync } = await import('node:fs');
  const root = new URL('../', import.meta.url);
  const html = readFileSync(new URL('index.html', root), 'utf8');
  assert.equal(JSON.parse(readFileSync(new URL('version.json', root), 'utf8')).v, VERSION);
  assert.ok(html.includes(`data-v="${VERSION}"`), 'data-v no index.html');
  assert.ok(html.includes(`>versão ${VERSION}<`), 'texto da versão no index.html');
  // todo arquivo do jogo precisa estar na lista de atualização
  const { readdirSync } = await import('node:fs');
  for (const f of readdirSync(new URL('js/', root))) assert.ok(html.includes(`'js/${f}'`), `js/${f} fora da lista`);
});

test('lista de abertos e coletados vai e volta; lixo é filtrado', () => {
  const co = { open: new Set([0, 3]), items: new Set([5, 1]) };
  assert.deepEqual(decode(JSON.parse(JSON.stringify(encodeCoop(co))), level), { t: 'k', o: [0, 3], i: [5, 1], r: 0, a: null, f: [], w: null, d: [], u: [], g: null });
  assert.deepEqual(decode({ t: 'k', r: 2, a: 99 }, level), { t: 'k', o: [], i: [], r: 2, a: 10, f: [], w: null, d: [], u: [], g: null });
  assert.deepEqual(decode({ t: 'k', r: -1, a: 'x' }, level), { t: 'k', o: [], i: [], r: 0, a: null, f: [], w: null, d: [], u: [], g: null });
  assert.deepEqual(decode({ t: 'k', o: 'x', i: [1, -2, 2.5, '3', null, 4] }, level), { t: 'k', o: [], i: [1, 4], r: 0, a: null, f: [], w: null, d: [], u: [], g: null });
  assert.equal(decode({ t: 'k', o: Array(5000).fill(1) }, level).o.length, 300);
  assert.equal(decode({ t: 's', x: 0, s: 1, y: 0, ry: 0, a: 'sit' }, level).a, 'sit');
  assert.equal(decode({ t: 'k', w: 3 }, level).w, 3);
  assert.equal(decode({ t: 's', x: 0, s: 1, y: 0, ry: 0, a: 'tent' }, level).a, 'tent');
});

test('dentro da caverna, o estado avisa (k = 1)', () => {
  const p = { x: 0.5, s: 40, y: 0, ry: 0, camp: 0 };
  assert.equal(decode(encodeState(p, 'run', 1), level).k, 1);
  assert.equal(decode({ t: 's', x: 0, s: 1, y: 0, ry: 0, k: 'sim' }, level).k, 0);
});
