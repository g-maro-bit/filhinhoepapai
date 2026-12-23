# Jogo do polvo — desenho

## Para quê
Pai e filho exploram juntos um recife de coral como polvos, cada um no seu tablet. O que faz o jogo valer é a beleza: visual realista (esboços aprovados em `docs/polvo/`) e movimentos hipnotizantes, parecidos com os de um polvo de verdade, no nado e na captura.

## O que o dono pediu
- Dois jogadores (também dá para jogar sozinho). Pasta separada: `polvo/`.
- Mapa 90% água, 10% ilha com mata; recife com pedras e plantas; estética realista.
- Joystick + controle de subir e descer. Um botão por poder:
  - **Capturar**: acende com peixe perto; o braço vai num caminho elegante, laça e leva à boca.
  - **Tinta**: despista predadores. **Soltar braço**: o predador vai atrás do braço.
  - **Turbo**: contrai os tentáculos num empuxo forte.
  - **Camuflar**: para capturar peixes.
  - **Entrar na pedra**: bem espremido, para fugir ou procurar alimento.

## Decisões do construtor
- Começa pequeno na lagoa, come e cresce; peixes maiores pedem polvo maior; predadores ficam no fundo.
- Tinta, turbo e camuflagem recarregam; braço cresce de novo. Sem "fim de jogo": quem é pego volta à toca.
- Pode subir na praia e andar um pouco fora d'água. Capturar perto do amigo alimenta os dois.
- Camuflado, o polvo copia a cor do chão ou da pedra, os peixes não fogem e o predador só vê de muito perto.
- Dentro da pedra nenhum predador alcança, e o botão Capturar vira Procurar (caranguejo).

## Caminhos considerados
1. **Animações prontas (quadros-chave).** Simples, mas se repetem e não reagem ao mundo.
2. **Física pura nos braços.** Reage, mas fica mole e imprevisível; a captura erraria o peixe.
3. **Pose calculada + arrasto da água (escolhido).** Uma onda percorre cada braço, a água atrasa a ponta, e na captura o braço segue uma curva exata até o peixe.

## Técnica
- Three.js de `vendor/`, sem etapa de build. Mapa e corpo do polvo pré-calculados em `polvo/dados/` por `polvo/gerar/gerar.mjs`.
- Braços deformados na placa de vídeo; texturas criadas uma vez ao abrir; qualidade se ajusta sozinha à velocidade do aparelho.
- Rede (PeerJS): cada tablet simula o próprio polvo; peixes seguem trajetos calculados pelo relógio comum; quem criou a sala simula os predadores.

## Fracasso seria
Travar no tablet, movimento robótico, ou a criança ficar presa ou frustrada.
