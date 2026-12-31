import type { Scene } from "three";
import { Vector3 } from "three";
import { SOWER } from "../../calculo/enemies";
import type { ReadonlyWorld } from "../../mundo/world";
import { sorte, type Particulas } from "../disparos/particulas";
import { criarAviso, criarBolota, criarPoca } from "./chao";
import { BOCA } from "./escultura";

/** Quantas de cada coisa podem estar na tela ao mesmo tempo. */
const BOLOTAS = 8;
const POCAS = 20;
/** Altura do arco da bolota, em casas. */
const ARCO = 1.6;

/**
 * Desenha as bolotas no ar, o aviso no chão de onde cada uma vai cair e as poças.
 * As poças seguem as entidades: aparecem quando nascem e secam junto com elas.
 */
export function criarBolotas(cena: Scene, brilho: Particulas, fumaca: Particulas): (world: ReadonlyWorld, dt: number) => void {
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
      if (Math.random() < 0.8) fumaca.soltar({ x, y, z, vida: 0.5, tam: [0.22, 0.5], cor: ["#5a0a12", "#0d0406"], alfa: [0.6, 0] });
      brilho.soltar({ x, y, z, vida: 0.15, tam: [0.5, 0.1], cor: ["#ffb060", "#ff1a1a"], alfa: [0.8, 0] });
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
        brilho.soltar({ x: boca.x, y: boca.y, z: boca.z, vida: 0.2, tam: [1.2, 0.3], cor: ["#ffb060", "#ff2a10"], alfa: [0.9, 0] });
        for (let k = 0; k < 6; k++) fumaca.soltar({ x: boca.x, y: boca.y, z: boca.z, vx: sorte(-0.5, 0.5), vy: sorte(1.5, 2.5), vz: sorte(-0.5, 0.5), vida: 0.8, tam: [0.3, 0.8], cor: ["#4a0a12", "#0d0406"], alfa: [0.6, 0] });
      } else if (event.kind === "splash") {
        const { x, z } = position;
        brilho.soltar({ x, y: 0.3, z, vida: 0.18, tam: [2.2, 0.8], cor: ["#ffb060", "#ff1a1a"], alfa: [0.9, 0] });
        brilho.soltar({ x, y: 0.15, z, vida: 0.4, tam: [0.4, 3], cor: ["#ff5a3a", "#6a0010"], alfa: [0.9, 0], forma: 2 });
        for (let k = 0; k < 14; k++) {
          const a = sorte(0, Math.PI * 2);
          const v = sorte(1.5, 4.5);
          fumaca.soltar({ x, y: 0.3, z, vx: Math.cos(a) * v, vy: sorte(2, 5), vz: Math.sin(a) * v, gravidade: -12, vida: sorte(0.5, 0.9), tam: [0.16, 0.08], cor: ["#8a0a18", "#2a0306"], alfa: [1, 0.6] });
        }
      } else if (event.kind === "death" && event.who === "sower") {
        const { x, z } = position;
        brilho.soltar({ x, y: 0.8, z, vida: 0.3, tam: [0.5, 3.4], cor: ["#ff5a3a", "#6a0010"], alfa: [0.9, 0], forma: 2 });
        for (let k = 0; k < 20; k++) {
          const a = sorte(0, Math.PI * 2);
          const v = sorte(1.5, 4);
          fumaca.soltar({ x, y: 1, z, vx: Math.cos(a) * v, vy: sorte(1, 4), vz: Math.sin(a) * v, gravidade: -12, vida: sorte(0.6, 1), tam: [0.2, 0.1], cor: ["#8a0a18", "#2a0306"], alfa: [1, 0.6] });
        }
      }
    }
  };
}
