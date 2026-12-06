# Mansão Assombrada 3D

Jogo 3D para navegador desenvolvido para a disciplina de **Computação Gráfica** (2026-2), com **Three.js r186 (WebGL)**.

### 🎮 [Jogar online](https://otavio-novais.github.io/mansao-assombrada-3d/)

Roda direto no navegador (Chrome, Edge ou Firefox, com aceleração gráfica ativada), sem instalar nada.

**Equipe**

- Dante Tsubono — 163667
- Otávio Novais — 163962
- Nicole Yumoto — 156254

## Conceito

Releitura simplificada inspirada na franquia *Luigi's Mansion*. O jogador controla um **zelador noturno** equipado com uma lanterna e um aspirador de ectoplasma. Os fantasmas saem de **quadros amaldiçoados** — no **Desafio rápido**, 4 quadros (Norte, Leste, Sul e Oeste) no salão vitoriano, seguidos pelo **Fantasma Chefe** no centro; na **Noite**, uma jornada sala por sala por 3 alas até o Salão de baile do Chefe.

O objetivo é **iluminar (atordoar) e aspirar** os fantasmas e derrotar o Chefe — antes que o cronômetro de 60 s chegue a zero (Desafio rápido) ou gerenciando a bateria da lanterna e a vida ao longo das salas (Noite).

| Pilar | Decisão |
|---|---|
| Ambiente | Salas vitorianas geradas por configuração (`criarSala`) com iluminação dinâmica (salão 20 × 20 × 6 m no Desafio rápido; 10 salas em 3 alas + Salão de baile na Noite) |
| Inimigos | Uma classe composta (`Fantasma`) em pool reutilizável com 4 comportamentos distintos (Caçador, Tímido, Sombra e Blindado) + Chefe em escala 2×, dobro de HP e 3 fases |
| Interação | Captura, cabo de guerra e dano por distância euclidiana e produto escalar, sem motor de física |

## Como executar

O projeto usa [Vite](https://vite.dev) e o Three.js r186 instalado pelo npm (`three@0.186.1`). Com o Node.js instalado, na raiz do repositório:

```bash
npm install        # uma vez
npm run dev        # servidor de desenvolvimento: abre em http://localhost:5173
npm test           # testes das regras puras (js/regras.js)
npm run build      # gera a pasta estática dist/ (itch.io, GitHub Pages)
npm run preview    # serve a pasta dist/ para conferir o build
```

A pasta `dist/` usa caminhos relativos e pode ser publicada em qualquer subdiretório.

## Controles

**Jogo**

| Tecla | Ação |
|---|---|
| Enter | no menu, inicia o Treino até ser concluído uma vez e, depois disso, o Desafio rápido; na pausa, continua (também por clique); na tela de fim, joga de novo (trava de 0,8 s contra reinício acidental); no menu, os botões escolhem o modo (Treino, Noite, Desafio rápido, Sandbox) |
| W A S D / setas | mover o zelador (com colisão nas paredes e móveis) |
| Mouse / Q E | girar o zelador (mira da lanterna); o clique trava o cursor (Pointer Lock) |
| Clique / Espaço (segurar) | aspirador: suga o fantasma atordoado que estiver no cone da lanterna |
| Shift | esquiva rápida (invulnerável por 0,22 s; recarga de 1,2 s) |
| L | liga/desliga a lanterna (na Noite, acesa gasta bateria) |
| Esc | pausa / continuar |
| C | abre/fecha o **mapa** (vista do topo com o jogo parado); na camada DEV, alterna as 3 câmeras (ver abaixo) |
| B | **modo Sandbox** (do menu, da pausa ou do fim; exige confirmação em 2× na pausa da Noite): sem cronômetro, sem perder vida e sem fim de jogo; fantasmas capturados voltam aos quadros |
| Backspace | volta à tela anterior ou ao menu (na pausa da Noite exige confirmação em 2×) |
| N | liga/desliga o som |

**Controle (Xbox / PlayStation, Gamepad API):** analógico esquerdo move, direito gira, gatilho direito aspira, A esquiva, Y liga/desliga a lanterna, Start pausa, Select abre/fecha o mapa. Nas telas: direcional escolhe o botão, A confirma, B volta. O jogo inteiro é jogável só com o controle.

**Opções (menu e pausa):** volume de **Música / Ambiente** e de **Efeitos**; **Reduzir piscadas** (padrão ligado: ao levar dano o zelador ganha um contorno fixo semitransparente em vez de piscar 8 vezes por segundo, e a vinheta vermelha vai a no máximo 50 %); **Modo assistido** (cone da lanterna de 28° para 34° — a SpotLight e o teste de captura juntos —, +20 s e metade do dano); **Qualidade** (Baixa, Média e Alta); e a tela **Controles**, que troca a tecla de cada ação de jogo (mover, girar, aspirar, esquiva e lanterna) e guarda no navegador. As teclas técnicas abaixo são fixas.

**Acessibilidade de cor:** cada tipo de fantasma tem uma forma própria — círculo (Caçador), triângulo (Tímido), losango (Sombra), quadrado (Blindado) e estrela (Chefe) — num ícone sobre a cabeça, na lista de fantasmas do HUD e nas setas de borda da tela.

**Camada desenvolvedor:** `MODO_DEV` em `js/regras.js` vem `false` por padrão na branch `produto`, mantendo o jogo limpo e protegendo contra teclas técnicas acidentais. A tecla **`` ` ``** (`Backquote`, à esquerda do `1` no teclado ABNT2) liga e desliga a camada DEV a qualquer momento (ou use `?dev=1` na URL para já iniciar ligada; `?dev=0` desabilita completamente). Com a camada DEV desligada, as teclas técnicas (P, O, M, 1–5, H, U, R, X, I, Tab, J, F) ficam inativas e **C** abre o **mapa** (vista do topo com o jogo parado). Com ela ligada, aparece o selo **DEV**, o painel unificado com 5 abas (**Fantasmas**, **Luzes**, **Câmera**, **Texturas**, **Matrizes**, alternadas por **Tab**), os rótulos no mundo e o desenho do cone/alcance no chão (com **H**) e a faixa de atalhos no rodapé.

**Inspeção técnica (entregas anteriores, só na camada desenvolvedor)**

| Tecla | Ação |
|---|---|
| `` ` `` (`Backquote`) | liga/desliga a camada desenvolvedor (exceto com `?dev=0`) |
| Tab | alterna entre as 5 abas do painel DEV (**Fantasmas**, **Luzes**, **Câmera**, **Texturas**, **Matrizes**) |
| C | alterna câmera: 3ª pessoa → vista do topo → livre (órbita). Nas câmeras topo e livre os controles passam a ser relativos à **tela** (W para o alto, D para a direita) e o zelador mira no cursor (anel verde no chão; Q/E giram manualmente até o mouse mexer de novo); na livre, botão direito gira a câmera e roda = zoom |
| P | alterna o FOV da câmera: 60° / 100° / 30° |
| O | alterna a projeção entre perspectiva e ortográfica (mesmo tamanho no ponto para onde a câmera olha) |
| M | abre/alterna a aba **Matrizes** do painel DEV: a matriz do Three.js, a calculada à mão em `js/projecao.js`, a maior diferença entre elas e a altura na tela de duas colunas |
| 1 – 5 | liga/desliga cada grupo de luz (ver [Iluminação](#iluminação)) |
| H | grade de 1 m, eixos globais e locais (X vermelho = Leste, Y verde = Norte, Z azul = altura), colisores da sala atual, cone/alcance/coleira no chão e rótulos no mundo (a tabela de posição/direção/escala fica na aba **Câmera**) |
| U | grade UV: mostra as coordenadas de textura de todas as superfícies |
| R | liga/desliga os mapas de relevo (bump map) |
| X | baixa um `.zip` com os PNGs das texturas usadas e os layouts UV |
| I | oculta/mostra os painéis técnicos (bom para gravar o vídeo) |
| J / F | (no Sandbox) chama o Fantasma Chefe / congela o movimento dos fantasmas |

## Técnicas de Computação Gráfica

### Modelagem hierárquica

Personagens montados como hierarquias de `THREE.Group` com primitivas (`Cylinder`, `Sphere`, `Box`, `Torus`, `Lathe`, `Tube`) e animações locais independentes.

- **Zelador** (`js/Zelador.js`): pernas articuladas com botas, torso com macacão, cinto e molho de chaves que balança, cabeça com olhos, sobrancelhas móveis e bigode, boné, e o aspirador nas costas (tanque com núcleo de ectoplasma pulsante, manômetro, escapamentos, mangueira em `TubeGeometry` e bocal com turbina giratória e lanterna acoplada).
- **Fantasma** (`js/Fantasma.js`): corpo em dupla camada (casca translúcida em `LatheGeometry` + núcleo brilhante), cauda de 10 pontas em onda senoidal, orbes orbitantes, rosto reativo e braços articulados com algemas e correntes. O **Chefe** é a mesma classe com `scale.set(2, 2, 2)` e cor vermelha.

### Câmeras e projeção perspectiva

`THREE.PerspectiveCamera` (FOV 60°, near 0,1, far 100). Três modos, alternados com **C** (na camada DEV; fora dela, **C** abre o mapa em vista do topo com o jogo parado):

- **3ª pessoa** — atrás e acima do ombro do zelador, seguindo-o com interpolação suave (`lerp`).
- **Vista do topo** — 21 m acima, olhando para o centro do salão.
- **Livre** — órbita (`OrbitControls`) para inspecionar a cena.

A matriz de projeção é definida no construtor, recalculada por `updateProjectionMatrix()` (redimensionamento e troca de FOV com **P**) e aplicada em `renderer.render(scene, camera)`.

**Mira pelo mouse (3ª pessoa):** o ponteiro é travado com `requestPointerLock({ unadjustedMovement: true })` (movimento cru, sem a aceleração do sistema; se o navegador recusar, trava sem a opção). Alguns navegadores entregam, de vez em quando, um `movementX` de centenas de pixels num único evento — sobretudo logo depois de travar; `giroDoMouse()` em `js/regras.js` ignora eventos acima de `SALTO_MOUSE` (250 px), e o primeiro movimento depois de travar é descartado. A câmera de 3ª pessoa fica sempre dentro dos limites da sala atual e sobe suavemente ao encostar nas paredes para manter o zelador visível.

Na **vista do topo** e na **câmera livre** a mira deixa de ser feita pelo giro do mouse: o cursor é convertido em coordenadas normalizadas (NDC), um `Raycaster` lança um raio da câmera por esse ponto e a interseção com o plano `y = 1,14 m` (altura do bocal) define o alvo; o zelador gira com `yaw = atan2(Δx, Δz)`. O movimento passa a ser relativo à câmera: a direção de visão projetada no chão é a "frente" e `frente × cima` é a "direita". Na câmera livre o centro da órbita acompanha o zelador.

### Interface e fontes

Logo e títulos em **Creepster**; placar, mensagens e botões em **Luckiest Guy** (reserva: **Bangers**), armazenadas localmente em [`public/fonts/`](public/fonts/) (licença SIL OFL, funcionando totalmente offline). O logo do menu é texto; para usar uma imagem própria, defina `LOGO_PNG` em [`js/Hud.js`](js/Hud.js).

### Iluminação

| Tecla | Luz | Tipo | Papel |
|---|---|---|---|
| 1 | Ambiente | `AmbientLight` violeta | visibilidade mínima das silhuetas |
| 2 | Lustre | `PointLight` âmbar, com sombra | iluminação principal |
| 3 | Arandelas (8) | `PointLight` laranja com cintilação | velas nas paredes |
| 4 | Lanterna | `SpotLight` com sombra | cone de luz do zelador; muda de tom ao aspirar |
| 5 | Fantasmas (4 + Chefe) | `PointLight` colorida | brilho de cada fantasma |

Sombras com `PCFShadowMap` (no r186 o PCF já é filtrado), tone mapping ACES e neblina exponencial.

### Texturas e mapeamento UV

Nenhuma imagem externa é carregada: todas as texturas são geradas em tempo de execução com Canvas 2D (`THREE.CanvasTexture`, em `js/texturas.js`), com sementes fixas. As mesmas imagens estão salvas em [`texturas/`](texturas/) (também exportáveis pela tecla **X**).

- **Cenário:** piso de tábuas envelhecidas, papel de parede vitoriano, lambril, teto, tapete, molduras douradas, placas, relógio, teias e os quatro quadros. Em cada superfície, o `repeat` é calculado pelas dimensões reais, para manter a proporção da imagem.
- **Personagens:** o Zelador usa jeans, flanela xadrez e couro; os Fantasmas usam ectoplasma (uma imagem em tons de cinza multiplicada pela cor de cada um e usada também como `emissiveMap`).
- **Itens e cenário interativo:** lençol de linho cru com mapa de relevo (`lencol`), brilho interno de gema lapidada (`gema`) e moeda cunhada com relevo e borda serrilhada (`moeda` e `moeda_serrilha`).
- **UV em metros:** `uvEmMetros()` reescala as UVs de cilindros, cones, esferas, caixas e tornos para que 1 unidade de UV = 1 m de superfície. Assim, a trama tem o mesmo tamanho em todas as peças, sem esticar.
- **Relevo:** `mapaRelevo()` gera um bump map a partir da luminância de cada textura (juntas, frisos, vincos), que reage à lanterna e às velas sem adicionar vértices.
- **Inspeção:** a tecla **U** troca as texturas por uma grade UV rotulada (células quadradas = sem distorção), e `js/inspecaoTexturas.js` desenha os layouts UV das malhas.

| Parede | Quadro |
|---|---|
| Norte | I. O Conde Sombrio |
| Leste | II. Floresta da Lua Cheia |
| Sul | III. Memento Mori |
| Oeste | IV. Castelo da Tempestade |

## Jogabilidade

Implementada em [`js/Jogo.js`](js/Jogo.js) (estados e regras) e [`js/regras.js`](js/regras.js) (constantes e cálculo vetorial do cone da lanterna). Detalhes e mapeamento dos requisitos em [Entrega 05](entregas/entrega5.md).

**Dois modos.** O **Desafio rápido** é a partida de 60 s no salão descrita abaixo. A **Noite** ([`js/noites.js`](js/noites.js)) é sala por sala: três alas com três salas cada (Biblioteca, Galeria e Quartos) e, por fim, o salão de baile do Chefe. Cada sala tem de 2 a 4 quadros, cada um com um fantasma; quando todos são capturados, a porta de saída se abre (as folhas giram e o vão se ilumina) e, ao chegar nela, a tela escurece, a sala seguinte é montada e o zelador entra pela porta do outro lado. Na Noite não há cronômetro (o lugar dele no HUD mostra a sala); vence-se capturando o Chefe e perde-se se a vida acabar. O recorde da Noite é guardado à parte, e a nota não leva o tempo em conta.

**Uma sala por vez:** `criarSala(config, luzes)` ([`js/Sala.js`](js/Sala.js)) monta piso, teto, paredes, quadros, arandelas, portas, mobília (catálogo `MOVEIS`) e lustre a partir de uma configuração; `SALAO` é o salão de sempre. As **luzes são um pool fixo** (`criarLuzes`: ambiente, lustre com sombra e 8 arandelas) criado uma vez: ao ativar uma sala, as luzes passam (são reparentadas) para as luminárias dela e as que sobram ficam com intensidade zero, então o número de luzes da cena nunca muda. Os **4 fantasmas também são um pool**: a cada sala recebem o tipo e o quadro (`Fantasma.definirTipo`); os que sobram ficam fora de jogo, com a luz em zero. Ao sair de uma sala da Noite, `dispose()` libera as geometrias, materiais e texturas dela; o salão nunca é descartado (só escondido), por isso as teclas de inspeção da apresentação continuam apontando para ele.

**Bateria da lanterna (Noite):** no lugar do cronômetro, a lanterna gasta **4 de carga por segundo** acesa (de 100). **L** (ou **Y** no controle; remapeável em Controles) liga e desliga a lanterna em qualquer modo — desligada, ela não atordoa. Cada gema recarrega **+15**, e cada sala tem uma **tomada** vitoriana luminosa na parede da entrada (com símbolo de raio, halo pulsante e zona no chão): parado em frente a ela, o zelador recarrega 20 por segundo e o indicador fica verde. Sem bateria, a lanterna fica **fraca**: 30 % da intensidade e cone de **18°**, na luz e no teste de captura ao mesmo tempo (`Jogo#aplicarCone` continua sendo o único lugar que muda o cone). A carga aparece no **anel de contas do bocal** (verde, amarelo, vermelho) e na barra BATERIA do HUD.

**Cenário interativo:**

- **Lençóis e cortinas aspiráveis:** com a lanterna acesa sobre um móvel coberto ou uma cortina, segurar o aspirador por **1 s** (sem fantasma no bocal) arranca o pano — o lençol revela a poltrona, a cortina revela a janela ao luar. O lençol é uma grade dobrada sobre a silhueta da poltrona (`geometriaLencol` em `js/Sala.js`): dentro do contorno ela segue assento, braços e encosto; fora dele, a distância até o contorno vira descida até o chão, com dobras que crescem na barra. A textura de linho (`texturaLencol`) é Canvas 2D, e cores por vértice escurecem a barra (poeira). A poltrona fica invisível até o pano sair, para nada atravessar o tecido. Pode cair uma **gema** (35 %) ou, na Noite, uma **moeda** (50 %), usada na Oficina — ela salta do pano num arco de 1,4 m de altura (visível por cima do zelador) e pousa a 1 m do móvel, do lado dele; só pode ser coletada depois de pousar. A moeda é um cilindro com faces cunhadas (`texturaMoeda`: aro perolado, fantasminha e estrelas, com relevo) e borda serrilhada (`texturaSerrilha`), em materiais compartilhados por todas as moedas; ela gira e pulsa pelo `emissive`, sem luz nova.
- **Fantasmas apagam velas:** um fantasma a menos de 1,5 m (no plano) de uma arandela a apaga. O **interruptor** ao lado da porta de entrada (e da porta do salão) religa o lustre e as arandelas — menos nas fases B e C do Chefe, que cortou a energia.
- **Escuro:** sem o lustre aceso e sem arandela acesa (pela regra do jogo, independente do orçamento de renderização) a 5 m, o fantasma persegue **25 % mais rápido**. Esse bônus se aplica intencionalmente também ao **Chefe** nas fases B e C, quando ele apaga o lustre.

**Partida:** cada quadro brilha e libera seu fantasma (Norte em 1 s, Leste em 3,5 s, Sul em 6 s, Oeste em 8,5 s). Os fantasmas perseguem o zelador e descem até a altura dele ao se aproximar. Depois da 4ª captura, o **Fantasma Chefe** sobe do tapete central.

**Captura vetorial**, calculada no plano XZ a cada quadro:

- distância zelador → fantasma: `0,8 m ≤ d ≤ 7,5 m`;
- ângulo: `F · D = cos θ ≥ cos 28°`, com `F` a direção frontal do zelador e `D` a direção ao fantasma (ambos unitários);
- 0,25 s dentro do cone **atordoa** o fantasma (rosto assustado, estrelas, corpo piscando); ele fica atordoado por mais 1,2 s depois de sair da luz e não se move nem causa dano;
- com o aspirador ligado começa um **cabo de guerra**: o fantasma puxa numa direção que muda a cada 0,8–1,5 s (sempre pelo menos 60° da anterior), e uma **seta no chão**, à frente dos pés do zelador, aponta o contrário: para onde o jogador deve **dirigi-lo**. O fantasma não arrasta o zelador — ele só se move pelo jogador, e devagar: segurando um fantasma anda a **30 %** da velocidade (`FATOR_VEL_ASPIRANDO`), para seguir a seta sem perder o fantasma do cone; com o aspirador ligado e sem fantasma, a **75 %** (`FATOR_VEL_ASPIRADOR`). A passada da animação acompanha a lentidão. Com `a = direção · (−puxão)`:
  - `a > 0,5` (andando **para onde a seta aponta**): o HP cai 60 %/s, a seta fica verde e as partículas engrossam;
  - parado ou de lado: o HP cai 25 %/s (≈ 4 s num fantasma comum; o Chefe tem 200 %);
  - `a < −0,2` (andando no sentido oposto ao da seta, a favor do fantasma): ele **recupera** 15 %/s;
  - nos 0,3 s logo depois de cada troca (tempo de reação), andar a favor ainda não conta como erro;
  - uma **coleira** mantém o fantasma aspirado dentro do alcance (`[1,1 m, 7,0 m]`) para que seguir a seta não interrompa a sucção; apenas um fantasma por vez entra no cabo de guerra;
  - capturar sem nenhum erro **e** puxando certo em pelo menos **50 %** do tempo de sucção (`FRACAO_PERFEITA`) é uma **captura perfeita** (+50 pontos);
- sem estar atordoado, o fantasma recupera 8 %/s de HP.

**Quatro tipos de fantasma** (`TIPOS` em `js/regras.js`; cada quadro solta um de cada):

| Tipo | Quadro | Cor e ícone | Comportamento |
|---|---|---|---|
| Caçador | Norte | verde, círculo | persegue e ataca |
| Tímido | Leste | azul, triângulo | **foge da luz** (afasta-se a 1,3 × a velocidade normal quando está no cone sem estar atordoado) e leva 0,5 s para atordoar: encurrale-o num canto |
| Sombra | Sul | roxo, losango | fora do cone fica com **8 % da opacidade** (luz e ícone também); só o sussurro e um fio de partículas, a menos de 6 m, o denunciam |
| Blindado | Oeste | laranja, quadrado | escudo brilhante na frente; vira-se devagar para o zelador (0,9 rad/s). A luz **pelas costas** (`frente do fantasma · frente do zelador > 0,3`) atordoa normalmente; **de frente**, ela esquenta o escudo (que clareia, brilha e treme) e, depois de **2 s**, o escudo **cai por 4 s** — nesse tempo ele atordoa de qualquer lado. Aspirar depois de atordoado não exige as costas |

**Chefe em três fases** (pelo HP, de 2,0): **A** como antes; abaixo de **1,4** começa a **B** — ele apaga o lustre e as arandelas passam a piscar devagar (2,5 Hz, ou 1 Hz com "Reduzir piscadas"); abaixo de **0,7** começa a **C** — ele mergulha num quadro e sai por outro, sorteado, a cada 4–6 s (o quadro de saída brilha 1 s antes). Cada troca de fase traz um rugido, tremor de câmera e 1,5 s em que ele não pode ser atordoado nem aspirado; a regeneração não o devolve à fase anterior. As luzes voltam quando ele é capturado ou a partida acaba.

**Nota (S a D)** na tela de vitória, em destaque acima do placar (`NOTAS` e `notaFinal()` em `js/regras.js`): até 40 pontos pelo tempo restante (25 s ou mais valem tudo; os 20 s extras do modo assistido não contam no placar nem na nota), até 30 pela vida perdida (curas não descontam) e até 30 pela fração de capturas perfeitas. S ≥ 90, A ≥ 75, B ≥ 55, C ≥ 35, D abaixo disso. Na Noite não há cronômetro: vida (orçamento de `4 × VIDA_MAX` para as 3 alas + salão de baile) e perfeitas são reescaladas para somar 100 (≈ 50 cada). Em caso de derrota na Noite, o jogador pode **recomeçar a ala** atual (sem registrar recorde) ou recomeçar a noite toda.

**Oficina (melhorias):** as moedas achadas sob lençóis e cortinas na Noite ficam guardadas no navegador (`localStorage` `mansao_progresso`) assim que são coletadas. Na **Oficina** (menu, ou o botão na tela de fim da Noite) elas compram três melhorias de 3 níveis, que valem na Noite (`MELHORIAS` e `efeitosMelhorias()` em `js/regras.js`), exibindo o impacto direto em segundos e graus:

| Melhoria | Por nível | Preços (moedas) |
|---|---|---|
| Sucção | +15 % na taxa de sucção (`1,7 s → 1,4 s → 1,3 s → 1,1 s`) | 2 · 5 · 8 |
| Bateria | +20 de carga máxima (`25 s → 30 s → 35 s → 40 s` de luz) | 2 · 5 · 8 |
| Cone | +2° no cone (luz e captura juntos, por `#aplicarCone`), até 34° | 3 · 6 · 9 |

O Desafio rápido de 60 s continua sem melhorias, para o recorde ser comparável.

**Treino (tutorial jogável):** opção do menu, destacada e acionada pelo **Enter** até ser concluída uma vez (fica gravada em `localStorage.mansao_tutorial`). Seis passos, cada um com uma frase curta, que só avançam quando a ação é feita: andar 3 m, mirar num fantasma manso (parado e sem dano), atordoá-lo, capturá-lo, andar na direção da seta no chão até ela ficar verde e desviar de uma investida lenta do Chefe. Sem cronômetro e sem perder vida.

**Vida no aspirador:** o ponteiro do manômetro do aspirador mostra a vida (faixa verde = cheia, vermelha = vazia) e o núcleo de ectoplasma fica verde acima de 50 %, amarelo até 25 % e vermelho abaixo — os mesmos limites da barra de vida do HUD, que ficou menor.

**Vida do zelador:** 100 HP; um fantasma não atordoado que encosta nele (`d < 0,8 m`, Chefe `1,3 m`) tira 20 HP (Chefe 30), empurra o zelador e recua. Depois do dano há 1,2 s de invulnerabilidade (contorno fixo semitransparente com *Reduzir piscadas* ligado, ou piscada se desligado).

**Ameaça e feedback de combate:** cada fantasma que caça (ou o Chefe numa investida) **sussurra** num laço de áudio posicional (Web Audio `PannerNode` com modelo `HRTF`, ouvinte preso à câmera), e um fantasma a menos de 6 m que esteja fora do campo de visão ganha uma **seta na borda da tela** na cor e com o ícone de forma dele. O fantasma em foco no cone da lanterna recebe **cantoneiras e barra de HP** projetadas sobre ele no mundo, e os primeiros encontros exibem dicas contextuais na faixa inferior. Ao levar dano, o jogo congela por 3 quadros (pausa de impacto) antes do empurrão e exibe uma **vinheta direcional** apontando de onde veio o golpe.

**Chefe:** mais rápido e com investidas: treme por 0,9 s (a lanterna cancela a investida nesse momento) e avança a 6,5 m/s em linha reta, sem poder ser atordoado — é preciso **desviar** (Shift).

**Coleta:** cada fantasma capturado deixa cair uma **gema** da sua cor; passar por ela dá +50 pontos e +15 HP. Gemas e moedas sempre pousam num ponto alcançável: o pouso passa por `sala.colidir`, que o leva para dentro da sala e para fora de paredes e móveis (com 0,3 m de folga, `RAIO_PREMIO`); se precisou ser desviada, a gema dá um pulinho até lá. A gema é lapidada — `LatheGeometry` de 8 lados com pavilhão, cintura, coroa e mesa, em `MeshPhysicalMaterial` com `flatShading` e verniz (`clearcoat`), para cada faceta refletir a luz de um jeito; o brilho interno vem de `texturaGema()` (Canvas 2D em tons de cinza: escura na ponta, clara na mesa, com riscos e cintilações), usada como `map` e `emissiveMap` para não chapar a cor.

**Pontuação:** +100 por fantasma, +300 pelo Chefe, +50 por captura perfeita, +50 por gema e, no Desafio rápido, bônus de `segundos restantes × 10` na vitória (omitido na Noite). O placar fica no topo da tela; os recordes do Desafio rápido e da Noite são guardados separadamente no navegador.

**Fim de jogo:** no **Desafio rápido**, vitória ao capturar os 4 fantasmas e o Chefe dentro dos 60 s e derrota se o tempo ou a vida acabar; na **Noite**, vitória ao capturar o Chefe no Salão de baile e derrota se a vida acabar (com opção de **Recomeçar a ala** sem registrar recorde ou recomeçar a noite). A tela final mostra a nota (na vitória) e o placar detalhado; **Enter** reinicia após a trava de 0,8 s contra cliques/teclas acidentais.

**Desempenho:** a cada 0,5 s só as **4 arandelas mais próximas** do zelador ficam com a luz acesa (as outras têm a intensidade levada a zero aos poucos; nenhuma luz sai da cena, o que recompilaria os shaders) e a luz de um fantasma fica em zero enquanto ele está no quadro ou contido. Em **Opções → Qualidade**: Baixa (sem sombras, `pixelRatio` 1), Média (só a sombra da lanterna) e Alta (todas). Ao fim de cada partida, o console mostra a média e o mínimo de FPS.

**Áudio:** ambiente sombrio procedural (drone grave desafinado + vento filtrado controlado pelo volume de música), aspirador, sussurros posicionais HRTF, surgimento, atordoamento, captura, dano, gema, investida, tique-taque do cronômetro, cliques distintos para lanterna e interruptor, vitória e derrota — tudo sintetizado com a Web Audio API ([`js/Som.js`](js/Som.js)), sem arquivos externos.

## Estrutura

```
index.html          HUD (o Three.js vem do npm; ver package.json e vite.config.js)
tests/              testes das regras puras (node --test)
js/main.js          renderizador, câmeras, projeção, entrada, laço principal
js/Jogo.js          jogabilidade: estados da partida, comportamento dos fantasmas, captura, dano, gemas, pontuação, vitória/derrota
js/coordenadas.js   conversão Three.js (Y para cima) ⇄ mapa (X Leste, Y Norte, Z altura)
js/projecao.js      matrizes de projeção perspectiva e ortográfica calculadas à mão (aba Matrizes)
js/regras.js        constantes do jogo, teste do cone (produto escalar) e placar final (sem Three.js)
js/Particulas.js    partículas de ectoplasma do fantasma até o bocal (THREE.Points)
js/Entrada.js       teclado (atalhos remapeáveis) e controle (Gamepad API)
js/opcoes.js        opções do jogador guardadas no navegador
js/progresso.js     moedas e melhorias da Oficina guardadas no navegador
js/icones.js        formas dos ícones dos fantasmas (Canvas 2D e SVG)
js/Tutorial.js      passos do tutorial "Treino"
js/Hud.js           placar, cronômetro, vida, bateria, alvo no mundo, mensagens e telas de menu/pausa/opções/oficina/fim
js/Som.js           áudio ambiente procedural e efeitos sonoros sintetizados (Web Audio API)
js/Sala.js          salas montadas por configuração (SALAO = o salão): paredes, quadros, portas, mobília, lustre; pool fixo de luzes
js/noites.js        as salas da Noite (3 alas × 3 salas + a sala do Chefe)
js/Zelador.js       personagem principal
js/Fantasma.js      inimigo reutilizável (pool de 4, com o tipo trocado a cada sala, + Chefe)
js/texturas.js      texturas procedurais (Canvas 2D), UV em metros e mapas de relevo
js/inspecaoTexturas.js  grade UV, liga/desliga do relevo, layouts UV e exportação (.zip)
public/fonts/       fontes locais em WOFF2 (Creepster, Luckiest Guy e Bangers; uso offline)
texturas/           imagens usadas como textura (PNG exportado pela tecla X)
capturas/           capturas de tela por entrega (entrega2/: cena, câmeras e luzes; entrega4/: texturas, grade UV, relevo e layouts UV)
entregas/           relatórios de cada entrega
```

## Convenções espaciais

- 1 unidade = 1 metro; origem no centro do piso.
- **Sistema do mapa** (o que aparece na aba **Câmera** do painel DEV e nos eixos globais com **H**): **+X = Leste, +Y = Norte, +Z = altura**. A sala vai de −10 a +10 m em X e Y; o canto inferior esquerdo (sudoeste) é (−10, −10). Na vista superior, +X fica para a direita e +Y para cima. Direções em graus: 0° = Leste, 90° = Norte.
- **Sistema interno do Three.js** (usado no código): +X = Leste, +Y = cima, +Z = Sul (o tapete central tem uma rosa dos ventos alinhada aos eixos). Conversão em [`js/coordenadas.js`](js/coordenadas.js): `mapa = (x, −z, y)`. Os dois sistemas são destros: um é o outro girado −90° em torno de X.
- Personagens e móveis têm a origem no chão e a frente no +Z local; a orientação vem só de `rotation.y` (ou `lookAt`).
- Escalas de referência: zelador 1,86 m · porta 2,6 m · pé-direito 6 m · quadros 2,7 × 3,2 m · fantasma 1,3 m (Chefe 2,6 m).

## Entregas

- [Entrega 02 — Câmeras, perspectiva e iluminação](entregas/entrega2.md)
- [Entrega 03 — Câmeras, projeção e iluminação](entregas/entrega3.md)
- [Entrega 04 — Texturas e materiais](entregas/entrega4.md)
- [Entrega 05 — Jogabilidade, interação e pontuação](entregas/entrega5.md)
