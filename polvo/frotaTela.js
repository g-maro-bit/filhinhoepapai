// Desenho da frota pirata: o mesmo navio do pirata, sem gente nem comida, repetido com as mesmas malhas e materiais.
import * as THREE from 'three';
import { mergeGeometries } from './utils.js';
import { FROTA } from './frota.js';
export class FrotaTela {
  constructor(cena, pirata, n = FROTA.max) {
    const [casco, mastros] = pirata.g.children, velas = pirata.velas.map((l) => [mergeGeometries(l.map((o) => { const g = o.geometry.clone(); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; })), l[0].material]), agua = pirata.esteira.material.clone(); agua.uniforms = { ...pirata.esteira.material.uniforms, vel: { value: .8 } };
    this.l = Array.from({ length: n }, () => { const g = new THREE.Group(), por = (geo, mat, de) => { const o = new THREE.Mesh(geo, mat); o.receiveShadow = true; if (de) o.position.copy(de.position); g.add(o); return o; }; por(casco.geometry, casco.material); por(mastros.geometry, mastros.material); const v = velas.map(([a, m]) => por(a, m)), negra = por(pirata.negra.geometry, pirata.negra.material, pirata.negra), paz = por(pirata.paz.geometry, pirata.paz.material, pirata.paz), e = por(pirata.esteira.geometry, agua); e.receiveShadow = false; e.renderOrder = 3; g.rotation.order = 'YXZ'; g.visible = false; cena.add(g); return { g, v, negra, paz, e }; });
  }
  passo(nav, t, cam) {
    this.l.forEach((o, i) => { const q = nav[i]; if (!q) { o.g.visible = false; return; } const d = Math.hypot(cam.x - q.x, cam.z - q.z); o.g.visible = d < (cam.y > 0 ? 900 : 115); if (!o.g.visible) return; const w = q.id * 1.7;
      o.g.position.set(q.x, .18 * Math.sin(t * .6 + w), q.z); o.g.rotation.set(.035 * Math.sin(t * .7 + w) - q.g * .3, q.a, .02 * Math.sin(t * .53 + w)); const f = q.vida / FROTA.vida; o.v.forEach((m, k) => { m.visible = f > [.3, .55, 0][k]; }); o.negra.visible = f > 0; o.paz.visible = f <= 0; o.e.visible = d < 260 && q.v > 1.5; });
  }
}
