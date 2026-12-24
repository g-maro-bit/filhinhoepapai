// Regras do capítulo 1, sem nada de tela: dá para testar no Node.
// O tablet do papai manda na história. O do filho pede uma ação e recebe o estado inteiro de volta.
export const VERSAO = 2;

// ---- código de três desenhos: o filho entra sem precisar ler
export const DESENHOS = [['🌙', 'lua'], ['🐶', 'cachorro'], ['⭐', 'estrela'], ['🚀', 'foguete'], ['🌞', 'sol'], ['🐱', 'gato'], ['🌳', 'árvore'], ['🐟', 'peixe'], ['🏠', 'casa']];
export const TAM_CODIGO = 3;
export const novoCodigo = (r = Math.random) => Array.from({ length: TAM_CODIGO }, () => Math.min(DESENHOS.length - 1, Math.floor(r() * DESENHOS.length)));
export const codigoOk = (c) => Array.isArray(c) && c.length === TAM_CODIGO && c.every((n) => Number.isInteger(n) && n >= 0 && n < DESENHOS.length);
export const salaDe = (c) => 'estrelas-' + c.join('');

// ---- a história que o papai lê
export const HISTORIA = [
  ['Há muito tempo, a Lua vivia quieta.', 'Toda noite ela acendia sua luz e esperava. Ninguém dizia nada.'],
  ['Uma noite, uma estrela pequenina perguntou:', '— Lua, por que você está tão triste?', '— Porque ninguém conversa comigo.'],
  ['A estrela desceu devagar e contou tudo o que via lá de cima:', 'baleias dormindo, trens atrasados e um menino que dava boa-noite no quintal.'],
  ['A Lua riu tanto que a poeira subiu!'],
  ['Antes de ir embora, a estrela guardou ali uma faísca da sua voz.', 'Não deixou na cratera redonda, porque lá o sol esquentava demais.', 'Nem na montanha alta, porque de lá a faísca podia cair.', 'Guardou na caverna pequena, onde a poeira era macia.'],
  ['— Se um dia eu perder a voz — disse ela —, venham buscar aqui.'],
];
export const PAG_ESCUTA = 4; // aqui a tela do filho não mostra nada: a resposta só está na voz do papai
export const PERGUNTAS = ['Por que a Lua estava triste?', 'O que a estrela contou para ela?', 'Quem será o menino do quintal?'];
export const LUGARES = { cratera: 'cratera', montanha: 'montanha', caverna: 'caverna' };
export const CERTO = 'caverna';
export const RELER = { cratera: HISTORIA[4][1], montanha: HISTORIA[4][2] };
export const NICHOS = 5; // lugares da caverna onde a faísca pode estar

// ---- andamento
// ---- acampamento: uma ordem falada por vez. Nada na tela mostra a resposta
export const ORDENS = [
  { item: 'barraca', lugar: 'pedras', texto: 'Leve a barraca enrolada para o meio do círculo de pedras.' },
  { item: 'antena', lugar: 'mesa', texto: 'Ponha a antena em cima da pedra chata.' },
  { item: 'tigela', lugar: 'nave', texto: 'Ponha a tigela do Ezio perto da nave.' },
];
export const SOPROS = 3; // quantas vezes o som esticado enche a barraca

export const CENAS = ['quintal', 'queda', 'folhas', 'nave', 'voo', 'pouso', 'montar', 'encher', 'historia', 'conversa', 'dormir', 'escolha', 'caverna', 'final', 'fim'];
export const FILMES = ['queda', 'voo', 'pouso', 'encher', 'final'];
export const novoEstado = (r = Math.random) => ({ v: VERSAO, cena: 'quintal', passo: 0, pai: false, filho: false, reler: null, faisca: Math.min(NICHOS - 1, Math.floor(r() * NICHOS)) });
const vai = (e, cena, passo = 0) => ({ ...e, cena, passo, pai: false, filho: false, reler: null });

// ação: [quem pode, em que cena, em que passo (null = qualquer), o que muda]
const ACOES = {
  achou: ['filho', 'quintal', 0, (e) => ({ ...e, passo: 1 })],
  boanoite: ['pai', 'quintal', 1, (e) => vai(e, 'queda')],
  folhas: ['filho', 'folhas', 0, (e) => ({ ...e, passo: 1 })],
  contou: ['pai', 'folhas', 1, (e) => vai(e, 'nave')],
  pronto: ['pai', 'nave', 0, (e) => ({ ...e, passo: 1 })],
  partiu: ['pai', 'nave', 1, (e, _, so) => (e.filho && (so || e.pai) ? vai(e, 'voo') : e)],
  montou: ['filho', 'montar', null, (e, v) => (ORDENS[e.passo] && v === ORDENS[e.passo].item + '>' + ORDENS[e.passo].lugar ? { ...e, passo: e.passo + 1 } : e)],
  pegou: ['filho', 'montar', ORDENS.length, (e) => vai(e, 'encher')],
  soprou: ['pai', 'encher', null, (e, _, so) => (e.passo < SOPROS && (so ? e.filho : e.pai) ? { ...e, passo: e.passo + 1, pai: false, filho: false } : e)],
  pagina: ['pai', 'historia', null, (e, n) => (!Number.isInteger(n) || n < 0 || Math.abs(n - e.passo) !== 1 ? e : n >= HISTORIA.length ? vai(e, 'conversa') : { ...e, passo: n })],
  conversou: ['pai', 'conversa', null, (e) => vai(e, 'dormir')],
  acordou: ['pai', 'dormir', null, (e) => vai(e, 'escolha')],
  lugar: ['filho', 'escolha', 0, (e, l) => (l === CERTO ? vai(e, 'caverna') : Object.hasOwn(RELER, l) ? { ...e, passo: 1, reler: l } : e)],
  releu: ['pai', 'escolha', 1, (e) => vai(e, 'escolha')],
  faisca: ['filho', 'caverna', 0, (e) => vai(e, 'final')],
};
export function agir(e, quem, acao, valor, sozinho = false) {
  if (acao === 'segura') return ((e.cena === 'nave' && e.passo === 1 && (quem === 'pai' || quem === 'filho')) || (e.cena === 'encher' && e.passo < SOPROS && quem === (sozinho ? 'filho' : 'pai'))) ? { ...e, [quem]: valor === true } : e;
  if (acao === 'filme') return (quem === 'pai' || sozinho) && FILMES.includes(e.cena) && valor === e.cena && (valor !== 'encher' || e.passo === SOPROS) ? vai(e, CENAS[CENAS.indexOf(e.cena) + 1]) : e;
  const a = Object.hasOwn(ACOES, acao) ? ACOES[acao] : null;
  if (!a || e.cena !== a[1] || (a[2] !== null && e.passo !== a[2]) || (!sozinho && quem !== a[0])) return e;
  return a[3](e, valor, sozinho);
}
// tudo que chega pela internet é conferido antes de usar
export function estadoOk(e) {
  return !!e && e.v === VERSAO && CENAS.includes(e.cena) && Number.isInteger(e.passo) && e.passo >= 0 && e.passo < HISTORIA.length && typeof e.pai === 'boolean' && typeof e.filho === 'boolean' && (e.reler === null || Object.hasOwn(RELER, e.reler)) && Number.isInteger(e.faisca) && e.faisca >= 0 && e.faisca < NICHOS;
}
export const luzOk = (m) => Number.isFinite(m?.x) && Number.isFinite(m?.y) && Math.abs(m.x) <= 1 && Math.abs(m.y) <= 1;
