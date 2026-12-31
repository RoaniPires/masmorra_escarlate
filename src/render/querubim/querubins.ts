import { congelar, haNevasca } from "../gelo-shader";
import { InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, type Scene, Vector3 } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { esculpirQuerubim } from "./escultura";
import { criarMateriais } from "./movimento";

/** Vivos e morrendo, ao mesmo tempo na tela. */
const MAXIMO = 120;
const TAMANHO = 0.9;
const CLARAO = 0.09;
/** Segundos que as asas levam para cair. */
const MORTE = 1.6;
/** A esta distância do jogador, em casas, ele mergulha. */
const PERTO = 1.4;
const MERGULHO = 0.5;
const DESCANSO = 0.3;
/** Até quanto o giro acompanha o jogador por segundo, em voltas inteiras. */
const VIRADA = 10;

interface Querubim {
  gelo?: number;
  pausa?: number;
  x: number;
  z: number;
  giro: number;
  sorte: number;
  vida: number;
  clarao: number;
  /** Segundos desde que começou o mergulho. */
  mergulho: number;
  /** De 0 (vivo) a 1 (só as asas no chão). */
  morte: number;
}

interface Ponto {
  readonly x: number;
  readonly z: number;
}

/** Desenha todos os corredores. Devolve a função que os atualiza a cada quadro. */
export function criarQuerubins(cena: Scene): (world: ReadonlyWorld, dt: number) => void {
  const relogio = { value: 0 };
  const materiais = criarMateriais(relogio);
  const { corpo, asas } = esculpirQuerubim();
  const estado = new InstancedBufferAttribute(new Float32Array(MAXIMO * 4), 4);
  const clarao = new InstancedBufferAttribute(new Float32Array(MAXIMO), 1);
  const gelo = new InstancedBufferAttribute(new Float32Array(MAXIMO * 2), 2);
  for (const forma of [corpo, asas]) {
    forma.setAttribute("aEstado", estado);
    forma.setAttribute("aClarao", clarao);
    forma.setAttribute("aGelo", gelo);
  }
  const malhaDoCorpo = new InstancedMesh(corpo, materiais.corpo, MAXIMO);
  const malhaDasAsas = new InstancedMesh(asas, materiais.asas, MAXIMO);
  malhaDoCorpo.customDepthMaterial = materiais.sombraDoCorpo;
  malhaDasAsas.customDepthMaterial = materiais.sombraDasAsas;
  malhaDoCorpo.receiveShadow = true;
  for (const malha of [malhaDoCorpo, malhaDasAsas]) {
    malha.castShadow = true;
    malha.frustumCulled = false;
    malha.count = 0;
    cena.add(malha);
  }

  const vivos = new Map<object, Querubim>();
  let morrendo: Querubim[] = [];
  const matriz = new Matrix4();
  const lugar = new Vector3();
  const rotacao = new Quaternion();
  const eixo = new Vector3(0, 1, 0);
  const tamanho = new Vector3().setScalar(TAMANHO);

  function pintar(i: number, q: Querubim): void {
    matriz.compose(lugar.set(q.x, 0, q.z), rotacao.setFromAxisAngle(eixo, q.giro), tamanho);
    malhaDoCorpo.setMatrixAt(i, matriz);
    malhaDasAsas.setMatrixAt(i, matriz);
    estado.setXYZW(i, q.sorte, Math.min(1, q.mergulho / MERGULHO), q.morte, 0);
    clarao.setX(i, q.clarao > 0 ? 1 : 0);
    gelo.setXY(i, q.gelo ?? 0, q.pausa ?? 0);
  }

  return (world, dt) => {
    relogio.value += dt;
    const [player] = world.with("player", "position");
    const sumidos = new Set(vivos.keys());
    let i = 0;

    const gela = haNevasca(world);
    for (const entidade of world.with("position", "health", "appearance")) {
      if (entidade.appearance !== "runner" || i >= MAXIMO) continue;
      sumidos.delete(entidade);
      const { position, health } = entidade;
      let q = vivos.get(entidade);
      if (!q) {
        q = { x: position.x, z: position.z, giro: 0, sorte: Math.random(), vida: health.remaining, clarao: 0, mergulho: 0, morte: 0 };
        vivos.set(entidade, q);
      }
      q.x = position.x;
      q.z = position.z;
      const longe = virar(q, position, player?.position, dt);
      mergulhar(q, longe < PERTO, dt);
      q.clarao = health.remaining < q.vida ? CLARAO : Math.max(0, q.clarao - dt);
      q.vida = health.remaining;
      congelar(q, gela ? (entidade.cold?.level ?? 0) : 0, relogio.value, dt);
      pintar(i, q);
      i += 1;
    }

    // Só cai quem morreu de fato: ao reiniciar a partida, todos somem de uma vez.
    const houveMorte = [...world.with("event")].some(({ event }) => event.kind === "death" && event.who === "runner");
    for (const entidade of sumidos) {
      const q = vivos.get(entidade);
      vivos.delete(entidade);
      if (q && houveMorte) morrendo.push({ ...q, mergulho: 0, clarao: 0 });
      else morrendo = [];
    }
    for (const q of morrendo) q.morte += dt / MORTE;
    morrendo = morrendo.filter((q) => q.morte < 1);
    for (const q of morrendo) {
      if (i >= MAXIMO) break;
      pintar(i, q);
      i += 1;
    }

    malhaDoCorpo.count = i;
    malhaDasAsas.count = i;
    malhaDoCorpo.instanceMatrix.needsUpdate = true;
    malhaDasAsas.instanceMatrix.needsUpdate = true;
    estado.needsUpdate = true;
    clarao.needsUpdate = true;
    gelo.needsUpdate = true;
  };
}

/** Vira o Querubim depressa para o jogador e devolve a distância entre os dois. */
function virar(q: Querubim, daqui: Ponto, player: Ponto | undefined, dt: number): number {
  if (!player) return Infinity;
  const x = player.x - daqui.x;
  const z = player.z - daqui.z;
  const alvo = Math.atan2(x, z);
  q.giro += Math.atan2(Math.sin(alvo - q.giro), Math.cos(alvo - q.giro)) * Math.min(1, dt * VIRADA);
  return Math.hypot(x, z);
}

/** Começa o mergulho quando o jogador está perto; um mergulho começado sempre termina. */
function mergulhar(q: Querubim, perto: boolean, dt: number): void {
  if (q.mergulho === 0 && !perto) return;
  q.mergulho += dt;
  if (q.mergulho > MERGULHO + DESCANSO) q.mergulho = 0;
}
