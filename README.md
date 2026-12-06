# Filhinho e Papai na Montanha

Jogo 3D de navegador para dois: papai, filhinho e o pug sobem uma montanha juntos, pulando troncos, atravessando córregos, desviando de bichos e parando nos acampamentos.

**Jogar:** https://g-maro-bit.github.io/filhinhoepapai/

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
