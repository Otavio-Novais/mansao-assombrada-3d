# Relatório — Entrega 03: Câmeras, Projeção e Iluminação

Nov 2, 2026 · @Otávio Augusto Correia Novais

- Dante Tsubono – 163667
- Otávio Novais – 163962
- Nicole Yumoto – 156254

Projeto em **Three.js r186 (WebGL)**. A cena da entrega anterior (Zelador, 4 fantasmas e o salão vitoriano) foi mantida. Esta entrega acrescenta controle da projeção e de cada fonte de luz durante a execução.

## Evolução em relação à entrega anterior

| Tema | Entrega anterior | Agora |
| --- | --- | --- |
| Câmeras | 3 modos | 4 modos, com o novo **Demo perspectiva** |
| Projeção | perspectiva fixa, FOV 60° | perspectiva ↔ ortográfica (**P**), FOV de 20° a 110° (**+ / −**) |
| Matriz de projeção | usada pelo Three.js sem aparecer | comentada no código, calculada à mão e mostrada ao vivo (**M**) |
| Luzes | 5 grupos sempre acesos | cada grupo liga/desliga (**1–5**) ou fica isolado (**Shift + nº**) |
| HUD | câmera, posição e FPS | + painel de luzes, tipo de projeção e painel da matriz |

## Câmeras

**4 configurações, alternadas com a tecla C.** Todas usam a mesma `PerspectiveCamera`; o que muda é posição, orientação e quem controla a câmera (função `definirModo()` em `js/main.js`).

| Modo | Ponto de vista | Para que serve |
| --- | --- | --- |
| 3ª pessoa | atrás e acima do ombro do Zelador, segue o personagem | jogar |
| Vista do topo | 21 m acima do centro, olhando para baixo | ver a planta do salão |
| Livre (órbita) | girada e aproximada com o mouse (`OrbitControls`) | inspecionar a cena |
| Demo perspectiva | canto Sudoeste, baixa, pela diagonal do salão | comparar objetos próximos e distantes |

## Projeção perspectiva

**A cena usa `PerspectiveCamera` com FOV 60°, near 0,1 m e far 100 m.** Na perspectiva, a mesma coluna de 5 m aparece **4,6× maior** quando está perto; na ortográfica, as duas têm o mesmo tamanho.

**Onde a matriz está no código** (`js/main.js`, bloco "ONDE A MATRIZ DE PROJEÇÃO É DEFINIDA E APLICADA"):

1. **Definida:** `new THREE.PerspectiveCamera(60, aspect, 0.1, 100)` chama `updateProjectionMatrix()`, que monta a matriz 4×4 em `camera.projectionMatrix`.
2. **Recalculada:** `updateProjectionMatrix()` de novo ao redimensionar a janela, ao mudar o FOV (+ / −) e ao trocar a projeção (P).
3. **Aplicada:** `renderer.render(scene, camAtiva)` envia a matriz como o uniform `projectionMatrix` para cada shader, onde `gl_Position = projectionMatrix · modelViewMatrix · posição`. A GPU então divide por w, que na perspectiva é a distância até a câmera: quanto mais longe, menor o objeto.

Para mostrar que entendemos a matriz, ela também é montada à mão em `matrizPerspectiva()`, com f = 1 / tan(fov/2). O painel da tecla **M** compara as duas; a diferença máxima é de 1e-16.

```latex
P = \begin{bmatrix} \dfrac{f}{\text{aspect}} & 0 & 0 & 0 \\ 0 & f & 0 & 0 \\ 0 & 0 & \dfrac{\text{far}+\text{near}}{\text{near}-\text{far}} & \dfrac{2\,\text{far}\,\text{near}}{\text{near}-\text{far}} \\ 0 & 0 & -1 & 0 \end{bmatrix}
```

**Efeito medido** no modo Demo perspectiva, com duas colunas iguais (fuste de 5 m):

| Coluna | Distância | Perspectiva (FOV 60°) | Ortográfica |
| --- | --- | --- | --- |
| próxima | 4,7 m | 662 px | 346 px |
| distante | 21,6 m | 145 px | 346 px |

&#91;image: Perspectiva: a coluna próxima domina a tela e a distante fica pequena\]

&#91;image: Ortográfica: as duas colunas têm a mesma altura na tela\]

## Fontes de luz

**5 grupos de luz, 15 fontes no total, cada grupo controlado por uma tecla.** Desligar uma fonte põe a intensidade em 0 e apaga as chamas das velas correspondentes. Assim o número de luzes não muda e nenhum shader precisa ser recompilado.

| Tecla | Fonte | Tipo Three.js | Papel no ambiente |
| --- | --- | --- | --- |
| 1 | Ambiente | `AmbientLight` violeta, 0,55 | revela silhuetas na penumbra; sem ela as sombras ficam pretas |
| 2 | Lustre | `PointLight` laranja com sombra | luz principal do salão, ilumina piso e tapete |
| 3 | Arandelas (8) | `PointLight` laranja, alcance 9 m | ilumina os quadros e as paredes, com chama tremulando |
| 4 | Lanterna | `SpotLight` 28°, 7,5 m, com sombra | presa ao aspirador: a mira do jogador |
| 5 | Fantasmas (4) | `PointLight` na cor de cada um | brilho espectral nas paredes próximas |

**Shift + número** deixa só aquela fonte acesa, e **0** acende todas. As capturas abaixo usam a mesma câmera:

&#91;image: Todas as luzes acesas\]

&#91;image: Só o lustre: luz quente no centro, paredes escuras\]

&#91;image: Só as arandelas: brilho localizado nas paredes e quadros\]

&#91;image: Só o brilho dos fantasmas: halos verde e azul nas paredes\]

## Como executar e roteiro da demonstração

Na pasta do projeto, rode `python -m http.server 8000` e abra `http://localhost:8000`. É preciso internet, porque o Three.js vem por CDN. As 15 capturas desta entrega estão em `capturas/entrega03/`.

Roteiro de cerca de 2 minutos para o vídeo:

1. **Câmeras:** apertar **C** três vezes para passar por 3ª pessoa, topo, livre e demo.
2. **Perspectiva:** no modo Demo, apertar **M** para abrir a matriz e depois **P** duas vezes; mostrar as alturas das colunas mudando de 662/145 px para 346/346 px.
3. **FOV:** apertar **+** e **−** e mostrar a matriz mudando ao vivo.
4. **Luzes:** voltar ao modo Livre e desligar as fontes uma a uma (**1** a **5**). Depois isolar cada uma com **Shift + nº** e terminar com **0**.
