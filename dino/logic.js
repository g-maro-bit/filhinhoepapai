// Regras do jogo dos dinossauros, sem nada de tela: espécies, crescimento, o que dá para comer.

export const SPECIES = [
  { id: 'rex', name: 'Tiranossauro', diet: 'carn', speed: 1.0, desc: 'Mordida mais forte de todas.' },
  { id: 'tri', name: 'Tricerátopo', diet: 'herb', speed: 0.85, desc: 'Três chifres e muita coragem.' },
  { id: 'raptor', name: 'Velocirraptor', diet: 'carn', speed: 1.35, desc: 'Pequeno, esperto e muito rápido.' },
  { id: 'braqui', name: 'Braquiossauro', diet: 'herb', speed: 0.75, desc: 'Pescoço gigante, come no alto.' },
  { id: 'stego', name: 'Estegossauro', diet: 'herb', speed: 0.8, desc: 'Placas nas costas e cauda de espinhos.' },
  { id: 'alien', name: 'Xenossauro', diet: 'oni', speed: 1.15, desc: 'Veio de outro planeta. Come de tudo e brilha no escuro.' },
];

export const STAGES = [
  { name: 'Filhote', size: 1 },
  { name: 'Pequeno', size: 1.8 },
  { name: 'Jovem', size: 3 },
  { name: 'Adulto', size: 4.8 },
  { name: 'Gigante', size: 7 },
];
export const MAX_SIZE = 8;
export const MAX_HP = 100;

export const species = (id) => SPECIES.find((s) => s.id === id) || SPECIES[0];

export function newDino(id) {
  return { species: id, size: 1, food: 0, hp: MAX_HP, eaten: 0 };
}

// Tamanho cresce com a comida, cada vez mais devagar.
export const sizeForFood = (food) => Math.min(MAX_SIZE, 1 + Math.sqrt(food) * 0.3);

export function stageOf(size) {
  let i = 0;
  while (i + 1 < STAGES.length && size >= STAGES[i + 1].size) i++;
  return i;
}

// Comida da dieta certa rende mais; a outra ainda ajuda um pouco.
export function foodValue(dietId, food) {
  const fits = dietId === 'oni' || (dietId === 'herb' ? food.kind === 'plant' : food.kind === 'critter');
  return food.size * food.size * 4 * (fits ? 1 : 0.35);
}

// Só dá para engolir o que é bem menor que você.
export const canEat = (dino, food) => food.kind === 'plant' ? food.size <= dino.size * 1.2 : food.size < dino.size * 0.75;
export const isThreat = (dino, critter) => critter.size > dino.size * 1.25;

export function eat(dino, food) {
  if (!canEat(dino, food)) return { ok: false };
  const before = stageOf(dino.size);
  dino.food += foodValue(species(dino.species).diet, food);
  dino.size = sizeForFood(dino.food);
  dino.hp = Math.min(MAX_HP, dino.hp + 8);
  dino.eaten++;
  const after = stageOf(dino.size);
  return { ok: true, grew: after > before, stage: after };
}

// Mordida de bicho maior: tira vida. Sem vida, volta para o ninho (sem perder o tamanho).
export function hurt(dino, amount) {
  dino.hp = Math.max(0, dino.hp - amount);
  if (dino.hp > 0) return false;
  dino.hp = MAX_HP;
  return true;
}

// Bichos em volta acompanham o seu tamanho: sempre tem presa e sempre tem perigo.
export function critterSize(playerSize, r) {
  if (r < 0.7) return playerSize * (0.25 + r * 0.6);       // presas
  return playerSize * (1.4 + (r - 0.7) * 3);               // predadores
}
