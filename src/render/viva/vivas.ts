import type { Scene, Texture } from "three";
import { Matrix4, Quaternion, Vector3 } from "three";
import { JELLYFISH, jellyfishShape } from "../../calculo/enemies";
import type { ReadonlyWorld } from "../../mundo/world";
import { type Particles } from "../disparos/particles";
import { criarAguasVivas } from "./escultura";
import { criarNuvens } from "./nuvem";
import { randomBetween } from "../math";

/** Vivas, se dividindo e morrendo, ao mesmo tempo na tela. */
const MAXIMO = 16;
/** Segundos que a menor leva para murchar e se apagar. */
const MORTE = 1.4;
const VIRADA = 5;

interface Viva { x: number; z: number; giro: number; sorte: number; tamanho: number; rasga: number; morte: number; anda: number }

/** Desenha as águas-vivas e as nuvens delas. Devolve a função que as atualiza a cada quadro. */
export function criarVivas(cena: Scene, ambiente: Texture, brilho: Particles, fumaca: Particles): (world: ReadonlyWorld, dt: number) => void {
  const relogio = { value: 0 };
  const { malhas, estado } = criarAguasVivas(MAXIMO, relogio, ambiente);
  for (const malha of malhas) {
    malha.count = 0;
    cena.add(malha);
  }
  const nuvens = criarNuvens(cena, MAXIMO, relogio);

  const vivas = new Map<object, Viva>();
  let morrendo: Viva[] = [];
  const matriz = new Matrix4();
  const lugar = new Vector3();
  const rotacao = new Quaternion();
  const eixo = new Vector3(0, 1, 0);
  const tamanho = new Vector3();

  /** Um sopro de névoa quando a nuvem estoura. */
  function estouro(x: number, z: number, e: number): void {
    for (let i = 0; i < 10; i++) {
      const a = randomBetween(0, 6.28), v = randomBetween(2, 3.5) * e;
      fumaca.release({ x, y: randomBetween(0.1, 0.5), z, vx: Math.cos(a) * v, vy: randomBetween(0, 0.3), vz: Math.sin(a) * v, life: randomBetween(0.6, 0.9), size: [0.4 * e, 1.3 * e], color: ["#6a0a1c", "#1a0006"], alpha: [0.3, 0] });
    }
  }

  /** Garoa ácida pingando dos tentáculos. */
  function garoa(x: number, z: number, e: number): void {
    const a = randomBetween(0, 6.28), r = randomBetween(0, 0.7) * e;
    brilho.release({ x: x + Math.cos(a) * r, y: 0.9 * e, z: z + Math.sin(a) * r, vy: -randomBetween(1.5, 2.5), gravity: -10, life: 0.35, size: [0.05, 0.03], color: ["#ff6a6a", "#c0102a"], alpha: [0.9, 0.5] });
  }

  /** Pontinhos de luz que sobem quando ela se divide ou se apaga. */
  function centelhas(x: number, z: number, e: number): void {
    brilho.release({ x, y: 1.3 * e, z, life: 0.3, size: [0.5 * e, 2.8 * e], color: ["#ffc0c8", "#e0102a"], alpha: [0.8, 0], shape: 2 });
    for (let i = 0; i < 16; i++) {
      const a = randomBetween(0, 6.28), v = randomBetween(0.3, 1.6);
      brilho.release({ x: x + Math.cos(a) * 0.3 * e, y: randomBetween(0.6, 1.5) * e, z: z + Math.sin(a) * 0.3 * e, vx: Math.cos(a) * v, vy: randomBetween(0.4, 1.4), vz: Math.sin(a) * v, life: randomBetween(0.8, 1.6), size: [0.09 * e + 0.04, 0.02], color: ["#ff8a6a", "#d0102a"], alpha: [1, 0] });
    }
  }

  function pintar(i: number, v: Viva, dt: number): void {
    const e = jellyfishShape(v.tamanho).scale;
    matriz.compose(lugar.set(v.x, 0, v.z), rotacao.setFromAxisAngle(eixo, v.giro), tamanho.setScalar(e));
    for (const malha of malhas) malha.setMatrixAt(i, matriz);
    estado.setXYZW(i, v.sorte, v.rasga, v.morte, v.anda);
    const forca = v.morte > 0 ? Math.max(0, 1 - v.morte * 1.6) : Math.max(0, 1 - v.rasga * 1.2);
    if (nuvens.desenhar(i, v.x, v.z, JELLYFISH.range * e, forca, dt)) estouro(v.x, v.z, e);
    if (forca > 0.5 && Math.random() < dt * 14 * e) garoa(v.x, v.z, e);
  }

  return (world, dt) => {
    relogio.value += dt;
    const [player] = world.with("player", "position");
    const sumidos = new Set(vivas.keys());
    let i = 0;
    nuvens.comecar();

    for (const entidade of world.with("jellyfish", "position")) {
      if (i >= MAXIMO) break;
      sumidos.delete(entidade);
      const { jellyfish, position, velocity, mitosis } = entidade;
      let v = vivas.get(entidade);
      if (!v) {
        v = { x: position.x, z: position.z, giro: 0, sorte: Math.random(), tamanho: jellyfish.size, rasga: 0, morte: 0, anda: 0 };
        vivas.set(entidade, v);
      }
      v.x = position.x;
      v.z = position.z;
      const rasga = mitosis ? 1 - Math.max(0, mitosis.remaining) / JELLYFISH.mitosis : 0;
      if (rasga > 0 && v.rasga === 0) centelhas(v.x, v.z, jellyfishShape(v.tamanho).scale);
      v.rasga = rasga;
      // De frente para o jogador, menos quando está se dividindo.
      if (player && !mitosis) {
        const alvo = Math.atan2(player.position.x - position.x, player.position.z - position.z);
        v.giro += Math.atan2(Math.sin(alvo - v.giro), Math.cos(alvo - v.giro)) * Math.min(1, dt * VIRADA);
      }
      const mexe = !mitosis && velocity !== undefined && Math.hypot(velocity.x, velocity.z) > 0.3 ? 1 : 0;
      v.anda += (mexe - v.anda) * Math.min(1, dt * 4);
      pintar(i, v, dt);
      i += 1;
    }

    // Só se apaga quem morreu de fato; quem terminou a mitose já virou as filhas.
    const houveMorte = [...world.with("event")].some(({ event }) => event.kind === "death" && event.who === "jellyfish");
    for (const entidade of sumidos) {
      const v = vivas.get(entidade);
      vivas.delete(entidade);
      if (!v || v.rasga > 0) continue;
      if (houveMorte) {
        morrendo.push({ ...v, anda: 0, morte: 0.001 });
        centelhas(v.x, v.z, jellyfishShape(v.tamanho).scale);
      } else morrendo = [];
    }
    for (const v of morrendo) v.morte += dt / MORTE;
    morrendo = morrendo.filter((v) => v.morte < 1);
    for (const v of morrendo) {
      if (i >= MAXIMO) break;
      pintar(i, v, dt);
      i += 1;
    }

    for (let resto = i; resto < MAXIMO; resto++) nuvens.apagarDe(resto);
    nuvens.terminar();
    for (const malha of malhas) {
      malha.count = i;
      malha.instanceMatrix.needsUpdate = true;
    }
    estado.needsUpdate = true;
  };
}
