// ============================================================================
// icones.js — Formas que identificam cada fantasma sem depender da cor
// (acessibilidade para daltonismo). A mesma lista de vértices desenha o ícone
// no Canvas 2D (sprite sobre a cabeça) e em SVG (lista "Fantasmas" do HUD).
// Vértices num quadrado de −1 a 1, y para baixo (como no Canvas e no SVG).
// ============================================================================
const estrela = Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.45 : 1;
  return [Math.cos(a) * r, Math.sin(a) * r];
});

export const FORMAS = {
  circulo: null,                                         // desenhado como arco
  triangulo: [[0, -1], [0.95, 0.75], [-0.95, 0.75]],
  quadrado: [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]],
  losango: [[0, -1], [0.85, 0], [0, 1], [-0.85, 0]],
  estrela,
};

// Desenha a forma em g (CanvasRenderingContext2D), centrada em (cx, cy) com raio r
export function desenharForma(g, forma, cx, cy, r) {
  g.beginPath();
  const pts = FORMAS[forma];
  if (!pts) g.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
  else pts.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, cx + x * r, cy + y * r));
  g.closePath();
}

// SVG inline (24 × 24) da forma, preenchida com a cor dada
export function svgForma(forma, cor, preenchido = true) {
  const pts = FORMAS[forma];
  const estilo = preenchido ? `fill="${cor}" stroke="${cor}"` : `fill="none" stroke="${cor}"`;
  const corpo = pts
    ? `<polygon points="${pts.map(([x, y]) => `${(12 + x * 10).toFixed(1)},${(12 + y * 10).toFixed(1)}`).join(' ')}" ${estilo} stroke-width="2" stroke-linejoin="round"/>`
    : `<circle cx="12" cy="12" r="9" ${estilo} stroke-width="2"/>`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${corpo}</svg>`;
}
