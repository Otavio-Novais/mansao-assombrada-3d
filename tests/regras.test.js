// Testes das funções puras de js/regras.js (npm test → node --test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGRAS, NOTAS, MELHORIAS, analisarMira, cone, definirAnguloCone, efeitosMelhorias, giroDoMouse, notaFinal, placarFinal } from '../js/regras.js';

const graus = (g) => g * Math.PI / 180;
// fantasma a 5 m, desviado `a` graus da frente do zelador (yaw 0 = frente +Z)
const mirarA = (a) => analisarMira(0, 0, 0, Math.sin(graus(a)) * 5, Math.cos(graus(a)) * 5);

test('cone de 28°: dentro a 27°, fora a 29°', () => {
  definirAnguloCone(REGRAS.ANGULO_CONE);
  assert.equal(mirarA(27).dentro, true);
  assert.equal(mirarA(29).dentro, false);
});

test('o teste de captura segue o ângulo definido (modo assistido 34°)', () => {
  definirAnguloCone(REGRAS.ANGULO_ASSISTIDO);
  assert.equal(mirarA(33).dentro, true);
  assert.ok(Math.abs(cone.cos - Math.cos(REGRAS.ANGULO_ASSISTIDO)) < 1e-12);
  definirAnguloCone(REGRAS.ANGULO_CONE);
});

test('distância fora de [DIST_MIN, DIST_MAX] não captura', () => {
  assert.equal(analisarMira(0, 0, 0, 0, REGRAS.DIST_MAX + 0.1).dentro, false);
  assert.equal(analisarMira(0, 0, 0, 0, REGRAS.DIST_MIN - 0.1).dentro, false);
});

test('placar soma capturas perfeitas e bônus de tempo só na vitória', () => {
  const base = { capturas: 4, chefe: true, gemas: 2, perfeitas: 3, tempoRestante: 10 };
  assert.equal(placarFinal({ ...base, venceu: true }).total, 400 + 300 + 150 + 100 + 100);
  assert.equal(placarFinal({ ...base, venceu: false }).total, 400 + 300 + 150 + 100);
});

test('nota: partida impecável é S; sem perfeitas, devagar e machucado é D', () => {
  assert.equal(notaFinal({ tempoRestante: NOTAS.TEMPO_IDEAL, vidaPerdida: 0, perfeitas: 5, capturas: 5 }).nota, 'S');
  assert.equal(notaFinal({ tempoRestante: 2, vidaPerdida: 80, perfeitas: 0, capturas: 5 }).nota, 'D');
});

test('nota: limites entre as letras', () => {
  // 40 (tempo) + 30 (vida) + 30 × 2/5 = 82 → A
  assert.deepEqual(notaFinal({ tempoRestante: 40, vidaPerdida: 0, perfeitas: 2, capturas: 5 }), { nota: 'A', pontos: 82 });
  // 20 + 15 + 18 = 53 → C
  assert.equal(notaFinal({ tempoRestante: 12.5, vidaPerdida: 50, perfeitas: 3, capturas: 5 }).nota, 'C');
});

test('melhorias: sucção +15 %, bateria +20 e cone +2° por nível, até 34°', () => {
  const e0 = efeitosMelhorias({ succao: 0, bateria: 0, cone: 0 });
  assert.equal(e0.fatorSuccao, 1);
  assert.equal(e0.bateriaMax, REGRAS.BATERIA_MAX);
  assert.ok(Math.abs(e0.anguloCone - REGRAS.ANGULO_CONE) < 1e-12);
  const e3 = efeitosMelhorias({ succao: 3, bateria: 3, cone: 3 });
  assert.ok(Math.abs(e3.fatorSuccao - 1.45) < 1e-12);
  assert.equal(e3.bateriaMax, REGRAS.BATERIA_MAX + 60);
  assert.ok(Math.abs(e3.anguloCone - MELHORIAS.cone.maximo) < 1e-12);
  assert.equal(MELHORIAS.cone.precos.length, 3);   // 28° + 3 × 2° = 34°
});

test('nota sem cronômetro (Noite): orçamento de 4 alas para vida e perfeitas valem 100', () => {
  assert.deepEqual(notaFinal({ tempoRestante: null, vidaPerdida: 0, perfeitas: 10, capturas: 10 }), { nota: 'S', pontos: 100 });
  assert.equal(notaFinal({ tempoRestante: null, vidaPerdida: REGRAS.VIDA_MAX * 2, perfeitas: 5, capturas: 10 }).pontos, 50);
  // perder 40 HP em 10 salas com 100 % de perfeitas ainda garante S (95 pts)
  assert.deepEqual(notaFinal({ tempoRestante: null, vidaPerdida: 40, perfeitas: 10, capturas: 10 }), { nota: 'S', pontos: 95 });
});

test('placar da Noite (semTempo) omite a linha de bônus de tempo', () => {
  const p = placarFinal({ capturas: 4, chefe: true, gemas: 2, perfeitas: 3, tempoRestante: 10, venceu: true, semTempo: true });
  assert.equal(p.itens.some((i) => i.rotulo === 'Bônus de tempo'), false);
  assert.equal(p.total, 400 + 300 + 150 + 100);
});

test('mouse: saltos espúrios são ignorados, movimentos normais giram', () => {
  assert.equal(giroDoMouse(900, true), 0);
  assert.equal(giroDoMouse(-900, true), 0);
  assert.ok(Math.abs(giroDoMouse(40, true) + 40 * REGRAS.SENS_MOUSE_TRAVADO) < 1e-12);
  assert.ok(Math.abs(giroDoMouse(-40, false) - 40 * REGRAS.SENS_MOUSE_LIVRE) < 1e-12);
});
