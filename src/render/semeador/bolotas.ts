import type { Scene } from "three";
import { Vector3 } from "three";
import { SOWER } from "../../calculo/enemies";
import type { ReadonlyWorld } from "../../mundo/world";
import { type Particles } from "../disparos/particles";
import { criarAviso, criarBolota, criarPoca } from "./chao";
import { BOCA } from "./escultura";
import { randomBetween } from "../math";

/** Quantas de cada coisa podem estar na tela ao mesmo tempo. */
const BOLOTAS = 8;
const POCAS = 20;
/** Altura do arco da bolota, em casas. */
const ARCO = 1.6;

/**
 * Desenha as bolotas no ar, o aviso no chão de onde cada uma vai cair e as poças.
 * As poças seguem as entidades: aparecem quando nascem e secam junto com elas.
 */
export function criarBolotas(cena: Scene, brilho: Particles, fumaca: Particles): (world: ReadonlyWorld, dt: number) => void {
  const bolotas = Array.from({ length: BOLOTAS }, () => {
    const bolota = criarBolota();
    bolota.castShadow = true;
    const aviso = criarAviso(SOWER.puddle.radius);
    bolota.visible = aviso.malha.visible = false;
    cena.add(bolota, aviso.malha);
    return { bolota, aviso };
  });
  const pocas = Array.from({ length: POCAS }, (_, i) => {
    const poca = criarPoca(SOWER.puddle.radius * 1.05);
    poca.malha.visible = false;
    poca.malha.position.y = 0.02 + i * 0.0005;
    cena.add(poca.malha);
    return poca;
  });
  const boca = new Vector3();
  let t = 0;

  return (world, dt) => {
    t += dt;

    // A bolota sai da chaminé, de costas, e cai em arco no ponto marcado.
    let i = 0;
    for (const { blob, position } of world.with("blob", "position")) {
      const par = bolotas[i];
      if (!par) break;
      i += 1;
      const k = 1 - Math.max(0, blob.timeLeft) / blob.total;
      const altura = BOCA.y * (1 - k) + Math.sin(k * Math.PI) * ARCO + 0.2 * k;
      par.bolota.position.set(blob.x + (position.x - blob.x) * k, altura, blob.z + (position.z - blob.z) * k);
      par.bolota.rotation.set(t * 6, 0, t * 4);
      par.bolota.visible = true;
      par.aviso.malha.position.set(position.x, 0.03, position.z);
      par.aviso.progresso.value = k;
      par.aviso.relogio.value = t;
      par.aviso.malha.visible = true;
      const { x, y, z } = par.bolota.position;
      if (Math.random() < 0.8) fumaca.release({ x, y, z, life: 0.5, size: [0.22, 0.5], color: ["#5a0a12", "#0d0406"], alpha: [0.6, 0] });
      brilho.release({ x, y, z, life: 0.15, size: [0.5, 0.1], color: ["#ffb060", "#ff1a1a"], alpha: [0.8, 0] });
    }
    for (const par of bolotas.slice(i)) par.bolota.visible = par.aviso.malha.visible = false;

    // As poças: a vida da poça no desenho vai de 0 (acabou de cair) a 1 (secou).
    let j = 0;
    for (const { puddle, position } of world.with("puddle", "position")) {
      const desenho = pocas[j];
      if (!desenho) break;
      j += 1;
      desenho.malha.position.x = position.x;
      desenho.malha.position.z = position.z;
      desenho.vida.value = Math.min(0.999, Math.max(0.0001, 1 - puddle.remaining / SOWER.puddle.duration));
      desenho.tempo.value = t;
      desenho.malha.visible = true;
    }
    for (const desenho of pocas.slice(j)) desenho.malha.visible = false;

    for (const { event, position } of world.with("event", "position")) {
      if (event.kind === "seed") {
        // O cuspe sai da chaminé, nas costas: um clarão e um rolo de fumaça.
        boca.set(position.x, BOCA.y, position.z);
        brilho.release({ x: boca.x, y: boca.y, z: boca.z, life: 0.2, size: [1.2, 0.3], color: ["#ffb060", "#ff2a10"], alpha: [0.9, 0] });
        for (let k = 0; k < 6; k++) fumaca.release({ x: boca.x, y: boca.y, z: boca.z, vx: randomBetween(-0.5, 0.5), vy: randomBetween(1.5, 2.5), vz: randomBetween(-0.5, 0.5), life: 0.8, size: [0.3, 0.8], color: ["#4a0a12", "#0d0406"], alpha: [0.6, 0] });
      } else if (event.kind === "splash") {
        const { x, z } = position;
        brilho.release({ x, y: 0.3, z, life: 0.18, size: [2.2, 0.8], color: ["#ffb060", "#ff1a1a"], alpha: [0.9, 0] });
        brilho.release({ x, y: 0.15, z, life: 0.4, size: [0.4, 3], color: ["#ff5a3a", "#6a0010"], alpha: [0.9, 0], shape: 2 });
        for (let k = 0; k < 14; k++) {
          const a = randomBetween(0, Math.PI * 2);
          const v = randomBetween(1.5, 4.5);
          fumaca.release({ x, y: 0.3, z, vx: Math.cos(a) * v, vy: randomBetween(2, 5), vz: Math.sin(a) * v, gravity: -12, life: randomBetween(0.5, 0.9), size: [0.16, 0.08], color: ["#8a0a18", "#2a0306"], alpha: [1, 0.6] });
        }
      } else if (event.kind === "death" && event.who === "sower") {
        const { x, z } = position;
        brilho.release({ x, y: 0.8, z, life: 0.3, size: [0.5, 3.4], color: ["#ff5a3a", "#6a0010"], alpha: [0.9, 0], shape: 2 });
        for (let k = 0; k < 20; k++) {
          const a = randomBetween(0, Math.PI * 2);
          const v = randomBetween(1.5, 4);
          fumaca.release({ x, y: 1, z, vx: Math.cos(a) * v, vy: randomBetween(1, 4), vz: Math.sin(a) * v, gravity: -12, life: randomBetween(0.6, 1), size: [0.2, 0.1], color: ["#8a0a18", "#2a0306"], alpha: [1, 0.6] });
        }
      }
    }
  };
}
