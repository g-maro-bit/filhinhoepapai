import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel, heightAt, critterX, campIndexAt, centerX, centerSlope, JUMP_REACH, TRAIL_HALF } from '../js/level.js';

const level = buildLevel();
const extents = (lv) => [
  ...lv.logs.map((l) => [l.s - 0.6, l.s + 0.6]),
  ...lv.streams.map((s) => [s.s0, s.s1]),
  ...lv.critters.map((c) => [c.s, c.s]),
].sort((a, b) => a[0] - b[0]);

test('a trilha é sempre a mesma', () => {
  assert.deepEqual(buildLevel(), level);
});

test('cinco etapas com acampamento no fim de cada uma', () => {
  assert.deepEqual(level.stages.map((s) => s.end - s.start), [80, 90, 100, 110, 120]);
  assert.deepEqual(level.stages.map((s) => s.biome), ['grama', 'floresta', 'pedra', 'neve', 'cume']);
  assert.deepEqual(level.camps.map((c) => c.s), [80, 170, 270, 380, 500]);
  assert.equal(level.length, 500);
  assert.equal(level.summit, 500);
});

test('nada fica perto do início nem dos acampamentos', () => {
  for (const [a, b] of extents(level)) {
    assert.ok(a >= 6, `obstáculo em ${a} perto demais do início`);
    for (const c of level.camps) assert.ok(b <= c.s - 6 || a >= c.s + 6, `obstáculo ${a}-${b} perto do acampamento ${c.s}`);
  }
});

test('obstáculos têm pelo menos 5 de distância entre si', () => {
  const e = extents(level);
  for (let i = 1; i < e.length; i++) assert.ok(e[i][0] - e[i - 1][1] >= 5, `${e[i - 1]} e ${e[i]}`);
});

test('todo córrego dá para atravessar', () => {
  assert.ok(level.streams.length > 5);
  for (const st of level.streams) {
    const width = st.s1 - st.s0;
    if (st.bridge) {
      assert.ok(Math.abs(st.bridge.x) + st.bridge.half <= TRAIL_HALF - 0.3);
    } else if (st.stones.length === 0) {
      assert.ok(width <= JUMP_REACH - 1.4, `córrego estreito com ${width}`);
    } else {
      const first = st.stones[0], last = st.stones.at(-1);
      assert.ok(first.s - st.s0 <= first.r && st.s1 - last.s <= last.r, 'margem longe da pedra');
      for (let i = 1; i < st.stones.length; i++) {
        const a = st.stones[i - 1], b = st.stones[i];
        assert.ok(Math.hypot(a.x - b.x, a.s - b.s) <= a.r + b.r + 0.3, 'pedras longe demais');
        assert.ok(Math.abs(b.x) <= TRAIL_HALF - 1);
      }
    }
  }
});

test('cada etapa tem mais obstáculos que a anterior', () => {
  const counts = level.stages.map((st) => extents(level).filter(([a]) => a >= st.start && a < st.end).length);
  for (let i = 1; i < counts.length; i++) assert.ok(counts[i] > counts[i - 1], counts.join(','));
});

test('a altura nunca desce e é plana nos acampamentos', () => {
  let prev = heightAt(level, 0);
  for (let s = 0.5; s <= level.length; s += 0.5) {
    const h = heightAt(level, s);
    assert.ok(h >= prev - 1e-9);
    prev = h;
  }
  assert.equal(heightAt(level, 76), heightAt(level, 84));
  assert.ok(heightAt(level, 60) < heightAt(level, 70));
});

test('bichos se movem dentro da trilha e acampamentos são reconhecidos', () => {
  for (const c of level.critters) for (let t = 0; t < 10; t += 0.3) assert.ok(Math.abs(critterX(c, t)) <= TRAIL_HALF);
  assert.equal(campIndexAt(level, 10), -1);
  assert.equal(campIndexAt(level, 79.5), 0);
  assert.equal(campIndexAt(level, 500), 4);
});

test('a trilha faz curvas de verdade, mas suaves e sempre subindo', () => {
  let min = 0, max = 0, turns = 0, prevSign = 0;
  for (let s = 0; s <= level.length; s += 0.5) {
    const x = centerX(level, s), slope = centerSlope(level, s);
    min = Math.min(min, x); max = Math.max(max, x);
    assert.ok(Math.abs(slope) <= 0.6, `curva fechada demais em ${s}: ${slope}`);
    const sign = Math.abs(slope) > 0.1 ? Math.sign(slope) : 0;
    if (sign && sign !== prevSign) { turns++; prevSign = sign; }
    assert.ok(heightAt(level, s + 0.5) >= heightAt(level, s), 'continua subindo');
  }
  assert.ok(max > 4 && min < -4, `curvas para os dois lados: ${min}..${max}`);
  assert.ok(max < 8.5 && min > -8.5);
  assert.ok(turns >= 10, `poucas curvas: ${turns}`);
});

test('a trilha é reta no início e nos acampamentos', () => {
  for (let s = 0; s <= 4; s += 0.5) assert.equal(centerX(level, s), 0);
  for (const c of level.camps) for (let d = -6; d <= 6; d += 0.5) assert.equal(centerX(level, c.s + d), 0);
  assert.equal(centerX(level, 123.4), centerX(buildLevel(), 123.4));
});
