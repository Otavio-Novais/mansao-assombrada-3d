// ============================================================================
// Sala.js — Cenário: salas vitorianas fechadas montadas a partir de uma
// configuração (SALAO = o salão de 20 m × 20 m × 6 m; js/noites.js = as salas da Noite)
//
// Convenção de eixos (mão direita, padrão Three.js) — 1 unidade = 1 metro
//   +X = Leste   -X = Oeste   +Y = cima   -Z = Norte   +Z = Sul
//   Origem (0,0,0) = centro do piso de cada sala (ponto de aparição do Fantasma Chefe).
// ============================================================================
import * as THREE from 'three';
import { REGRAS as R } from './regras.js';
import * as T from './texturas.js';

export const ALTURA = 6;        // m, pé-direito de todas as salas (eixo Y)

function malha(geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], sombra = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p); m.rotation.set(...r); m.scale.set(...s);
  m.castShadow = sombra; m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- materiais
const madeiraEscura = new THREE.MeshStandardMaterial({ color: 0x2e1a0e, roughness: 0.6 });
const madeiraMedia  = new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: 0.55 });
const latao   = new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 0.9, roughness: 0.3 });
const marmore = new THREE.MeshStandardMaterial({ color: 0x4b4350, roughness: 0.35, metalness: 0.05 });
const veludo  = new THREE.MeshStandardMaterial({ color: 0x5a0f1c, roughness: 0.95 });
const vela    = new THREE.MeshStandardMaterial({ color: 0xeee3c8, roughness: 0.8, emissive: 0x3a2a10, emissiveIntensity: 0.4 });
const chamaMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
const cristal = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0, metalness: 0.1, clearcoat: 1 });

// ============================================================================ LUZES
// Pool fixo de luzes, criado uma vez: ambiente, lustre e ARANDELAS_POOL arandelas.
// Cada sala só reparenta essas luzes para as suas luminárias (ativar()); as que
// sobram ficam no grupo do pool com a intensidade levada a zero. Assim o número
// de luzes da cena nunca muda (mudar faria o WebGL recompilar todos os shaders).
//
// Uma luz de vela (arandela ou lustre): `usada` diz se a sala atual tem luminária
// para ela, `ligada` é controlada pelo jogo (Chefe, interruptor, vela apagada) e
// `noOrcamento` pelo limite de arandelas acesas mais próximas do zelador.
function entradaVela(luz, fase) {
  return { luz, base: luz.intensity, fase, usada: true, ligada: true, noOrcamento: true, nivel: 1 };
}
const POS_LUZ_ARANDELA = [0, 0.38, 0.3];   // m, no grupo da arandela (acima da chama)
const POS_LUZ_LUSTRE = [0, -1.4, 0];       // m, no grupo do lustre (no anel das velas)

export function criarLuzes() {
  const grupo = new THREE.Group();
  grupo.name = 'Luzes (pool fixo)';
  // Ambiente: azulada/violeta escura, só para revelar silhuetas
  const ambiente = new THREE.AmbientLight(0x4a3c8c, 0.55);
  grupo.add(ambiente);
  // Lustre: luz pontual principal (com sombras)
  const luzLustre = new THREE.PointLight(0xffa04a, 38, 22, 1.6);
  luzLustre.castShadow = true;
  luzLustre.shadow.mapSize.set(1024, 1024);
  luzLustre.shadow.camera.near = 0.3; luzLustre.shadow.camera.far = 22;
  luzLustre.shadow.bias = -0.002;
  const lustre = entradaVela(luzLustre, 0);
  const velas = Array.from({ length: R.ARANDELAS_POOL }, () => entradaVela(new THREE.PointLight(0xff9a3c, 3.2, 9, 2), Math.random() * 100));
  for (const l of [lustre, ...velas]) grupo.add(l.luz);
  const _pos = new THREE.Vector3();

  return {
    grupo, ambiente, lustre, velas,
    // reparenta as luzes para as luminárias de uma sala (chamado por sala.ativar())
    instalar(arandelas, grupoLustre) {
      velas.forEach((l, i) => {
        const a = arandelas[i];
        l.usada = !!a;
        (a ?? grupo).add(l.luz);
        l.luz.position.set(...(a ? POS_LUZ_ARANDELA : [0, 0, 0]));
        l.nivel = l.usada ? 1 : 0;
      });
      lustre.usada = !!grupoLustre;
      (grupoLustre ?? grupo).add(lustre.luz);
      lustre.luz.position.set(...(grupoLustre ? POS_LUZ_LUSTRE : [0, 0, 0]));
      lustre.nivel = lustre.usada ? 1 : 0;
    },
    // oscilação procedural das chamas (flicker). `nivel` segue suavemente o alvo:
    // apagar uma luz é zerar a intensidade, nunca removê-la da cena.
    atualizar(dt, t) {
      for (const l of [lustre, ...velas]) {
        const alvo = l.usada && l.ligada && l.noOrcamento ? 1 : 0;
        l.nivel = THREE.MathUtils.damp(l.nivel, alvo, R.SUAVIZAR_LUZ, dt);
        const f = Math.sin(t * 9 + l.fase) * 0.08 + Math.sin(t * 23 + l.fase * 2) * 0.05 + (Math.random() - 0.5) * 0.08;
        l.luz.intensity = l.base * (1 + f) * l.nivel;
      }
    },
    // Orçamento de luzes: só as n arandelas (da sala atual) mais próximas de p ficam acesas
    acenderProximas(p, n) {
      velas.filter((l) => l.usada)
        .map((l) => ({ l, d: l.luz.getWorldPosition(_pos).distanceToSquared(p) }))
        .sort((a, b) => a.d - b.d)
        .forEach(({ l }, i) => (l.noOrcamento = i < n));
    },
  };
}

// ============================================================================ SALAS
// Pinturas disponíveis para os quadros (índice `pintura` da configuração)
const PINTURAS = [
  { titulo: 'I. O Conde Sombrio', criar: () => T.quadroConde() },
  { titulo: 'II. Floresta da Lua Cheia', criar: () => T.quadroFloresta() },
  { titulo: 'III. Memento Mori', criar: () => T.quadroMementoMori() },
  { titulo: 'IV. Castelo da Tempestade', criar: () => T.quadroCastelo() },
];

// Peças de mobília: como criar e o colisor (no plano XZ) de cada uma
const circulo = (r) => (o) => ({ tipo: 'circulo', x: o.position.x, z: o.position.z, r: r * o.scale.x });
const MOVEIS = {
  coluna:   { nome: 'Coluna',                 criar: () => criarColuna(),                   colisor: circulo(0.55) },
  relogio:  { nome: 'Relógio de pêndulo',     criar: (anim) => criarRelogio(anim),          colisor: circulo(0.65) },
  sofa:     { nome: 'Sofá Chesterfield',      criar: () => criarSofa(),                     colisor: (o) => caixaRotacionada(o, 2.4, 1.0) },
  poltrona: { nome: 'Poltrona',               criar: () => criarPoltrona(),                 colisor: circulo(0.6) },
  mesaCha:  { nome: 'Mesa de chá',            criar: () => criarMesaRedonda(0.55, 0.7),     colisor: circulo(0.6) },
  aparador: { nome: 'Aparador c/ candelabro', criar: () => criarMesaRedonda(0.5, 0.95, true), colisor: circulo(0.55) },
  estante:  { nome: 'Estante de livros',      criar: () => criarEstante(),                  colisor: (o) => caixaRotacionada(o, 2.2, 0.5) },
  coberto:  { nome: 'Móvel coberto',          criar: () => criarMovelCoberto(),             colisor: circulo(0.75), aspiravel: 'Lençol' },
};
const COR_LENCOL = new THREE.Color(0xb8b3a8), COR_CORTINA = new THREE.Color(0x8a1a2c);

// Paredes: N, L, S, O. O +Z local de cada parede aponta para dentro da sala e o
// +X local corre ao longo dela (é o `x` dos quadros, arandelas e portas).
const PAREDES = {
  N: { nome: 'Norte', rotY: 0 },
  L: { nome: 'Leste', rotY: -Math.PI / 2 },
  S: { nome: 'Sul',   rotY: Math.PI },
  O: { nome: 'Oeste', rotY: Math.PI / 2 },
};

// O salão da Entrega 02 (Desafio rápido, Sandbox e tutorial). Medidas em metros.
export const SALAO = {
  nome: 'Salão', largura: 20, profundidade: 20, lustre: true, tapete: true, teias: true, chefe: true,
  inicio: { x: 0, z: 3, yaw: Math.PI },          // zelador no centro, olhando para o Norte
  fantasmas: ['cacador', 'timido', 'sombra', 'blindado'],   // um por quadro, na ordem dos quadros
  quadros: [{ parede: 'N', x: 0, pintura: 0 }, { parede: 'L', x: 0, pintura: 1 }, { parede: 'S', x: 0, pintura: 2 }, { parede: 'O', x: 0, pintura: 3 }],
  arandelas: ['N', 'L', 'S', 'O'].flatMap((parede) => [-2.1, 2.1].map((x) => ({ parede, x }))),
  portas: { entrada: { parede: 'S', x: 5.5 } },   // porta dupla (x local 5,5 ⇒ x mundial −5,5)
  interruptores: [{ parede: 'S', x: 3.2 }],        // ao lado da porta: religa as velas apagadas pelos fantasmas
  mobilia: [
    ...[[-6, -6], [6, -6], [-6, 6], [6, 6]].map(([x, z]) => ({ tipo: 'coluna', x, z })),
    { tipo: 'relogio', x: 8.9, z: -8.9, rot: -Math.PI / 4 },   // canto Nordeste, olhando o centro
    { tipo: 'sofa', x: -9.15, z: -5.4, rot: Math.PI / 2 },     // encostado na parede Oeste
    { tipo: 'mesaCha', x: -3.6, z: -8.2 },
    { tipo: 'poltrona', x: -4.9, z: -8.6, rot: 0.6 },
    { tipo: 'poltrona', x: -2.3, z: -8.6, rot: -0.6 },
    { tipo: 'estante', x: 9.72, z: 6.6, rot: -Math.PI / 2 },   // parede Leste, lado Sul
    { tipo: 'aparador', x: -8.4, z: 8.4 },
    { tipo: 'coberto', x: 7.6, z: -3.2, rot: 0.3 },
    { tipo: 'coberto', x: 3.4, z: 8.7, rot: -0.1, escala: 1.25 },
  ],
};

// Materiais criados uma vez e usados por todas as salas: dispose() não os descarta
// lençol: linho com relevo; vertexColors escurece a barra (poeira perto do chão)
const linho = T.materialTexturizado(T.porMetro(T.texturaLencol(), 0.8),
  { roughness: 1, relevo: 0.3, side: THREE.DoubleSide, vertexColors: true });
const COMPARTILHADOS = new Set([madeiraEscura, madeiraMedia, latao, marmore, veludo, vela, chamaMat, cristal, linho]);

// Monta uma sala a partir da configuração (ver SALAO e js/noites.js). As luzes vêm
// do pool `luzes` e só passam para esta sala em ativar().
export function criarSala(cfg, luzes) {
  const LARG = cfg.largura, PROF = cfg.profundidade, MEIA_L = LARG / 2, MEIA_P = PROF / 2;
  const sala = new THREE.Group();
  sala.name = cfg.nome;
  const colisores = [];     // { tipo:'circulo', x, z, r } | { tipo:'caixa', minX, maxX, minZ, maxZ }
  const animaveis = [];     // funções (dt, t) chamadas a cada quadro
  const registro = [];      // objetos listados no painel de inspeção de transformações
  const arandelas = [];     // grupos das arandelas (recebem as luzes do pool)

  const tex = {
    piso: T.texturaPiso(), papel: T.texturaPapelParede(), lambril: T.texturaLambril(),
    moldura: T.texturaMoldura(), teto: T.texturaTeto(),
  };

  // =============================================================== PISO/TETO
  const piso = malha(new THREE.PlaneGeometry(LARG, PROF),
    T.materialTexturizado(T.comRepeticao(tex.piso, LARG * 0.3, PROF * 0.3), { roughness: 0.78, relevo: 0.85 }),
    [0, 0, 0], [-Math.PI / 2, 0, 0], [1, 1, 1], false);
  piso.name = 'Piso';
  sala.add(piso);

  const teto = malha(new THREE.PlaneGeometry(LARG, PROF),
    T.materialTexturizado(T.comRepeticao(tex.teto, LARG * 0.25, PROF * 0.25), { roughness: 0.9, relevo: 0.5 }),
    [0, ALTURA, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
  teto.name = 'Teto';
  sala.add(teto);

  if (cfg.tapete) {   // tapete central com rosa dos ventos (marca o ponto de aparição do Chefe)
    const tapete = malha(new THREE.CircleGeometry(3.2, 64),
      new THREE.MeshStandardMaterial({ map: T.texturaTapete(), roughness: 1, transparent: true }),
      [0, 0.012, 0], [-Math.PI / 2, 0, 0], [1, 1, 1], false);
    tapete.name = 'Tapete (rosa dos ventos)';
    sala.add(tapete);
  }

  // =============================================================== PAREDES
  const paredes = {};
  for (const [k, p] of Object.entries(PAREDES)) {
    const ns = k === 'N' || k === 'S';
    const parede = criarParede(ns ? LARG : PROF, tex);
    parede.name = 'Parede ' + p.nome;
    parede.position.set(k === 'L' ? MEIA_L : k === 'O' ? -MEIA_L : 0, 0, k === 'N' ? -MEIA_P : k === 'S' ? MEIA_P : 0);
    parede.rotation.y = p.rotY;
    sala.add(parede);
    paredes[k] = parede;
    registro.push({ obj: parede, nome: parede.name });
  }
  const quadros = cfg.quadros.map((q) => {
    const pintura = PINTURAS[q.pintura];
    const quadro = criarQuadro(pintura.titulo, pintura.criar(), tex.moldura);
    quadro.position.x = q.x;
    paredes[q.parede].add(quadro);
    return quadro;
  });
  for (const a of cfg.arandelas) {
    const g = criarArandela();
    g.position.set(a.x, 3.3, 0);
    paredes[a.parede].add(g);
    arandelas.push(g);
  }
  const portas = {};
  for (const [papel, d] of Object.entries(cfg.portas ?? {})) {
    const porta = criarPorta();
    porta.position.set(d.x, 0, 0);
    paredes[d.parede].add(porta);
    portas[papel] = { obj: porta, parede: paredes[d.parede] };
    registro.push({ obj: porta, nome: `Porta (${papel}, ${PAREDES[d.parede].nome})` });
  }

  // lençóis e cortinas que o aspirador arranca: { nome, obj (some), position (centro no mundo), cor, ... }
  const aspiraveis = [];
  // cortinas: janela com duas folhas de veludo na frente (as folhas são aspiráveis)
  const cortinas = (cfg.cortinas ?? []).map((d) => {
    const c = criarCortina();
    c.position.set(d.x, 0, 0);
    paredes[d.parede].add(c);
    registro.push({ obj: c, nome: `Cortina (${PAREDES[d.parede].nome})` });
    return c;
  });
  // interruptores: encostar religa o lustre e as arandelas da sala
  const interruptores = (cfg.interruptores ?? []).map((d) => {
    const i = criarInterruptor();
    i.position.set(d.x, 0, 0);
    paredes[d.parede].add(i);
    registro.push({ obj: i, nome: `Interruptor (${PAREDES[d.parede].nome})` });
    return { obj: i, parede: paredes[d.parede] };
  });

  // tomadas (Noite): recarregam a bateria da lanterna com o zelador parado em frente
  const tomadas = (cfg.tomadas ?? []).map((d) => {
    const tomada = criarTomada(animaveis);
    tomada.position.set(d.x, 0, 0);
    paredes[d.parede].add(tomada);
    registro.push({ obj: tomada, nome: `Tomada (${PAREDES[d.parede].nome})` });
    return { obj: tomada, parede: paredes[d.parede], indicador: tomada.userData.indicador, definirEstado: tomada.userData.definirEstado };
  });

  // =============================================================== MOBÍLIA
  for (const m of cfg.mobilia) {
    const tipo = MOVEIS[m.tipo];
    const obj = tipo.criar(animaveis);
    obj.position.set(m.x, 0, m.z);
    obj.rotation.y = m.rot ?? 0;
    obj.scale.setScalar(m.escala ?? 1);
    sala.add(obj);
    colisores.push(tipo.colisor(obj));
    registro.push({ obj, nome: `${tipo.nome} (${m.x}, ${m.z})` });
    if (tipo.aspiravel) aspiraveis.push({ nome: tipo.aspiravel, obj: obj.userData.lencol, revela: obj.userData.poltrona, cor: COR_LENCOL,
      position: new THREE.Vector3(m.x, 0.6 * (m.escala ?? 1), m.z) });
  }

  if (cfg.teias) {   // teias de aranha nos 4 cantos superiores
    const teiaTex = T.texturaTeia();
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const teia = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8),
        new THREE.MeshBasicMaterial({ map: teiaTex, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
      teia.position.set(x * (MEIA_L - 0.64), ALTURA - 0.9, z * (MEIA_P - 0.64));
      teia.lookAt(0, ALTURA - 0.9, 0);
      sala.add(teia);
    }
  }

  // =============================================================== LUSTRE
  let lustre = null;
  if (cfg.lustre) {
    lustre = criarLustre();
    lustre.position.set(0, ALTURA, 0);
    sala.add(lustre);
    registro.push({ obj: lustre, nome: 'Lustre (luz pontual)' });
  }

  // portas no mundo: ponto no chão junto à parede e a normal para dentro da sala
  sala.updateMatrixWorld(true);
  const _q = new THREE.Quaternion();
  const pontoPorta = (p) => p && {
    obj: p.obj,
    pos: p.obj.getWorldPosition(new THREE.Vector3()).setY(0),
    normal: new THREE.Vector3(0, 0, 1).applyQuaternion(p.parede.getWorldQuaternion(_q)),
  };
  const entrada = pontoPorta(portas.entrada), saida = pontoPorta(portas.saida);
  for (const t of tomadas) Object.assign(t, pontoPorta(t));   // pos no chão junto à parede e normal
  for (const i of interruptores) Object.assign(i, pontoPorta(i));
  for (const c of cortinas) aspiraveis.push({ nome: 'Cortina', obj: c.userData.folhas, cor: COR_CORTINA,
    position: c.userData.folhas.getWorldPosition(new THREE.Vector3()) });
  for (const a of aspiraveis) Object.assign(a, { escalaBase: 1, progresso: 0, removido: false });
  let abertura = 0;   // 0 = saída trancada · 1 = folhas abertas
  if (saida) animaveis.push((dt) => {
    if (!s.saidaAberta || abertura >= 1) return;
    abertura = Math.min(1, abertura + dt / R.ABRIR_PORTA);
    saida.obj.userData.abrir(abertura);
  });

  const s = {
    config: cfg, grupo: sala, colisores, registro, quadros, entrada, saida, tomadas, interruptores, aspiraveis,
    saidaAberta: false,
    limites: { minX: -MEIA_L, maxX: MEIA_L, minZ: -MEIA_P, maxZ: MEIA_P },
    // as luzes do pool passam para as luminárias desta sala
    ativar() { luzes.instalar(arandelas, lustre); },
    abrirSaida() { s.saidaAberta = true; },
    // k (0..1) do arrancar: o pano treme cada vez mais
    sacudir(a, k) {
      const w = k * 0.09 * Math.sin(performance.now() * 0.06);
      a.obj.scale.set(1 + w, 1 - Math.abs(w), 1 + w);
    },
    arrancar(a) { a.removido = true; a.obj.visible = false; if (a.revela) a.revela.visible = true; },
    // devolve lençóis e cortinas (o salão é reaproveitado a cada partida)
    restaurar() {
      for (const a of aspiraveis) {
        Object.assign(a, { progresso: 0, removido: false });
        a.obj.visible = true; a.obj.scale.set(1, 1, 1);
        if (a.revela) a.revela.visible = false;
      }
    },
    // empurra o ponto p (zelador de raio `raio`) para fora das paredes e da mobília
    colidir(p, raio) {
      const L = s.limites, m = raio + 0.16;   // folga evita que o bocal/lanterna atravesse a parede e o lambril
      p.x = THREE.MathUtils.clamp(p.x, L.minX + m, L.maxX - m);
      p.z = THREE.MathUtils.clamp(p.z, L.minZ + m, L.maxZ - m);
      for (const c of colisores) {
        if (c.tipo === 'circulo') {
          const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + raio;
          if (d < min) {
            const [ux, uz] = d > 1e-6 ? [dx / d, dz / d] : [1, 0];   // bem no centro: sai por +X
            p.x = c.x + ux * min; p.z = c.z + uz * min;
          }
        } else {
          const qx = THREE.MathUtils.clamp(p.x, c.minX, c.maxX), qz = THREE.MathUtils.clamp(p.z, c.minZ, c.maxZ);
          const dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz);
          if (d < raio && d > 1e-6) { p.x = qx + (dx / d) * raio; p.z = qz + (dz / d) * raio; }
          else if (d <= 1e-6) {
            // dentro da caixa (uma gema que nasceu sobre o móvel): sai pela face mais próxima
            const saidas = [[c.minX - raio - p.x, 0], [c.maxX + raio - p.x, 0], [0, c.minZ - raio - p.z], [0, c.maxZ + raio - p.z]];
            const [sx, sz] = saidas.reduce((m, v) => (Math.abs(v[0] + v[1]) < Math.abs(m[0] + m[1]) ? v : m));
            p.x += sx; p.z += sz;
          }
        }
      }
    },
    atualizar(dt, t) { for (const f of animaveis) f(dt, t); },
    // Descarta geometrias, materiais e texturas desta sala (os materiais
    // compartilhados ficam). Chamar depois que outra sala recebeu as luzes.
    dispose() {
      sala.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [].concat(o.material ?? [])) {
          if (COMPARTILHADOS.has(m)) continue;
          for (const v of Object.values(m)) if (v?.isTexture && v !== TEX_HALO_TOMADA) v.dispose();
          m.dispose();
        }
      });
    },
  };
  return s;
}

// ---------------------------------------------------------------------------
// AABB no plano XZ de um móvel retangular (largura ao longo de X local,
// profundidade ao longo de Z local), já considerando a rotação em Y.
function caixaRotacionada(obj, larg, prof) {
  const c = Math.abs(Math.cos(obj.rotation.y)), s = Math.abs(Math.sin(obj.rotation.y));
  const hx = (larg * c + prof * s) / 2, hz = (larg * s + prof * c) / 2;
  return { tipo: 'caixa', minX: obj.position.x - hx, maxX: obj.position.x + hx, minZ: obj.position.z - hz, maxZ: obj.position.z + hz };
}

// =================================================================== PAREDE
function criarParede(comp, tex) {
  const g = new THREE.Group();
  const ALT_LAMBRIL = 1.2;
  // papel de parede (parte superior) — repetição proporcional ao tamanho real
  const papel = malha(new THREE.PlaneGeometry(comp, ALTURA - ALT_LAMBRIL),
    T.materialTexturizado(T.comRepeticao(tex.papel, comp / 1.6, (ALTURA - ALT_LAMBRIL) / 3.2), { roughness: 0.85, relevo: 0.35 }),
    [0, ALT_LAMBRIL + (ALTURA - ALT_LAMBRIL) / 2, 0], [0, 0, 0], [1, 1, 1], false);
  g.add(papel);
  // lambril de madeira entalhada (parte inferior)
  g.add(malha(new THREE.PlaneGeometry(comp, ALT_LAMBRIL),
    T.materialTexturizado(T.comRepeticao(tex.lambril, Math.round(comp / 2.5), 1), { roughness: 0.6, relevo: 0.55 }),
    [0, ALT_LAMBRIL / 2, 0.03], [0, 0, 0], [1, 1, 1], false));
  // rodapé, guarnição do lambril e sanca (molduras em caixa)
  g.add(malha(new THREE.BoxGeometry(comp, 0.18, 0.06), madeiraEscura, [0, 0.09, 0.05], [0, 0, 0], [1, 1, 1], false));
  g.add(malha(new THREE.BoxGeometry(comp, 0.07, 0.07), madeiraMedia, [0, ALT_LAMBRIL, 0.05], [0, 0, 0], [1, 1, 1], false));
  g.add(malha(new THREE.BoxGeometry(comp, 0.22, 0.2), madeiraEscura, [0, ALTURA - 0.11, 0.1], [0, 0, 0], [1, 1, 1], false));
  g.add(malha(new THREE.BoxGeometry(comp, 0.06, 0.08), latao, [0, ALTURA - 0.25, 0.04], [0, 0, 0], [1, 1, 1], false));
  return g;
}

// =================================================================== QUADRO
function criarQuadro(titulo, texPintura, texMoldura) {
  const g = new THREE.Group();
  g.name = 'Quadro: ' + titulo;
  const W = 2.2, H = 2.75, B = 0.24, D = 0.14, CY = 3.25;
  g.position.set(0, CY, 0);
  // tela (relevo leve: pinceladas e craquelado do verniz reagem à luz)
  g.add(malha(new THREE.PlaneGeometry(W, H), T.materialTexturizado(texPintura, { roughness: 0.55, relevo: 0.5 }), [0, 0, 0.035], [0, 0, 0], [1, 1, 1], false));
  // moldura dourada: 4 barras com a mesma textura. As UVs das caixas ficam em
  // metros (uvEmMetros), então cada face — inclusive as laterais finas — mostra
  // o friso no tamanho real: 1 ladrilho = B × 4B (a imagem é 4:1). Nas barras
  // verticais a textura gira 90° para o friso acompanhar o comprimento.
  const tH = T.comRepeticao(texMoldura, 1 / (4 * B), 1 / B);
  const tV = T.comRepeticao(texMoldura, 1 / (4 * B), 1 / B); tV.center.set(0.5, 0.5); tV.rotation = Math.PI / 2;
  const matH = T.materialTexturizado(tH, { metalness: 0.75, roughness: 0.35, relevo: 2 });
  const matV = T.materialTexturizado(tV, { metalness: 0.75, roughness: 0.35, relevo: 2 });
  const barra = (w, h) => T.uvEmMetros(new THREE.BoxGeometry(w, h, D));
  g.add(malha(barra(W + 2 * B, B), matH, [0, H / 2 + B / 2, D / 2]));
  g.add(malha(barra(W + 2 * B, B), matH, [0, -H / 2 - B / 2, D / 2]));
  g.add(malha(barra(B, H), matV, [-W / 2 - B / 2, 0, D / 2]));
  g.add(malha(barra(B, H), matV, [W / 2 + B / 2, 0, D / 2]));
  // filete interno escuro (dá profundidade à moldura)
  const fil = new THREE.MeshStandardMaterial({ color: 0x2a1c08, metalness: 0.6, roughness: 0.5 });
  for (const [w, h, x, y] of [[W, 0.04, 0, H / 2], [W, 0.04, 0, -H / 2], [0.04, H, -W / 2, 0], [0.04, H, W / 2, 0]])
    g.add(malha(new THREE.BoxGeometry(w, h, 0.06), fil, [x, y, 0.06], [0, 0, 0], [1, 1, 1], false));
  // ornamentos dos cantos (esferas douradas)
  for (const sx of [-1, 1]) for (const sy of [-1, 1])
    g.add(malha(new THREE.SphereGeometry(0.13, 16, 12), latao, [sx * (W / 2 + B / 2), sy * (H / 2 + B / 2), D + 0.02], [0, 0, 0], [1, 1, 0.5]));
  // placa com o título
  g.add(malha(new THREE.BoxGeometry(1.05, 0.2, 0.03), new THREE.MeshStandardMaterial({ map: T.texturaPlaca(titulo), metalness: 0.5, roughness: 0.4 }),
    [0, -H / 2 - B - 0.25, 0.03], [0, 0, 0], [1, 1, 1], false));
  return g;
}

// =================================================================== ARANDELA
function criarArandela() {
  const g = new THREE.Group(); g.name = 'Arandela';
  g.add(malha(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 18), latao, [0, 0, 0.015], [Math.PI / 2, 0, 0]));
  g.add(malha(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 8), latao, [0, 0.06, 0.13], [-0.9, 0, 0]));
  g.add(malha(new THREE.CylinderGeometry(0.06, 0.035, 0.05, 14), latao, [0, 0.16, 0.24]));
  g.add(malha(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10), vela, [0, 0.26, 0.24]));
  const chama = malha(new THREE.SphereGeometry(0.025, 10, 8), chamaMat, [0, 0.365, 0.24], [0, 0, 0], [0.6, 1.4, 0.6], false);
  g.add(chama);
  g.add(malha(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 14, 1, true), cristal, [0, 0.34, 0.24], [0, 0, 0], [1, 1, 1], false));
  return g;   // a luz vem do pool (criarLuzes) quando a sala é ativada
}

// =================================================================== PORTA
function criarPorta() {
  const g = new THREE.Group(); g.name = 'Porta dupla';
  const L = 0.8, H = 2.6;
  // vão atrás das folhas: escuro com a porta fechada, aceso quando ela se abre
  const vaoMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  g.add(malha(new THREE.PlaneGeometry(2 * L, H), vaoMat, [0, H / 2, 0.04], [0, 0, 0], [1, 1, 1], false));
  const dobradicas = [];
  for (const s of [-1, 1]) {
    const dobradica = new THREE.Group();          // gira na borda externa da folha
    dobradica.position.set(s * L, 0, 0.06);
    const folha = new THREE.Group();
    folha.position.set(-s * L / 2, H / 2, 0);
    dobradica.add(folha);
    dobradica.userData.lado = s;
    dobradicas.push(dobradica);
    folha.add(malha(new THREE.BoxGeometry(L - 0.02, H, 0.07), madeiraMedia));
    for (const [y, h] of [[0.55, 1.0], [-0.6, 0.9]]) // almofadas da porta
      folha.add(malha(new THREE.BoxGeometry(L - 0.24, h, 0.03), madeiraEscura, [0, y, 0.045]));
    folha.add(malha(new THREE.SphereGeometry(0.045, 12, 10), latao, [-s * (L / 2 - 0.1), -0.1, 0.09]));
    g.add(dobradica);
  }
  // k: 0 fechada · 1 aberta (folhas giradas para dentro da sala e vão iluminado)
  g.userData.abrir = (k) => {
    for (const d of dobradicas) d.rotation.y = d.userData.lado * k * 1.6;
    vaoMat.color.setRGB(1.0 * k, 0.78 * k, 0.45 * k);
  };
  // batentes e frontão
  g.add(malha(new THREE.BoxGeometry(0.16, H + 0.1, 0.16), madeiraEscura, [-L - 0.08, (H + 0.1) / 2, 0.08]));
  g.add(malha(new THREE.BoxGeometry(0.16, H + 0.1, 0.16), madeiraEscura, [L + 0.08, (H + 0.1) / 2, 0.08]));
  g.add(malha(new THREE.BoxGeometry(2 * L + 0.6, 0.22, 0.22), madeiraEscura, [0, H + 0.16, 0.1]));
  g.add(malha(new THREE.CylinderGeometry(0.95, 0.95, 0.18, 32, 1, false, Math.PI / 2, Math.PI), madeiraMedia,
    [0, H + 0.27, 0.08], [Math.PI / 2, 0, 0], [1, 1, 0.45])); // arco semicircular sobre a porta
  return g;
}

// =================================================================== CORTINA
// Janela ao luar com duas folhas de veludo na frente (userData.folhas = o que se arranca)
function criarCortina() {
  const g = new THREE.Group(); g.name = 'Cortina';
  const W = 1.5, H = 2.2, Y = 2.5;
  g.add(malha(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: 0x1b2a4a }), [0, Y, 0.06], [0, 0, 0], [1, 1, 1], false));
  for (const [w, h, x, y] of [[W + 0.2, 0.12, 0, Y + H / 2], [W + 0.2, 0.12, 0, Y - H / 2], [0.12, H, -W / 2, Y], [0.12, H, W / 2, Y], [0.06, H, 0, Y], [W, 0.06, 0, Y + 0.25]])
    g.add(malha(new THREE.BoxGeometry(w, h, 0.08), madeiraEscura, [x, y, 0.08]));
  g.add(malha(new THREE.CylinderGeometry(0.025, 0.025, W + 0.7, 10), latao, [0, Y + H / 2 + 0.25, 0.22], [0, 0, Math.PI / 2]));
  const folhas = new THREE.Group();
  folhas.position.set(0, Y - 0.1, 0.2);
  for (const s of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(W / 2 + 0.2, H + 0.6, 14, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 18) * 0.04);   // pregas
    geo.computeVertexNormals();
    folhas.add(malha(geo, veludo, [s * (W / 4 + 0.05), 0, 0]));
  }
  g.add(folhas);
  g.userData.folhas = folhas;
  return g;
}

// =================================================================== INTERRUPTOR
// Espelho com alavanca; userData.acionar() vira a alavanca para cima
function criarInterruptor() {
  const g = new THREE.Group(); g.name = 'Interruptor';
  g.add(malha(new THREE.BoxGeometry(0.14, 0.22, 0.03), latao, [0, 1.35, 0.05], [0, 0, 0], [1, 1, 1], false));
  const alavanca = new THREE.Group();
  alavanca.position.set(0, 1.35, 0.07);
  alavanca.add(malha(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8), madeiraEscura, [0, 0.05, 0], [0, 0, 0], [1, 1, 1], false));
  alavanca.rotation.x = 0.6;   // para baixo (fora do eixo da parede)
  g.add(alavanca);
  g.userData.acionar = () => { alavanca.rotation.x = -0.6; setTimeout(() => (alavanca.rotation.x = 0.6), 600); };
  return g;
}

// =================================================================== TOMADA
// Textura radial suave (compartilhada) para o halo luminoso da tomada
const TEX_HALO_TOMADA = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.42)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

// Estação de tomada vitoriana com placa luminosa, símbolo de raio, halo pulsante e zona no chão
function criarTomada(animaveis) {
  const g = new THREE.Group(); g.name = 'Tomada';
  const Y = 0.95;   // altura legível em 3ª pessoa (logo abaixo da guarnição do lambril)
  // moldura de latão + placa frontal clara com leve brilho próprio para destacar no escuro
  g.add(malha(new THREE.BoxGeometry(0.32, 0.42, 0.035), latao, [0, Y, 0.048], [0, 0, 0], [1, 1, 1], false));
  const placaMat = new THREE.MeshStandardMaterial({ color: 0xe8d9b5, emissive: 0x3b2c12, emissiveIntensity: 0.55, roughness: 0.45 });
  g.add(malha(new THREE.BoxGeometry(0.25, 0.35, 0.014), placaMat, [0, Y, 0.068], [0, 0, 0], [1, 1, 1], false));
  // dois furos da tomada
  const furoMat = new THREE.MeshBasicMaterial({ color: 0x08060a });
  for (const x of [-0.048, 0.048])
    g.add(malha(new THREE.CylinderGeometry(0.017, 0.017, 0.018, 10), furoMat,
      [x, Y - 0.065, 0.075], [Math.PI / 2, 0, 0], [1, 1, 1], false));
  // ícone de raio acima dos furos (forma plana emissiva)
  const raioShape = new THREE.Shape();
  raioShape.moveTo(0.01, 0.065); raioShape.lineTo(-0.045, -0.005); raioShape.lineTo(-0.002, -0.005);
  raioShape.lineTo(-0.018, -0.065); raioShape.lineTo(0.045, 0.008); raioShape.lineTo(0.002, 0.008); raioShape.closePath();
  const indicador = new THREE.MeshBasicMaterial({ color: 0xffc845 });
  const raioMesh = new THREE.Mesh(new THREE.ShapeGeometry(raioShape), indicador);
  raioMesh.position.set(0, Y + 0.055, 0.078);
  g.add(raioMesh);
  // LED no topo da placa + halo aditivo suave (visível de toda a sala sem criar luz nova)
  g.add(malha(new THREE.SphereGeometry(0.032, 12, 10), indicador, [0, Y + 0.145, 0.078], [0, 0, 0], [1, 1, 1], false));
  const haloMat = new THREE.MeshBasicMaterial({
    map: TEX_HALO_TOMADA, color: 0xffc845, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), haloMat);
  halo.position.set(0, Y + 0.04, 0.088);
  g.add(halo);
  // semicírculo no chão indicando a área onde o zelador recarrega (+Z local = para dentro da sala)
  const pisoMat = new THREE.MeshBasicMaterial({
    color: 0xffc845, transparent: true, opacity: 0.32,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const zonaPiso = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.84, 28, 1, 0, Math.PI), pisoMat);
  zonaPiso.rotation.x = Math.PI / 2;   // +Y do anel (0..PI) passa para +Z local (dentro da sala)
  zonaPiso.position.set(0, 0.022, 0.06);
  g.add(zonaPiso);

  const estado = { carregando: false, alerta: false };
  g.userData.indicador = indicador;
  g.userData.definirEstado = (carregando, alerta) => {
    estado.carregando = carregando;
    estado.alerta = alerta;
    const hex = carregando ? 0x7cff9e : alerta ? 0xff7040 : 0xffc845;
    indicador.color.setHex(hex);
    haloMat.color.setHex(hex);
    pisoMat.color.setHex(hex);
  };
  animaveis?.push((dt, t) => {
    const freq = estado.carregando ? 8 : estado.alerta ? 6 : 2.6;
    const p = 0.5 + 0.5 * Math.sin(t * freq);
    haloMat.opacity = estado.carregando ? 0.55 + p * 0.35 : estado.alerta ? 0.45 + p * 0.45 : 0.28 + p * 0.28;
    halo.scale.setScalar(estado.carregando ? 1.1 + p * 0.2 : estado.alerta ? 1.05 + p * 0.3 : 0.9 + p * 0.15);
    pisoMat.opacity = estado.carregando ? 0.45 + p * 0.3 : estado.alerta ? 0.28 + p * 0.3 : 0.18 + p * 0.16;
  });
  return g;
}

// =================================================================== COLUNA
function criarColuna() {
  const g = new THREE.Group(); g.name = 'Coluna';
  g.add(malha(new THREE.BoxGeometry(1.0, 0.3, 1.0), marmore, [0, 0.15, 0]));
  g.add(malha(new THREE.TorusGeometry(0.38, 0.06, 10, 28), marmore, [0, 0.36, 0], [Math.PI / 2, 0, 0]));
  g.add(malha(new THREE.CylinderGeometry(0.32, 0.36, 4.9, 24), marmore, [0, 2.85, 0]));
  for (let i = 0; i < 12; i++) { // caneluras (ranhuras verticais)
    const a = (i / 12) * Math.PI * 2;
    g.add(malha(new THREE.BoxGeometry(0.03, 4.6, 0.03), new THREE.MeshStandardMaterial({ color: 0x2c2630, roughness: 0.6 }),
      [Math.cos(a) * 0.335, 2.85, Math.sin(a) * 0.335], [0, -a, 0], [1, 1, 1], false));
  }
  g.add(malha(new THREE.TorusGeometry(0.34, 0.05, 10, 28), latao, [0, 5.32, 0], [Math.PI / 2, 0, 0]));
  g.add(malha(new THREE.CylinderGeometry(0.55, 0.36, 0.35, 24), marmore, [0, 5.55, 0]));
  g.add(malha(new THREE.BoxGeometry(1.0, 0.28, 1.0), marmore, [0, 5.86, 0]));
  return g;
}

// =================================================================== RELÓGIO
function criarRelogio(animaveis) {
  const g = new THREE.Group(); g.name = 'Relógio de pêndulo';
  g.add(malha(new THREE.BoxGeometry(0.7, 0.25, 0.5), madeiraEscura, [0, 0.125, 0]));      // base
  g.add(malha(new THREE.BoxGeometry(0.55, 1.5, 0.4), madeiraMedia, [0, 1.0, 0]));          // caixa do pêndulo
  g.add(malha(new THREE.BoxGeometry(0.4, 1.1, 0.02), cristal, [0, 1.0, 0.205], [0, 0, 0], [1, 1, 1], false)); // vidro
  g.add(malha(new THREE.BoxGeometry(0.7, 0.75, 0.48), madeiraEscura, [0, 2.12, 0]));       // capelo
  g.add(malha(new THREE.CylinderGeometry(0.42, 0.42, 0.46, 24, 1, false, Math.PI / 2, Math.PI), madeiraEscura,
    [0, 2.5, 0], [Math.PI / 2, 0, 0], [1, 1, 0.55])); // topo arredondado
  for (const x of [-0.25, 0, 0.25]) g.add(malha(new THREE.SphereGeometry(0.05, 10, 8), latao, [x, x === 0 ? 2.78 : 2.6, 0]));
  const mostrador = new THREE.Mesh(new THREE.CircleGeometry(0.26, 32), new THREE.MeshStandardMaterial({ map: T.texturaMostrador() }));
  mostrador.position.set(0, 2.12, 0.245); g.add(mostrador);
  const ponteiroH = malha(new THREE.BoxGeometry(0.02, 0.15, 0.01), new THREE.MeshBasicMaterial({ color: 0x111111 }), [0, 0.06, 0], [0, 0, 0], [1, 1, 1], false);
  const ponteiroM = malha(new THREE.BoxGeometry(0.012, 0.22, 0.01), new THREE.MeshBasicMaterial({ color: 0x111111 }), [0, 0.09, 0], [0, 0, 0], [1, 1, 1], false);
  const pH = new THREE.Group(), pM = new THREE.Group();
  pH.add(ponteiroH); pM.add(ponteiroM);
  pH.position.set(0, 2.12, 0.255); pM.position.set(0, 2.12, 0.26);
  pH.rotation.z = -Math.PI * 0.75; // ≈ meia-noite e meia ;)
  g.add(pH, pM);
  // pêndulo (pivô no topo da caixa)
  const pendulo = new THREE.Group(); pendulo.position.set(0, 1.62, 0.05);
  pendulo.add(malha(new THREE.BoxGeometry(0.02, 0.8, 0.01), latao, [0, -0.4, 0]));
  pendulo.add(malha(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 24), latao, [0, -0.85, 0], [Math.PI / 2, 0, 0]));
  g.add(pendulo);
  animaveis.push((dt, t) => {
    pendulo.rotation.z = Math.sin(t * Math.PI) * 0.22; // período de 2 s
    pM.rotation.z = -t * 0.3;
  });
  return g;
}

// =================================================================== SOFÁ
function criarSofa() {
  const g = new THREE.Group(); g.name = 'Sofá';
  g.add(malha(new THREE.BoxGeometry(2.2, 0.35, 0.9), veludo, [0, 0.38, 0]));            // assento
  g.add(malha(new THREE.BoxGeometry(2.2, 0.75, 0.22), veludo, [0, 0.82, -0.36]));       // encosto
  for (const s of [-1, 1]) {                                                             // braços enrolados
    g.add(malha(new THREE.BoxGeometry(0.22, 0.45, 0.9), veludo, [s * 1.1, 0.6, 0]));
    g.add(malha(new THREE.CylinderGeometry(0.15, 0.15, 0.95, 16), veludo, [s * 1.12, 0.84, 0], [Math.PI / 2, 0, 0]));
  }
  for (let i = 0; i < 3; i++) // almofadas
    g.add(malha(new THREE.BoxGeometry(0.66, 0.12, 0.72), veludo, [-0.7 + i * 0.7, 0.61, 0.06], [0, 0, 0], [1, 1, 1]));
  for (let i = 0; i < 9; i++) // botões capitonê
    g.add(malha(new THREE.SphereGeometry(0.02, 8, 6), latao, [-0.9 + i * 0.225, 0.9 + (i % 2) * 0.15, -0.245], [0, 0, 0], [1, 1, 1], false));
  for (const x of [-1.05, 1.05]) for (const z of [-0.35, 0.35])
    g.add(malha(new THREE.CylinderGeometry(0.04, 0.03, 0.2, 8), madeiraEscura, [x, 0.1, z]));
  return g;
}

// =================================================================== POLTRONA
function criarPoltrona() {
  const g = new THREE.Group(); g.name = 'Poltrona';
  g.add(malha(new THREE.BoxGeometry(0.85, 0.3, 0.8), veludo, [0, 0.4, 0]));
  g.add(malha(new THREE.BoxGeometry(0.85, 0.95, 0.18), veludo, [0, 0.9, -0.33]));
  g.add(malha(new THREE.SphereGeometry(0.43, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), veludo, [0, 1.36, -0.33], [0, 0, 0], [1, 0.5, 0.22])); // topo em arco
  for (const s of [-1, 1]) g.add(malha(new THREE.BoxGeometry(0.14, 0.32, 0.75), veludo, [s * 0.43, 0.68, 0]));
  for (const x of [-0.35, 0.35]) for (const z of [-0.32, 0.32])
    g.add(malha(new THREE.CylinderGeometry(0.035, 0.025, 0.26, 8), madeiraEscura, [x, 0.13, z]));
  return g;
}

// =================================================================== MESA
function criarMesaRedonda(raio, altura, comCandelabro = false) {
  const g = new THREE.Group(); g.name = 'Mesa';
  g.add(malha(new THREE.CylinderGeometry(raio, raio, 0.05, 28), madeiraMedia, [0, altura, 0]));
  g.add(malha(new THREE.CylinderGeometry(0.05, 0.08, altura - 0.08, 12), madeiraEscura, [0, altura / 2, 0]));
  for (let i = 0; i < 3; i++) { // pés em tripé
    const a = (i / 3) * Math.PI * 2;
    g.add(malha(new THREE.BoxGeometry(0.06, 0.06, raio * 0.8), madeiraEscura, [Math.sin(a) * raio * 0.38, 0.06, Math.cos(a) * raio * 0.38], [0, a, 0]));
  }
  if (comCandelabro) {
    const c = new THREE.Group(); c.position.y = altura + 0.025;
    c.add(malha(new THREE.CylinderGeometry(0.1, 0.13, 0.04, 16), latao));
    c.add(malha(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 8), latao, [0, 0.2, 0]));
    c.add(malha(new THREE.TorusGeometry(0.16, 0.012, 8, 20, Math.PI), latao, [0, 0.36, 0], [0, 0, Math.PI]));
    for (const x of [-0.16, 0, 0.16]) {
      const y = x === 0 ? 0.4 : 0.36;
      c.add(malha(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 10), vela, [x, y + 0.07, 0]));
      c.add(malha(new THREE.SphereGeometry(0.02, 8, 6), chamaMat, [x, y + 0.165, 0], [0, 0, 0], [0.6, 1.4, 0.6], false));
    }
    g.add(c);
  }
  return g;
}

// =================================================================== ESTANTE
function criarEstante() {
  const g = new THREE.Group(); g.name = 'Estante';
  const W = 2.2, H = 2.8, D = 0.45;
  g.add(malha(new THREE.BoxGeometry(W, H, 0.04), madeiraEscura, [0, H / 2, -D / 2 + 0.02]));    // fundo
  for (const s of [-1, 1]) g.add(malha(new THREE.BoxGeometry(0.06, H, D), madeiraMedia, [s * (W / 2 - 0.03), H / 2, 0]));
  g.add(malha(new THREE.BoxGeometry(W + 0.1, 0.1, D + 0.06), madeiraMedia, [0, H + 0.05, 0]));
  const cores = [0x5b1a1a, 0x1e3a24, 0x2a2350, 0x6b4a1a, 0x3b1f2e, 0x40382a, 0x1a2e3a];
  let seed = 3; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let p = 0; p < 5; p++) {
    const y = 0.1 + p * 0.55;
    g.add(malha(new THREE.BoxGeometry(W - 0.12, 0.04, D - 0.04), madeiraMedia, [0, y, 0]));
    let x = -W / 2 + 0.12;
    while (x < W / 2 - 0.25) { // livros com alturas, espessuras e inclinações variadas
      const esp = 0.04 + r() * 0.05, alt = 0.28 + r() * 0.16;
      const inclinado = r() < 0.08;
      g.add(malha(new THREE.BoxGeometry(esp, alt, 0.26 + r() * 0.06),
        new THREE.MeshStandardMaterial({ color: cores[Math.floor(r() * cores.length)], roughness: 0.8 }),
        [x + esp / 2, y + 0.02 + alt / 2, 0.02], [0, 0, inclinado ? 0.3 : 0]));
      x += esp + 0.004 + (inclinado ? 0.08 : 0);
      if (r() < 0.06) x += 0.15; // espaço vazio na prateleira
    }
  }
  return g;
}

// =================================================================== MÓVEL COBERTO
function criarMovelCoberto() {
  const g = new THREE.Group(); g.name = 'Móvel coberto';
  const lencol = malha(geometriaLencol(), linho);
  g.add(lencol);
  // a poltrona que o lençol esconde: invisível até o aspirador arrancar o pano
  // (assim nada atravessa o tecido)
  const poltrona = criarPoltrona();
  poltrona.scale.setScalar(0.85);
  poltrona.visible = false;
  g.add(poltrona);
  Object.assign(g.userData, { lencol, poltrona });
  return g;
}

// Pano drapeado sobre a silhueta de uma poltrona. Uma grade no plano XZ é dobrada:
// dentro do "apoio" (retângulo arredondado do tamanho da poltrona) o pano segue a
// altura do assento, dos braços e do encosto; fora dele, cada vértice volta para a
// borda mais próxima e desce na vertical até o chão — a distância fora do apoio
// vira descida —, abrindo-se um pouco na barra, com dobras que crescem para baixo.
function geometriaLencol() {
  const AX = 0.42, AZ = 0.40, RC = 0.16, QUEDA = 0.55;   // meias-larguras, raio do canto, faixa que vira descida (m)
  const ss = THREE.MathUtils.smoothstep;
  // distância com sinal ao retângulo arredondado (negativa dentro)
  const dist = (x, z) => {
    const qx = Math.abs(x) - AX + RC, qz = Math.abs(z) - AZ + RC;
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - RC;
  };
  // altura do pano sobre o apoio: assento, braços (|x| grande) e encosto (z < 0) mais alto
  const altura = (x, z) => {
    let h = 0.55 - 0.035 * (1 - ss(Math.abs(x), 0, 0.25)) * ss(z, -0.15, 0.1);         // assento afunda no meio
    h += (0.75 - h) * ss(Math.abs(x), 0.22, 0.33);                                       // braços
    h += (1.22 - 0.16 * (x / AX) ** 2 - h) * (1 - ss(z, -0.3, -0.16));                   // encosto, arredondado no alto
    h -= 0.07 * ss(dist(x, z), -0.1, 0);                                                 // quina arredondada
    return h + 0.012 * Math.sin(x * 23 + z * 7) * Math.sin(z * 19 - x * 5);             // vincos do tecido
  };
  const geo = new THREE.PlaneGeometry(2, 2, 64, 64).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, cores = [];
  const poeira = new THREE.Color(0x8a8072), limpo = new THREE.Color(0xffffff), c = new THREE.Color();
  const e = 1e-3;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), d = dist(x, z);
    let px = x, pz = z, y;
    if (d <= 0) y = altura(x, z);
    else {
      // normal da borda (gradiente da distância) e ponto mais próximo no apoio
      let nx = dist(x + e, z) - dist(x - e, z), nz = dist(x, z + e) - dist(x, z - e);
      const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      const bx = x - nx * d, bz = z - nz * d, hb = altura(bx, bz);
      const t = Math.min(d / QUEDA, 1), ang = Math.atan2(bz / AZ, bx / AX);
      const barra = 0.02 + 0.04 * (0.5 + 0.5 * Math.sin(ang * 5 + 1.3));                // barra irregular
      const dobra = 0.035 * t * t * Math.sin(ang * 11) + 0.02 * t * Math.sin(ang * 4 + 2);
      const afasta = 0.025 + 0.13 * t * t * t + dobra + Math.max(0, d - QUEDA) * 0.35;  // abre na barra; sobra se espalha no chão
      px = bx + nx * afasta; pz = bz + nz * afasta;
      y = hb + (barra - hb) * (1 - (1 - t) ** 1.6);                                     // desce depressa e assenta na barra
    }
    pos.setXYZ(i, px, y, pz);
    c.lerpColors(poeira, limpo, ss(y, 0.02, 0.5));
    cores.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  geo.computeVertexNormals();
  return geo;
}

// =================================================================== LUSTRE
function criarLustre() {
  const g = new THREE.Group(); g.name = 'Lustre';
  // corrente (elos alternados)
  for (let i = 0; i < 8; i++)
    g.add(malha(new THREE.TorusGeometry(0.05, 0.012, 6, 12), latao, [0, -0.06 - i * 0.085, 0], [0, i % 2 ? Math.PI / 2 : 0, 0], [1, 1.4, 1], false));
  g.add(malha(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 12), latao, [0, -1.0, 0], [0, 0, 0], [1, 1, 1], false));
  g.add(malha(new THREE.SphereGeometry(0.22, 20, 14), latao, [0, -1.35, 0], [0, 0, 0], [1, 0.7, 1], false));
  const R = 1.1, Y = -1.45;
  g.add(malha(new THREE.TorusGeometry(R, 0.04, 10, 48), latao, [0, Y, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false));
  g.add(malha(new THREE.TorusGeometry(R * 0.55, 0.03, 8, 36), latao, [0, Y - 0.15, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
    const braco = malha(new THREE.CylinderGeometry(0.02, 0.02, R, 8), latao, [x / 2, Y + 0.03, z / 2], [0, 0, Math.PI / 2], [1, 1, 1], false);
    braco.rotation.set(0, -a, Math.PI / 2);
    g.add(braco);
    g.add(malha(new THREE.CylinderGeometry(0.06, 0.04, 0.05, 12), latao, [x, Y + 0.05, z], [0, 0, 0], [1, 1, 1], false));
    g.add(malha(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 10), vela, [x, Y + 0.17, z], [0, 0, 0], [1, 1, 1], false));
    g.add(malha(new THREE.SphereGeometry(0.025, 8, 6), chamaMat, [x, Y + 0.3, z], [0, 0, 0], [0.6, 1.5, 0.6], false));
  }
  for (let i = 0; i < 16; i++) { // cristais pendentes
    const a = (i / 16) * Math.PI * 2;
    g.add(malha(new THREE.OctahedronGeometry(0.05), cristal, [Math.cos(a) * R, Y - 0.12, Math.sin(a) * R], [0, 0, 0], [0.7, 1.6, 0.7], false));
  }
  return g;   // a luz pontual (com sombras) vem do pool (criarLuzes)
}
