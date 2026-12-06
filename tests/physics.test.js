import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel, heightAt, critterX, campIndexAt, TRAIL_HALF } from '../js/level.js';
import { newPlayer, stepPlayer, SPEED, MAX_DT, KNOCKBACK } from '../js/physics.js';

const level = buildLevel();
const DT = 1 / 60;
const run = (p, input, seconds, t0 = 0) => {
  const events = [];
  for (let t = 0; t < seconds; t += DT) events.push(...stepPlayer(p, input, DT, level, t0 + t));
  return events;
};
const at = (s) => Object.assign(newPlayer(level), { s, y: heightAt(level, s), camp: campIndexAt(level, s) });
const empty = { ...level, logs: [], streams: [], critters: [] };

test('andar para frente avança na velocidade certa', () => {
  const p = newPlayer(empty);
  for (let t = 0; t < 1; t += DT) stepPlayer(p, { mx: 0, my: 1, jump: false }, DT, empty, t);
  assert.ok(Math.abs(p.s - 2 - SPEED) < 0.2, `s=${p.s}`);
});

test('não sai pelos lados da trilha', () => {
  const p = newPlayer(empty);
  for (let t = 0; t < 3; t += DT) stepPlayer(p, { mx: 1, my: 0, jump: false }, DT, empty, t);
  assert.equal(p.x, TRAIL_HALF - 0.3);
});

test('tronco segura quem anda e deixa passar quem pula', () => {
  const log = level.logs[0];
  const walker = at(log.s - 2);
  const events = run(walker, { mx: 0, my: 1, jump: false }, 2);
  assert.ok(walker.s < log.s, `atravessou: ${walker.s}`);
  assert.equal(events.filter((e) => e === 'bump').length, 1);

  const jumper = at(log.s - 1.6);
  run(jumper, { mx: 0, my: 1, jump: false }, 0.1);
  stepPlayer(jumper, { mx: 0, my: 1, jump: true }, DT, level, 0);
  run(jumper, { mx: 0, my: 1, jump: false }, 1);
  assert.ok(jumper.s > log.s + 0.6, `não passou: ${jumper.s}`);
});

test('córrego estreito: andando cai e volta, pulando atravessa', () => {
  const st = level.streams.find((x) => !x.bridge && x.stones.length === 0);
  const walker = at(st.s0 - 1);
  const events = run(walker, { mx: 0, my: 1, jump: false }, 0.6);
  assert.ok(events.includes('splash'));
  assert.ok(walker.s < st.s0);
  assert.ok(walker.stun > 0);

  const jumper = at(st.s0 - 0.4);
  stepPlayer(jumper, { mx: 0, my: 1, jump: true }, DT, level, 0);
  const ev2 = run(jumper, { mx: 0, my: 1, jump: false }, 1);
  assert.ok(!ev2.includes('splash'));
  assert.ok(jumper.s > st.s1);
});

test('pedra e ponte são seguras', () => {
  const stones = level.streams.find((x) => x.stones.length > 0);
  const p = at(stones.stones[0].s);
  p.x = stones.stones[0].x;
  assert.ok(!run(p, { mx: 0, my: 0, jump: false }, 0.5).includes('splash'));

  const bridge = level.streams.find((x) => x.bridge);
  const q = at(bridge.s0 - 0.5);
  q.x = bridge.bridge.x;
  const ev = run(q, { mx: 0, my: 1, jump: false }, 3);
  assert.ok(!ev.includes('splash'));
  assert.ok(q.s > bridge.s1);

  const off = at(bridge.s0 - 0.5);
  off.x = bridge.bridge.x + (bridge.bridge.x > 0 ? -1.5 : 1.5);
  assert.ok(run(off, { mx: 0, my: 1, jump: false }, 1).includes('splash'));
});

test('encostar num bicho empurra para trás sem game over', () => {
  const c = level.critters[0];
  const p = at(c.s - 0.3);
  p.x = critterX(c, 0);
  const events = stepPlayer(p, { mx: 0, my: 0, jump: false }, DT, level, 0);
  assert.deepEqual(events, ['hit']);
  assert.ok(Math.abs(p.s - (c.s - 0.3 - KNOCKBACK)) < 1, `s=${p.s}`);
  assert.ok(p.stun > 0);
});

test('um quadro enorme não atravessa obstáculo', () => {
  const log = level.logs[0];
  const p = at(log.s - 0.7);
  stepPlayer(p, { mx: 0, my: 1, jump: false }, 5, level, 0);
  assert.ok(p.s <= log.s - 0.6 + 1e-9);
  const q = newPlayer(empty);
  stepPlayer(q, { mx: 0, my: 1, jump: false }, 5, empty, 0);
  assert.ok(q.s - 2 <= SPEED * MAX_DT + 1e-9);
});

test('entradas estranhas não quebram', () => {
  const p = newPlayer(level);
  stepPlayer(p, { mx: NaN, my: Infinity, jump: 1 }, NaN, level, 0);
  assert.ok(Number.isFinite(p.s) && Number.isFinite(p.x) && Number.isFinite(p.y));
});

test('chegar ao acampamento gera evento uma vez; nascer nele já conta', () => {
  const p = at(level.camps[0].s - 2);
  const events = run(p, { mx: 0, my: 1, jump: false }, 1);
  assert.equal(events.filter((e) => e === 'camp').length, 1);
  const q = newPlayer(level, 1);
  assert.equal(q.s, level.camps[1].s);
  assert.deepEqual(run(q, { mx: 0, my: 0, jump: false }, 0.2), []);
});

test('a trilha inteira é vencível por um robô simples', () => {
  const p = newPlayer(level);
  const events = [];
  let t = 0;
  for (; t < 600 && !events.includes('summit'); t += DT) {
    const input = { mx: 0, my: 1, jump: false };
    const ahead = (d) => d > 0 && d < 1.3;
    if (level.logs.some((l) => ahead(l.s - 0.6 - p.s))) input.jump = true;
    if (level.critters.some((c) => ahead(c.s - p.s - 0.3))) input.jump = true;
    for (const st of level.streams) {
      const d = st.s0 - p.s;
      if (st.bridge && d < 3 && p.s < st.s1) {
        const dx = st.bridge.x - p.x;
        input.mx = Math.abs(dx) > 0.1 ? Math.sign(dx) : 0;
        if (Math.abs(dx) > 0.3 && d > 0 && d < 1) input.my = 0;
      } else if (st.stones.length && d < 3 && p.s < st.s1) {
        const target = st.stones.find((s) => s.s > p.s - 0.2) || st.stones.at(-1);
        const dx = target.x - p.x;
        input.mx = Math.abs(dx) > 0.1 ? Math.sign(dx) : 0;
        if (Math.abs(dx) > 0.4) input.my = d > 0 && d < 1 ? 0 : 0.25;
      } else if (!st.bridge && !st.stones.length && d > 0 && d < 0.5) input.jump = true;
    }
    events.push(...stepPlayer(p, input, DT, level, t));
  }
  assert.ok(events.includes('summit'), `parou em s=${p.s.toFixed(1)} após ${t.toFixed(0)}s`);
  assert.equal(events.filter((e) => e === 'camp').length, 4);
  assert.equal(events.filter((e) => e === 'splash' || e === 'hit').length, 0, 'o robô não deveria errar');
});
