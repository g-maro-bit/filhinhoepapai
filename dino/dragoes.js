// Os dois dragões: o medieval (asas de morcego, cor do T-Rex) e o chinês (serpente vermelha e dourada).
// Montados virados para +Z, com ~2 de comprimento no tamanho 1, no mesmo formato de modelo dos dinossauros.
import * as THREE from '../vendor/three.module.js';

// Tubo de raio variável [x, y, z, rx, ry?] com escamas na escala do mundo (não esticam nas partes finas).
function tube(mat, pts, par, o = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const rad = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[3], p[4] ?? p[3], 0)));
  const seg = o.seg || 40, rs = o.rs || 14, g = new THREE.TubeGeometry(curve, seg, 1, rs, false);
  const pos = g.attributes.position, uv = g.attributes.uv, fr = curve.computeFrenetFrames(seg, false), L = curve.getLength(), Y = new THREE.Vector3(0, 1, 0);
  let circ = 0;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPointAt(t), R = rad.getPointAt(t); circ += Math.PI * (R.x + R.y) / (seg + 1);
    const side = new THREE.Vector3().crossVectors(fr.tangents[i], Y); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    const up = new THREE.Vector3().crossVectors(side, fr.tangents[i]).normalize();
    for (let j = 0; j <= rs; j++) { const a = j / rs * Math.PI * 2, k = i * (rs + 1) + j; pos.setXYZ(k, c.x + side.x * Math.cos(a) * Math.max(R.x, 0.003) + up.x * Math.sin(a) * Math.max(R.y, 0.003), c.y + side.y * Math.cos(a) * Math.max(R.x, 0.003) + up.y * Math.sin(a) * Math.max(R.y, 0.003), c.z + side.z * Math.cos(a) * Math.max(R.x, 0.003) + up.z * Math.sin(a) * Math.max(R.y, 0.003)); }
  }
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * L / 0.5, uv.getY(k) * circ / 0.5);
  g.computeVertexNormals(); par.add(new THREE.Mesh(g, mat));
  if (o.cap !== false) for (const e of [pts[0], pts[pts.length - 1]]) { const s = new THREE.Mesh(SPH, mat); s.scale.set(e[3], e[4] ?? e[3], e[3]); s.position.set(e[0], e[1], e[2]); par.add(s); }
  return curve;
}
const SPH = new THREE.SphereGeometry(1, 18, 12);
const ball = (mat, r, x, y, z, par, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(SPH, mat); m.position.set(x, y, z); m.scale.set(r * sx, r * sy, r * sz); par.add(m); return m; };
const cone = (mat, r, h, x, y, z, rx, ry, rz, par, seg = 8) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); par.add(m); return m; };
const horn = (mat, pts, par) => tube(mat, pts, par, { rs: 8, seg: 16 });
const claws = (mat, x, y, z, s, par, n = 3) => { for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.38; const c = cone(mat, 0.028 * s, 0.13 * s, x + Math.sin(a) * 0.12 * s, y, z + Math.cos(a) * 0.12 * s, Math.PI / 2 - 0.3, 0, 0, par); c.rotation.order = 'YXZ'; c.rotation.y = a; } };
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
function ribTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { const x = i * 16, gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(0.8, '#bbb'); gr.addColorStop(1, '#666'); g.fillStyle = gr; g.fillRect(x, 0, 16, 128); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const scaled = (color, map, o = {}) => new THREE.MeshStandardMaterial({ color, map, bumpMap: map, bumpScale: o.bump ?? 1, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0, side: o.side || THREE.FrontSide });

// scaleTex(stripes) vem do jogo (a mesma pele dos dinossauros).
export function makeDragon(kind, scaleTex) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const art = new THREE.Group(); body.add(art); // o desenho original, depois encolhido para o tamanho do jogo
  const head = new THREE.Group(), jaw = new THREE.Group(), legs = [], wings = [];
  const d = { root, body, head, jaw, legs, hide: null, loft: null, backDeco: [], wings, kind, biped: false, phase: 0, chomp: 0, swayAmp: 0, flying: 0, dragon: true };
  if (kind === 'dragao') {
    const sk = scaled(0x8f8550, scaleTex(true)), bl = scaled(0xc2b088, ribTex(), { bump: 2.5 }), bone = M(0xece2c6, { roughness: 0.35 }), dk = scaled(0x4a3c28, scaleTex(false)), claw = M(0x221a12, { roughness: 0.3 });
    const memb = scaled(0xa08c58, scaleTex(false), { side: THREE.DoubleSide, bump: 0.4, rough: 0.9 }); memb.emissive = new THREE.Color(0x3a2c14);
    const spine = [[0, .75, -3.4, .03, .02], [0, .72, -2.8, .08, .07], [0, .82, -2.1, .16, .15], [0, 1.02, -1.3, .32, .3], [0, 1.2, -.5, .55, .5], [0, 1.3, .25, .58, .55], [0, 1.42, .85, .42, .42], [0, 1.72, 1.25, .24, .26], [0, 2.12, 1.45, .19, .2], [0, 2.42, 1.6, .17, .18]];
    tube(sk, spine, art, { seg: 70, rs: 18 });
    tube(bl, [[0, .85, -1.4, .26, .18], [0, .82, -.5, .47, .4], [0, .92, .4, .47, .42], [0, 1.22, .98, .3, .26], [0, 1.6, 1.33, .17, .14], [0, 2.05, 1.55, .12, .1]], art, { seg: 40 });
    { const sh = new THREE.Shape(); sh.moveTo(0, .55); sh.quadraticCurveTo(.32, .15, .22, -.05); sh.lineTo(0, .08); sh.lineTo(-.22, -.05); sh.quadraticCurveTo(-.32, .15, 0, .55);
      const sp = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelSize: .02, bevelThickness: .02 }), dk); sp.rotation.set(Math.PI / 2, 0, Math.PI); sp.position.set(0, .77, -3.35); sp.scale.setScalar(.7); art.add(sp); }
    head.position.set(0, 2.5, 1.68); head.rotation.x = .15; head.scale.setScalar(1.28); art.add(head);
    tube(sk, [[0, .02, -.12, .21, .21], [0, .04, .12, .2, .17], [0, 0, .38, .15, .11], [0, -.02, .6, .09, .07]], head);
    jaw.position.set(0, -.1, -.05); head.add(jaw);
    tube(sk, [[0, -.02, 0, .15, .09], [0, -.07, .35, .11, .06], [0, -.07, .57, .09, .05]], jaw);
    tube(M(0x5a1d18, { roughness: .6 }), [[0, 0, .05, .13, .04], [0, -.01, .5, .09, .03]], jaw, { cap: false });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) { cone(bone, .018, .07, s * (.09 - i * .012), -.08, .18 + i * .1, Math.PI, 0, 0, head); cone(bone, .016, .06, s * (.075 - i * .01), -.05, .25 + i * .09, 0, 0, 0, jaw); }
      ball(sk, .07, s * .12, .13, .14, head, 1.3, .55, 1.6);
      ball(M(0xffc21a, { emissive: 0xff8a00, emissiveIntensity: .6, roughness: .15 }), .045, s * .155, .08, .2, head, .8, 1, 1.1); ball(M(0x000000), .022, s * .188, .08, .215, head, .35, 1, .9);
      ball(M(0x15100a), .016, s * .04, .035, .64, head, 1, .6, .5);
      horn(bone, [[s * .12, .15, -.05, .06], [s * .2, .28, -.32, .045], [s * .22, .3, -.6, .025], [s * .2, .22, -.8, .006]], head);
      horn(bone, [[s * .19, .02, -.05, .03], [s * .32, .02, -.22, .018], [s * .38, -.04, -.35, .004]], head);
      for (let i = 0; i < 3; i++) cone(bone, .02, .09, s * .17, -.02 - i * .03, -i * .08, 0, 0, s * -1.3, head);
    }
    const back = new THREE.CatmullRomCurve3(spine.map((p) => new THREE.Vector3(p[0], p[1] + p[4] * .85, p[2])));
    for (let i = 2; i < 30; i++) { const t = i / 30, p = back.getPointAt(t), big = Math.sin(t * Math.PI) + .25; cone(bone, .04 * big + .015, .18 * big + .06, 0, p.y + .05 * big, p.z, -.35, 0, 0, art); }
    // pernas: cada uma num grupo com pivô no quadril (o jogo gira para andar e recolhe voando)
    const leg = (s, z, y0, fr) => { const g = new THREE.Group(); g.position.set(s * .42, y0, z); art.add(g); legs.push(g); const x = s * .08;
      if (fr) { ball(sk, .2, -s * .06, -.05, 0, g, .8, 1.1, 1); tube(sk, [[0, -.1, 0, .2], [x, .75 - y0, -.18, .15], [x, .42 - y0, .02, .12], [x, .12 - y0, .12, .11]], g); }
      else { ball(sk, .4, 0, -.1, 0, g, .75, 1.1, 1.25); tube(sk, [[s * .03, -.15, .05, .24], [x, .65 - y0, .32, .17], [x, .38 - y0, -.08, .12], [x, .12 - y0, .02, .11]], g); }
      const fz = fr ? .2 : .12; ball(sk, .15, x, .08 - y0, fz, g, 1, .55, 1.5); claws(bone, x, .06 - y0, fz + .14, 1.5, g); void claw; };
    for (const s of [-1, 1]) { leg(s, .75, 1.2, true); leg(s, -.55, 1.15, false); }
    for (const s of [-1, 1]) { // asa: grupo de fora gira (bater/dobrar), o de dentro é o desenho espelhado
      const w = new THREE.Group(); w.position.set(s * .32, 1.6, .4); w.userData.sd = s; art.add(w); wings.push(w);
      const g = new THREE.Group(); g.scale.set(s * .9, .9, .9); g.rotation.set(-.15, s * .3, s * -.25); w.add(g);
      const Wp = new THREE.Vector3(1.05, 1.15, -.35), tips = [[2.6, 1.75, -.6], [2.7, .75, -1.25], [2.2, -.05, -1.75], [1.45, -.35, -2.05]].map((a) => new THREE.Vector3(...a)), B = new THREE.Vector3(0, -.45, -1.55), O = new THREE.Vector3();
      ball(sk, .14, 0, 0, 0, g, 1, .8, 1.2); tube(sk, [[0, 0, 0, .08], [.55, .75, -.1, .05], [Wp.x, Wp.y, Wp.z, .04]], g, { rs: 10 }); cone(bone, .03, .14, Wp.x - .02, Wp.y + .08, Wp.z + .06, -.5, 0, .4, g);
      for (const t of tips) { const m = Wp.clone().lerp(t, .5).add(new THREE.Vector3(0, .08, 0)); tube(sk, [[Wp.x, Wp.y, Wp.z, .045], [m.x, m.y, m.z, .03], [t.x, t.y, t.z, .01]], g, { rs: 6, seg: 14 }); }
      const ring = [...tips, B], v = [], uv = [], add = (...ps) => { for (const p of ps) { v.push(p.x, p.y, p.z); uv.push(p.x * 1.5, p.y * 1.5); } };
      for (let i = 0; i < ring.length - 1; i++) { const a = ring[i], b = ring[i + 1], mid = a.clone().lerp(b, .5).lerp(Wp, .28);
        const q = (t) => a.clone().multiplyScalar((1 - t) ** 2).add(mid.clone().multiplyScalar(2 * (1 - t) * t)).add(b.clone().multiplyScalar(t * t));
        for (let k = 0; k < 6; k++) add(Wp, q(k / 6), q((k + 1) / 6)); }
      add(Wp, B, O); add(Wp, O, tips[0].clone().lerp(Wp, .98));
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, memb));
    }
    d.waveCfg = { z0: -0.8, zl: 2.8, ax: 0.12, ay: 0.3, k: 1.3, w: 4.5 }; // só a cauda ondula
    art.scale.setScalar(0.42); art.position.z = 0.15;
  } else { // dragão chinês
    const sk = scaled(0xe0402c, scaleTex(false), { rough: .55, metal: .1, bump: .8 }); sk.map.repeat.set(.55, .55);
    const gd = scaled(0xf0b83a, ribTex(), { bump: 2, metal: .35, rough: .4 }), gold = M(0xf3c23c, { roughness: .3, metalness: .6 }), gn = M(0x2a9a55), wh = M(0xfff6e0);
    const N = 30, pts = []; for (let i = 0; i <= N; i++) { const t = i / N, R = .32 * (1 - t) ** .7 + .03; pts.push([Math.sin(t * Math.PI * 1.6) * .7, .9 + Math.sin(t * Math.PI * 3 + .9) * .5 + (1 - t) * .9 - t * .3, (2.2 - t * 6.6), R, R * 1.05]); }
    const c = tube(sk, pts, art, { seg: 110, rs: 16 });
    tube(gd, pts.slice(0, N).map((p) => [p[0], p[1] - p[4] * .4, p[2], p[3] * .92, p[4] * .68]), art, { seg: 100, rs: 12 });
    for (let i = 2; i < 90; i += 2) { const t = i / 90, p = c.getPointAt(t), R = .32 * (1 - t) ** .7 + .03; cone(gn, R * .28, R * 1.1, p.x, p.y + R * .95, p.z, -.5, 0, 0, art, 6); }
    for (let i = 0; i < 22; i += 2) { const p = c.getPointAt(i / 120); for (const s of [-1, 1]) cone(gn, .07, .45, p.x + s * .18, p.y + .2, p.z, -1.9, 0, s * -.7, art, 6); }
    const te = c.getPointAt(1); ball(gn, .12, te.x, te.y, te.z, art);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28, spr = k % 2 ? .35 : .2, g = new THREE.Group(); g.position.copy(te); art.add(g); cone(gn, .09, .85, 0, 0, -.4, -Math.PI / 2, 0, 0, g, 6); g.rotation.set(Math.sin(a) * spr, Math.cos(a) * spr, 0); }
    const p0 = c.getPointAt(0); head.position.set(p0.x, p0.y + .2, p0.z + .2); head.rotation.x = -.1; head.scale.setScalar(1.2); art.add(head);
    tube(sk, [[0, .02, -.1, .34, .3], [0, .04, .25, .28, .22], [0, 0, .6, .2, .15], [0, .02, .8, .19, .15]], head);
    ball(sk, .12, 0, .08, .86, head, 1.5, .85, .8); for (const q of [-1, 1]) ball(M(0x3a0a06), .025, q * .08, .1, .95, head, 1, .6, 1);
    jaw.position.set(0, -.2, 0); head.add(jaw);
    tube(sk, [[0, 0, 0, .22, .1], [0, -.12, .45, .16, .07], [0, -.14, .7, .13, .06]], jaw); tube(M(0x7a1a14), [[0, .05, .05, .2, .06], [0, 0, .6, .13, .04]], jaw, { cap: false });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) { cone(wh, .025, .09, s * (.15 - i * .02), -.11, .35 + i * .12, Math.PI, 0, 0, head); cone(wh, .022, .08, s * (.13 - i * .02), -.07, .38 + i * .1, 0, 0, 0, jaw); }
      cone(wh, .04, .18, s * .17, -.1, .75, Math.PI, 0, 0, head);
      ball(wh, .12, s * .19, .17, .3, head, 1, 1, .9); ball(M(0xffb000), .07, s * .23, .18, .36, head); ball(M(0x111111, { roughness: .1 }), .04, s * .25, .18, .39, head);
      ball(gn, .08, s * .17, .25, .32, head, 1.4, .45, 1.2);
      horn(gold, [[s * .12, .27, -.05, .05], [s * .22, .6, -.3, .04], [s * .2, .9, -.55, .02]], head); horn(gold, [[s * .2, .55, -.25, .025], [s * .4, .72, -.28, .012]], head); horn(gold, [[s * .21, .78, -.45, .02], [s * .38, .92, -.5, .01]], head);
      tube(gold, [[s * .14, .04, .86, .016], [s * .45, .12, .95, .013], [s * .8, .08, .75, .01], [s * 1.0, -.1, .5, .007], [s * 1.0, -.3, .25, .004]], head, { rs: 5, seg: 20, cap: false });
      for (let i = 0; i < 12; i++) cone(gn, .11, .6, s * (.2 + i * .015), .1 - i * .06, -.18 - i * .03, -1.95 + i * .1, 0, s * (-.5 - i * .08), head, 6);
      for (let i = 0; i < 3; i++) cone(gn, .05, .3, s * .08, -.42 - i * .02, .2 - i * .1, Math.PI - .3, 0, s * .3, head, 6);
    }
    const pearl = ball(M(0xeaf6ff, { emissive: 0x6ab8ff, emissiveIntensity: 1.3, metalness: .5, roughness: .05 }), .14, p0.x + .05, p0.y + .65, p0.z + 2.15, art); d.pearl = pearl;
    for (const t of [.16, .5]) for (const s of [-1, 1]) {
      const p = c.getPointAt(t), R = .32 * (1 - t) ** .7 + .03, g = new THREE.Group(); g.position.set(p.x + s * R * .7, p.y - R * .3, p.z); art.add(g); legs.push(g);
      const fx = s * (R * .3 + .3), fy = Math.max(.08, p.y - .75) - g.position.y;
      ball(sk, .2, 0, 0, 0, g, 1, 1.1, 1.2); tube(sk, [[-s * .05, .05, 0, .18], [s * .3, -.3, -.05, .13], [fx, fy + .05, .15, .1]], g);
      for (let k = 0; k < 3; k++) cone(gn, .05, .3, s * .25, -.25 + k * .06, -.12 - k * .04, -2.1, 0, s * .35, g, 6);
      ball(sk, .12, fx, fy, .2, g, 1, .6, 1.2); claws(gold, fx, fy - .02, .27, 1.3, g, 4);
    }
    d.waveCfg = { z0: 4.0, zl: 7.5, ax: 0.6, ay: 0.5, k: 1.6, w: 4.8 }; // o corpo todo serpenteia, a cabeça fica firme
    art.scale.setScalar(0.34); art.position.z = 0.1;
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  d.art = art; addWave(d);
  return d;
}

// Onda que corre pelo corpo (feita na placa de vídeo): cada ponto se mexe conforme a distância da cabeça.
function addWave(d) {
  const u = d.waveU = { uTime: { value: 0 }, uAmp: { value: 0 }, uArt: { value: new THREE.Matrix4() }, uArtInv: { value: new THREE.Matrix4() }, uCfg: { value: new THREE.Vector4() }, uZ: { value: new THREE.Vector2() }, uNeck: { value: 0 } };
  const c = d.waveCfg; u.uCfg.value.set(c.ax, c.ay, c.k, c.w); u.uZ.value.set(c.z0, c.zl);
  const seen = new Set();
  d.art.traverse((o) => {
    if (!o.isMesh || seen.has(o.material)) return; seen.add(o.material);
    o.material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'uniform float uTime, uAmp, uNeck; uniform mat4 uArt, uArtInv; uniform vec4 uCfg; uniform vec2 uZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 aP = uArtInv * modelMatrix * vec4(transformed, 1.0);
        float mm = clamp((uZ.x - aP.z) / uZ.y, 0.0, 1.0); mm = pow(mm, 0.7) * (1.0 - 0.75 * smoothstep(0.6, 1.0, mm));
        float ph = uCfg.z * aP.z + uCfg.w * uTime;
        aP.x += uAmp * uCfg.x * mm * sin(ph + 1.57); aP.y += uAmp * uCfg.y * mm * sin(ph);
        float nw = smoothstep(0.9, 1.7, aP.z) * uNeck; // pescoço esticado para a frente e para baixo (voo bravo)
        if (nw != 0.0) { vec2 q = aP.yz - vec2(1.35, 0.9); float c = cos(nw), s = sin(nw); aP.yz = vec2(1.35, 0.9) + vec2(q.x * c - q.y * s, q.x * s + q.y * c); }
        transformed = (inverse(modelMatrix) * uArt * aP).xyz;`);
    };
    o.material.customProgramCacheKey = () => 'dragao-onda';
  });
}
const lerp = (a, b, k) => a + (b - a) * k;
// Animação dos dragões. dive: +1 descendo (mergulho), -1 subindo.
export function animateDragon(d, dt, speed, t) {
  const k = Math.min(1, dt * 4), fly = d.flying ? 1 : 0;
  d.air = lerp(d.air ?? fly, fly, Math.min(1, dt * 3)); const o = d.air;
  d.diveS = lerp(d.diveS ?? 0, (d.dive || 0) * o, k); const dv = d.diveS;
  const w = Math.min(1, speed);
  d.phase += dt * (2 + speed * 7);
  d.chomp = Math.max(0, d.chomp - dt * 4); d.roar = Math.max(0, (d.roar || 0) - dt * 0.6);
  const jawOpen = Math.sin(Math.min(1, d.chomp) * Math.PI) * 0.6 + (d.roar || 0) * 0.7;
  // onda do corpo
  const u = d.waveU; d.art.updateMatrixWorld(); u.uArt.value.copy(d.art.matrixWorld); u.uArtInv.value.copy(d.art.matrixWorld).invert();
  d.waveT = (d.waveT || 0) + dt * (d.kind === 'longo' ? 0.55 + 0.35 * w + 0.5 * Math.abs(dv) + (1 - o) * 0.2 * w : 0.5 + 0.5 * w);
  u.uTime.value = d.waveT;
  if (d.kind === 'longo') {
    u.uAmp.value = lerp(u.uAmp.value, 0.2 + o * (0.8 + 0.2 * w) + (1 - o) * 0.5 * w, k); // no chão só um pouco; no ar remexe como cobra na água
    d.body.rotation.x = lerp(d.body.rotation.x, o * (0.08 + dv * 0.12), k);
    d.body.position.y = o * Math.sin(t * 1.4) * 0.06;
    d.body.rotation.z = o * Math.sin(d.waveT * 4.8) * 0.04;
    d.head.rotation.x = d.headX = lerp(d.headX ?? -0.1, -0.1 - o * dv * 0.25 + o * Math.sin(d.waveT * 4.8 + 2.4) * 0.12, k);
    d.head.rotation.y = 0;
    d.legs.forEach((l, i) => { const walk = Math.sin(d.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.5 * w; const paddle = Math.sin(t * 3 + i * 1.6) * 0.35; l.rotation.x = lerp(walk, (i > 1 ? 1.9 : 1.3) + paddle * 0.3, o); });
    if (d.pearl) d.pearl.position.y += Math.sin(t * 2) * 0.002;
  } else {
    u.uAmp.value = lerp(u.uAmp.value, 0.4 + 0.6 * w + o * (0.5 - dv * 0.4), k);
    // voo: corpo inclinado para frente, pernas puxadas para trás, cabeça baixa e boca rosnando
    const flapRate = 1.0 + 0.3 * w - Math.max(0, dv) * 0.5 + Math.max(0, -dv) * 0.35; // batidas por segundo
    d.flapPh = ((d.flapPh || 0) + dt * flapRate * o) % 1;
    const uu = d.flapPh, down = uu < 0.35; // descida rápida (35%) e forte, subida lenta
    const val = down ? Math.cos(uu / 0.35 * Math.PI) : -Math.cos((uu - 0.35) / 0.65 * Math.PI); // 1 = asa em cima, -1 = embaixo
    const glide = Math.max(0, dv); // mergulhando: asas meio recolhidas em V para trás, tremendo
    const tremor = Math.sin(t * 19) * 0.04 * glide;
    for (const wg of d.wings) { const sd = wg.userData.sd;
      const flapA = lerp(-0.22 + (val + 1) / 2 * (1.15 + Math.max(0, -dv) * 0.25), 0.35 + Math.sin(t * 9) * 0.12 + tremor, glide);
      wg.rotation.z = sd * (o * flapA + (1 - o) * 0.9);
      wg.rotation.y = sd * (o * lerp((down ? 0.2 : -0.15) * Math.sin(Math.PI * (down ? uu / 0.35 : (uu - 0.35) / 0.65)), -0.75, glide) + (1 - o) * 1.1);
      wg.rotation.x = o * ((down ? -0.25 : 0.1) * (1 - glide) * Math.sin(Math.PI * (down ? uu / 0.35 : (uu - 0.35) / 0.65)) + glide * Math.sin(t * 11 + sd) * 0.16);
      wg.scale.set(1, 1, 1); wg.scale.x = (1 - o) * 0.45 + o * lerp(down ? 1 : 0.85 + 0.15 * Math.abs(val), 0.78, glide); }
    u.uNeck.value = lerp(u.uNeck.value, o * (0.5 - dv * 0.25), k);
    d.bodyPitch = lerp(d.bodyPitch ?? 0, o * (0.08 + dv * 0.12), k);
    const push = down ? Math.sin(Math.PI * uu / 0.35) : 0; // empurrão: o corpo sobe e avança na batida
    d.body.position.y = o * (push * 0.2 - (down ? 0 : Math.sin(Math.PI * (uu - 0.35) / 0.65) * 0.05)) + (1 - o) * (Math.abs(Math.sin(d.phase)) * 0.025 * w);
    d.body.position.z = o * push * 0.06; d.body.rotation.x = d.bodyPitch - o * push * 0.07;
    d.head.rotation.x = d.headX = lerp(d.headX ?? 0.15, (1 - o) * (Math.sin(d.phase * 2) * 0.04 * w + 0.15) + o * (0.12 - dv * 0.1 + push * 0.06), k);
    d.legs.forEach((l, i) => { const walk = Math.sin(d.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.55 * w; l.rotation.x = lerp(walk, (i % 2 === 0 ? 1.2 : 1.7) + Math.sin(t * 2 + i) * 0.04, o); });
  }
  d.jaw.rotation.x = Math.max(jawOpen, o * (d.kind === 'dragao' ? 0.18 + Math.max(0, d.diveS) * 0.25 : 0.08));
}
