// Capítulos 2 a 8: o que acontece, o que o papai lê e o que o filho faz. Só dados e regras: dá para testar no Node.
//
// Jornada do herói: 1 Lua = mundo comum, chamado, recusa, mentor e travessia | 2 a 5 = testes e aliados
// 6 Júpiter = aproximação da caverna | 7 Saturno = provação e recompensa | 8 Estrelas = volta, ressurreição e elixir
// Alfabetização: leitura partilhada em todos | 2 memória auditiva | 3 frases e palavras | 4 sílabas | 5 fonemas
// 6 letra e som | 7 palavras e frases | 8 texto. O som de cada letra é brincado um capítulo antes de a letra aparecer.

// ---- sons. "diga" é o que o papai faz com a boca; o jogo nunca fala o nome da letra
export const SONS = {
  a: { fig: '🤗', diga: 'aaa', gesto: 'abra bem os braços' }, i: { fig: '😁', diga: 'iii', gesto: 'estique um sorriso com os dedos' }, u: { fig: '😗', diga: 'uuu', gesto: 'faça um tubo com as mãos na frente da boca' },
  o: { fig: '🙆', diga: 'óóó', gesto: 'faça uma roda com os braços em cima da cabeça' }, e: { fig: '👂', diga: 'ééé', gesto: 'ponha a mão atrás da orelha' },
  m: { fig: '😋', diga: 'mmm', gesto: 'passe a mão na barriga, de boca fechada' }, s: { fig: '🐍', diga: 'sss', gesto: 'faça uma cobrinha com a mão' },
  l: { fig: '🌊', diga: 'lll', gesto: 'balance as mãos como ondas, com a língua atrás dos dentes' }, v: { fig: '✈️', diga: 'vvv', gesto: 'abra as asas do avião e sinta o lábio tremer' },
  f: { fig: '🕯️', diga: 'fff', gesto: 'sopre uma vela no seu dedo' }, n: { fig: '👃', diga: 'nnn', gesto: 'ponha o dedo no nariz e sinta tremer' },
  t: { fig: '⏰', diga: 't', gesto: 'mexa o dedo como um relógio: t, t, t', curto: true }, d: { fig: '🚪', diga: 'd', gesto: 'bata na porta: d, d, d', curto: true }, p: { fig: '🍿', diga: 'p', gesto: 'estoure pipoca com as mãos: p, p, p', curto: true },
};

// ---- figuras de poeira de estrelas: [desenho, nome falado]
const f = (d, n) => [d, n];
const EZ = f('🐶', 'Ezio'), LU = f('⭐', 'Lume');

const filme = (qual, falas = [], o = {}) => ({ t: 'filme', qual, falas, ...o });
const bordo = (falas) => ({ t: 'bordo', falas }); // a viagem: pilotar ou ligar o piloto automático e passear pela nave
const conversa = (perguntas) => ({ t: 'conversa', perguntas });
const dormir = (fala = 'Boa noite, piloto. Boa noite, Ezio.') => ({ t: 'dormir', fala }), DORMIR = dormir();

export const CAPS = {
  2: {
    nome: 'Mercúrio', mundo: 'mercurio', titulo: 'O planeta que não parava',
    cenas: [
      bordo([['lume', 'Oi! Olha! Mercúrio! Rápido!'], ['narrador', 'Ele corre tanto que nem ouve a gente chamar.']]),
      { t: 'seq', onde: 'cabine', intro: 'Mercúrio vai ajudar a nave a pousar. Escute a ordem inteira antes de mexer.', dica: 'Só o seu rádio pega os recados de Mercúrio. Leia a ordem inteira, uma vez. Depois ele faz, na mesma ordem.', rodadas: [
        { txt: 'Puxe a alavanca vermelha.', alvo: ['alavanca'] },
        { txt: 'Toque o sino e acenda o farol.', alvo: ['sino', 'farol'] },
        { txt: 'Gire a roda amarela e puxe a alavanca vermelha.', alvo: ['roda', 'alavanca'] },
        { txt: 'Acenda o farol, toque o sino e aperte o botão azul.', alvo: ['farol', 'sino', 'botao'] }] },
      filme('pouso', [['narrador', 'Aqui o Sol é enorme! O Ezio correu tanto que chegou antes dele mesmo.'], ['narrador', 'Vamos montar o acampamento.']]),
      { t: 'montar', intro: 'Agora são duas ordens de uma vez. Escute até o fim.', grupos: [
        { txt: 'Leve a barraca para o meio do círculo de pedras e ponha a tigela do Ezio perto da nave.', pares: ['barraca>pedras', 'tigela>nave'] },
        { txt: 'Ponha o lampião em cima da pedra chata e a antena ao lado da bandeira.', pares: ['lampiao>mesa', 'antena>bandeira'] }] },
      { t: 'encher', objeto: 'barraca', sons: ['i', 'u'] },
      { t: 'historia', escuta: 2, pag: [
        { l: ['Mercúrio era o carteiro do céu. Corria tanto que entregava as cartas trocadas.', 'A carta da Lua ia para Marte. A carta de Marte caía no mar.'], fig: '✉️' },
        { l: ['Uma estrela pequenina foi correndo ao lado dele.', '— Mercúrio, você ouviu o que a Lua disse?', '— Não deu tempo! — gritou ele, e sumiu na curva.'], fig: '💨' },
        { l: ['Então a estrela pediu:', '— Senta aqui um pouquinho.', 'Mercúrio nunca tinha se sentado. Ele se sentou numa pedra, fechou os olhos e, pela primeira vez, ouviu.'] },
        { l: ['Ouviu a Lua rindo. Ouviu Marte cantando. E ouviu, bem longe, um Silêncio enorme que vinha chegando.', '— Guarde uma faísca da minha voz — pediu a estrela. — O Silêncio apaga as conversas do céu.'], fig: '🌙' }] },
      { t: 'escolher', modo: 'historia', rodadas: [{ txt: 'O que Mercúrio fez para conseguir ouvir?', ops: [f('🏃', 'correu mais depressa'), f('🪑', 'sentou um pouquinho'), f('📣', 'gritou bem alto')], certo: 1, ajuda: 'Mercúrio se sentou numa pedra, fechou os olhos e ouviu.' }] },
      conversa(['Por que as cartas chegavam trocadas?', 'O que Mercúrio ouviu quando parou?', 'E você: o que ouve se ficar bem quietinho agora?']),
      DORMIR,
      { t: 'tracar', letras: ['a'], intro: 'Lembra do som da Lua? Agora a Lume vai desenhar esse som no céu.' },
      { t: 'seq', onde: 'mundo', intro: 'As pedras de Mercúrio cantam. Só a música certa abre o esconderijo da faísca.', dica: 'Leia a ordem inteira. Ele toca as pedras na mesma ordem.', rodadas: [
        { txt: 'Toque a pedra redonda e depois a pedra pontuda.', alvo: ['redonda', 'pontuda'] },
        { txt: 'Toque a pedra comprida, a pedra furada e a pedra redonda.', alvo: ['comprida', 'furada', 'redonda'] },
        { txt: 'Toque a pedra pontuda, a pedra comprida e a pedra furada.', alvo: ['pontuda', 'comprida', 'furada'] }] },
      filme('festa', [['lume', 'Duas faíscas! Falo mais!'], ['narrador', 'Mercúrio parou. E, pela primeira vez, viu o Sol nascer.'], ['lume', 'Agora, Vênus!'], ['narrador', 'Cuidado: lá as nuvens trocam tudo.']]),
      { t: 'fim', elixir: 'Mercúrio parou. E viu o Sol nascer.', casa: 'Brinquem de ordens em casa: “Pegue a meia azul, dê uma volta na mesa e me dê um abraço.” Comece com duas e chegue a três.' },
    ],
  },
  3: {
    nome: 'Vênus', mundo: 'venus', titulo: 'As nuvens que trocavam tudo',
    cenas: [
      bordo([['lume', 'Vênus! Linda! Cadê?'], ['narrador', 'As nuvens tapam tudo e embaralham as mensagens. Vamos descobrir quem fez o quê.']]),
      { t: 'escolher', modo: 'frase', onde: 'cabine', intro: 'Escute a frase e a pergunta. Depois toque na resposta.', dica: 'Leia a frase e depois a pergunta. Deixe que ele pense.', rodadas: [
        { txt: 'O Ezio latiu para a nuvem.', per: 'Quem latiu?', ops: [f('☁️', 'a nuvem'), EZ, LU], certo: 1 },
        { txt: 'A Lume acendeu a lanterna do papai.', per: 'O que a Lume acendeu?', ops: [f('🔦', 'a lanterna'), f('🔥', 'a fogueira'), f('🕯️', 'a vela')], certo: 0 },
        { txt: 'O vento levou o chapéu do menino.', per: 'Quem levou o chapéu?', ops: [f('👦', 'o menino'), EZ, f('💨', 'o vento')], certo: 2 },
        { txt: 'O cachorro do menino assustou o gato.', per: 'Quem levou o susto?', ops: [f('🐱', 'o gato'), f('👦', 'o menino'), f('🐶', 'o cachorro')], certo: 0 },
        { txt: 'O menino abriu a porta, e o Ezio dormiu.', per: 'O que o Ezio fez?', ops: [f('🚪', 'abriu a porta'), f('😴', 'dormiu'), f('🏃', 'correu')], certo: 1 }] },
      { t: 'contar', modo: 'palavras', onde: 'cabine', intro: 'A pista está apagada. Cada palavra acende uma luz. Quantas palavras tem a frase?', dica: 'Diga a frase inteira. Depois repita devagar, com uma paradinha entre as palavras. Ele acende uma luz para cada palavra.', rodadas: [
        { txt: 'Ezio dormiu.', partes: ['Ezio', 'dormiu'] }, { txt: 'A nave desceu.', partes: ['A', 'nave', 'desceu'] }, { txt: 'Lume viu a nuvem.', partes: ['Lume', 'viu', 'a', 'nuvem'] }, { txt: 'O Ezio comeu o biscoito.', partes: ['O', 'Ezio', 'comeu', 'o', 'biscoito'] }] },
      filme('pouso', [['narrador', 'Todas as luzes acesas! Pousamos. Cadê o Ezio?'], ['narrador', 'Ah! Está latindo para uma nuvem. A nuvem não ligou.']]),
      { t: 'montar', intro: 'São três ordens de uma vez! Escute até o fim e guarde na cabeça.', grupos: [
        { txt: 'Leve a barraca para o meio do círculo de pedras, ponha o lampião perto da nave e a tigela do Ezio em cima da pedra chata.', pares: ['barraca>pedras', 'lampiao>nave', 'tigela>mesa'] }] },
      { t: 'encher', objeto: 'barraca', sons: ['o', 'e'] },
      { t: 'historia', escuta: 2, pag: [
        { l: ['Em Vênus, as nuvens escutavam mal.', 'O Sol pedia um beijo, e as nuvens entregavam… um queijo!'], fig: '🧀' },
        { l: ['Marte pedia uma flor, e chegava um cobertor.', 'A Lua pedia pão, e chegava um avião.', 'Vênus ria, mas depois ficava triste. Ninguém entendia ninguém.'], fig: '✈️' },
        { l: ['A estrela pequenina teve uma ideia.', '— Digam uma palavra de cada vez. Bem devagar.', 'As nuvens respiraram fundo e levaram a frase inteira, sem perder nem uma palavrinha.'] },
        { l: ['Naquele dia o Sol pediu um beijo e ganhou um beijo.', 'Ficou tão contente que as nuvens ficaram cor de ouro.', '— Guardem isto para mim — disse a estrela. E escondeu ali uma faísca, longe do Silêncio.'], fig: '💋' }] },
      { t: 'escolher', modo: 'historia', rodadas: [{ txt: 'O Sol pediu um beijo. O que chegou no lugar do beijo?', ops: [f('🍞', 'um pão'), f('✈️', 'um avião'), f('🧀', 'um queijo')], certo: 2, ajuda: 'O Sol pedia um beijo, e as nuvens entregavam… um queijo!' }] },
      conversa(['O que a Lua pediu? E o que chegou?', 'Qual foi a ideia da estrela?', 'Inventem outra troca engraçada: pedi um sapato e chegou…']),
      DORMIR,
      { t: 'tracar', letras: ['i', 'u'], intro: 'Dois sons de Mercúrio querem aparecer no céu. Desenhe com o dedo e faça o som.' },
      { t: 'escolher', modo: 'frase', intro: 'Última mensagem embaralhada! Ela diz onde está a faísca.', dica: 'Leia a frase e depois a pergunta.', rodadas: [
        { txt: 'A nuvem viu a Lume, e a Lume viu o vulcão.', per: 'Quem viu o vulcão?', ops: [LU, f('☁️', 'a nuvem'), EZ], certo: 0 },
        { txt: 'A faísca não está na montanha. A nuvem guardou a faísca no vulcão.', per: 'Onde está a faísca?', ops: [f('⛰️', 'na montanha'), f('🌋', 'no vulcão'), f('☁️', 'na nuvem')], certo: 1 }] },
      filme('festa', [['lume', 'Três faíscas! Ouçam: agora eu falo uma frase inteira!'], ['narrador', 'As nuvens se abriram, e Vênus viu as estrelas.'], ['lume', 'Vamos para o Sol! Lá todo mundo dança.']]),
      { t: 'fim', elixir: 'Vênus aprendeu a entregar cada palavra.', casa: 'Digam uma frase curta e ponham um feijão na mesa para cada palavra. “Eu gosto de banana” tem quatro.' },
    ],
  },
  4: {
    nome: 'Sol', mundo: 'sol', titulo: 'A roda que dançava',
    cenas: [
      bordo([['lume', 'Que calor bom! O Sol parece um mar de luz.'], ['narrador', 'As luzes dançam em roda, mas perderam o ritmo.']]),
      filme('pouso', [['narrador', 'A barraca já veio montada. O Ezio diz que foi ele. Escutem a música!']]),
      { t: 'contar', modo: 'palmas', intro: 'Bata uma palma para cada pedaço da palavra. Cada palma acende uma luz da roda.', dica: 'Diga a palavra inteira. Se precisar, diga em pedaços e bata palma junto com ele. Ele toca no tambor uma vez para cada pedaço.', rodadas: [
        { txt: 'nave', partes: ['na', 've'] }, { txt: 'sol', partes: ['sol'] }, { txt: 'estrela', partes: ['es', 'tre', 'la'] }, { txt: 'cachorro', partes: ['ca', 'chor', 'ro'] }] },
      { t: 'escolher', modo: 'pedacos', intro: 'As luzes falam em pedaços. Junte os pedaços e descubra a palavra.', dica: 'Diga só os pedaços, com uma paradinha entre eles. Ele junta e descobre.', rodadas: [
        { txt: 'sa … po', voz: ['sa', 'po'], ops: [f('🐸', 'sapo'), f('🍲', 'sopa'), f('🦆', 'pato')], certo: 0 },
        { txt: 'fo … gue … te', voz: ['fo', 'gue', 'te'], ops: [f('🔥', 'fogueira'), f('🍦', 'sorvete'), f('🚀', 'foguete')], certo: 2 },
        { txt: 'ja … ca … ré', voz: ['ja', 'ca', 'ré'], ops: [f('🐢', 'jabuti'), f('🐊', 'jacaré'), f('🐒', 'macaco')], certo: 1 },
        { txt: 'bor … bo … le … ta', voz: ['bor', 'bo', 'le', 'ta'], ops: [f('🦋', 'borboleta'), f('⚽', 'bola'), f('🚲', 'bicicleta')], certo: 0 }] },
      { t: 'historia', escuta: 2, pag: [
        { l: ['O Sol adorava dançar, mas dançava sozinho.', 'Quem chegava perto dizia: “Ai, que calor!”, e ia embora.'], fig: '☀️' },
        { l: ['— Eu queria uma roda — suspirou o Sol. — Uma roda bem grande.', 'A estrela pequenina pensou, pensou… e deu uma volta inteira pensando.'], fig: '⭐' },
        { l: ['— Ninguém precisa chegar perto! — disse ela. — Cada um bate palmas lá de onde mora.', 'E assim foi. A Lua bateu duas palmas: lu-a. Mercúrio bateu depressa. Saturno bateu bem devagar.'] },
        { l: ['Até hoje os planetas dançam em volta do Sol, cada um no seu ritmo.', 'Só o Silêncio não bateu palmas. Ele ficou olhando de longe, no escuro.', '— Será que ele não sabe dançar? — perguntou a estrela.'], fig: '🪐' }] },
      { t: 'escolher', modo: 'historia', rodadas: [{ txt: 'O que os planetas fizeram para dançar com o Sol de longe?', ops: [f('👏', 'bateram palmas'), f('🥁', 'tocaram tambor'), f('📣', 'gritaram')], certo: 0, ajuda: 'Cada um bate palmas lá de onde mora.' }] },
      conversa(['Por que ninguém dançava perto do Sol?', 'Quantas palmas tem o seu nome? E o nome do papai?', 'Por que será que o Silêncio ficou de longe?']),
      dormir('Boa noite, Sol. Pode apagar a luz?'),
      { t: 'danca', intro: 'Agora é só festa! Toque nas luzes e dance com o Sol.', dica: 'Aqui não tem lição. Dancem juntos! Ele toca nas luzes da roda. Quando cansarem, continuem.' },
      { t: 'encher', objeto: 'luz', sons: ['m', 's'] },
      { t: 'tracar', letras: ['o', 'e'], intro: 'Agora os sons de Vênus. Desenhe com o dedo e faça o som.' },
      { t: 'escolher', modo: 'letra', intro: 'Escute o som e ache o desenho.', dica: 'Faça só o som. Ele procura o desenho. Não diga o nome da letra.', rodadas: [{ som: 'a', ops: ['a', 'i', 'u'], certo: 0 }, { som: 'u', ops: ['o', 'u', 'e'], certo: 1 }, { som: 'o', ops: ['a', 'e', 'o'], certo: 2 }, { som: 'i', ops: ['i', 'u', 'a'], certo: 0 }] },
      { t: 'contar', modo: 'palmas', intro: 'A roda vai girar mais depressa! Bata os pedaços destas palavras compridas.', dica: 'As palavras estão mais compridas. Diga inteira; ele bate sozinho.', rodadas: [
        { txt: 'planeta', partes: ['pla', 'ne', 'ta'] }, { txt: 'astronauta', partes: ['as', 'tro', 'nau', 'ta'] }, { txt: 'hipopótamo', partes: ['hi', 'po', 'pó', 'ta', 'mo'] }] },
      filme('festa', [['lume', 'Quatro faíscas! Eu também danço! Lu, me! Duas palmas!'], ['narrador', 'O Sol, enfim, ganhou uma roda do tamanho do céu.'], ['narrador', 'O Ezio também dançou. Quer dizer… ele correu atrás do rabo.'], ['lume', 'Escutem o vento. Ele vem de Marte!']]),
      { t: 'fim', elixir: 'O Sol ganhou uma roda de amigos.', casa: 'No caminho da escola, batam palmas para os nomes da família: Pe-dro tem duas palmas, Ma-ri-a tem três, Zé tem uma.' },
    ],
  },
  5: {
    nome: 'Marte', mundo: 'marte', titulo: 'O vento que cantava',
    cenas: [
      bordo([['lume', 'Marte é vermelho! Será que ele está com vergonha?'], ['narrador', 'O vento canta nos desfiladeiros. Ele procura palavras que começam igual.']]),
      filme('pouso', [['lume', 'Ouçam! O vento canta!'], ['narrador', 'O Ezio cantou junto. O vento pediu para ele parar.']]),
      { t: 'escolher', modo: 'comeco', intro: 'Toque nas figuras para ouvir. Qual começa com o mesmo som?', dica: 'Diga a palavra esticando o primeiro som. Não diga o nome da letra. Ele procura outra que começa igual.', rodadas: [
        { txt: 'Mmmacaco', som: 'm', per: 'Qual começa como mmmacaco?', ops: [f('🐸', 'sapo'), f('🌽', 'milho'), f('🦆', 'pato')], certo: 1 },
        { txt: 'Sssapo', som: 's', per: 'Qual começa como sssapo?', ops: [f('🔔', 'sino'), f('🌙', 'lua'), f('🐒', 'macaco')], certo: 0 },
        { txt: 'Lllua', som: 'l', per: 'Qual começa como lllua?', ops: [f('🎲', 'dado'), f('🍎', 'maçã'), f('🦁', 'leão')], certo: 2 },
        { txt: 'Vvvela', som: 'v', per: 'Qual começa como vvvela?', ops: [f('🐄', 'vaca'), f('🐟', 'peixe'), f('🚢', 'navio')], certo: 0 }] },
      { t: 'encher', objeto: 'luz', sons: ['l', 'v'] },
      { t: 'historia', escuta: 1, pag: [
        { l: ['Marte é vermelho de vergonha.', 'Ele cantava lindo, mas só quando ninguém estava olhando.'], fig: '🎵' },
        { l: ['Uma noite, o vento ouviu.', 'Pegou a canção bem de leve e a levou pelo desfiladeiro, de pedra em pedra, até o outro lado do planeta.'] },
        { l: ['— Quem está cantando comigo? — perguntou Marte, assustado.', '— É a sua própria voz — disse a estrela pequenina. — Ela foi passear e voltou.'], fig: '⭐' },
        { l: ['Desde então, Marte canta alto.', 'E, quando sente medo do Silêncio, ele começa bem baixinho: mmm…', 'O medo escuta, gosta, e fica pequeno.'], fig: '❤️' }] },
      { t: 'escolher', modo: 'historia', rodadas: [{ txt: 'Quem levou a canção de Marte até o outro lado?', ops: [f('⭐', 'a estrela'), f('💨', 'o vento'), f('🕊️', 'a pomba')], certo: 1, ajuda: 'O vento pegou a canção bem de leve e a levou pelo desfiladeiro.' }] },
      conversa(['Por que Marte só cantava escondido?', 'O que ele faz quando sente medo?', 'E você, o que faz quando sente medo?']),
      DORMIR,
      { t: 'encher', objeto: 'luz', sons: ['f', 'n'] },
      { t: 'tracar', letras: ['m', 's'], intro: 'Mais dois sons viram desenho. Um murmura e o outro parece uma cobrinha.' },
      { t: 'escolher', modo: 'fonemas', intro: 'O vento fala a palavra bem esticada. Junte os sons e descubra.', dica: 'Faça os sons, um de cada vez, sem parar muito entre eles. Não diga o nome das letras.', rodadas: [
        { txt: 'sss … óóó … uuu', voz: ['s', 'o', 'u'], ops: [f('🐸', 'sapo'), f('☀️', 'sol'), f('🔔', 'sino')], certo: 1 },
        { txt: 'lll … uuu … aaa', voz: ['l', 'u', 'a'], ops: [f('🌙', 'lua'), f('🧤', 'luva'), f('🦁', 'leão')], certo: 0 },
        { txt: 'vvv … ééé … lll … aaa', voz: ['v', 'e', 'l', 'a'], ops: [f('🐄', 'vaca'), f('🎸', 'violão'), f('🕯️', 'vela')], certo: 2 }] },
      filme('festa', [['lume', 'Cinco faíscas! Estou cantando! Lalalá!'], ['narrador', 'As palavras viraram constelações, e Marte cantou para o céu inteiro.'], ['lume', 'Aquele gigante é Júpiter. Tem uma tempestade no caminho. Fiquem juntos!']]),
      { t: 'fim', elixir: 'Marte perdeu a vergonha de cantar.', casa: 'Brinquem de “começa igual”: digam mmmala e procurem pela casa outra coisa que comece com mmm.' },
    ],
  },
  6: {
    nome: 'Júpiter', mundo: 'jupiter', titulo: 'As luzes que desenhavam',
    cenas: [
      bordo([['narrador', 'Júpiter é o maior de todos. E o caminho passa pela grande tempestade.'], ['lume', 'Eu estou com um pouco de medo. Posso ficar pertinho de vocês?'], ['narrador', 'Segurem firme. Vamos atravessar juntos.']]),
      filme('pouso', [['narrador', 'O vento de Júpiter apaga todas as vozes. Mas olhem as luzes: elas desenham os sons!'], ['narrador', 'O vento levou até o latido do Ezio. Ele ficou procurando.']]),
      { t: 'tracar', letras: ['l', 'v'], intro: 'Desenhe junto com as luzes e faça o som.' },
      { t: 'escolher', modo: 'letra', intro: 'Escute o som. Qual luz desenha esse som?', dica: 'Faça só o som, esticado. Ele procura o desenho desse som. Não diga o nome da letra.', rodadas: [
        { som: 'm', ops: ['s', 'm', 'a'], certo: 1 }, { som: 'l', ops: ['l', 'i', 'v'], certo: 0 }, { som: 'v', ops: ['u', 's', 'v'], certo: 2 }, { som: 's', ops: ['o', 's', 'e'], certo: 1 }] },
      { t: 'juntar', intro: 'Agora empurre uma luz até a outra. Estique o primeiro som até encostar no segundo.', dica: 'Ele arrasta a primeira luz e estica o som até encostar: mmmaaa. Escute se ele juntou os dois sons sem parar no meio.', rodadas: [['m', 'a'], ['l', 'u'], ['v', 'i'], ['s', 'o']] },
      { t: 'historia', escuta: 2, pag: [
        { l: ['Em Júpiter venta tanto que as palavras voam da boca.', 'Alguém diz “bom dia”, e o vento leva o “bom” para um lado e o “dia” para o outro.'], fig: '🌪️' },
        { l: ['O Silêncio gostava de Júpiter. Era só esperar, e as vozes sumiam.', 'A estrela pequenina ficou com pena delas.', '— Tem que haver um jeito de uma voz não ir embora.'], fig: '⭐' },
        { l: ['Então ela juntou um punhado de luzes e fez um desenho para cada som.', 'Um desenho para mmm. Um desenho para aaa.', 'O vento soprou com toda a força… e o desenho ficou.'] },
        { l: ['Quem passava olhava as luzes, juntava os sons e ouvia a voz de quem já tinha ido embora.', 'Foi assim que o céu aprendeu a escrever.', 'E o Silêncio, pela primeira vez, chegou mais perto para olhar.'], fig: '✨' }] },
      { t: 'escolher', modo: 'historia', rodadas: [{ txt: 'Com o que a estrela desenhou os sons?', ops: [f('🖍️', 'com giz de cera'), f('✨', 'com luzes'), f('🍃', 'com folhas')], certo: 1, ajuda: 'Ela juntou um punhado de luzes e fez um desenho para cada som.' }] },
      conversa(['Por que as vozes sumiam em Júpiter?', 'Para que serve desenhar um som?', 'Para quem você mandaria uma mensagem de luz?']),
      DORMIR,
      { t: 'tracar', letras: ['n', 'f'], intro: 'Mais dois desenhos de Marte: o som do nariz e o som do sopro.' },
      { t: 'escolher', modo: 'letra', intro: 'Escute o som e ache o desenho.', dica: 'Faça só o som. Ele procura o desenho.', rodadas: [{ som: 'n', ops: ['s', 'n', 'u'], certo: 1 }, { som: 'f', ops: ['f', 'l', 'v'], certo: 0 }, { som: 'e', ops: ['a', 'o', 'e'], certo: 2 }] },
      { t: 'encher', objeto: 'luz', sons: ['t', 'p', 'd'] },
      { t: 'juntar', intro: 'Junte os pedaços. Desta vez, eles formam uma palavra de verdade!', dica: 'Agora os pedaços formam palavras. Espere ele juntar sozinho antes de ajudar.', rodadas: [['lu', 'a'], ['u', 'va'], ['ma', 'la'], ['ve', 'la'], ['fi', 'la']] },
      filme('festa', [['lume', 'Seis faíscas! Você leu de verdade, piloto! E o vento não levou.'], ['narrador', 'As luzes se juntaram e viraram uma águia enorme.'], ['lume', 'Só falta uma! Mas olhem lá longe… o Silêncio está esperando em Saturno.']]),
      { t: 'fim', elixir: 'Em Júpiter, o vento não leva mais as vozes.', casa: 'Escreva um som num papel e esconda pela casa. Quando ele achar, faz o som, e não o nome da letra.' },
    ],
  },
  7: {
    nome: 'Saturno', mundo: 'saturno', titulo: 'A escada dourada',
    cenas: [
      bordo([['narrador', 'Saturno! Entre os anéis há uma escada de ouro que sobe até as estrelas.'], ['narrador', 'O Ezio perguntou se a escada é de biscoito. Não é.'], ['lume', 'Eu fico cansada quando estou perto do Silêncio. Me esperem.']]),
      filme('pouso', [['narrador', 'Cada degrau só se acende quando alguém lê o que está escrito nele.']]),
      { t: 'tracar', letras: ['t', 'p', 'd'], intro: 'Mais três sons. Eles são curtinhos: não dá para esticar.' },
      { t: 'escolher', modo: 'letra', intro: 'Escute o som e ache o desenho.', dica: 'Faça só o som, bem curtinho. Ele procura o desenho. Não diga o nome da letra.', rodadas: [{ som: 't', ops: ['f', 't', 'l'], certo: 1 }, { som: 'p', ops: ['p', 'd', 'n'], certo: 0 }, { som: 'd', ops: ['a', 'p', 'd'], certo: 2 }] },
      { t: 'juntar', intro: 'Junte um som curtinho com o outro.', dica: 'O som é curto e logo vem o outro, sem “ê” no meio.', rodadas: [['t', 'a'], ['p', 'i'], ['d', 'a'], ['t', 'u']] },
      { t: 'historia', escuta: 2, pag: [
        { l: ['Saturno é o mais velho e o mais calmo.', 'Ele guarda, nos anéis, tudo o que já foi dito no céu.'], fig: '🪐' },
        { l: ['— Vô Saturno, e se um dia eu me apagar? — perguntou a estrela pequenina.', 'Saturno pensou por muito tempo. Cem anos, mais ou menos.'], fig: '⭐' },
        { l: ['— A luz de uma estrela pode se apagar — respondeu ele. — Um rádio pode ficar mudo.', '— Mas o que está escrito fica esperando. Basta alguém ler, e a voz acorda.'] },
        { l: ['Então a estrela escreveu, degrau por degrau, uma escada inteira.', '— Para quem é? — quis saber Saturno.', '— Para um menino que dá boa-noite no quintal.'], fig: '👦' }] },
      { t: 'escolher', modo: 'historia', rodadas: [{ txt: 'Para quem a estrela escreveu a escada?', ops: [f('👦', 'para um menino'), f('☀️', 'para o Sol'), f('🐱', 'para um gato')], certo: 0, ajuda: 'Para um menino que dá boa-noite no quintal.' }] },
      conversa(['O que Saturno guarda nos anéis?', 'O que acontece quando alguém lê o que está escrito?', 'Quem será esse menino?']),
      { t: 'juntar', intro: 'Junte os pedaços para acender o começo da escada.', dica: 'No fim da palavra, o “óóó” descansa e vira “u”, e o “ééé” vira “i”. Se ele ler “sapó”, diga: “Quase! Como a gente fala?”', rodadas: [['pa', 'to'], ['da', 'do'], ['so', 'pa']] },
      { t: 'ler', intro: 'Leia o degrau em voz alta. O papai não vê a palavra: ele só tem os seus ouvidos.', introSo: 'Leia o degrau em voz alta. Depois toque na figura certa.', dica: 'Você não vê a palavra dele. Escute o que ele lê e toque na figura certa. Se ficar em dúvida, peça: “Leia de novo, piloto.”', rodadas: [
        { txt: 'lua', ops: [f('🧤', 'luva'), f('🌙', 'lua'), f('🦁', 'leão')], certo: 1 }, { txt: 'sapo', ops: [f('🐸', 'sapo'), f('🍲', 'sopa'), f('🔔', 'sino')], certo: 0 }, { txt: 'mala', ops: [f('🗺️', 'mapa'), f('🐒', 'macaco'), f('🧳', 'mala')], certo: 2 },
        { txt: 'dedo', ops: [f('🎲', 'dado'), f('☝️', 'dedo'), f('🦷', 'dente')], certo: 1 }, { txt: 'vela', ops: [f('🕯️', 'vela'), f('🐄', 'vaca'), f('🎸', 'violão')], certo: 0 }] },
      dormir('Boa noite, Vô Saturno. Até daqui a cem anos!'),
      { t: 'juntar', intro: 'Mais degraus! Junte os pedaços e leia.', dica: 'Espere ele juntar sozinho. O chapeuzinho do “ê” fecha um pouco a boca: dê.', rodadas: [['fa', 'da'], ['si', 'no'], ['vi', 'u'], ['de', 'u'], ['le', 'vou'], ['pa', 'i'], ['d', 'ê']] },
      { t: 'ler', intro: 'Agora os degraus têm frases inteiras. Leia bem alto para o papai.', introSo: 'Agora os degraus têm frases inteiras. Leia bem alto para o Ezio e toque na figura.', dica: 'Escute a frase até o fim e toque na figura certa. O “o” sozinho a gente fala “u”.', rodadas: [
        { txt: 'O sapo viu a lua.', ops: [f('🐸🌙', 'o sapo e a lua'), f('🦆🌙', 'o pato e a lua'), f('🐸🧤', 'o sapo e a luva')], certo: 0 },
        { txt: 'O pato levou a mala.', ops: [f('🐸🧳', 'o sapo e a mala'), f('🦆🗺️', 'o pato e o mapa'), f('🦆🧳', 'o pato e a mala')], certo: 2 },
        { txt: 'A fada deu a vela.', ops: [f('🧚🐄', 'a fada e a vaca'), f('🧚🕯️', 'a fada e a vela'), f('🦆🕯️', 'o pato e a vela')], certo: 1 }] },
      filme('provacao', [['narrador', 'O Silêncio chegou.'], ['lume', 'Piloto… eu vou segurar a escada… com a minha luz…'], ['narrador', 'A Lume se apagou. E o rádio ficou mudo.'], ['narrador', 'O papai está pertinho, mas só você vê as palavras. Leia, piloto!']]),
      { t: 'escolher', modo: 'escrita', mudo: true, intro: '', dica: 'Sua tela apagou: as palavras só aparecem na dele. Fique pertinho e deixe que ele leia. Um abraço ajuda.', rodadas: [
        { txt: 'Dê a vela.', ops: [f('🐄', 'vaca'), f('🕯️', 'vela'), f('🎸', 'violão')], certo: 1 }, { txt: 'Dê o sino.', ops: [f('🔔', 'sino'), f('🐸', 'sapo'), f('🍲', 'sopa')], certo: 0 }, { txt: 'Dê a lua.', ops: [f('🧤', 'luva'), f('🦁', 'leão'), f('🌙', 'lua')], certo: 2 }] },
      { t: 'texto', mudo: true, dica: 'Ele vai ler sozinho para acordar a Lume. Só escute.', frases: ['Eu vi a lua.', 'Eu vi o pai.', 'Lume, eu li tudo!'] },
      filme('festa', [['lume', 'Sete faíscas! A última estava na sua voz! No escuro, eu ouvi você lendo!'], ['narrador', 'A voz da Lume está inteira outra vez.'], ['lume', 'Você veio buscar a minha voz, piloto. E achou a sua!'], ['lume', 'Agora eu preciso voltar para o meu lugar. Vocês me levam?']]),
      { t: 'fim', elixir: 'O piloto descobriu que sabe ler. Até no escuro.', casa: 'Deixe um bilhete curtinho no travesseiro dele: “Oi! Eu sou o pai.” Ele já consegue ler.' },
    ],
  },
  8: {
    nome: 'As estrelas', mundo: 'estrelas', titulo: 'A última mensagem',
    cenas: [
      bordo([['narrador', 'É o lugar da Lume. Mas não há nenhuma estrela acesa.'], ['lume', 'O Silêncio veio atrás de nós. Ele está bem ali.']]),
      filme('pouso', [['narrador', 'Está tudo escuro. Vamos ficar juntos e ouvir mais uma história.']]),
      { t: 'historia', escuta: 2, pag: [
        { l: ['Antes das estrelas, antes do Sol, já existia o Silêncio.', 'Ele era muito, muito grande. E muito, muito sozinho.'], fig: '🌑' },
        { l: ['Quando as estrelas começaram a conversar, o Silêncio achou lindo.', 'Quis chegar perto. Mas, quando ele chegava, todo mundo se calava.', '— Eles não gostam de mim — pensou.'], fig: '✨' },
        { l: ['O Silêncio não queria apagar as vozes.', 'Ele só queria que alguém lhe contasse uma história.', 'Porque ninguém escuta tão bem quanto o Silêncio.'] },
        { l: ['A estrela pequenina descobriu isso tarde demais, quando já estava caindo.', 'Mas deixou uma mensagem escrita no céu, para quem soubesse ler.', 'Falta só alguém ler para ele.'], fig: '💫' }] },
      { t: 'escolher', modo: 'historia', rodadas: [{ txt: 'O que o Silêncio queria de verdade?', ops: [f('💡', 'apagar as luzes'), f('🛌', 'dormir'), f('📖', 'ouvir uma história')], certo: 2, ajuda: 'Ele só queria que alguém lhe contasse uma história.' }] },
      conversa(['Por que todo mundo se calava perto do Silêncio?', 'Ele era mau?', 'O que vocês diriam para ele?']),
      DORMIR,
      { t: 'escolher', modo: 'festa', intro: 'O Silêncio achou letras com roupa de festa. O som é o mesmo! Ache o par.', dica: 'É a mesma letra, só que grande. O som não muda. Façam o som juntos.', rodadas: [{ txt: 'A', som: 'a', ops: ['a', 'o', 'e'], certo: 0 }, { txt: 'L', som: 'l', ops: ['i', 't', 'l'], certo: 2 }, { txt: 'E', som: 'e', ops: ['a', 'e', 's'], certo: 1 }, { txt: 'O', som: 'o', ops: ['o', 'a', 'd'], certo: 0 }] },
      { t: 'juntar', intro: 'O céu guardou mais umas palavras. Junte os pedaços e leia.', dica: 'Espere ele juntar sozinho.', rodadas: [['na', 've'], ['ou', 'viu'], ['pilo', 'to']] },
      { t: 'ler', intro: 'O Silêncio quer saber quem somos. Leia para o papai, e ele mostra a figura.', introSo: 'O Silêncio quer saber quem somos. Leia bem alto e mostre a figura.', dica: 'Escute o que ele lê e toque na figura certa.', rodadas: [
        { txt: 'O pai e o piloto.', ops: [f('👨👦', 'o pai e o piloto'), f('👦🐶', 'o piloto e o Ezio'), f('👨🐶', 'o pai e o Ezio')], certo: 0 }, { txt: 'A nave e a lua.', ops: [f('🚀☀️', 'a nave e o sol'), f('🚢🌙', 'o navio e a lua'), f('🚀🌙', 'a nave e a lua')], certo: 2 }] },
      { t: 'texto', final: true, intro: 'Piloto, o Silêncio está ouvindo. Leia para ele a mensagem da Lume.', dica: 'Só o piloto vê a mensagem. Escute junto com o Silêncio: hoje é ele quem lê.', frases: ['Oi, piloto! Eu sou a Lume.', 'A lua viu a sua nave.', 'O pai leu. O piloto ouviu.', 'O piloto leu. O pai ouviu.', 'A nave é sua.'] },
      filme('festa', [['narrador', 'O Silêncio ouviu tudo, até o fim. E sorriu.'], ['narrador', 'O Ezio roncou bem alto. O Silêncio adorou.'], ['lume', 'O Silêncio vai morar aqui pertinho. Toda noite eu conto uma história para ele.'], ['lume', 'Obrigada, piloto. Obrigada, papai. Boa viagem!'], ['narrador', 'E as estrelas voltaram a conversar.']]),
      filme('casa', [['narrador', 'Tchau, Saturno! Tchau, Marte! Tchau, Lua! Olhem: a nossa casa!'], ['narrador', 'Dormimos tantas vezes lá longe, e no quintal ainda é a mesma noite.'], ['narrador', 'Digam bem alto, os dois: boa noite, estrela!'], ['narrador', 'Será que ela ouviu?', 3200], ['lume', 'Boa noite, piloto!', 900]]),
      { t: 'texto', onde: 'quintal', dica: 'Um último recado, e é para você. Se ele ler “té”, está quase: a gente fala “ti”.', frases: ['Oi, pai! Eu te amo.'] },
      { t: 'fim', ultimo: true, elixir: 'No começo, o papai lia e o piloto ouvia. Agora o piloto lê, e o papai ouve.', casa: 'O jogo acabou, mas a leitura não. A cada livro que vocês lerem juntos, acendam uma estrela no menu. Ele já lê com 14 sons. Os próximos: b, r, j e z; depois c e g; por fim ch, lh e nh.' },
    ],
  },
};
export const ULTIMO = 8;
export const NOMES = { 1: ['🌙', 'Lua'], 2: ['☄️', 'Mercúrio'], 3: ['🌕', 'Vênus'], 4: ['☀️', 'Sol'], 5: ['🔴', 'Marte'], 6: ['🌪️', 'Júpiter'], 7: ['🪐', 'Saturno'], 8: ['✨', 'As estrelas'] };

// ---- letras que já apareceram até cada cena: o que ele lê só pode usar estas (conferido nos testes)
export const cenaDe = (e) => CAPS[e.cap]?.cenas[e.i];
export const inicio = (cap, i = 0) => ({ v: 3, cap, i, passo: 0, k: 0, pai: false, filho: false, erro: 0, ult: null });
const passa = (e) => (e.i + 1 < CAPS[e.cap].cenas.length ? inicio(e.cap, e.i + 1) : e);
const roda = (e, total) => (e.passo + 1 < total ? { ...e, passo: e.passo + 1, k: 0, erro: 0, ult: null, pai: false, filho: false } : passa(e));
const errou = (e, v = null) => ({ ...e, k: 0, erro: Math.min(99, e.erro + 1), ult: v });
export const palavras = (s) => s.split(' ');
export const quantas = (c) => (c.t === 'encher' ? c.sons.length * 2 : (c.rodadas || c.grupos || c.letras || c.frases || c.pag || [0]).length);
// quem responde em cada tipo de cena. Sozinho, o filho faz tudo
export const quemFaz = (c) => (c.t === 'ler' ? 'pai' : 'filho');

export function agir(e, quem, acao, v, so = false) {
  const c = cenaDe(e); if (!c) return e; const pode = (q) => so || quem === q, n = quantas(c);
  switch (c.t + ':' + acao) {
    case 'filme:filme': return pode('pai') && v === c.qual ? passa(e) : e;
    case 'bordo:pousar': return passa(e);
    case 'seq:toca': { if (!pode('filho') || typeof v !== 'string') return e; const a = c.rodadas[e.passo].alvo; if (a[e.k] !== v) return errou(e, v); return e.k + 1 < a.length ? { ...e, k: e.k + 1, ult: v } : roda(e, n); }
    case 'montar:montou': { if (!pode('filho')) return e; const p = c.grupos[e.passo].pares, j = p.indexOf(v); if (j < 0) return typeof v === 'string' ? { ...errou(e), k: e.k } : e; if (e.k & (1 << j)) return e; const k = e.k | (1 << j); return k === (1 << p.length) - 1 ? roda(e, n) : { ...e, k }; }
    case 'encher:segura': return quem === (so ? 'filho' : 'pai') ? { ...e, [quem]: v === true } : e;
    case 'encher:soprou': return pode('pai') && (so ? e.filho : e.pai) ? roda(e, n) : e;
    case 'historia:pagina': return pode('pai') && Number.isInteger(v) && v >= 0 && Math.abs(v - e.passo) === 1 ? (v >= n ? passa(e) : { ...e, passo: v }) : e;
    case 'conversa:segue': case 'dormir:segue': return pode('pai') ? passa(e) : e;
    case 'danca:segue': return passa(e);
    case 'escolher:escolheu': case 'ler:escolheu': return pode(quemFaz(c)) && Number.isInteger(v) && v >= 0 && v < 3 ? (v === c.rodadas[e.passo].certo ? roda(e, n) : errou(e, v)) : e;
    case 'contar:contou': return pode('filho') && Number.isInteger(v) && v > 0 && v < 13 ? (v === c.rodadas[e.passo].partes.length ? roda(e, n) : errou(e, v)) : e;
    case 'tracar:tracou': return pode('filho') && v === c.letras[e.passo] ? roda(e, n) : e;
    case 'juntar:juntou': return pode('filho') && e.k === 0 ? { ...e, k: 1 } : e;
    case 'juntar:leu': return pode('pai') && e.k === 1 ? roda(e, n) : e;
    case 'juntar:denovo': return pode('pai') && e.k === 1 ? { ...e, k: 0 } : e;
    case 'texto:palavra': { if (!pode('filho') || v !== e.k) return e; return e.k + 1 < palavras(c.frases[e.passo]).length ? { ...e, k: e.k + 1 } : roda(e, n); }
    default: return e;
  }
}
const nat = (x, m) => Number.isInteger(x) && x >= 0 && x <= m;
export function estadoOk(e) {
  if (!e || e.v !== 3 || !nat(e.cap, ULTIMO) || !Object.hasOwn(CAPS, e.cap) || !nat(e.i, CAPS[e.cap].cenas.length - 1)) return false;
  return nat(e.passo, quantas(cenaDe(e)) - 1) && nat(e.k, 31) && nat(e.erro, 99) && typeof e.pai === 'boolean' && typeof e.filho === 'boolean' && (e.ult === null || typeof e.ult === 'string' || nat(e.ult, 12));
}
