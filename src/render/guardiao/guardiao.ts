import {
  AdditiveBlending, type BufferGeometry, Color, DoubleSide, Group, type Material, MathUtils, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, PMREMGenerator, RingGeometry, type Scene, type WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { Componentes } from "../../componentes/componentes";
import type { MundoLeitura } from "../../mundo/mundo";
import type { Estouro } from "../estilhacos";
import {
  esculpirChifres, esculpirCilios, esculpirGlobo, esculpirPalpebra, esculpirTentaculos,
} from "./escultura";
import { pintarOlho } from "./pintura";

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
  soltar: (estouro: Estouro) => void;
  sacudir: (segundos: number) => void;
}

type Chefe = Readonly<Pick<Componentes, "posicao" | "vida" | "cuspe" | "chefe">>;

type Fase = "ausente" | "chegando" | "vivo" | "morrendo";

/** Duração da chegada e da morte, em segundos. */
export const CHEGADA = 2.4;
const ESTOURO = 2.1;
const MORTE = 3.4;
/** Com menos que esta fração da vida, o Guardião entra em fúria. */
const LIMITE_DA_FURIA = 1 / 3;

const BRANCO = new Color("#ffffff");
const BRASA = new Color("#ff2410");

/** Vai de 0 a 1, suavemente, enquanto t vai de inicio a fim. */
const passo = (t: number, inicio: number, fim: number) => smoothstep(t, inicio, fim);

/** Monta o Guardião e devolve a função que o desenha e anima, da chegada à morte. */
export function criarGuardiao(cena: Scene, tela: WebGLRenderer, efeitos: Efeitos): (mundo: MundoLeitura, dt: number) => void {
  const { corpo, cabeca, globo, cima, baixo, materiais, ondas } = montar(tela);
  const onda = criarOndaDeChoque();
  corpo.visible = false;
  cena.add(corpo, onda.malha);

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

  function entrar(nova: Fase): void {
    fase = nova;
    t = 0;
    pulsos = 0;
    corpo.visible = nova !== "ausente";
    cabeca.visible = true;
    if (nova !== "chegando") return;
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

  /** Os tentáculos furam o chão, o corpo sobe e o olho abre por último. */
  function chegar(dt: number): void {
    ondas.cresce.value = passo(t, 0, 1.3);
    ondas.murcho.value = 0;
    const subida = passo(t, 0.7, 1.6);
    cabeca.position.set(0, -4 * (1 - subida) + Math.sin(subida * Math.PI) * 0.5, 0);
    cabeca.rotation.set(INCLINACAO, 0, Math.sin(t * 30) * 0.05 * (1 - passo(t, 1.3, 1.7)));
    cabeca.scale.setScalar(1);
    olharPara(0, 0.4, dt);
    abrir(passo(t, 1.75, 1.95) * 1.4 - passo(t, 2.1, CHEGADA) * 0.4);
    acender(0.9 + passo(t, 1.75, 1.95) * 2.4 * (1 - passo(t, 2, CHEGADA)), 0);

    // Pedras voando enquanto ele rasga o chão.
    if (t < 1.4 && t > pulsos * 0.16) {
      pulsos += 1;
      const volta = pulsos * 2.4;
      efeitos.soltar({
        x: corpo.position.x + Math.cos(volta) * 1.6, y: 0.2, z: corpo.position.z + Math.sin(volta) * 1.6,
        cor: "#77575c", quantos: 7, forca: 4, tamanho: 1.2,
      });
      efeitos.sacudir(0.2);
    }
  }

  function viver(chefe: Chefe, mundo: MundoLeitura, dt: number): void {
    ondas.cresce.value = 1;
    furia = damp(furia, chefe.vida.resta < chefe.chefe.total * LIMITE_DA_FURIA ? 1 : 0, 3, dt);

    const [jogador] = mundo.with("jogador", "posicao");
    if (jogador) {
      const x = jogador.posicao.x - chefe.posicao.x;
      const z = jogador.posicao.z - chefe.posicao.z;
      const distancia = Math.hypot(x, z) || 1;
      olharPara(x / distancia, z / distancia, dt);
    }

    // A espera subiu: ele acabou de cuspir.
    if (chefe.cuspe.falta > falta + 0.5) {
      tranco = 1;
      onda.soltar(chefe.posicao.x, chefe.posicao.z);
      efeitos.sacudir(0.16);
    }
    falta = chefe.cuspe.falta;
    tranco = Math.max(0, tranco - dt * 2.6);

    // Encolhe antes de cuspir; depois estica e volta balançando.
    const aviso = passo(1 - falta / AVISO, 0, 1);
    const mola = tranco * Math.cos((1 - tranco) * 9);
    const estica = 1 - aviso * 0.2 + mola * 0.28;
    cabeca.scale.set(1 / Math.sqrt(estica), estica, 1 / Math.sqrt(estica));
    cabeca.position.y = -aviso * 0.32 + mola * 0.35;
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

    clarao = chefe.vida.resta < vida ? CLARAO : Math.max(0, clarao - dt);
    vida = chefe.vida.resta;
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
    ondas.cresce.value = 1 - passo(t, MORTE - 0.6, MORTE) * 0.9;
    ondas.murcho.value = passo(t, 1.2, 2.6);

    if (t < 1.6 && t > 0.4 + pulsos * 0.3) {
      pulsos += 1;
      const volta = pulsos * 2.2;
      efeitos.soltar({
        x: x + Math.cos(volta), y: 2.6, z: z + Math.sin(volta), cor: "#a02030", quantos: 10, forca: 3, tamanho: 1,
      });
      efeitos.sacudir(0.14);
    }
    if (t >= ESTOURO && cabeca.visible) {
      cabeca.visible = false;
      for (const [cor, quantos] of [["#8a1c2a", 60], ["#e8d3ac", 24], ["#f0ddd0", 20], ["#ff8a2b", 16]] as const) {
        efeitos.soltar({ x, y: 2.4, z, cor, quantos, forca: 7, tamanho: 1.5 });
      }
      onda.soltar(x, z);
      efeitos.sacudir(0.6);
    }
    if (t > MORTE) entrar("ausente");
  }

  return (mundo, dt) => {
    const [chefe] = mundo.with("chefe", "posicao", "vida", "cuspe");
    const venceu = [...mundo.with("venceu")].length > 0;
    if (chefe && (fase === "ausente" || fase === "morrendo")) entrar("chegando");
    else if (!chefe && venceu && (fase === "chegando" || fase === "vivo")) entrar("morrendo");
    else if (!chefe && !venceu && fase !== "ausente") entrar("ausente");
    else if (fase === "chegando" && t >= CHEGADA) {
      entrar("vivo");
      falta = chefe?.cuspe.falta ?? 0;
    }

    t += dt;
    relogio += dt;
    onda.desenhar(dt);
    // Na fúria e na agonia, os tentáculos se debatem.
    ondas.tempo.value += dt * (1 + furia * 1.3 + (fase === "morrendo" ? 2.5 * (1 - ondas.murcho.value) : 0));
    if (chefe) corpo.position.set(chefe.posicao.x, 0, chefe.posicao.z);
    corpo.position.y = ALTURA + Math.sin(relogio * (1.5 + furia * 2)) * 0.12;

    if (fase === "chegando") chegar(dt);
    else if (fase === "vivo" && chefe) viver(chefe, mundo, dt);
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

function montar(tela: WebGLRenderer) {
  const ambiente = new PMREMGenerator(tela).fromScene(new RoomEnvironment(), 0.04).texture;
  const pintura = pintarOlho();
  const ondas: Ondas = { tempo: { value: 0 }, cresce: { value: 1 }, murcho: { value: 0 } };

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
  const corpo = new Group().add(cabeca, peca(esculpirTentaculos(), tentaculo));
  corpo.scale.setScalar(ESCALA);

  return { corpo, cabeca, globo, cima, baixo, ondas, materiais: { globo: globoVivo, casca: [carne, osso, tentaculo] } };
}

function peca(forma: BufferGeometry, material: Material): Mesh {
  const malha = new Mesh(forma, material);
  malha.castShadow = true;
  malha.receiveShadow = true;
  return malha;
}

interface Ondas {
  tempo: { value: number };
  /** De 0 (debaixo do chão) a 1 (todos para fora). */
  cresce: { value: number };
  /** De 0 (vivos) a 1 (murchos no chão). */
  murcho: { value: number };
}

/** Move os tentáculos na placa de vídeo: quanto mais longe do corpo, mais balançam. */
function ondular(material: MeshPhysicalMaterial, { tempo, cresce, murcho }: Ondas): void {
  material.onBeforeCompile = (programa) => {
    programa.uniforms["uTempo"] = tempo;
    programa.uniforms["uCresce"] = cresce;
    programa.uniforms["uMurcho"] = murcho;
    programa.vertexShader = `uniform float uTempo, uCresce, uMurcho;\n${programa.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float longe = max(0., length(position.xz) - .7);
      float volta = atan(position.z, position.x);
      float fase = volta * 3.;
      transformed.y += (1. + sin(uTempo * 2.4 + fase + longe * 2.)) * .12 * longe;
      transformed.x += sin(uTempo * 1.7 + fase + longe * 2.) * .22 * longe;
      transformed.z += cos(uTempo * 1.5 + fase + longe * 2.) * .22 * longe;
      // Cada tentáculo sai do chão num momento diferente.
      float saiu = smoothstep(0., 1., clamp(uCresce * 1.8 - .8 * (.5 + .5 * sin(volta * 2. + 1.)), 0., 1.));
      transformed.xz *= mix(.45, 1., saiu);
      transformed.y -= (1. - saiu) * 2.6;
      transformed.xz *= 1. - .4 * uMurcho;
      transformed.y = mix(transformed.y, -1.75 - (1. - saiu) * .6, uMurcho * .9);`,
    )}`;
  };
}
