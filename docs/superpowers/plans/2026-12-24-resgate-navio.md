# Resgate do navio — plano

**Objetivo:** missão de dupla: buscar peças, consertar o naufrágio, levantá-lo numa cena de cinema, navegar e lutar com os piratas.
**Desenho:** `docs/superpowers/specs/2026-12-24-resgate-navio-design.md`. **Execução:** direta, nesta sessão. **Nada em `main`.**
**Tecnologia:** JavaScript puro, Three.js de `vendor/`, testes `node --test` e Playwright.

**Como:** regras puras em `polvo/resgate.js`; desenho em `polvo/resgateTela.js`; cenas e trilha em `polvo/resgateCena.js`; ligação com o jogo em `polvo/resgateJogo.js` (`criarResgate(G)`), para não inchar `game.js`. `Navio` ganha a opção `inteiro` (sem rombos, popa no lugar) e `mover(matriz)`: consertado, ele substitui `mundo.nav`, então paredes, câmera e cofre continuam valendo com o barco andando.

## Regras gerais
- 6 peças: motor, hélice, manche, bússola, 2 chapas. Uma por polvo de cada vez.
- Fases: 0 busca, 1 pronto para levantar, 2 navegando. Quem criou a sala decide; quem está no leme simula o barco.
- Progresso em `polvo.resgate`; ao juntar os tablets vale a soma dos dois.
- O barco nunca afunda; o polvo não seca no aquário nem no canhão.

## Onde pode dar errado (cada um com teste)
1. Quem carrega uma peça sai da sala: a peça fica no fundo, dá para pegar de novo.
2. Barco no raso: encosta e consegue sair, nunca fica preso.
3. Dois querem o mesmo posto: só um fica.
4. Quem dirigia sai da sala: o barco para sozinho e o leme fica livre.
5. Tablet sem o progresso entra na sala de quem já navega: recebe o barco pronto.

## Tarefas
- [x] **1. Regras** (`polvo/resgate.js`, `tests/resgate.test.js`): `PECAS`, `lugaresPecas(mundo, predadores)`, `novoResgate()`, `junta(a, b)`, `pega/larga/poe`, `forca`, `novoBarco()`, `passoBarco(b, leme, motor, dt, fundo)`, `posTiro`, `miraEm`, `passoCombate`, `criarCombate`. Testes: peças alcançáveis e espalhadas; barco vai, vira, encosta e sai; tiro mirado acerta; vencer e voltar.
- [x] **2. Navio inteiro** (`polvo/navio.js`, `mundo.js`): `new Navio(chao, sem, { inteiro: true })`, `mover(m)`. Teste: sem rombos, popa no lugar, paredes acompanham o barco, polvo anda no convés.
- [x] **3. Desenho** (`polvo/resgateTela.js`): peças, casco que renasce, canhões, aquário, balas, espuma, fumaça.
- [x] **4. Cenas** (`polvo/resgateCena.js`, `som.js`): juntar as metades; saída da água, ~28 s, tomadas, entardecer, trilha.
- [x] **5. Jogo** (`polvo/resgateJogo.js`, `game.js`, `index.html`, `style.css`): lista e mapa, marcadores, botões, postos, câmera, rede, combate.
- [x] **6. Prova** (`tests/e2e-polvo.mjs resgate`): sozinho do começo ao fim e em dupla, com imagens. Versão nova nos arquivos.
