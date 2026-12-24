// As duas cenas de cinema do resgate: as metades se juntam (no fundo) e o navio rasga a superfície.
// Tudo é função do tempo da cena (t, em segundos): os dois tablets mostram a mesma coisa pelo relógio comum.
import * as THREE from 'three';
import { passo, mix } from './ruido.js';
import { ESC, conves } from './navio.js';
import { CALADO, ondas } from './resgate.js';
const V3 = THREE.Vector3, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sai = (u) => 1 - (1 - lim(u)) ** 2.4;
export const DURA = { junta: 9, sobe: 31.5 };
// tomadas da saída da água; os tempos seguem a trilha de som.js (o tema entra em 14,6 s)
const T = { rosto: 4.3, silhueta: 8.3, calma: 12, sobe: 14.2, cai: 19.5, bate: 20.7, volta: 23.2, luzes: 24.6, leme: 27.3, titulo: 28.3 };
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new V3(), _s = new V3(ESC, ESC, ESC);
export const matriz = (m, x, y, z, a, arfa = 0, rola = 0) => m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rola, a, arfa, 'YZX')), _s); // proa para cima: arfa positiva
export function criarCenas({ mundo, nevoa, bolhas, som, tremer }) {
  let b = null, fundoM = null, chao = -29, reg = 0; const p0 = new V3(), q0 = new THREE.Quaternion(), s0 = new V3(), qb = new THREE.Quaternion(), F = new V3(), S = new V3(), v = new V3(), w = new V3(), o = new V3();
  const pt = (u, l, y, r = new V3()) => r.set(b.x + F.x * u + S.x * l, y, b.z + F.z * u + S.z * l), solo = (u, l) => { pt(u, l, 0, o); return mundo.topoPedra(o.x, o.z); };
  const passou = (t, dt, k) => t >= k && t - dt < k;
  const C = {
    preparar(barco, base) { b = barco; fundoM = base; base.decompose(p0, q0, s0); F.set(Math.cos(b.a), 0, -Math.sin(b.a)); S.set(Math.sin(b.a), 0, Math.cos(b.a)); chao = p0.y; reg = 0; },
    // onde fica cada polvo na cena (n: 0, 1, 2…): devolve lugar, para onde olha e quanto inclina para trás
    lugar(q, t, n, s) { const l = q === 'junta' ? 21 : t < T.rosto ? 12.5 : 17, u = (q === 'junta' ? -16 : 22) + n * 3.6 * (n % 2 ? 1 : 1), y = solo(u, l) + (.36 + (q === 'sobe' && t < T.rosto ? .05 * Math.sin(t * 19 + n) : 0)) * s; return { p: pt(u, l, y), olha: w.copy(S).multiplyScalar(-1).clone(), sobe: q === 'junta' ? .25 : t < T.rosto ? .30 : .30 + .42 * passo(T.rosto + .4, T.rosto + 2.6, t) }; },
    pose(q, t, m) {
      if (q === 'junta') return m.copy(fundoM); ondas(b, t);
      if (t < T.calma) { const y = t < T.rosto ? .16 * t * passo(1.4, 4, t) : t < T.silhueta ? .7 + (t - T.rosto) * 1.1 : 5 + 17 * ((t - T.silhueta) / 3.7) ** 1.5, k = passo(1.5, 8, t), tr = (1 - passo(3, 7, t)) * passo(.6, 1.4, t); _q.setFromEuler(_e.set(0, b.a, .10 * passo(T.silhueta, T.calma, t), 'YZX')); qb.copy(q0).slerp(_q, k); return m.compose(_p.set(p0.x + tr * .10 * Math.sin(t * 41), chao + y + tr * .07 * Math.sin(t * 53), p0.z + tr * .10 * Math.sin(t * 37)), qb, s0); }
      if (t < T.sobe) return matriz(m, b.x, -70, b.z, b.a);
      const u = (t - T.sobe) / (T.cai - T.sobe), s = -46 * (1 - sai(u)); let y, arfa; if (t < T.cai) { y = mix(-44, -6.4, sai(u * 1.04)); arfa = mix(.46, .28, passo(0, 1, u)); } else if (t < T.bate) { const f = (t - T.cai) / (T.bate - T.cai); y = mix(-6.4, -CALADO - 1.9, f * f); arfa = .28 * (1 - f * f) - .035 * f; } else { const d = t - T.bate, k = Math.exp(-d * .75); y = -CALADO + b.y - 1.9 * k * Math.cos(d * 1.9); arfa = b.arfa - .035 * k * Math.cos(d * 2.2); }
      return matriz(m, b.x + F.x * s, y, b.z + F.z * s, b.a, arfa, b.rola * passo(T.bate, T.bate + 3, t) + (t > T.bate ? .05 * Math.exp(-(t - T.bate) * .6) * Math.sin((t - T.bate) * 1.7) : 0));
    },
    tarde: (q, t) => (q === 'sobe' && t >= T.calma ? 1 : 0), molha: (q, t) => (q === 'sobe' ? passo(T.sobe - .1, T.sobe, t) : 0), acesas: (q, t) => (q === 'junta' || t < T.luzes ? 0 : t < T.luzes + .9 ? +(Math.sin(t * 47) > -.1) : 1), novo: (q, t) => (q === 'junta' ? lim((t - 6) / 2.6) : 1), juntar: (q, t) => (q === 'junta' ? lim((t - .5) / 5) : 1), sentados: (q, t) => q === 'sobe' && t >= T.volta,
    sombra: (q, t) => (q === 'sobe' && t > T.rosto && t < T.silhueta ? .22 + .9 * Math.abs(Math.sin(t * 2.3)) * passo(T.rosto, T.rosto + .5, t) : 1), titulo: (q, t) => (q === 'sobe' && t > T.titulo ? 'O NAVIO VOLTOU!' : q === 'junta' && t > 6.4 ? 'CASCO CONSERTADO!' : ''),
    // câmera: cam no lugar e olhando; devolve a abertura da lente
    camera(q, t, cam, m, gente) {
      let f = 50; const olha = (x) => cam.lookAt(x), dentro = (x, y, z, r) => r.set(x, y, z).applyMatrix4(m), agua = () => { cam.position.y = Math.min(-.6, Math.max(cam.position.y, mundo.topoPedra(cam.position.x, cam.position.z) + .55)); };
      if (q === 'junta') { const u = t / DURA.junta; pt(mix(-42, -26, passo(0, 1, u)), mix(34, 30, u), chao + mix(6, 10, u), cam.position); agua(); if (t > 5.4) cam.position.y += .25 * Math.exp(-(t - 5.4) * 4) * Math.sin(t * 60); olha(pt(mix(-20, -9, passo(.1, 1, u)), 0, chao + mix(7, 9, u), v)); return 54; }
      if (t < T.rosto) { const u = t / T.rosto; pt(mix(39, 34, u), mix(22, 19, u), 0, cam.position); cam.position.y = solo(39, 22) + 1.1; agua(); olha(pt(17, 5, chao + mix(5, 8, u), v)); f = 58; }
      else if (t < T.silhueta) { const u = passo(0, 1, (t - T.rosto) / (T.silhueta - T.rosto)), g = gente[0]?.c.p || pt(22, 17, chao), h = gente[1]?.c.p, z = gente[0]?.c.s || 1; w.copy(g); if (h) w.add(h).multiplyScalar(.5); const d = mix(h ? 8.4 : 6.4, h ? 5.6 : 3.9, u) * Math.max(.7, z / 1.55); cam.position.copy(w).addScaledVector(S, -d).addScaledVector(F, 1.2 - 1.6 * u); cam.position.y = w.y + mix(.2, -.1, u) * z; agua(); olha(v.copy(w).setY(w.y + mix(.55, .42, u) * z)); f = 46; } // o rosto de quem vê: a câmera chega devagar
      else if (t < T.calma) { const u = (t - T.silhueta) / (T.calma - T.silhueta); pt(mix(-30, -18, u), -24, 0, cam.position); cam.position.y = solo(-24, -24) + 1.4; agua(); olha(pt(mix(4, 14, u), -2, chao + mix(12, 23, u), v)); f = 66; }
      else if (t < T.sobe) { const u = (t - T.calma) / (T.sobe - T.calma); pt(mix(66, 60, u), mix(27, 24, u), 1.9, cam.position); olha(pt(12, -2, 3.4, v)); f = 46; }
      else if (t < T.cai + .35) { const u = (t - T.sobe) / (T.cai + .35 - T.sobe); pt(mix(60, 71, u), mix(18, 24, u), mix(1.2, 2.0, u), cam.position); dentro(mix(37, 27, u), mix(7, 7, u), 0, w); v.copy(pt(16, 0, 4)).lerp(w, passo(0, .3, u) * .92); v.y = Math.max(3.4, v.y); olha(v); f = mix(50, 66, passo(.1, .9, u)); }
      else if (t < T.volta) { const u = (t - T.cai - .35) / (T.volta - T.cai - .35), k = t > T.bate ? Math.exp(-(t - T.bate) * 1.7) : 0; pt(mix(34, 28, u), mix(74, 80, u), mix(5, 7, u), cam.position); cam.position.x += k * .8 * Math.sin(t * 63); cam.position.y += k * .7 * Math.sin(t * 71); olha(pt(8, 0, 9, v)); f = 56; }
      else if (t < T.leme) { const u = passo(-.15, 1.1, (t - T.volta) / (T.leme - T.volta)), a = mix(.45, 1.75, u), R = mix(88, 66, u); pt(Math.cos(a) * R, Math.sin(a) * R, mix(8, 25, u), cam.position); olha(pt(2, 0, 9, v)); f = 52; }
      else { const u = passo(0, 1, (t - T.leme) / 3.2); dentro(mix(44, 11.6, u), mix(22, 14.0, u), mix(20, 1.5, u), cam.position); olha(dentro(mix(6, 2.2, u), mix(10, 12.45, u), 0, v)); f = mix(50, 42, u); } // chega no aquário: lá estão eles
      return f;
    },
    // barulhos e partículas; roda uma vez por quadro
    passo(q, t, dt, m) {
      const r = () => Math.random(), casco = (x, y, z) => v.set(x, y, z).applyMatrix4(m), solta = (tipo, p, n, x) => nevoa.soltar(tipo, p.x, p.y, p.z, n, x); reg += dt; const vez = reg > .033; if (vez) reg = 0;
      if (q === 'junta') {
        if (passou(t, dt, .5) || passou(t, dt, 2.8)) { som.range(); tremer(.5); } if (vez && t > .5 && t < 5.5) { solta('areia', casco(-34 + r() * 26, .3, (r() - .5) * 14), 2, { tam: 3.2, vida: 2.6, vy: 1.2, esp: 1.5, cresce: 2.2 }); bolhas.soltar(casco(-30 + r() * 20, 3 + r() * 5, 5), 2, 2, null, .22); }
        if (passou(t, dt, 5.45)) { som.bum(); som.martelo(); tremer(1.4); for (let k = 0; k < 14; k++) { solta('faisca', casco(-19, r() * 9, (k % 2 ? 1 : -1) * 6.4), 8, { tam: .34, vida: .9, sopro: 7, g: 3, cresce: .3 }); solta('areia', casco(-22 + r() * 12, .2, (r() - .5) * 18), 7, { tam: 4.5, vida: 3, vy: 2.4, sopro: 3, esp: 2, cresce: 2.4 }); } }
        if (vez && t > 6 && t < 8.6) { const x = (t - 6) / 2.6 * 96 - 46; if (x > -39 && x < 38) for (const l of [1, -1]) solta('faisca', casco(x, 1 + r() * 8, l * 6.3), 3, { tam: .26, vida: .6, sopro: 2.4, cresce: .3 }); if (r() < .2) som.peca(); } return;
      }
      if (t < T.silhueta) { if (passou(t, dt, .7) || passou(t, dt, 2.6) || passou(t, dt, 5.2)) som.range(); if (t < T.rosto && t > .6) tremer(.25 + .1 * t); if (vez && t > .6) { solta('areia', casco(-38 + r() * 76, .1, (r() < .5 ? -1 : 1) * (3 + r() * 5)), 3, { tam: 4, vida: 2.8, vy: 1, sopro: 2.6, esp: 2, cresce: 2.4 }); bolhas.soltar(casco(10 + r() * 25, r() * 3, 6), 4, 3, null, .3); if (t > T.rosto) bolhas.soltar(pt(22 + r() * 6, 14.5, chao + .5, o), 2, 2.5, null, .16); } }
      else if (t < T.calma) { if (vez) for (let k = 0; k < 3; k++) bolhas.soltar(casco(-38 + r() * 76, 0, (r() - .5) * 10), 4, 3, { x: 0, y: 2, z: 0 }, .5); if (passou(t, dt, 9.6)) som.range(); }
      else if (t < T.sobe) { if (vez && t > T.calma + .7) { const k = (t - T.calma) / 2.2; nevoa.soltar('agua', ...pt(10 + r() * 14, (r() - .5) * 12 * k, 0).toArray(), 2 + 5 * k | 0, { tam: 1.6 + 2.6 * k, vida: .9, vy: 1.5 + 4 * k, sopro: 1.5, esp: 3, g: 6, cresce: 1.8 }); } }
      else if (t < T.volta + 5) {
        if (passou(t, dt, T.sobe + .55)) { som.onda(); tremer(1); for (let k = 0; k < 26; k++) nevoa.soltar('agua', ...pt(12 + r() * 12, (r() - .5) * 14, 0).toArray(), 7, { tam: 5, vida: 2.3, vy: 8 + 9 * r(), sopro: 6, esp: 2, g: 9, cresce: 2 }); } if (passou(t, dt, T.sobe + 2.4)) som.onda();
        if (vez && t < T.bate) { for (let k = 0; k < 14; k++) { const x = -38 + r() * 76, l = r() < .5 ? -1 : 1, z = l * (x > 16 ? 6.2 * (1 - ((x - 16) / 23) ** 2.3) : 6.2), y = r() * (conves(x) + 1.2); casco(x, y, z); if (v.y > .4) solta('agua', v, 1, { tam: 1.5, vida: 1.5, vx: S.x * l * 1.6 - F.x * 2, vy: -1, vz: S.z * l * 1.6 - F.z * 2, sopro: .8, esp: .3, g: 9.8, cresce: 2, freio: .3 }); }
          for (let x = -38; x < 38; x += 3) { casco(x, 0, 0); const q0 = v.y; casco(x, conves(x), 0); if (q0 < 1 && v.y > -1 && r() < .55) for (const l of [1, -1]) nevoa.soltar('agua', v.x + S.x * l * 8.4, .3, v.z + S.z * l * 8.4, 2, { tam: 3.4, vida: 1.5, vx: S.x * l * 4, vy: 6, vz: S.z * l * 4, sopro: 2.5, esp: 1.4, g: 9, cresce: 2 }); } }
        if (passou(t, dt, T.bate)) { som.onda(); som.bum(); tremer(2.2); for (let x = -8; x < 41; x += 1.5) for (const l of [1, -1]) { casco(x, 3.4, l * 5); { const h = 5 + 17 * r() ** 2, q = 7 + 9 * r(); nevoa.soltar('agua', v.x, .4, v.z, 10, { tam: 2.6 + h * .13, vida: 2.4, vx: S.x * l * q, vy: h, vz: S.z * l * q, sopro: 3, esp: 1.2, g: 9, cresce: 2.2, freio: .6 }); } } }
        if (vez && t > T.bate) { const k = 1 - passo(T.bate, T.volta + 4.5, t); for (let i = 0; i < 9 * k; i++) { const x = -36 + r() * 70, l = r() < .5 ? -1 : 1; casco(x, conves(x) - .4, l * (x > 16 ? 6.3 * (1 - ((x - 16) / 23) ** 2.3) : 6.3)); solta('agua', v, 1, { tam: 1.1, vida: 1.3, vx: S.x * l * 1.4, vz: S.z * l * 1.4, sopro: .4, esp: .3, g: 9.8, cresce: 2, freio: .3 }); } }
      }
      if (passou(t, dt, T.luzes)) som.peca(); if (passou(t, dt, T.luzes + .8)) som.buzina(); if (vez && t > T.luzes && r() < .6) solta('fumaca', casco(-6.3, 14.3, 0), 1, { tam: 3, vida: 3.6, vy: 3.4, vx: -F.x * 2, vz: -F.z * 2, sopro: .5, esp: .4, cresce: 3, freio: .4 });
    },
  }; return C;
}
