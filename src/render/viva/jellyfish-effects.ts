import type { Particles } from "../disparos/particles";
import { randomBetween } from "../math";

/** A breath of mist when the cloud bursts. */
export function releaseMist(smoke: Particles, x: number, z: number, size: number): void {
  for (let i = 0; i < 10; i++) {
    const a = randomBetween(0, 6.28), v = randomBetween(2, 3.5) * size;
    smoke.release({ x, y: randomBetween(0.1, 0.5), z, vx: Math.cos(a) * v, vy: randomBetween(0, 0.3), vz: Math.sin(a) * v, life: randomBetween(0.6, 0.9), size: [0.4 * size, 1.3 * size], color: ["#6a0a1c", "#1a0006"], alpha: [0.3, 0] });
  }
}

/** Acid drizzle dripping from the tentacles. */
export function drizzle(glow: Particles, x: number, z: number, size: number): void {
  const a = randomBetween(0, 6.28), r = randomBetween(0, 0.7) * size;
  glow.release({ x: x + Math.cos(a) * r, y: 0.9 * size, z: z + Math.sin(a) * r, vy: -randomBetween(1.5, 2.5), gravity: -10, life: 0.35, size: [0.05, 0.03], color: ["#ff6a6a", "#c0102a"], alpha: [0.9, 0.5] });
}

/** Specks of light that rise when it splits or goes out. */
export function glimmer(glow: Particles, x: number, z: number, size: number): void {
  glow.release({ x, y: 1.3 * size, z, life: 0.3, size: [0.5 * size, 2.8 * size], color: ["#ffc0c8", "#e0102a"], alpha: [0.8, 0], shape: 2 });
  for (let i = 0; i < 16; i++) {
    const a = randomBetween(0, 6.28), v = randomBetween(0.3, 1.6);
    glow.release({ x: x + Math.cos(a) * 0.3 * size, y: randomBetween(0.6, 1.5) * size, z: z + Math.sin(a) * 0.3 * size, vx: Math.cos(a) * v, vy: randomBetween(0.4, 1.4), vz: Math.sin(a) * v, life: randomBetween(0.8, 1.6), size: [0.09 * size + 0.04, 0.02], color: ["#ff8a6a", "#d0102a"], alpha: [1, 0] });
  }
}
