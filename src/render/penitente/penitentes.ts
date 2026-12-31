import { congelar, haNevasca } from "../gelo-shader";
import { InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Quaternion, type Scene, type Texture, Vector3 } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { esculpirPenitente } from "./escultura";
import { criarMateriais } from "./movimento";

const { smoothstep, damp } = MathUtils;

/** Vivos e morrendo, ao mesmo tempo na tela. */
const MAXIMO = 180;
const TAMANHO = 0.85;
const CLARAO = 0.09;
/** Segundos que o manto leva para cair e se desfazer. */
const MORTE = 1.1;
/** A esta distância do jogador, em casas, ele dá o bote. */
const PERTO = 1.7;
const BOTE = 0.62;
const DESCANSO = 0.45;

interface Penitente {
  gelo?: number;
  pausa?: number;
  x: number;
  z: number;
  /** Para onde está virado, em radianos. */
  giro: number;
  /** Sorteio de 0 a 1, para cada um se mexer no seu tempo. */
  sorte: number;
  vida: number;
  clarao: number;
  /** Segundos desde que começou o bote. */
  bote: number;
  /** De 0 (vivo) a 1 (desfeito). */
  morte: number;
}

/** Desenha todos os inimigos comuns. Devolve a função que os atualiza a cada quadro. */
export function criarPenitentes(cena: Scene, ambiente: Texture): (world: ReadonlyWorld, dt: number) => void {
  const relogio = { value: 0 };
  const { corpo, sombra } = criarMateriais(relogio, ambiente);
  const forma = esculpirPenitente();
  const estado = new InstancedBufferAttribute(new Float32Array(MAXIMO * 4), 4);
  const clarao = new InstancedBufferAttribute(new Float32Array(MAXIMO), 1);
  forma.setAttribute("aEstado", estado);
  forma.setAttribute("aClarao", clarao);
  const gelo = new InstancedBufferAttribute(new Float32Array(MAXIMO * 2), 2);
  forma.setAttribute("aGelo", gelo);

  const malha = new InstancedMesh(forma, corpo, MAXIMO);
  malha.customDepthMaterial = sombra;
  malha.castShadow = true;
  malha.receiveShadow = true;
  malha.frustumCulled = false;
  malha.count = 0;
  cena.add(malha);

  const vivos = new Map<object, Penitente>();
  let morrendo: Penitente[] = [];

  const matriz = new Matrix4();
  const lugar = new Vector3();
  const rotacao = new Quaternion();
  const eixo = new Vector3(0, 1, 0);
  const tamanho = new Vector3().setScalar(TAMANHO);

  function pintar(i: number, p: Penitente, aberta: number): void {
    matriz.compose(lugar.set(p.x, 0, p.z), rotacao.setFromAxisAngle(eixo, p.giro), tamanho);
    malha.setMatrixAt(i, matriz);
    estado.setXYZW(i, p.sorte, aberta, Math.min(1, p.bote / BOTE), p.morte);
    clarao.setX(i, p.clarao > 0 ? 1 : 0);
    gelo.setXY(i, p.gelo ?? 0, p.pausa ?? 0);
  }

  return (world, dt) => {
    relogio.value += dt;
    const [player] = world.with("player", "position");
    const sumidos = new Set(vivos.keys());
    let i = 0;

    const gela = haNevasca(world);
    for (const entidade of world.with("position", "velocity", "health", "appearance")) {
      if (entidade.appearance !== "common" || i >= MAXIMO) continue;
      sumidos.delete(entidade);
      const { position, velocity, health } = entidade;
      let p = vivos.get(entidade);
      if (!p) {
        p = { x: 0, z: 0, giro: 0, sorte: Math.random(), vida: health.remaining, clarao: 0, bote: 0, morte: 0 };
        vivos.set(entidade, p);
      }
      const longe = virar(p, position, player?.position, dt);
      flutuar(p, position, velocity, relogio.value);
      darBote(p, longe < PERTO, dt);
      p.clarao = health.remaining < p.vida ? CLARAO : Math.max(0, p.clarao - dt);
      p.vida = health.remaining;
      congelar(p, gela ? (entidade.cold?.level ?? 0) : 0, relogio.value, dt);
      pintar(i, p, 1 - smoothstep(longe, 2, 4));
      i += 1;
    }

    // Só cai quem morreu de fato: ao reiniciar a partida, todos somem de uma vez.
    const houveMorte = [...world.with("event")].some(({ event }) => event.kind === "death" && event.who === "common");
    for (const entidade of sumidos) {
      const p = vivos.get(entidade);
      vivos.delete(entidade);
      if (p && houveMorte) morrendo.push({ ...p, bote: 0, clarao: 0 });
      else morrendo = [];
    }

    for (const p of morrendo) p.morte += dt / MORTE;
    morrendo = morrendo.filter((p) => p.morte < 1);
    for (const p of morrendo) {
      if (i >= MAXIMO) break;
      pintar(i, p, p.morte < 0.3 ? 1 : 0);
      i += 1;
    }

    malha.count = i;
    malha.instanceMatrix.needsUpdate = true;
    estado.needsUpdate = true;
    clarao.needsUpdate = true;
    gelo.needsUpdate = true;
  };
}

interface Ponto {
  readonly x: number;
  readonly z: number;
}

/** Vira o Penitente aos poucos para o jogador e devolve a distância entre os dois. */
function virar(p: Penitente, daqui: Ponto, player: Ponto | undefined, dt: number): number {
  if (!player) return Infinity;
  const x = player.x - daqui.x;
  const z = player.z - daqui.z;
  // Pelo caminho mais curto: de 170° para -170° gira 20°, não 340°.
  const falta = Math.atan2(Math.sin(Math.atan2(x, z) - p.giro), Math.cos(Math.atan2(x, z) - p.giro));
  p.giro = damp(p.giro, p.giro + falta, 8, dt);
  return Math.hypot(x, z);
}

/** Desliza no lugar em que o jogo o pôs, balançando um pouco de lado, como um pano no ar. */
function flutuar(p: Penitente, posicao: Ponto, velocidade: Ponto, agora: number): void {
  const rapidez = Math.hypot(velocidade.x, velocidade.z) || 1;
  const balanco = Math.sin(agora * 2.2 + p.sorte * 9) * 0.12;
  p.x = posicao.x + (-velocidade.z / rapidez) * balanco;
  p.z = posicao.z + (velocidade.x / rapidez) * balanco;
}

/** Começa o bote quando o jogador está perto; um bote começado sempre termina. */
function darBote(p: Penitente, perto: boolean, dt: number): void {
  if (p.bote === 0 && !perto) return;
  p.bote += dt;
  if (p.bote > BOTE + DESCANSO) p.bote = 0;
}
