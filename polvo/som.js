// Sons feitos na hora (sem arquivos). Tudo passa por um volume geral (SAI), que o botão de som desliga.
let A = null, SAI = null, ligado = true, amb = null;
export function ligarSom() {
  if (A) { if (A.state !== 'running' && !document.hidden) A.resume?.().catch?.(() => {}); return; }
  try { const x = new (window.AudioContext || window.webkitAudioContext)(); montar(x); document.addEventListener('visibilitychange', () => { if (document.hidden) A.suspend?.(); else A.resume?.().catch?.(() => {}); }); addEventListener('pointerdown', ligarSom); } catch { A = null; }
}
export function usarSom(v) { ligado = v; if (A) SAI.gain.setTargetAtTime(v ? 1 : 0, A.currentTime, .05); }
export function montar(ctx) { // ctx pode ser um gravador (OfflineAudioContext), para testar
  A = ctx; const lim = A.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; SAI = A.createGain(); SAI.gain.value = ligado ? 1 : 0; SAI.connect(lim).connect(A.destination); amb = criarAmbiente(); return amb;
}
const tom = (f0, f1, t, vol, tipo = 'sine', em = 0) => { if (!A) return; const o = A.createOscillator(), g = A.createGain(), n = A.currentTime + em; o.type = tipo; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + .012); g.gain.exponentialRampToValueAtTime(.0008, n + t); o.connect(g).connect(SAI); o.start(n); o.stop(n + t + .02); };
const sopro = (t, f0, f1, vol, q = .8) => { if (!A) return; const n = A.currentTime, b = A.createBuffer(1, A.sampleRate * t | 0, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = A.createBufferSource(); s.buffer = b; const f = A.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, n); f.frequency.exponentialRampToValueAtTime(f1, n + t); const g = A.createGain(); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + t * .15); g.gain.exponentialRampToValueAtTime(.0008, n + t); s.connect(f).connect(g).connect(SAI); s.start(); };

// ---------- ambiente: fundo do mar e praia ----------
const ac = (a, b) => a + Math.random() * (b - a);
function criarAmbiente() {
  const no = (vol, saida) => { const g = A.createGain(); g.gain.value = vol; g.connect(saida); return g; }, filtro = (tipo, f, q = .7) => { const x = A.createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = q; return x; };
  const lado = (v, saida) => { if (!A.createStereoPanner) return saida; const p = A.createStereoPanner(); p.pan.value = v; p.connect(saida); return p; };
  // chiado natural (rosa), em estéreo, que repete sem emenda
  const seg = 7, R = A.sampleRate, n = seg * R | 0, em = R * .5 | 0, buf = A.createBuffer(2, n, R); for (let c = 0; c < 2; c++) { const t = new Float32Array(n + em); let a = 0, b = 0, d = 0; for (let i = 0; i < t.length; i++) { const w = Math.random() * 2 - 1; a = .99765 * a + w * .0990460; b = .96300 * b + w * .2965164; d = .57000 * d + w * 1.0526913; t[i] = (a + b + d + w * .1848) * .16; } const o = buf.getChannelData(c); for (let i = 0; i < n; i++) o[i] = i < em ? t[i] * Math.sqrt(i / em) + t[n + i] * Math.sqrt(1 - i / em) : t[i]; }
  const chiado = (saida) => { const s = A.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(saida); s.start(0, ac(0, seg)); return s; }, lento = (f, quanto, param) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; g.gain.value = quanto; o.connect(g).connect(param); o.start(); };
  const mar = no(0, SAI), praia = no(0, SAI), fino = filtro('highpass', 210, .6); fino.connect(mar); // tira o grave que a caixinha do tablet não toca
  { const f = filtro('lowpass', 620, .5), g = no(.52, fino); chiado(f); f.connect(g); lento(.07, 190, f.frequency); lento(.11, .16, g.gain); } // a água em volta, abafada
  { const f = filtro('bandpass', 760, 1.0), g = no(.34, fino); chiado(f); f.connect(g); lento(.13, 300, f.frequency); lento(.083, .20, g.gain); } // correnteza que vai e vem
  { const f = filtro('bandpass', 480, .5), g = no(.10, praia); chiado(f); f.connect(g); lento(.09, 170, f.frequency); lento(.06, .05, g.gain); } // brisa
  { const f = filtro('bandpass', 2200, .5), g = no(.05, praia); chiado(f); f.connect(g); lento(.05, .02, g.gain); } // espuma ao longe
  const o = {
    bolhas(t) { let q = t; const l = lado(ac(-.7, .7), mar), k = ac(3, 9) | 0; for (let i = 0; i < k; i++) { const s = A.createOscillator(), g = A.createGain(), f = ac(330, 900), d = ac(.05, .11); s.frequency.setValueAtTime(f, q); s.frequency.exponentialRampToValueAtTime(f * ac(1.5, 2.2), q + d); g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(ac(.025, .07), q + .01); g.gain.exponentialRampToValueAtTime(.0005, q + d); s.connect(g).connect(l); s.start(q); s.stop(q + d + .02); q += ac(.04, .16); } },
    estalos(t) { const l = lado(ac(-.9, .9), mar), k = ac(2, 7) | 0; let q = t; for (let i = 0; i < k; i++) { const s = A.createBufferSource(), f = filtro('bandpass', ac(2200, 4200), 3), g = A.createGain(); s.buffer = buf; g.gain.setValueAtTime(ac(.05, .16), q); g.gain.exponentialRampToValueAtTime(.0004, q + .02); s.connect(f).connect(g).connect(l); s.start(q, ac(0, seg - 1), .04); q += ac(.03, .22); } }, // o recife estalando de leve
    onda(t, forca = 1) { // cresce, quebra e escorre chiando de volta na areia
      const sobe = ac(1.7, 2.6), desce = ac(3.4, 4.8), l = lado(ac(-.45, .45), praia), s = A.createBufferSource(), f = filtro('lowpass', 300, .4), g = A.createGain(), s2 = A.createBufferSource(), f2 = filtro('bandpass', 2600, .45), g2 = A.createGain(); s.buffer = s2.buffer = buf; s.loop = s2.loop = true;
      f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(2600, t + sobe); f.frequency.exponentialRampToValueAtTime(420, t + sobe + desce); g.gain.setValueAtTime(.0005, t); g.gain.exponentialRampToValueAtTime(.72 * forca, t + sobe); g.gain.exponentialRampToValueAtTime(.0005, t + sobe + desce * .8);
      g2.gain.setValueAtTime(.0004, t + sobe * .7); g2.gain.exponentialRampToValueAtTime(.15 * forca, t + sobe + .35); g2.gain.exponentialRampToValueAtTime(.0004, t + sobe + desce); s.connect(f).connect(g).connect(l); s2.connect(f2).connect(g2).connect(l); s.start(t, ac(0, seg)); s2.start(t, ac(0, seg)); s.stop(t + sobe + desce + .1); s2.stop(t + sobe + desce + .1);
    },
    gaivota(t) { const l = lado(ac(-.8, .8), praia), k = ac(2, 5) | 0, h = ac(.9, 1.15), v = ac(.018, .042); let q = t; for (let i = 0; i < k; i++) { const s = A.createOscillator(), f = filtro('bandpass', 2300 * h, 1.4), g = A.createGain(), d = ac(.24, .38); s.type = 'sawtooth'; s.frequency.setValueAtTime(820 * h, q); s.frequency.exponentialRampToValueAtTime(1330 * h, q + d * .3); s.frequency.exponentialRampToValueAtTime(900 * h, q + d); g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(v, q + .04); g.gain.setValueAtTime(v, q + d * .55); g.gain.exponentialRampToValueAtTime(.0005, q + d); s.connect(f).connect(g).connect(l); s.start(q); s.stop(q + d + .03); q += d + ac(.06, .2); } },
    // fora: 1 = cabeça fora d'água; costa: 1 = na areia, 0 = mar aberto; menu/toca deixam mais baixinho
    vai(fora, costa, vol = 1, ja = false) { const n = A.currentTime, p = (g, v) => (ja ? g.gain.setValueAtTime(v, n) : g.gain.setTargetAtTime(v, n, .22)); p(mar, (1 - fora) * vol); p(praia, (fora * (.45 + .55 * costa) + (1 - fora) * .07 * costa) * vol); },
    mar, praia, prox: { bolhas: 0, estalos: 0, onda: 0, gaivota: 0 },
  };
  return o;
}
let ult = -1;
export function ambiente(fora, costa, vol = 1) { // chamado a cada quadro
  if (!A || !amb || A.state !== 'running') return; const n = A.currentTime, p = amb.prox; if (n - ult > .1) { ult = n; amb.vai(fora ? 1 : 0, costa, vol); } if (!ligado) return;
  if (!fora) { if (n > p.bolhas) { p.bolhas = n + ac(2.5, 7); amb.bolhas(n + .05); } if (n > p.estalos) { p.estalos = n + ac(.5, 2.2); amb.estalos(n + .05); } }
  if (fora || costa > .4) { if (n > p.onda) { p.onda = n + ac(3.2, 5); amb.onda(n + .05, ac(.65, 1)); } } if (fora && costa > .3 && n > p.gaivota) { p.gaivota = n + ac(7, 17); if (p.viu) amb.gaivota(n + .05); p.viu = 1; }
}
export const som = {
  bolha: (n = 4) => { for (let i = 0; i < n; i++) tom(300 + Math.random() * 500, 900 + Math.random() * 900, .07, .05, 'sine', i * .05 + Math.random() * .05); },
  turbo: () => { sopro(.7, 1100, 160, .5); som.bolha(6); }, tinta: () => sopro(.9, 420, 90, .55, .6), aperta: () => { tom(140 + Math.random() * 60, 70, .10, .26, 'triangle'); }, rugido: () => { tom(95, 42, .7, .4, 'sawtooth'); sopro(.6, 200, 70, .4, .7); }, mordida: () => { tom(260, 60, .16, .4, 'square'); sopro(.22, 1800, 200, .5); }, bote: () => sopro(.28, 300, 1500, .22, 1.2), pegou: () => { tom(180, 90, .12, .3); som.bolha(3); }, comeu: () => { tom(330, 520, .10, .14); tom(500, 760, .12, .12, 'sine', .09); }, camo: () => { for (let i = 0; i < 5; i++) tom(520 + i * 130, 540 + i * 130, .22, .035, 'triangle', i * .06); }, toca: () => { sopro(.8, 220, 520, .25, 2.5); som.bolha(3); }, dor: () => { tom(150, 60, .35, .4, 'triangle'); sopro(.3, 700, 200, .3); }, solta: () => { tom(240, 80, .16, .3, 'square'); som.bolha(5); }, cresceu: () => [392, 494, 587, 784].forEach((f, i) => tom(f, f, .35, .10, 'triangle', i * .11)), perigo: () => { tom(70, 62, .5, .35); tom(74, 64, .5, .3, 'sine', .55); },
};
