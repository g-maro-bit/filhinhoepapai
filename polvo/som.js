// O mar, a praia e o turbo são gravações; os outros sons são feitos na hora. Tudo passa por um volume geral (SAI), que o botão de som desliga.
let A = null, SAI = null, ligado = true, amb = null;
export function ligarSom() {
  if (A) { if (A.state !== 'running' && !document.hidden) A.resume?.().catch?.(() => {}); return; }
  try { const x = new (window.AudioContext || window.webkitAudioContext)(); montar(x); document.addEventListener('visibilitychange', () => { if (document.hidden) A.suspend?.(); else A.resume?.().catch?.(() => {}); }); addEventListener('pointerdown', ligarSom); } catch { A = null; }
}
export function usarSom(v) { ligado = v; if (A) SAI.gain.setTargetAtTime(v ? 1 : 0, A.currentTime, .05); }
export function montar(ctx, arquivo = (u) => fetch(u).then((r) => { if (!r.ok) throw Error(u); return r.arrayBuffer(); })) { // ctx pode ser um gravador (OfflineAudioContext), para testar
  A = ctx; const lim = A.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; SAI = A.createGain(); SAI.gain.value = ligado ? 1 : 0; SAI.connect(lim).connect(A.destination); amb = criarAmbiente(arquivo); amb.temturbo = arquivo('dados/som-turbo.mp3').then((b) => A.decodeAudioData(b)).then((b) => { bTurbo = b; return true; }).catch(() => false); return amb;
}
const tom = (f0, f1, t, vol, tipo = 'sine', em = 0) => { if (!A) return; const o = A.createOscillator(), g = A.createGain(), n = A.currentTime + em; o.type = tipo; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + .012); g.gain.exponentialRampToValueAtTime(.0008, n + t); o.connect(g).connect(SAI); o.start(n); o.stop(n + t + .02); };
const sopro = (t, f0, f1, vol, q = .8) => { if (!A) return; const n = A.currentTime, b = A.createBuffer(1, A.sampleRate * t | 0, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = A.createBufferSource(); s.buffer = b; const f = A.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, n); f.frequency.exponentialRampToValueAtTime(f1, n + t); const g = A.createGain(); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + t * .15); g.gain.exponentialRampToValueAtTime(.0008, n + t); s.connect(f).connect(g).connect(SAI); s.start(); };

// ---------- ambiente: gravações de verdade (origem e licenças em dados/CREDITOS.md) ----------
const FAIXAS = { mar: ['dados/som-mar.mp3', 84, [[1, 0, .72, -.35], [.81, 47, .72, .35]]], praia: ['dados/som-praia.mp3', 56, [[1, 0, 1, 0]]] }; // [arquivo, segundos até emendar no começo, camadas [velocidade, início, volume, lado]]: com velocidades diferentes, a mistura não se repete
function criarAmbiente(arquivo) {
  const o = {}; for (const k in FAIXAS) {
    const [url, seg, camadas] = FAIXAS[k], g = o[k] = A.createGain(); g.gain.value = 0; g.connect(SAI);
    o['tem' + k] = arquivo(url).then((b) => A.decodeAudioData(b)).then((b) => { for (const [vel, ini, vol, lado] of camadas) { const s = A.createBufferSource(), v = A.createGain(), l = lado && A.createStereoPanner ? A.createStereoPanner() : null; s.buffer = b; s.loop = true; s.loopStart = .2; s.loopEnd = .2 + seg; s.playbackRate.value = vel; v.gain.value = vol; s.connect(v); if (l) { l.pan.value = lado; v.connect(l).connect(g); } else v.connect(g); s.start(0, .2 + ini); } return true; }).catch(() => false); // sem o arquivo, o jogo segue sem ambiente
  }
  o.vai = (fora, costa, vol = 1, ja = false) => { const n = A.currentTime, p = (g, v) => (ja ? g.gain.setValueAtTime(v, n) : g.gain.setTargetAtTime(v, n, .3)); p(o.mar, (1 - fora) * vol); p(o.praia, (fora * (.55 + .45 * costa) + (1 - fora) * .06 * costa) * vol); };
  return o;
}
let ult = -1; // fora: cabeça fora d'água · costa: 1 = na areia, 0 = mar aberto
export function ambiente(fora, costa, vol = 1) { if (!A || !amb || A.state !== 'running') return; const n = A.currentTime; if (n - ult > .1) { ult = n; amb.vai(fora ? 1 : 0, costa, vol); } }
// Turbo: água gravada (ondas; no primeiro, também um pouco de água batendo num barco). Três trechos no mesmo arquivo, sorteados, nunca o mesmo duas vezes seguidas; a velocidade varia um pouco
const PASSO_TURBO = 1.8; let bTurbo = null, ultTurbo = -1;
export function jato(i) { if (!A || !bTurbo) return; const s = A.createBufferSource(); s.buffer = bTurbo; s.playbackRate.value = .94 + Math.random() * .12; const g = A.createGain(); g.gain.value = .75; s.connect(g).connect(SAI); s.start(0, .1 + i * PASSO_TURBO, PASSO_TURBO - .1); }
export const som = {
  paulada: () => { tom(210, 70, .12, .5, 'square'); sopro(.12, 2200, 500, .5); tom(520, 180, .5, .16, 'triangle', .08); }, tchibum: () => { sopro(.7, 1600, 180, .6, .5); tom(130, 45, .3, .35); som.bolha(8); }, vento: () => sopro(.22, 500, 1600, .25, 1.5), arr: (i = 0) => { const f = 105 + i * 12; tom(f, f * 1.35, .16, .20, 'sawtooth'); tom(f * 1.35, f * .75, .42, .24, 'sawtooth', .14); },
  bolha: (n = 4) => { for (let i = 0; i < n; i++) tom(300 + Math.random() * 500, 900 + Math.random() * 900, .07, .05, 'sine', i * .05 + Math.random() * .05); },
  turbo: () => { let i; do i = Math.random() * 3 | 0; while (i === ultTurbo); ultTurbo = i; jato(i); }, tinta: () => sopro(.9, 420, 90, .55, .6), aperta: () => { tom(140 + Math.random() * 60, 70, .10, .26, 'triangle'); }, rugido: () => { tom(95, 42, .7, .4, 'sawtooth'); sopro(.6, 200, 70, .4, .7); }, mordida: () => { tom(260, 60, .16, .4, 'square'); sopro(.22, 1800, 200, .5); }, bote: () => sopro(.28, 300, 1500, .22, 1.2), pegou: () => { tom(180, 90, .12, .3); som.bolha(3); }, comeu: () => { tom(330, 520, .10, .14); tom(500, 760, .12, .12, 'sine', .09); }, toca: () => { sopro(.8, 220, 520, .25, 2.5); som.bolha(3); }, dor: () => { tom(150, 60, .35, .4, 'triangle'); sopro(.3, 700, 200, .3); }, cresceu: () => [392, 494, 587, 784].forEach((f, i) => tom(f, f, .35, .10, 'triangle', i * .11)), perigo: () => { tom(70, 62, .5, .35); tom(74, 64, .5, .3, 'sine', .55); },
};
