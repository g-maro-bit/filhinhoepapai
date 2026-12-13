import test from 'node:test';
import assert from 'node:assert/strict';
import { newDino, eat, canEat, isThreat, hurt, stageOf, sizeForFood, critterSize, SPECIES, MAX_SIZE } from '../dino/logic.js';

test('tem dinossauro alienígena no menu', () => {
  assert.ok(SPECIES.some((s) => s.id === 'alien'));
});

test('começa filhote e cresce comendo', () => {
  const d = newDino('tri');
  assert.equal(stageOf(d.size), 0);
  for (let i = 0; i < 400 && stageOf(d.size) < 2; i++) eat(d, { kind: 'plant', size: d.size * 0.5 });
  assert.ok(stageOf(d.size) >= 2);
});

test('herbívoro rende mais com planta, carnívoro com bicho, alien com tudo', () => {
  const g = (id, kind) => { const d = newDino(id); eat(d, { kind, size: 0.5 }); return d.food; };
  assert.ok(g('tri', 'plant') > g('tri', 'critter'));
  assert.ok(g('rex', 'critter') > g('rex', 'plant'));
  assert.equal(g('alien', 'plant'), g('alien', 'critter'));
});

test('não engole bicho do seu tamanho, e bicho grande é perigo', () => {
  const d = newDino('rex');
  assert.equal(canEat(d, { kind: 'critter', size: 1 }), false);
  assert.equal(eat(d, { kind: 'critter', size: 1 }).ok, false);
  assert.ok(isThreat(d, { size: 2 }));
});

test('sem vida volta cheio de vida, sem encolher', () => {
  const d = newDino('raptor'); d.size = 3;
  assert.equal(hurt(d, 500), true);
  assert.equal(d.hp, 100); assert.equal(d.size, 3);
});

test('tamanho tem limite e os bichos acompanham o jogador', () => {
  assert.equal(sizeForFood(1e9), MAX_SIZE);
  assert.ok(critterSize(4, 0.1) < 4 * 0.75);
  assert.ok(critterSize(4, 0.9) > 4 * 1.25);
});
