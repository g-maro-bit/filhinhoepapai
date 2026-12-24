// Sons feitos na hora, sem arquivos. E a voz do próprio aparelho para os personagens.
let A = null, SAI = null, RUI = null, amb = null, ligado = true;
export function ligar() {
  try { if (!A) { A = new (window.AudioContext || window.webkitAudioContext)(); SAI = A.createGain(); SAI.gain.value = .8; const c = A.createDynamicsCompressor(); SAI.connect(c); c.connect(A.destination); RUI = A.createBuffer(1, A.sampleRate * 3, A.sampleRate); const d = RUI.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (A.state !== 'running') A.resume(); } catch { /* sem som */ }
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* sem voz */ } // o iPad só libera a voz depois de um toque
}
export function usar(v) { ligado = v; if (A) SAI.gain.setTargetAtTime(v ? .8 : 0, A.currentTime, .05); if (!v) calar(); }
const env = (v, at, d, t = A.currentTime) => { const g = A.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + at + d); g.connect(SAI); return g; };
function nota(f, v, d, { t = 0, tipo = 'sine', at = .01, f2 = 0 } = {}) { const n = A.currentTime + t, o = A.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + at + d); o.connect(env(v, at, d, n)); o.start(n); o.stop(n + at + d + .05); }
function sopro(v, d, f1, f2, { t = 0, at = .02, q = .8, tipo = 'bandpass' } = {}) { const n = A.currentTime + t, s = A.createBufferSource(), f = A.createBiquadFilter(); s.buffer = RUI; s.loop = true; f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(f1, n); f.frequency.exponentialRampToValueAtTime(f2, n + at + d); s.connect(f); f.connect(env(v, at, d, n)); s.start(n, Math.random() * 2); s.stop(n + at + d + .05); }
const sino = (f, v, d, t) => { nota(f, v, d, { t }); nota(f * 2.76, v * .25, d * .4, { t }); };
const SONS = {
  toque: () => sino(880, .10, .4, 0), folha: () => sopro(.10, .16, 2600 + Math.random() * 2400, 1500, { q: 1.4 }), certo: () => [523, 659, 784, 1047].forEach((f, i) => sino(f, .13, 1.1, i * .09)), apaga: () => nota(900, .16, 2.2, { f2: 90 }), risco: () => { sopro(.35, 1.9, 500, 5200, { at: .7, q: 1.2 }); for (let i = 0; i < 14; i++) sino(1400 + Math.random() * 1800, .03, .7, .1 + i * .11); },
  baque: () => { nota(120, .55, .6, { f2: 34 }); sopro(.30, .5, 700, 160, { tipo: 'lowpass' }); }, portas: () => { for (let i = 0; i < 5; i++) { nota(70 + i * 9, .16, .5, { t: i * .55, tipo: 'sawtooth', f2: 45 }); sopro(.12, .4, 900, 300, { t: i * .55 }); } [262, 330, 392, 523, 659].forEach((f, i) => sino(f, .08, 1.8, 2 + i * .16)); }, clanc: () => { nota(1900, .18, .5, { f2: 1700, tipo: 'triangle' }); nota(730, .2, .4, { f2: 640, tipo: 'square' }); nota(1250, .12, .5, { t: .22, f2: 1150, tipo: 'triangle' }); },
  foguete: () => { sopro(.65, 6.5, 260, 900, { at: .4, tipo: 'lowpass' }); nota(46, .45, 6, { at: .5, tipo: 'sawtooth', f2: 70 }); }, espirro: () => { sopro(.10, .8, 900, 2600, { at: .7, t: .1 }); sopro(.75, .32, 3800, 700, { t: 1.7, at: .01 }); nota(420, .2, .25, { t: 1.7, f2: 120, tipo: 'triangle' }); }, riso: () => { nota(150 + Math.random() * 50, .30, .22, { f2: 95 }); nota(300, .10, .16, { t: .02, f2: 190, tipo: 'triangle' }); },
  escorrega: () => nota(1300, .14, 2.6, { f2: 170, tipo: 'triangle', at: .05 }), magia: () => { [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => sino(f, .12, 2.2, i * .07)); sopro(.14, 1.6, 1200, 7000, { at: .3 }); }, conta: () => nota(660, .2, .25), silencio: () => { if (amb) amb.g.gain.setTargetAtTime(.0001, A.currentTime, .6); },
};
export function som(k) { if (A && ligado && A.state === 'running') SONS[k]?.(); }
export function ambiente(k) {
  if (!A || amb?.k === k) return; if (amb) { const v = amb; v.g.gain.setTargetAtTime(.0001, A.currentTime, .5); clearInterval(v.i); setTimeout(() => v.n.forEach((x) => { try { x.stop(); } catch { /* já parou */ } }), 2500); } const g = A.createGain(); g.gain.value = .0001; g.gain.setTargetAtTime(1, A.currentTime, 1.2); g.connect(SAI); const n = [], osc = (f, v, t = 'sine') => { const o = A.createOscillator(), q = A.createGain(); o.type = t; o.frequency.value = f; q.gain.value = v; o.connect(q); q.connect(g); o.start(); n.push(o); return q; }; amb = { k, g, n, i: 0 };
  if (k === 'noite') { for (const [f, r, p] of [[4300, 21, .0], [4720, 17, .4]]) { const q = osc(f, 0), l = A.createOscillator(), a = A.createGain(); l.type = 'square'; l.frequency.value = r / 6; a.gain.value = .006; l.connect(a); a.connect(q.gain); l.start(A.currentTime + p); n.push(l); } const s = A.createBufferSource(), f = A.createBiquadFilter(), v = A.createGain(); s.buffer = RUI; s.loop = true; f.type = 'lowpass'; f.frequency.value = 380; v.gain.value = .035; s.connect(f); f.connect(v); v.connect(g); s.start(); n.push(s); }
  else { const ac = { espaco: [65.4, 98, 164.8, 246.9], lua: [73.4, 110, 164.8, 220], gruta: [55, 82.4, 123.5], festa: [130.8, 196, 246.9, 329.6] }[k] || [65, 98]; ac.forEach((f, i) => { const q = osc(f, .045 / (1 + i * .35), 'triangle'); osc(f * 1.004, .03 / (1 + i * .4)); const l = A.createOscillator(), a = A.createGain(); l.frequency.value = .05 + i * .023; a.gain.value = .015; l.connect(a); a.connect(q.gain); l.start(); n.push(l); });
    const esc = { festa: [523, 587, 659, 784, 880, 1047], gruta: [1318, 1568, 1976] }[k] || [440, 523, 587, 659, 880]; amb.i = setInterval(() => { if (ligado && A.state === 'running' && !document.hidden) sino(esc[Math.floor(Math.random() * esc.length)], k === 'festa' ? .06 : .022, 2.6, Math.random() * .4); }, k === 'festa' ? 420 : k === 'gruta' ? 2600 : 1700); }
}

// ---- vozes
const JEITO = { narrador: [1, .92], oito: [.55, 1.05], lume: [1.85, 1.0], sussurro: [1.7, .8] }; let vozes = [], fila = [], atual = null, legenda = () => {};
const escolhe = () => { try { const t = speechSynthesis.getVoices().filter((v) => /^pt/i.test(v.lang)), nota = (v) => (/br/i.test(v.lang) ? 4 : 0) + (/natural|enhanced|premium|google|luciana|francisca/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0); vozes = t.sort((a, b) => nota(b) - nota(a)); } catch { vozes = []; } };
if (typeof speechSynthesis !== 'undefined') { escolhe(); speechSynthesis.addEventListener?.('voiceschanged', escolhe); }
export const temVoz = () => vozes.length > 0;
export const aoLegendar = (f) => { legenda = f; };
export function calar() { const f = fila; fila = []; if (atual) f.unshift(atual); atual = null; for (const x of f) x.fim(false); try { speechSynthesis.cancel(); } catch { /* */ } legenda(null); }
// diz uma fala; a promessa vale true quando ela termina e false se foi interrompida
export function dizer(texto, quem = 'narrador', { mudo = false, antes } = {}) { return new Promise((fim) => { fila.push({ texto, quem, mudo, antes, fim, t: 0, max: 1.2 + texto.length * .075 }); if (!atual) prox(); }); }
function prox() {
  atual = fila.shift() || null; if (!atual) return legenda(null); const a = atual; a.antes?.(); legenda(a);
  if (a.mudo || !ligado || !temVoz()) return; // sem voz: só a legenda, pelo tempo de ler
  try { const u = new SpeechSynthesisUtterance(a.texto.replace(/—/g, ',')); [u.pitch, u.rate] = JEITO[a.quem]; u.volume = a.quem === 'sussurro' ? .45 : 1; u.voice = vozes[0]; u.lang = vozes[0].lang; a.max = 4 + a.texto.length * .16; u.onend = () => { if (atual === a) acaba(); }; u.onerror = () => { a.max = Math.min(a.max, a.t + 1.2 + a.texto.length * .075); }; a.u = u; speechSynthesis.speak(u); } catch { a.max = 1.2 + a.texto.length * .075; }
}
function acaba() { const a = atual; atual = null; a.fim(true); if (!atual) prox(); }
export function passoVoz(dt) { if (atual) { atual.t += dt; if (atual.t > atual.max) acaba(); } return atual?.quem || null; }
