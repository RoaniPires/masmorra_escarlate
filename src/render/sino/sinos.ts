import { congelar, haNevasca } from "../gelo-shader";
import { InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, type Scene, type Texture, Vector3 } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { esculpirSinoVivo } from "./escultura";
import { criarMateriais } from "./movimento";

/** Vivos e morrendo, ao mesmo tempo na tela. */
const MAXIMO = 40;
const CLARAO = 0.09;
/** Segundos que a carne leva para se esvaziar e o sino, para se desfazer. */
const MORTE = 2.2;
/** A esta distância do jogador, em casas, ele ergue o sino. */
const PERTO = 2;
const ATAQUE = 0.9;
const DESCANSO = 0.5;
/** O bruto é pesado: vira devagar. */
const VIRADA = 2.5;

interface Sino {
  gelo?: number;
  pausa?: number;
  x: number;
  z: number;
  giro: number;
  sorte: number;
  vida: number;
  clarao: number;
  /** Segundos desde que começou o ataque. */
  ataque: number;
  morte: number;
  andando: boolean;
}

interface Ponto {
  readonly x: number;
  readonly z: number;
}

/** Desenha todos os brutos. Devolve a função que os atualiza a cada quadro. */
export function criarSinos(cena: Scene, ambiente: Texture): (world: ReadonlyWorld, dt: number) => void {
  const relogio = { value: 0 };
  const { corpo, sombra } = criarMateriais(relogio, ambiente);
  const forma = esculpirSinoVivo();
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

  const vivos = new Map<object, Sino>();
  let morrendo: Sino[] = [];
  const matriz = new Matrix4();
  const lugar = new Vector3();
  const rotacao = new Quaternion();
  const eixo = new Vector3(0, 1, 0);
  const tamanho = new Vector3(1, 1, 1);

  function pintar(i: number, s: Sino): void {
    matriz.compose(lugar.set(s.x, 0, s.z), rotacao.setFromAxisAngle(eixo, s.giro), tamanho);
    malha.setMatrixAt(i, matriz);
    estado.setXYZW(i, s.sorte, Math.min(1, s.ataque / ATAQUE), s.morte, s.andando && s.ataque === 0 && s.morte === 0 ? 1 : 0);
    clarao.setX(i, s.clarao > 0 ? 1 : 0);
    gelo.setXY(i, s.gelo ?? 0, s.pausa ?? 0);
  }

  return (world, dt) => {
    relogio.value += dt;
    const [player] = world.with("player", "position");
    const sumidos = new Set(vivos.keys());
    let i = 0;

    const gela = haNevasca(world);
    for (const entidade of world.with("position", "velocity", "health", "appearance")) {
      if (entidade.appearance !== "brute" || i >= MAXIMO) continue;
      sumidos.delete(entidade);
      const { position, velocity, health } = entidade;
      let s = vivos.get(entidade);
      if (!s) {
        s = { x: 0, z: 0, giro: 0, sorte: Math.random(), vida: health.remaining, clarao: 0, ataque: 0, morte: 0, andando: false };
        vivos.set(entidade, s);
      }
      s.x = position.x;
      s.z = position.z;
      s.andando = Math.hypot(velocity.x, velocity.z) > 0.1;
      const longe = virar(s, position, player?.position, dt);
      atacar(s, longe < PERTO, dt);
      s.clarao = health.remaining < s.vida ? CLARAO : Math.max(0, s.clarao - dt);
      s.vida = health.remaining;
      congelar(s, gela ? (entidade.cold?.level ?? 0) : 0, relogio.value, dt);
      pintar(i, s);
      i += 1;
    }

    // Só cai quem morreu de fato: ao reiniciar a partida, todos somem de uma vez.
    const houveMorte = [...world.with("event")].some(({ event }) => event.kind === "death" && event.who === "brute");
    for (const entidade of sumidos) {
      const s = vivos.get(entidade);
      vivos.delete(entidade);
      if (s && houveMorte) morrendo.push({ ...s, ataque: 0, clarao: 0 });
      else morrendo = [];
    }
    for (const s of morrendo) s.morte += dt / MORTE;
    morrendo = morrendo.filter((s) => s.morte < 1);
    for (const s of morrendo) {
      if (i >= MAXIMO) break;
      pintar(i, s);
      i += 1;
    }

    malha.count = i;
    malha.instanceMatrix.needsUpdate = true;
    estado.needsUpdate = true;
    clarao.needsUpdate = true;
    gelo.needsUpdate = true;
  };
}

/** Vira o Sino devagar para o jogador e devolve a distância entre os dois. */
function virar(s: Sino, daqui: Ponto, player: Ponto | undefined, dt: number): number {
  if (!player) return Infinity;
  const x = player.x - daqui.x;
  const z = player.z - daqui.z;
  const alvo = Math.atan2(x, z);
  s.giro += Math.atan2(Math.sin(alvo - s.giro), Math.cos(alvo - s.giro)) * Math.min(1, dt * VIRADA);
  return Math.hypot(x, z);
}

/** Começa o ataque quando o jogador está perto; um ataque começado sempre termina. */
function atacar(s: Sino, perto: boolean, dt: number): void {
  if (s.ataque === 0 && !perto) return;
  s.ataque += dt;
  if (s.ataque > ATAQUE + DESCANSO) s.ataque = 0;
}
