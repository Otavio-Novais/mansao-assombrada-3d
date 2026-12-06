// ============================================================================
// regras.js — Regras e constantes do jogo (sem Three.js: funções puras,
// independentes da renderização). Unidades: metros, segundos e radianos.
// ============================================================================

export const REGRAS = {
  // modo desenvolvedor: camada técnica começa desligada por padrão (tecla ` / ?dev=1 liga; ?dev=0 desabilita)
  MODO_DEV: false,

  // partida
  TEMPO_PARTIDA: 60,          // s
  VIDA_MAX: 100,              // HP do zelador
  LIBERACAO: [1.0, 3.5, 6.0, 8.5], // instante (s) em que cada quadro libera seu fantasma (N, L, S, O)
  ATRASO_CHEFE: 1.6,          // s entre a 4ª captura e o despertar do Chefe

  // zelador
  VELOCIDADE: 3.2,            // m/s
  GIRO_TECLADO: 2.2,          // rad/s girando com Q / E
  SENS_MOUSE_TRAVADO: 0.0035, // rad/px de mouse com o ponteiro travado (Pointer Lock)
  SENS_MOUSE_LIVRE: 0.006,    // rad/px sem a trava
  SALTO_MOUSE: 250,           // px num só evento acima disso = salto do navegador, ignorado
  GIRO_ANALOGICO: 2.8,        // rad/s com o analógico direito no máximo
  ZONA_MORTA: 0.15,           // fração do curso dos analógicos ignorada
  GATILHO: 0.5,               // fração do curso do gatilho para contar como apertado
  FATOR_VEL_ASPIRANDO: 0.3,   // × velocidade segurando um fantasma (≈ 0,96 m/s: mais lento que a fuga dele)
  FATOR_VEL_ASPIRADOR: 0.75,  // × velocidade com o aspirador ligado e sem fantasma
  VEL_ESQUIVA: 9,             // m/s durante a esquiva
  DURACAO_ESQUIVA: 0.22,      // s (invulnerável durante a esquiva)
  RECARGA_ESQUIVA: 1.2,       // s
  INVULNERAVEL: 1.2,          // s de invulnerabilidade depois de levar dano
  LIMIAR_VIDA_MEDIA: 0.5,     // fração da vida: acima = verde (barra do HUD e núcleo do aspirador)
  LIMIAR_VIDA_CRITICA: 0.25,  // fração da vida: abaixo = vermelho
  EMPURRAO: 6,                // m/s de recuo ao levar dano
  QUADROS_IMPACTO: 3,         // quadros (≈ 0,05 s) de simulação congelada ao levar dano, antes do empurrão
  FLASH_DANO_REDUZIDO: 0.5,   // opacidade máxima da vinheta de dano com "Reduzir piscadas"
  DIST_AVISO: 6,              // m: fantasma fora da tela mais perto que isso ganha uma seta na borda

  // lanterna / captura (teste vetorial no plano XZ)
  DIST_MIN: 0.8,              // m
  DIST_MAX: 7.5,              // m (= alcance da SpotLight)
  COLEIRA_MARGEM_MIN: 0.3,    // m somados a DIST_MIN enquanto o fantasma é aspirado (1,1 m)
  COLEIRA_MARGEM_MAX: 0.5,    // m subtraídos de DIST_MAX enquanto o fantasma é aspirado (7,0 m)
  ANGULO_CONE: 28 * Math.PI / 180, // = ângulo da SpotLight
  TEMPO_PARA_ATORDOAR: 0.25,  // s de exposição contínua à luz
  DURACAO_ATORDOADO: 1.2,     // s que o fantasma continua atordoado depois de sair da luz
  // cabo de guerra: o fantasma aspirado puxa numa direção discreta que muda de tempos em tempos
  TAXA_SUCCAO_BASE: 0.25,     // HP/s parado ou de lado (fantasma comum tem 1,0 de HP ⇒ ≈ 4 s)
  TAXA_SUCCAO_CERTA: 0.6,     // HP/s puxando contra o fantasma (≈ 1,7 s)
  RECUPERA_ERRO: 0.15,        // HP/s que o fantasma recupera se o zelador anda a favor dele
  FRACAO_PERFEITA: 0.5,       // fração mínima do tempo aspirando puxando certo para captura perfeita
  PUXAO_TROCA: [0.8, 1.5],    // s entre trocas da direção de puxão (sorteado)
  ANGULO_MIN_TROCA: 60 * Math.PI / 180, // rad: a direção nova fica a pelo menos 60° da anterior
  LIMIAR_PUXAO_CERTO: 0.5,    // dir · (−puxão) acima disso: puxando certo
  LIMIAR_PUXAO_ERRADO: -0.2,  // dir · (−puxão) abaixo disso: andando a favor do fantasma
  REACAO_TROCA: 0.3,          // s depois de cada troca em que andar a favor ainda não conta como erro (tempo de reação)
  SUBIDA_TENSAO: 2.0,         // 1/s: o medidor de tensão (0..1) enche em 0,5 s puxando certo
  QUEDA_TENSAO: 1.5,          // 1/s
  REGEN_HP: 0.08,             // HP/s recuperado quando não está atordoado
  HP_FANTASMA: 1.0,           // 100 %
  HP_CHEFE: 2.0,              // 200 %

  // bateria da lanterna (só na Noite; no Desafio rápido manda o cronômetro)
  BATERIA_MAX: 100,           // carga cheia
  GASTO_LANTERNA: 4,          // carga/s com a lanterna acesa
  RECARGA_GEMA: 15,           // carga por gema coletada
  RECARGA_TOMADA: 20,         // carga/s parado junto a uma tomada
  DIST_TOMADA: 1.2,           // m da tomada em que o zelador recarrega
  VEL_PARADO: 0.15,           // velocidade do zelador (0..1) abaixo da qual ele conta como parado
  FATOR_LUZ_FRACA: 0.3,       // intensidade da lanterna sem bateria (fração da normal)
  ANGULO_FRACO: 18 * Math.PI / 180, // rad, cone (luz e teste de captura) sem bateria
  SEGMENTOS_BATERIA: 12,      // contas do anel de bateria no bocal
  LIMIAR_BATERIA_BAIXA: 0.25, // fração abaixo da qual o anel e a barra ficam vermelhos

  // cenário interativo
  TEMPO_LENCOL: 1.0,          // s aspirando um lençol ou cortina (na luz da lanterna) para arrancá-lo
  CHANCE_GEMA_LENCOL: 0.35,   // probabilidade de um lençol/cortina revelar uma gema
  CHANCE_MOEDA_LENCOL: 0.5,   // probabilidade de revelar uma moeda (só na Noite; senão, nada)
  RAIO_PREMIO: 0.3,           // m de folga entre o pouso de uma gema/moeda e paredes ou móveis
  DIST_PREMIO_LENCOL: 1.0,    // m do centro do lençol/cortina até onde cai a gema ou moeda (rumo ao zelador)
  SALTO_PREMIO_ALTURA: 1.4,   // m que a gema/moeda sobe ao saltar do lençol (para ser vista por cima do zelador)
  SALTO_PREMIO_TEMPO: 1.0,    // s do salto até pousar (só então pode ser coletada)
  DIST_INTERRUPTOR: 1.1,      // m do interruptor em que o zelador religa as luzes da sala
  DIST_APAGAR_VELA: 1.5,      // m (no plano XZ) entre um fantasma e uma arandela para ele apagá-la
  RAIO_ESCURO: 5,             // m: sem arandela acesa a essa distância e sem lustre, o fantasma está no escuro
  FATOR_ESCURO: 1.25,         // × velocidade do fantasma no escuro

  // salas (js/Sala.js, js/noites.js)
  ARANDELAS_POOL: 8,          // luzes de arandela criadas uma vez; nenhuma sala usa mais que isso
  RAIO_ZELADOR: 0.35,         // m, raio de colisão do zelador com paredes e mobília
  MARGEM_FANTASMA: 0.8,       // m que os fantasmas mantêm das paredes (o Chefe, 0,6 m a mais)
  DENTRO_QUADRO: 0.25,        // m à frente da tela do quadro de onde o fantasma começa a sair
  SAIDA_QUADRO: 1.55,         // m que o fantasma avança para fora do quadro ao surgir
  ALTURA_FANTASMA: 2.2,       // m, altura em que o fantasma termina de sair do quadro
  ABRIR_PORTA: 0.8,           // s para as folhas da porta de saída se abrirem
  DIST_PORTA: 1.4,            // m da porta aberta em que o zelador passa para a próxima sala
  ENTRAR_SALA: 3.2,           // m à frente da porta de entrada onde o zelador aparece
  DURACAO_TRANSICAO: 0.45,    // s para escurecer (e de novo para clarear) ao trocar de sala

  // desempenho
  ARANDELAS_ACESAS: 4,        // só as N arandelas mais próximas do zelador ficam com a luz acesa
  INTERVALO_LUZES: 0.5,       // s entre recálculos das arandelas acesas
  SUAVIZAR_LUZ: 5,            // 1/s: rapidez com que uma luz de vela acende ou apaga

  // modo assistido (opção): o cone muda junto com a SpotLight
  ANGULO_ASSISTIDO: 34 * Math.PI / 180, // rad
  TEMPO_EXTRA_ASSISTIDO: 20,  // s somados ao cronômetro
  FATOR_DANO_ASSISTIDO: 0.5,  // multiplica o dano recebido

  // fantasmas
  VEL_FANTASMA: 1.5,          // m/s perseguindo
  VEL_CHEFE: 1.9,
  FUGA: 1.0,                  // m/s tentando escapar do aspirador
  FUGA_CHEFE: 1.3,
  DIST_SETA_PUXAO: 1.6,       // m à frente do zelador (rumo ao fantasma) onde fica a seta de puxão
  VEL_RECUO: 2.4,             // m/s depois de atacar
  DURACAO_RECUO: 1.4,         // s
  DIST_TOQUE: 0.8,            // m — encostou no zelador
  DIST_TOQUE_CHEFE: 1.3,
  DANO: 20,                   // HP
  DANO_CHEFE: 30,

  // investida do Chefe
  INTERVALO_INVESTIDA: [3.5, 5.0], // s entre investidas (sorteado)
  PREPARO_INVESTIDA: 0.9,     // s tremendo antes de avançar (pode ser cancelado com a luz)
  DURACAO_INVESTIDA: 0.85,    // s
  VEL_INVESTIDA: 6.5,         // m/s (não pode ser atordoado durante a investida: é preciso desviar)

  // Chefe em três fases (pelo HP): A = como antes; B = luzes apagadas; C = troca de quadro
  FASE_B_HP: 1.4,             // HP abaixo do qual começa a fase B
  FASE_C_HP: 0.7,             // HP abaixo do qual começa a fase C
  INVULNERAVEL_FASE: 1.5,     // s sem poder ser atordoado nem aspirado depois de trocar de fase
  PISCA_FASE_B: 2.5,          // Hz das arandelas piscando na fase B (abaixo de 3 por segundo)
  PISCA_FASE_B_REDUZIDO: 1,   // Hz com a opção "Reduzir piscadas"
  INTERVALO_TELEPORTE: [4, 6], // s entre as passagens por um quadro na fase C (sorteado)
  DURACAO_SUMIR: 0.6,         // s encolhendo para dentro do quadro
  AVISO_QUADRO: 1.0,          // s que o quadro de saída brilha antes de o Chefe sair por ele

  // pontuação
  PONTOS_FANTASMA: 100,
  PONTOS_CHEFE: 300,
  PONTOS_GEMA: 50,
  PONTOS_PERFEITA: 50,        // captura sem erro e puxando certo em pelo menos FRACAO_PERFEITA do tempo
  ATRASO_FIM: 0.8,            // s ignorando Enter/cliques após tela de vitória/derrota

  // tutorial ("Treino")
  DIST_TUTORIAL: 3,           // m que o jogador precisa andar no primeiro passo
  FATOR_INVESTIDA_TUTORIAL: 0.5, // a investida do Chefe no tutorial é a metade da velocidade
  PAUSA_FIM_TUTORIAL: 2.5,    // s mostrando a frase final antes de voltar ao menu
  CURA_GEMA: 15,              // HP
  DIST_COLETA: 0.9,           // m
  BONUS_POR_SEGUNDO: 10,
};

// Tipos de fantasma: cada um com cor e forma (ícone) fixas e as suas constantes.
// Os que não definem tempoAtordoar usam TEMPO_PARA_ATORDOAR.
export const TIPOS = {
  cacador: { nome: 'Caçador', cor: 0x7cff9e, forma: 'circulo' },     // persegue e ataca
  timido: {                                                          // foge da luz: encurrale-o
    nome: 'Tímido', cor: 0x6fb6ff, forma: 'triangulo',
    fatorFuga: 1.3,           // × VEL_FANTASMA afastando-se quando está no cone sem estar atordoado
    tempoAtordoar: 0.5,       // s
  },
  blindado: {                                                        // escudo na frente: luz por trás, ou superaquecer o escudo
    nome: 'Blindado', cor: 0xffa04d, forma: 'quadrado',
    limiarCostas: 0.3,        // frente do fantasma · frente do zelador acima disso = luz por trás
    velGiro: 0.9,             // rad/s com que ele se vira para o zelador
    tempoEscudo: 2.0,         // s de luz de frente para o escudo superaquecer e cair
    escudoCaido: 4.0,         // s sem escudo (atordoa de qualquer lado)
  },
  sombra: {                                                          // quase invisível fora da luz
    nome: 'Sombra', cor: 0xc47bff, forma: 'losango',
    opacidade: 0.08,          // fração da opacidade normal fora do cone
    particulas: 14,           // partículas/s que o denunciam a menos de DIST_AVISO
  },
};

// Cone efetivo da lanterna. Começa em ANGULO_CONE e só muda por definirAnguloCone,
// chamada junto com Zelador.ajustarCone (Jogo#aplicarCone): a regra continua sendo o que se vê.
export const cone = { angulo: REGRAS.ANGULO_CONE, cos: Math.cos(REGRAS.ANGULO_CONE) };
export function definirAnguloCone(rad) {
  cone.angulo = rad;
  cone.cos = Math.cos(rad);
}

// Teste de mira da lanterna no plano XZ.
// F = (sen yaw, cos yaw) é a direção frontal do zelador (frente = +Z local),
// D = (G − Z) / |G − Z| é a direção unitária do zelador ao fantasma.
// O fantasma está no cone se DIST_MIN ≤ d ≤ DIST_MAX e F · D = cos θ ≥ cos(cone.angulo) (28° por padrão).
// Giro (rad) causado por um evento de mouse de dx px; 0 para os saltos espúrios que
// alguns navegadores entregam com Pointer Lock (centenas de px num único evento).
export function giroDoMouse(dx, travado) {
  if (Math.abs(dx) > REGRAS.SALTO_MOUSE) return 0;
  return -dx * (travado ? REGRAS.SENS_MOUSE_TRAVADO : REGRAS.SENS_MOUSE_LIVRE);
}

export function analisarMira(zx, zz, yaw, gx, gz) {
  const dx = gx - zx, dz = gz - zz;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return { d: 0, cos: 1, dentro: false };
  const cos = (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / d;   // F · D
  const dentro = d >= REGRAS.DIST_MIN && d <= REGRAS.DIST_MAX && cos >= cone.cos;
  return { d, cos, dentro };
}

// Segundos exibidos no cronômetro (arredondados para cima: "0:01" até acabar)
export const segundosExibidos = (t) => Math.max(0, Math.ceil(t - 1e-9));

export function formatarTempo(t) {
  const s = segundosExibidos(t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Melhorias do aspirador, compradas com moedas na Oficina (valem na Noite).
// precos[n] = moedas para ir do nível n ao n + 1.
export const MELHORIAS = {
  succao:  { nome: 'Sucção',  precos: [2, 5, 8], porNivel: 0.15 },                 // +15 % na taxa de sucção por nível
  bateria: { nome: 'Bateria', precos: [2, 5, 8], porNivel: 20 },                   // +20 de carga máxima por nível
  cone:    { nome: 'Cone',    precos: [3, 6, 9], porNivel: 2 * Math.PI / 180,      // +2° no cone (luz e captura) por nível
    maximo: 34 * Math.PI / 180 },                                                   // rad, teto do cone com melhorias
};

// Efeito dos níveis comprados ({ succao, bateria, cone }, de 0 a 3)
export function efeitosMelhorias(niveis) {
  const M = MELHORIAS, n = (k) => niveis?.[k] ?? 0;
  return {
    fatorSuccao: 1 + M.succao.porNivel * n('succao'),
    bateriaMax: REGRAS.BATERIA_MAX + M.bateria.porNivel * n('bateria'),
    anguloCone: Math.min(M.cone.maximo, REGRAS.ANGULO_CONE + M.cone.porNivel * n('cone')),
  };
}

// Nota da vitória (S a D): soma de 0 a 100 pontos de desempenho.
export const NOTAS = {
  PESO_TEMPO: 40,       // pontos com TEMPO_IDEAL s ou mais sobrando (proporcional abaixo disso)
  TEMPO_IDEAL: 25,      // s restantes que já valem o peso todo (o tempo extra do modo assistido não conta)
  PESO_VIDA: 30,        // pontos sem nenhuma vida perdida (proporcional à vida perdida, curas não descontam)
  PESO_PERFEITAS: 30,   // pontos com todas as capturas perfeitas (proporcional)
  LIMITES: [['S', 90], ['A', 75], ['B', 55], ['C', 35]],   // pontos mínimos de cada nota; abaixo disso, D
};

// tempoRestante null (Noite, sem cronômetro): vida (orçamento de 4 alas) e perfeitas são reescaladas para somar 100
export function notaFinal({ tempoRestante, vidaPerdida, perfeitas, capturas }) {
  const N = NOTAS;
  const frac = (v) => Math.max(0, Math.min(1, v));
  const semTempo = tempoRestante === null;
  const escala = semTempo ? 100 / (N.PESO_VIDA + N.PESO_PERFEITAS) : 1;
  const orcamentoVida = semTempo ? REGRAS.VIDA_MAX * 4 : REGRAS.VIDA_MAX;   // Noite: 3 alas + salão de baile
  const pontos = (semTempo ? 0 : N.PESO_TEMPO * frac(tempoRestante / N.TEMPO_IDEAL))
    + escala * N.PESO_VIDA * frac(1 - vidaPerdida / orcamentoVida)
    + escala * N.PESO_PERFEITAS * (capturas ? frac(perfeitas / capturas) : 0);
  const nota = N.LIMITES.find(([, min]) => pontos >= min)?.[0] ?? 'D';
  return { nota, pontos: Math.round(pontos) };
}

// Placar final. O bônus de tempo só existe no modo com cronômetro e na vitória.
export function placarFinal({ capturas, chefe, gemas, perfeitas = 0, tempoRestante, venceu, semTempo = false }) {
  const R = REGRAS;
  const seg = venceu && !semTempo ? segundosExibidos(tempoRestante) : 0;
  const itens = [
    { rotulo: 'Fantasmas capturados', conta: `${capturas} × ${R.PONTOS_FANTASMA}`, valor: capturas * R.PONTOS_FANTASMA },
    { rotulo: 'Fantasma Chefe', conta: `${chefe ? 1 : 0} × ${R.PONTOS_CHEFE}`, valor: chefe ? R.PONTOS_CHEFE : 0 },
    { rotulo: 'Capturas perfeitas', conta: `${perfeitas} × ${R.PONTOS_PERFEITA}`, valor: perfeitas * R.PONTOS_PERFEITA },
    { rotulo: 'Gemas coletadas', conta: `${gemas} × ${R.PONTOS_GEMA}`, valor: gemas * R.PONTOS_GEMA },
  ];
  if (!semTempo) itens.push({ rotulo: 'Bônus de tempo', conta: `${seg} s × ${R.BONUS_POR_SEGUNDO}`, valor: seg * R.BONUS_POR_SEGUNDO });
  return { itens, total: itens.reduce((s, i) => s + i.valor, 0) };
}
