import * as THREE from 'three';
import { REGRAS as R, TIPOS, analisarMira, placarFinal, notaFinal, efeitosMelhorias, segundosExibidos, definirAnguloCone } from './regras.js';
import { ParticulasSuccao } from './Particulas.js';
import { Tutorial, tutorialFeito } from './Tutorial.js';
import { criarSala } from './Sala.js';
import { SALAS_DA_NOITE } from './noites.js';
import { carregarProgresso, ganharMoeda } from './progresso.js';
import { texturaGema, texturaMoeda, texturaSerrilha, comRepeticao, materialTexturizado } from './texturas.js';

const { damp, smoothstep, lerp, clamp } = THREE.MathUtils;
const ATIVOS = new Set(['cacando', 'recuando', 'preparando', 'investida']);
const _bocal = new THREE.Vector3();
// gema lapidada (corte brilhante simplificado): ponta do pavilhão, cintura, coroa e mesa, 8 facetas
const GEO_GEMA = new THREE.LatheGeometry([[0, -0.2], [0.17, 0], [0.17, 0.03], [0.1, 0.1], [0, 0.1]]
  .map(([x, y]) => new THREE.Vector2(x, y)), 8);
const TEX_GEMA = texturaGema();
const GEO_MOEDA = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 40).rotateX(Math.PI / 2);   // em pé, girando
const COR_GEMA_LENCOL = new THREE.Color(0xffffff);
// materiais da moeda, compartilhados por todas (grupos do cilindro: borda, face, verso)
const MAT_MOEDA = (() => {
  const face = texturaMoeda(), serrilha = comRepeticao(texturaSerrilha(), 48, 1);
  face.center.set(0.5, 0.5); face.rotation = Math.PI / 2;   // as tampas do cilindro deitado giram a imagem: endireita o desenho
  const metal = { metalness: 0.35, roughness: 0.35, emissive: 0xffc04a, emissiveIntensity: 0.35 };
  const faceMat = materialTexturizado(face, { ...metal, emissiveMap: face, relevo: 1.2 });
  return [materialTexturizado(serrilha, { ...metal, emissiveMap: serrilha }), faceMat, faceMat];
})();
const _vela = new THREE.Vector3();
const COR_PUXAO_CERTO = new THREE.Color(0x7cff9e);
const sortear = ([a, b]) => a + Math.random() * (b - a);
const _quat = new THREE.Quaternion();

// Rota de um fantasma que sai de um quadro: começa na tela (origem) e avança
// para dentro da sala até `saida`, na altura ALTURA_FANTASMA.
function rotaDoQuadro(quadro, origem, saida) {
  const n = new THREE.Vector3(0, 0, 1).applyQuaternion(quadro.getWorldQuaternion(_quat));   // para dentro da sala
  quadro.getWorldPosition(origem).addScaledVector(n, R.DENTRO_QUADRO);
  saida.copy(origem).addScaledVector(n, R.SAIDA_QUADRO).setY(R.ALTURA_FANTASMA);
}
// gira o ângulo a em direção a b, no máximo `max` rad (pelo caminho mais curto)
function girarPara(a, b, max) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + Math.max(-max, Math.min(max, d));
}

// Seta plana no chão (apontando para +Z local), mostrada sob o fantasma aspirado
function geometriaSeta() {
  const s = new THREE.Shape();
  s.moveTo(-0.12, -0.45); s.lineTo(0.12, -0.45); s.lineTo(0.12, 0.05); s.lineTo(0.3, 0.05);
  s.lineTo(0, 0.5); s.lineTo(-0.3, 0.05); s.lineTo(-0.12, 0.05); s.closePath();
  return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2);   // +Y da forma → +Z do mundo, deitada no chão
}

// recorde de cada modo: Desafio rápido (60 s) e Noite
const CHAVE_RECORDE = { desafio: 'mansao_recorde', noite: 'mansao_recorde_noite' };
const CHAVE_DICAS = 'mansao_dicas';
const CHAVE_DICAS_CTX = 'mansao_dicas_ctx';
const MAX_DICA_CTX = 3;   // cada dica situacional para de aparecer depois de seguida N vezes
const DICAS_PRIMEIRO = {
  timido:   'Tímido: foge da luz — encurrale-o num canto',
  sombra:   'Sombra: quase invisível fora da luz — siga o sussurro',
  blindado: 'Blindado: pegue-o por trás ou esquente o escudo com a luz',
  lencol:   'Móvel coberto: aspire o lençol na luz por 1 s para revelar prêmios',
  bateria:  'Bateria baixa: L economiza energia · recarregue na tomada junto à entrada',
  porta:    'Porta de saída aberta! Aproxime-se dela para seguir à próxima sala',
};
function lerRecorde(modo) {
  try { return Number(localStorage.getItem(CHAVE_RECORDE[modo])) || 0; } catch { return 0; }
}
function salvarRecorde(modo, v) {
  try { localStorage.setItem(CHAVE_RECORDE[modo], String(v)); } catch { /* sem armazenamento */ }
}
function lerDicasVistas() {
  try { return new Set(JSON.parse(localStorage.getItem(CHAVE_DICAS) || '[]')); } catch { return new Set(); }
}
function salvarDicasVistas(s) {
  try { localStorage.setItem(CHAVE_DICAS, JSON.stringify([...s])); } catch { /* sem armazenamento */ }
}
function lerDicasCtx() {
  try { return JSON.parse(localStorage.getItem(CHAVE_DICAS_CTX) || '{}'); } catch { return {}; }
}
function salvarDicasCtx(c) {
  try { localStorage.setItem(CHAVE_DICAS_CTX, JSON.stringify(c)); } catch { /* sem armazenamento */ }
}

export class Jogo {
  // salao: a sala do Desafio rápido, Sandbox e tutorial (nunca descartada);
  // luzes: pool fixo de luzes (Sala.criarLuzes); fantasmas: pool de 4, reconfigurado por sala
  constructor({ scene, salao, luzes, zelador, fantasmas, chefe, hud, som, opcoes }) {
    Object.assign(this, { scene, salao, luzes, zelador, fantasmas, chefe, hud, som, opcoes });
    this.pool = [...fantasmas, chefe];   // todos os fantasmas que existem na cena
    this.ativos = fantasmas;             // os da sala atual (um por quadro)
    this.todos = [...fantasmas, chefe];  // ativos + Chefe
    this.sala = salao;
    salao.ativar();

    for (const f of fantasmas) f.jg = { origem: new THREE.Vector3(), saida: new THREE.Vector3(), liberarEm: Infinity, quadro: null };
    chefe.jg = { origem: new THREE.Vector3(0, -1.2, 0), saida: new THREE.Vector3(0, 2.8, 0), liberarEm: Infinity, quadro: null };
    chefe.jg.origem0 = chefe.jg.origem.clone();   // o Chefe sobe do chão; na fase C sai pelos quadros
    chefe.jg.saida0 = chefe.jg.saida.clone();

    // malhas do zelador que piscam durante a invulnerabilidade (o cone de luz fica de fora)
    this.malhasZelador = [];
    zelador.traverse((o) => { if (o.isMesh && o !== zelador.cone && o !== zelador.contorno) this.malhasZelador.push(o); });

    // seta da direção de puxão (uma por fantasma; desenhada por cima de tudo)
    const geoSeta = geometriaSeta();
    for (const f of this.pool) {
      const seta = new THREE.Mesh(geoSeta, new THREE.MeshBasicMaterial({
        color: f.cor, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
      seta.name = 'Seta de puxão: ' + f.name;
      seta.renderOrder = 10;
      seta.visible = false;
      seta.scale.setScalar(f.escalaBase);
      scene.add(seta);
      f.jg.seta = seta;
      f.jg.dirPuxao = new THREE.Vector3();
    }

    this.particulas = new ParticulasSuccao(scene);
    this.gemas = [];
    this.empurrao = new THREE.Vector3();
    this.empurraoPendente = new THREE.Vector3();   // aplicado depois da pausa de impacto
    this.dirEsquiva = new THREE.Vector3();
    this.dirDano = { x: 0, y: 0 };  // direção do último golpe em relação ao zelador (vinheta direcional)
    this.modo = 'desafio';          // 'desafio' (60 s, no salão) ou 'noite' (sala por sala)
    this.progresso = carregarProgresso();   // moedas e melhorias da Oficina (valem na Noite)
    this.dicasVistas = lerDicasVistas();
    this.dicasCtx = lerDicasCtx();
    this.dicaTemp = null;           // { texto, t } na faixa inferior, respeitando pausa
    this.avisosAgendados = [];      // { em, texto, dur, tipo } no relógio do jogo
    this.recorde = lerRecorde('desafio');
    this.noite = null;              // Noite em andamento: { i, inicioAla, ala, rotulo, usouCheckpoint }
    this.transicao = null;          // troca de sala em andamento: { t, destino, trocou }
    this.reposicionarCamera = false;
    this.fimEmMs = 0;
    this.alvoCabo = null;
    this.sandbox = false;
    this.tutorial = null;           // Tutorial em andamento ("Treino")
    this.congelado = false;         // Sandbox: fantasmas param de se mover (tecla F)

    this.#resetar();
    this.estado = 'menu';
    this.mostrarMenu();
    this.hud.atualizar(this);
  }

  // ------------------------------------------------------------ partida
  get jogando() { return this.estado === 'jogando'; }
  // pausa e mapa congelam a simulação e as animações
  get parado() { return this.estado === 'pausa' || this.estado === 'mapa'; }
  // Sandbox e tutorial: sem cronômetro, sem perder vida e sem fim de partida
  get treino() { return this.sandbox || !!this.tutorial; }

  mostrarMenu() {
    this.hud.mostrarTela('menu', { recorde: lerRecorde('desafio'), recordeNoite: lerRecorde('noite'), tutorialFeito: tutorialFeito(),
      moedas: this.progresso.moedas });
  }

  #sairDoTutorial() {
    this.tutorial = null;
    this.hud.silenciar = false;
    this.hud.dica(null);
  }

  // trava de 0,8 s após fim de partida para evitar reinício acidental
  get podeConfirmarFim() { return performance.now() - this.fimEmMs >= R.ATRASO_FIM * 1000; }

  mostrarDicaUnica(chave, dur = 4.5) {
    const texto = DICAS_PRIMEIRO[chave];
    if (!texto || this.dicasVistas.has(chave) || this.tutorial) return;
    this.dicasVistas.add(chave);
    salvarDicasVistas(this.dicasVistas);
    this.dicaTemp = { texto, t: dur };
  }

  #registrarDicaCtx(chave) {
    const atual = this.dicasCtx[chave] ?? 0;
    if (atual < MAX_DICA_CTX) {
      this.dicasCtx[chave] = atual + 1;
      salvarDicasCtx(this.dicasCtx);
    }
  }

  // Enter / clique na tela: começa, continua ou reinicia
  acaoPrincipal() {
    this.som.iniciar();
    if (this.estado === 'menu') tutorialFeito() ? this.reiniciar() : this.iniciarTutorial();
    else if (this.estado === 'vitoria' || this.estado === 'derrota') {
      if (!this.podeConfirmarFim) return;
      this.modo === 'noite' ? this.iniciarNoite() : this.reiniciar();
    } else if (this.estado === 'pausa') this.continuar();
  }

  // Desafio rápido: 60 s no salão
  reiniciar() {
    this.som.iniciar();
    this.sandbox = false;
    this.modo = 'desafio';
    this.#sairDoTutorial();
    this.#resetar();
    this.estado = 'jogando';
    this.hud.esconderTela();
    this.hud.mensagem('Capture os 4 fantasmas dos quadros!', 2.2);
    this.som.inicio();
    this.som.tocarMusica(true);
  }

  // ------------------------------------------------------------ noite
  // Uma Noite: as salas de noites.js, uma por vez, sem cronômetro.
  // deCheckpoint = true: recomeça na primeira sala da ala atual (não grava recorde).
  iniciarNoite(indiceSala = 0, deCheckpoint = false) {
    this.som.iniciar();
    this.sandbox = false;
    this.#sairDoTutorial();
    this.modo = 'noite';
    this.#resetar();
    const info = SALAS_DA_NOITE[indiceSala] ?? SALAS_DA_NOITE[0];
    this.noite = { i: indiceSala, inicioAla: info.inicioAla, ala: info.ala, rotulo: '', usouCheckpoint: deCheckpoint };
    // melhorias compradas na Oficina: sucção, bateria máxima e cone
    this.efeitos = efeitosMelhorias(this.progresso.niveis);
    this.bateria = this.bateriaMax = this.efeitos.bateriaMax;
    this.#aplicarCone();              // a bateria e o cone melhorado passam a valer
    this.#irParaSala(indiceSala);
    this.estado = 'jogando';
    this.hud.esconderTela();
    this.som.inicio();
    this.som.tocarMusica(true);
  }

  // Checkpoint: volta à primeira sala da ala atual com vida e bateria cheias
  recomecarAla() {
    const inicio = this.noite?.inicioAla ?? 0;
    this.iniciarNoite(inicio, true);
  }

  // monta a sala i da Noite (a anterior é descartada) e põe o zelador na porta de entrada
  #irParaSala(i) {
    const { ala, inicioAla, n, total, config } = SALAS_DA_NOITE[i];
    this.noite.i = i;
    this.noite.inicioAla = inicioAla;
    this.noite.ala = ala;
    this.noite.rotulo = config.chefe ? config.nome : `${config.nome} ${n}/${total}`;
    this.#entrarSala(criarSala(config, this.luzes));
    this.hud.mensagem(`${ala} · ${config.nome}`, 2.4);
  }

  // Troca a sala da cena: a nova recebe as luzes do pool antes de a antiga sair,
  // então o número de luzes nunca muda. O salão só é escondido; as outras, descartadas.
  #trocarSala(nova) {
    const antiga = this.sala;
    if (!nova.grupo.parent) this.scene.add(nova.grupo);
    nova.grupo.visible = true;
    nova.ativar();
    if (antiga !== nova) {
      if (antiga === this.salao) antiga.grupo.visible = false;
      else { this.scene.remove(antiga.grupo); antiga.dispose(); }
    }
    this.sala = nova;
  }

  // Põe a sala em cena com os seus fantasmas (um por quadro) e o zelador na entrada
  #entrarSala(sala) {
    this.#trocarSala(sala);
    const tipos = sala.config.fantasmas;
    this.ativos = this.fantasmas.slice(0, tipos.length);
    this.todos = [...this.ativos, this.chefe];
    this.fantasmas.forEach((f, i) => {
      const g = f.jg;
      g.dir = new THREE.Vector3();
      if (i >= tipos.length) {      // fantasma do pool sem quadro nesta sala: fora de jogo, luz em zero
        g.estado = 'inativo'; g.liberarEm = Infinity; g.seta.visible = false;
        f.aspirado = false; f.mostrarCorpo(false);
        if (f.luz) f.luz.intensity = 0;
        return;
      }
      f.definirTipo(tipos[i]);
      g.seta.material.color.copy(f.cor);
      g.quadro = sala.quadros[i];
      rotaDoQuadro(g.quadro, g.origem, g.saida);
      this.#reporFantasma(f, this.relogio + R.LIBERACAO[i]);
    });
    this.chefe.jg.dir = new THREE.Vector3();
    this.#reporFantasma(this.chefe, Infinity);
    this.chefeEm = Infinity;

    const z = this.zelador, ini = sala.config.inicio, e = sala.entrada;
    if (ini) { z.position.set(ini.x, 0, ini.z); z.rotation.y = ini.yaw; }
    else {
      z.position.copy(e.pos).addScaledVector(e.normal, R.ENTRAR_SALA);
      sala.colidir(z.position, R.RAIO_ZELADOR);
      z.rotation.y = Math.atan2(e.normal.x, e.normal.z);
    }
    this.reposicionarCamera = true;
    z.velocidade = 0;
    for (const gm of this.gemas) this.scene.remove(gm.malha);
    this.gemas = [];
    this.particulas.limpar();
    sala.restaurar();
    this.esperaInterruptor = 0;
  }

  // Escurece a tela, troca de sala no meio e clareia de novo (o jogo fica parado)
  #atualizarTransicao(dt) {
    const tr = this.transicao, D = R.DURACAO_TRANSICAO;
    tr.t += dt;
    if (!tr.trocou && tr.t >= D) { tr.trocou = true; this.#irParaSala(tr.destino); }
    this.hud.escurecer(tr.t < D ? tr.t / D : Math.max(0, 2 - tr.t / D));
    if (tr.t >= 2 * D) this.transicao = null;
  }

  // ------------------------------------------------------------ sandbox
  iniciarSandbox() {
    this.som.iniciar();
    this.#sairDoTutorial();
    this.modo = 'desafio';
    this.sandbox = true;
    this.#resetar();
    this.estado = 'jogando';
    this.hud.esconderTela();
    this.hud.mensagem('Sandbox: sem tempo e sem dano · J = Chefe · F = congelar', 3);
    this.som.inicio();
    this.som.tocarMusica(true);
  }

  // ------------------------------------------------------------ tutorial
  // Todos os fantasmas ficam nos quadros; o Tutorial solta um de cada vez.
  iniciarTutorial() {
    this.som.iniciar();
    this.sandbox = false;
    this.modo = 'desafio';
    this.#resetar();
    for (const f of this.todos) f.jg.liberarEm = Infinity;
    this.tutorial = new Tutorial(this);
    this.hud.silenciar = true;
    this.estado = 'jogando';
    this.hud.esconderTela();
    this.som.inicio();
    this.som.tocarMusica(true);
    this.tutorial.iniciar();
  }

  // Tutorial: solta o fantasma i "manso" (parado e sem dano)
  soltarManso(i) {
    const f = this.fantasmas[i];
    this.#reporFantasma(f, this.relogio);
    f.jg.manso = true;
    return f;
  }

  // Tutorial: devolve um fantasma ao quadro sem soltá-lo de novo
  recolher(f) { this.#reporFantasma(f, Infinity); }

  // Tutorial: Chefe com investida mais lenta
  despertarChefeLento() {
    this.#reporFantasma(this.chefe, Infinity);
    this.chefe.jg.velInvestida = R.VEL_INVESTIDA * R.FATOR_INVESTIDA_TUTORIAL;
    this.#despertarChefe();
  }

  concluirTutorial() {
    this.#sairDoTutorial();
    this.voltarAoMenu();
  }

  voltarAoMenu() {
    this.sandbox = false;
    this.modo = 'desafio';
    this.#sairDoTutorial();
    this.#resetar();
    this.estado = 'menu';
    this.mostrarMenu();
    this.hud.atualizar(this);
    this.som.pausarMusica();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // Sandbox: chama o Chefe a qualquer momento (J)
  despertarChefeAgora() {
    if (!this.sandbox || !this.jogando) return;
    const e = this.chefe.jg.estado;
    if (e !== 'oculto' && e !== 'contido') return;   // já está em cena
    this.#reporFantasma(this.chefe, Infinity);
    this.#despertarChefe();
  }

  // Sandbox: congela/descongela o movimento dos fantasmas (F)
  alternarCongelar() {
    if (!this.sandbox || !this.jogando) return;
    this.congelado = !this.congelado;
    this.hud.mensagem(this.congelado ? 'Fantasmas congelados' : 'Fantasmas livres', 1.2);
  }

  mostrarPausa(aviso = '') {
    const objetivo = this.tutorial ? 'Complete os passos do Treino'
      : this.sandbox ? 'Modo livre · experimente os controles e os fantasmas'
      : this.noite ? `Noite — ${this.noite.ala} · ${this.sala.config.nome}: capture os fantasmas e siga pela porta`
      : `Desafio rápido — capture os 4 fantasmas e o Chefe em ${R.TEMPO_PARTIDA} s`;
    this.hud.mostrarTela('pausa', { sandbox: this.sandbox, noite: !!this.noite, objetivo, aviso });
  }

  pausar() {
    if (!this.jogando) return;
    this.estado = 'pausa';
    this.pausadoEm = performance.now();
    this.zelador.succao = false;
    this.som.aspirador(false, false);
    this.som.pausarMusica();
    this.mostrarPausa();
  }

  continuar() {
    if (this.estado !== 'pausa') return;
    this.estado = 'jogando';
    this.hud.esconderTela();
    this.som.tocarMusica();
  }

  // Mapa (fora do modo desenvolvedor, tecla C): a vista do topo com o jogo parado
  abrirMapa() {
    if (!this.jogando) return false;
    this.estado = 'mapa';
    this.zelador.succao = false;
    this.som.aspirador(false, false);
    this.hud.dica('Mapa · C volta ao jogo');
    return true;
  }

  fecharMapa() {
    if (this.estado !== 'mapa') return false;
    this.estado = 'jogando';
    this.hud.dica(this.tutorial?.fraseAtual ?? null);
    return true;
  }

  alternarPausa() { if (this.jogando) this.pausar(); else this.continuar(); }

  // devolve um fantasma ao quadro (ou ao chão, o Chefe), pronto para surgir em `liberarEm`
  #reporFantasma(f, liberarEm) {
    const g = f.jg;
    Object.assign(g, { estado: 'oculto', t: 0, hp: f.chefe ? R.HP_CHEFE : R.HP_FANTASMA, exposicao: 0, atordoado: 0, ataque: 4, liberarEm,
      puxando: false, trocaPuxao: 0, reacao: 0, tensao: 0, certo: false, errou: false, tempoAspirando: 0, tempoCerto: 0, ultimaTaxa: 0,
      ultimoD: 0, ultimoCos: 0, ultimoDentro: false,
      manso: false, velInvestida: R.VEL_INVESTIDA, desviou: false, naLuz: false, vis: 1, yaw: 0, calor: 0, semEscudo: 0 });
    f.definirVisibilidade(1);
    f.aquecerEscudo(0);
    g.seta.visible = false;
    g.hpMax = g.hp;
    if (f.chefe) {
      Object.assign(g, { fase: 'A', invulFase: 0, proxTeleporte: Infinity, quadro: null });
      g.origem.copy(g.origem0); g.saida.copy(g.saida0);
      this.#restaurarLuzes();
    }
    f.position.copy(g.origem);
    f.alturaBase = g.origem.y;
    f.scale.setScalar(0.001);
    f.atordoado = 0; f.progressoExposicao = 0; f.aspirado = false;
    f.mostrarCorpo(false);
    if (f.luz) f.luz.intensity = 0;
    this.#brilhoQuadro(f, 0);
  }

  // Nova partida no salão (a Noite troca de sala logo depois, em #irParaSala)
  #resetar() {
    const z = this.zelador;
    this.congelado = false;
    this.noite = null;
    this.transicao = null;
    this.alvoCabo = null;
    this.dicaTemp = null;
    this.avisosAgendados = [];
    this.hud.limparMensagens?.();
    this.hud.escurecer(0);
    this.recorde = lerRecorde(this.modo);
    this.tempoTotal = R.TEMPO_PARTIDA + (this.opcoes.assistido ? R.TEMPO_EXTRA_ASSISTIDO : 0);
    this.tempoRestante = this.tempoTotal;
    this.relogio = 0;                 // s desde o início da partida
    this.vida = R.VIDA_MAX;
    this.vidaPerdida = 0;             // soma do dano levado (as curas não descontam; usado na nota)
    this.efeitos = efeitosMelhorias(null);   // sem melhorias (só a Noite usa as da Oficina)
    this.bateriaMax = this.efeitos.bateriaMax;
    this.bateria = this.bateriaMax;   // carga da lanterna (só gasta na Noite)
    this.lanternaAcesa = true;
    this.carregando = false;          // parado junto a uma tomada
    this.pontos = 0;
    this.capturas = 0;
    this.gemasColetadas = 0;
    this.moedas = 0;                  // moedas desta partida (achadas sob lençóis e cortinas, na Noite)
    this.avisouVela = false;
    this.avisouBlindado = false;      // dica do escudo (1ª luz de frente) e aviso de escudo caído
    this.avisouEscudo = false;
    this.perfeitas = 0;
    this.desvios = 0;                 // investidas do Chefe terminadas com uma esquiva no meio
    this.fps = { soma: 0, n: 0, min: Infinity };   // desempenho da partida (amostras de 0,5 s)
    this.chefeCapturado = false;
    this.chefeEm = Infinity;          // relógio em que o Chefe desperta
    this.fimEm = Infinity;            // relógio em que a vitória é declarada (após a animação)
    this.invulneravel = 0;
    this.hitstop = 0;                 // quadros restantes da pausa de impacto
    this.esquiva = 0;
    this.recargaEsquiva = 0;
    this.tremor = 0;                  // tremor de câmera (0..1)
    this.flashDano = 0;               // vinheta vermelha (0..1)
    this.dirDano = { x: 0, y: 0 };
    this.alvo = null;                 // fantasma sendo aspirado (para o HUD)
    this.ultimoTique = Infinity;
    this.empurrao.set(0, 0, 0);

    this.#aplicarCone();
    z.mostrarBateria(null);
    z.succao = false;
    this.malhasZelador.forEach((m) => (m.visible = true));
    z.contorno.visible = false;

    this.#entrarSala(this.salao);     // zelador no centro, olhando para o Norte
    this.som.aspirador(false, false);
  }

  // amostra de FPS (média de 0,5 s) enquanto se joga; o resumo sai no console ao fim
  registrarFps(v) {
    this.fps.soma += v; this.fps.n++;
    this.fps.min = Math.min(this.fps.min, v);
  }

  #fim(venceu, motivo) {
    this.#restaurarLuzes();
    const { soma, n, min } = this.fps;
    if (n) console.log(`Desempenho da partida: média ${(soma / n).toFixed(1)} fps · mínimo ${min.toFixed(1)} fps (${n} amostras de 0,5 s)`);
    this.estado = venceu ? 'vitoria' : 'derrota';
    this.fimEmMs = performance.now();
    this.zelador.succao = false;
    this.alvo = null;
    this.alvoCabo = null;
    this.dicaTemp = null;
    this.hud.dica(null);
    this.som.aspirador(false, false);
    for (const f of this.todos) f.aspirado = false;
    const noite = this.modo === 'noite';
    const tempoSemAssistido = Math.max(0, this.tempoRestante - (this.opcoes.assistido ? R.TEMPO_EXTRA_ASSISTIDO : 0));
    const placar = placarFinal({
      capturas: this.capturas, chefe: this.chefeCapturado, gemas: this.gemasColetadas, perfeitas: this.perfeitas,
      tempoRestante: noite ? 0 : tempoSemAssistido, venceu, semTempo: noite,
    });
    this.pontos = placar.total;
    const usouCheckpoint = !!(noite && this.noite?.usouCheckpoint);
    const novoRecorde = !usouCheckpoint && placar.total > this.recorde;
    if (novoRecorde) { this.recorde = placar.total; salvarRecorde(this.modo, placar.total); }
    this.som.pausarMusica();
    venceu ? this.som.vitoria() : this.som.derrota();
    const nota = venceu ? notaFinal({
      tempoRestante: noite ? null : tempoSemAssistido,
      vidaPerdida: this.vidaPerdida, perfeitas: this.perfeitas,
      capturas: this.capturas + (this.chefeCapturado ? 1 : 0),
    }) : null;
    this.hud.mostrarTela(this.estado, {
      placar, motivo, recorde: this.recorde, novoRecorde, nota, usouCheckpoint,
      modo: this.modo,
      podeRecomecarAla: noite && !venceu,
      nomeAla: this.noite?.ala ?? '',
      moedas: noite ? { noite: this.moedas, total: this.progresso.moedas } : null,
    });
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // ------------------------------------------------------------ laço
  // entrada: { dir: Vector3 unitário (ou zero) no plano XZ, succao: bool, esquivar: bool }
  atualizar(dt, t, entrada) {
    if (this.parado) return;                        // tudo congelado

    if (!this.jogando) {                            // menu / fim: só animações ociosas
      this.hud.atualizarTemporizadores?.(dt);
      this.zelador.succao = false;
      this.zelador.velocidade = damp(this.zelador.velocidade, 0, 10, dt);
      for (const f of this.todos) if (f.corpoVisivel) f.atualizar(dt, t);
      this.#atualizarGemas(dt, t, false);
      this.particulas.atualizar(dt, this.#posBocal());
      this.tremor = Math.max(0, this.tremor - dt * 2);
      this.flashDano = Math.max(0, this.flashDano - dt * 2);
      return;
    }

    // pausa de impacto: a simulação fica parada alguns quadros e só então vem o empurrão
    if (this.hitstop > 0) {
      if (--this.hitstop === 0) this.empurrao.copy(this.empurraoPendente);
      this.hud.atualizar(this);
      return;
    }

    if (this.transicao) { this.#atualizarTransicao(dt); this.hud.atualizarTemporizadores?.(dt); this.hud.atualizar(this); return; }

    this.relogio += dt;
    this.hud.atualizarTemporizadores?.(dt);
    // dispara avisos agendados no relógio do jogo (respeitam a pausa)
    for (let i = this.avisosAgendados.length - 1; i >= 0; i--) {
      if (this.relogio >= this.avisosAgendados[i].em) {
        const av = this.avisosAgendados.splice(i, 1)[0];
        this.hud.mensagem(av.texto, av.dur, av.tipo);
      }
    }
    if (!this.chefeCapturado && !this.treino && !this.noite) this.tempoRestante -= dt;
    this.invulneravel = Math.max(0, this.invulneravel - dt);
    this.tremor = Math.max(0, this.tremor - dt * 2.2);
    this.flashDano = Math.max(0, this.flashDano - dt * 1.8);

    this.#moverZelador(dt, entrada);
    this.zelador.succao = entrada.succao;
    if (entrada.lanterna) this.alternarLanterna();
    this.#atualizarBateria(dt);

    // fantasmas: escolhe no máximo 1 alvo para o cabo de guerra (o mais centralizado no cone)
    this.alvo = null;
    this.puxandoContra = false;
    this.#escolherAlvoCabo(entrada);
    for (const f of this.todos) this.#atualizarFantasma(f, dt, t, entrada);
    this.#separarFantasmas();
    if (this.relogio >= this.chefeEm) { this.chefeEm = Infinity; this.#despertarChefe(); }

    this.#piscarArandelas();
    this.#atualizarCenario(dt, entrada);
    // Noite: com a porta de saída aberta, chegar perto dela leva à próxima sala
    const porta = this.sala.saida;
    if (this.noite && this.sala.saidaAberta && this.zelador.position.distanceTo(porta.pos) < R.DIST_PORTA)
      this.transicao = { t: 0, destino: this.noite.i + 1, trocou: false };
    this.#atualizarGemas(dt, t, true);
    this.particulas.atualizar(dt, this.#posBocal());
    this.som.aspirador(entrada.succao, !!this.alvo);

    this.zelador.mostrarVida(this.vida / R.VIDA_MAX);
    this.zelador.mostrarBateria(this.noite ? this.bateria / this.bateriaMax : null);
    this.tutorial?.atualizar(dt);
    this.#atualizarDica(dt, entrada);

    // invulnerabilidade: o zelador pisca 8 vezes por segundo ou, com "Reduzir piscadas",
    // fica com um contorno fixo semitransparente
    const invul = this.invulneravel > 0, reduzir = this.opcoes.reduzirPiscadas;
    const piscando = invul && !reduzir && Math.floor(this.invulneravel * 16) % 2 === 0;
    this.malhasZelador.forEach((m) => (m.visible = !piscando));
    this.zelador.contorno.visible = invul && reduzir;

    // tique-taque nos últimos 10 s
    const s = segundosExibidos(this.tempoRestante);
    if (!this.noite && s <= 10 && s < this.ultimoTique && !this.chefeCapturado) { this.ultimoTique = s; if (s > 0) this.som.tique(); }

    // fim de jogo (não existe no Sandbox nem no tutorial)
    if (this.treino) { /* sem vitória nem derrota */ }
    else if (this.relogio >= this.fimEm) this.#fim(true, 'Todos os fantasmas foram capturados!');
    else if (this.vida <= 0) this.#fim(false, 'O zelador desmaiou de susto — a vida chegou a zero.');
    else if (!this.noite && this.tempoRestante <= 0) { this.tempoRestante = 0; this.#fim(false, 'O tempo acabou — os fantasmas dominaram a mansão.'); }

    this.hud.atualizar(this);
  }

  // ------------------------------------------------------------ zelador
  // Único lugar que decide o ângulo do cone da lanterna: muda a SpotLight (o que se vê)
  // e o teste de captura (regras.js) sempre juntos.
  // Também decide a intensidade: lanterna desligada = 0; sem bateria (Noite) = fraca e a 18°.
  #aplicarCone() {
    this.luzFraca = !!this.noite && this.bateria <= 0;
    const base = this.efeitos.anguloCone;   // 28°, ou mais com a melhoria do cone (Noite)
    const angulo = this.luzFraca ? R.ANGULO_FRACO : this.opcoes.assistido ? Math.max(base, R.ANGULO_ASSISTIDO) : base;
    definirAnguloCone(angulo);
    this.zelador.ajustarCone(angulo, !this.lanternaAcesa ? 0 : this.luzFraca ? R.FATOR_LUZ_FRACA : 1);
    this.zelador.lanternaAcesa = this.lanternaAcesa;
  }

  // Escolhe no máximo 1 fantasma para o cabo de guerra (o mais centralizado no cone)
  #escolherAlvoCabo(entrada) {
    const z = this.zelador;
    let melhor = null, melhorCos = -Infinity, anteriorValido = false;
    for (const f of this.todos) {
      const g = f.jg;
      if (!ATIVOS.has(g.estado)) { g.ultimoD = Infinity; g.ultimoCos = -1; g.ultimoDentro = false; continue; }
      const mira = analisarMira(z.position.x, z.position.z, z.rotation.y, f.position.x, f.position.z);
      g.ultimoD = mira.d; g.ultimoCos = mira.cos; g.ultimoDentro = mira.dentro;
      const elegivel = entrada.succao && g.atordoado > 0 && z.spot.visible && this.lanternaAcesa
        && mira.dentro && g.estado !== 'investida' && !(f.chefe && g.invulFase > 0);
      if (!elegivel) continue;
      if (f === this.alvoCabo) anteriorValido = true;
      if (mira.cos > melhorCos) { melhorCos = mira.cos; melhor = f; }
    }
    if (!entrada.succao) this.alvoCabo = null;
    else if (!anteriorValido) this.alvoCabo = melhor;
  }

  // Faixa de dica contextual (H7): 1 linha no rodapé que se adapta a teclado ou controle
  #atualizarDica(dt, entrada) {
    if (this.tutorial) return;   // tutorial controla a própria frase
    if (this.dicaTemp) {
      this.dicaTemp.t -= dt;
      if (this.dicaTemp.t > 0) { this.hud.dica(this.dicaTemp.texto); return; }
      this.dicaTemp = null;
    }
    const pad = !!entrada.temControle;
    const k = (tec, btn) => `<kbd>${pad ? btn : tec}</kbd>`;
    const ctx = this.dicasCtx;
    let html = null;
    if (this.chefe.jg.estado === 'preparando' && (ctx.esquivar ?? 0) < MAX_DICA_CTX) {
      html = `${k('Shift', 'A')} desvia da investida do Chefe`;
    } else if (this.alvo) {
      if ((ctx.puxar ?? 0) < MAX_DICA_CTX) {
        html = `segure ${k('Espaço', 'RT')} aspirando · ande para onde a seta aponta ${k('W A S D', 'LS')}`;
      }
      if (this.puxandoContra && !this._contouPuxar) { this._contouPuxar = true; this.#registrarDicaCtx('puxar'); }
    } else {
      this._contouPuxar = false;
      const atordoadoNoCone = this.todos.some((f) => ATIVOS.has(f.jg.estado) && f.jg.atordoado > 0 && f.jg.ultimoDentro && this.lanternaAcesa);
      if (atordoadoNoCone && (ctx.aspirar ?? 0) < MAX_DICA_CTX) {
        html = `fantasma atordoado · segure ${k('Espaço', 'RT')} ou clique para aspirar`;
      } else if (this.noite && this.lanternaAcesa && this.bateria / this.bateriaMax < 0.3 && (ctx.lanterna ?? 0) < MAX_DICA_CTX) {
        html = `${k('L', 'Y')} economiza bateria · recarregue na tomada ao lado da entrada`;
      }
    }
    this.hud.dicaHtml ? this.hud.dicaHtml(html) : this.hud.dica(html);
  }

  alternarLanterna() {
    this.lanternaAcesa = !this.lanternaAcesa;
    if (!this.lanternaAcesa && this.noite && this.bateria / this.bateriaMax < 0.3) this.#registrarDicaCtx('lanterna');
    this.som.cliqueLanterna();
    this.#aplicarCone();
  }

  // Noite: a lanterna acesa gasta bateria; parado numa tomada, recarrega
  #atualizarBateria(dt) {
    const z = this.zelador;
    this.carregando = false;
    const batBaixa = !!this.noite && this.bateria / this.bateriaMax < 0.3;
    for (const t of this.sala.tomadas) {
      const perto = z.position.distanceTo(t.pos) < R.DIST_TOMADA && z.velocidade < R.VEL_PARADO;
      if (t.definirEstado) t.definirEstado(perto, batBaixa);
      else t.indicador.color.setHex(perto ? 0x7cff9e : 0xffc845);
      this.carregando ||= perto;
    }
    if (!this.noite) return;
    if (this.lanternaAcesa) this.bateria -= R.GASTO_LANTERNA * dt;
    if (this.carregando) this.bateria += R.RECARGA_TOMADA * dt;
    this.bateria = clamp(this.bateria, 0, this.bateriaMax);
    if (this.bateria / this.bateriaMax < 0.3) this.mostrarDicaUnica('bateria', 5);
    if ((this.bateria <= 0) !== this.luzFraca) {
      this.#aplicarCone();
      if (this.luzFraca) this.hud.mensagem('Bateria esgotada! Procure uma tomada ou gemas', 2.2, 'chefe');
    }
  }

  #moverZelador(dt, e) {
    const z = this.zelador;
    this.recargaEsquiva = Math.max(0, this.recargaEsquiva - dt);
    if (e.esquivar && this.recargaEsquiva <= 0) {
      this.esquiva = R.DURACAO_ESQUIVA;
      this.recargaEsquiva = R.RECARGA_ESQUIVA;
      if (['preparando', 'investida'].includes(this.chefe.jg.estado)) this.#registrarDicaCtx('esquivar');
      // esquiva na direção do movimento; parado, recua (para trás)
      if (e.dir.lengthSq() > 0) this.dirEsquiva.copy(e.dir);
      else this.dirEsquiva.set(-Math.sin(z.rotation.y), 0, -Math.cos(z.rotation.y));
      this.som.esquiva();
    }

    const desloc = new THREE.Vector3();
    // lento com o aspirador: bem lento segurando um fantasma (alvo do quadro anterior)
    let fator = this.alvo ? R.FATOR_VEL_ASPIRANDO : e.succao ? R.FATOR_VEL_ASPIRADOR : 1;
    if (this.esquiva > 0) {
      this.esquiva -= dt;
      fator = 1;
      desloc.copy(this.dirEsquiva).multiplyScalar(R.VEL_ESQUIVA * dt);
    } else {
      desloc.copy(e.dir).multiplyScalar(R.VELOCIDADE * fator * dt);
    }
    desloc.addScaledVector(this.empurrao, dt);
    this.empurrao.multiplyScalar(Math.exp(-dt * 6));

    if (desloc.lengthSq() > 0) {
      z.position.add(desloc);
      this.sala.colidir(z.position, R.RAIO_ZELADOR);
    }
    const andando = e.dir.lengthSq() > 0 || this.esquiva > 0;
    z.velocidade = damp(z.velocidade, andando ? fator : 0, 10, dt);   // passada acompanha a lentidão
  }

  #levarDano(f, ux, uz) {
    const g = f.jg;
    const dano = Math.round((f.chefe ? R.DANO_CHEFE : R.DANO) * (this.opcoes.assistido ? R.FATOR_DANO_ASSISTIDO : 1));
    if (!this.treino) { this.vidaPerdida += Math.min(dano, this.vida); this.vida = Math.max(0, this.vida - dano); }   // no Sandbox e no tutorial só o efeito visual
    this.invulneravel = R.INVULNERAVEL;
    this.empurraoPendente.set(-ux, 0, -uz).multiplyScalar(R.EMPURRAO);   // empurra para longe do fantasma
    this.hitstop = R.QUADROS_IMPACTO;
    this.tremor = 1;
    this.flashDano = this.opcoes.reduzirPiscadas ? R.FLASH_DANO_REDUZIDO : 1;
    // direção do golpe em relação à câmera/zelador (+x = direita, +y = frente/topo)
    const yaw = this.zelador.rotation.y;
    this.dirDano.x = ux * (-Math.cos(yaw)) + uz * Math.sin(yaw);
    this.dirDano.y = ux * Math.sin(yaw) + uz * Math.cos(yaw);
    g.estado = 'recuando'; g.t = 0;
    this.som.dano();
    this.hud.mensagem(this.sandbox ? `Acertou! (−${dano} fora do Sandbox)` : `−${dano} de vida!`, 1, 'dano');
  }

  // ------------------------------------------------------------ fantasmas
  #iniciarSurgimento(f) {
    const g = f.jg;
    g.estado = 'surgindo'; g.t = 0;
    f.mostrarCorpo(true);
    this.som.surgir(f.chefe);
    if (!f.chefe) {
      this.mostrarDicaUnica(f.tipo, 5.0);
      this.hud.evento?.(`${f.name.replace('Fantasma ', '')} saiu do quadro`);
    }
  }

  #despertarChefe() {
    this.chefe.jg.liberarEm = this.relogio;
    this.tremor = 0.9;
    this.hud.mensagem('O FANTASMA CHEFE DESPERTOU!', 2.6, 'chefe');
  }

  #capturar(f) {
    const g = f.jg;
    g.estado = 'capturado'; g.t = 0;
    g.posCaptura = f.position.clone();
    f.aspirado = false;
    f.progressoExposicao = 0;
    g.seta.visible = false;
    if (this.alvoCabo === f) this.alvoCabo = null;
    this.som.captura();
    const perfeita = !g.errou && g.tempoAspirando > 0 && g.tempoCerto >= R.FRACAO_PERFEITA * g.tempoAspirando;
    const extra = perfeita ? ` · Captura perfeita! +${R.PONTOS_PERFEITA}` : '';
    if (perfeita) { this.perfeitas++; this.pontos += R.PONTOS_PERFEITA; }
    if (f.chefe) {
      this.#restaurarLuzes();
      this.chefeCapturado = !this.treino;           // no Sandbox o Chefe pode ser chamado de novo (J)
      this.pontos += R.PONTOS_CHEFE;
      if (!this.treino) this.fimEm = this.relogio + 1.0;
      this.hud.mensagem(`Chefe capturado! +${R.PONTOS_CHEFE}${extra}`, 1.8, 'pontos');
    } else {
      this.capturas++;
      this.pontos += R.PONTOS_FANTASMA;
      this.#criarGema(f);
      const nomeCurto = f.name.replace('Fantasma ', '');
      this.hud.evento?.(`${nomeCurto} capturado +${R.PONTOS_FANTASMA}${perfeita ? ` ★+${R.PONTOS_PERFEITA}` : ''}`, 'pontos');
      if (perfeita) this.hud.mensagem(`Captura perfeita! +${R.PONTOS_PERFEITA}`, 1.2, 'pontos');
      const salaLimpa = this.ativos.every((x) => x.jg.estado === 'capturado' || x.jg.estado === 'contido');
      if (this.tutorial || !salaLimpa) { /* ainda há fantasmas na sala */ }
      else if (this.sala.config.chefe && this.chefe.jg.estado === 'oculto') {
        this.chefeEm = this.relogio + R.ATRASO_CHEFE;
        this.avisosAgendados.push({ em: this.relogio + 0.5, texto: 'Algo desperta no centro do salão...', dur: 1.6, tipo: '' });
      } else if (this.sala.saida && !this.sala.saidaAberta) {
        this.sala.abrirSaida();
        this.mostrarDicaUnica('porta', 5.0);
        this.avisosAgendados.push({ em: this.relogio + 0.6, texto: 'A porta se abriu! Siga para a próxima sala', dur: 2.2, tipo: 'pontos' });
      }
    }
  }

  // ------------------------------------------------------------ Chefe em três fases
  #restaurarLuzes() {
    this.luzesApagadas = false;
    this.luzes.lustre.ligada = true;
    for (const l of this.luzes.velas) l.ligada = true;
  }

  // Fases B e C: lustre apagado e arandelas piscando devagar (menos de 3 vezes por segundo)
  #piscarArandelas() {
    if (!this.luzesApagadas) return;
    const hz = this.opcoes.reduzirPiscadas ? R.PISCA_FASE_B_REDUZIDO : R.PISCA_FASE_B;
    this.luzes.velas.forEach((l, i) => (l.ligada = Math.sin(2 * Math.PI * hz * this.relogio + i * 1.7) > 0));
  }

  // Troca de fase pelo HP: rugido, tremor de câmera e INVULNERAVEL_FASE s sem atordoar nem aspirar.
  // hpMax passa a ser o limiar da fase: a regeneração não devolve o Chefe à fase anterior.
  #checarFase(f, g) {
    const nova = g.fase === 'A' && g.hp <= R.FASE_B_HP ? 'B' : g.fase === 'B' && g.hp <= R.FASE_C_HP ? 'C' : null;
    if (!nova) return false;
    g.fase = nova;
    g.hp = g.hpMax = nova === 'B' ? R.FASE_B_HP : R.FASE_C_HP;
    Object.assign(g, { invulFase: R.INVULNERAVEL_FASE, atordoado: 0, exposicao: 0, puxando: false, certo: false, estado: 'cacando', t: 0, ataque: 3 });
    f.aspirado = false;
    f.atordoado = 0;
    g.seta.visible = false;
    this.tremor = 1;
    this.som.rugido();
    if (nova === 'B') {
      this.luzesApagadas = true;
      this.luzes.lustre.ligada = false;
      this.hud.mensagem('O CHEFE APAGOU AS LUZES!', 2.2, 'chefe');
    } else {
      this.#iniciarTeleporte(f, g);   // a fase C começa com ele mergulhando num quadro
      this.hud.mensagem('O CHEFE ATRAVESSA OS QUADROS!', 2.2, 'chefe');
    }
    return true;
  }

  // Fase C: o Chefe entra no chão/quadro e sai por outro quadro da sala, sorteado (diferente do último)
  #iniciarTeleporte(f, g) {
    const livres = this.sala.quadros.filter((q) => q !== g.quadro);
    if (!livres.length) return;
    g.quadro = livres[Math.floor(Math.random() * livres.length)];
    rotaDoQuadro(g.quadro, g.origem, g.saida);
    g.saida.setY(g.saida0.y);
    g.estado = 'sumindo'; g.t = 0;
    f.aspirado = false;
    g.seta.visible = false;
  }

  #brilhoQuadro(f, k) {
    const tela = f.jg.quadro?.children[0];
    if (!tela) return;
    tela.material.emissive.copy(f.cor);
    tela.material.emissiveIntensity = k;
  }

  #atualizarFantasma(f, dt, t, e) {
    const g = f.jg, z = this.zelador;
    g.t += dt;

    switch (g.estado) {
      case 'oculto':
        // o quadro brilha 1 s antes de liberar o fantasma (aviso ao jogador)
        if (g.liberarEm - this.relogio < 1) this.#brilhoQuadro(f, 0.6 * (0.5 + 0.5 * Math.sin(this.relogio * 18)));
        if (this.relogio >= g.liberarEm) this.#iniciarSurgimento(f);
        return;

      case 'surgindo': {   // sai da tela do quadro (ou do chão, no caso do Chefe) crescendo
        const dur = f.chefe ? (g.fase === 'C' ? 1.0 : 2.0) : 1.3;
        const k = Math.min(g.t / dur, 1), s = smoothstep(k, 0, 1);
        f.atualizar(dt, t);
        f.position.lerpVectors(g.origem, g.saida, s);
        f.alturaBase = f.position.y;
        f.scale.setScalar(f.escalaBase * Math.max(0.02, s));
        if (f.luz) f.luz.intensity = f.luzBase * s;
        f.lookAt(z.position.x, f.position.y, z.position.z);
        this.#brilhoQuadro(f, 0.8 * (1 - k));
        if (k >= 1) {
          g.estado = 'cacando'; g.t = 0; g.ataque = 3;
          if (f.chefe && g.fase === 'C') g.proxTeleporte = this.relogio + sortear(R.INTERVALO_TELEPORTE);
          g.yaw = Math.atan2(z.position.x - f.position.x, z.position.z - f.position.z);
        }
        return;
      }

      case 'capturado': {  // encolhe e voa para dentro do bocal
        const k = Math.min(g.t / 0.55, 1);
        f.atualizar(dt, t);
        f.position.lerpVectors(g.posCaptura, this.#posBocal(), k * k);
        f.scale.setScalar(f.escalaBase * (1 - k) + 0.001);
        f.rotation.y += dt * 18;
        if (f.luz) f.luz.intensity = f.luzBase * (1 - k);
        f.atordoado = 1;
        if (k >= 1) { g.estado = 'contido'; f.mostrarCorpo(false); if (f.luz) f.luz.intensity = 0; }
        return;
      }

      case 'sumindo': {    // Chefe (fase C) encolhe e some; o quadro de saída já brilha
        const k = Math.min(g.t / R.DURACAO_SUMIR, 1);
        f.atualizar(dt, t);
        f.scale.setScalar(f.escalaBase * (1 - k) + 0.001);
        if (f.luz) f.luz.intensity = f.luzBase * (1 - k);
        this.#brilhoQuadro(f, 0.9 * (0.5 + 0.5 * Math.sin(this.relogio * 18)));
        if (k >= 1) { f.mostrarCorpo(false); g.estado = 'atravessando'; g.t = 0; }
        return;
      }

      case 'atravessando': // dentro da parede: sai pelo quadro ao completar AVISO_QUADRO s de brilho
        this.#brilhoQuadro(f, 0.9 * (0.5 + 0.5 * Math.sin(this.relogio * 18)));
        if (g.t + R.DURACAO_SUMIR >= R.AVISO_QUADRO) { f.position.copy(g.origem); this.#iniciarSurgimento(f); }
        return;

      case 'contido':
        // Sandbox: o fantasma volta ao quadro 4 s depois de capturado
        if (this.sandbox && !f.chefe && g.t > 4) this.#reporFantasma(f, this.relogio + 1);
        return;
    }

    // ---------------- estados ativos: teste da lanterna (produto escalar)
    const tipo = TIPOS[f.tipo];
    if (f.chefe) {
      g.invulFase = Math.max(0, g.invulFase - dt);
      // fase C: troca de quadro de tempos em tempos (não no meio de uma investida nem sendo aspirado)
      if (['cacando', 'preparando'].includes(g.estado) && !f.aspirado && this.relogio >= g.proxTeleporte) { this.#iniciarTeleporte(f, g); return; }
    }
    const mira = analisarMira(z.position.x, z.position.z, z.rotation.y, f.position.x, f.position.z);
    // logo depois de trocar de fase o Chefe fica imune à luz
    const luzNoAlvo = z.spot.visible && this.lanternaAcesa && mira.dentro && g.estado !== 'investida' && !(f.chefe && g.invulFase > 0);
    g.naLuz = luzNoAlvo;
    // Blindado: a luz atordoa pelas costas (frente dele · frente do zelador > limiar) ou com o
    // escudo caído; de frente, a luz esquenta o escudo até ele cair por `escudoCaido` s
    let porTras = true;
    if (f.tipo === 'blindado') {
      const costas = Math.sin(g.yaw) * Math.sin(z.rotation.y) + Math.cos(g.yaw) * Math.cos(z.rotation.y) > tipo.limiarCostas;
      g.semEscudo = Math.max(0, g.semEscudo - dt);
      if (g.semEscudo <= 0 && luzNoAlvo && !costas) {
        g.calor += dt;
        if (!this.avisouBlindado) { this.avisouBlindado = true; this.hud.mensagem('Blindado: a luz de frente esquenta o escudo — ou pegue-o por trás', 2.6); }
        if (g.calor >= tipo.tempoEscudo) {
          g.calor = 0; g.semEscudo = tipo.escudoCaido;
          this.som.escudoCaiu();
          if (!this.avisouEscudo) { this.avisouEscudo = true; this.hud.mensagem('Escudo derrubado! Agora ele atordoa de qualquer lado', 2.2, 'pontos'); }
        }
      } else g.calor = Math.max(0, g.calor - dt);
      porTras = costas || g.semEscudo > 0;
      f.aquecerEscudo(g.semEscudo > 0 ? -1 : g.calor / tipo.tempoEscudo, t);
    }
    const naLuz = luzNoAlvo && porTras;
    const tempoAtordoar = tipo.tempoAtordoar ?? R.TEMPO_PARA_ATORDOAR;
    g.exposicao = naLuz ? g.exposicao + dt : Math.max(0, g.exposicao - dt * 2);
    if (g.exposicao >= tempoAtordoar) {
      if (g.atordoado <= 0) {
        this.som.atordoar();
        this.hud.evento?.(`${f.name.replace('Fantasma ', '')} atordoado`, 'pontos');
        if (g.estado === 'preparando') { g.estado = 'cacando'; g.ataque = 2.5; }   // a luz cancela a investida
      }
      g.atordoado = R.DURACAO_ATORDOADO;
    } else {
      g.atordoado = Math.max(0, g.atordoado - dt);
    }
    const atordoado = g.atordoado > 0;
    if (!this.alvoCabo && atordoado && luzNoAlvo && e.succao) this.alvoCabo = f;
    const aspirado = f === this.alvoCabo && atordoado && luzNoAlvo && e.succao;   // só 1 fantasma entra no cabo de guerra
    f.aspirado = aspirado;
    f.atordoado = damp(f.atordoado, atordoado ? 1 : 0, 8, dt);
    f.progressoExposicao = atordoado ? 1 : Math.min(1, g.exposicao / tempoAtordoar);

    // vetor unitário zelador → fantasma (plano XZ)
    const dx = f.position.x - z.position.x, dz = f.position.z - z.position.z;
    const d = Math.hypot(dx, dz) || 1e-6, ux = dx / d, uz = dz / d;

    if (aspirado) {
      if (this.#cabodeGuerra(f, g, dt, e, ux, uz)) return;
    }
    if (!aspirado && g.puxando) { g.puxando = false; g.certo = false; g.seta.visible = false; }
    if (!aspirado && !atordoado) {
      g.hp = Math.min(g.hpMax, g.hp + R.REGEN_HP * dt);
      if (!this.congelado && !g.manso) this.#mover(f, g, dt, t, ux, uz, d);
    }

    // altura: desce para a altura do zelador ao se aproximar (1,6 m para não ficar encoberto pelo zelador)
    const perto = f.chefe ? 2.0 : 1.6, longe = f.chefe ? 2.8 : 2.2;
    const alvoY = g.estado === 'recuando' ? longe : lerp(perto, longe, smoothstep(d, 1.5, 5));
    f.alturaBase = damp(f.alturaBase, alvoY, 3, dt);
    const L = this.sala.limites, m = R.MARGEM_FANTASMA + (f.chefe ? 0.6 : 0);
    f.position.x = clamp(f.position.x, L.minX + m, L.maxX - m);
    f.position.z = clamp(f.position.z, L.minZ + m, L.maxZ - m);

    // Sombra: quase invisível fora da luz; perto do zelador, um fio de partículas o denuncia
    if (f.tipo === 'sombra') {
      g.vis = damp(g.vis, luzNoAlvo || atordoado ? 1 : tipo.opacidade, 6, dt);
      f.definirVisibilidade(g.vis);
      if (!aspirado && g.vis < 0.5 && d < R.DIST_AVISO) this.particulas.emitir(f, dt, tipo.particulas);
    }

    f.atualizar(dt, t);
    if (f.tipo === 'blindado') {
      // vira-se devagar para o zelador (dá para contorná-lo); atordoado, fica parado
      if (!atordoado) g.yaw = girarPara(g.yaw, Math.atan2(-ux, -uz), tipo.velGiro * dt);
      f.rotation.set(0, g.yaw, 0);
    } else {
      f.lookAt(z.position.x, f.position.y, z.position.z);
      g.yaw = Math.atan2(-ux, -uz);
    }
    if (f.luz) f.luz.intensity = f.luzBase * g.vis * (1 + f.atordoado * 0.8 * (0.5 + 0.5 * Math.sin(t * 25)));

    // contato com o zelador (proximidade), exceto atordoado / esquivando / invulnerável
    const toque = f.chefe ? R.DIST_TOQUE_CHEFE : R.DIST_TOQUE;
    if (!atordoado && !this.congelado && !g.manso && g.estado !== 'recuando' && d < toque && this.invulneravel <= 0 && this.esquiva <= 0)
      this.#levarDano(f, ux, uz);
  }

  // Cabo de guerra: o fantasma foge numa direção discreta (dirPuxao) que troca a cada
  // PUXAO_TROCA s; a seta nos pés do zelador aponta o contrário, para onde o jogador deve
  // dirigi-lo. a = dir · (−dirPuxao) mede se ele anda para lá (a > 0,5:
  // sucção rápida), a favor (a < −0,2: o fantasma recupera HP) ou fica parado/de lado.
  // Devolve true se o fantasma foi capturado neste quadro.
  #cabodeGuerra(f, g, dt, e, ux, uz) {
    const p = g.dirPuxao;
    if (!g.puxando) {
      // primeira direção: para longe do zelador, desviada de até ±90°
      const ang = Math.atan2(ux, uz) + (Math.random() - 0.5) * Math.PI;
      p.set(Math.sin(ang), 0, Math.cos(ang));
      g.puxando = true; g.trocaPuxao = sortear(R.PUXAO_TROCA); g.tensao = 0; g.certo = false;
      this.#registrarDicaCtx('aspirar');
    }
    g.trocaPuxao -= dt;
    if (g.trocaPuxao <= 0) {
      // a nova direção fica a pelo menos ANGULO_MIN_TROCA da anterior
      const delta = R.ANGULO_MIN_TROCA + Math.random() * (2 * Math.PI - 2 * R.ANGULO_MIN_TROCA);
      const ang = Math.atan2(p.x, p.z) + delta;
      p.set(Math.sin(ang), 0, Math.cos(ang));
      g.trocaPuxao = sortear(R.PUXAO_TROCA);
      g.reacao = R.REACAO_TROCA;
      this.som.trocaPuxao();
    }
    g.reacao -= dt;

    const a = e.dir.lengthSq() > 0 ? -(e.dir.x * p.x + e.dir.z * p.z) : 0;
    const certo = a > R.LIMIAR_PUXAO_CERTO;
    let taxa = R.TAXA_SUCCAO_BASE;
    if (certo) {
      taxa = R.TAXA_SUCCAO_CERTA;
      this.puxandoContra = true;
      if (!g.certo) this.som.puxaoCerto();
    } else if (a < R.LIMIAR_PUXAO_ERRADO && g.reacao <= 0) {   // logo após a troca, ainda é tempo de reação
      taxa = -R.RECUPERA_ERRO;
      g.errou = true;
    }
    g.certo = certo;
    g.tempoAspirando += dt;
    if (certo) g.tempoCerto += dt;
    g.tensao = certo ? Math.min(1, g.tensao + R.SUBIDA_TENSAO * dt) : Math.max(0, g.tensao - R.QUEDA_TENSAO * dt);
    if (taxa > 0) taxa *= this.efeitos.fatorSuccao;   // melhoria da sucção (Noite)
    g.ultimaTaxa = taxa;
    g.hp = Math.min(g.hpMax, g.hp - taxa * dt);
    if (f.chefe && this.#checarFase(f, g)) return false;
    if (!this.alvo || g.hp / g.hpMax < this.alvo.jg.hp / this.alvo.jg.hpMax) this.alvo = f;

    // o fantasma foge na direção do puxão; coleira mantém a distância dentro do alcance da lanterna
    f.position.addScaledVector(p, (f.chefe ? R.FUGA_CHEFE : R.FUGA) * dt);
    const zp = this.zelador.position;
    const cx = f.position.x - zp.x, cz = f.position.z - zp.z, dist = Math.hypot(cx, cz);
    const dMin = R.DIST_MIN + R.COLEIRA_MARGEM_MIN, dMax = R.DIST_MAX - R.COLEIRA_MARGEM_MAX;
    if (dist > 1e-6 && (dist > dMax || dist < dMin)) {
      const k = clamp(dist, dMin, dMax) / dist;
      f.position.x = zp.x + cx * k;
      f.position.z = zp.z + cz * k;
    }

    // seta no chão entre o zelador e o fantasma (sempre à frente da câmera), apontando contra o puxão
    const seta = g.seta, z = this.zelador.position;
    seta.visible = true;
    seta.position.set(z.x + ux * R.DIST_SETA_PUXAO, 0.04, z.z + uz * R.DIST_SETA_PUXAO);
    seta.rotation.y = Math.atan2(-p.x, -p.z);
    seta.material.color.copy(certo ? COR_PUXAO_CERTO : f.cor);
    seta.scale.setScalar(1 + 0.35 * g.tensao);

    const taxaParticulas = (f.chefe ? 170 : 110) * (certo ? 2 : 1);
    this.particulas.emitir(f, dt, taxaParticulas);
    if (g.hp <= 0) { this.#capturar(f); return true; }
    return false;
  }

  #mover(f, g, dt, t, ux, uz, d) {
    switch (g.estado) {
      case 'cacando': {
        // Tímido no cone (sem estar atordoado): foge da luz, afastando-se do zelador (+u)
        if (f.tipo === 'timido' && g.naLuz) {
          const v = R.VEL_FANTASMA * TIPOS.timido.fatorFuga;
          f.position.x += ux * v * dt;
          f.position.z += uz * v * dt;
          break;
        }
        // persegue o zelador (−u) com uma leve ondulação lateral.
        // O bônus de velocidade no escuro (+25 %) aplica-se intencionalmente também ao Chefe nas fases B e C.
        const v = (f.chefe ? R.VEL_CHEFE : R.VEL_FANTASMA) * (this.#noEscuro(f) ? R.FATOR_ESCURO : 1), lat = Math.sin(t * 1.7 + f.semente * 3) * 0.45;
        f.position.x += (-ux - uz * lat) * v * dt;
        f.position.z += (-uz + ux * lat) * v * dt;
        if (f.chefe) {
          g.ataque -= dt;
          if (g.ataque <= 0 && d < 9 && d > 2) { g.estado = 'preparando'; g.t = 0; this.som.carga(); }
        }
        break;
      }
      case 'recuando':
        f.position.x += ux * R.VEL_RECUO * dt;
        f.position.z += uz * R.VEL_RECUO * dt;
        if (g.t > R.DURACAO_RECUO) { g.estado = 'cacando'; g.t = 0; }
        break;
      case 'preparando':    // Chefe treme parado, depois avança em linha reta
        f.position.x += (Math.random() - 0.5) * 0.06;
        f.position.z += (Math.random() - 0.5) * 0.06;
        if (g.t > R.PREPARO_INVESTIDA) { g.estado = 'investida'; g.t = 0; g.dir.set(-ux, 0, -uz); g.desviou = false; }
        break;
      case 'investida':
        f.position.addScaledVector(g.dir, g.velInvestida * dt);
        if (this.esquiva > 0) g.desviou = true;
        if (g.t > R.DURACAO_INVESTIDA) {
          if (g.desviou) this.desvios++;
          g.desviou = false;
          const [a, b] = R.INTERVALO_INVESTIDA;
          g.estado = 'cacando'; g.t = 0; g.ataque = a + Math.random() * (b - a);
        }
        break;
    }
  }

  // repulsão simples entre fantasmas ativos para não se sobreporem
  #separarFantasmas() {
    const ativos = this.todos.filter((f) => ATIVOS.has(f.jg.estado));
    for (let i = 0; i < ativos.length; i++) for (let j = i + 1; j < ativos.length; j++) {
      const a = ativos[i], b = ativos[j];
      const min = 0.55 * (a.escalaBase + b.escalaBase);
      const dx = b.position.x - a.position.x, dz = b.position.z - a.position.z, d = Math.hypot(dx, dz);
      if (d < min && d > 1e-6) {
        const k = (min - d) / d / 2;
        a.position.x -= dx * k; a.position.z -= dz * k;
        b.position.x += dx * k; b.position.z += dz * k;
      }
    }
  }

  #posBocal() {
    return this.zelador.bocal.localToWorld(_bocal.set(0, 0, 0.26));
  }

  // ------------------------------------------------------------ gemas (coleta)
  // gema (ou moeda) que cai de onde estava o fantasma / lençol e fica girando no chão
  // destino: com ele, a peça salta em arco de f.position até lá (prêmio de lençol/cortina).
  // O pouso passa por sala.colidir: nunca fora da sala nem dentro de um móvel.
  #criarGema(f, moeda = false, destino = null) {
    const cor = moeda ? MAT_MOEDA[1].emissive : f.cor;
    const malha = new THREE.Mesh(moeda ? GEO_MOEDA : GEO_GEMA, moeda ? MAT_MOEDA : new THREE.MeshPhysicalMaterial({
      // facetas planas que refletem a luz uma a uma; o brilho interno vem da textura (não satura a cor)
      color: cor, map: TEX_GEMA, emissive: cor, emissiveMap: TEX_GEMA, emissiveIntensity: 0.55,
      metalness: 0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, flatShading: true,
    }));
    malha.name = moeda ? 'Moeda' : 'Gema';
    malha.position.copy(f.position);
    malha.castShadow = true;
    this.scene.add(malha);
    // pouso sempre alcançável: dentro da sala e fora de paredes e móveis
    const pouso = (destino ?? f.position).clone().setY(0);
    this.sala.colidir(pouso, R.RAIO_PREMIO);
    const desviou = Math.hypot(pouso.x - f.position.x, pouso.z - f.position.z) > 0.05;
    this.gemas.push({ malha, t: 0, y0: f.position.y, cor, moeda,
      // lençol: arco alto, para ser visto; gema de fantasma desviada de um móvel: um pulinho
      salto: (destino || desviou) && { de: f.position.clone(), ate: pouso, altura: destino ? R.SALTO_PREMIO_ALTURA : 0.3 } });
  }

  // ------------------------------------------------------------ cenário interativo
  #atualizarCenario(dt, e) {
    const z = this.zelador, sala = this.sala;
    // lençóis e cortinas: aspirados na luz da lanterna por TEMPO_LENCOL s, saem (sem fantasma no aspirador)
    const sugando = e.succao && this.lanternaAcesa && !this.alvo;
    for (const a of sala.aspiraveis) {
      if (a.removido) continue;
      const mira = analisarMira(z.position.x, z.position.z, z.rotation.y, a.position.x, a.position.z);
      if (this.lanternaAcesa && mira.dentro) this.mostrarDicaUnica('lencol', 4.5);
      if (sugando && mira.dentro) { a.progresso += dt; this.particulas.emitir(a, dt, 60); }
      else a.progresso = Math.max(0, a.progresso - dt * 2);
      sala.sacudir(a, a.progresso / R.TEMPO_LENCOL);
      if (a.progresso >= R.TEMPO_LENCOL) {
        sala.arrancar(a);
        this.som.captura();
        // o prêmio cai na frente do móvel / da janela, do lado do zelador (fora da poltrona e da parede)
        // salta de dentro do pano, alto o bastante para ser vista por cima do zelador
        const queda = _vela.subVectors(z.position, a.position).setY(0).setLength(R.DIST_PREMIO_LENCOL).add(a.position);
        const r = Math.random();
        if (r < R.CHANCE_GEMA_LENCOL) this.#criarGema({ position: a.position, cor: COR_GEMA_LENCOL }, false, queda);
        else if (this.noite && r < R.CHANCE_GEMA_LENCOL + R.CHANCE_MOEDA_LENCOL) this.#criarGema({ position: a.position }, true, queda);
        this.hud.evento?.(`${a.nome} arrancado!`);
      }
    }

    // fantasmas apagam as arandelas por onde passam (o Chefe já cuida das luzes nas fases B e C)
    for (const f of this.todos) {
      if (!ATIVOS.has(f.jg.estado) || f.chefe) continue;
      for (const l of this.luzes.velas) {
        if (!l.usada || !l.ligada) continue;
        l.luz.getWorldPosition(_vela);
        if (Math.hypot(_vela.x - f.position.x, _vela.z - f.position.z) < R.DIST_APAGAR_VELA) {
          l.ligada = false;
          this.som.apagarVela();
          if (!this.avisouVela) { this.avisouVela = true; this.hud.mensagem('Um fantasma apagou uma vela! Use o interruptor', 2.2); }
        }
      }
    }

    // interruptores: encostar religa o lustre e as arandelas (se houver algo apagado)
    this.esperaInterruptor = Math.max(0, this.esperaInterruptor - dt);
    const apagadas = [this.luzes.lustre, ...this.luzes.velas].some((l) => l.usada && !l.ligada);
    for (const i of sala.interruptores) {
      if (this.esperaInterruptor > 0 || !apagadas || z.position.distanceTo(i.pos) > R.DIST_INTERRUPTOR) continue;
      this.esperaInterruptor = 1.5;
      if (this.luzesApagadas) { this.hud.mensagem('O Chefe cortou a energia!', 1.6, 'chefe'); continue; }
      i.obj.userData.acionar();
      this.#restaurarLuzes();
      this.som.cliqueInterruptor();
      this.hud.evento?.('Luzes religadas', 'pontos');
    }
  }

  // Escuro: regra independente do orçamento de renderização (usa l.usada && l.ligada, não l.nivel)
  #noEscuro(f) {
    const L = this.luzes.lustre;
    if (L.usada && L.ligada) return false;
    return !this.luzes.velas.some((l) => l.usada && l.ligada
      && l.luz.getWorldPosition(_vela) && Math.hypot(_vela.x - f.position.x, _vela.z - f.position.z) < R.RAIO_ESCURO);
  }

  #atualizarGemas(dt, t, coletar) {
    const z = this.zelador.position;
    for (const m of MAT_MOEDA) m.emissiveIntensity = 0.3 + 0.2 * Math.max(0, Math.sin(t * 5));   // brilho pulsando
    for (let i = this.gemas.length - 1; i >= 0; i--) {
      const gm = this.gemas[i], m = gm.malha;
      gm.t += dt;
      let queda;
      if (gm.salto) {   // arco: sobe SALTO_PREMIO_ALTURA e pousa no destino
        queda = Math.min(gm.t / R.SALTO_PREMIO_TEMPO, 1);
        const { de, ate, altura } = gm.salto;
        m.position.x = lerp(de.x, ate.x, queda);
        m.position.z = lerp(de.z, ate.z, queda);
        m.position.y = lerp(gm.y0, 0.5, queda) + altura * 4 * queda * (1 - queda);
      } else {
        queda = Math.min(gm.t / 0.7, 1);
        m.position.y = lerp(gm.y0, 0.5, queda * queda);
      }
      if (queda >= 1) m.position.y = 0.5 + Math.sin(t * 3 + i) * 0.08;
      m.rotation.y += dt * (gm.moeda ? 4 : 2.5);
      if (coletar && queda >= 1 && Math.hypot(m.position.x - z.x, m.position.z - z.z) < R.DIST_COLETA) {
        this.scene.remove(m);
        if (!gm.moeda) m.material.dispose();   // os materiais da moeda são compartilhados
        this.gemas.splice(i, 1);
        if (gm.moeda) {
          this.moedas++;
          ganharMoeda(this.progresso);   // guardada na hora: vale mesmo se a noite acabar mal
          this.som.gema();
          this.hud.evento?.(`+1 moeda (${this.moedas} na noite)`, 'pontos');
          continue;
        }
        this.gemasColetadas++;
        this.pontos += R.PONTOS_GEMA;
        this.vida = Math.min(R.VIDA_MAX, this.vida + R.CURA_GEMA);
        if (this.noite) this.bateria = Math.min(this.bateriaMax, this.bateria + R.RECARGA_GEMA);
        this.som.gema();
        this.hud.evento?.(`+${R.PONTOS_GEMA} gema · +${R.CURA_GEMA} vida${this.noite ? ` · +${R.RECARGA_GEMA} bat.` : ''}`, 'pontos');
      }
    }
  }
}
