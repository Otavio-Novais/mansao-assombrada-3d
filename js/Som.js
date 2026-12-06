const VOLUME_MUSICA = 0.28;   // 0 a 1 (ambiente procedural abaixo dos efeitos)
const VOLUME_SUSSURRO = 0.5;  // ganho do sussurro de cada fantasma (antes da atenuação por distância)
const CACANDO = new Set(['cacando', 'investida']);

export class Som {
  constructor() {
    this.ctx = null;
    this.mudo = false;
    this.musicaAtiva = false;
    this.sussurros = new Map();   // fantasma → { ganho, panner }
    this.volMusica = 1;           // 0..1 (tela Opções)
    this.volEfeitos = 1;
  }

  #atualizarGanhoAmbiente(tempoSuave = 0.4) {
    if (!this.ctx || !this.ambGanho) return;
    const alvo = this.musicaAtiva && !this.mudo ? VOLUME_MUSICA * this.volMusica : 0;
    this.ambGanho.gain.setTargetAtTime(alvo, this.ctx.currentTime, tempoSuave);
  }

  tocarMusica() {
    this.musicaAtiva = true;
    this.#atualizarGanhoAmbiente(0.6);
  }

  pausarMusica() {
    this.musicaAtiva = false;
    this.#atualizarGanhoAmbiente(0.25);
  }

  iniciar() {
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.mestre = this.ctx.createGain();
        this.mestre.gain.value = this.mudo ? 0 : 0.5 * this.volEfeitos;
        this.mestre.connect(this.ctx.destination);
        this.#criarAspirador();
        this.#criarAmbiente();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch { this.ctx = null; }
  }

  // Camada de ambiente sombrio procedural: dois osciladores graves levemente desafinados
  // (batimento lento) + ruído filtrado como vento distante, controlado por volMusica.
  #criarAmbiente() {
    const c = this.ctx;
    this.ambGanho = c.createGain();
    this.ambGanho.gain.value = 0;
    this.ambGanho.connect(c.destination);

    // drone grave (dois osciladores desafinados em 55 Hz e 55,6 Hz)
    const filtroDrone = c.createBiquadFilter();
    filtroDrone.type = 'lowpass';
    filtroDrone.frequency.value = 170;
    const droneGanho = c.createGain();
    droneGanho.gain.value = 0.24;
    filtroDrone.connect(droneGanho).connect(this.ambGanho);

    for (const [tipo, freq] of [['sine', 55], ['triangle', 55.6]]) {
      const osc = c.createOscillator();
      osc.type = tipo;
      osc.frequency.value = freq;
      osc.connect(filtroDrone);
      osc.start();
    }

    // vento sombrio (ruído filtrado com varredura lenta de LFO)
    const vento = c.createBufferSource();
    vento.buffer = this.bufRuido;
    vento.loop = true;
    const filtroVento = c.createBiquadFilter();
    filtroVento.type = 'bandpass';
    filtroVento.frequency.value = 260;
    filtroVento.Q.value = 1.6;
    const lfo = c.createOscillator(), lfoGanho = c.createGain();
    lfo.frequency.value = 0.11;
    lfoGanho.gain.value = 110;
    lfo.connect(lfoGanho).connect(filtroVento.frequency);
    const ventoGanho = c.createGain();
    ventoGanho.gain.value = 0.32;
    vento.connect(filtroVento).connect(ventoGanho).connect(this.ambGanho);
    vento.start();
    lfo.start();
    this.#atualizarGanhoAmbiente(0.6);
  }

  alternarMudo() {
    this.mudo = !this.mudo;
    if (this.mestre) this.mestre.gain.setTargetAtTime(this.mudo ? 0 : 0.5 * this.volEfeitos, this.ctx.currentTime, 0.02);
    this.#atualizarGanhoAmbiente(0.05);
    return this.mudo;
  }

  // Sussurro em laço de um fantasma: ruído filtrado (passa-banda com LFO) → ganho →
  // PannerNode HRTF. O ganho só abre enquanto ele caça ou investe.
  #criarSussurro() {
    const c = this.ctx;
    const ruido = c.createBufferSource(); ruido.buffer = this.bufRuido; ruido.loop = true;
    const filtro = c.createBiquadFilter(); filtro.type = 'bandpass';
    filtro.frequency.value = 1600 + Math.random() * 900; filtro.Q.value = 7;
    const lfo = c.createOscillator(), lfoGanho = c.createGain();
    lfo.frequency.value = 0.35 + Math.random() * 0.5; lfoGanho.gain.value = 700;
    lfo.connect(lfoGanho).connect(filtro.frequency);
    const ganho = c.createGain(); ganho.gain.value = 0;
    const panner = new PannerNode(c, {
      panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1.5, maxDistance: 25, rolloffFactor: 1.3,
    });
    ruido.connect(filtro).connect(ganho).connect(panner).connect(this.mestre);
    ruido.start(); lfo.start();
    return { ganho, panner };
  }

  // A cada quadro: o ouvinte acompanha a câmera e cada sussurro, o seu fantasma.
  // ativo = false (menu, pausa, fim) fecha todos os sussurros.
  atualizarSussurros(fantasmas, camera, ativo) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, L = c.listener;
    camera.getWorldDirection(this.frente ??= camera.position.clone());
    const p = camera.position, f = this.frente, u = camera.up;
    if (L.positionX) {
      L.positionX.setValueAtTime(p.x, t); L.positionY.setValueAtTime(p.y, t); L.positionZ.setValueAtTime(p.z, t);
      L.forwardX.setValueAtTime(f.x, t); L.forwardY.setValueAtTime(f.y, t); L.forwardZ.setValueAtTime(f.z, t);
      L.upX.setValueAtTime(u.x, t); L.upY.setValueAtTime(u.y, t); L.upZ.setValueAtTime(u.z, t);
    } else {
      L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
    }
    for (const fan of fantasmas) {
      const cacando = ativo && CACANDO.has(fan.jg.estado);
      let s = this.sussurros.get(fan);
      if (!s) {
        if (!cacando) continue;
        s = this.#criarSussurro();
        this.sussurros.set(fan, s);
      }
      const q = fan.position;
      s.panner.positionX.setValueAtTime(q.x, t); s.panner.positionY.setValueAtTime(q.y, t); s.panner.positionZ.setValueAtTime(q.z, t);
      s.ganho.gain.setTargetAtTime(cacando ? VOLUME_SUSSURRO * (fan.chefe ? 1.4 : 1) : 0, t, 0.15);
    }
  }

  definirVolumes(musica, efeitos) {
    this.volMusica = musica;
    this.volEfeitos = efeitos;
    this.#atualizarGanhoAmbiente(0.05);
    if (this.mestre) this.mestre.gain.setTargetAtTime(this.mudo ? 0 : 0.5 * efeitos, this.ctx.currentTime, 0.02);
  }

  #criarAspirador() {
    const c = this.ctx;
    const buf = this.bufRuido = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);   // ruído branco (também dos sussurros)
    const dados = buf.getChannelData(0);
    for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
    const ruido = c.createBufferSource(); ruido.buffer = buf; ruido.loop = true;
    this.aspFiltro = c.createBiquadFilter(); this.aspFiltro.type = 'bandpass';
    this.aspFiltro.frequency.value = 900; this.aspFiltro.Q.value = 0.8;
    this.aspOsc = c.createOscillator(); this.aspOsc.type = 'sawtooth'; this.aspOsc.frequency.value = 95;
    const passaBaixa = c.createBiquadFilter(); passaBaixa.type = 'lowpass'; passaBaixa.frequency.value = 380;
    const oscGanho = c.createGain(); oscGanho.gain.value = 0.35;
    this.aspGanho = c.createGain(); this.aspGanho.gain.value = 0;
    ruido.connect(this.aspFiltro).connect(this.aspGanho);
    this.aspOsc.connect(passaBaixa).connect(oscGanho).connect(this.aspGanho);
    this.aspGanho.connect(this.mestre);
    ruido.start(); this.aspOsc.start();
  }

  aspirador(ligado, segurando) {
    if (!this.ctx) return;
    const agora = this.ctx.currentTime;
    this.aspGanho.gain.setTargetAtTime(ligado ? (segurando ? 0.32 : 0.16) : 0, agora, 0.06);
    this.aspFiltro.frequency.setTargetAtTime(segurando ? 1700 + Math.random() * 300 : 900, agora, 0.08);
    this.aspOsc.frequency.setTargetAtTime(segurando ? 140 : 95, agora, 0.1);
  }

//#tom(freq, dur, { tipo, vol, ate, atraso, vibrato })

  #tom(freq, dur, { tipo = 'sine', vol = 0.25, ate = null, atraso = 0, vibrato = 0 } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t0 = c.currentTime + atraso;
    const o = c.createOscillator(), g = c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(freq, t0);
    if (ate) o.frequency.exponentialRampToValueAtTime(ate, t0 + dur);
    if (vibrato) {
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 7; lg.gain.value = vibrato;
      lfo.connect(lg).connect(o.frequency); lfo.start(t0); lfo.stop(t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.mestre);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  #sequencia(notas, passo, opcoes) { notas.forEach((f, i) => this.#tom(f, passo * 1.6, { ...opcoes, atraso: i * passo })); }

  inicio()   { this.#sequencia([392, 523, 659], 0.09, { tipo: 'triangle', vol: 0.18 }); }
  surgir(chefe) {
    if (chefe) { this.#tom(90, 2.0, { tipo: 'sawtooth', vol: 0.3, ate: 40 }); this.#tom(60, 2.2, { vol: 0.35, ate: 30 }); }
    else this.#tom(720, 1.1, { vol: 0.14, ate: 260, vibrato: 25 });
  }
  atordoar() { this.#tom(1500, 0.14, { tipo: 'square', vol: 0.07, ate: 700 }); }
  captura()  { this.#sequencia([523, 659, 784, 1047], 0.07, { tipo: 'triangle', vol: 0.22 }); }
  dano()     { this.#tom(150, 0.35, { tipo: 'square', vol: 0.22, ate: 55 }); }
  gema()     { this.#tom(1319, 0.12, { tipo: 'triangle', vol: 0.2 }); this.#tom(1760, 0.22, { tipo: 'triangle', vol: 0.2, atraso: 0.08 }); }
  trocaPuxao() { this.#tom(520, 0.09, { tipo: 'triangle', vol: 0.12, ate: 760 }); }
  puxaoCerto() { this.#tom(880, 0.12, { tipo: 'sine', vol: 0.13, ate: 1320 }); }
  esquiva()  { this.#tom(380, 0.16, { vol: 0.12, ate: 900 }); }
  rugido()   { this.#tom(110, 1.3, { tipo: 'sawtooth', vol: 0.26, ate: 42, vibrato: 14 }); this.#tom(70, 1.1, { tipo: 'square', vol: 0.12, ate: 35, atraso: 0.05 }); }
  escudoCaiu() { this.#tom(1900, 0.5, { tipo: 'sawtooth', vol: 0.08, ate: 300 }); this.#tom(1300, 0.4, { tipo: 'sawtooth', vol: 0.06, ate: 200, atraso: 0.06 }); }
  apagarVela() { this.#tom(420, 0.35, { tipo: 'triangle', vol: 0.1, ate: 140 }); }
  carga()    { this.#tom(180, 0.9, { tipo: 'sawtooth', vol: 0.12, ate: 520 }); }
  tique()    { this.#tom(1000, 0.05, { tipo: 'square', vol: 0.06 }); }
  cliqueLanterna()    { this.#tom(1850, 0.035, { tipo: 'triangle', vol: 0.09, ate: 920 }); }
  cliqueInterruptor() { this.#tom(460, 0.04, { tipo: 'square', vol: 0.08, ate: 210 }); this.#tom(720, 0.045, { tipo: 'triangle', vol: 0.08, atraso: 0.035 }); }
  vitoria()  { this.#sequencia([523, 659, 784, 1047, 1319, 1568], 0.11, { tipo: 'triangle', vol: 0.22 }); }
  derrota()  { this.#sequencia([392, 330, 262, 196], 0.25, { tipo: 'sawtooth', vol: 0.12 }); }
}
