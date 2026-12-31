import type { GameWorld } from "../mundo/world";

/** Faz as balas do redemoinho se afastarem do centro girando em volta dele. */
export function sistemaGirarBalas(world: GameWorld): void {
  for (const { spiral, position, velocity } of world.with("spiral", "position", "velocity")) {
    const x = position.x - spiral.x;
    const z = position.z - spiral.z;
    const distancia = Math.hypot(x, z);
    if (distancia === 0) continue;
    const fora = { x: x / distancia, z: z / distancia };
    // De lado é o "para fora" girado um quarto de volta.
    velocity.x = fora.x * spiral.outwardSpeed - fora.z * spiral.spinSpeed;
    velocity.z = fora.z * spiral.outwardSpeed + fora.x * spiral.spinSpeed;
  }
}
