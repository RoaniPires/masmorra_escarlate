import {
  type BufferGeometry, DoubleSide, Group, type Material, MathUtils, Mesh, MeshPhysicalMaterial, PMREMGenerator,
  type Scene, type WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { MundoLeitura } from "../../mundo/mundo";
import {
  esculpirChifres, esculpirCilios, esculpirGlobo, esculpirPalpebra, esculpirTentaculos,
} from "./escultura";
import { pintarOlho } from "./pintura";

const { clamp, damp } = MathUtils;

const ESCALA = 1.4;
/** Altura do centro do olho, em casas. */
const ALTURA = 2.5;
/** O quanto a cabeça deita para trás, para o olho encarar a câmera lá do alto. */
const INCLINACAO = -0.7;
const CLARAO = 0.08;
/** Segundos antes de cuspir em que o olho se arregala e acende, para o jogador se preparar. */
const AVISO = 0.7;
const PISCADA = 0.24;

/** Monta o Guardião e devolve a função que o desenha enquanto o chefe estiver no mundo. */
export function criarGuardiao(cena: Scene, tela: WebGLRenderer): (mundo: MundoLeitura, dt: number) => void {
  const { corpo, cabeca, globo, cima, baixo, materiais, tempo } = montar(tela);
  corpo.visible = false;
  cena.add(corpo);

  let vida = 0;
  let clarao = 0;
  let piscada = 2;

  return (mundo, dt) => {
    const [chefe] = mundo.with("chefe", "posicao", "vida", "cuspe");
    corpo.visible = chefe !== undefined;
    if (!chefe) {
      vida = 0;
      return;
    }
    tempo.value += dt;
    const agora = tempo.value;
    const { posicao } = chefe;

    corpo.position.set(posicao.x, ALTURA + Math.sin(agora * 1.5) * 0.12, posicao.z);
    cabeca.rotation.z = Math.sin(agora * 0.9) * 0.06;

    // A pupila acompanha o jogador.
    const [jogador] = mundo.with("jogador", "posicao");
    if (jogador) {
      const x = jogador.posicao.x - posicao.x;
      const z = jogador.posicao.z - posicao.z;
      const distancia = Math.hypot(x, z) || 1;
      globo.rotation.y = damp(globo.rotation.y, (x / distancia) * 0.55, 8, dt);
      globo.rotation.x = damp(globo.rotation.x, (z / distancia) * 0.4, 8, dt);
    }

    const aviso = clamp(1 - chefe.cuspe.falta / AVISO, 0, 1);
    piscada -= dt;
    if (piscada < -PISCADA) piscada = 2 + Math.random() * 3;
    const fechado = piscada < 0 && aviso === 0 ? Math.sin((-piscada / PISCADA) * Math.PI) : 0;
    cima.rotation.x = -(0.6 + aviso * 0.2) * (1 - fechado);
    baixo.rotation.x = (0.42 + aviso * 0.15) * (1 - fechado);
    materiais.globo.emissiveIntensity = 0.9 + aviso * 2.5;

    clarao = chefe.vida.resta < vida ? CLARAO : Math.max(0, clarao - dt);
    vida = chefe.vida.resta;
    for (const material of materiais.casca) material.emissive.setScalar(clarao > 0 ? 0.13 : 0);
  };
}

function montar(tela: WebGLRenderer) {
  const ambiente = new PMREMGenerator(tela).fromScene(new RoomEnvironment(), 0.04).texture;
  const pintura = pintarOlho();
  const tempo = { value: 0 };

  const base = { vertexColors: true, envMap: ambiente, envMapIntensity: 0.25 };
  const carne = new MeshPhysicalMaterial({ ...base, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35, side: DoubleSide });
  const osso = new MeshPhysicalMaterial({ ...base, roughness: 0.55 });
  const tentaculo = carne.clone();
  ondular(tentaculo, tempo);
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

  return { corpo, cabeca, globo, cima, baixo, tempo, materiais: { globo: globoVivo, casca: [carne, osso, tentaculo] } };
}

function peca(forma: BufferGeometry, material: Material): Mesh {
  const malha = new Mesh(forma, material);
  malha.castShadow = true;
  malha.receiveShadow = true;
  return malha;
}

/** Faz os tentáculos se mexerem na placa de vídeo: quanto mais longe do corpo, mais balança. */
function ondular(material: MeshPhysicalMaterial, tempo: { value: number }): void {
  material.onBeforeCompile = (programa) => {
    programa.uniforms["uTempo"] = tempo;
    programa.vertexShader = `uniform float uTempo;\n${programa.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float longe = max(0., length(position.xz) - .7);
      float fase = atan(position.z, position.x) * 3.;
      transformed.y += (1. + sin(uTempo * 2.4 + fase + longe * 2.)) * .12 * longe;
      transformed.x += sin(uTempo * 1.7 + fase + longe * 2.) * .22 * longe;
      transformed.z += cos(uTempo * 1.5 + fase + longe * 2.) * .22 * longe;`,
    )}`;
  };
}
