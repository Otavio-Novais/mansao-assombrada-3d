// ============================================================================
// noites.js — As salas de uma Noite: 3 alas × 3 salas + a sala do Chefe.
// Cada sala é uma configuração para criarSala (Sala.js), carregada uma por vez.
// A porta de saída só se abre quando todos os fantasmas da sala forem capturados.
// Medidas em metros; x de quadros e portas = posição ao longo da parede.
// ============================================================================

// Monta a configuração de uma sala.
//   quadros: paredes com quadro, na ordem (ex.: 'NLO'); tipos: um tipo de fantasma por quadro
//   entrada/saida: parede da porta (a entrada fica à direita de quem olha a parede, a saída à esquerda);
//   a tomada fica na parede da entrada, no canto oposto ao da porta, e o interruptor ao lado da porta;
//   cortinas: janelas com cortinas aspiráveis [{ parede, x }]
const PINTURA_DO_TIPO = { cacador: 0, timido: 1, sombra: 2, blindado: 3 };

function sala(nome, largura, profundidade, { quadros, tipos, mobilia = [], cortinas = [], lustre = false, entrada = 'S', saida = 'N', chefe = false }) {
  const comp = (p) => (p === 'N' || p === 'S' ? largura : profundidade);
  const q = [...quadros].map((parede, i) => ({ parede, x: 0, pintura: PINTURA_DO_TIPO[tipos[i]] ?? (i % 4) }));
  const portas = { entrada: { parede: entrada, x: comp(entrada) / 2 - 2.2 } };
  if (saida) portas.saida = { parede: saida, x: -(comp(saida) / 2 - 2.2) };
  return {
    nome, largura, profundidade, lustre, chefe, teias: true, tapete: chefe,
    fantasmas: tipos, portas, mobilia,
    tomadas: [{ parede: entrada, x: -(comp(entrada) / 2 - 1.0) }],
    interruptores: [{ parede: entrada, x: comp(entrada) / 2 - 4.0 }],
    cortinas,
    quadros: q,
    arandelas: q.flatMap(({ parede }) => [-2.1, 2.1].map((x) => ({ parede, x }))),   // duas ao lado de cada quadro
  };
}

export const NOITE = [
  {
    ala: 'Ala Leste — a biblioteca',
    salas: [
      sala('Vestíbulo', 14, 12, {
        quadros: 'NL', tipos: ['cacador', 'cacador'],
        mobilia: [{ tipo: 'aparador', x: -5.5, z: -4 }, { tipo: 'coberto', x: 4, z: 3.2, rot: 0.4 }],
        cortinas: [{ parede: 'O', x: 0 }],
      }),
      sala('Sala de leitura', 16, 12, {
        quadros: 'NO', tipos: ['cacador', 'timido'], saida: 'L',
        mobilia: [
          { tipo: 'estante', x: 7.72, z: 3.4, rot: -Math.PI / 2 },
          { tipo: 'poltrona', x: -4.2, z: 3.2, rot: Math.PI - 0.5 },
          { tipo: 'mesaCha', x: -2.8, z: 3.8 },
          { tipo: 'coberto', x: 3, z: -2.5, rot: -0.3 },
        ],
        cortinas: [{ parede: 'L', x: -0.5 }],
      }),
      sala('Biblioteca', 18, 14, {
        quadros: 'NLO', tipos: ['timido', 'timido', 'cacador'], lustre: true,
        mobilia: [
          { tipo: 'estante', x: -4.5, z: 6.72, rot: Math.PI },
          { tipo: 'estante', x: 0.5, z: 6.72, rot: Math.PI },
          { tipo: 'coluna', x: -4.5, z: -2.5 }, { tipo: 'coluna', x: 4.5, z: -2.5 },
          { tipo: 'sofa', x: 0, z: 2.5, rot: Math.PI },
          { tipo: 'coberto', x: 5.5, z: 3.5, rot: 1 },
        ],
      }),
    ],
  },
  {
    ala: 'Ala Oeste — a galeria',
    salas: [
      sala('Galeria das sombras', 20, 12, {
        quadros: 'NS', tipos: ['sombra', 'cacador'],
        mobilia: [{ tipo: 'coluna', x: -5, z: 0 }, { tipo: 'coluna', x: 5, z: 0 }, { tipo: 'coberto', x: 0, z: 0, escala: 1.2 }],
        cortinas: [{ parede: 'L', x: 0 }, { parede: 'O', x: 0 }],
      }),
      sala('Corredor dos retratos', 22, 12, {
        quadros: 'NSL', tipos: ['sombra', 'sombra', 'timido'], saida: 'L',
        mobilia: [{ tipo: 'aparador', x: -3, z: 0 }, { tipo: 'aparador', x: 3, z: 0 }, { tipo: 'coberto', x: -7, z: -2 }],
        cortinas: [{ parede: 'O', x: 0 }],
      }),
      sala('Sala de música', 16, 16, {
        quadros: 'NLSO', tipos: ['sombra', 'timido', 'cacador', 'cacador'], lustre: true,
        mobilia: [
          { tipo: 'relogio', x: 6.9, z: -6.9, rot: -Math.PI / 4 },
          { tipo: 'sofa', x: -3, z: 3.5, rot: Math.PI },
          { tipo: 'poltrona', x: 3, z: 3.4, rot: Math.PI + 0.5 },
          { tipo: 'coberto', x: -4.5, z: -4, rot: 0.8 },
          { tipo: 'coberto', x: 4, z: -1, rot: -0.6 },
        ],
      }),
    ],
  },
  {
    ala: 'Ala Norte — os quartos',
    salas: [
      sala('Quarto de hóspedes', 14, 14, {
        quadros: 'NL', tipos: ['blindado', 'cacador'],
        mobilia: [{ tipo: 'coberto', x: -3.5, z: -3, escala: 1.3 }, { tipo: 'poltrona', x: 3.5, z: 3, rot: Math.PI + 0.6 }],
        cortinas: [{ parede: 'O', x: -2 }, { parede: 'O', x: 2.5 }],
      }),
      sala('Quarto da condessa', 16, 14, {
        quadros: 'NLO', tipos: ['blindado', 'sombra', 'timido'], saida: 'L',
        mobilia: [
          { tipo: 'coberto', x: 0, z: -2.5, escala: 1.4 },
          { tipo: 'aparador', x: -6.5, z: -4 },
          { tipo: 'estante', x: 2, z: 6.72, rot: Math.PI },
        ],
        cortinas: [{ parede: 'S', x: 1.5 }],
      }),
      sala('Capela', 18, 16, {
        quadros: 'NLSO', tipos: ['blindado', 'blindado', 'sombra', 'timido'], lustre: true,
        mobilia: [...[[-4.5, -4], [4.5, -4], [-4.5, 3.5], [4.5, 3.5]].map(([x, z]) => ({ tipo: 'coluna', x, z })),
          { tipo: 'coberto', x: 0, z: 4.5, escala: 1.2 }],
      }),
    ],
  },
  {
    ala: 'O salão de baile',
    salas: [
      sala('Salão de baile', 20, 20, {
        quadros: 'NLSO', tipos: ['cacador', 'timido', 'sombra', 'blindado'], lustre: true, saida: null, chefe: true,
        mobilia: [[-6, -6], [6, -6], [-6, 6], [6, 6]].map(([x, z]) => ({ tipo: 'coluna', x, z })),
      }),
    ],
  },
];

// Lista plana na ordem em que a Noite é jogada: { ala, alaIdx, inicioAla, n (1..), total, config }
let _offsetSala = 0;
export const SALAS_DA_NOITE = NOITE.flatMap(({ ala, salas }, alaIdx) => {
  const inicioAla = _offsetSala;
  _offsetSala += salas.length;
  return salas.map((config, i) => ({ ala, alaIdx, inicioAla, n: i + 1, total: salas.length, config }));
});
