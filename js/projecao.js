// ============================================================================
// projecao.js — matrizes de projeção escritas à mão (Otávio)
// O painel da tecla M compara cada função com a matriz que o Three.js calcula.
// Enquanto uma função devolver null, o painel mostra "falta implementar".
// ============================================================================
import * as THREE from 'three';

// Matriz de projeção PERSPECTIVA, a mesma do THREE.PerspectiveCamera.
//   fov:    campo de visão VERTICAL, em graus
//   aspect: largura / altura da tela
//   near, far: distâncias (positivas) dos planos de recorte
// Devolve um THREE.Matrix4.
export function matrizPerspectiva(fov, aspect, near, far) {
  // 1. converter o fov para radianos e calcular f = 1 / tan(fov / 2)
  // 2. montar a matriz com new THREE.Matrix4().set(...): 16 números, LINHA por linha
  //    (a 4ª linha é a que copia −z para w, e é ela que faz a divisão por w)
  // 3. devolver a matriz
  return null;   // apagar esta linha ao implementar
}

// Matriz de projeção ORTOGRÁFICA, a mesma do THREE.OrthographicCamera.
//   left, right, top, bottom: limites do volume de visão (em metros, no espaço da câmera)
//   near, far: distâncias dos planos de recorte
// Leva a caixa [left, right] × [bottom, top] × [−near, −far] para o cubo [−1, 1]³.
// Devolve um THREE.Matrix4.
export function matrizOrtografica(left, right, top, bottom, near, far) {
  // 1. para cada eixo, achar a escala e a translação que levam o intervalo
  //    para [−1, 1] (no z, lembre que a câmera olha para −z)
  // 2. montar com new THREE.Matrix4().set(...), linha por linha
  //    (aqui a 4ª linha é 0 0 0 1: não há divisão por w)
  // 3. devolver a matriz
  return null;   // apagar esta linha ao implementar
}

// Altura, em pixels, do segmento pBase → pTopo desenhado na tela.
//   pBase, pTopo: THREE.Vector3 no mundo (por exemplo, base e topo de uma coluna)
//   camera:       a câmera ativa (tem projectionMatrix e matrixWorldInverse)
//   alturaPx:     altura da tela em pixels
// Devolve um número.
export function alturaNaTela(pBase, pTopo, camera, alturaPx) {
  // 1. montar P · V: projectionMatrix × matrixWorldInverse
  // 2. levar cada ponto para o espaço de recorte com Vector4 (x, y, z, 1) e applyMatrix4
  // 3. dividir por w para chegar às coordenadas normalizadas (NDC, de −1 a 1)
  // 4. converter a diferença em y para pixels: a tela inteira (2 em NDC) vale alturaPx
  return null;   // apagar esta linha ao implementar
}
