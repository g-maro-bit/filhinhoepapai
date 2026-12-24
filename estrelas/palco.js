// O palco: câmera, desenho na tela e troca de cenas. Recebe o estado do jogo e mostra o que combina com ele.
import { THREE, V, lim, passo, Lume, Oito, Nave, prepararOito, reflexos } from './pecas.js';
import { Quintal } from './quintal.js';
import { Espaco } from './espaco.js';
import { Lua, Gruta } from './lua.js';
const FAZ = { q: Quintal, e: Espaco, l: Lua, g: Gruta };
export class Palco {
  constructor(tela, { buf, tex, leve, evento, manual }) {
    this.evento = evento; this.leve = leve; this.tex = tex; const r = this.r = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!manual }); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = !leve; r.shadowMap.type = THREE.PCFShadowMap; this.dpr = leve ? 1 : Math.min(devicePixelRatio || 1, 1.6); for (const k in tex) { tex[k].colorSpace = THREE.SRGBColorSpace; tex[k].anisotropy = 4; tex[k].wrapS = THREE.RepeatWrapping; }
    prepararOito(r, buf, leve); this.env = reflexos(r); this.cam = new THREE.PerspectiveCamera(50, 1, .05, 2000); this.pc = V(0, 1.5, 4); this.ac = V(0, 2, -5); this.corte = true; this.nave = new Nave(this.env); this.lume = new Lume(); this.oito = new Oito(leve ? .4 : .4); this.cenas = {}; this.gas = 0; this.clarao = 0; this.quente = 0; this.exposicao = 1; this.lento = 0; this.janela();
  }
  c(k) { return this.cenas[k] ||= new FAZ[k](this); }
  janela() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = lim(50 * Math.pow(1.45 / (w / h), .45), 44, 74); this.cam.updateProjectionMatrix(); }
  // k = 0: vai direto; maior = segue mais rápido
  camera(p, a, k) { if (this.corte || !k) { this.pc.copy(p); this.ac.copy(a); this.corte = false; } else { const f = 1 - Math.exp(-this.dt * k); this.pc.lerp(p, f); this.ac.lerp(a, f); } this.cam.position.copy(this.pc); this.cam.lookAt(this.ac); }
  ir(k, modo, op) { const n = this.c(k); if (this.at !== n) { this.at = n; this.corte = true; } this.oito.fala = this.lume.fala = 0; this.clarao = this.quente = 0; n.entra(modo, op); }
  mostrar(e) { // estado do jogo -> cena
    const p = e.passo; this.reler = null;
    switch (e.cena) {
      case 'menu': return this.ir('q', 'menu'); case 'quintal': return this.ir('q', p ? 'achada' : 'procura'); case 'queda': return this.ir('q', 'queda'); case 'folhas': return this.ir('q', p ? 'sussurro' : 'folhas'); case 'nave': return this.ir('q', p ? 'segura' : 'nave');
      case 'voo': return this.ir('q', 'decola'); case 'historia': return this.ir('l', 'p' + p); case 'conversa': return this.ir('l', 'p5'); case 'escolha': return p ? this.ir('l', 'erro', { lugar: e.reler, de: true }) : this.ir('l', 'escolha');
      case 'caverna': this.faisca = e.faisca; return this.ir('l', 'chega'); case 'final': this.c('g').ni ||= undefined; return this.ir('g', 'pega', { faisca: e.faisca }); case 'fim': return this.ir('e', 'luz');
    }
  }
  trocar(q) { if (q === 'gruta') this.ir('g', 'procura', { faisca: this.faisca }); if (q === 'luzLua') this.ir('l', 'luz'); if (q === 'fimEspaco') { this.ir('e', 'luz'); this.fimAte = 11; } }
  toque(tipo, x, y, dx = 0, dy = 0) { this.at?.toque?.(tipo, x, y, dx, dy); }
  naTela(v) { const p = v.clone().project(this.cam); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, ok: p.z < 1 }; }
  passo(dt) {
    this.dt = dt; if (!this.at) return; this.at.passo(dt); if (this.at === this.cenas.q && this.at.modo === 'decola' && this.at.t > 4.2) this.ir('e', 'voo'); if (this.fimAte && this.at === this.cenas.e && this.at.t > this.fimAte) { this.fimAte = 0; this.evento('filme', 'final'); }
    if (this.lume.g.visible) this.lume.passo(dt, this.cam); if (this.oito.g.visible) this.oito.passo(dt);
  }
  pintar() { if (this.at) { this.r.toneMappingExposure = this.exposicao; this.r.render(this.at.s, this.cam); } }
  ritmo(dt) { // tablet lento: desenha com menos pontos
    this.lento = dt > .038 ? this.lento + dt : Math.max(0, this.lento - dt * .5); if (this.lento > 4 && this.dpr > .75) { this.dpr = Math.max(.75, this.dpr - .25); this.lento = 0; this.janela(); }
  }
}
export { passo };
