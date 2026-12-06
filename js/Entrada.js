// ============================================================================
// Entrada.js — Teclado (com atalhos remapeáveis) e controle (Gamepad API).
// ler() entrega a cada quadro { frente, lado, giro, succao, esquivar, lanterna } para o
// laço em main.js; os botões do controle que não são de jogo (Start, A no menu,
// direcional) saem em `pad` como bordas (apertou neste quadro).
// As teclas técnicas da apresentação (C, P, O, M, 1–5…) não passam por aqui.
// ============================================================================
import { REGRAS as R } from './regras.js';

const CHAVE = 'mansao_atalhos';

// Ações remapeáveis → códigos de tecla (KeyboardEvent.code). O primeiro de cada
// lista é o que a tela "Controles" troca; as setas continuam como alternativa.
export const NOMES_ACOES = {
  frente: 'Andar para frente', tras: 'Andar para trás', esquerda: 'Passo à esquerda', direita: 'Passo à direita',
  girarEsq: 'Girar à esquerda', girarDir: 'Girar à direita', aspirar: 'Aspirar (segurar)', esquivar: 'Esquiva',
  lanterna: 'Ligar/desligar a lanterna',
};
const PADRAO = {
  frente: ['KeyW', 'ArrowUp'], tras: ['KeyS', 'ArrowDown'], esquerda: ['KeyA', 'ArrowLeft'], direita: ['KeyD', 'ArrowRight'],
  girarEsq: ['KeyQ'], girarDir: ['KeyE'], aspirar: ['Space'], esquivar: ['ShiftLeft', 'ShiftRight'],
  lanterna: ['KeyL'],
};
// Teclas com outra função fixa (menu, pausa e inspeção técnica): não podem virar atalho
export const RESERVADAS = new Set(['Enter', 'Escape', 'Backspace', 'Tab', 'Backquote', 'KeyB', 'KeyC', 'KeyP', 'KeyO', 'KeyM', 'KeyN',
  'KeyI', 'KeyH', 'KeyU', 'KeyR', 'KeyX', 'KeyJ', 'KeyF', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5']);

// Botões no mapeamento padrão ("standard") da Gamepad API
const BOTAO = { A: 0, B: 1, X: 2, Y: 3, RT: 7, SELECT: 8, START: 9, CIMA: 12, BAIXO: 13, ESQ: 14, DIR: 15 };

// Nome legível de um código de tecla ("KeyW" → "W", "ShiftLeft" → "Shift esq.")
export function nomeTecla(code) {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const nomes = { Space: 'Espaço', ShiftLeft: 'Shift esq.', ShiftRight: 'Shift dir.', ControlLeft: 'Ctrl esq.',
    ControlRight: 'Ctrl dir.', AltLeft: 'Alt esq.', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
  return nomes[code] || code;
}

const zonaMorta = (v) => (Math.abs(v) < R.ZONA_MORTA ? 0 : (v - Math.sign(v) * R.ZONA_MORTA) / (1 - R.ZONA_MORTA));

export class Entrada {
  constructor() {
    this.teclas = new Set();
    this.atalhos = this.#carregar();
    this.pedidoEsquiva = false;
    this.pedidoLanterna = false;
    this.botoesAntes = [];
    this.pad = {};            // bordas dos botões do controle neste quadro
    this.temControle = false;
    addEventListener('keydown', (e) => {
      this.teclas.add(e.code);
      if (!e.repeat && this.atalhos.esquivar.includes(e.code)) this.pedidoEsquiva = true;
      if (!e.repeat && this.atalhos.lanterna.includes(e.code)) this.pedidoLanterna = true;
    });
    addEventListener('keyup', (e) => this.teclas.delete(e.code));
    addEventListener('blur', () => this.teclas.clear());   // evita tecla "presa" ao trocar de janela
  }

  #carregar() {
    try {
      const salvos = JSON.parse(localStorage.getItem(CHAVE) || '{}');   // ações novas ficam com o padrão
      return Object.fromEntries(Object.entries(PADRAO).map(([a, cods]) => [a, salvos[a] ? [salvos[a], ...cods.slice(1)] : [...cods]]));
    } catch { return structuredClone(PADRAO); }
  }

  #salvar() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(Object.fromEntries(Object.entries(this.atalhos).map(([a, c]) => [a, c[0]]))));
    } catch { /* sem armazenamento */ }
  }

  // Troca a tecla principal de uma ação. Devolve uma mensagem de erro ou null.
  remapear(acao, code) {
    if (RESERVADAS.has(code)) return `${nomeTecla(code)} já tem outra função`;
    for (const [a, cods] of Object.entries(this.atalhos)) if (a !== acao && cods[0] === code) cods[0] = this.atalhos[acao][0];   // troca com a outra ação
    this.atalhos[acao][0] = code;
    this.#salvar();
    return null;
  }

  restaurarPadrao() {
    this.atalhos = structuredClone(PADRAO);
    this.#salvar();
  }

  #apertada(acao) { return this.atalhos[acao].some((c) => this.teclas.has(c)); }

  // Lê teclado + controle. frente e lado em −1..1 (relativos ao zelador ou à tela,
  // quem decide é main.js); giro em rad/s (positivo = anti-horário visto de cima).
  ler() {
    const k = (acao) => (this.#apertada(acao) ? 1 : 0);
    let frente = k('frente') - k('tras');
    let lado = k('direita') - k('esquerda');
    let giro = (k('girarEsq') - k('girarDir')) * R.GIRO_TECLADO;
    let succao = this.#apertada('aspirar');
    let esquivar = this.pedidoEsquiva;
    let lanterna = this.pedidoLanterna;
    this.pedidoEsquiva = this.pedidoLanterna = false;

    // controle: o primeiro conectado
    const gp = [...(navigator.getGamepads?.() || [])].find(Boolean);
    this.temControle = !!gp;
    this.pad = {};
    if (gp) {
      const lx = zonaMorta(gp.axes[0] || 0), ly = zonaMorta(gp.axes[1] || 0), rx = zonaMorta(gp.axes[2] || 0);
      if (lx || ly) { frente = -ly; lado = lx; }
      if (rx) giro = -rx * R.GIRO_ANALOGICO;
      const b = gp.buttons.map((x) => x.pressed || x.value > R.GATILHO);
      succao ||= b[BOTAO.RT];
      for (const [nome, i] of Object.entries(BOTAO)) if (b[i] && !this.botoesAntes[i]) this.pad[nome] = true;
      esquivar ||= !!this.pad.A;
      lanterna ||= !!this.pad.Y;
      this.botoesAntes = b;
    }
    return { frente, lado, giro, succao, esquivar, lanterna };
  }
}
