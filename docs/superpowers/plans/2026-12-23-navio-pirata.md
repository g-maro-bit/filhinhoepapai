# Navio pirata — plano

**Desenho:** `docs/superpowers/specs/2026-12-23-navio-pirata-design.md`. **Execução:** direta, nesta sessão. **Nada em `main`.**

**Como:** o navio é mais um "móvel" do mundo, como a baleia (`dist`, `inv`, `g`, `noCorpo`, `noMundo`, `empurra`), então carona e ventosas já funcionam. Regras puras em `polvo/pirata.js`, desenho em `polvo/pirataTela.js`.

## Tarefa 1: regras (`polvo/pirata.js`, `tests/pirata.test.js`)
- `lugarPirata(rota, t, o)`: x, y, z, dx, dz, rola, arfa; igual nos dois tablets; na água funda; a mais de 60 m das baleias; perto da casa em marcha lenta (~1,4 m/s).
- `distNavio(x, y, z)`: distância ao casco, no espaço do navio. Convés, amurada, tombadilho e cozinha aberta.
- `criarPiratas()`, `passoPirata(ps, alvos, dt)` devolve `[{ id, lado }]`. No máximo dois perseguem ao mesmo tempo; avisa .8 s antes de bater; não vê camuflado parado; tinta cega 5 s.
- `COMIDAS`, `criarComidas()`: 3 chucrutes, 3 carnes, 1 pernil; voltam em 180 s.

## Tarefa 2: movimento (`polvo/movimento.js`)
- `c.bordo`: fora d'água, grudado no navio: sem gravidade, anda e sobe. `c.voo`: arremesso até cair na água.
- Teste: do mar ao convés só empurrando para a frente, nos quatro tamanhos; arremessado de qualquer ponto cai no mar, não dentro do casco.

## Tarefa 3: desenho (`polvo/pirataTela.js`)
- Navio, velas pretas, caveira, piratas articulados, comidas. Visível de cima e de baixo.

## Tarefa 4: jogo (`polvo/game.js`, `som.js`, `index.html`)
- Carona, câmera que não atravessa o casco, PEGAR, comer na água, paulada, tinta a bordo, TURBO pula, rede (`pir`, `pau`, `voa`, `com`), navio no mapa só depois de visto.
- Versão nova nos arquivos da página. Teste no navegador: sozinho e em dupla, com imagens.

## Onde pode dar errado (cada um com teste)
1. Quem está com comida e sai da sala: a comida volta ao lugar.
2. Entrar na sala com comida já pega: aparece pega.
3. Cair com a comida na mão: ela volta para o navio.
4. Gigante cabe na cozinha e sai dela.
5. Pele secando a bordo: o jogador nunca fica preso.
