// Bonecos em low-poly: papai, filhinho, pug e os bichos da trilha.
// Todo modelo olha para +z e tem userData.animate(anim, time).
import * as THREE from '../vendor/three.module.js';

const mat = (color, flat = true) => new THREE.MeshLambertMaterial({ color, flatShading: flat });
const mats = new Map();
const M = (color) => {
  if (!mats.has(color)) mats.set(color, mat(color));
  return mats.get(color);
};

function add(geo, color, x, y, z, parent) {
  const mesh = new THREE.Mesh(geo, typeof color === 'number' ? M(color) : color);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
const box = (w, h, d, c, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
const ball = (r, c, x, y, z, p, seg = 6) => add(new THREE.SphereGeometry(r, seg, Math.max(4, (seg * 0.75) | 0)), c, x, y, z, p);
const cyl = (rt, rb, h, c, x, y, z, p, seg = 7) => add(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, p);

function pivot(x, y, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function blobShadow(radius) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

const LOOKS = {
  pai: { skin: 0xb9825e, hair: 0x241a14, shirt: 0x1f3a34, pants: 0x3b4a6b, shoes: 0x3a2a20, scale: 0.62, beard: true },
  filho: { skin: 0xd9a784, hair: 0x3a2a1e, shirt: 0x8fc5ea, pants: 0x4f9d5b, shoes: 0xf2f2f2, scale: 0.43, beard: false },
};

export function makePerson(who) {
  const o = LOOKS[who] || LOOKS.pai;
  const root = new THREE.Group();
  const g = new THREE.Group(); // corpo, para inclinar/pular sem mexer na posição
  root.add(g);
  g.scale.setScalar(o.scale);

  const legs = [], arms = [];
  for (const side of [-1, 1]) {
    const leg = pivot(side * 0.19, 1.08, 0, g);
    cyl(0.17, 0.13, 0.95, o.pants, 0, -0.48, 0, leg);
    box(0.24, 0.14, 0.44, o.shoes, 0, -1.01, 0.06, leg);
    legs.push(leg);
    const arm = pivot(side * 0.5, 1.9, 0, g);
    cyl(0.12, 0.1, 0.85, o.shirt, 0, -0.4, 0, arm);
    ball(0.11, o.skin, 0, -0.86, 0, arm);
    arm.rotation.z = side * 0.16;
    arm.userData.side = side;
    arms.push(arm);
    if (side > 0) {
      // sanduíche do café da manhã (só aparece na cena de abertura)
      const sandwich = new THREE.Group();
      [[0xe8c27a, 0], [0x6bbf4a, 0.07], [0xd9534f, 0.12], [0xe8c27a, 0.19]].forEach(([color, y]) => box(0.36, 0.07, 0.28, color, 0, y, 0, sandwich));
      sandwich.position.set(0, -0.98, 0.14);
      sandwich.visible = false;
      arm.add(sandwich);
      arm.userData.sandwich = sandwich;
    }
  }
  const torso = cyl(0.4, 0.3, 0.9, o.shirt, 0, 1.5, 0, g, 8);
  torso.scale.z = 0.62;
  box(0.5, 0.5, 0.24, 0x8a5a2b, 0, 1.5, -0.32, g); // mochila
  // cadeirinha de escalada (só no rapel e na âncora)
  const harness = new THREE.Group();
  const belt = add(new THREE.TorusGeometry(0.36, 0.06, 5, 12), 0xff7a1a, 0, 1.08, 0, harness);
  belt.rotation.x = Math.PI / 2;
  belt.scale.y = 0.65;
  add(new THREE.TorusGeometry(0.1, 0.03, 4, 8), 0xc0c6cc, 0, 0.98, 0.26, harness); // mosquetão
  harness.visible = false;
  g.add(harness);
  cyl(0.11, 0.12, 0.14, o.skin, 0, 2.0, 0, g);

  const head = pivot(0, 2.4, 0, g);
  const skull = add(new THREE.IcosahedronGeometry(0.4, 1), o.skin, 0, 0, 0, head);
  skull.scale.set(0.95, 1.08, 0.98);
  const cap = add(new THREE.SphereGeometry(0.43, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.45), o.hair, 0, 0.06, -0.03, head);
  cap.rotation.x = -0.25;
  if (o.beard) {
    for (const [x, y, z] of [[-0.2, 0.5, 0.1], [0, 0.55, 0.12], [0.2, 0.5, 0.1], [-0.1, 0.52, -0.1], [0.14, 0.54, -0.08]]) {
      add(new THREE.IcosahedronGeometry(0.13, 0), o.hair, x, y - 0.12, z, head);
    }
    const beard = add(new THREE.SphereGeometry(0.42, 9, 5, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.4), o.hair, 0, -0.02, 0.03, head);
    beard.scale.set(0.98, 1.1, 1);
    box(0.3, 0.06, 0.06, o.hair, 0, -0.1, 0.39, head);
  } else {
    box(0.5, 0.12, 0.1, o.hair, 0, 0.25, 0.33, head).rotation.x = -0.3; // franja
  }
  for (const side of [-1, 1]) {
    ball(0.07, 0xffffff, side * 0.15, 0.06, 0.33, head, 8);
    ball(0.04, 0x2a1a10, side * 0.15, 0.06, 0.39, head, 6);
    box(0.16, 0.035, 0.04, o.hair, side * 0.15, 0.17, 0.36, head).rotation.z = side * -0.12;
    ball(0.07, o.skin, side * 0.39, 0.02, 0, head);
  }
  add(new THREE.ConeGeometry(0.06, 0.14, 4), o.skin, 0, -0.02, 0.41, head).rotation.x = Math.PI / 2;
  const mouth = add(new THREE.TorusGeometry(o.beard ? 0.12 : 0.07, 0.025, 5, 10, Math.PI), o.beard ? 0xffffff : 0x9c4a3c, 0, -0.15, 0.36, head);
  mouth.rotation.z = Math.PI;

  const shadow = blobShadow(0.55 * o.scale + 0.12);
  shadow.position.y = 0.03;
  root.add(shadow);
  root.userData.shadow = shadow;

  root.userData.animate = (anim, time) => {
    let swing = 0, lift = 0, tilt = 0, bob = 0, spin = 0;
    if (anim === 'run') {
      swing = Math.sin(time * 11) * 0.8;
      bob = Math.abs(Math.sin(time * 11)) * 0.08;
      tilt = 0.12;
    } else if (anim === 'jump') {
      lift = 2.4;
      swing = 0.5;
    } else if (anim === 'ouch') {
      spin = Math.sin(time * 30) * 0.3;
      tilt = -0.35;
      lift = 1.2;
    } else if (anim === 'happy') {
      lift = 2.6 + Math.sin(time * 9) * 0.3;
      bob = Math.abs(Math.sin(time * 7)) * 0.25;
    } else if (anim === 'call') {
      tilt = -0.05;
    } else if (anim === 'stink') {
      // que fedor! mão no nariz, a outra abanando, cambaleando
      tilt = 0.25;
      spin = Math.sin(time * 5) * 0.12;
      bob = Math.sin(time * 10) * 0.03;
    } else if (anim === 'held') {
      // nas mãos do Papai, esticadinho, pronto para voar
      tilt = -0.08;
      bob = Math.sin(time * 14) * 0.03;
    } else if (anim === 'flip') {
      // cambalhota no ar
      tilt = (time * 11) % (Math.PI * 2);
      lift = 2.9;
    } else if (anim === 'lift') {
      // Papai agachado segurando o Filhinho pelos pés
      bob = -0.22 * o.scale + Math.sin(time * 10) * 0.02;
      tilt = 0.18;
    } else if (anim === 'throw') {
      // e joga com tudo para cima
      bob = 0.12;
      tilt = -0.25;
    } else if (anim === 'hug') {
      // abraço: bem juntinho, balançando de leve
      tilt = 0.12;
      spin = Math.sin(time * 3) * 0.07;
    } else if (anim === 'anchor') {
      // ajoelhado lá em cima, martelando a estaca da âncora
      bob = -0.45 * o.scale;
      tilt = 0.55;
    } else if (anim === 'climb') {
      bob = Math.sin(time * 10) * 0.05;
    } else if (anim === 'rapel') {
      // inclinado para trás, pés na parede, puxando a corda
      tilt = -0.55;
      bob = Math.sin(time * 6) * 0.04;
    } else if (anim === 'drink') {
      bob = -0.45 * o.scale;
      tilt = 0.75;
    } else if (anim === 'build') {
      tilt = 0.15;
      bob = Math.abs(Math.sin(time * 12)) * 0.06;
    } else if (anim === 'pet') {
      tilt = 0.22;
    } else if (anim === 'dig') {
      bob = -0.25 * o.scale;
      tilt = 0.6;
    } else if (anim === 'sit' || anim === 'eat' || anim === 'nod' || anim === 'talk') {
      bob = -0.92 * o.scale;
      tilt = 0.1;
    } else {
      bob = Math.sin(time * 2) * 0.02;
    }
    const sit = anim === 'sit' || anim === 'eat' || anim === 'nod' || anim === 'talk';
    harness.visible = anim === 'rapel' || anim === 'anchor';
    legs[0].rotation.x = anim === 'flip' ? -1.3 : anim === 'lift' ? -0.55 : anim === 'held' ? 0 : sit ? -1.45 : anim === 'anchor' ? -1.5 : anim === 'rapel' ? -1.25 + Math.sin(time * 6) * 0.35 : anim === 'climb' ? -0.9 + Math.sin(time * 10) * 0.6 : swing;
    legs[1].rotation.x = anim === 'flip' ? -1.3 : anim === 'lift' ? 0.35 : anim === 'held' ? 0 : sit ? -1.35 : anim === 'anchor' ? 0.2 : anim === 'rapel' ? -1.25 - Math.sin(time * 6) * 0.35 : anim === 'climb' ? -0.9 - Math.sin(time * 10) * 0.6 : anim === 'jump' ? -swing * 1.4 : -swing;
    for (const arm of arms) {
      // sentado: mãos para a frente, perto do fogo, mexendo de leve
      if (arm.userData.sandwich) arm.userData.sandwich.visible = anim === 'eat';
      // chamando: braço para a frente, dobrando e esticando ("vem cá!")
      arm.rotation.z = arm.userData.side * (lift ? 0.35 : 0.16);
      if (anim === 'call' && arm.userData.side > 0) arm.rotation.z = 0.35 + Math.sin(time * 9) * 0.25;
      if (anim === 'hug') arm.rotation.z = -arm.userData.side * (0.75 + Math.sin(time * 3) * 0.08); // braços envolvendo o outro
      if (anim === 'stink') arm.rotation.z = arm.userData.side > 0 ? -0.55 : -0.5 + Math.sin(time * 16) * 0.4; // mão vem até o nariz
      arm.rotation.x = anim === 'call' ? (arm.userData.side > 0 ? -1.35 - (Math.sin(time * 9) * 0.5 + 0.5) * 0.85 : 0.1)
        : anim === 'hug' ? -1.25
        : anim === 'held' ? -3.0
        : anim === 'flip' ? -2.6
        : anim === 'lift' ? -2.0 + Math.sin(time * 10) * 0.08
        : anim === 'throw' ? -3.05
        : anim === 'stink' ? (arm.userData.side > 0 ? -2.75 : -1.4 + Math.sin(time * 16) * 0.6)
        : anim === 'anchor' ? (arm.userData.side > 0 ? -2.2 + Math.abs(Math.sin(time * 8)) * 1.3 : -1.1)
        : anim === 'climb' ? -2.7 + Math.sin(time * 10 + (arm.userData.side > 0 ? 0 : Math.PI)) * 0.45
        : anim === 'rapel' ? -1.5 + Math.sin(time * 6 + (arm.userData.side > 0 ? 0 : Math.PI)) * 0.3
        : anim === 'drink' ? (arm.userData.side > 0 ? -1.9 + Math.sin(time * 4) * 0.25 : -1.2)
        : anim === 'eat' ? (arm.userData.side > 0 ? -1.7 - 0.9 * Math.max(0, Math.sin(time * 2.4)) : -0.7)
        : anim === 'talk' ? (arm.userData.side > 0 ? -1.2 + Math.sin(time * 5) * 0.35 : -0.7)
        : anim === 'nod' ? -0.8
        : anim === 'build' ? (arm.userData.side > 0 ? -2.3 + Math.sin(time * 16) * 0.9 : -0.9 + Math.sin(time * 8) * 0.3)
        : anim === 'pet' ? (arm.userData.side > 0 ? -1.35 + Math.sin(time * 9) * 0.3 : 0)
        : anim === 'dig' ? -1.3 + Math.sin(time * 24 + arm.userData.side * 1.5) * 0.7
        : sit ? -1.0 + Math.sin(time * 3 + arm.userData.side) * 0.12 : lift ? -lift : swing * arm.userData.side * 0.9;
    }
    g.rotation.x = tilt;
    g.rotation.z = spin;
    g.position.y = bob;
    head.rotation.y = anim === 'stink' ? Math.sin(time * 9) * 0.35 : anim === 'idle' ? Math.sin(time * 0.7) * 0.25 : anim === 'talk' ? 0.55 : anim === 'nod' ? -0.45 : 0;
    head.rotation.x = anim === 'nod' ? 0.1 + Math.sin(time * 9) * 0.32 : anim === 'eat' ? Math.max(0, Math.sin(time * 2.4)) * 0.12 : 0;
  };
  return root;
}

export function makePug() {
  const root = new THREE.Group();
  const g = new THREE.Group();
  root.add(g);
  g.scale.setScalar(0.62);
  const F = 0xd9b47a, K = 0x2a211c;
  const body = ball(0.36, F, 0, 0.5, 0, g, 7);
  body.scale.set(1, 0.95, 1.35);
  const legs = [];
  for (const [x, z] of [[-0.18, 0.26], [0.18, 0.26], [-0.18, -0.26], [0.18, -0.26]]) {
    const leg = pivot(x, 0.3, z, g);
    cyl(0.08, 0.07, 0.3, F, 0, -0.15, 0, leg, 6);
    legs.push(leg);
  }
  const head = pivot(0, 0.86, 0.48, g);
  ball(0.33, F, 0, 0, 0, head, 7);
  ball(0.17, K, 0, -0.08, 0.26, head, 7).scale.set(1.15, 0.85, 0.8);
  ball(0.045, 0x111111, 0, -0.02, 0.4, head, 6);
  const tongue = ball(0.05, 0xe58a8a, 0, -0.18, 0.36, head, 6);
  tongue.scale.set(1, 0.6, 0.6);
  for (const side of [-1, 1]) {
    ball(0.085, 0xffffff, side * 0.15, 0.09, 0.26, head, 8);
    ball(0.05, 0x111111, side * 0.15, 0.09, 0.33, head, 6);
    const ear = ball(0.12, K, side * 0.26, 0.22, -0.08, head, 6);
    ear.scale.set(0.9, 1.1, 0.45);
    ear.rotation.z = side * -0.6;
  }
  const tail = add(new THREE.TorusGeometry(0.09, 0.045, 5, 8, Math.PI * 1.6), F, 0, 0.82, -0.5, g);
  tail.rotation.y = Math.PI / 2;
  // jatinho de xixi saindo da perna de trás levantada (só no xixi)
  const pee = add(new THREE.CylinderGeometry(0.025, 0.04, 0.6, 5), 0xf2d43a, 0.42, 0.22, -0.26, g);
  pee.rotation.z = 1.0;
  pee.visible = false;
  const collar = add(new THREE.TorusGeometry(0.27, 0.035, 5, 12), 0xd23b3b, 0, 0.72, 0.3, g);
  collar.rotation.x = Math.PI / 2 - 0.5;

  const shadow = blobShadow(0.36);
  shadow.position.y = 0.03;
  root.add(shadow);
  root.userData.shadow = shadow;

  root.userData.animate = (anim, time) => {
    const run = anim === 'run', happy = anim === 'happy', sleep = anim === 'sleep';
    const sw = run ? Math.sin(time * 18) * 0.9 : 0;
    legs[0].rotation.x = sw; legs[3].rotation.x = sw;
    legs[1].rotation.x = -sw; legs[2].rotation.x = -sw;
    g.position.y = run ? Math.abs(Math.sin(time * 18)) * 0.05 : happy ? Math.abs(Math.sin(time * 8)) * 0.3 : 0;
    g.rotation.y = happy ? Math.sin(time * 4) * 0.6 : 0;
    tail.rotation.z = sleep ? 0 : Math.sin(time * (happy ? 25 : 8)) * 0.4;
    head.rotation.z = anim === 'idle' ? Math.sin(time * 1.3) * 0.18 : 0;
    const stub = anim === 'stubborn';
    // emburrado: senta firme, balança a cabeça dizendo "não" e o rabo fica parado
    g.rotation.x = stub ? -0.38 : 0;
    head.rotation.y = stub ? Math.sin(time * 7) * 0.6 : 0;
    if (stub) { legs[2].rotation.x = 1.1; legs[3].rotation.x = 1.1; tail.rotation.z = 0; }
    const lick = anim === 'lick';
    const peeing = anim === 'pee', farting = anim === 'fart';
    pee.visible = peeing;
    g.rotation.z = 0;
    if (peeing) {
      // perna de trás levantada para o lado
      legs[3].rotation.z = 1.25; legs[3].rotation.x = 0;
      pee.scale.y = 0.85 + Math.sin(time * 30) * 0.15;
    } else legs[3].rotation.z = 0;
    if (farting) {
      // abaixa a frente, bumbum para cima, rabo levantado e tremendo de força
      g.rotation.x = 0.32;
      g.rotation.z = Math.sin(time * 40) * 0.05;
      tail.rotation.z = 1.2;
      legs[0].rotation.x = -0.5; legs[1].rotation.x = -0.5;
    }
    if (lick) {
      // de pé nas patas de trás, do lado da pessoa, alcançando o rosto
      g.rotation.x = -0.75;
      legs[0].rotation.x = -1.2 + Math.sin(time * 7) * 0.25; legs[1].rotation.x = -1.2 - Math.sin(time * 7) * 0.25;
      legs[2].rotation.x = 0.7; legs[3].rotation.x = 0.7;
    }
    head.rotation.x = sleep ? 0.6 : lick ? 0.35 + Math.sin(time * 14) * 0.25 : 0;
    g.scale.y = 0.62 * (sleep ? 0.8 + Math.sin(time * 1.5) * 0.03 : 1);
    tongue.scale.set(lick ? 1.5 : 1, sleep ? 0.3 : lick ? 1.6 + Math.sin(time * 14) * 0.8 : 0.6 + Math.abs(Math.sin(time * 6)) * 0.5, lick ? 1.4 : 0.6);
    if (lick) { tail.rotation.z = Math.sin(time * 28) * 0.5; g.position.y = 0.12 + Math.abs(Math.sin(time * 7)) * 0.05; }
  };
  return root;
}

export function makeCritter(kind) {
  const root = new THREE.Group();
  const g = new THREE.Group();
  root.add(g);
  if (kind === 'pinguim') {
    cyl(0.24, 0.3, 0.7, 0x22262e, 0, 0.42, 0, g, 7);
    ball(0.24, 0x22262e, 0, 0.84, 0, g, 7);
    const belly = ball(0.22, 0xffffff, 0, 0.42, 0.1, g, 7);
    belly.scale.set(0.9, 1.4, 0.8);
    add(new THREE.ConeGeometry(0.07, 0.2, 4), 0xf59e0b, 0, 0.82, 0.28, g).rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      ball(0.04, 0xffffff, side * 0.1, 0.9, 0.2, g, 5);
      box(0.16, 0.05, 0.24, 0xf59e0b, side * 0.13, 0.03, 0.08, g);
      box(0.06, 0.4, 0.2, 0x22262e, side * 0.3, 0.5, 0, g).rotation.z = side * 0.25;
    }
  } else {
    const looks = {
      coelho: { body: 0xf1ede4, len: 0.55, h: 0.34, ear: 0.36 },
      capivara: { body: 0x8b5e34, len: 0.95, h: 0.5, ear: 0.08 },
      cabra: { body: 0xe8e2d4, len: 0.8, h: 0.6, ear: 0.1, horns: true },
    }[kind] || { body: 0x8b5e34, len: 0.8, h: 0.5, ear: 0.1 };
    const { body, len, h } = looks;
    const legH = h * 0.6;
    box(h * 0.9, h, len, body, 0, legH + h / 2, 0, g);
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) box(0.1, legH, 0.1, body, x * h * 0.3, legH / 2, z * len * 0.36, g);
    const hy = legH + h * 0.95, hz = len / 2 + 0.08;
    box(h * 0.75, h * 0.7, h * 0.8, body, 0, hy, hz, g);
    box(0.1, 0.07, 0.05, 0x3a2a20, 0, hy - 0.03, hz + h * 0.42, g);
    for (const side of [-1, 1]) {
      box(0.05, 0.06, 0.03, 0x111111, side * h * 0.22, hy + h * 0.1, hz + h * 0.4, g);
      box(0.08, looks.ear, 0.05, body, side * h * 0.25, hy + h * 0.35 + looks.ear / 2, hz - 0.05, g);
      if (looks.horns) add(new THREE.ConeGeometry(0.04, 0.25, 4), 0x6b5b4b, side * h * 0.2, hy + h * 0.5, hz - 0.12, g).rotation.x = -0.5;
    }
    ball(0.07, kind === 'coelho' ? 0xffffff : body, 0, legH + h * 0.7, -len / 2 - 0.03, g, 5);
  }
  const shadow = blobShadow(0.4);
  shadow.position.y = 0.03;
  root.add(shadow);
  root.userData.animate = (_anim, time) => {
    g.position.y = Math.abs(Math.sin(time * 7)) * 0.18;
    g.rotation.z = Math.sin(time * 7) * 0.08;
  };
  return root;
}

// Zumbi da caverna: pele verde, roupa rasgada, braços esticados para a frente e olhos que brilham.
export function makeZombie(seed = 0) {
  const root = new THREE.Group();
  const g = new THREE.Group();
  root.add(g);
  g.scale.setScalar(0.6);
  const glowMat = (color, glow) => new THREE.MeshLambertMaterial({ color, emissive: glow, flatShading: true });
  const skin = glowMat([0x8fc47a, 0x9cc888, 0x7fb873][seed % 3], 0x1f3a14), shirt = glowMat([0x6b5a80, 0x7a5a48, 0x4d6a80][seed % 3], 0x15121c);
  const legs = [], arms = [];
  for (const side of [-1, 1]) {
    const leg = pivot(side * 0.19, 1.08, 0, g);
    cyl(0.17, 0.13, 0.95, 0x34343f, 0, -0.48, 0, leg);
    box(0.24, 0.14, 0.44, 0x2a2420, 0, -1.01, 0.06, leg);
    legs.push(leg);
    const arm = pivot(side * 0.5, 1.9, 0, g);
    cyl(0.12, 0.1, 0.55, shirt, 0, -0.27, 0, arm); // manga rasgada
    cyl(0.09, 0.08, 0.4, skin, 0, -0.68, 0, arm);
    ball(0.12, skin, 0, -0.9, 0, arm);
    arm.userData.side = side;
    arms.push(arm);
  }
  const torso = cyl(0.4, 0.3, 0.9, shirt, 0, 1.5, 0, g, 8);
  torso.scale.z = 0.62;
  box(0.22, 0.3, 0.05, skin, 0.12, 1.35, 0.26, g); // buraco na camisa
  box(0.5, 0.06, 0.3, 0x8a1010, 0, 1.12, 0.2, g); // mancha escura
  cyl(0.11, 0.12, 0.14, skin, 0, 2.0, 0, g);
  const head = pivot(0, 2.4, 0, g);
  const skull = add(new THREE.IcosahedronGeometry(0.4, 0), skin, 0, 0, 0, head);
  skull.scale.set(0.95, 1.1, 0.98);
  add(new THREE.IcosahedronGeometry(0.2, 0), 0x2b3a24, 0.16, 0.3, -0.05, head); // cabelo ralo
  add(new THREE.IcosahedronGeometry(0.16, 0), 0x2b3a24, -0.2, 0.28, 0.02, head);
  const glow = new THREE.MeshBasicMaterial({ color: 0xff3b2f, fog: false });
  for (const side of [-1, 1]) {
    ball(0.085, 0x1a1a1a, side * 0.15, 0.06, 0.32, head, 6);
    add(new THREE.SphereGeometry(0.07, 6, 5), glow, side * 0.15, 0.06, 0.38, head);
  }
  box(0.26, 0.08, 0.05, 0x3a0f0f, 0, -0.17, 0.36, head); // boca aberta
  const shadow = blobShadow(0.55);
  shadow.position.y = 0.03;
  root.add(shadow);
  root.userData.shadow = shadow;
  root.userData.animate = (anim, time) => {
    // andando torto, arrastando os pés, com os braços para a frente
    const w = anim === 'chase' ? 6 : 3.2;
    legs[0].rotation.x = Math.sin(time * w) * 0.45;
    legs[1].rotation.x = -Math.sin(time * w) * 0.45;
    for (const arm of arms) {
      arm.rotation.x = -1.45 + Math.sin(time * w * 0.7 + arm.userData.side) * (anim === 'chase' ? 0.35 : 0.12);
      arm.rotation.z = arm.userData.side * 0.08;
    }
    g.rotation.z = Math.sin(time * w * 0.5) * 0.12;
    g.rotation.x = 0.12;
    head.rotation.z = 0.35 + Math.sin(time * 1.7) * 0.15;
    head.rotation.x = Math.sin(time * 2.3) * 0.1;
  };
  return root;
}
