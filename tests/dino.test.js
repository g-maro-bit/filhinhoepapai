import test from 'node:test';
import assert from 'node:assert/strict';
import { newDino, eat, canEat, isThreat, hurt, stageOf, sizeForFood, predatorSize, preyChoices, stepEnergy, SPECIES, MAX_SIZE } from '../dino/logic.js';

test('tem dinossauro alienígena no menu', () => {
  assert.ok(SPECIES.some((s) => s.id === 'alien'));
});

test('começa filhote e cresce comendo', () => {
  const d = newDino('tri');
  assert.equal(stageOf(d.size), 0);
  for (let i = 0; i < 400 && stageOf(d.size) < 2; i++) eat(d, { kind: 'plant', size: d.size * 0.5 });
  assert.ok(stageOf(d.size) >= 2);
});

test('herbívoro rende mais com planta, carnívoro com bicho', () => {
  const g = (id, kind) => { const d = newDino(id); eat(d, { kind, type: 'compy', size: 0.5 }); return d.food; };
  assert.ok(g('tri', 'plant') > g('tri', 'critter'));
  assert.ok(g('rex', 'critter') > g('rex', 'plant'));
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
  assert.ok(predatorSize(4, 0) > 4 * 1.25);
});

test('planta rende pouco, carne do mesmo tamanho rende mais (até pro alien)', () => {
  const g = (kind) => { const d = newDino('alien'); eat(d, { kind, type: 'ovelha', size: 0.6 }); return d.food; };
  assert.ok(g('critter') > g('plant') * 2);
});

test('filhote só vê bicho pequeno; grandão vê vaca e herbívoro', () => {
  assert.deepEqual(preyChoices(1), ['roedor', 'lagarto', 'compy']);
  assert.ok(preyChoices(3).includes('vaca') && preyChoices(3).includes('herbivoro'));
});

test('correr gasta fôlego até acabar, descansar recupera fôlego e vida', () => {
  const d = newDino('rex'); d.hp = 50;
  let ran = 0; for (let i = 0; i < 600; i++) if (stepEnergy(d, 1 / 60, { running: true })) ran++;
  assert.ok(ran > 200 && ran < 600); assert.equal(d.energy < 1, true);
  for (let i = 0; i < 300; i++) stepEnergy(d, 1 / 60, { resting: true });
  assert.ok(d.energy > 90 && d.hp > 90);
});
