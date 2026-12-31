import { InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, type Scene, type Texture, Vector3 } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { esculpirSemeador } from "./escultura";
import { criarMateriais } from "./movimento";

/** Vivos e morrendo, ao mesmo tempo na tela. */
const MAXIMO = 12;
const CLARAO = 0.09;
/** Segundos que a bolsa leva para estourar e se desfazer. */
const MORTE = 2.4;
/** Segundos antes do disparo em que a bolsa começa a inchar. */
const CARGA = 0.8;
/** Segundos do coice depois do disparo. */
const COICE = 0.2;
/** Fração da animação em que a bolota sai (está em movimento.ts). */
const DISPARO = 0.65;
const VIRADA = 8;

interface Semeador {
  x: number;
  z: number;
  giro: number;
  sorte: number;
  vida: number;
  clarao: number;
  ataque: number;
  morte: number;
  anda: number;
}

/** Desenha todos os semeadores. Devolve a função que os atualiza a cada quadro. */
export function criarSemeadores(cena: Scene, ambiente: Texture): (world: ReadonlyWorld, dt: number) => void {
  const relogio = { value: 0 };
  const { corpo, sombra } = criarMateriais(relogio, ambiente);
  const forma = esculpirSemeador();
  const estado = new InstancedBufferAttribute(new Float32Array(MAXIMO * 4), 4);
  const clarao = new InstancedBufferAttribute(new Float32Array(MAXIMO), 1);
  forma.setAttribute("aEstado", estado);
  forma.setAttribute("aClarao", clarao);
  const malha = new InstancedMesh(forma, corpo, MAXIMO);
  malha.customDepthMaterial = sombra;
  malha.castShadow = true;
  malha.receiveShadow = true;
  malha.frustumCulled = false;
  malha.count = 0;
  cena.add(malha);

  const vivos = new Map<object, Semeador>();
  let morrendo: Semeador[] = [];
  const matriz = new Matrix4();
  const lugar = new Vector3();
  const rotacao = new Quaternion();
  const eixo = new Vector3(0, 1, 0);
  const tamanho = new Vector3(1, 1, 1);

  function pintar(i: number, s: Semeador): void {
    matriz.compose(lugar.set(s.x, 0, s.z), rotacao.setFromAxisAngle(eixo, s.giro), tamanho);
    malha.setMatrixAt(i, matriz);
    estado.setXYZW(i, s.sorte, s.ataque, s.morte, s.anda);
    clarao.setX(i, s.clarao > 0 ? 1 : 0);
  }

  return (world, dt) => {
    relogio.value += dt;
    const [player] = world.with("player", "position");
    const sumidos = new Set(vivos.keys());
    let i = 0;

    for (const entidade of world.with("seeding", "position", "velocity", "health")) {
      if (i >= MAXIMO) break;
      sumidos.delete(entidade);
      const { seeding, position, velocity, health } = entidade;
      let s = vivos.get(entidade);
      if (!s) {
        s = { x: 0, z: 0, giro: 0, sorte: Math.random(), vida: health.remaining, clarao: 0, ataque: 0, morte: 0, anda: 1 };
        vivos.set(entidade, s);
      }
      s.x = position.x;
      s.z = position.z;
      // Sempre de frente para o jogador, com os olhos nele.
      if (player) {
        const alvo = Math.atan2(player.position.x - position.x, player.position.z - position.z);
        s.giro += Math.atan2(Math.sin(alvo - s.giro), Math.cos(alvo - s.giro)) * Math.min(1, dt * VIRADA);
      }
      // A animação segue o relógio do disparo: incha antes dele e dá o coice logo depois.
      const desde = seeding.interval - seeding.timeLeft;
      if (seeding.timeLeft < CARGA) s.ataque = ((CARGA - seeding.timeLeft) / CARGA) * DISPARO;
      else if (desde < COICE) s.ataque = DISPARO + (desde / COICE) * (1 - DISPARO);
      else s.ataque = 0;
      s.anda += ((Math.hypot(velocity.x, velocity.z) > 0.5 ? 1 : 0) - s.anda) * Math.min(1, dt * 6);
      s.clarao = health.remaining < s.vida ? CLARAO : Math.max(0, s.clarao - dt);
      s.vida = health.remaining;
      pintar(i, s);
      i += 1;
    }

    // Só estoura quem morreu de fato: ao reiniciar a partida, todos somem de uma vez.
    const houveMorte = [...world.with("event")].some(({ event }) => event.kind === "death" && event.who === "sower");
    for (const entidade of sumidos) {
      const s = vivos.get(entidade);
      vivos.delete(entidade);
      if (s && houveMorte) morrendo.push({ ...s, ataque: 0, clarao: 0, anda: 0 });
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
  };
}
