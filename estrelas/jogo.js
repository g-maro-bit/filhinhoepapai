// O Navegador das Estrelas Falantes. O capítulo 1 (Lua) está aqui; os outros usam trama.js (história e regras) e aulas.js (telas). Junta as regras, o palco 3D, as vozes e os dois tablets.
import * as L from './logica.js';
import * as T from './trama.js';
import { criarAula } from './aulas.js';
import { THREE, lim } from './pecas.js';
import { Palco } from './palco.js';
import { mini } from './planetas.js';
import * as S from './som.js';
import { createRoom } from '../polvo/rede.js';

const $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search), manual = Q.has('manual');
// tablets com placa de vídeo mais simples (como o Tab A9+) já começam no modo leve
const placa = (() => { try { const g = document.createElement('canvas').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return n; } catch { return ''; } })();
const leve = Q.has('leve') || (!Q.has('bonito') && /Adreno[^0-9]*[1-6]\d\d\b|Mali-(T|G[3-6]\d\b)|PowerVR/i.test(placa));
const mostra = (i, v) => { $(i).hidden = !v; };
let e = null, papel = '', so = false, sala = null, codigo = null, parou = false, geracao = 0, segT = 0, tentou = 0, contou = 0;
const dono = () => so || papel === 'pai', ligados = () => so || (sala && sala.count > 0 && sala.aberta);

// ---- abrir
const aqui = (u) => new URL(u, import.meta.url).href;
const barra = (f) => { $('barra').style.width = f * 100 + '%'; };
const [buf, terra, lua] = await Promise.all([fetch(aqui(leve ? 'dados/ezio-leve.bin' : 'dados/ezio.bin')).then((r) => { if (!r.ok) throw Error('ezio.bin'); return r.arrayBuffer(); }), ...['terra', 'lua'].map((n) => new THREE.TextureLoader().loadAsync(aqui(`dados/${n}.jpg`)))]); barra(.4);
const palco = new Palco($('view'), { buf, tex: { terra, lua }, leve, evento, manual });
for (const [i, k] of ['q', 'n'].entries()) { await new Promise((r) => setTimeout(r, 0)); palco.c(k); barra(.6 + i * .2); }
palco.mostrar({ cena: 'menu' }); mostra('carregando', false); mostra('menu', true); window.__estrelasOk = true;

// ---- falas. No jogo a dois, as vozes saem só do tablet do filho: assim não há eco. O papai vê a legenda.
const FALAS = {
  apagou: [['narrador', 'Ué! A estrela se apagou!']], terra: [['narrador', 'Olhe a nossa casa lá longe! Tchau, casa!']], espirro: [['narrador', 'Saúde, Ezio!']], quente: [['narrador', 'Ufa, que calor! Não é aqui.']], cai: [['narrador', 'Opa! Daqui tudo cai. Até o Ezio!']], viu: [['narrador', 'Ali! Segure a faísca com cuidado.']],
  oi: [['lume', 'Oi! Oi, oi, oi!']], falei: [['lume', 'Eu falei! Vocês ouviram o meu som?', () => S.som('aaa')], ['lume', 'Amigo! Abraço! Avião! Todos começam com ele!']], mercurio: [['lume', 'Olha! Mercúrio!'], ['narrador', 'Ele fala muito depressa. Vamos precisar de bons ouvidos!'], ['narrador', 'Lá no alto, a Lume deixou uma mensagem escrita. O piloto ainda não sabe ler tudo. Ainda!'], ['narrador', 'E, bem longe, alguém muito quieto estava escutando.']],
  ezio: [['narrador', 'Puxa, a Lua é tão longe! Dá até um friozinho na barriga.'], ['narrador', 'O Ezio também está com medo. Mas ele olhou para o papai, e a coragem chegou.'], ['narrador', 'Quando estamos juntos, dá para ir!']],
};
const diz = (quem, t, antes) => S.dizer(t, quem, { mudo: !so && papel === 'pai', antes });
async function falas(k) { const g = geracao, final = k === 'mercurio'; let ok = true; if (final) palco.falando = true; for (const [q, t, a] of FALAS[k]) { ok = await diz(q, t, a) && ok; if (g !== geracao) return false; } if (final) { if (!so && !manual) await new Promise((r) => setTimeout(r, 2500)); if (g === geracao) palco.falando = false; } return ok && g === geracao; }
S.aoLegendar((a) => { const v = a && (so || papel === 'pai' || !S.temVoz()) && !(!so && (e?.cena === 'historia' || (e?.cap && T.cenaDe(e).t === 'historia'))); mostra('legenda', !!v); if (v) { $('legenda').textContent = a.texto; $('legenda').dataset.quem = a.quem; } });

function evento(k, v) { // o que acontece no palco
  if (k === 'folha') return S.som('folha'); if (k === 'som') return S.som(v); if (k === 'anel') return anel(v); if (k === 'seta') return seta(papel === 'filho' ? v : null);
  if (k === 'filme') return dono() && pede('filme', v); if (e?.cap) return aula.evento(k, v);
  if (k === 'fala') { const g = geracao; return void falas(v).then((ok) => { if (!ok || g !== geracao) return; if (v === 'ezio' && dono()) pede('pronto'); if ((v === 'quente' || v === 'cai') && so) reler(g); }); }
  if (k === 'errado') { S.som('latido'); const g = geracao; return void diz('narrador', so ? 'O Ezio trouxe de volta. Escute de novo.' : 'O Ezio trouxe de volta. Escute o papai de novo.').then((ok) => ok && so && g === geracao && diz('narrador', L.ORDENS[e.passo].texto)); }
  if (papel === 'filho') pede(k, v);
}
async function reler(g) { await S.dizer('Vamos escutar de novo.'); if (g !== geracao) return; await S.dizer(L.RELER[e.reler]); if (g === geracao) setTimeout(() => g === geracao && pede('releu'), manual ? 0 : 700); }

// ---- estado: o tablet do papai (ou o jogo sozinho) decide
// depois de cada troca de tela, espera o primeiro desenho e mais um instante: um toque em dobro não pula nada
const toque = { novo: false, ate: 0 }, cedo = () => !manual && (toque.novo || performance.now() < toque.ate), UM_TOQUE = ['pagina', 'conversou', 'acordou', 'releu', 'contou', 'boanoite'];
function pede(acao, valor, quem = papel) { if (!e || (!e.cap && quem === papel && UM_TOQUE.includes(acao) && cedo())) return; if (!dono()) return sala?.send({ t: 'a', a: acao, v: valor, ...(e.cap ? { p: [e.cap, e.i, e.passo] } : {}) }); const n = (e.cap ? T : L).agir(e, quem, acao, valor, so); if (n !== e) { recebe(n); sala?.send({ t: 'e', e: n }); } }
function recebe(n) { const a = e; e = n; if (n.cap) { const v3 = a?.cap ? a : null; if (!v3 || v3.cap !== n.cap || v3.i !== n.i || v3.passo !== n.passo) { geracao++; S.calar(); limpa(); if (dono()) guarda(); aula.entra(n, v3); } else { if (n.erro !== v3.erro || (n.k !== v3.k && T.cenaDe(n).t !== 'montar')) { geracao++; S.calar(); } aula.atualiza(n); } return; } if (a?.cap) aula.sai(); if (!a || a.cap || a.cena !== n.cena || a.passo !== n.passo || a.reler !== n.reler) entra(a); else if (a.pai !== n.pai || a.filho !== n.filho) painel(); }
const limpa = () => { anel(null); seta(null); $('conta').textContent = ''; $('papel').classList.remove('largo'); };
const SOM_DE = { quintal: 'noite', queda: 'noite', folhas: 'noite', nave: 'noite', voo: 'espaco', pouso: 'espaco', montar: 'lua', encher: 'lua', dormir: 'lua', historia: 'lua', conversa: 'lua', escolha: 'lua', caverna: 'gruta', final: 'festa', fim: 'festa' };
function entra(antes) {
  geracao++; S.calar(); toque.novo = true; palco.falando = false; segT = contou = bombou = 0; palco.pessoa = papel || 'filho'; palco.sopra = false; palco.cheia = e.cena === 'encher' ? e.passo / L.SOPROS : 1; if (dono()) guarda(); anel(null); seta(null); if (!(e.cena === 'fim' && antes?.cena === 'final')) palco.mostrar(e); S.ambiente(SOM_DE[e.cena]); if (antes && ((e.cena === 'quintal' && e.passo) || e.cena === 'caverna' || (e.cena === 'folhas' && e.passo) || (e.cena === 'montar' && e.passo))) S.som('certo');
  document.body.className = `${papel} ${so ? 'so' : 'dupla'} c-${e.cena} p-${e.passo}`; painel(); narra(geracao);
}
async function narra(g) {
  const c = e.cena, p = e.passo, vivo = () => g === geracao, F = (t, q = 'narrador') => diz(q, t);
  if (c === 'quintal') return F(p ? 'Achou! Agora digam bem alto: boa noite, estrela!' : 'Está na hora do boa-noite. Arraste o dedo no céu e ache a estrela que mais brilha.');
  if (c === 'folhas') { if (!p) return F('Alguma coisa caiu ali! Passe o dedo nas folhas.'); if (so) { await F('Oi. Eu sou a Lume. Perdi a minha voz. Ela virou sete faíscas.', 'sussurro'); if (vivo() && await F('A primeira está na Lua. Você me leva até lá?', 'sussurro') && vivo()) pede('contou'); } else F('Oi...', 'sussurro'); return; }
  if (c === 'nave' && p) return F(so ? 'Aperte e segure o botão!' : 'Segurem o botão, os dois juntos!');
  if (c === 'montar') { if (p === L.ORDENS.length) return F('O Ezio fugiu com a bomba de ar! Toque nele três vezes.'); if (!p && !await F(so ? 'Chegamos à Lua! Vamos montar o acampamento. Escute bem.' : 'Chegamos à Lua! Vamos montar o acampamento. Escute o papai.')) return; if (so && vivo()) return F(L.ORDENS[p].texto); return; }
  if (c === 'encher' && p < L.SOPROS) { const x = [so ? 'A barraca só enche com a voz. Abra bem os braços e faça este som comigo.' : 'A barraca só enche com a voz. Abra bem os braços, como a Lume, e faça este som.', 'Mais uma vez, bem comprido!', 'Agora o mais comprido de todos!'][p]; if (!await F(x) || !vivo()) return; S.som('aaa'); if (so) { setTimeout(() => vivo() && F('Segure o botão e faça o som.'), manual ? 0 : 2300); } return; }
  if (c === 'dormir') return F('Boa noite, Lua. Boa noite, Ezio.');
  if (c === 'historia' && so) { for (const t of L.HISTORIA[p]) if (!await F(t) || !vivo()) return; if (vivo()) setTimeout(() => vivo() && pede('pagina', p + 1), manual ? 0 : 900); return; }
  if (c === 'conversa' && so) return F('Por que a Lua estava triste? E o que a estrela contou para ela? Conte para o Ezio.');
  if (c === 'escolha' && !p && so) return F('Piloto, onde a estrela guardou a faísca? Toque no lugar.');
  if (c === 'caverna') return F(so ? 'Que escuro! Arraste a luz com o dedo e procure a faísca.' : 'Que escuro! O papai ilumina, e você procura a faísca.');
}

// ---- painel do papai (e os botões grandes)
const el = (t, o = {}, ...f) => { const n = document.createElement(t); Object.assign(n, o); n.append(...f); return n; }, bt = (t, f, c = '') => el('button', { className: 'p ' + c, textContent: t, onclick: () => { S.som('toque'); f(); } });
function painel() {
  const P = $('papel'), c = e.cena, p = e.passo, pai = papel === 'pai' && !so, f = []; let largo = false;
  const dica = (t) => f.push(el('p', { className: 'dica', textContent: t }));
  if (pai) {
    if (c === 'quintal') { dica(p ? 'Digam juntos: “Boa noite, estrela!”' : 'Ele está procurando a estrela que mais brilha. Pergunte: “Cadê a nossa estrela?”'); if (p) f.push(bt('Já dissemos', () => pede('boanoite'))); }
    if (c === 'folhas') { if (!p) dica('Ele está tirando as folhas de cima de alguém…'); else { dica('Só o seu tablet ouve a Lume. Encoste o ouvido, escute e conte para ele com as suas palavras.'); f.push(el('p', { className: 'texto', textContent: 'Eu sou a Lume. Perdi a minha voz. Ela virou sete faíscas. A primeira está na Lua!' }), el('div', { className: 'fila' }, bt('Ouvir a Lume', () => { S.calar(); S.dizer('Eu sou a Lume. Perdi a minha voz. Ela virou sete faíscas. A primeira está na Lua!', 'sussurro'); }, 's'), bt('Já contei', () => pede('contou')))); } }
    if (c === 'nave' && !p) dica('Ele pode ficar com um pouco de medo de ir tão longe. Pergunte: “Do que você precisa para ter coragem?” Um abraço vale.');
    if (c === 'nave' && p) dica('Segurem os dois ao mesmo tempo e contem juntos.');
    if (c === 'montar') { largo = p < L.ORDENS.length; if (largo) { dica(p ? 'Mais uma ordem. Leia uma vez, com calma:' : 'Vocês chegaram! Leia a ordem em voz alta. Na tela dele não aparece nenhuma pista:'); f.push(el('p', { className: 'texto', textContent: L.ORDENS[p].texto })); dica('Se ele errar, o Ezio traz a peça de volta. Leia de novo.'); } else dica('O Ezio fugiu com a bomba de ar! Ele precisa tocar no Ezio três vezes. Contem juntos: um, dois, três!'); }
    if (c === 'encher' && p < L.SOPROS) { dica(['Façam juntos o som “aaa”, de braços bem abertos. Segure o botão enquanto ele faz o som.', 'De novo, bem comprido! Diga só o som, sem dizer o nome da letra.', 'Agora um desafio: faça “ooo” e ele fica parado. Faça “aaa” e ele abre os braços. Aí segure o botão!'][p]); f.push(bt('Ouvir o som', () => S.som('aaa'), 's')); }
    if (c === 'dormir') { largo = true; dica('O acampamento está pronto e a história acabou. É um bom lugar para parar por hoje.'); f.push(el('div', { className: 'fila' }, bt('Continuar a aventura', () => pede('acordou')), bt('Parar por hoje', parar, 's'))); }
    if (c === 'historia') { largo = true; if (p === 0) dica('Leia em voz alta, sem pressa. Vocês estão dentro da barraca, e a Lua ganha vida no tablet dele.'); if (p === L.PAG_ESCUTA) dica('Agora ele só escuta: nada aparece na tela dele. Leia bem devagar.'); f.push(el('div', { className: 'texto livro' }, ...L.HISTORIA[p].map((t) => el('p', { textContent: t }))), el('div', { className: 'fila' }, ...(p ? [bt('Voltar', () => pede('pagina', p - 1), 's')] : []), bt(p === L.HISTORIA.length - 1 ? 'Fim da história' : 'Virar a página', () => pede('pagina', p + 1)), el('span', { className: 'num', textContent: `${p + 1} de ${L.HISTORIA.length}` }))); }
    if (c === 'conversa') { largo = true; dica('Conversem um pouco. Não há resposta certa ou errada.'); f.push(el('ul', { className: 'texto' }, ...L.PERGUNTAS.map((t) => el('li', { textContent: t }))), bt('Vamos procurar a faísca', () => pede('conversou'))); }
    if (c === 'escolha') { if (!p) dica('Pergunte: “Piloto, onde a estrela guardou a faísca?” Ele toca no lugar. Não dê a resposta.'); else { dica('Não era ali. Leia este trecho de novo e deixe que ele pense:'); f.push(el('p', { className: 'texto', textContent: L.RELER[e.reler] }), bt('Já li de novo', () => pede('releu'))); } }
    if (c === 'caverna') dica('Você segura a lanterna: arraste o dedo para iluminar. Ele procura a faísca e a recolhe.');
  } else {
    if (so && c === 'quintal' && p) f.push(bt('Boa noite, estrela!', () => pede('boanoite'), 'g'));
    if (so && c === 'dormir') f.push(el('div', { className: 'fila' }, bt('Continuar', () => pede('acordou'), 'g'), bt('Parar por hoje', parar, 's')));
    if (so && c === 'conversa') f.push(bt('Já contei!', () => pede('conversou'), 'g'));
  }
  if (c === 'fim') { largo = false; f.push(el('h2', { textContent: 'A Lume já fala um pouquinho!' })); if (papel === 'pai' || so) f.push(el('p', { className: 'dica', textContent: 'Durante a semana, procurem coisas que começam com o som “aaa”: água, avião, abraço. Próxima parada: Mercúrio!' }), el('div', { className: 'fila' }, bt('Seguir para Mercúrio', () => capitulo(2)), bt('Parar por hoje', parar, 's'))); }
  P.replaceChildren(...f); P.className = largo ? 'largo' : ''; P.hidden = !f.length; const sopra = c === 'encher' && p < L.SOPROS && (pai || so); mostra('segurar', (c === 'nave' && p === 1) || sopra); $('segurar').classList.toggle('bomba', sopra); mostra('b-olho', (c === 'nave' && p === 1) || c === 'voo' || c === 'pouso'); $('segurar').classList.toggle('on', !!e[papel]); $('segurar').classList.toggle('outro', !so && !!e[papel === 'pai' ? 'filho' : 'pai']); $('segurar-t').textContent = papel === 'pai' ? 'Segure' : ''; mostra('ouvido', papel === 'filho' && c === 'historia' && p === L.PAG_ESCUTA); mostra('b-pausa', papel === 'pai' || so);
  mostra('toques', papel === 'filho' && c === 'escolha' && !p);
}
// guarda onde a dupla parou, os planetas visitados e os livros lidos, no tablet que manda na história
const LUGAR = 'estrelas-viagem'; function memoria() { try { const m = JSON.parse(localStorage.getItem(LUGAR)) || {}; return { e: L.estadoOk(m.e) || T.estadoOk(m.e) ? m.e : null, feitos: Array.isArray(m.feitos) ? m.feitos.filter((n) => n > 0 && n <= T.ULTIMO) : [], livros: Number.isInteger(m.livros) && m.livros > 0 ? m.livros : 0 }; } catch { return { e: null, feitos: [], livros: 0 }; } }
function anota(f) { try { const m = memoria(); f(m); localStorage.setItem(LUGAR, JSON.stringify(m)); } catch { /* sem memória */ } }
function guarda() { const n = e.cap || 1, fim = e.cap ? T.cenaDe(e).t === 'fim' : e.cena === 'fim'; anota((m) => { if (fim && !m.feitos.includes(n)) m.feitos.push(n); m.e = fim ? (n < T.ULTIMO ? T.inicio(n + 1) : null) : e.cena === 'quintal' ? m.e : { ...e, pai: false, filho: false }; }); }
function zera() { for (const k of ['n', 'm']) { const c = palco.cenas[k]; if (c) c.modo = c.chave = null; } if (e?.cap) { aula.sai(); e = null; } } // entra na cena como se fosse a primeira vez
function capitulo(n) { const x = n > 1 ? T.inicio(n) : L.novoEstado(); zera(); recebe(x); sala?.send({ t: 'e', e: x, z: 1 }); }
function parar() { sala?.send({ t: 'tchau' }); setTimeout(() => { sala?.close(); location.reload(); }, 400); }
let retomar = null; const comeca = () => { const x = retomar; retomar = null; if (!x) return novo(); recebe(x); sala?.send({ t: 'e', e: x }); };
const novo = () => capitulo(e?.cap || 1);
const aula = criarAula({ S, palco, el, bt, pede, diz, mostra, $, manual, parar, capitulo, sair: () => { sala?.send({ t: 'tchau' }); setTimeout(() => { sala?.close(); location.reload(); }, 300); }, so: () => so, papel: () => papel, dono, cedo, toque, parou: () => parou, envia: (m) => sala?.send(m) });
function anel(v) { mostra('anel', !!v); if (v) { const n = $('anel'); n.style.left = (v.x + 1) * 50 + '%'; n.style.top = (1 - v.y) * 50 + '%'; n.style.setProperty('--k', v.k); } }
function seta(a) { mostra('seta', a !== null && a !== undefined); if (a != null) $('seta').style.transform = `rotate(${-a}rad)`; }

// ---- toque na tela
const nd = (x) => [x.clientX / innerWidth * 2 - 1, 1 - x.clientY / innerHeight * 2]; let bombou = 0, dedo = null, ultLuz = 0, manda = null; // manda: última posição ainda não enviada ao outro tablet
$('view').addEventListener('pointerdown', (x) => { if (!e) return; dedo = x.pointerId; try { $('view').setPointerCapture(dedo); } catch { /* */ } move(x, 'inicio'); });
$('view').addEventListener('pointermove', (x) => { if (x.pointerId === dedo) move(x, 'move'); });
for (const k of ['pointerup', 'pointercancel']) $('view').addEventListener(k, (x) => { if (x.pointerId !== dedo) return; dedo = null; move(x, k === 'pointerup' ? 'fim' : 'solta'); });
let ux = 0, uy = 0; function move(ev, tipo) {
  const [x, y] = nd(ev), dx = tipo === 'inicio' ? 0 : x - ux, dy = tipo === 'inicio' ? 0 : y - uy; ux = x; uy = y; const g = palco.cenas.g;
  if (e.cap) return palco.toque(tipo === 'solta' ? 'fim' : tipo, x, y, dx, dy); if (e.cena === 'caverna' && (papel === 'pai' || so)) { g.aponta(x, y); if (!so) manda = { t: 'luz', x: lim(x, -1, 1), y: lim(y, -1, 1) }; }
  if (papel === 'filho') { palco.toque(tipo === 'solta' ? 'fim' : tipo, x, y, dx, dy); if (e.cena === 'quintal' && !e.passo && !so) { const q = palco.cenas.q; manda = { t: 'olha', x: q.yaw / 2, y: q.pit / 2 }; } }
}
{ const b = $('segurar'), v = (k) => (x) => { x.preventDefault(); if (k) try { b.setPointerCapture(x.pointerId); } catch { /* */ } if (e?.cap ? aula.podeSegurar() : e?.cena === 'nave' || e?.cena === 'encher') pede('segura', k); }; b.addEventListener('pointerdown', v(true)); for (const k of ['pointerup', 'pointercancel']) b.addEventListener(k, v(false)); b.addEventListener('contextmenu', (x) => x.preventDefault()); }

// ---- dois tablets
const ERROS = { 'sala-nao-encontrada': 'Não achei a nave do papai. Confira os três desenhos.', 'sem-rede': 'Sem internet para ligar os tablets.', 'sem-ligacao': 'Achei a nave, mas os tablets não se ligaram. Tente na mesma rede Wi-Fi.', 'sala-cheia': 'Já tem outro piloto nessa nave.' };
const aviso = (t, erro) => { mostra('aviso', !!t); $('aviso').textContent = t || ''; $('aviso').className = erro ? 'erro' : ''; };
function criar() {
  papel = 'pai'; so = false; codigo = L.novoCodigo(); telaCodigo(); aviso('Preparando a nave…'); let filho = null; const c = codigo;
  sala = createRoom({ fake: Q.has('fakenet'), onOpen: () => { if (codigo === c) aviso('Diga os três desenhos para o piloto, nesta ordem.'); },
    onJoin: (pid) => { if (filho && filho !== pid) sala.tirar(filho); filho = pid; mostra('menu', false); mostra('espera', false); if (!e) comeca(); else sala.send({ t: 'e', e }); },
    onLeave: (pid) => { if (pid !== filho) return; filho = null; if (e) { if (!e.cap && e.filho && e.cena === 'nave') recebe({ ...e, filho: false }); espera('O tablet do piloto se desligou. Ele pode entrar de novo com:'); } },
    onMessage: (pid, m) => { if (pid !== filho || !m || typeof m !== 'object') return; if (m.t === 'a' && typeof m.a === 'string' && (!e?.cap || !Array.isArray(m.p) || (m.p[0] === e.cap && m.p[1] === e.i && m.p[2] === e.passo))) pede(m.a, m.v, 'filho'); if (e?.cap) aula.recebe(m); if (m.t === 'olha' && L.luzOk(m) && e?.cena === 'quintal' && !e.passo) { palco.cenas.q.yaw = m.x * 2; palco.cenas.q.pit = m.y * 2; } },
    onError: (k) => { if (k === 'codigo-em-uso') { sala.close(); criar(); } else aviso(ERROS[k] || ERROS['sem-rede'], true); } }); sala.host(L.salaDe(codigo));
}
function entrar(cod) {
  papel = 'filho'; so = false; codigo = cod; const s = createRoom({ fake: Q.has('fakenet'), onOpen: () => { tentou = 0; }, onMessage: (_, m) => { if (sala !== s || !m || typeof m !== 'object') return; if (m.t === 'e' && (L.estadoOk(m.e) || T.estadoOk(m.e))) { mostra('menu', false); mostra('espera', false); if (m.z) zera(); else if (voltou && e?.cap) { aula.sai(); e = null; } voltou = false; recebe(m.e); } if (m.t === 'luz' && L.luzOk(m)) palco.cenas.g?.aponta(m.x, m.y); if (e?.cap) aula.recebe(m); if (m.t === 'tchau') { sala = null; s.close(); location.reload(); } },
    onClose: () => { if (sala === s) volta(); }, onError: (k) => { if (sala !== s) return; if (e) return volta(); sala = null; s.close(); escolhidos.length = 0; desenha(); aviso(ERROS[k] || ERROS['sem-rede'], true); } }); sala = s; s.join(L.salaDe(cod));
}
let voltou = false; function volta() { voltou = true; const v = sala; v?.close(); if (++tentou > 40) return location.reload(); espera('Procurando a nave do papai…'); setTimeout(() => { if (sala === v) entrar(codigo); }, manual ? 200 : 2500); }
const desenhos = (c) => c.map((i) => el('span', {}, el('b', { textContent: L.DESENHOS[i][0] }), papel === 'pai' ? el('small', { textContent: L.DESENHOS[i][1] }) : ''));
function espera(t) { S.calar(); $('espera-t').textContent = t; $('espera-c').replaceChildren(...desenhos(codigo)); mostra('espera', true); }

// ---- menu
const telas = (k) => { for (const t of ['inicio', 'retoma', 'codigo', 'entrada']) mostra(t, t === k); }, escolhidos = [];
function telaCodigo() { telas('codigo'); $('cod').replaceChildren(...desenhos(codigo)); }
function desenha() { $('postos').replaceChildren(...Array.from({ length: L.TAM_CODIGO }, (_, i) => el('i', { textContent: escolhidos[i] === undefined ? '' : L.DESENHOS[escolhidos[i]][0] }))); }
$('teclas').replaceChildren(...L.DESENHOS.map(([d, n], i) => { const b = el('button', { textContent: d, onclick: () => { if (escolhidos.length >= L.TAM_CODIGO || sala) return; S.som('toque'); escolhidos.push(i); desenha(); aviso(''); if (escolhidos.length === L.TAM_CODIGO) { aviso('Entrando na nave…'); entrar([...escolhidos]); } } }); b.ariaLabel = n; return b; }));
const cheia = () => { if (!manual && !window.PREVIA && !instalado() && matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); };
// de onde partir: continuar, ou escolher um planeta. Todos ficam abertos; a estrela marca os já visitados
const comSalvo = (f) => { cheia(); const m = memoria(), ir = (x) => { S.som('toque'); retomar = x; f(); }; telas('retoma'); mostra('r-sim', !!m.e); if (m.e) $('r-sim').textContent = `▶ Continuar: ${T.NOMES[m.e.cap || 1][1]}`; $('r-sim').onclick = () => ir(m.e); $('r-nao').onclick = () => ir(null); $('r-nao').textContent = m.e ? '🚀 Começar de novo' : '🚀 Começar a viagem'; $('r-nao').classList.toggle('s', !!m.e); $('planetas').replaceChildren(...Object.entries(T.NOMES).map(([n, [d, t]]) => el('button', { className: 'pl' + (m.feitos.includes(+n) ? ' feito' : ''), onclick: () => ir(+n > 1 ? T.inicio(+n) : null) }, el('b', {}, T.CAPS[n] && n < 8 ? el('img', { src: mini(T.CAPS[n].mundo), alt: '' }) : d), el('small', { textContent: t })))); };
const livros = () => { const n = memoria().livros; $('b-livro').textContent = n ? `⭐ ${n} ${n === 1 ? 'livro lido' : 'livros lidos'}. Lemos mais um!` : '⭐ Lemos um livro hoje!'; }; livros(); $('b-livro').onclick = () => { S.ligar(); anota((m) => { m.livros++; }); livros(); S.som('magia'); };
$('b-pai').onclick = () => { S.ligar(); S.ambiente('noite'); comSalvo(criar); }; $('b-filho').onclick = () => { S.ligar(); S.ambiente('noite'); cheia(); papel = 'filho'; escolhidos.length = 0; desenha(); telas('entrada'); const d = 'Escute o papai e toque nos três desenhos.'; aviso(S.temVoz() ? '' : d); if (S.temVoz()) S.dizer(d); };
$('b-so').onclick = () => { S.ligar(); comSalvo(() => { papel = 'filho'; so = true; mostra('menu', false); comeca(); }); }; $('b-olho').onclick = () => { S.som('toque'); palco.dentro = !palco.dentro; palco.corte = true; $('b-olho').classList.toggle('fora', !palco.dentro); }; $('b-apaga').onclick = () => { if (!sala) { escolhidos.pop(); desenha(); } }; for (const b of document.querySelectorAll('.volta')) b.onclick = () => { const s = sala; sala = null; s?.close(); papel = ''; codigo = null; retomar = null; telas('inicio'); aviso(''); };
if (window.PREVIA) { for (const b of ['b-pai', 'b-filho']) $(b).disabled = true; mostra('so-aqui', true); } // nesta prévia, um tablet não consegue falar com o outro
// ---- instalar como aplicativo: usa o convite do navegador ou, se ele não oferecer, explica onde tocar
const instalado = () => ['fullscreen', 'standalone', 'minimal-ui'].some((m) => matchMedia(`(display-mode:${m})`).matches) || navigator.standalone === true;
mostra('b-instala', !window.PREVIA && !instalado()); addEventListener('appinstalled', () => { window.__instala = null; mostra('b-instala', false); mostra('instala-t', false); });
$('b-instala').onclick = async () => { const c = window.__instala; if (!c) return mostra('instala-t', $('instala-t').hidden); window.__instala = null; c.prompt(); const r = await c.userChoice.catch(() => null); if (r?.outcome === 'accepted') mostra('b-instala', false); };
// ---- pausa
$('b-pausa').onclick = () => { parou = so; mostra('pausa', true); if (so) S.pausa(true); }; const segue = () => { parou = false; mostra('pausa', false); S.pausa(false); }; $('p-volta').onclick = segue; $('p-novo').onclick = () => { segue(); novo(); };
$('p-pula').onclick = () => { segue(); if (e.cap) { const n = e.i + 1 < T.CAPS[e.cap].cenas.length ? T.inicio(e.cap, e.i + 1) : e.cap < T.ULTIMO ? T.inicio(e.cap + 1) : null; if (n) { recebe(n); sala?.send({ t: 'e', e: n }); } return; } const i = L.CENAS.indexOf(e.cena); if (i < L.CENAS.length - 1) { const n = { ...L.novoEstado(), cena: L.CENAS[i + 1] }; recebe(n); sala?.send({ t: 'e', e: n }); } }; $('p-sair').onclick = () => { sala?.close(); location.reload(); }; let somOn = true; $('p-som').onclick = () => { somOn = !somOn; S.usar(somOn); $('p-som').textContent = somOn ? 'Som: ligado' : 'Som: desligado'; };

// ---- relógio
function passo(dt) {
  if (parou) return; const q = S.passoVoz(dt); palco.lume.fala = q === 'lume' || q === 'sussurro' ? 1 : 0; if (e && !e.cap) palco.sozinho = so;
  if (e?.cena === 'nave' && e.passo === 1) { const ok = e.filho && (so || e.pai); palco.gas = ((e.filho ? 1 : 0) + (so ? (e.filho ? 1 : 0) : e.pai ? 1 : 0)) / 2; segT = ok ? segT + dt : 0; const n = ok ? 3 - Math.floor(segT) : 0; if (n !== contou) { contou = n; if (n > 0) S.som('conta'); } $('conta').textContent = n > 0 ? n : ''; if (segT >= 3 && dono()) { segT = 0; pede('partiu'); } } else $('conta').textContent = '';
  if (e?.cena === 'encher' && e.passo < L.SOPROS) { const on = so ? e.filho : e.pai; palco.sopra = on; if (on) { segT += dt; bombou -= dt; if (bombou <= 0) { bombou = .7; S.som('bomba'); } } palco.cheia = (e.passo + Math.min(1, segT / 2.8)) / L.SOPROS; if (segT >= 2.8 && on && dono()) { segT = 0; pede('soprou'); } }
  aula.passo(dt); ultLuz += dt; if (manda && ultLuz > .05) { ultLuz = 0; sala?.send(manda); manda = null; }
  palco.passo(dt); $('clarao').style.opacity = Math.abs(palco.clarao); $('clarao').style.background = palco.clarao < 0 ? '#000' : '#fff'; $('quente').style.opacity = palco.quente * .8;
  if (e?.cena === 'escolha' && !e.passo && papel === 'filho') for (const b of $('toques').children) { const v = palco.naTela(palco.cenas.l.alvos[b.dataset.l]); b.style.left = v.x + 'px'; b.style.top = v.y + 'px'; }
}
for (const l in L.LUGARES) { const b = el('button', { onclick: () => pede('lugar', l) }); b.dataset.l = l; b.ariaLabel = l; $('toques').append(b); }
let ant = 0; function quadro(t) { const d = (t - ant) / 1000; ant = t; if (!palco.ocupado) { if (d > 0 && d < .5) { passo(Math.min(.05, d)); palco.ritmo(d); } palco.pintar(); if (toque.novo && !palco.ocupado) { toque.novo = false; toque.ate = performance.now() + 450; } } requestAnimationFrame(quadro); }
addEventListener('resize', () => palco.janela()); document.addEventListener('visibilitychange', () => { if (!document.hidden) { ant = performance.now(); sala?.acordar?.(); } });
if (manual || Q.has('espia')) window.__estrelas = { palco, L, T, aula, cap(n, i, p = 0, k = 0) { recebe({ ...T.inicio(n, i), passo: p, k }); }, get e() { return e; }, pede, avancar(n) { for (let i = 0; i < n; i++) passo(1 / 30); }, pintar: () => palco.pintar(), vai(c, p = 0, r = null) { recebe({ ...L.novoEstado(), cena: c, passo: p, reler: r }); }, ligados }; palco.prepara = !manual; if (!manual) requestAnimationFrame(quadro);
