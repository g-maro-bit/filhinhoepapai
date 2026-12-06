# Jogo da montanha — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jogo 3D estático no navegador em que pai, filho e o pug sobem uma trilha de montanha, sozinhos ou juntos em dois tablets.

**Architecture:** Lógica pura (trilha, física, pug, protocolo) em módulos ES sem dependência de DOM, testados com `node --test`. Renderização em Three.js e rede em PeerJS ficam em módulos separados que só consomem essa lógica. Cada tablet simula o próprio boneco; o dono da sala simula o pug e é a fonte do relógio dos bichos.

**Tech Stack:** HTML/CSS/JS sem build, Three.js e PeerJS copiados para `vendor/`, `node:test` para testes, GitHub Pages para hospedar.

**Spec:** `docs/superpowers/specs/2026-12-06-jogo-montanha-design.md`

## Global Constraints

- Sem etapa de build: `index.html` abre direto por servidor estático; bibliotecas em `vendor/`.
- Nenhuma foto no repositório.
- Sem "game over": toda falha devolve o jogador alguns passos.
- O jogo funciona sem rede (modo sozinho) e continua se a conexão cair.
- Texto da interface em português.
- Coordenadas de jogo: `s` = distância ao longo da trilha (cresce subindo), `x` = lateral (positivo à direita), `y` = altura. Render: mundo `(x, y, -s)`.

## Review Focus

1. Conexão cai no meio da trilha → aviso "desconectou", o jogo segue sozinho, o pug passa a ser local. (Task 6, teste manual em duas abas)
2. Código digitado com minúsculas/espaços ou inexistente → normaliza; se não achar a sala, mensagem clara e volta ao menu. (Task 4 `normalizeCode`; Task 6)
3. Mensagens de rede malformadas ou com números absurdos → descartadas/limitadas, nunca quebram o laço. (Task 4)
4. Aba em segundo plano / quadro muito longo → `dt` limitado a 0,05 s, o boneco não atravessa tronco nem córrego. (Task 2)
5. Dois dedos ao mesmo tempo (direcional + pular) e rotação da tela → ambos funcionam; a tela se reajusta. (Task 5, teste em emulação de toque)

---

### Task 1: Trilha determinística

**Files:** Create `js/level.js`, `tests/level.test.js`, `package.json` (`"type":"module"`, script `test: node --test tests/`)

**Produces:**
- `TRAIL_HALF = 3`, `JUMP_REACH = 4.4`
- `buildLevel(): Level` — sempre o mesmo resultado. `Level = { length, stages:[{index, biome, start, end}], camps:[{index, s}], logs:[{s, h}], streams:[{s0, s1, stones:[{x, s, r}]}], critters:[{s, kind, amp, speed, phase}], summit }`
- Biomas na ordem: `grama, floresta, pedra, neve, cume`. 5 etapas, comprimentos 80/90/100/110/120, acampamento ao fim de cada uma (o 5º é o cume).
- `heightAt(level, s): number` — sobe 0,16 por unidade, plano por 12 unidades em volta de cada acampamento.
- `critterX(c, t): number` = `c.amp * sin(c.speed * t + c.phase)`
- `campIndexAt(level, s): number` — índice do último acampamento alcançado (-1 antes do primeiro).

- [ ] Testes: duas chamadas de `buildLevel()` são `deepEqual`; nada fica a menos de 6 unidades de um acampamento nem do início; obstáculos separados por ≥ 5; córrego sem pedras tem largura ≤ 3; córrego largo tem caminho de pedras encostadas (em zigue-zague) ou ponte de tronco estreita; cada etapa tem mais obstáculos que a anterior; `heightAt` é não decrescente.
- [ ] Rodar e ver falhar; implementar com gerador semeado (mulberry32, semente fixa); rodar e ver passar; commit.

### Task 2: Física do jogador

**Files:** Create `js/physics.js`, `tests/physics.test.js`

**Consumes:** Task 1.
**Produces:**
- Constantes `SPEED = 6`, `JUMP_V = 9`, `GRAVITY = 22`, `MAX_DT = 0.05`, `KNOCKBACK = 3`
- `newPlayer(level, campIndex = -1): Player` — `{x, s, y, vy, onGround, ry, stun, camp}`; nasce no acampamento dado (ou no início).
- `stepPlayer(p, input, dt, level, t): string[]` — `input = {mx, my, jump}` (`my` positivo = subir). Muta `p`, devolve eventos entre `'jump','land','bump','splash','hit','camp','summit'`.
  - Tronco é sólido: não cruza `log.s` com os pés abaixo de `log.h`; evento `bump` uma vez por encosto.
  - Córrego: no chão dentro de `[s0,s1]` e fora de qualquer pedra → `splash`, volta para `s0 - 1.5`, `stun = 0.6`.
  - Bicho: distância horizontal < 0,8 e pés a menos de 0,6 do chão (dá para pular por cima) → `hit`, recua `KNOCKBACK`, `stun = 0.6`. Recuo nunca atravessa tronco nem cai em córrego.
  - `camp` quando `campIndexAt` aumenta; `summit` no último.

- [ ] Testes: andar para frente 1 s avança ~6; `x` limitado a ±(TRAIL_HALF − 0,3); andando contra um tronco para antes dele; pulando passa; córrego estreito: andando cai (`splash` e volta), pulando atravessa; parado sobre pedra não cai; bicho encostado → `hit` e recuo; `dt = 5` equivale a no máximo `MAX_DT` (não atravessa tronco); percorrer a trilha inteira com um "robô" simples (pula perto de obstáculo, espera bicho passar) chega ao `summit` — prova que o nível é vencível.
- [ ] Falhar, implementar, passar, commit.

### Task 3: Pug

**Files:** Create `js/pug.js`, `tests/pug.test.js`

**Produces:** `newPug(level)`, `stepPug(pug, players, dt, level): void` — segue o jogador mais próximo, parando a 1,6 atrás/ao lado; velocidade máx. 7,5; teleporta para perto se ficar a mais de 25; `pug.anim ∈ 'idle'|'run'|'happy'` (`happy` quando o alvo está em acampamento e parado). `y` segue `heightAt`, com pulinho ao cruzar tronco ou córrego (o pug nunca é punido).

- [ ] Testes: aproxima-se de um jogador distante; não entra no raio de 1,2; troca de alvo quando o outro fica mais perto; teleporta além de 25; lista de jogadores vazia não quebra.
- [ ] Falhar, implementar, passar, commit.

### Task 4: Protocolo de rede

**Files:** Create `js/protocol.js`, `tests/protocol.test.js`

**Produces:**
- `makeCode(rand = Math.random): string` — 4 letras de `ABCDEFGHJKLMNPQRSTUVWXYZ` (sem I e O).
- `normalizeCode(text): string|null` — maiúsculas, remove espaços; `null` se não forem 4 letras válidas.
- `peerIdFor(code) = 'filhinhoepapai-' + code`
- `encodeState(p, anim)`, `encodePug(pug)`, `encodeClock(t)` → objetos `{t:'s'|'p'|'c', ...}` com números arredondados a 2 casas.
- `decode(msg, level): object|null` — valida tipo e campos; números não finitos → `null`; `x`, `s`, `y` limitados aos limites do nível.

- [ ] Testes: código tem 4 letras do alfabeto; `normalizeCode(' ab cd ')==='ABCD'`, `normalizeCode('AB1D')===null`, `normalizeCode('ABIO')===null`; ida e volta de `encodeState`→`decode`; `decode` de `null`, string, `{t:'x'}`, `{t:'s',x:NaN}` → `null`; `s: 1e9` é limitado a `level.length`.
- [ ] Falhar, implementar, passar, commit.

### Task 5: Jogo sozinho (render, controles, telas)

**Files:** Create `index.html`, `css/style.css`, `js/main.js`, `js/world.js`, `js/characters.js`, `js/input.js`, `js/sfx.js`, `vendor/three.module.js` (+ `three.core.js`), `tests/e2e.mjs`

**Consumes:** Tasks 1–3.
**Produces:**
- `characters.js`: `makePerson('pai'|'filho')`, `makePug()`, `makeCritter(kind)` → `THREE.Group` com `userData.animate(anim, time)`; estilo C (low-poly facetado, rostos modelados).
- `world.js`: `buildWorld(scene, level)` → `{ update(t), critterMeshes }` — chão por bioma, trilha, troncos, córregos com pedras, acampamentos (barraca + fogueira), bandeira no cume, árvores/pedras decorativas semeadas, céu/neblina por bioma.
- `input.js`: `createInput(root)` → `{read(): {mx,my,jump}}` — direcional virtual (metade esquerda), botão de pular (direita), teclado.
- `main.js`: menu (Jogar sozinho como pai/filho; botões de sala desativados até a Task 6), laço com `dt` limitado, câmera atrás do boneco, faixas de aviso ("Acampamento 2!"), tela do cume com "Jogar de novo", acampamento salvo em `localStorage` (com `try/catch`), botão "Recomeçar do início". Expõe `window.__game` (`{player, level, mode}`) para o teste.
- `sfx.js`: bipes WebAudio para pulo, água, latido, acampamento; criados só após o primeiro toque.

- [ ] `tests/e2e.mjs` (Playwright, arquivos servidos por `page.route`): abre, escolhe "sozinho", confirma canvas e `__game.player`; segura "para frente" e confirma que `s` cresce e para no primeiro tronco; pula e confirma que passa; sem erros no console. Rodar e ver falhar.
- [ ] Implementar; rodar e ver passar; tirar prints (menu, trilha, córrego, acampamento, cume) em viewport de tablet deitado e em pé, e olhar cada um.
- [ ] Commit.

### Task 6: Dois tablets

**Files:** Create `js/net.js`, `vendor/peerjs.min.js`; Modify `js/main.js`, `index.html`, `tests/e2e.mjs`

**Consumes:** Task 4, Task 5.
**Produces:** `createNet({onOpen, onMessage, onClose, onError})` → `{host(code), join(code), send(obj), close()}`. Envio a 15 Hz; o outro boneco é suavizado por interpolação. Dono da sala = pai, envia pug e relógio; convidado = filho. Queda de conexão: faixa "desconectou", pug vira local, jogo segue. Sala não encontrada em 10 s: mensagem e volta ao menu.

- [ ] Teste e2e de duas páginas com um transporte falso em memória (`?fakenet=1` usa `BroadcastChannel` no lugar do PeerJS): A cria, B entra com o código; B vê o boneco de A andar; fechar A faz B mostrar "desconectou" e continuar jogável. Falhar, implementar, passar.
- [ ] Tentar o PeerJS real daqui em duas páginas; registrar honestamente se a rede do ambiente permitiu.
- [ ] Commit.

### Task 7: Publicar

- [ ] `README.md` com o link e como jogar; `.nojekyll`.
- [ ] `npm test` e `node tests/e2e.mjs` verdes; merge em `main`, push.
- [ ] Tornar o repositório público e ligar o GitHub Pages (branch `main`, raiz); se o acesso não permitir, passar ao dono os dois cliques.
- [ ] Abrir o link publicado e confirmar que carrega.
