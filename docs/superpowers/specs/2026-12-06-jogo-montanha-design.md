# Jogo da montanha — desenho

## Para quê
Um jogo 3D simples no navegador para pai e filho jogarem juntos, cada um no seu tablet, com os dois e o pug da família como personagens. O que importa é subirem a trilha lado a lado.

## Objetivos
- Subir uma montanha por uma trilha linear, pulando galhos, atravessando córregos e desviando de bichos.
- Paradas de acampamento ao longo da subida, que salvam o progresso; o topo é o final.
- Dois jogadores em tablets diferentes se veem em tempo real durante toda a trilha.
- Bonecos em low-poly desenhado (estilo C dos rascunhos): rostos modelados, sem foto; lembram pai e filho pelo cabelo, barba e roupas. Pug facetado que acompanha a dupla sozinho.
- Abrir por um link, sem conta e sem instalar nada.

## Fora do escopo
- Mais de dois jogadores, placar, contas, loja, chat.
- Fotos reais no jogo (estilos A e B dos rascunhos foram descartados pelo dono).
- Mundo aberto: a trilha é um corredor.

## O que seria um fracasso
- Frustrar a criança: não há "game over". Quem cai no córrego ou encosta num bicho volta alguns passos.
- Só funcionar com rede: o jogo precisa funcionar sozinho se a conexão falhar.

## Caminhos considerados
1. **Página dentro do Claude com "sala" em tempo real.** Descartado: exigiria abrir o Claude no tablet da criança.
2. **Site com servidor próprio do jogo.** Mais robusto, mas exige conta de hospedagem e manutenção. Exagero para uso em família.
3. **Site estático com conexão direta entre os tablets (escolhido).** Sem servidor para manter e sem custo; um serviço público gratuito (PeerJS) só apresenta os tablets um ao outro. Risco: esse serviço pode ficar fora do ar por um tempo.

## Como funciona
- **Entrada:** tela inicial com "Criar sala" (mostra um código de 4 letras), "Entrar" (digita o código) e "Jogar sozinho". Quem cria é o pai; quem entra é o filho. Sozinho, o jogador escolhe o boneco.
- **Controles (toque):** direcional virtual à esquerda, botão de pular à direita. Teclado também funciona (setas/WASD e espaço).
- **Câmera:** atrás do próprio boneco, uma por tablet.
- **Mundo:** gerado a partir de dados fixos, idêntico nos dois tablets. Trechos de trilha separados por acampamentos; a dificuldade cresce aos poucos (grama, floresta, pedra, neve).
- **Obstáculos:** galhos (pular), córregos (pular por pedras ou tronco), bichos que cruzam a trilha em trajetos previsíveis.
- **Acampamento:** barraca e fogueira; chegar nele salva o ponto de retorno. Guardado no próprio tablet.
- **Cena do acampamento (pedido posterior do dono):** quando os dois chegam (ou o jogador, se estiver sozinho), eles sentam na fogueira e fazem a comida, vão para a barraca, o sol cai, a lua sobe, o sol volta e eles continuam. Quem chega primeiro espera o outro. No cume não há cena.
- **Câmera:** mais afastada, a pedido do dono.
- **Curvas (pedido posterior do dono):** a trilha serpenteia para os dois lados, sempre subindo; fica reta no início e nos acampamentos. O direcional vale na tela, então é preciso virar junto com a trilha; a beirada segura quem não vira, sem punição.
- **Rede:** cada tablet simula o seu boneco e envia posição e animação várias vezes por segundo; o outro lado suaviza o movimento. O pug é calculado no tablet de quem criou a sala e enviado ao outro.
- **Pug:** segue o jogador mais próximo, late e comemora nos acampamentos.

## Técnica (decisões do construtor)
- Three.js, arquivos estáticos, sem etapa de build; bibliotecas incluídas no repositório.
- Lógica pura (geração da trilha, colisão, mensagens de rede) separada da renderização para poder ser testada.

## Em aberto
- Hospedagem decidida: repositório público + GitHub Pages (não há fotos no site).
- Nome e cores reais do pug.
- Teste com dois tablets reais só pode ser feito pela família.
