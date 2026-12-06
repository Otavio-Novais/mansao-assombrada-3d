// ============================================================================
// main.js — Cena 3D: renderizador, câmeras, projeção perspectiva, luzes, entrada e laço principal
// ============================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { criarSala, criarLuzes, SALAO, ALTURA } from './Sala.js';
import { Zelador } from './Zelador.js';
import { Fantasma } from './Fantasma.js';
import { criarModoUV, criarAlternadorRelevo, layoutUV, imagensDaCena, baixarZip } from './inspecaoTexturas.js';
import { Jogo } from './Jogo.js';
import { paraMapa, doMapa, anguloNoMapa, pontoCardeal } from './coordenadas.js';
import { Hud } from './Hud.js';
import { Som } from './Som.js';
import { Entrada, NOMES_ACOES, nomeTecla } from './Entrada.js';
import { carregarOpcoes, salvarOpcoes } from './opcoes.js';
import { comprar } from './progresso.js';
import { REGRAS, cone, giroDoMouse } from './regras.js';
import { matrizPerspectiva, matrizOrtografica, alturaNaTela } from './projecao.js';

// ------------------------------------------------------- camada desenvolvedor
// `REGRAS.MODO_DEV` define o estado inicial (false na branch produto).
// `?dev=1` já abre ligada; `?dev=0` desabilita completamente.
// Quando permitida, a tecla Backquote (` / apóstrofo à esquerda do 1) liga e desliga a camada.
const paramDev = new URLSearchParams(location.search).get('dev');
const devPermitido = paramDev !== '0';
let camadaDev = paramDev === '1' ? true : paramDev === '0' ? false : REGRAS.MODO_DEV;
document.body.classList.toggle('dev-ativo', camadaDev);

// ------------------------------------------------------------- renderizador
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // no r186 o PCF já é filtrado (PCFSoftShadowMap foi removido)
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.35;
document.getElementById('app').appendChild(renderer.domElement);

// ------------------------------------------------------------------- cena
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05030a);
scene.fog = new THREE.FogExp2(0x0b0814, 0.022);

// Luzes: um pool fixo (ambiente, lustre e 8 arandelas) que cada sala reparenta para as suas
// luminárias. `sala` é o salão da Entrega 02, que nunca é descartado (a Noite monta as outras).
const luzes = criarLuzes();
scene.add(luzes.grupo);
const sala = criarSala(SALAO, luzes);
scene.add(sala.grupo);

// ------------------------------------------------------------- personagem
const zelador = new Zelador();
zelador.position.set(0, 0, 3);
zelador.rotation.y = Math.PI;          // começa olhando para o Norte (-Z)
scene.add(zelador);

// ------------------------------------------------------------- fantasmas
const fantasmas = SALAO.fantasmas.map((tipo) => {
  const f = new Fantasma({ tipo });
  scene.add(f);
  return f;
});

const chefe = new Fantasma({ cor: 0xff2a2a, nome: 'Fantasma Chefe', chefe: true, forma: 'estrela' });
chefe.position.set(0, 2.8, 0);
chefe.alturaBase = 2.8;
scene.add(chefe);

// ---------------------------------------------------------------- câmeras
const FOVS = [60, 100, 30];                 // normal, grande-angular, tele
let fovIdx = 0;
const camera = new THREE.PerspectiveCamera(FOVS[0], window.innerWidth / window.innerHeight, 0.1, 100);
function alternarFov() {
  fovIdx = (fovIdx + 1) % FOVS.length;
  camera.fov = FOVS[fovIdx];
  camera.updateProjectionMatrix();
  atualizarStatusCam();
}

const camOrto = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
let camAtiva = camera;
function alternarProjecao() {
  camAtiva = camAtiva === camera ? camOrto : camera;
  atualizarStatusCam();
}
const focoCam = new THREE.Vector3();
function sincronizarOrto() {
  camOrto.position.copy(camera.position);
  camOrto.quaternion.copy(camera.quaternion);
  if (modo === 'livre') focoCam.copy(orbit.target);
  else if (modo === 'topo') focoCam.set(0, 0, 0);
  else focoCam.copy(alvoCam);
  const meia = camera.position.distanceTo(focoCam) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  camOrto.top = meia;
  camOrto.bottom = -meia;
  camOrto.right = meia * camera.aspect;
  camOrto.left = -meia * camera.aspect;
  camOrto.updateProjectionMatrix();
  camOrto.updateMatrixWorld();
}
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.target.set(0, 1.5, 0);
orbit.enableDamping = true;
orbit.maxDistance = 40;
orbit.enabled = false;
orbit.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
orbit.enablePan = false;
const seguirOrbita = new THREE.Vector3();

const MODOS = ['terceira', 'topo', 'livre'];
const NOMES_MODO = { terceira: '3ª pessoa', topo: 'Vista do topo', livre: 'Livre (órbita)' };
let modo = 'terceira';
// Item 8: deslocada mais para o ombro direito para não esconder fantasmas que atacam de perto
const OFFSET_3P = new THREE.Vector3(-1.3, 2.2, -3.6);
const alvoCam = new THREE.Vector3();
const posDesejada = new THREE.Vector3();
const _antesCam = new THREE.Vector3();

function textoProjecao() {
  return camAtiva === camera ? `perspectiva ${camera.fov}°` : `ortográfica (FOV ${camera.fov}°)`;
}
function atualizarStatusCam() {
  const el = document.getElementById('dev-status-cam');
  if (el) el.textContent = `${NOMES_MODO[modo]} · ${textoProjecao()}`;
}

function definirModo(m) {
  modo = m;
  orbit.enabled = m === 'livre';
  camera.up.set(0, 1, 0);
  if (m === 'topo') { camera.up.set(0, 0, -1); camera.position.set(0, 21, 0); camera.lookAt(0, 0, 0); }
  if (m === 'livre') {
    const canto = doMapa(-9.6, -9.6, 5.2);
    camera.position.set(canto.x, canto.y, canto.z);
    orbit.target.set(zelador.position.x, 1.5, zelador.position.z);
    orbit.update();
  }
  if (m !== 'terceira' && document.pointerLockElement) { saindoDaTrava = true; document.exitPointerLock(); }
  renderer.domElement.style.cursor = m === 'terceira' ? '' : 'crosshair';
  if (jogo.jogando && m === 'topo') jogo.hud.mensagem('Vista do topo: WASD seguem a tela · mouse = mira', 2.2);
  if (jogo.jogando && m === 'livre') jogo.hud.mensagem('Câmera livre: WASD seguem a câmera · botão direito gira', 2.6);
  if (m === 'terceira') posicionarTerceira(1);
  atualizarStatusCam();
}

function alternarMapa() {
  if (jogo.fecharMapa()) { definirModo('terceira'); travarMouse(); }
  else if (jogo.abrirMapa()) definirModo('topo');
}

// Item 4 e Item 8: quando a parede aproxima a câmera, compensa subindo-a (olhando mais de cima)
function posicionarTerceira(fator) {
  posDesejada.copy(OFFSET_3P).applyAxisAngle(THREE.Object3D.DEFAULT_UP, zelador.rotation.y).add(zelador.position);
  _antesCam.copy(posDesejada);
  const L = jogo.sala.limites, m = 0.4;
  posDesejada.x = THREE.MathUtils.clamp(posDesejada.x, L.minX + m, L.maxX - m);
  posDesejada.z = THREE.MathUtils.clamp(posDesejada.z, L.minZ + m, L.maxZ - m);
  posDesejada.y = Math.min(ALTURA - 0.5, posDesejada.y + _antesCam.distanceTo(posDesejada) * 0.7);
  camera.position.lerp(posDesejada, fator);
  const yaw = zelador.rotation.y;
  const frente = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const direita = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
  alvoCam.copy(zelador.position).addScaledVector(frente, 3).addScaledVector(direita, 1.1).setY(1.3);
  camera.lookAt(alvoCam);
}

// ------------------------------------------------------------------ luzes
const GRUPOS_LUZ = [
  { tecla: 'Digit1', nome: 'Ambiente (AmbientLight)',       luzes: [luzes.ambiente] },
  { tecla: 'Digit2', nome: 'Lustre (PointLight + sombra)',  luzes: [luzes.lustre.luz] },
  { tecla: 'Digit3', nome: 'Arandelas (8 PointLights)',     luzes: luzes.velas.map((l) => l.luz) },
  { tecla: 'Digit4', nome: 'Lanterna (SpotLight + sombra)', luzes: [zelador.spot] },
  { tecla: 'Digit5', nome: 'Fantasmas (5 PointLights)',     luzes: [...fantasmas, chefe].map((f) => f.luz).filter(Boolean) },
];
GRUPOS_LUZ.forEach((g) => (g.ligado = true));
function alternarLuz(g) { g.ligado = !g.ligado; if (abaDev === 'luzes') atualizarPainelDev(); }
function renderizarComLuzes(desenhar) {
  const apagadas = GRUPOS_LUZ.filter((g) => !g.ligado).flatMap((g) => g.luzes);
  const salvas = apagadas.map((l) => l.intensity);
  apagadas.forEach((l) => (l.intensity = 0));
  desenhar();
  apagadas.forEach((l, i) => (l.intensity = salvas[i]));
}

// --------------------------------------------------- auxiliares de inspeção (H) + D4
const ajudantes = new THREE.Group();
ajudantes.add(new THREE.GridHelper(20, 20, 0xffd27a, 0x6a5a40));
ajudantes.children[0].position.y = 0.02;
const BASE_MAPA = new THREE.Matrix4().makeBasis(
  new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0));
const eixosGlobais = new THREE.AxesHelper(3);
eixosGlobais.quaternion.setFromRotationMatrix(BASE_MAPA);
eixosGlobais.position.y = 0.03;
ajudantes.add(eixosGlobais);
function rotuloEixo(texto, cor, x, y, z) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 44px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = '#000'; g.strokeText(texto, 32, 34);
  g.fillStyle = cor; g.fillText(texto, 32, 34);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  sp.position.set(x, y, z); sp.scale.setScalar(0.6); sp.renderOrder = 10;
  ajudantes.add(sp);
}
rotuloEixo('X', '#ff5555', 3.4, 0.2, 0);
rotuloEixo('Y', '#55ff55', 0, 0.2, -3.4);
rotuloEixo('Z', '#5599ff', 0, 3.4, 0);

// Contornos dos colisores da sala atual (atualizado quando a sala muda na Noite)
const colisoresAjudantes = new THREE.Group();
ajudantes.add(colisoresAjudantes);
let salaDosColisores = null;
function reconstruirColisores(salaAtual) {
  if (salaDosColisores === salaAtual) return;
  salaDosColisores = salaAtual;
  while (colisoresAjudantes.children.length) {
    const ch = colisoresAjudantes.children.pop();
    ch.geometry?.dispose();
    ch.material?.dispose();
  }
  const matCol = new THREE.LineBasicMaterial({ color: 0xff5050 });
  for (const c of salaAtual.colisores) {
    let geo;
    if (c.tipo === 'circulo') {
      geo = new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 33 }, (_, i) => new THREE.Vector3(c.x + Math.cos(i / 16 * Math.PI) * c.r, 0.04, c.z + Math.sin(i / 16 * Math.PI) * c.r)));
    } else {
      geo = new THREE.BufferGeometry().setFromPoints([[c.minX, c.minZ], [c.maxX, c.minZ], [c.maxX, c.maxZ], [c.minX, c.maxZ], [c.minX, c.minZ]]
        .map(([x, z]) => new THREE.Vector3(x, 0.04, z)));
    }
    colisoresAjudantes.add(new THREE.Line(geo, matCol));
  }
}

// D4: Regra da lanterna desenhada no chão (cone de ângulo ativo, alcance 7,5 m, coleira 7,0 m e mín. 0,8 m)
const coneRegra = new THREE.Group();
ajudantes.add(coneRegra);
let anguloConeDesenhado = -1;
function atualizarConeRegra() {
  coneRegra.position.set(zelador.position.x, 0.035, zelador.position.z);
  coneRegra.rotation.y = zelador.rotation.y;
  if (Math.abs(anguloConeDesenhado - cone.angulo) < 1e-5) return;
  anguloConeDesenhado = cone.angulo;
  while (coneRegra.children.length) {
    const ch = coneRegra.children.pop();
    ch.geometry?.dispose();
    ch.material?.dispose();
  }
  const ang = cone.angulo, rMax = REGRAS.DIST_MAX, rMin = REGRAS.DIST_MIN;
  const rColeira = rMax - REGRAS.COLEIRA_MARGEM_MAX;
  // setor do cone (linhas laterais + arco de alcance máximo)
  const ptsCone = [new THREE.Vector3(Math.sin(-ang) * rMin, 0, Math.cos(-ang) * rMin)];
  for (let i = 0; i <= 28; i++) {
    const a = -ang + (2 * ang * i) / 28;
    ptsCone.push(new THREE.Vector3(Math.sin(a) * rMax, 0, Math.cos(a) * rMax));
  }
  ptsCone.push(new THREE.Vector3(Math.sin(ang) * rMin, 0, Math.cos(ang) * rMin));
  coneRegra.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ptsCone), new THREE.LineBasicMaterial({ color: 0x7cff9e })));
  // arco da coleira (DIST_MAX - 0,5 m)
  const ptsCol = [];
  for (let i = 0; i <= 24; i++) {
    const a = -ang + (2 * ang * i) / 24;
    ptsCol.push(new THREE.Vector3(Math.sin(a) * rColeira, 0, Math.cos(a) * rColeira));
  }
  coneRegra.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ptsCol), new THREE.LineBasicMaterial({ color: 0x6fb6ff })));
  // círculo mínimo (0,8 m)
  const ptsMin = Array.from({ length: 33 }, (_, i) => new THREE.Vector3(Math.sin(i / 16 * Math.PI) * rMin, 0, Math.cos(i / 16 * Math.PI) * rMin));
  coneRegra.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ptsMin), new THREE.LineBasicMaterial({ color: 0xff7a7a })));
}

ajudantes.visible = false;
scene.add(ajudantes);
const BASE_LOCAL = new THREE.Matrix4().makeBasis(
  new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));
const eixosLocais = [zelador, ...fantasmas, chefe].map((o) => {
  const a = new THREE.AxesHelper(o === zelador ? 1.2 : 0.9);
  a.quaternion.setFromRotationMatrix(BASE_LOCAL);
  a.visible = false; o.add(a); return a;
});
function alternarAjudantes(v = !ajudantes.visible) {
  ajudantes.visible = v;
  eixosLocais.forEach((a) => (a.visible = v));
  if (!v) esconderRotulosMundo();
}

// D3: Rótulos no mundo (projetados ao lado dos fantasmas ativos quando H está ligado)
const devRotulos = Array.from({ length: 5 }, () => {
  const el = document.createElement('div');
  el.className = 'dev-rotulo so-dev';
  document.body.appendChild(el);
  return el;
});
const _rotP = new THREE.Vector3(), _rotNdc = new THREE.Vector3();
function esconderRotulosMundo() { for (const el of devRotulos) el.style.display = 'none'; }
function atualizarRotulosMundo() {
  if (!camadaDev || !ajudantes.visible || document.body.classList.contains('sem-paineis')) {
    esconderRotulosMundo();
    return;
  }
  const w = innerWidth, h = innerHeight;
  let n = 0;
  for (const f of jogo.todos) {
    const g = f.jg;
    if (!f.corpoVisivel || ['oculto', 'contido'].includes(g.estado)) continue;
    const naFrente = _rotP.copy(f.position).applyMatrix4(camAtiva.matrixWorldInverse).z < 0;
    if (!naFrente) continue;
    _rotNdc.copy(f.position).project(camAtiva);
    if (Math.abs(_rotNdc.x) > 1.1 || Math.abs(_rotNdc.y) > 1.1) continue;
    const el = devRotulos[n++];
    el.style.display = 'block';
    el.style.left = `${(_rotNdc.x * 0.5 + 0.5) * w + 56}px`;
    el.style.top = `${(-_rotNdc.y * 0.5 + 0.5) * h - 18}px`;
    el.style.setProperty('--c', '#' + f.cor.getHexString());
    const estadoTxt = f.aspirado ? 'aspirado' : g.estado;
    const ator = g.atordoado > 0 ? ` · atordoado ${g.atordoado.toFixed(1)} s` : '';
    el.innerHTML = `${estadoTxt}${ator}<br>d ${g.ultimoD < 99 ? g.ultimoD.toFixed(1) : '—'} m · cos ${g.ultimoCos.toFixed(2)} · exp ${g.exposicao.toFixed(2)}`;
  }
  for (let i = n; i < devRotulos.length; i++) devRotulos[i].style.display = 'none';
}

// ---------------------------------------------- texturas: grade UV e exportação
const modoUV = criarModoUV(scene);
const relevo = criarAlternadorRelevo(scene);
function alternarUV() { modoUV.alternar(); if (abaDev === 'texturas') atualizarPainelDev(); }
function alternarRelevo() { relevo.alternar(); if (abaDev === 'texturas') atualizarPainelDev(); }
const quadroNorte = sala.grupo.getObjectByName('Quadro: I. O Conde Sombrio');
const AMOSTRAS_UV = [
  ['piso', sala.grupo.getObjectByName('Piso'), 'Piso — PlaneGeometry 20 × 20 m'],
  ['quadro_tela', quadroNorte.children[0], 'Tela do quadro Norte — PlaneGeometry 2,2 × 2,75 m'],
  ['moldura_barra', quadroNorte.children[1], 'Barra superior da moldura — BoxGeometry'],
  ['zelador_coxa', zelador.pernaEsq.quadril.children[1], 'Coxa do Zelador — CylinderGeometry (UV em metros)'],
  ['fantasma_corpo', fantasmas[0].casca, 'Corpo do Fantasma — LatheGeometry (UV em metros)'],
];
function imagensParaExportar() {
  if (modoUV.ativo) alternarUV();
  return [
    ...imagensDaCena(scene),
    { nome: 'grade_uv', canvas: modoUV.grade.image },
    ...AMOSTRAS_UV.map(([nome, malha, titulo]) => ({ nome: 'uv_' + nome, canvas: layoutUV(malha, titulo) })),
  ];
}

// ------------------------------------------- D2: Painel DEV unificado com 5 abas
const ABAS_DEV = ['fantasmas', 'luzes', 'camera', 'texturas', 'matrizes'];
let abaDev = 'fantasmas';
const devCorpo = document.getElementById('dev-painel-corpo');
const devAbasEl = document.getElementById('dev-abas');
const histFps = [];
let ultimoFps = 60, minFps = 60;

const SIMBOLO_FORMA = { circulo: '●', triangulo: '▲', quadrado: '■', losango: '◆', estrela: '★' };
const fmt = (n) => (Math.abs(n) < 0.005 ? 0 : n).toFixed(2).padStart(6, ' ');

const COLUNAS_TESTE = [
  { nome: 'Coluna (−6, 6)', base: new THREE.Vector3(-6, 0, -6), topo: new THREE.Vector3(-6, 6, -6) },
  { nome: 'Coluna (6, −6)', base: new THREE.Vector3(6, 0, 6), topo: new THREE.Vector3(6, 6, 6) },
];
const ndcBase = new THREE.Vector3(), ndcTopo = new THREE.Vector3();
function linhasDaMatriz(m) {
  const e = m.elements;
  return [0, 1, 2, 3].map((r) => [e[r], e[r + 4], e[r + 8], e[r + 12]]
    .map((v) => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(4).padStart(9, ' ')).join('')).join('\n');
}
function chamar(fn) {
  try { return { valor: fn() }; } catch (e) { return { erro: e.message }; }
}

function svgSparkline(dados) {
  if (dados.length < 2) return '';
  const w = 140, h = 20;
  const pts = dados.map((v, i) => {
    const x = (i / (dados.length - 1)) * w;
    const y = h - Math.max(0, Math.min(1, v / 70)) * (h - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="#7cff9e" stroke-width="1.5" points="${pts}"/></svg>`;
}

function htmlAbaFantasmas() {
  const linhas = jogo.todos.map((f) => {
    const g = f.jg, cor = '#' + f.cor.getHexString();
    const simb = SIMBOLO_FORMA[f.forma] ?? '●';
    const nome = f.chefe ? 'Chefe' : f.name.replace('Fantasma ', '');
    const estado = f.aspirado ? 'aspirado' : g.estado;
    const hpPct = `${Math.ceil(Math.max(0, g.hp) / g.hpMax * 100)}%`;
    if (g.estado === 'oculto') {
      const falta = Number.isFinite(g.liberarEm) ? `sai em ${Math.max(0, g.liberarEm - jogo.relogio).toFixed(1)} s` : f.chefe ? `fase ${g.fase} · 200%` : 'oculto';
      return `<tr class="dim"><td style="color:${cor}">${simb} ${nome}</td><td>${estado}</td><td colspan="4" class="num">${falta}</td></tr>`;
    }
    if (g.estado === 'contido' || g.estado === 'capturado') {
      return `<tr class="dim"><td style="color:${cor}">${simb} ${nome}</td><td>${estado}</td><td colspan="4" class="num">preso</td></tr>`;
    }
    const ang = Math.round(Math.acos(Math.max(-1, Math.min(1, g.ultimoCos))) * 180 / Math.PI);
    const dTxt = g.ultimoD < 99 ? g.ultimoD.toFixed(1) : '—';
    const noCone = g.ultimoDentro ? '<span class="on">✓</span>' : '<span class="off">✗</span>';
    return `<tr><td style="color:${cor}">${simb} ${nome}</td><td class="${f.aspirado ? 'on' : ''}">${estado}</td><td class="num">${hpPct}</td><td class="num">${dTxt}</td><td class="num">${ang}°</td><td class="num">${noCone}</td></tr>`;
  }).join('');

  let caboHtml = '<div class="secao"><div class="secao-titulo">Cabo de guerra</div><span class="dim">nenhum fantasma sendo aspirado</span></div>';
  if (jogo.alvo) {
    const f = jogo.alvo, g = f.jg;
    const angPuxao = Math.round(anguloNoMapa(Math.atan2(-g.dirPuxao.x, -g.dirPuxao.z)));
    const pctCerto = g.tempoAspirando > 0 ? Math.round((g.tempoCerto / g.tempoAspirando) * 100) : 0;
    const nome = f.chefe ? 'Chefe' : f.name.replace('Fantasma ', '');
    caboHtml = `
      <div class="secao">
        <div class="secao-titulo">Cabo de guerra (${nome})</div>
        <div>puxão −p ${angPuxao}° · troca em ${Math.max(0, g.trocaPuxao).toFixed(1)} s</div>
        <div>certo: ${pctCerto}% · erro: ${g.errou ? '<span class="off">sim</span>' : '<span class="on">não</span>'} · taxa ${(g.ultimaTaxa ?? 0).toFixed(2)}/s</div>
        <div class="tensao-barra"><div style="width:${(g.tensao * 100).toFixed(0)}%"></div></div>
      </div>`;
  }

  const p = paraMapa(zelador.position), angZ = anguloNoMapa(zelador.rotation.y);
  const coneDeg = Math.round(cone.angulo * 180 / Math.PI);
  return `
    <table>
      <thead><tr><th>tipo</th><th>estado</th><th class="num">HP</th><th class="num">d</th><th class="num">âng.</th><th class="num">cone</th></tr></thead>
      <tbody>${linhas}</tbody>
    </table>
    ${caboHtml}
    <div class="secao">
      <div class="secao-titulo">Zelador</div>
      <div>mapa (${p.x.toFixed(2)}; ${p.y.toFixed(2)}; ${p.z.toFixed(2)}) · ${angZ.toFixed(0)}° ${pontoCardeal(angZ)} · vel ${zelador.velocidade.toFixed(2)}</div>
      <div>cone ${coneDeg}° · alcance ${REGRAS.DIST_MAX} m · lanterna ${jogo.lanternaAcesa ? 'acesa' : 'apagada'}</div>
      <div class="fps-linha"><span>${Math.round(ultimoFps)} fps · mín ${Math.round(minFps)}</span>${svgSparkline(histFps)}</div>
    </div>`;
}

function htmlAbaLuzes() {
  const botoes = GRUPOS_LUZ.map((g, i) =>
    `<button class="dev-btn-luz ${g.ligado ? 'on' : 'off'}" data-luz="${i}">[${i + 1}] ${g.nome}: ${g.ligado ? 'ON' : 'OFF'}</button>`).join('');
  return `<div class="secao-titulo">Grupos de luz (teclas 1–5 ou clique)</div>${botoes}`;
}

function htmlAbaCamera() {
  const objetos = [
    { obj: zelador, nome: 'Zelador' },
    ...jogo.ativos.map((f) => ({ obj: f, nome: f.name.replace('Fantasma ', '') })),
    { obj: chefe, nome: 'Chefe' },
    ...jogo.sala.registro.slice(0, 14),
  ];
  const linhas = objetos.map(({ obj, nome }) => {
    const p = paraMapa(obj.position), ang = anguloNoMapa(obj.rotation.y), s = obj.scale.x;
    return `<tr><td>${nome}</td><td class="num">${fmt(p.x)}</td><td class="num">${fmt(p.y)}</td><td class="num">${fmt(p.z)}</td><td class="num">${ang.toFixed(0)}°</td><td class="num">${s.toFixed(1)}</td></tr>`;
  }).join('');
  return `
    <div><b>Câmera:</b> ${NOMES_MODO[modo]} · <b>Projeção:</b> ${textoProjecao()}</div>
    <div class="dim" style="margin-bottom:6px">Eixos do mapa: <span class="x">X=L</span> <span class="y">Y=N</span> <span class="z">Z=alt</span> · H liga grade/cone</div>
    <table><thead><tr><th>Objeto</th><th class="num">X</th><th class="num">Y</th><th class="num">Z</th><th class="num">dir</th><th class="num">esc</th></tr></thead><tbody>${linhas}</tbody></table>`;
}

function htmlAbaTexturas() {
  return `
    <div class="secao-titulo">Inspeção de texturas e UV</div>
    <div>Modo de cor: <b>${modoUV.ativo ? 'grade UV' : 'texturas reais'}</b> (tecla U)</div>
    <div>Mapas de relevo (bump): <b class="${relevo.ativo ? 'on' : 'off'}">${relevo.ativo ? 'ON' : 'OFF'}</b> (tecla R)</div>
    <div class="secao dim">Tecla X exporta o .zip com todas as texturas procedurais e layouts UV.</div>`;
}

function htmlAbaMatrizes() {
  const persp = camAtiva === camera;
  const ref = camAtiva.projectionMatrix;
  const mao = chamar(() => persp
    ? matrizPerspectiva(camera.fov, camera.aspect, camera.near, camera.far)
    : matrizOrtografica(camOrto.left, camOrto.right, camOrto.top, camOrto.bottom, camOrto.near, camOrto.far));
  const nomeFn = persp ? 'matrizPerspectiva' : 'matrizOrtografica';
  let suaTxt, difTxt;
  if (mao.erro) { suaTxt = `erro em ${nomeFn}:\n${mao.erro}`; difTxt = '—'; }
  else if (!(mao.valor instanceof THREE.Matrix4)) { suaTxt = `falta implementar\n${nomeFn}\nem js/projecao.js`; difTxt = '—'; }
  else {
    suaTxt = linhasDaMatriz(mao.valor);
    const dif = Math.max(...ref.elements.map((v, i) => Math.abs(v - mao.valor.elements[i])));
    difTxt = `<span class="${dif <= 1e-6 ? 'on' : 'off'}">${dif.toExponential(1)} ${dif <= 1e-6 ? '✓ iguais' : '✗ diferentes'}</span>`;
  }
  const alturaPx = renderer.domElement.clientHeight;
  const alturas = COLUNAS_TESTE.map((c) => {
    ndcBase.copy(c.base).project(camAtiva); ndcTopo.copy(c.topo).project(camAtiva);
    const fora = [ndcBase, ndcTopo].some((v) => Math.abs(v.z) > 1);
    const ref3 = fora ? 'fora' : `${(Math.abs(ndcTopo.y - ndcBase.y) / 2 * alturaPx).toFixed(0)} px`;
    const sua = chamar(() => alturaNaTela(c.base, c.topo, camAtiva, alturaPx));
    const suaH = sua.erro ? 'erro' : typeof sua.valor === 'number' ? `${sua.valor.toFixed(0)} px` : '—';
    const d = camAtiva.position.distanceTo(c.base).toFixed(1);
    return `<tr><td>${c.nome}</td><td class="num">${d} m</td><td class="num">${ref3}</td><td class="num">${suaH}</td></tr>`;
  }).join('');
  return `
    <div class="secao-titulo">Matriz de projeção · ${textoProjecao()}</div>
    <div class="lado">
      <div><span class="dim">Three.js</span><pre>${linhasDaMatriz(ref)}</pre></div>
      <div><span class="dim">projecao.js</span><pre>${suaTxt}</pre></div>
    </div>
    <div>Maior diferença: ${difTxt}</div>
    <table style="margin-top:6px"><thead><tr><th>Coluna</th><th class="num">dist</th><th class="num">Three</th><th class="num">mão</th></tr></thead><tbody>${alturas}</tbody></table>`;
}

function atualizarPainelDev() {
  if (!camadaDev || document.body.classList.contains('sem-paineis')) return;
  if (abaDev === 'fantasmas') devCorpo.innerHTML = htmlAbaFantasmas();
  else if (abaDev === 'luzes') devCorpo.innerHTML = htmlAbaLuzes();
  else if (abaDev === 'camera') devCorpo.innerHTML = htmlAbaCamera();
  else if (abaDev === 'texturas') devCorpo.innerHTML = htmlAbaTexturas();
  else if (abaDev === 'matrizes') devCorpo.innerHTML = htmlAbaMatrizes();
}

function selecionarAbaDev(aba) {
  if (!ABAS_DEV.includes(aba)) return;
  abaDev = aba;
  for (const b of devAbasEl.querySelectorAll('button')) b.classList.toggle('ativa', b.dataset.aba === aba);
  atualizarPainelDev();
}

function alternarCamadaDev(v = !camadaDev) {
  if (!devPermitido) return;
  camadaDev = v;
  document.body.classList.toggle('dev-ativo', camadaDev);
  if (!camadaDev) {
    if (modo !== 'terceira' && jogo.estado !== 'mapa') definirModo('terceira');
    if (ajudantes.visible) alternarAjudantes(false);
    esconderRotulosMundo();
  } else {
    document.body.classList.remove('sem-paineis');
    atualizarStatusCam();
    atualizarPainelDev();
  }
}

function alternarMatrizes() {
  if (!camadaDev && devPermitido) alternarCamadaDev(true);
  document.body.classList.remove('sem-paineis');
  selecionarAbaDev(abaDev === 'matrizes' ? 'fantasmas' : 'matrizes');
}

devAbasEl.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-aba]');
  if (b) { e.stopPropagation(); selecionarAbaDev(b.dataset.aba); }
});
devCorpo.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-luz]');
  if (b) { e.stopPropagation(); alternarLuz(GRUPOS_LUZ[Number(b.dataset.luz)]); }
});

// ------------------------------------------------------------------ entrada
const entrada = new Entrada();
const TELAS_COM_ENTER = new Set(['menu', 'pausa', 'vitoria', 'derrota']);
let remapeando = null;
let origemOpcoes = 'menu';
let confirmarSaida = null;    // { acao: 'menu' | 'sandbox', ate: ms } para pausa na Noite

function exigirConfirmacaoNoite(acao, textoAviso) {
  if (!(jogo.estado === 'pausa' && jogo.noite)) return true;
  const agora = performance.now();
  if (confirmarSaida && confirmarSaida.acao === acao && agora < confirmarSaida.ate) {
    confirmarSaida = null;
    return true;
  }
  confirmarSaida = { acao, ate: agora + 3500 };
  jogo.mostrarPausa(textoAviso);
  return false;
}

addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
  if (remapeando) {
    e.preventDefault();
    const erro = e.code === 'Escape' ? null : entrada.remapear(remapeando, e.code);
    remapeando = null;
    mostrarControles(erro);
    return;
  }
  if (e.repeat) return;

  // Backquote (` / apóstrofo à esquerda do 1): liga e desliga a camada DEV
  if (e.code === 'Backquote' && devPermitido) {
    e.preventDefault();
    alternarCamadaDev();
    return;
  }

  if (e.code === 'Enter' && (jogo.jogando || TELAS_COM_ENTER.has(jogo.hud.telaAtual))) {
    if (['vitoria', 'derrota'].includes(jogo.estado) && !jogo.podeConfirmarFim) return;
    jogo.acaoPrincipal();
    travarMouse();
  }
  if (e.code === 'KeyB' && !jogo.jogando) {
    if (['vitoria', 'derrota'].includes(jogo.estado) && !jogo.podeConfirmarFim) return;
    if (!exigirConfirmacaoNoite('sandbox', 'Aperte B de novo para abandonar a Noite e abrir o Sandbox')) return;
    jogo.iniciarSandbox();
    travarMouse();
  }
  if (e.code === 'Backspace') { e.preventDefault(); voltarTela(true); }
  if (e.code === 'Escape' && !(jogo.estado === 'pausa' && performance.now() - jogo.pausadoEm < 400)) {
    confirmarSaida = null;
    jogo.alternarPausa();
  }
  if (e.code === 'KeyN') jogo.hud.mensagem(som.alternarMudo() ? 'Som desligado' : 'Som ligado', 1);
  // C: com camada DEV ligada, alterna as 3 câmeras; desligada, abre/fecha o mapa
  if (e.code === 'KeyC') camadaDev ? definirModo(MODOS[(MODOS.indexOf(modo) + 1) % MODOS.length]) : alternarMapa();

  if (!camadaDev) return;   // daqui para baixo: teclas técnicas, só com camada DEV ligada
  if (e.code === 'Tab') selecionarAbaDev(ABAS_DEV[(ABAS_DEV.indexOf(abaDev) + 1) % ABAS_DEV.length]);
  if (e.code === 'KeyJ') jogo.despertarChefeAgora();
  if (e.code === 'KeyF') jogo.alternarCongelar();
  if (e.code === 'KeyM') alternarMatrizes();
  if (e.code === 'KeyI') document.body.classList.toggle('sem-paineis');
  const grupo = GRUPOS_LUZ.find((g) => g.tecla === e.code);
  if (grupo) alternarLuz(grupo);
  if (e.code === 'KeyP') alternarFov();
  if (e.code === 'KeyO') alternarProjecao();
  if (e.code === 'KeyH') alternarAjudantes();
  if (e.code === 'KeyU') alternarUV();
  if (e.code === 'KeyR') alternarRelevo();
  if (e.code === 'KeyX') baixarZip(imagensParaExportar(), 'texturas_mansao_assombrada.zip');
});
addEventListener('blur', () => { mouseSucao = false; });

// Mouse
let mouseSucao = false, saindoDaTrava = false, ignorarMouse = false;
function travarMouse() {
  if (modo !== 'terceira' || document.pointerLockElement || !jogo.jogando) return;
  const el = renderer.domElement;
  try {
    el.requestPointerLock({ unadjustedMovement: true })?.catch?.(() => el.requestPointerLock()?.catch?.(() => {}));
  } catch { /* navegador sem Pointer Lock */ }
}
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && jogo.jogando && !saindoDaTrava) jogo.pausar();
  saindoDaTrava = false;
  ignorarMouse = !!document.pointerLockElement;
});
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  mouseSucao = true;
  if (modo !== 'terceira') atualizarCursor(e);
  travarMouse();
});
addEventListener('pointerup', (e) => { if (e.button === 0) mouseSucao = false; });

// Telas (menu, pausa, opções, oficina, fim)
const telaEl = document.getElementById('tela');
const opcoes = carregarOpcoes();
function aplicarOpcoes() {
  som.definirVolumes(opcoes.volMusica, opcoes.volEfeitos);
  aplicarQualidade(opcoes.qualidade);
}
let qualidadeAtual = null;
function aplicarQualidade(q) {
  if (q === qualidadeAtual) return;
  qualidadeAtual = q;
  renderer.setPixelRatio(q === 'baixo' ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = q !== 'baixo';
  zelador.spot.castShadow = q !== 'baixo';
  luzes.lustre.luz.castShadow = q === 'alto';
  scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
}
function mostrarOpcoes() {
  if (jogo.hud.telaAtual === 'pausa' || jogo.hud.telaAtual === 'menu') origemOpcoes = jogo.hud.telaAtual;
  jogo.hud.mostrarTela('opcoes', { opcoes });
}
function mostrarControles(erro = null) {
  jogo.hud.mostrarTela('controles', { atalhos: entrada.atalhos, aguardando: remapeando, erro, NOMES_ACOES, nomeTecla });
}
function mostrarOficina() {
  jogo.hud.mostrarTela('oficina', { progresso: jogo.progresso });
  telaEl.querySelector('button:not([disabled])')?.focus();
}

function voltarTela(porTecla = false) {
  const t = jogo.hud.telaAtual;
  if (t === 'controles') { mostrarOpcoes(); return; }
  if (t === 'opcoes') { origemOpcoes === 'pausa' ? jogo.mostrarPausa() : jogo.mostrarMenu(); return; }
  if (t === 'oficina') { jogo.estado === 'menu' ? jogo.mostrarMenu() : jogo.voltarAoMenu(); return; }
  if (['pausa', 'vitoria', 'derrota'].includes(jogo.estado)) {
    if (['vitoria', 'derrota'].includes(jogo.estado) && !jogo.podeConfirmarFim) return;
    if (porTecla && !exigirConfirmacaoNoite('menu', 'Aperte Backspace de novo para sair da Noite')) return;
    confirmarSaida = null;
    jogo.voltarAoMenu();
  }
}

const ACOES_TELA = {
  jogar: () => jogo.reiniciar(),
  noite: () => jogo.iniciarNoite(),
  'recomecar-ala': () => jogo.recomecarAla(),
  tutorial: () => jogo.iniciarTutorial(),
  sandbox: () => {
    if (!exigirConfirmacaoNoite('sandbox', 'Clique ou aperte B de novo para abrir o Sandbox')) return;
    confirmarSaida = null;
    jogo.iniciarSandbox();
  },
  continuar: () => { confirmarSaida = null; jogo.continuar(); },
  menu: () => {
    if (!exigirConfirmacaoNoite('menu', 'Clique ou aperte Backspace de novo para sair da Noite')) return;
    confirmarSaida = null;
    jogo.voltarAoMenu();
  },
  opcoes: mostrarOpcoes,
  oficina: mostrarOficina,
  comprar: (botao) => { if (comprar(jogo.progresso, botao.dataset.melhoria)) som.gema(); mostrarOficina(); },
  controles: () => mostrarControles(),
  voltar: () => voltarTela(false),
  remapear: (botao) => { remapeando = botao.dataset.remapear; mostrarControles(); },
  'atalhos-padrao': () => { entrada.restaurarPadrao(); mostrarControles(); },
};

telaEl.addEventListener('click', (e) => {
  if (['vitoria', 'derrota'].includes(jogo.estado) && !jogo.podeConfirmarFim) return;
  const botao = e.target.closest('[data-acao]');
  if (botao) {
    ACOES_TELA[botao.dataset.acao]?.(botao);
    travarMouse();
  } else if (jogo.estado === 'pausa' && jogo.hud.telaAtual === 'pausa') {
    confirmarSaida = null;
    jogo.acaoPrincipal();
    travarMouse();
  }
});

telaEl.addEventListener('input', (e) => {
  const k = e.target.dataset.opcao;
  if (!k) return;
  const v = e.target;
  opcoes[k] = v.type === 'checkbox' ? v.checked : v.type === 'range' ? Number(v.value) : v.value;
  salvarOpcoes(opcoes);
  aplicarOpcoes();
});

function controleNasTelas(pad) {
  const telaVisivel = telaEl.classList.contains('visivel');
  if (!telaVisivel) {
    if (pad.START) jogo.pausar();
    if (pad.SELECT && !camadaDev) alternarMapa();
    return;
  }
  const botoes = [...telaEl.querySelectorAll('button')];
  const atual = botoes.indexOf(document.activeElement);
  const passo = (pad.BAIXO || pad.DIR ? 1 : 0) - (pad.CIMA || pad.ESQ ? 1 : 0);
  if (passo && botoes.length) botoes[(atual + passo + botoes.length) % botoes.length].focus();
  if (pad.A) {
    if (['vitoria', 'derrota'].includes(jogo.estado) && !jogo.podeConfirmarFim) return;
    if (atual >= 0) botoes[atual].click();
    else jogo.acaoPrincipal();
  }
  if (pad.B) voltarTela(true);
  if (pad.START && jogo.estado === 'pausa') jogo.continuar();
}

addEventListener('mousemove', (e) => {
  if (ignorarMouse) { ignorarMouse = false; return; }
  if (modo === 'terceira' && jogo.jogando) zelador.rotation.y += giroDoMouse(e.movementX, !!document.pointerLockElement);
  if (modo !== 'terceira') atualizarCursor(e);
});

// --------------------------------- mira pelo cursor (vista do topo e câmera livre)
const raycaster = new THREE.Raycaster();
const cursorNdc = new THREE.Vector2();
const planoMira = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.14);
const pontoMira = new THREE.Vector3();
let cursorAtivo = false;
function atualizarCursor(e) {
  cursorNdc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  cursorAtivo = true;
}
const marcadorMira = new THREE.Mesh(
  new THREE.RingGeometry(0.22, 0.32, 32),
  new THREE.MeshBasicMaterial({ color: 0x9cff9e, transparent: true, opacity: 0.85, depthWrite: false }));
marcadorMira.name = 'Marcador da mira (cursor)';
marcadorMira.rotation.x = -Math.PI / 2;
marcadorMira.visible = false;
scene.add(marcadorMira);
function mirarNoCursor() {
  raycaster.setFromCamera(cursorNdc, camAtiva);
  if (!raycaster.ray.intersectPlane(planoMira, pontoMira)) return false;
  marcadorMira.position.set(pontoMira.x, 0.03, pontoMira.z);
  const dx = pontoMira.x - zelador.position.x, dz = pontoMira.z - zelador.position.z;
  if (dx * dx + dz * dz > 0.09) zelador.rotation.y = Math.atan2(dx, dz);
  return true;
}

const frenteCam = new THREE.Vector3();
function direcaoRelativaACamera(frente, lado, saida) {
  camera.getWorldDirection(frenteCam);
  frenteCam.y = 0;
  if (frenteCam.lengthSq() < 1e-12) frenteCam.copy(camera.up).setY(0);
  frenteCam.normalize();
  return saida.set(frenteCam.x * frente - frenteCam.z * lado, 0, frenteCam.z * frente + frenteCam.x * lado);
}

// ------------------------------------------------------------------- jogo
const som = new Som();
const jogo = new Jogo({ scene, salao: sala, luzes, zelador, fantasmas, chefe, som, opcoes, hud: new Hud() });
reconstruirColisores(sala);

// ----------------------------------------------------------- laço principal
const mov = new THREE.Vector3();
const tremorCam = new THREE.Vector3();
let anterior = performance.now(), tempo = 0, quadros = 0, acumFps = 0, acumDev = 0, acumLuzes = Infinity;

function quadro(agora) {
  const dt = Math.min((agora - anterior) / 1000, 0.05);
  anterior = agora; tempo += dt;

  const ent = entrada.ler();
  controleNasTelas(entrada.pad);
  if (jogo.jogando && ent.giro) {
    zelador.rotation.y += dt * ent.giro;
    cursorAtivo = false;
  }
  const yaw = zelador.rotation.y, { frente, lado } = ent;
  if (modo === 'terceira') {
    mov.set(Math.sin(yaw) * frente - Math.cos(yaw) * lado, 0, Math.cos(yaw) * frente + Math.sin(yaw) * lado);
    marcadorMira.visible = false;
  } else {
    direcaoRelativaACamera(frente, lado, mov);
    marcadorMira.visible = jogo.jogando && cursorAtivo && mirarNoCursor();
  }
  if (mov.lengthSq() > 0) mov.normalize();

  jogo.atualizar(dt, tempo, {
    dir: mov, succao: mouseSucao || ent.succao, esquivar: ent.esquivar, lanterna: ent.lanterna,
    temControle: entrada.temControle,
  });

  if (!jogo.parado) {
    zelador.atualizar(dt, tempo);
    jogo.sala.atualizar(dt, tempo);
    luzes.atualizar(dt, tempo);
  }
  if ((acumLuzes += dt) >= REGRAS.INTERVALO_LUZES) {
    acumLuzes = 0;
    luzes.acenderProximas(zelador.position, REGRAS.ARANDELAS_ACESAS);
  }

  if (modo === 'terceira') {
    const fator = jogo.reposicionarCamera ? 1 : 1 - Math.exp(-dt * 6);
    jogo.reposicionarCamera = false;
    posicionarTerceira(fator);
  }
  if (modo === 'livre') {
    seguirOrbita.set(zelador.position.x, 1.5, zelador.position.z);
    orbit.target.lerp(seguirOrbita, 1 - Math.exp(-dt * 8));
    orbit.update();
  }

  // auxiliares DEV (H): cone da regra no chão e colisores da sala atual
  if (ajudantes.visible) {
    reconstruirColisores(jogo.sala);
    atualizarConeRegra();
  }

  const forca = modo === 'livre' ? 0 : jogo.tremor * jogo.tremor * 0.18;
  tremorCam.set((Math.random() - 0.5) * forca, (Math.random() - 0.5) * forca, (Math.random() - 0.5) * forca);
  camera.position.add(tremorCam);
  sincronizarOrto();

  renderizarComLuzes(() => renderer.render(scene, camAtiva));
  som.atualizarSussurros(jogo.pool, camAtiva, jogo.jogando);
  jogo.hud.setasBorda(jogo.todos, zelador, camAtiva, jogo.jogando);
  jogo.hud.alvoNoMundo(jogo, camAtiva);
  atualizarRotulosMundo();
  camera.position.sub(tremorCam);

  // atualização periódica do painel DEV (~10 Hz) e amostragem de FPS (0,5 s)
  if ((acumDev += dt) >= 0.1) {
    acumDev = 0;
    atualizarPainelDev();
  }
  quadros++; acumFps += dt;
  if (acumFps >= 0.5) {
    ultimoFps = quadros / acumFps;
    histFps.push(ultimoFps);
    if (histFps.length > 30) histFps.shift();
    minFps = Math.min(...histFps);
    if (jogo.jogando) jogo.registrarFps(ultimoFps);
    quadros = 0; acumFps = 0;
  }
  if (!window.__PAUSA) requestAnimationFrame(quadro);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

definirModo('terceira');
aplicarOpcoes();
atualizarStatusCam();
atualizarPainelDev();
requestAnimationFrame(quadro);

function passo(n = 1, dtSimulado = 1 / 30) {
  for (let i = 0; i < n; i++) { anterior -= dtSimulado * 1000; quadro(performance.now()); }
}
window.__cena = {
  scene, camera, camOrto, get camAtiva() { return camAtiva; },
  alternarProjecao, alternarMatrizes, alternarCamadaDev, selecionarAbaDev,
  renderer, zelador, fantasmas, chefe, jogo, orbit, definirModo, alternarAjudantes,
  atualizarPainel: atualizarPainelDev, passo, alternarUV, alternarRelevo, imagensParaExportar,
};
