// ============================================================================
// opcoes.js — Opções do jogador (tela "Opções" do menu), guardadas no navegador
// ============================================================================
const CHAVE = 'mansao_opcoes';

export const PADRAO = {
  volMusica: 0.7,          // 0..1
  volEfeitos: 1,           // 0..1
  reduzirPiscadas: true,   // contorno fixo no lugar da piscada; vinheta de dano mais fraca
  assistido: false,        // cone maior (junto com a SpotLight), mais tempo, menos dano
  qualidade: 'alto',       // 'baixo' (sem sombras, pixelRatio 1) · 'medio' (só a sombra da lanterna) · 'alto'
};

export function carregarOpcoes() {
  try { return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch { return { ...PADRAO }; }
}

export function salvarOpcoes(o) {
  try { localStorage.setItem(CHAVE, JSON.stringify(o)); } catch { /* sem armazenamento */ }
}
