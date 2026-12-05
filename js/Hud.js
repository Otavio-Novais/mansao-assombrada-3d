import * as THREE from 'three';
import { formatarTempo, segundosExibidos, REGRAS as R } from './regras.js';
import { svgForma } from './icones.js';
import { MELHORIAS } from './regras.js';
import { precoProximo } from './progresso.js';

const ATIVOS = new Set(['cacando', 'recuando', 'preparando', 'investida']);
const _p = new THREE.Vector3(), _ndc = new THREE.Vector3();
const MARGEM_SETA = 36;   // px entre a seta e a borda da tela

const $ = (id) => document.getElementById(id);

const LOGO_PNG = null;
const logoHtml = () => LOGO_PNG
  ? `<img class="logo-img" src="${LOGO_PNG}" alt="Mansão Assombrada Computação Gráfica" />`
  : '<div class="logo"><span class="l1">Mansão</span><span class="l2">Assombrada</span><span class="l3">Computação Gráfica</span></div>';
const hex = (c) => '#' + c.getHexString();

export class Hud {
  constructor() {
    this.msgTimer = null;
    this.cache = {};
    // setas de aviso na borda da tela (uma por fantasma possível: 4 + Chefe)
    this.setas = Array.from({ length: 5 }, () => {
      const el = document.createElement('div');
      el.className = 'seta-borda';
      document.body.appendChild(el);
      return el;
    });
  }

  // Fantasma ativo a menos de DIST_AVISO do zelador e fora do campo de visão da câmera
  // ganha uma seta na borda da tela, na cor dele, apontando para onde ele está.
  // A posição vem do ponto em coordenadas de câmera: na frente (z < 0) usa a projeção
  // (x/−z, y/−z); atrás, a seta vai para a borda de baixo, deslocada pelo x.
  setasBorda(fantasmas, zelador, camera, ativo) {
    const w = innerWidth, h = innerHeight;
    let n = 0;
    if (ativo) for (const f of fantasmas) {
      if (n >= this.setas.length) break;
      if (!ATIVOS.has(f.jg.estado)) continue;
      if (Math.hypot(f.position.x - zelador.position.x, f.position.z - zelador.position.z) > R.DIST_AVISO) continue;
      const naFrente = _p.copy(f.position).applyMatrix4(camera.matrixWorldInverse).z < 0;
      const ndc = _ndc.copy(f.position).project(camera);
      if (naFrente && Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1) continue;   // está na tela
      let dx, dy;
      if (naFrente) { dx = ndc.x * w / 2; dy = ndc.y * h / 2; }
      else { dx = _p.x; dy = -Math.abs(_p.z); }
      const k = Math.min((w / 2 - MARGEM_SETA) / Math.max(Math.abs(dx), 1e-6), (h / 2 - MARGEM_SETA) / Math.max(Math.abs(dy), 1e-6));
      const el = this.setas[n++];
      el.style.display = 'block';
      el.style.left = `${w / 2 + dx * k}px`;
      el.style.top = `${h / 2 - dy * k}px`;
      el.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(-dy, dx)}rad)`;
      el.style.setProperty('--c', hex(f.cor));
    }
    for (let i = n; i < this.setas.length; i++) this.setas[i].style.display = 'none';
  }

  // só altera o DOM quando o valor muda
  #definir(id, prop, valor) {
    const chave = id + prop;
    if (this.cache[chave] === valor) return;
    this.cache[chave] = valor;
    const el = $(id);
    if (prop === 'text') el.textContent = valor;
    else if (prop === 'html') el.innerHTML = valor;
    else if (prop === 'width') el.style.width = valor;
    else if (prop === 'class') el.className = valor;
    else if (prop === 'opacity') el.style.opacity = valor;
  }

  atualizar(j) {
    this.#definir('hud-pontos', 'text', String(j.pontos));
    // na Noite não há cronômetro: o lugar mostra a sala atual
    this.#definir('hud-tempo', 'text', j.noite ? j.noite.rotulo : j.treino ? '∞' : formatarTempo(j.tempoRestante));
    this.#definir('hud-tempo', 'class', !j.treino && !j.noite && segundosExibidos(j.tempoRestante) <= 10 && !j.chefeCapturado ? 'alerta' : '');
    this.#definir('hud-modo', 'text', j.tutorial ? 'PRIMEIRA NOITE' : j.sandbox ? `SANDBOX${j.congelado ? ' · congelado' : ''}` : '');
    const v = Math.max(0, j.vida) / R.VIDA_MAX;
    this.#definir('hud-vida', 'width', (v * 100).toFixed(1) + '%');
    this.#definir('hud-vida', 'class', v > R.LIMIAR_VIDA_MEDIA ? 'ok' : v > R.LIMIAR_VIDA_CRITICA ? 'medio' : 'critico');
    this.#definir('hud-vida-txt', 'text', `${Math.ceil(j.vida)} / ${R.VIDA_MAX}`);
    // bateria da lanterna (só na Noite)
    const b = j.bateria / j.bateriaMax;
    this.#definir('hud-bateria-caixa', 'class', j.noite ? '' : 'oculto');
    this.#definir('hud-bateria', 'width', (b * 100).toFixed(1) + '%');
    this.#definir('hud-bateria', 'class', b > R.LIMIAR_BATERIA_BAIXA ? 'ok' : 'critico');
    this.#definir('hud-bateria-txt', 'text', !j.lanternaAcesa ? 'desligada [L]' : b > 0 ? `${Math.ceil(j.bateria)}` : 'fraca');

    // ícones: um por fantasma (aceso = capturado) + Chefe
    const icones = j.todos.map((f) => {
      const e = f.jg.estado, preso = e === 'capturado' || e === 'contido';
      const ativo = !preso && e !== 'oculto';
      return `<span class="icone ${f.chefe ? 'chefe' : ''} ${preso ? 'preso' : ativo ? 'ativo' : ''}" style="--c:${hex(f.cor)}" title="${f.name}">${svgForma(f.forma, hex(f.cor), preso)}</span>`;
    }).join('');
    const contagem = j.treino ? `${j.capturas} capturas` : `${j.capturas}/4${j.chefeCapturado ? ' + Chefe' : ''}`;
    this.#definir('hud-capturas', 'html', `${icones} <small>${contagem}</small>`);

    const pronta = j.recargaEsquiva <= 0;
    this.#definir('hud-esquiva', 'text', pronta ? 'Esquiva [Shift]: pronta' : `Esquiva [Shift]: ${j.recargaEsquiva.toFixed(1)} s`);
    this.#definir('hud-esquiva', 'class', pronta ? 'pronta' : '');

    // alvo da sucção
    if (j.alvo && j.jogando) {
      const g = j.alvo.jg, p = Math.max(0, g.hp) / g.hpMax;
      this.#definir('alvo', 'opacity', '1');
      this.#definir('alvo-nome', 'text', `${j.alvo.name}${j.puxandoContra ? ' — puxando certo!' : ' — siga a seta no chão'}`);
      this.#definir('alvo-hp', 'width', (p * 100).toFixed(1) + '%');
      $('alvo-hp').style.background = hex(j.alvo.cor);
      this.#definir('alvo-txt', 'text', `${Math.ceil(Math.max(0, g.hp) * 100)}%`);
    } else this.#definir('alvo', 'opacity', '0');

    this.#definir('vinheta', 'opacity', j.flashDano.toFixed(2));
  }

  // Tela preta da troca de sala: a de 0 (sem) a 1 (toda escura)
  escurecer(a) { $('transicao').style.opacity = a; }

  // Frase do tutorial (substitui as mensagens do HUD enquanto ele roda); null esconde
  dica(texto) {
    const el = $('tutorial');
    el.textContent = texto || '';
    el.classList.toggle('visivel', !!texto);
  }

  mensagem(texto, dur = 1.6, tipo = '') {
    if (this.silenciar) return;            // no tutorial só a frase do passo aparece
    const el = $('mensagem');
    el.textContent = texto;
    el.className = 'visivel ' + tipo;
    clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => (el.className = tipo), dur * 1000);
  }

  esconderTela() { $('tela').classList.remove('visivel'); this.telaAtual = null; }

  mostrarTela(tipo, d) {
    let html = '';
    if (tipo === 'menu') {
      const destaque = !d.tutorialFeito ? ' destaque' : '';
      html = `
        ${logoHtml()}
        <p class="sub">Você é o zelador noturno. Quatro fantasmas vão sair dos quadros amaldiçoados do salão —
        e, quando todos forem capturados, o <b>Fantasma Chefe</b> desperta.</p>
        <div class="botoes">
          <button data-acao="tutorial" class="${destaque}">Primeira noite<small>tutorial jogável</small></button>
          <button data-acao="noite">Noite<small>3 alas e o Chefe, sala por sala</small></button>
          <button data-acao="jogar">Desafio rápido<small>${R.TEMPO_PARTIDA} s · Enter</small></button>
          <button data-acao="sandbox">Sandbox<small>sem tempo e sem dano · B</small></button>
          <button data-acao="opcoes">Opções<small>som, acessibilidade, controles</small></button>
          <button data-acao="oficina">Oficina<small>${d.moedas} moedas · melhorias para a Noite</small></button>
        </div>
        ${d.recorde || d.recordeNoite ? `<p class="recorde">Recorde: ${d.recorde} no Desafio · ${d.recordeNoite} na Noite</p>` : ''}
        <details>
          <summary>Como jogar</summary>
          <div class="colunas">
            <div>
              <h3>Como capturar</h3>
              <ol>
                <li><b>Mire a lanterna</b> no fantasma (cone de 28°, até 7,5 m) para <b>atordoá-lo</b>.</li>
                <li><b>Segure o aspirador</b> (clique / Espaço) enquanto ele está atordoado.</li>
                <li><b>Ande contra a seta</b> que aparece no chão: ela fica verde e a sucção acelera.</li>
                <li>Fantasmas soltam <b>gemas</b>: colete para ganhar pontos e vida.</li>
                <li>O Chefe faz <b>investidas</b>: ilumine-o enquanto treme ou <b>desvie</b> com Shift.</li>
              </ol>
            </div>
            <div>
              <h3>Controles</h3>
              <table class="teclas">
                <tr><td>W A S D</td><td>mover</td></tr>
                <tr><td>Mouse · Q E</td><td>mirar</td></tr>
                <tr><td>C</td><td>câmera (no topo: WASD = N/O/S/L, mira no cursor)</td></tr>
                <tr><td>Clique · Espaço</td><td>aspirador</td></tr>
                <tr><td>Shift</td><td>esquiva</td></tr>
                <tr><td>Esc</td><td>pausa (Backspace na pausa: menu)</td></tr>
                <tr><td>N</td><td>som on/off</td></tr>
                <tr><td>I</td><td>painéis técnicos</td></tr>
              </table>
              <h3>Pontuação</h3>
              <table class="teclas">
                <tr><td>Fantasma</td><td>+${R.PONTOS_FANTASMA}</td></tr>
                <tr><td>Chefe</td><td>+${R.PONTOS_CHEFE}</td></tr>
                <tr><td>Captura perfeita</td><td>+${R.PONTOS_PERFEITA}</td></tr>
                <tr><td>Gema</td><td>+${R.PONTOS_GEMA} e +${R.CURA_GEMA} vida</td></tr>
                <tr><td>Bônus</td><td>segundos restantes × ${R.BONUS_POR_SEGUNDO}</td></tr>
              </table>
            </div>
          </div>
          <p class="sub">Vença capturando todos em ${R.TEMPO_PARTIDA} s. Você perde se o tempo ou a vida acabar.
          No Sandbox, J chama o Chefe e F congela os fantasmas; H, U, R, 1–5 e C mostram os detalhes técnicos.</p>
        </details>`;
    } else if (tipo === 'opcoes') {
      const o = d.opcoes;
      const marcado = (k) => (o[k] ? 'checked' : '');
      html = `
        <h2>Opções</h2>
        <div class="opcoes">
          <label>Música <input type="range" min="0" max="1" step="0.05" data-opcao="volMusica" value="${o.volMusica}"></label>
          <label>Efeitos <input type="range" min="0" max="1" step="0.05" data-opcao="volEfeitos" value="${o.volEfeitos}"></label>
          <label><input type="checkbox" data-opcao="reduzirPiscadas" ${marcado('reduzirPiscadas')}> Reduzir piscadas
            <small>contorno fixo no lugar da piscada ao levar dano; vinheta vermelha mais fraca</small></label>
          <label><input type="checkbox" data-opcao="assistido" ${marcado('assistido')}> Modo assistido
            <small>cone da lanterna de 34° (a luz e a captura juntas), +${R.TEMPO_EXTRA_ASSISTIDO} s e metade do dano</small></label>
          <label>Qualidade <select data-opcao="qualidade">
            ${[['baixo', 'Baixa — sem sombras'], ['medio', 'Média — só a sombra da lanterna'], ['alto', 'Alta — todas as sombras']]
              .map(([v, n]) => `<option value="${v}" ${o.qualidade === v ? 'selected' : ''}>${n}</option>`).join('')}
          </select></label>
        </div>
        <div class="botoes"><button data-acao="controles">Controles</button><button data-acao="voltar">Voltar</button></div>`;
    } else if (tipo === 'oficina') {
      const p = d.progresso, grau = (r) => Math.round(r * 180 / Math.PI);
      const efeito = {
        succao: (n) => `+${n * 10} % de sucção`,
        bateria: (n) => `${R.BATERIA_MAX + n * MELHORIAS.bateria.porNivel} de carga`,
        cone: (n) => `cone de ${grau(Math.min(MELHORIAS.cone.maximo, R.ANGULO_CONE + n * MELHORIAS.cone.porNivel))}°`,
      };
      const linhas = Object.entries(MELHORIAS).map(([k, m]) => {
        const n = p.niveis[k], preco = precoProximo(p, k), max = m.precos.length;
        const botao = preco === null ? '<span class="sub">no máximo</span>'
          : `<button data-acao="comprar" data-melhoria="${k}" ${p.moedas < preco ? 'disabled' : ''}>${efeito[k](n + 1)} · ${preco} moedas</button>`;
        return `<tr><td>${m.nome} ${'●'.repeat(n)}${'○'.repeat(max - n)}</td><td>${efeito[k](n)}</td><td>${botao}</td></tr>`;
      }).join('');
      html = `
        <h2>Oficina</h2>
        <p class="sub">Moedas: <b>${p.moedas}</b> · achadas sob lençóis e cortinas durante a Noite. As melhorias valem na Noite.</p>
        <table class="placar oficina">${linhas}</table>
        <div class="botoes"><button data-acao="voltar">Voltar</button></div>`;
    } else if (tipo === 'controles') {
      const linhas = Object.entries(d.NOMES_ACOES).map(([a, nome]) => `<tr><td>${nome}</td><td>
        <button data-acao="remapear" data-remapear="${a}" class="tecla">${d.aguardando === a ? 'aperte uma tecla…' : d.nomeTecla(d.atalhos[a][0])}</button></td></tr>`).join('');
      html = `
        <h2>Controles</h2>
        <p class="sub">Clique numa ação e aperte a nova tecla (Esc cancela). As setas continuam movendo o zelador.</p>
        <table class="placar controles">${linhas}</table>
        ${d.erro ? `<p class="sub erro">${d.erro}</p>` : ''}
        <p class="sub">Controle (Xbox / PlayStation): analógico esquerdo move, direito gira, gatilho direito aspira,
        A esquiva, Y liga/desliga a lanterna, Start pausa, Select abre o mapa. No menu: direcional escolhe, A confirma, B volta.</p>
        <div class="botoes"><button data-acao="atalhos-padrao">Restaurar padrão</button><button data-acao="voltar">Voltar</button></div>`;
    } else if (tipo === 'pausa') {
      html = `<h2>Pausado</h2><p class="acao">Pressione <b>Enter</b> ou clique para continuar</p>
        <p class="sub"><b>Backspace</b>: voltar ao menu · <b>B</b>: ${d.sandbox ? 'recomeçar o' : 'ir para o'} Sandbox</p>`;
    } else {
      const venceu = tipo === 'vitoria';
      const linhas = d.placar.itens.map((i) => `<tr><td>${i.rotulo}</td><td>${i.conta}</td><td>${i.valor}</td></tr>`).join('');
      html = `
        <h2 class="${venceu ? 'vitoria' : 'derrota'}">${venceu ? 'Vitória!' : 'Fim de jogo'}</h2>
        <p class="sub">${d.motivo}</p>
        <table class="placar">${linhas}<tr class="total"><td>Total</td><td></td><td>${d.placar.total}</td></tr></table>
        <p class="recorde">${d.nota ? `<span class="nota nota-${d.nota.nota}" title="${d.nota.pontos} de 100">${d.nota.nota}</span>` : ''}
          ${d.novoRecorde ? 'Novo recorde!' : `Recorde: ${d.recorde}`}</p>
        ${d.moedas ? `<p class="sub">Moedas nesta noite: <b>${d.moedas.noite}</b> · total: <b>${d.moedas.total}</b></p>
          <div class="botoes"><button data-acao="oficina">Oficina</button></div>` : ''}
        <p class="acao">Pressione <b>Enter</b> ou clique para jogar de novo</p>
        <p class="sub"><b>Backspace</b>: menu · <b>B</b>: Sandbox</p>`;
    }
    this.telaAtual = tipo;
    $('tela-conteudo').innerHTML = html;
    $('tela').classList.add('visivel');
  }
}
