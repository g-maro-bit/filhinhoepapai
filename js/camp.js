// A cena do acampamento: sentar na fogueira, jantar, dormir na barraca e acordar.
// Puro, sem DOM: só diz em que momento da cena estamos.

export const CAMP_STEPS = [
  ['walk', 2.2], // andam até a fogueira
  ['cook', 5], // sentados, fazendo a comida; o sol começa a cair
  ['tent', 2.4], // vão para a barraca; escurece
  ['night', 4], // dormindo; lua no céu
  ['dawn', 3.4], // o sol volta e eles saem da barraca
];
export const CAMP_TOTAL = CAMP_STEPS.reduce((sum, [, d]) => sum + d, 0);

const lerp = (a, b, k) => a + (b - a) * k;

// u = segundos desde o começo da cena.
// Devolve { phase, k, night, sun, moon }: k é o avanço dentro da fase (0..1),
// night a escuridão (0 dia, 1 noite), sun e moon a altura no céu (-1 escondido, 1 no alto).
export function campPhase(u) {
  let t = Number.isFinite(u) ? Math.max(u, 0) : 0;
  for (const [phase, dur] of CAMP_STEPS) {
    if (t < dur) {
      const k = t / dur;
      if (phase === 'walk') return { phase, k, night: 0, sun: 1, moon: -1 };
      if (phase === 'cook') return { phase, k, night: lerp(0, 0.55, k), sun: lerp(1, 0, k), moon: -1 };
      if (phase === 'tent') return { phase, k, night: lerp(0.55, 1, k), sun: lerp(0, -1, k), moon: lerp(-1, 0.3, k) };
      if (phase === 'night') return { phase, k, night: 1, sun: -1, moon: lerp(0.3, 1, Math.sin(k * Math.PI)) };
      return { phase, k, night: lerp(1, 0, k), sun: lerp(-1, 1, k), moon: lerp(0.3, -1, Math.min(k * 2, 1)) };
    }
    t -= dur;
  }
  return { phase: 'done', k: 1, night: 0, sun: 1, moon: -1 };
}

// Qual acampamento deve virar cena agora? -1 = nenhum.
// mine/other = último acampamento alcançado por cada um (other = null se está sozinho);
// done = último acampamento em que já acamparam; last = índice do cume (lá não se acampa).
export function campToPlay(mine, other, done, last) {
  if (!(mine > done) || mine >= last) return -1;
  if (other !== null && other !== undefined && other < mine) return -1; // espera o outro chegar
  return mine;
}
