// ============================================================================
// progresso.js — Moedas e melhorias compradas na Oficina, guardadas no navegador
// (localStorage "mansao_progresso"). As moedas entram assim que são coletadas.
// ============================================================================
import { MELHORIAS } from './regras.js';

const CHAVE = 'mansao_progresso';

export function carregarProgresso() {
  const p = { moedas: 0, niveis: { succao: 0, bateria: 0, cone: 0 } };
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) || '{}');
    return { moedas: salvo.moedas ?? 0, niveis: { ...p.niveis, ...salvo.niveis } };
  } catch { return p; }
}

function salvar(p) {
  try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch { /* sem armazenamento */ }
}

export function ganharMoeda(p) { p.moedas++; salvar(p); }

// Preço do próximo nível da melhoria k (null se já está no máximo)
export function precoProximo(p, k) { return MELHORIAS[k].precos[p.niveis[k]] ?? null; }

// Compra o próximo nível se houver moedas; devolve true se comprou
export function comprar(p, k) {
  const preco = precoProximo(p, k);
  if (preco === null || p.moedas < preco) return false;
  p.moedas -= preco;
  p.niveis[k]++;
  salvar(p);
  return true;
}
