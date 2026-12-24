# Filhinho e Papai na Montanha

Jogo 3D de navegador para dois: papai, filhinho e o Ezio sobem uma montanha juntos, pulando troncos, atravessando córregos, desviando de bichos e parando nos acampamentos.

**Jogar:** https://g-maro-bit.github.io/filhinhoepapai/

**Jogo novo — Terra dos Dinos:** https://g-maro-bit.github.io/filhinhoepapai/dino/ (escolha um dinossauro, até um alienígena, nasça filhote e cresça comendo plantas e bichinhos menores).

**Jogo novo — Mar do Polvo:** https://g-maro-bit.github.io/filhinhoepapai/polvo/ (para 1 ou 2 jogadores: nade pelo recife, capture peixes, use turbo, tinta e camuflagem, solte um braço ou se esprema numa pedra para escapar dos predadores).

**O Navegador das Estrelas Falantes:** pasta `estrelas/` (jogo de alfabetização em 8 capítulos, da Lua às estrelas, para 1 ou 2 jogadores. História e regras dos capítulos 2 a 8 em `trama.js`, telas em `aulas.js`, nave por dentro em `interior.js`, planetas em `mundo.js`. Capítulo 1: viagem à Lua em primeira pessoa com o pug Ezio, acampamento montado por ordens faladas, som "aaa" com gesto e a história lida pelo papai). O Ezio é esculpido por `node estrelas/gerar/ezio.mjs` (com `leve` no fim, faz a malha dos tablets mais simples). Testes pela tela: `npm run e2e:estrelas`, `npm run e2e:estrelas:caps -- solo 2,3` (ou `dupla`, `nave`) e `npm run e2e:estrelas:tempo`. Instala como aplicativo e abre sem internet (ao criar um arquivo novo, inclua-o na lista de `estrelas/sw.js`). Testes: `npm run e2e:estrelas`.

**Super Heróis de Blocos:** https://g-maro-bit.github.io/super-herois/ (três heróis numa cidade de blocos: voar, planar, super pulo e resgatar pessoas). Fica no repositório próprio `g-maro-bit/super-herois`; o endereço antigo aqui (`filhinhoepapai/super-herois/`) só redireciona para a versão mais nova de lá.

## Como jogar juntos (dois tablets)

1. Os dois abrem o link acima.
2. No tablet do Papai: **Criar sala**. Aparece um código de 3 letras.
3. No tablet do Filhinho: **Entrar na sala** e digitar o código.
4. Subam a trilha. Cada acampamento salva o progresso, e quando os dois chegam nele, acampam: jantar na fogueira, noite na barraca e bom dia.

Também dá para **Jogar sozinho** como Papai ou Filhinho.

## Controles

- **Tablet/celular:** arraste o dedo na metade esquerda da tela para andar; toque em **PULAR** (ou em qualquer lugar da metade direita) para pular.
- **Teclado:** setas ou WASD para andar, espaço para pular.

Não existe "game over": quem cai no córrego ou esbarra num bicho só volta alguns passos.

## Para quem mexe no código

Site estático, sem etapa de build. As bibliotecas (Three.js e PeerJS) estão em `vendor/`.

```bash
npm test        # lógica: trilha, física, pug e protocolo
npm run e2e     # navegador (precisa do Playwright instalado)
```

- `js/level.js`, `js/physics.js`, `js/pug.js`, `js/protocol.js`: lógica pura, testada em `tests/`.
- `js/world.js`, `js/characters.js`: cenário e bonecos em Three.js.
- `js/net.js`: conexão direta entre os tablets (PeerJS). O servidor público do PeerJS só apresenta um tablet ao outro.
- `docs/superpowers/`: desenho e plano do projeto.

## Desafios de dupla

- **Resgate**: quem cai no córrego ou tromba num bicho fica sentado até o parceiro chegar pertinho.
- **Coleta**: lenha e fruta pelo caminho viram o jantar do acampamento.
- **Ezio fujão**: o Ezio se esconde num arbusto; achem ele para a porteira abrir.
- **Xixi do Ezio**: em cada etapa ele para numa árvore para fazer xixi e empaca lá; alguém precisa ir buscá-lo.
- **Pum do Ezio**: de vez em quando ele solta um pum e sobe uma fumaça verde; quem fica perto põe a mão no nariz e quase não anda.
- **Caverna dos zumbis**: logo depois do 1º acampamento, à esquerda, tem a boca de uma caverna. Entrando (os dois juntos), o jogo vira primeira pessoa: um túnel cheio de curvas, luz piscando pelos buracos do teto, água e sangue de zumbi pingando, e 4 zumbis para desviar. Quem é pego volta um pouco. O Ezio vai junto e late quando tem zumbi perto. Logo depois dela, quando vocês se aproximam, as árvores estalam e caem na trilha (surpresa!), então a caverna é obrigatória; ela sai do outro lado das árvores, uma ou duas curvas adiante.
- **Chameguinho 🤗**: o botão rosa em cima do PULAR. Aparece nos dois tablets (Papai e Filhinho); pertinho do outro, os dois se abraçam. Jogando sozinho não aparece.
- **Câmera na caverna 📷**: dentro da caverna, no lugar do PULAR fica a câmera; arrastando, olha para os lados e para trás.
- **Paredão da neve**: 5 degraus seguidos; os 2 últimos são bem mais altos: o Filhinho pula pertinho do Papai, o Papai pega ele pelos pés e arremessa lá em cima (dá cambalhota); lá o Filhinho prende uma âncora e o Papai sobe de rapel.
- **Porteira**: um em cada placa vermelha.
- **Ponte levadiça**: um segura a placa enquanto o outro atravessa, depois troca.
- **Pedrona**: os dois empurram juntos.
- **Degrau alto**: o Papai dá escadinha para o Filhinho, que joga a corda lá de cima.

Jogando sozinho, o Ezio faz o papel do parceiro.
