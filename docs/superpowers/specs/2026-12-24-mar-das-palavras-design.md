# O Mar das Palavras — desenho do Capítulo 1

Nome provisório. Estado: **aguardando aprovação do dono**. Nada foi construído.

## Para quê
Ajudar uma criança de 6 anos, que já junta sons com ajuda, a ler palavras sozinha. Pai e filho jogam lado a lado. Ler é o que move a aventura.

## O que o dono pediu
- Jogo longo de alfabetização pelo método fônico, sem método global, com as 5 etapas do Nadalim como base.
- Jornada do herói da literatura clássica.
- Aproveitar o jogo do mar; aparência realista; de vez em quando, uma cena épica.
- Dois jogadores, com sala por código. **O papai viaja perto do filho, no mesmo barco.**
- Um polvo como alívio cômico, neutro: não representa o papai.
- Nada bélico: sem canhões, piratas ou combate.
- Dar atenção à letra V.

## Proposto pelo construtor (pode ser mudado)
- A história vem da *Odisseia*: o menino Telêmaco procura o pai, Ulisses, que é um personagem do jogo. O papai joga como Mentor, o amigo da família que acompanha o menino.
- O polvo é um bicho: não fala, traz o objeto errado, se espreme em jarros, imita a cor da vela. A criança escolhe o nome dele.

## Capítulo 1: a partida (cerca de 10 minutos)
| Cena | Palavras | O que a leitura provoca |
|---|---|---|
| Praia: chega uma garrafa com uma carta | UVA, VIVA | A uva aparece e o polvo rouba; VIVA faz a festa na praia |
| Barco: arrumar o veleiro | LUVA, VELA | O polvo traz uma tela; a criança lê VELA e escolhe a certa |
| Ninho no mastro | AVE, OVO | O ovo racha; a ave mostra o rumo |
| Partida ao anoitecer | LUA, VELA | A lua abre as nuvens, a vela enche e começa a cena épica |

- A carta é lida em voz alta pelo papai; o menino procura nela a letra V (leitura partilhada). Jogando só, toca a gravação.
- AVE e OVO vêm depois porque a última letra soa diferente (E como "i", O como "u").
- Cena épica: até 30 s, só natureza (tempestade se abrindo, onda grande, baleia saltando). Dá para pular.

## Como se lê
1. A palavra aparece em letras maiúsculas grandes, **sem figura**.
2. O dedo desliza pelas letras; cada som dura enquanto o dedo está nela, e emenda no seguinte.
3. A criança escolhe entre 3 objetos parecidos no som (UVA, LUVA, LUA). VIVA não tem escolha: ler até o fim basta.
4. O objeto certo vira realidade na cena.

**Ajuda aos poucos:** espera; a letra que travou balança e faz seu som; o começo da palavra é falado; a palavra inteira é lida devagar, junto. Escolha errada não pune: repete mais devagar.
**Memória:** o jogo guarda quais letras precisaram de ajuda e as traz de volta mais vezes. Palavra lida sem ajuda entra no mapa como conquistada.
**Limite:** o jogo não avalia a leitura em voz alta; confere pelo deslizar e pela escolha.

## A dois
- Os dois veem o mesmo barco e a mesma palavra. As letras são divididas: cada um segura as suas, e o vento só sopra com os dois.
- A letra em treino e a escolha do objeto são sempre da criança.
- Se a ligação cair, cada um continua sozinho de onde estava.
- Sozinho, a criança desliza por todas as letras.

## A voz
- O papai grava no próprio jogo, uma vez: 7 sons (a, é, i, ô, u, v, l), as palavras e a carta. Cada som é o som, não o nome da letra.
- As gravações ficam no tablet e passam para o outro pela sala. **Não vão para o repositório nem para a internet pública.**
- Sem gravação de um som, o jogo pede a gravação; não usa voz de robô para sons soltos.

## Mapa das próximas ilhas (só direção, cada uma terá seu desenho)
Ventos (memória auditiva) → Lótus (palavras na frase) → Ciclope sonolento (sílabas) → Circe (troca de sons) → Sereias (achar o som) → Redemoinho (ler palavras) → Segredo da oliveira (ler uma frase) → Reencontro com Ulisses, quando a criança lê a carta do começo.

## Caminhos considerados
1. **Jogo novo com peças do Mar do Polvo (escolha do construtor, a confirmar).** Abre direto na história e não mexe no outro jogo; mais trabalho no começo.
2. **Missão dentro do Mar do Polvo.** Mais rápida, mas distrai da leitura e pesa num jogo já grande.
3. **Livro ilustrado animado.** O mais rápido, mas sem o realismo pedido.

## Técnica
- Pasta própria `palavras/`, Three.js de `vendor/`, sem etapa de build. Copia do Mar do Polvo o que servir (mar, polvo, som, sala), para um jogo não quebrar o outro.
- Precisa ser feito: veleiro de madeira, praia, os dois personagens, objetos das palavras, tela de leitura e de gravação.
- Pessoas vistas de costas, de longe ou em contraluz; sem rosto realista de perto.
- Regras de leitura, ajuda e memória em lógica pura, com testes no Node. Telas e jogo a dois testados no navegador.
- Qualidade visual se ajusta ao tablet, como no Mar do Polvo.

## Ordem da construção
1. Ler UVA com o dedo, com a voz gravada, num cenário simples. **O dono testa com a criança antes de seguir.**
2. O capítulo inteiro, sozinho.
3. A dois, com código.
4. A cena épica.

## Fracasso seria
A criança acertar pela figura, a cena distrair da leitura, os sons saírem como nome de letra, travar no tablet, ou parecer lição.

## Publicação
Fica no ramo de trabalho até o dono mandar publicar.
