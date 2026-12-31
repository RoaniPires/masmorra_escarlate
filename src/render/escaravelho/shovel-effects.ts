import type { Particles } from "../disparos/particles";
import { randomBetween } from "../math";

/** Height of the shots, in tiles. */
export const HIT_HEIGHT = 0.75;

/** Sparks where the shot hits the shovel. */
export function releaseSparks(glow: Particles, x: number, z: number, frontX: number, frontZ: number): void {
  glow.release({ x, y: HIT_HEIGHT, z, life: 0.16, size: [0.3, 1.2], color: ["#fff0c0", "#ff3a2a"], alpha: [1, 0], shape: 2 });
  for (let i = 0; i < 6; i++) glow.release({ x, y: HIT_HEIGHT, z, vx: frontX * randomBetween(1, 4) + randomBetween(-2, 2), vy: randomBetween(0, 3), vz: frontZ * randomBetween(1, 4) + randomBetween(-2, 2), gravity: -9, life: randomBetween(0.2, 0.4), size: [0.07, 0.02], color: ["#ffe08a", "#ff3a2a"], alpha: [1, 0.4] });
}

/** Chips of chitin and blood when the shovel breaks. */
export function shatter(glow: Particles, x: number, z: number, frontX: number, frontZ: number): void {
  for (let i = 0; i < 30; i++) {
    const a = Math.atan2(frontX, frontZ) + randomBetween(-1.2, 1.2), v = randomBetween(2, 5);
    glow.release({ x: x + frontX * 1.3, y: randomBetween(0.3, 1.1), z: z + frontZ * 1.3, vx: Math.sin(a) * v, vy: randomBetween(1, 4), vz: Math.cos(a) * v, gravity: -14, life: randomBetween(0.5, 1), size: [0.12, 0.04], color: ["#ff8a4a", "#5a0a10"], alpha: [1, 0.5] });
  }
}
