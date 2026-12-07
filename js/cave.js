// Caverna dos zumbis: um atalho do 1º acampamento até o penúltimo, visto em primeira pessoa.
// Puro, sem DOM. Coordenadas próprias: s = distância dentro do túnel, x = lateral.

export const CAVE_LEN = 130;
export const CAVE_HALF = 1.8; // até onde dá para ir para os lados dentro do túnel
export const CAVE_SPEED = 3.4;
export const CAVE_STRAFE = 2.6;
export const ZOMBIE_HIT = 0.65; // distância em que o zumbi pega
export const ZOMBIE_SEE = 4.8; // distância em que ele percebe alguém e vem atrás
const ZOMBIE_CHASE = 0.8; // velocidade do zumbi indo atrás (mais devagar que desviar)
const ZOMBIE_LEASH = 1.8; // não se afasta muito do lugar dele
export const SHAFTS = [16, 40, 64, 88, 112]; // buracos no teto por onde entra luz
export const CHECKPOINTS = [0, 30, 54, 78, 102]; // pego por um zumbi, volta para o último que passou
// Os zumbis ficam embaixo da luz que pisca, cada um balançando de um lado para o outro.
export const ZOMBIE_HOMES = [
  { s: 20, amp: 1.5, w: 1.1, ph: 0 },
  { s: 44, amp: 1.6, w: 1.3, ph: 2 },
  { s: 68, amp: 1.4, w: 1.5, ph: 4 },
  { s: 92, amp: 1.7, w: 1.25, ph: 1 },
];
// Pingos do teto: água ou sangue de zumbi.
export const DRIPS = Array.from({ length: 16 }, (_, i) => ({
  s: 7 + i * 7.6,
  x: ((i * 37) % 7) / 7 * 2.4 - 1.2,
  blood: i % 3 !== 1,
  period: 1.1 + ((i * 13) % 5) * 0.22,
}));

// O meio do túnel faz curvas (para um lado e para o outro).
export function caveCenter(s) {
  return 5 * Math.sin(s * 0.07) + 2.4 * Math.sin(s * 0.19 + 1);
}
export function caveSlope(s) {
  return 5 * 0.07 * Math.cos(s * 0.07) + 2.4 * 0.19 * Math.cos(s * 0.19 + 1);
}

export function newCaveState() {
  return {
    s: 1, x: 0, t: 0, stun: 0, done: false,
    zombies: ZOMBIE_HOMES.map((h, id) => ({ id, s: h.s, x: 0, ds: 0, chase: 0, home: h })),
  };
}

// Um passo da caverna. others = outras pessoas dentro dela [{x, s}] (o zumbi persegue a mais perto).
// Eventos: 'caught' (um zumbi pegou: volta ao ponto de partida), 'groan' (um zumbi viu alguém), 'exit'.
export function stepCave(st, input, dt, time, others = []) {
  const events = [];
  st.t += dt;
  st.stun = Math.max(0, st.stun - dt);
  const free = st.stun <= 0 && !st.done;
  const mx = free ? input.mx : 0, my = free ? input.my : 0;
  st.s = Math.min(CAVE_LEN, Math.max(0.5, st.s + my * CAVE_SPEED * dt));
  st.x = Math.max(-CAVE_HALF, Math.min(CAVE_HALF, st.x + mx * CAVE_STRAFE * dt));
  const people = [st, ...others.filter((o) => o && Number.isFinite(o.s) && Number.isFinite(o.x))];
  for (const z of st.zombies) {
    const h = z.home;
    const patrolX = h.amp * Math.sin(time * h.w + h.ph);
    let near = null, best = Infinity;
    for (const p of people) {
      const d = Math.hypot(p.x - z.x, p.s - z.s);
      if (d < best) { best = d; near = p; }
    }
    const seeing = best < ZOMBIE_SEE;
    if (seeing && z.chase <= 0) events.push('groan');
    z.chase = seeing ? Math.min(1, z.chase + dt * 2) : Math.max(0, z.chase - dt);
    // andando de lado a lado; quando vê alguém, vai devagarinho atrás
    const tx = seeing ? near.x : patrolX;
    const step = (seeing ? ZOMBIE_CHASE : 1.6 * h.amp * h.w) * dt;
    z.x += Math.max(-step, Math.min(step, tx - z.x));
    z.x = Math.max(-CAVE_HALF - 0.2, Math.min(CAVE_HALF + 0.2, z.x));
    const ts = seeing ? Math.max(-ZOMBIE_LEASH, Math.min(ZOMBIE_LEASH, near.s - h.s)) : 0;
    z.ds += Math.max(-ZOMBIE_CHASE * 0.6 * dt, Math.min(ZOMBIE_CHASE * 0.6 * dt, ts - z.ds));
    z.s = h.s + z.ds;
    if (free && Math.hypot(st.x - z.x, st.s - z.s) < ZOMBIE_HIT) {
      // pegou! volta para o último ponto seguro antes deste zumbi
      st.s = Math.max(...CHECKPOINTS.filter((c) => c < h.s - 4)) + 1;
      st.x = 0;
      st.stun = 1.2;
      events.push('caught');
    }
  }
  if (!st.done && st.s >= CAVE_LEN - 0.5) { st.done = true; events.push('exit'); }
  return events;
}

// Luz que falha: às vezes fraca, às vezes forte, às vezes apaga um instante. Igual nos dois tablets.
export function flicker(time, i) {
  const a = Math.sin(time * 7.3 + i * 1.7) * Math.sin(time * 2.1 + i * 3.1);
  const b = Math.sin(time * 23 + i * 5.3);
  let k = 0.75 + 0.25 * a;
  if (a > 0.82) k = 0.08; // apagou
  else if (b > 0.93) k *= 0.35; // tremida
  if (Math.sin(time * 0.6 + i) > 0.95) k = 1.6; // clarão
  return Math.max(0, k);
}
