// O palco: câmera, desenho na tela e troca de cenas. Recebe o estado do jogo e mostra o que combina com ele.
import { THREE, V, lim, passo, suave, Lume, Nave, reflexos } from './pecas.js';
import { Ezio, carregarEzio } from './ezio.js';
import { Cabine } from './cabine.js';
import { Quintal } from './quintal.js';
import { Espaco } from './espaco.js';
import { Lua, Gruta } from './lua.js';
import { Interior } from './interior.js';
import { Mundo } from './mundo.js';
import { cenaDe, CAPS, quantas } from './trama.js';
const FAZ = { q: Quintal, e: Espaco, l: Lua, g: Gruta, n: Interior };
export class Palco {
  constructor(tela, { buf, tex, leve, evento, manual }) {
    this.evento = evento; this.leve = leve; this.tex = tex; const r = this.r = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!manual }); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = !leve; r.shadowMap.type = THREE.PCFShadowMap; this.dpr = leve ? 1 : Math.min(devicePixelRatio || 1, 1.6); for (const k in tex) { tex[k].colorSpace = THREE.SRGBColorSpace; tex[k].anisotropy = 4; tex[k].wrapS = THREE.RepeatWrapping; }
    carregarEzio(buf); this.env = reflexos(r); this.dentro = true; this.pessoa = 'filho'; this.olha = { x: 0, y: 0, p: 0, ay: 0, ap: 0 }; this.cam = new THREE.PerspectiveCamera(50, 1, .05, 2000); this.pc = V(0, 1.5, 4); this.ac = V(0, 2, -5); this.corte = true; this.nave = new Nave(this.env); this.lume = new Lume(); this.ezio = new Ezio({ env: this.env, camadas: leve ? 3 : 11 }); this.cab = new Cabine(this.env); this.comandos = new THREE.Group(); this.sozinho = true; this.falando = false; this.cenas = {}; this.capa = new THREE.PointLight(0xffe6c4, 0, 12, 1.5); this.gas = 0; this.clarao = 0; this.quente = 0; this.exposicao = 1; this.lento = 0; this.janela();
  }
  c(k) { return this.cenas[k] ||= new FAZ[k](this); }
  // capítulos 2 a 8: guarda só o planeta de agora, para não encher a memória do tablet
  solta(k) { const n = this.cenas[k]; if (!n || this.at === n) return; const s = n.s; for (const o of [this.nave.g, this.lume.g, this.ezio.g, this.cab.g, this.capa, ...(this.reserva || [])]) s.remove(o); s.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); o.shadow?.map?.dispose(); }); delete this.cenas[k]; }
  mundo(nome) { if (this.cenas.m?.nome !== nome) { if (this.at === this.cenas.m) this.at = null; this.solta('m'); this.cenas.m = new Mundo(this, nome); } return this.cenas.m; }
  viagem(e) {
    const c = cenaDe(e), cap = CAPS[e.cap], n = quantas(c), chave = e.cap + '.' + e.i; this.cena = chave; this.sopra = false; const escuro = !!c.mudo, op = { e, c, chave, cap: e.cap, mundo: cap.mundo, prog: (e.i + (c.t === 'historia' ? 0 : e.passo / n)) / (cap.cenas.length - 1), escuro, qual: c.qual };
    if (c.t === 'bordo') return this.ir('n', 'bordo', op); if (c.onde === 'cabine') return this.ir('n', 'cabine', op); if (c.onde === 'quintal' || c.qual === 'casa' || c.ultimo) { this.ir('q', 'achada'); if (c.qual === 'casa') { this.casaT = 0; this.casa = c.qual; } return; }
    for (const k of ['l', 'g', 'e']) this.solta(k); this.mundo(cap.mundo); const modo = c.t === 'filme' ? c.qual : c.t === 'montar' ? 'montar' : c.t === 'encher' ? (c.objeto === 'barraca' ? 'encher' : 'luz') : c.t === 'historia' || c.t === 'conversa' ? 'tenda' : c.t === 'dormir' ? 'dormir' : c.t === 'seq' ? 'pedras' : 'vista'; return this.ir('m', modo, op);
  }
  janela() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.fov0 = lim(50 * Math.pow(1.45 / (w / h), .45), 44, 74); this.cam.fov = this.fov0 + (this.mais || 0); this.cam.updateProjectionMatrix(); }
  // primeira pessoa: olhos em p, olhando para onde q aponta, e o dedo vira a cabeça
  eu(p, q, pit, rol) { const o = this.olha; o.y = suave(o.y, o.ay, this.dt, 9); o.p = suave(o.p, o.ap, this.dt, 9); this.cam.position.copy(p); this.cam.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pit + o.p, o.y, rol, 'YXZ'))); this.cam.updateMatrixWorld(); this.pc.copy(p); this.ac.set(0, 0, -10).applyQuaternion(this.cam.quaternion).add(p); this.corte = false; this.eus = true; this.capa.position.copy(p); this.capa.position.y += .3; }
  vira(dx, dy) { const o = this.olha; o.ay = lim(o.ay + dx * .8, -1.15, 1.15); o.ap = lim(o.ap - dy * .55, -.45, .55); }
  naCabine(tipo, x, y, dx, dy) { if (!this.dentro) return; if (tipo === 'inicio') this.gesto = 0; if (tipo === 'move') { this.gesto += Math.hypot(dx, dy); this.vira(dx, dy); } if (tipo === 'fim' && this.gesto < .05) { if (Math.hypot(this.ezio.tx - x, this.ezio.ty - y) < .25) { this.ezio.latir(2); this.evento('som', 'latido'); } else { this.cab.toca(); this.evento('som', 'bipe'); } } }
  // Ezio e Lume dentro da cabine. Sem peso, o Ezio flutua; no espirro, sai voando de costas
  tripula(dt, t, solto = false) {
    const E = this.ezio, L = this.lume, c = this.cab.g; c.add(E.g, L.g); E.g.visible = L.g.visible = true; E.capacete.visible = false; E.mochila.visible = false; E.g.scale.setScalar(.66); L.g.scale.setScalar(.62); L.pousada = L.sono = false; L.alvo = .35; L.g.position.set(this.pessoa === 'pai' ? -.78 : .78, 1.74 + .04 * Math.sin(t * 1.3), -1.12); E.fl = suave(E.fl || 0, solto ? 1 : 0, dt, 1.2); if (!solto) E.solto = undefined;
    let x = 0, y = .905, z = -1.13, r = 2.75 + .5 * Math.sin(t * .5), g = 0; y += E.fl * (.34 + .07 * Math.sin(t * 1.1)); r = r * (1 - E.fl) + E.fl * (.35 + .5 * Math.sin(t * .4)); if (E.solto !== undefined) { E.solto += dt; const u = E.solto; if (u > 0) { const k = 1 - Math.exp(-u * 1.7); x = -.85 * k + .2 * Math.sin(u * .9); y += .30 * k; z -= .02; g = 9.42 * k; r = .3; } else E.boca = .5 * passo(-1.6, -.2, u); }
    E.modo = E.fl > .4 ? 'flutua' : 'senta'; E.pos.set(x, y, z); E.ant.copy(E.pos); E.rumo = r; E.giro = g; const v = V(x, y + .3, z).applyMatrix4(c.matrixWorld).project(this.cam); E.tx = v.x; E.ty = v.y;
  }
  // k = 0: vai direto; maior = segue mais rápido
  camera(p, a, k) { if (this.corte || !k) { this.pc.copy(p); this.ac.copy(a); this.corte = false; } else { const f = 1 - Math.exp(-this.dt * k); this.pc.lerp(p, f); this.ac.lerp(a, f); } this.cam.position.copy(this.pc); this.cam.lookAt(this.ac); this.cam.updateMatrixWorld(); }
  ir(k, modo, op) { const n = this.c(k); n.s.add(this.capa); if (this.at !== n) { if (n === this.cenas.n || n === this.cenas.m) n.modo = n.chave = null; this.at = n; this.corte = true; } const E = this.ezio; E.oculos.visible = E.arfa = E.feliz = false; E.giro = E.tomba = E.olha = 0; E.solto = undefined; E.g.scale.setScalar(1.5); this.lume.g.scale.setScalar(1); this.lume.olho = null; this.lume.fala = 0; this.clarao = this.quente = 0; if (this.cena0 !== this.cena) { this.cena0 = this.cena; Object.assign(this.olha, { y: 0, p: 0, ay: 0, ap: 0 }); } n.entra(modo, op); }
  mostrar(e) { // estado do jogo -> cena
    if (e.cap) return this.viagem(e);
    const p = e.passo, op = { cena: e.cena, p }; this.cena = e.cena; this.armada = e.cena === 'encher' && p === 3;
    switch (e.cena) {
      case 'menu': return this.ir('q', 'menu'); case 'quintal': return this.ir('q', p ? 'achada' : 'procura'); case 'queda': return this.ir('q', 'queda'); case 'folhas': return this.ir('q', p ? 'sussurro' : 'folhas'); case 'nave': return this.ir('q', p ? 'segura' : 'nave');
      case 'voo': return this.ir('q', 'decola'); case 'pouso': return this.ir('l', 'pousa', op); case 'montar': return this.ir('l', 'montar', { ...op, de: true }); case 'encher': return this.ir('l', 'encher', { ...op, de: true }); case 'dormir': return this.ir('l', 'dorme', op);
      case 'historia': return this.ir('l', 'p' + p, op); case 'conversa': return this.ir('l', 'p5', op); case 'escolha': return p ? this.ir('l', 'erro', { ...op, lugar: e.reler, de: true }) : this.ir('l', 'escolha', op);
      case 'caverna': this.faisca = e.faisca; return this.ir('l', 'chega', op); case 'final': this.c('g').ni ||= undefined; return this.ir('g', 'pega', { faisca: e.faisca }); case 'fim': return this.ir('e', 'luz');
    }
  }
  trocar(q) { if (q === 'gruta') this.ir('g', 'procura', { faisca: this.faisca }); if (q === 'luzLua') this.ir('l', 'luz', { cena: 'final' }); if (q === 'fimEspaco') { this.ir('e', 'luz'); this.fimAte = 11; } }
  toque(tipo, x, y, dx = 0, dy = 0) { this.at?.toque?.(tipo, x, y, dx, dy); }
  naTela(v) { const p = v.clone().project(this.cam); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, ok: p.z < 1 }; }
  passo(dt) {
    this.dt = dt; if (!this.at) return; this.eus = false; this.at.passo(dt); this.capa.intensity = this.eus && !this.cab.g.visible ? 9 : 0; const mais = this.cab.g.visible ? 13 : this.eus ? 7 : 0; if (mais !== this.mais) { this.mais = mais; this.janela(); } if (this.at === this.cenas.q && this.at.modo === 'decola' && this.at.t > 4.2) this.ir('e', 'voo'); if (this.casa) { this.casaT += dt; if (this.casaT > 6 && !this.falando) { const q = this.casa; this.casa = null; this.evento('filme', q); } } if (this.fimAte && this.at === this.cenas.e && this.at.t > this.fimAte && (!this.falando || this.at.t > 40)) { this.fimAte = 0; this.evento('filme', 'final'); }
    if (this.lume.g.visible) this.lume.passo(dt, this.cam); if (this.ezio.g.visible) this.ezio.passo(dt);
  }
  // o número de luzes fica sempre igual: se mudasse, o tablet teria de refazer todos os materiais no meio da cena
  luzes() { const n = this.at; if (n !== this.cenas.n && n !== this.cenas.m) return; this.reserva ||= Array.from({ length: 5 }, () => new THREE.PointLight(0x000000, 0, 1)); let k = 0; n.s.traverseVisible((o) => { if (o.isPointLight && !o.reserva) k++; }); this.reserva.forEach((l, i) => { l.reserva = true; if (l.parent !== n.s) n.s.add(l); l.visible = k + i < 5; }); }
  // na primeira vez em cada lugar, os materiais são preparados antes de mostrar, sem travar o tablet
  pintar() { if (this.at) { this.luzes(); if (this.prepara) { const k = Object.keys(this.cenas).find((x) => this.cenas[x] === this.at) + (this.cena || '').split('.')[0]; this.prontos ||= new Set(); if (!this.prontos.has(k)) { this.prontos.add(k); this.ocupado = true; const fim = () => { this.ocupado = false; }; this.r.compileAsync(this.at.s, this.cam).then(fim, fim); setTimeout(fim, 4000); return; } } this.r.toneMappingExposure = this.exposicao; this.r.render(this.at.s, this.cam); } }
  ritmo(dt) { // tablet lento: desenha com menos pontos
    this.lento = dt > .038 ? this.lento + dt : Math.max(0, this.lento - dt * .5); if (this.lento > 4 && this.dpr > .75) { this.dpr = Math.max(.75, this.dpr - .25); this.lento = 0; this.janela(); }
  }
}
export { passo };
