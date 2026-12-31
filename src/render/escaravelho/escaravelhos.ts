import type { Scene, Texture } from "three";
import { Matrix4, Quaternion, Vector3 } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { type Particles } from "../disparos/particles";
import { criarEscaravelhos as montar } from "./escultura";
import { randomBetween } from "../math";

/** Quantos cabem na tela ao mesmo tempo. */
const MAXIMO = 4;
/** Segundos do empurrão e da pá caindo. */
const EMPURRAO = 0.55;
const QUEDA = 1.4;
/** Segundos para encolher as pernas, tombar de costas e virar cinza. */
const MORTE = 1.8;
const VIRADA = 10;

interface Besouro { x: number; z: number; morte: number; giro: number; sorte: number; anda: number; empurra: number; recarga: number; ferido: number; quebra: number; clarao: number; ix: number; iy: number; tinhaPa: boolean }

/** Desenha os escaravelhos. Devolve a função que os atualiza a cada quadro. */
export function criarEscaravelhos(cena: Scene, ambiente: Texture, brilho: Particles): (world: ReadonlyWorld, dt: number) => void {
  const relogio = { value: 0 };
  const { malhas, estado, escudo, morte } = montar(MAXIMO, relogio, ambiente);
  let morrendo: Besouro[] = [];
  for (const malha of malhas) {
    malha.count = 0;
    cena.add(malha);
  }
  const vivos = new Map<object, Besouro>();
  const matriz = new Matrix4();
  const lugar = new Vector3();
  const rotacao = new Quaternion();
  const eixo = new Vector3(0, 1, 0);
  const um = new Vector3(1, 1, 1);

  /** Faíscas onde o tiro bate na pá. */
  function faiscas(x: number, z: number, fx: number, fz: number): void {
    brilho.release({ x, y: 0.75, z, life: 0.16, size: [0.3, 1.2], color: ["#fff0c0", "#ff3a2a"], alpha: [1, 0], shape: 2 });
    for (let i = 0; i < 6; i++) brilho.release({ x, y: 0.75, z, vx: fx * randomBetween(1, 4) + randomBetween(-2, 2), vy: randomBetween(0, 3), vz: fz * randomBetween(1, 4) + randomBetween(-2, 2), gravity: -9, life: randomBetween(0.2, 0.4), size: [0.07, 0.02], color: ["#ffe08a", "#ff3a2a"], alpha: [1, 0.4] });
  }

  /** Lascas de quitina e sangue quando a pá se parte. */
  function estilhacar(x: number, z: number, fx: number, fz: number): void {
    for (let i = 0; i < 30; i++) {
      const a = Math.atan2(fx, fz) + randomBetween(-1.2, 1.2), v = randomBetween(2, 5);
      brilho.release({ x: x + fx * 1.3, y: randomBetween(0.3, 1.1), z: z + fz * 1.3, vx: Math.sin(a) * v, vy: randomBetween(1, 4), vz: Math.cos(a) * v, gravity: -14, life: randomBetween(0.5, 1), size: [0.12, 0.04], color: ["#ff8a4a", "#5a0a10"], alpha: [1, 0.5] });
    }
  }

  function pintar(i: number, b: Besouro): void {
    matriz.compose(lugar.set(b.x, 0, b.z), rotacao.setFromAxisAngle(eixo, b.giro), um);
    for (const malha of malhas) malha.setMatrixAt(i, matriz);
    estado.setXYZW(i, b.sorte, b.anda, Math.max(0, b.empurra), b.ferido);
    escudo.setXYZW(i, b.clarao, b.quebra, b.ix, b.iy);
    morte.setX(i, b.morte);
  }

  return (world, dt) => {
    relogio.value += dt;
    const [player] = world.with("player", "position");
    const eventos = [...world.with("event", "position")];
    const sumidos = new Set(vivos.keys());
    let i = 0;

    for (const entidade of world.with("scarab", "position")) {
      if (i >= MAXIMO) break;
      sumidos.delete(entidade);
      const { scarab, position, velocity, shovel } = entidade;
      let b = vivos.get(entidade);
      if (!b) {
        b = { x: position.x, z: position.z, morte: 0, giro: scarab.heading, sorte: Math.random(), anda: 0, empurra: -1, recarga: 0, ferido: shovel ? 0 : 1, quebra: shovel ? 0 : 1, clarao: 0, ix: 0, iy: 0.75, tinhaPa: shovel !== undefined };
        vivos.set(entidade, b);
      }
      b.x = position.x;
      b.z = position.z;
      b.giro += Math.atan2(Math.sin(scarab.heading - b.giro), Math.cos(scarab.heading - b.giro)) * Math.min(1, dt * VIRADA);
      const fx = Math.sin(b.giro), fz = Math.cos(b.giro);
      const mexe = velocity !== undefined && Math.hypot(velocity.x, velocity.z) > 0.3 ? 1 : 0;
      b.anda += (mexe - b.anda) * Math.min(1, dt * 6);

      // O empurrão: anima quando o jogador encosta de frente e é jogado para trás.
      b.recarga -= dt;
      const perto = player !== undefined && Math.hypot(player.position.x - position.x, player.position.z - position.z) < 2.4;
      if (shovel && perto && b.empurra < 0 && b.recarga <= 0 && eventos.some(({ event }) => event.kind === "knockback")) b.empurra = 0;
      if (b.empurra >= 0) {
        b.empurra += dt / EMPURRAO;
        if (b.empurra >= 1) {
          b.empurra = -1;
          b.recarga = 0.4;
        }
      }

      // O tiro que bateu na pá: o clarão nasce onde ele bateu.
      for (const { event, position: onde } of eventos) {
        if (event.kind !== "reflection") continue;
        const rx = onde.x - position.x, rz = onde.z - position.z;
        if (Math.hypot(rx, rz) > 2.5) continue;
        b.clarao = 1;
        b.ix = rx * fz - rz * fx;
        b.iy = 0.75;
        faiscas(onde.x, onde.z, fx, fz);
      }
      b.clarao = Math.max(0, b.clarao - dt * 3);

      // A pá quebrou: cai, e ele fica ferido.
      if (b.tinhaPa && !shovel) estilhacar(position.x, position.z, fx, fz);
      b.tinhaPa = shovel !== undefined;
      if (!shovel) {
        b.quebra = Math.min(1, b.quebra + dt / QUEDA);
        b.ferido = Math.min(1, b.ferido + dt / 0.8);
      }

      pintar(i, b);
      i += 1;
    }

    // Quem morreu de fato tomba e vira cinza; quem sumiu porque a partida recomeçou, some.
    const morreu = eventos.some(({ event }) => event.kind === "death" && event.who === "scarab");
    for (const entidade of sumidos) {
      const b = vivos.get(entidade);
      vivos.delete(entidade);
      if (b && morreu) morrendo.push({ ...b, anda: 0, empurra: -1, clarao: 0, morte: 0.001 });
    }
    if (player === undefined || (sumidos.size > 0 && !morreu)) morrendo = [];
    for (const b of morrendo) b.morte = Math.min(1, b.morte + dt / MORTE);
    morrendo = morrendo.filter((b) => b.morte < 1);
    for (const b of morrendo) {
      if (i >= MAXIMO) break;
      pintar(i, b);
      i += 1;
    }

    for (const malha of malhas) {
      malha.count = i;
      malha.instanceMatrix.needsUpdate = true;
    }
    estado.needsUpdate = true;
    escudo.needsUpdate = true;
    morte.needsUpdate = true;
  };
}

