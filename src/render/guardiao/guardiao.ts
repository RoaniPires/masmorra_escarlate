import {
  AdditiveBlending, type BufferGeometry, Color, DoubleSide, Group, type Material, MathUtils, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, RingGeometry, type Scene, type Texture,
} from "three";
import { ARRIVAL_SECONDS } from "../../calculo/boss";
import type { Components } from "../../componentes/components";
import type { ReadonlyWorld } from "../../mundo/world";
import type { Burst } from "../shards";
import { createDust } from "../dust";
import {
  esculpirChifres, esculpirCilios, esculpirGlobo, esculpirPalpebra, esculpirTentaculos,
} from "./escultura";
import { BATIDAS, ESTOURO, PANCADAS, posar, posarTentaculos, PUXOES, ROMPE, URRO } from "./chegada";
import { criarCratera } from "./cratera";
import { pintarOlho } from "./pintura";
import { criarOndas, criarSombra, ondular } from "./tentaculos";

const { damp, smoothstep } = MathUtils;

const ESCALA = 1.4;
/** Altura do centro do olho, em casas. */
const ALTURA = 2.5;
/** O quanto a cabeça deita para trás, para o olho encarar a câmera lá do alto. */
const INCLINACAO = -0.7;
const CLARAO = 0.08;
/** Segundos antes de cuspir em que o olho se arregala e acende, para o jogador se preparar. */
const AVISO = 0.7;
const PISCADA = 0.24;

export interface Efeitos {
  soltar: (estouro: Burst) => void;
  sacudir: (segundos: number) => void;
  /** De 0 (luz normal) a 1 (arena na penumbra). */
  escurecer: (quanto: number) => void;
}

type Chefe = Readonly<Pick<Components, "position" | "health" | "spit" | "boss">>;

type Fase = "ausente" | "chegando" | "vivo" | "morrendo";

/** Duração da morte, em segundos. */
const MORTE = 3.4;
/** Com menos que esta fração da vida, o Guardião entra em fúria. */
const LIMITE_DA_FURIA = 1 / 3;

const BRANCO = new Color("#ffffff");
const BRASA = new Color("#ff2410");

/** Vai de 0 a 1, suavemente, enquanto t vai de inicio a fim. */
const passo = (t: number, inicio: number, fim: number) => smoothstep(t, inicio, fim);

/** Monta o Guardião e devolve a função que o desenha e anima, da chegada à morte. */
export function criarGuardiao(cena: Scene, ambiente: Texture, efeitos: Efeitos): (world: ReadonlyWorld, dt: number) => void {
  const { corpo, cabeca, globo, cima, baixo, materiais, ondas } = montar(ambiente);
  const onda = criarOndaDeChoque();
  const cratera = criarCratera();
  const poeira = createDust(cena);
  cratera.grupo.visible = false;
  corpo.visible = false;
  cena.add(corpo, onda.malha, cratera.grupo, cratera.luz);

  let fase: Fase = "ausente";
  /** Segundos desde o começo da fase. */
  let t = 0;
  let relogio = 0;
  let vida = 0;
  let falta = 0;
  let clarao = 0;
  let piscada = 2;
  let tranco = 0;
  let furia = 0;
  let pulsos = 0;
  /** Se o lugar da cratera desta chegada já foi marcado. */
  let nasceu = false;

  function entrar(nova: Fase): void {
    fase = nova;
    t = 0;
    pulsos = 0;
    corpo.visible = nova !== "ausente";
    cratera.grupo.visible = nova !== "ausente";
    cratera.atualizar();
    efeitos.escurecer(0);
    ondas.murcho.value = 0;
    ondas.erguido.value.fill(1);
    ondas.deitado.value.fill(1);
    if (nova !== "chegando") return;
    nasceu = false;
    vida = 0;
    furia = 0;
    tranco = 0;
    clarao = 0;
    piscada = 2;
  }

  /** Abertura das pálpebras: 0 fecha, 1 é o normal, acima disso arregala. */
  function abrir(quanto: number): void {
    cima.rotation.x = -0.6 * quanto;
    baixo.rotation.x = 0.42 * quanto;
  }

  function acender(brilho: number, branco: number): void {
    materiais.globo.emissiveIntensity = brilho;
    materiais.globo.emissive.lerpColors(BRANCO, BRASA, furia * 0.8);
    const pulso = furia * (0.5 + 0.5 * Math.sin(relogio * 9)) * 0.22;
    for (const material of materiais.casca) material.emissive.setRGB(branco + pulso, branco + pulso * 0.06, branco);
  }

  function olharPara(x: number, z: number, dt: number): void {
    globo.rotation.y = damp(globo.rotation.y, x * 0.55, 8, dt);
    globo.rotation.x = damp(globo.rotation.x, z * 0.4, 8, dt);
  }

  /** Diz se a fase acabou de passar deste instante. */
  const passou = (instante: number, dt: number) => t >= instante && t - dt < instante;

  function jogarPedras(x: number, z: number, quantos: number, forca: number, tamanho: number): void {
    efeitos.soltar({ x, y: 0.2, z, color: "#77575c", count: quantos, strength: forca, size: tamanho });
  }

  /** O chão racha e arrebenta, os tentáculos se agarram, o corpo se arrasta para fora e o olho abre. */
  function chegar(dt: number): void {
    const pose = posar(t);
    posarTentaculos(t, ondas);
    cratera.fenda.value = pose.fenda;
    cratera.buraco.value = pose.buraco;
    cratera.brasa.value = pose.brasa;
    efeitos.escurecer(pose.escuro);

    // O corpo treme de esforço enquanto sobe.
    const esforco = pose.altura < -0.05 ? 0.03 : 0;
    cabeca.visible = pose.altura > -3.9;
    cabeca.position.set(Math.sin(t * 43) * esforco, pose.altura, Math.sin(t * 37) * esforco);
    cabeca.rotation.set(INCLINACAO, 0, pose.tombo);
    cabeca.scale.set(1 / Math.sqrt(pose.estica), pose.estica, 1 / Math.sqrt(pose.estica));
    ondas.corpo.value = pose.altura;
    globo.rotation.set(0.15, pose.olhar * 0.5, 0);
    abrir(pose.aberto);
    acender(pose.brilho, 0);
    reagirNaChegada(dt);
  }

  /** Pedras, poeira e tremor, cada um no instante da batida que o causa. */
  function reagirNaChegada(dt: number): void {
    const { x, z } = corpo.position;
    for (const [i, pancada] of PANCADAS.entries()) {
      if (!passou(pancada, dt)) continue;
      jogarPedras(x, z, 5 + i * 3, 2 + i * 0.7, 0.6);
      poeira.release({ x, z, count: 3, strength: 1.5, size: 1.2 });
      efeitos.sacudir(0.1 + i * 0.06);
    }
    if (passou(ROMPE, dt)) {
      jogarPedras(x, z, 46, 6.5, 2.1);
      poeira.release({ x, z, count: 16, strength: 5, size: 2.6 });
      efeitos.sacudir(0.5);
    }
    for (const [i, batida] of BATIDAS.entries()) {
      if (!passou(batida, dt)) continue;
      const volta = (i / BATIDAS.length) * Math.PI * 2 + 0.2;
      const px = x + Math.cos(volta) * 3;
      const pz = z + Math.sin(volta) * 3;
      jogarPedras(px, pz, 4, 2.6, 0.8);
      poeira.release({ x: px, z: pz, count: 2, strength: 1.8, size: 1.3 });
      efeitos.sacudir(0.13);
    }
    for (const puxao of PUXOES) {
      if (!passou(puxao, dt)) continue;
      const volta = Math.random() * 6.28;
      jogarPedras(x + Math.cos(volta) * 1.8, z + Math.sin(volta) * 1.8, 9, 3.4, 1.2);
      poeira.release({ x, z, count: 4, strength: 3, size: 1.6 });
      efeitos.sacudir(0.2);
    }
    if (passou(URRO + 0.08, dt)) {
      onda.soltar(x, z);
      poeira.release({ x, z, count: 10, strength: 6, size: 1.6 });
      efeitos.sacudir(0.55);
    }
  }

  function viver(chefe: Chefe, world: ReadonlyWorld, dt: number): void {
    cabeca.visible = true;
    cratera.brasa.value = 0.35 + Math.sin(relogio * 2) * 0.1;
    furia = damp(furia, chefe.health.remaining < chefe.boss.total * LIMITE_DA_FURIA ? 1 : 0, 3, dt);

    const [player] = world.with("player", "position");
    if (player) {
      const x = player.position.x - chefe.position.x;
      const z = player.position.z - chefe.position.z;
      const distancia = Math.hypot(x, z) || 1;
      olharPara(x / distancia, z / distancia, dt);
    }

    // A espera subiu: ele acabou de cuspir.
    if (chefe.spit.timeLeft > falta + 0.5) {
      tranco = 1;
      onda.soltar(chefe.position.x, chefe.position.z);
      efeitos.sacudir(0.16);
    }
    falta = chefe.spit.timeLeft;
    tranco = Math.max(0, tranco - dt * 2.6);

    // Encolhe antes de cuspir; depois estica e volta balançando.
    const aviso = passo(1 - falta / AVISO, 0, 1);
    const mola = tranco * Math.cos((1 - tranco) * 9);
    const estica = 1 - aviso * 0.2 + mola * 0.28;
    cabeca.scale.set(1 / Math.sqrt(estica), estica, 1 / Math.sqrt(estica));
    cabeca.position.set(0, -aviso * 0.32 + mola * 0.35, 0);
    ondas.corpo.value = cabeca.position.y;
    const nervoso = furia * 0.035;
    cabeca.rotation.set(
      INCLINACAO + aviso * 0.22 - mola * 0.3,
      Math.sin(relogio * 37) * nervoso,
      Math.sin(relogio * 0.9) * 0.06 + Math.sin(relogio * 41) * nervoso,
    );

    piscada -= dt;
    if (piscada < -PISCADA) piscada = 2 + Math.random() * 3;
    const fechado = piscada < 0 && aviso === 0 ? Math.sin((-piscada / PISCADA) * Math.PI) : 0;
    abrir((1 + aviso * 0.35 + furia * 0.12) * (1 - fechado));

    clarao = chefe.health.remaining < vida ? CLARAO : Math.max(0, clarao - dt);
    vida = chefe.health.remaining;
    acender(0.9 + aviso * 2.5 + furia * 0.7, clarao > 0 ? 0.13 : 0);
  }

  /** Arregala, treme, revira o olho e estoura; os tentáculos murcham. */
  function morrer(dt: number): void {
    const { x, z } = corpo.position;
    const agonia = passo(t, 0.15, 1.6);
    const inchado = 1 + passo(t, 1.7, ESTOURO) * 0.35;
    const treme = agonia * 0.14;
    cabeca.scale.setScalar(inchado);
    cabeca.position.set((Math.random() - 0.5) * treme, -0.5 * passo(t, 1.1, 1.8) + (Math.random() - 0.5) * treme, 0);
    cabeca.rotation.set(INCLINACAO - agonia * 0.15, 0, Math.sin(t * 26) * 0.12 * agonia);
    globo.rotation.x = damp(globo.rotation.x, t > 0.9 ? -1.15 : 0, t > 0.9 ? 4 : 10, dt);
    globo.rotation.y = damp(globo.rotation.y, 0, 6, dt);
    abrir(1 + passo(t, 0, 0.15) * 0.5);
    const pisca = 0.5 + 0.5 * Math.sin(t * t * 22);
    acender(1 + pisca * 3 * agonia, t < 0.12 ? 0.5 : t < ESTOURO ? passo(t, 1.6, ESTOURO) * 0.5 : 0);
    if (t >= ESTOURO) furia = 0;
    ondas.corpo.value = 0;
    cratera.brasa.value = 0.35 * (1 - passo(t, ESTOURO, MORTE));
    // No fim, o que sobrou afunda.
    corpo.position.y -= passo(t, MORTE - 0.7, MORTE) * 0.9;
    ondas.murcho.value = passo(t, 1.2, 2.6);

    if (t < 1.6 && t > 0.4 + pulsos * 0.3) {
      pulsos += 1;
      const volta = pulsos * 2.2;
      efeitos.soltar({
        x: x + Math.cos(volta), y: 2.6, z: z + Math.sin(volta), color: "#a02030", count: 10, strength: 3, size: 1,
      });
      efeitos.sacudir(0.14);
    }
    if (t >= ESTOURO && cabeca.visible) {
      cabeca.visible = false;
      for (const [cor, quantos] of [["#8a1c2a", 60], ["#e8d3ac", 24], ["#f0ddd0", 20], ["#ff8a2b", 16]] as const) {
        efeitos.soltar({ x, y: 2.4, z, color: cor, count: quantos, strength: 7, size: 1.5 });
      }
      onda.soltar(x, z);
      efeitos.sacudir(0.6);
    }
    if (t > MORTE) entrar("ausente");
  }

  return (world, dt) => {
    const [chefe] = world.with("boss", "position", "health", "spit");
    // Caiu agora? Então morre na tela; sumiu sem cair (partida nova), some de vez.
    const caiu = [...world.with("event")].some(({ event }) => event.kind === "death" && event.who === "boss");
    if (chefe && (fase === "ausente" || fase === "morrendo")) {
      entrar(chefe.arriving ? "chegando" : "vivo");
      // Sem chegada, ele voltou do Coração da Tormenta: já luta, com a cratera embaixo.
      if (!chefe.arriving) cratera.grupo.position.set(chefe.position.x, 0, chefe.position.z);
    }
    else if (!chefe && caiu && (fase === "chegando" || fase === "vivo")) entrar("morrendo");
    else if (!chefe && !caiu && (fase === "chegando" || fase === "vivo")) entrar("ausente");
    else if (fase === "chegando" && t >= ARRIVAL_SECONDS) {
      entrar("vivo");
      falta = chefe?.spit.timeLeft ?? 0;
    }

    t += dt;
    relogio += dt;
    onda.desenhar(dt);
    poeira.draw(dt);
    cratera.atualizar();
    // Na fúria e na agonia, os tentáculos se debatem.
    ondas.tempo.value += dt * (1 + furia * 1.3 + (fase === "morrendo" ? 2.5 * (1 - ondas.murcho.value) : 0));
    if (chefe) corpo.position.set(chefe.position.x, 0, chefe.position.z);
    if (fase === "chegando" && !nasceu) {
      nasceu = true;
      cratera.grupo.position.copy(corpo.position);
    }
    // Enquanto sai do chão, ele não flutua.
    const flutua = fase === "chegando" ? passo(t, 4.4, ARRIVAL_SECONDS) : 1;
    corpo.position.y = ALTURA + Math.sin(relogio * (1.5 + furia * 2)) * 0.12 * flutua;

    if (fase === "chegando") chegar(dt);
    else if (fase === "vivo" && chefe) viver(chefe, world, dt);
    else if (fase === "morrendo") morrer(dt);
  };
}

/** Anel vermelho que se abre pelo chão quando ele cospe ou estoura. */
function criarOndaDeChoque() {
  const material = new MeshBasicMaterial({ color: "#ff3a2a", transparent: true, blending: AdditiveBlending, depthWrite: false });
  const malha = new Mesh(new RingGeometry(0.82, 1, 56).rotateX(-Math.PI / 2), material);
  malha.visible = false;
  let t = 1;
  return {
    malha,
    soltar: (x: number, z: number) => {
      t = 0;
      malha.position.set(x, 0.06, z);
    },
    desenhar: (dt: number) => {
      t = Math.min(1, t + dt * 2);
      malha.visible = t < 1;
      malha.scale.setScalar(1 + (1 - (1 - t) ** 2) * 6);
      material.opacity = (1 - t) * 0.8;
    },
  };
}

function montar(ambiente: Texture) {
  const pintura = pintarOlho();
  const ondas = criarOndas();

  const base = { vertexColors: true, envMap: ambiente, envMapIntensity: 0.25 };
  const carne = new MeshPhysicalMaterial({ ...base, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35, side: DoubleSide });
  const osso = new MeshPhysicalMaterial({ ...base, roughness: 0.55 });
  const tentaculo = carne.clone();
  ondular(tentaculo, ondas);
  const globoVivo = new MeshPhysicalMaterial({
    map: pintura.cor, emissive: "#ffffff", emissiveMap: pintura.brilho, color: "#b5a69c", roughness: 0.22,
    clearcoat: 1, clearcoatRoughness: 0.05, envMap: ambiente, envMapIntensity: 0.4,
  });

  const globo = peca(esculpirGlobo(), globoVivo);
  const cima = new Group().add(peca(esculpirPalpebra(1), carne), peca(esculpirCilios(1), osso));
  const baixo = new Group().add(peca(esculpirPalpebra(-1), carne), peca(esculpirCilios(-1), osso));
  const cabeca = new Group().add(globo, cima, baixo, peca(esculpirChifres(), osso));
  cabeca.rotation.x = INCLINACAO;
  const bracos = peca(esculpirTentaculos(), tentaculo);
  bracos.customDepthMaterial = criarSombra(ondas);
  bracos.frustumCulled = false; // na chegada eles estão longe de onde a peça foi esculpida
  const corpo = new Group().add(cabeca, bracos);
  corpo.scale.setScalar(ESCALA);

  return { corpo, cabeca, globo, cima, baixo, ondas, materiais: { globo: globoVivo, casca: [carne, osso, tentaculo] } };
}

function peca(forma: BufferGeometry, material: Material): Mesh {
  const malha = new Mesh(forma, material);
  malha.castShadow = true;
  malha.receiveShadow = true;
  return malha;
}
