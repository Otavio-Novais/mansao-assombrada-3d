// Testes das funções puras de js/regras.js (npm test → node --test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGRAS, analisarMira, cone, definirAnguloCone, placarFinal } from '../js/regras.js';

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
