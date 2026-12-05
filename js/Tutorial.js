// ============================================================================
// Tutorial.js — "Primeira noite": uma sequência de passos jogáveis. Cada passo
// mostra uma frase curta e só avança quando a ação é feita.
// ============================================================================
import { REGRAS as R } from './regras.js';

const CHAVE = 'mansao_tutorial';

export function tutorialFeito() {
  try { return localStorage.getItem(CHAVE) === '1'; } catch { return false; }
}
function marcarFeito() {
  try { localStorage.setItem(CHAVE, '1'); } catch { /* sem armazenamento */ }
}

// iniciar(j, tut) prepara o passo; concluido(j, tut) diz se a ação foi feita
const PASSOS = [
  {
    frase: 'Ande pelo salão com W A S D',
    iniciar(j, tut) { tut.andado = 0; tut.ultimaPos = j.zelador.position.clone(); },
    concluido(j, tut) {
      tut.andado += j.zelador.position.distanceTo(tut.ultimaPos);
      tut.ultimaPos.copy(j.zelador.position);
      return tut.andado >= R.DIST_TUTORIAL;
    },
  },
  {
    frase: 'Um fantasma saiu do quadro: chegue perto e aponte a lanterna para ele',
    iniciar(j, tut) { tut.alvo = j.soltarManso(0); },
    concluido: (j, tut) => tut.alvo.jg.exposicao > 0,
  },
  {
    frase: 'Mantenha-o na luz até ele ficar tonto',
    concluido: (j, tut) => tut.alvo.jg.atordoado > 0,
  },
  {
    frase: 'Segure o clique (ou Espaço) para aspirar até capturá-lo',
    concluido: (j, tut) => ['capturado', 'contido'].includes(tut.alvo.jg.estado),
  },
  {
    frase: 'Outro fantasma! Ao aspirar, ande para onde aponta a seta no chão até ela ficar verde',
    iniciar(j, tut) { tut.alvo = j.soltarManso(1); },
    concluido: (j, tut) => tut.alvo.jg.certo,
  },
  {
    frase: 'O Chefe vai investir contra você: desvie com Shift',
    iniciar(j, tut) {
      if (!['capturado', 'contido'].includes(tut.alvo.jg.estado)) j.recolher(tut.alvo);
      tut.desviosAntes = j.desvios;
      j.despertarChefeLento();
    },
    concluido(j, tut) {
      // se o Chefe for capturado antes de investir, ele volta para tentar de novo
      if (j.chefe.jg.estado === 'contido') j.despertarChefeLento();
      return j.desvios > tut.desviosAntes;
    },
  },
];

export class Tutorial {
  constructor(jogo) {
    this.jogo = jogo;
    this.i = -1;
    this.fimEm = null;   // s restantes mostrando a frase final
  }

  iniciar() { this.#proximo(); }

  atualizar(dt) {
    if (this.fimEm !== null) {
      this.fimEm -= dt;
      if (this.fimEm <= 0) this.jogo.concluirTutorial();
      return;
    }
    if (PASSOS[this.i].concluido(this.jogo, this)) this.#proximo();
  }

  #proximo() {
    this.i++;
    const j = this.jogo;
    if (this.i > 0) j.som.gema();                 // tom curto de "passo concluído"
    if (this.i >= PASSOS.length) {
      marcarFeito();
      j.recolher(j.chefe);
      j.hud.dica('Pronto! Você está preparado para a primeira noite.');
      this.fimEm = R.PAUSA_FIM_TUTORIAL;
      return;
    }
    PASSOS[this.i].iniciar?.(j, this);
    this.fraseAtual = PASSOS[this.i].frase;
    j.hud.dica(this.fraseAtual);
  }
}
