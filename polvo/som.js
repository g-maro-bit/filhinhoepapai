// Os sons das ações são feitos na hora; o mar e a praia são gravações. Tudo passa por um volume geral (SAI), que o botão de som desliga.
let A = null, SAI = null, ligado = true, amb = null;
export function ligarSom() {
  if (A) { if (A.state !== 'running' && !document.hidden) A.resume?.().catch?.(() => {}); return; }
  try { const x = new (window.AudioContext || window.webkitAudioContext)(); montar(x); document.addEventListener('visibilitychange', () => { if (document.hidden) A.suspend?.(); else A.resume?.().catch?.(() => {}); }); addEventListener('pointerdown', ligarSom); } catch { A = null; }
}
export function usarSom(v) { ligado = v; if (A) SAI.gain.setTargetAtTime(v ? 1 : 0, A.currentTime, .05); }
export function montar(ctx, arquivo = (u) => fetch(u).then((r) => { if (!r.ok) throw Error(u); return r.arrayBuffer(); })) { // ctx pode ser um gravador (OfflineAudioContext), para testar
  A = ctx; const lim = A.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; SAI = A.createGain(); SAI.gain.value = ligado ? 1 : 0; SAI.connect(lim).connect(A.destination); amb = criarAmbiente(arquivo); return amb;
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
// Turbo: um empurrão de água abafado e poucas bolhas graves e macias. Três jeitos sorteados, nunca o mesmo duas vezes seguidas; nada sai idêntico
const varia = (v, k = .15) => v * (1 - k + Math.random() * 2 * k);
const borbulha = (f, vol, em, t = .11) => { if (!A) return; const n = A.currentTime + varia(em, .12), o = A.createOscillator(), g = A.createGain(); t = varia(t); f = varia(f, .12); o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(f * 1.45, n + t); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(varia(vol, .25), n + t * .25); g.gain.linearRampToValueAtTime(0, n + t); o.connect(g).connect(SAI); o.start(n); o.stop(n + t + .02); };
let ultTurbo = -1;
export const TURBOS = [
  () => { sopro(varia(.9), 520, 170, .78, .6); [[300, .115, .12], [390, .103, .24], [340, .081, .40], [460, .057, .58]].forEach(([f, v, em]) => borbulha(f, v, em)); }, // jato que se desfaz em bolhas
  () => { sopro(varia(1.1), 260, 420, .69, .7); [[230, .138, .20, .16], [280, .103, .46, .14]].forEach((b) => borbulha(...b)); }, // empurrão comprido, duas bolhas grandes
  () => { sopro(varia(.7), 680, 210, .64, .6); [[420, .069, .10, .07], [520, .064, .17, .07], [460, .057, .25, .07], [590, .046, .34, .06], [500, .037, .45, .06]].forEach((b) => borbulha(...b)); }, // arrancada curta, rastro de bolhinhas
];
export const som = {
  bolha: (n = 4) => { for (let i = 0; i < n; i++) tom(300 + Math.random() * 500, 900 + Math.random() * 900, .07, .05, 'sine', i * .05 + Math.random() * .05); },
  turbo: () => { let i; do i = Math.random() * TURBOS.length | 0; while (i === ultTurbo); ultTurbo = i; TURBOS[i](); }, tinta: () => sopro(.9, 420, 90, .55, .6), aperta: () => { tom(140 + Math.random() * 60, 70, .10, .26, 'triangle'); }, rugido: () => { tom(95, 42, .7, .4, 'sawtooth'); sopro(.6, 200, 70, .4, .7); }, mordida: () => { tom(260, 60, .16, .4, 'square'); sopro(.22, 1800, 200, .5); }, bote: () => sopro(.28, 300, 1500, .22, 1.2), pegou: () => { tom(180, 90, .12, .3); som.bolha(3); }, comeu: () => { tom(330, 520, .10, .14); tom(500, 760, .12, .12, 'sine', .09); }, toca: () => { sopro(.8, 220, 520, .25, 2.5); som.bolha(3); }, dor: () => { tom(150, 60, .35, .4, 'triangle'); sopro(.3, 700, 200, .3); }, cresceu: () => [392, 494, 587, 784].forEach((f, i) => tom(f, f, .35, .10, 'triangle', i * .11)), perigo: () => { tom(70, 62, .5, .35); tom(74, 64, .5, .3, 'sine', .55); },
};
