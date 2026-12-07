// Desenho da caverna dos zumbis (primeira pessoa): túnel de pedra irregular, luz que entra pelos
// buracos do teto e falha, pingos de água e de sangue de zumbi, e a luz do dia lá no fim.
import * as THREE from '../vendor/three.module.js';
import { CAVE_LEN, SHAFTS, DRIPS, ZOMBIE_HOMES, caveCenter, caveSlope, flicker } from './cave.js';
import { makeZombie } from './characters.js';

const MID = 1.2; // altura do meio do túnel
const RX = 2.9, RY = 2.45; // meia largura e meia altura
const CEIL = MID + RY;
const N = 16; // pontos em cada anel
const STEP = 0.7;

function hash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function buildCave() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030405);
  scene.fog = new THREE.Fog(0x030405, 2.5, 19);
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 60);
  scene.add(camera);
  const W = (s, x, y) => new THREE.Vector3(caveCenter(s) + x, y, -s);

  // --- o túnel: anéis de pedra torta, chão achatado ---
  const ring = (k) => {
    const s = -6 + k * STEP;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const n = 1 + 0.13 * Math.sin(s * 1.3 + i * 2.1) + 0.09 * Math.sin(s * 0.41 + i * 4.7) + (hash(k, i) - 0.5) * 0.16;
      let x = Math.cos(a) * RX * n, y = MID + Math.sin(a) * RY * n;
      if (y < 0) y = -0.02 + hash(i, k + 99) * 0.04; // chão
      pts.push({ s, x, y });
    }
    return pts;
  };
  const rings = [];
  for (let k = 0; -6 + k * STEP <= CAVE_LEN + 8; k++) rings.push(ring(k));
  const pos = [], col = [];
  const c = new THREE.Color();
  const bloodNear = (s) => DRIPS.some((d) => d.blood && Math.abs(d.s - s) < 1.1);
  for (let k = 0; k < rings.length - 1; k++) {
    const A = rings[k], B = rings[k + 1];
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      const quad = [A[i], A[j], B[j], B[i]].map((p) => W(p.s, p.x, p.y));
      const floor = A[i].y < 0.1 && A[j].y < 0.1;
      const top = A[i].y > CEIL - 0.8;
      const r = hash(k * 3 + 1, i * 7 + 2);
      if (floor) c.setHex(r < 0.5 ? 0x352d26 : 0x3d342b);
      else c.setHex(r < 0.15 ? 0x3d4a2e : r < 0.55 ? 0x4b443d : 0x575049); // um pouco de musgo
      if (bloodNear(A[i].s) && (floor || top) && r < 0.7) c.setHex(0x4a0a0c); // mancha de sangue de zumbi
      c.multiplyScalar(0.85 + hash(i, k) * 0.3);
      for (const [a, b, d] of [[0, 1, 2], [0, 2, 3]]) {
        for (const v of [quad[a], quad[b], quad[d]]) { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })));

  // pedras soltas no chão e pontas no teto
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x4f4840, flatShading: true });
  for (let s = 3; s < CAVE_LEN; s += 2.3) {
    const side = hash(s * 10, 1) < 0.5 ? -1 : 1;
    const r = 0.15 + hash(s * 10, 2) * 0.3;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rockMat);
    m.position.copy(W(s, side * (2.05 + hash(s * 10, 3) * 0.3), r * 0.5));
    scene.add(m);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12 + hash(s * 10, 4) * 0.12, 0.5 + hash(s * 10, 5) * 0.6, 5), rockMat);
    spike.rotation.x = Math.PI;
    spike.position.copy(W(s + 1, (hash(s * 10, 6) - 0.5) * 3, CEIL - 0.45));
    scene.add(spike);
  }

  // --- luz: um pouco no ar, a lanterninha de quem anda e os fachos dos buracos do teto ---
  const ambient = new THREE.AmbientLight(0x3a4050, 0.55);
  scene.add(ambient);
  const lantern = new THREE.PointLight(0xffc98a, 7, 11, 1.2);
  lantern.position.set(0.25, -0.15, 0);
  camera.add(lantern);
  const beamMat = () => new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const shafts = SHAFTS.map((s, i) => {
    const x = (hash(i, 7) - 0.5) * 1.2;
    const light = new THREE.PointLight(0xd6e8ff, 32, 12, 1.2);
    light.position.copy(W(s, x, CEIL - 0.6));
    scene.add(light);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.75, 9), new THREE.MeshBasicMaterial({ color: 0xe6f2ff, fog: false }));
    hole.rotation.x = Math.PI / 2;
    hole.position.copy(W(s, x, CEIL - 0.08));
    scene.add(hole);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.5, CEIL, 12, 1, true), beamMat());
    beam.position.copy(W(s, x, CEIL / 2));
    scene.add(beam);
    const patch = new THREE.Mesh(new THREE.CircleGeometry(1.4, 14), beamMat());
    patch.rotation.x = -Math.PI / 2;
    patch.position.copy(W(s, x, 0.03));
    scene.add(patch);
    return { light, hole, beam, patch, i };
  });

  // --- pingos: água azulada e sangue de zumbi ---
  const drips = DRIPS.map((d) => {
    const color = d.blood ? 0x8a0f12 : 0x7fc3e6;
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), new THREE.MeshBasicMaterial({ color }));
    drop.scale.y = 1.6;
    scene.add(drop);
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(d.blood ? 0.32 : 0.26, 10), new THREE.MeshLambertMaterial({ color: d.blood ? 0x5c070a : 0x31556b, transparent: true, opacity: 0.85 }));
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.copy(W(d.s, d.x, 0.04));
    scene.add(puddle);
    const stain = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 5), new THREE.MeshBasicMaterial({ color: d.blood ? 0x5c070a : 0x46606e }));
    stain.rotation.x = Math.PI;
    stain.position.copy(W(d.s, d.x, CEIL - 0.25));
    scene.add(stain);
    return { d, drop, ring: puddle };
  });

  // --- saída: a luz do dia no fim do túnel ---
  const exit = new THREE.Mesh(new THREE.CircleGeometry(2.8, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d6, fog: false }));
  exit.position.copy(W(CAVE_LEN + 3, 0, MID));
  exit.lookAt(W(CAVE_LEN - 2, 0, MID));
  scene.add(exit);
  const exitLight = new THREE.PointLight(0xfff0c8, 30, 16, 1.2);
  exitLight.position.copy(W(CAVE_LEN + 1, 0, MID + 0.5));
  scene.add(exitLight);

  const zombies = ZOMBIE_HOMES.map((h, i) => {
    const mesh = makeZombie(i);
    scene.add(mesh);
    return mesh;
  });

  const look = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  return {
    scene, camera,
    // Põe um boneco (Ezio, o parceiro) no túnel.
    place(actor, st, time, anim) {
      actor.visible = true;
      actor.position.copy(W(st.s, st.x, st.y || 0));
      actor.rotation.y = Math.PI - Math.atan2(Math.sin(st.ry) + caveSlope(st.s) * Math.cos(st.ry), Math.cos(st.ry));
      actor.userData.animate(anim, time);
    },
    // eye = altura dos olhos; walk = 0..1 (balança a cabeça ao andar); scare = tremida quando é pego;
    // yaw/pitch = para onde a câmera está olhando (0 = para a frente do túnel; π = para trás).
    update(time, st, eye, walk, scare, yaw = 0, pitch = 0) {
      const f = shafts.map((sh) => flicker(time, sh.i));
      shafts.forEach((sh, i) => {
        sh.light.intensity = 32 * f[i];
        sh.beam.material.opacity = 0.02 + 0.07 * Math.min(1.2, f[i]);
        sh.patch.material.opacity = 0.05 + 0.15 * Math.min(1.2, f[i]);
        sh.hole.material.color.setScalar(0.35 + 0.6 * Math.min(1, f[i]));
      });
      const nearest = shafts.reduce((a, b) => (Math.abs(b.light.position.z + st.s) < Math.abs(a.light.position.z + st.s) ? b : a));
      const fk = f[nearest.i];
      lantern.intensity = 6 + 2 * Math.min(1, fk) * (0.9 + 0.1 * Math.sin(time * 31));
      ambient.intensity = 0.18 + 0.22 * Math.min(1, fk);
      for (const dr of drips) {
        const u = (time + dr.d.s * 0.37) % dr.d.period;
        const y = CEIL - 0.4 - 0.5 * 9.8 * u * u;
        dr.drop.visible = y > 0.05;
        dr.drop.position.copy(W(dr.d.s, dr.d.x, Math.max(0.05, y)));
        const splash = y <= 0.05 ? 1 + Math.min(0.4, (u - Math.sqrt((CEIL - 0.45) / 4.9)) * 3) : 1;
        dr.ring.scale.setScalar(splash);
      }
      st.zombies.forEach((z, i) => {
        const m = zombies[i];
        m.position.copy(W(z.s, z.x, 0));
        const dx = st.x - z.x, ds = st.s - z.s;
        m.rotation.y = Math.PI - Math.atan2(dx + caveSlope(z.s) * ds, ds) + Math.PI;
        m.userData.animate(z.chase > 0.4 ? 'chase' : 'walk', time + i * 1.3);
      });
      const bob = Math.sin(time * 9) * 0.05 * walk;
      const shake = scare > 0 ? (Math.random() - 0.5) * 0.18 * scare : 0;
      camera.position.copy(W(st.s, st.x + shake, eye + bob));
      const ahead = 3.5;
      look.copy(W(st.s + ahead, st.x * 0.7, eye - 0.15)).sub(camera.position);
      look.applyAxisAngle(UP, -yaw);
      look.y -= pitch * 3;
      camera.lookAt(look.add(camera.position));
    },
    resize(aspect) {
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? 82 : 70;
      camera.updateProjectionMatrix();
    },
  };
}
