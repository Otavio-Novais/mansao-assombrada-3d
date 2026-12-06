import * as THREE from 'three';
import { formatarTempo, segundosExibidos, REGRAS as R, TIPOS, MELHORIAS } from './regras.js';
import { SALAS_DA_NOITE } from './noites.js';
import { svgForma } from './icones.js';
import { precoProximo } from './progresso.js';

const ATIVOS = new Set(['cacando', 'recuando', 'preparando', 'investida']);
const _p = new THREE.Vector3(), _ndc = new THREE.Vector3(), _topo = new THREE.Vector3(), _base = new THREE.Vector3();
const MARGEM_SETA = 36;   // px entre a seta e a borda da tela
const PRIO_MSG = { chefe: 3, dano: 2, pontos: 1, '': 0 };

const $ = (id) => document.getElementById(id);

const LOGO_PNG = null;
const logoHtml = () => LOGO_PNG
  ? `<img class="logo-img" src="${LOGO_PNG}" alt="Mansão Assombrada 3D" />`
  : '<div class="logo"><span class="l1">Mansão</span><span class="l2">Assombrada</span><span class="l3">3D</span></div>';
const hex = (c) => '#' + c.getHexString();
const fmtPontos = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const fmtSeg = (s) => s.toFixed(1).replace('.', ',') + ' s';

// Ponta de seta SVG orientada para a direita (+X), preenchida na cor do fantasma
const SVG_PONTA = '<svg viewBox="0 0 38 38" aria-hidden="true"><polygon points="36,19 6,4 12,19 6,34" fill="var(--c)" stroke="#12081a" stroke-width="2" stroke-linejoin="round"/></svg>';

export class Hud {
  constructor() {
    this.cache = {};
    this.silenciar = false;
    this.telaAtual = null;
    // fila de mensagens grandes (controlada pelo dt do jogo — congela na pausa)
    this.msgAtual = null;     // { texto, tipo, prio, restante }
    this.filaMsgs = [];
    // mini-feed de eventos (H3, máximo 2 itens)
    this.eventos = [];        // [{ texto, tipo, restante }]
    this.eventosSujo = false;
    // setas de aviso na borda da tela (H6: uma por fantasma possível: 4 + Chefe)
    this.setas = Array.from({ length: 5 }, () => {
      const el = document.createElement('div');
      el.className = 'seta-borda';
      el.innerHTML = `<div class="seta-ponta">${SVG_PONTA}</div><div class="seta-forma"></div>`;
      document.body.appendChild(el);
      return { el, ponta: el.children[0], forma: el.children[1], formaAtual: '' };
    });
  }

  // H6: Fantasma ativo a menos de DIST_AVISO do zelador e fora do campo de visão ganha
  // uma seta na borda da tela com o ícone da forma dentro (acessibilidade para daltonismo).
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
      const s = this.setas[n++];
      s.el.style.display = 'block';
      s.el.style.left = `${w / 2 + dx * k}px`;
      s.el.style.top = `${h / 2 - dy * k}px`;
      s.el.style.setProperty('--c', hex(f.cor));
      s.ponta.style.transform = `rotate(${Math.atan2(-dy, dx)}rad)`;
      if (s.formaAtual !== f.forma) {
        s.formaAtual = f.forma;
        s.forma.innerHTML = svgForma(f.forma, '#0c0610', true);
      }
    }
    for (let i = n; i < this.setas.length; i++) this.setas[i].el.style.display = 'none';
  }

  // H4: Cantoneiras e barra de HP projetadas sobre o fantasma em foco no cone da lanterna
  alvoNoMundo(j, camera) {
    const el = $('alvo-mundo');
    if (!j.jogando) { el.style.display = 'none'; return; }
    let alvo = j.alvo;
    if (!alvo) {
      let melhorCos = -Infinity;
      for (const f of j.todos) {
        const g = f.jg;
        if (!ATIVOS.has(g.estado)) continue;
        if (!(g.naLuz || (g.atordoado > 0 && g.ultimoDentro))) continue;
        if (g.ultimoCos > melhorCos) { melhorCos = g.ultimoCos; alvo = f; }
      }
    }
    if (!alvo) { el.style.display = 'none'; return; }
    const naFrente = _p.copy(alvo.position).applyMatrix4(camera.matrixWorldInverse).z < 0;
    if (!naFrente) { el.style.display = 'none'; return; }
    const w = innerWidth, h = innerHeight;
    const ndc = _ndc.copy(alvo.position).project(camera);
    if (Math.abs(ndc.x) > 1.15 || Math.abs(ndc.y) > 1.15) { el.style.display = 'none'; return; }

    // tamanho projetado pelo topo e base aproximados do fantasma
    const raio = 0.72 * alvo.escalaBase;
    _topo.copy(alvo.position).add(new THREE.Vector3(0, raio, 0)).project(camera);
    _base.copy(alvo.position).add(new THREE.Vector3(0, -raio, 0)).project(camera);
    const altPx = Math.max(76, Math.min(240, Math.abs(_topo.y - _base.y) * h * 0.55));
    const g = alvo.jg;
    const atordoado = g.atordoado > 0;
    const exp = Math.min(1, alvo.progressoExposicao ?? 0);
    // cantoneiras se fecham conforme a exposição sobe (1,35× → 1,0×)
    const fator = atordoado ? 1.0 : 1.35 - 0.35 * exp;
    const lado = Math.round(altPx * fator);

    el.style.display = 'block';
    el.style.left = `${(ndc.x * 0.5 + 0.5) * w}px`;
    el.style.top = `${(-ndc.y * 0.5 + 0.5) * h}px`;
    el.style.width = `${lado}px`;
    el.style.height = `${lado}px`;
    el.style.setProperty('--c', atordoado ? '#ffe45c' : hex(alvo.cor));
    el.classList.toggle('atordoado', atordoado);

    const hpPct = Math.ceil(Math.max(0, g.hp) / g.hpMax * 100);
    const nome = alvo.chefe ? `CHEFE (${g.fase})` : alvo.name.replace('Fantasma ', '').toUpperCase();
    const estadoTxt = alvo.aspirado && j.puxandoContra ? ' · PUXANDO!' : '';
    this.#definir('alvo-mundo-nome', 'text', `${nome} · ${hpPct}%${estadoTxt}`);
    this.#definir('alvo-mundo-hp', 'width', `${Math.max(0, Math.min(100, (g.hp / g.hpMax) * 100)).toFixed(1)}%`);
    $('alvo-mundo-hp').style.background = alvo.aspirado && j.puxandoContra ? '#7cff9e' : hex(alvo.cor);
  }

  // só altera o DOM quando o valor muda
  #definir(id, prop, valor) {
    const chave = id + prop;
    if (this.cache[chave] === valor) return;
    this.cache[chave] = valor;
    const el = $(id);
    if (!el) return;
    if (prop === 'text') el.textContent = valor;
    else if (prop === 'html') el.innerHTML = valor;
    else if (prop === 'width') el.style.width = valor;
    else if (prop === 'class') el.className = valor;
    else if (prop === 'opacity') el.style.opacity = valor;
  }

  atualizar(j) {
    // H1 — Vida, bateria (Noite) e esquiva circular
    const v = Math.max(0, j.vida) / R.VIDA_MAX;
    this.#definir('hud-vida', 'width', (v * 100).toFixed(1) + '%');
    this.#definir('hud-vida', 'class', v > R.LIMIAR_VIDA_MEDIA ? 'ok' : v > R.LIMIAR_VIDA_CRITICA ? 'medio' : 'critico');
    this.#definir('hud-vida-txt', 'text', `${Math.ceil(j.vida)} / ${R.VIDA_MAX}`);

    const anel = $('hud-esquiva-anel');
    const pronta = j.recargaEsquiva <= 0;
    const pEsq = pronta ? 1 : Math.max(0, Math.min(1, 1 - j.recargaEsquiva / R.RECARGA_ESQUIVA));
    const pStr = pEsq.toFixed(2);
    if (this.cache.esqP !== pStr) { this.cache.esqP = pStr; anel.style.setProperty('--p', pStr); }
    this.#definir('hud-esquiva-anel', 'class', pronta ? 'pronta' : '');

    const b = j.bateria / j.bateriaMax;
    this.#definir('hud-bateria-linha', 'class', j.noite ? '' : 'oculto');
    if (j.noite) {
      this.#definir('hud-bateria', 'width', (b * 100).toFixed(1) + '%');
      this.#definir('hud-bateria', 'class', b > R.LIMIAR_BATERIA_BAIXA ? 'ok' : 'critico');
      this.#definir('hud-bateria-txt', 'text', !j.lanternaAcesa ? '[L] desligada' : b > 0 ? `${Math.ceil(j.bateria)}/${j.bateriaMax}` : 'fraca');
    }

    // H2 — Tempo / Sala (topo centro)
    const alertaTempo = !j.treino && !j.noite && segundosExibidos(j.tempoRestante) <= 10 && !j.chefeCapturado;
    this.#definir('hud-tempo', 'text', j.noite ? j.noite.rotulo : j.treino ? '∞' : formatarTempo(j.tempoRestante));
    this.#definir('hud-tempo', 'class', j.noite ? 'noite' : alertaTempo ? 'alerta' : '');
    const rotulo = j.tutorial ? 'TREINO'
      : j.sandbox ? `SANDBOX${j.congelado ? ' · CONGELADO' : ''}`
      : j.noite ? 'SALA'
      : 'DESAFIO RÁPIDO';
    this.#definir('hud-tempo-rotulo', 'text', rotulo);

    const mostrarBarraTempo = !j.noite && !j.treino;
    this.#definir('hud-tempo-barra-wrap', 'class', mostrarBarraTempo ? '' : 'oculto');
    if (mostrarBarraTempo) {
      const fracT = Math.max(0, Math.min(1, j.tempoRestante / (j.tempoTotal || R.TEMPO_PARTIDA)));
      this.#definir('hud-tempo-barra', 'width', (fracT * 100).toFixed(1) + '%');
      this.#definir('hud-tempo-barra', 'class', alertaTempo ? 'alerta' : '');
    }
    this.#definir('hud-noite-progresso', 'class', j.noite ? '' : 'oculto');
    if (j.noite) {
      const pontosHtml = SALAS_DA_NOITE.map((_, idx) => {
        const cls = idx < j.noite.i ? 'feita' : idx === j.noite.i ? 'atual' : '';
        return `<span class="sala-ponto ${cls}"></span>`;
      }).join('');
      this.#definir('hud-noite-progresso', 'html', pontosHtml);
    }

    // H3 — Pontos e fantasmas DESTA sala (corrige o "7/4")
    this.#definir('hud-pontos', 'text', fmtPontos(j.pontos));
    const icones = j.todos.map((f) => {
      const e = f.jg.estado, preso = e === 'capturado' || e === 'contido';
      const ativo = !preso && e !== 'oculto';
      return `<span class="icone ${f.chefe ? 'chefe' : ''} ${preso ? 'preso' : ativo ? 'ativo' : ''}" style="--c:${hex(f.cor)}" title="${f.name}">${svgForma(f.forma, hex(f.cor), preso)}</span>`;
    }).join('');
    const presos = j.ativos.filter((f) => ['capturado', 'contido'].includes(f.jg.estado)).length;
    const contagem = j.treino ? `${j.capturas} capturas` : `${presos}/${j.ativos.length}${j.chefeCapturado ? ' + Chefe' : ''}`;
    this.#definir('hud-capturas', 'html', `${icones}<small>${contagem}</small>`);

    // Vinheta direcional de dano (desloca o centro transparente para o lado oposto ao golpe)
    const vin = $('vinheta');
    const vx = `${(50 - (j.dirDano?.x ?? 0) * 32).toFixed(0)}%`;
    const vy = `${(50 + (j.dirDano?.y ?? 0) * 32).toFixed(0)}%`;
    if (this.cache.vx !== vx) { this.cache.vx = vx; vin.style.setProperty('--vx', vx); }
    if (this.cache.vy !== vy) { this.cache.vy = vy; vin.style.setProperty('--vy', vy); }
    this.#definir('vinheta', 'opacity', j.flashDano.toFixed(2));
  }

  // Tela preta da troca de sala: a de 0 (sem) a 1 (toda escura)
  escurecer(a) { $('transicao').style.opacity = a; }

  // H7 — Frase do tutorial ou dica de texto simples; null esconde
  dica(texto) {
    const el = $('dica');
    const chave = 'txt:' + (texto || '');
    if (this.cache.dica === chave) return;
    this.cache.dica = chave;
    el.textContent = texto || '';
    el.classList.toggle('visivel', !!texto);
  }

  // H7 — Dica contextual com chips <kbd>; null esconde
  dicaHtml(html) {
    const el = $('dica');
    const chave = 'html:' + (html || '');
    if (this.cache.dica === chave) return;
    this.cache.dica = chave;
    el.innerHTML = html || '';
    el.classList.toggle('visivel', !!html);
  }

  // Item 17 — Fila curta com prioridade, controlada por dt (pausa junto com o jogo)
  mensagem(texto, dur = 1.6, tipo = '') {
    if (this.silenciar) return;
    const prio = PRIO_MSG[tipo] ?? 0;
    const item = { texto, dur, tipo, prio, restante: dur };
    if (!this.msgAtual || prio > this.msgAtual.prio || texto === this.msgAtual.texto) {
      this.#exibirMsg(item);
      return;
    }
    // evita duplicata na fila e mantém no máximo 3 mensagens pendentes ordenadas por prioridade
    if (this.filaMsgs.some((m) => m.texto === texto)) return;
    this.filaMsgs.push(item);
    this.filaMsgs.sort((a, b) => b.prio - a.prio);
    if (this.filaMsgs.length > 3) this.filaMsgs.length = 3;
  }

  #exibirMsg(item) {
    this.msgAtual = item;
    const el = $('mensagem');
    el.textContent = item.texto;
    el.className = 'visivel ' + item.tipo;
  }

  // H3 — Mini-feed discreto no canto superior direito (até 2 eventos pequenos)
  evento(texto, tipo = '') {
    if (this.silenciar) return;
    this.eventos.unshift({ texto, tipo, restante: 2.6 });
    if (this.eventos.length > 2) this.eventos.length = 2;
    this.eventosSujo = true;
    this.#renderEventos();
  }

  #renderEventos() {
    this.eventosSujo = false;
    $('hud-eventos').innerHTML = this.eventos
      .map((e) => `<div class="hud-evento ${e.tipo}" style="opacity:${Math.min(1, e.restante / 0.4).toFixed(2)}">${e.texto}</div>`)
      .join('');
  }

  // Avança timers de mensagens e eventos segundo o relógio do jogo (congela na pausa)
  atualizarTemporizadores(dt) {
    if (this.msgAtual) {
      this.msgAtual.restante -= dt;
      if (this.msgAtual.restante <= 0) {
        if (this.filaMsgs.length) this.#exibirMsg(this.filaMsgs.shift());
        else {
          const tipo = this.msgAtual.tipo;
          this.msgAtual = null;
          $('mensagem').className = tipo;
        }
      }
    }
    if (this.eventos.length) {
      for (let i = this.eventos.length - 1; i >= 0; i--) {
        this.eventos[i].restante -= dt;
        if (this.eventos[i].restante <= 0) { this.eventos.splice(i, 1); this.eventosSujo = true; }
        else if (this.eventos[i].restante < 0.45) this.eventosSujo = true;
      }
      if (this.eventosSujo) this.#renderEventos();
    }
  }

  limparMensagens() {
    this.msgAtual = null;
    this.filaMsgs = [];
    this.eventos = [];
    $('mensagem').className = '';
    $('hud-eventos').innerHTML = '';
  }

  esconderTela() { $('tela').classList.remove('visivel'); this.telaAtual = null; }

  mostrarTela(tipo, d) {
    let html = '';
    if (tipo === 'menu') {
      const destaque = !d.tutorialFeito ? ' destaque' : '';
      const listaFantasmas = [
        ['cacador', 'persegue em linha reta; ilumine e aspire'],
        ['timido', 'foge da luz — encurrale-o num canto'],
        ['sombra', 'quase invisível fora da luz — siga o sussurro'],
        ['blindado', 'escudo na frente — pegue por trás ou esquente o escudo'],
      ].map(([k, desc]) => {
        const t = TIPOS[k], cor = hex(new THREE.Color(t.cor));
        return `<li><span class="icone" style="--c:${cor}">${svgForma(t.forma, cor, true)}</span><span><b>${t.nome}:</b> ${desc}.</span></li>`;
      }).join('');
      const corChefe = '#ff2a2a';
      html = `
        ${logoHtml()}
        <p class="sub">Você é o zelador noturno da mansão. Encare o <b>Desafio rápido</b> no salão ou avance sala por sala na <b>Noite</b> até derrotar o <b>Fantasma Chefe</b>.</p>
        <div class="botoes">
          <button data-acao="tutorial" class="${destaque}">Treino<small>tutorial jogável${!d.tutorialFeito ? ' · Enter' : ''}</small></button>
          <button data-acao="noite">Noite<small>3 alas e o Chefe, sala por sala</small></button>
          <button data-acao="jogar">Desafio rápido<small>${R.TEMPO_PARTIDA} s${d.tutorialFeito ? ' · Enter' : ''}</small></button>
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
                <li><b>Mire a lanterna</b> (28°, 7,5 m) para <b>atordoar</b> o fantasma.</li>
                <li><b>Segure o aspirador</b> (clique / Espaço) enquanto ele está tonto.</li>
                <li><b>Siga a seta</b> no chão à sua frente: ela fica verde, acelera a sucção e garante <b>captura perfeita</b>.</li>
                <li>Colete <b>gemas</b> para ganhar pontos, vida e bateria.</li>
                <li><b>Desvie com Shift</b> quando o Chefe tremer e investir.</li>
              </ol>
              <h3>Na Noite</h3>
              <p class="sub" style="margin:4px 0;font-size:12px">Sem cronômetro, mas a lanterna gasta <b>bateria</b>: <b>L</b> liga/desliga, <b>tomadas</b> recarregam e o <b>interruptor</b> religa velas apagadas. Aspire <b>lençóis e cortinas</b> por 1 s para achar gemas e moedas; limpe a sala para abrir a <b>porta</b>.</p>
            </div>
            <div>
              <h3>Fantasmas</h3>
              <ul class="lista-fantasmas">
                ${listaFantasmas}
                <li><span class="icone chefe" style="--c:${corChefe}">${svgForma('estrela', corChefe, true)}</span><span><b>Chefe:</b> 3 fases — apaga luzes e atravessa quadros.</span></li>
              </ul>
            </div>
            <div>
              <h3>Controles</h3>
              <table class="teclas">
                <tr><td>W A S D</td><td>mover</td></tr>
                <tr><td>Mouse · Q E</td><td>mirar</td></tr>
                <tr><td>Clique · Espaço</td><td>aspirador</td></tr>
                <tr><td>Shift</td><td>esquiva</td></tr>
                <tr><td>L</td><td>lanterna on/off</td></tr>
                <tr><td>C</td><td>mapa (pausa)</td></tr>
                <tr><td>Esc</td><td>pausa</td></tr>
                <tr><td>N</td><td>som on/off</td></tr>
              </table>
              <h3>Pontuação</h3>
              <table class="teclas">
                <tr><td>Fantasma</td><td>+${R.PONTOS_FANTASMA}</td></tr>
                <tr><td>Chefe</td><td>+${R.PONTOS_CHEFE}</td></tr>
                <tr><td>Perfeita</td><td>+${R.PONTOS_PERFEITA}</td></tr>
                <tr><td>Gema</td><td>+${R.PONTOS_GEMA} e +${R.CURA_GEMA} vida</td></tr>
                <tr><td>Bônus (Desafio)</td><td>s restantes × ${R.BONUS_POR_SEGUNDO}</td></tr>
              </table>
            </div>
          </div>
        </details>`;
    } else if (tipo === 'opcoes') {
      const o = d.opcoes;
      const marcado = (k) => (o[k] ? 'checked' : '');
      html = `
        <h2>Opções</h2>
        <div class="opcoes">
          <label>Música / Ambiente <input type="range" min="0" max="1" step="0.05" data-opcao="volMusica" value="${o.volMusica}"></label>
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
      const tempoCaptura = (n) => 1 / (R.TAXA_SUCCAO_CERTA * (1 + n * MELHORIAS.succao.porNivel));
      const tempoLuz = (n) => (R.BATERIA_MAX + n * MELHORIAS.bateria.porNivel) / R.GASTO_LANTERNA;
      const angCone = (n) => grau(Math.min(MELHORIAS.cone.maximo, R.ANGULO_CONE + n * MELHORIAS.cone.porNivel));
      const atualTxt = {
        succao: (n) => `captura ${fmtSeg(tempoCaptura(n))}`,
        bateria: (n) => `luz ${fmtSeg(tempoLuz(n))}`,
        cone: (n) => `cone ${angCone(n)}°`,
      };
      const proximoTxt = {
        succao: (n) => `${fmtSeg(tempoCaptura(n))} → ${fmtSeg(tempoCaptura(n + 1))}`,
        bateria: (n) => `${fmtSeg(tempoLuz(n))} → ${fmtSeg(tempoLuz(n + 1))}`,
        cone: (n) => `${angCone(n)}° → ${angCone(n + 1)}°`,
      };
      const linhas = Object.entries(MELHORIAS).map(([k, m]) => {
        const n = p.niveis[k], preco = precoProximo(p, k), max = m.precos.length;
        const botao = preco === null ? '<span class="sub">no máximo</span>'
          : `<button data-acao="comprar" data-melhoria="${k}" ${p.moedas < preco ? 'disabled' : ''}>${proximoTxt[k](n)} · ${preco} moedas</button>`;
        return `<tr><td>${m.nome} ${'●'.repeat(n)}${'○'.repeat(max - n)}</td><td>${atualTxt[k](n)}</td><td>${botao}</td></tr>`;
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
      html = `
        <h2>Pausado</h2>
        <p class="sub">${d.objetivo || ''}</p>
        ${d.aviso ? `<p class="aviso-pausa">${d.aviso}</p>` : ''}
        <div class="pausa-controles">
          <table class="teclas">
            <tr><td>W A S D / Setas</td><td>mover</td><td>Mouse / Q E</td><td>mirar</td></tr>
            <tr><td>Clique / Espaço</td><td>aspirar</td><td>Shift</td><td>esquiva</td></tr>
            <tr><td>L</td><td>lanterna</td><td>C</td><td>mapa</td></tr>
            <tr><td>Esc / Enter</td><td>continuar</td><td>N</td><td>som</td></tr>
          </table>
        </div>
        <div class="botoes">
          <button data-acao="continuar" class="destaque">Continuar<small>Enter / Esc</small></button>
          <button data-acao="opcoes">Opções<small>som e qualidade</small></button>
          <button data-acao="sandbox">${d.sandbox ? 'Recomeçar Sandbox' : 'Sandbox'}<small>B${d.noite ? ' (2× na Noite)' : ''}</small></button>
          <button data-acao="menu">Menu<small>Backspace${d.noite ? ' (2× na Noite)' : ''}</small></button>
        </div>`;
    } else {
      const venceu = tipo === 'vitoria';
      const linhas = d.placar.itens.map((i) => `<tr><td>${i.rotulo}</td><td>${i.conta}</td><td>${i.valor}</td></tr>`).join('');
      const notaTopo = d.nota
        ? `<div class="nota-bloco"><span class="nota nota-${d.nota.nota}" title="${d.nota.pontos} de 100">${d.nota.nota}</span><div class="sub">${d.nota.pontos} / 100 pontos de desempenho</div></div>`
        : '';
      const botoesFim = d.podeRecomecarAla
        ? `<div class="botoes">
            <button data-acao="recomecar-ala" class="destaque">Recomeçar a ala<small>${d.nomeAla || '1ª sala da ala atual'}</small></button>
            <button data-acao="noite">Recomeçar a noite<small>voltar ao Vestíbulo</small></button>
            <button data-acao="oficina">Oficina<small>${d.moedas?.total ?? 0} moedas</small></button>
            <button data-acao="menu">Menu<small>Backspace</small></button>
          </div>`
        : `<div class="botoes">
            <button data-acao="${d.modo === 'noite' ? 'noite' : 'jogar'}" class="destaque">Jogar de novo<small>Enter</small></button>
            ${d.moedas ? `<button data-acao="oficina">Oficina<small>${d.moedas.total} moedas</small></button>` : ''}
            <button data-acao="menu">Menu<small>Backspace</small></button>
          </div>`;
      html = `
        <h2 class="${venceu ? 'vitoria' : 'derrota'}">${venceu ? 'Vitória!' : 'Fim de jogo'}</h2>
        ${notaTopo}
        <p class="sub">${d.motivo}</p>
        <table class="placar">${linhas}<tr class="total"><td>Total</td><td></td><td>${d.placar.total}</td></tr></table>
        <p class="recorde">${d.usouCheckpoint ? `Checkpoint usado · Recorde: ${d.recorde}` : d.novoRecorde ? 'Novo recorde!' : `Recorde: ${d.recorde}`}</p>
        ${d.moedas ? `<p class="sub">Moedas nesta noite: <b>${d.moedas.noite}</b> · total: <b>${d.moedas.total}</b></p>` : ''}
        ${botoesFim}`;
    }
    this.telaAtual = tipo;
    $('tela-conteudo').innerHTML = html;
    $('tela').classList.add('visivel');
  }
}
