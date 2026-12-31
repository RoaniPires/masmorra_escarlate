import type { Particles } from "../disparos/particles";
import { randomBetween } from "../math";
import { MOUTH } from "./chimney";

/** The spit leaves the chimney, on the back: a flash and a roll of smoke. */
export function spit(glow: Particles, smoke: Particles, x: number, z: number): void {
  const { y } = MOUTH;
  glow.release({ x, y, z, life: 0.2, size: [1.2, 0.3], color: ["#ffb060", "#ff2a10"], alpha: [0.9, 0] });
  for (let k = 0; k < 6; k++) smoke.release({ x, y, z, vx: randomBetween(-0.5, 0.5), vy: randomBetween(1.5, 2.5), vz: randomBetween(-0.5, 0.5), life: 0.8, size: [0.3, 0.8], color: ["#4a0a12", "#0d0406"], alpha: [0.6, 0] });
}

/** The blob hits the floor. */
export function splash(glow: Particles, smoke: Particles, x: number, z: number): void {
  glow.release({ x, y: 0.3, z, life: 0.18, size: [2.2, 0.8], color: ["#ffb060", "#ff1a1a"], alpha: [0.9, 0] });
  glow.release({ x, y: 0.15, z, life: 0.4, size: [0.4, 3], color: ["#ff5a3a", "#6a0010"], alpha: [0.9, 0], shape: 2 });
  for (let k = 0; k < 14; k++) {
    const a = randomBetween(0, Math.PI * 2), v = randomBetween(1.5, 4.5);
    smoke.release({ x, y: 0.3, z, vx: Math.cos(a) * v, vy: randomBetween(2, 5), vz: Math.sin(a) * v, gravity: -12, life: randomBetween(0.5, 0.9), size: [0.16, 0.08], color: ["#8a0a18", "#2a0306"], alpha: [1, 0.6] });
  }
}

/** The sac of a dying sower bursts. */
export function burst(glow: Particles, smoke: Particles, x: number, z: number): void {
  glow.release({ x, y: 0.8, z, life: 0.3, size: [0.5, 3.4], color: ["#ff5a3a", "#6a0010"], alpha: [0.9, 0], shape: 2 });
  for (let k = 0; k < 20; k++) {
    const a = randomBetween(0, Math.PI * 2), v = randomBetween(1.5, 4);
    smoke.release({ x, y: 1, z, vx: Math.cos(a) * v, vy: randomBetween(1, 4), vz: Math.sin(a) * v, gravity: -12, life: randomBetween(0.6, 1), size: [0.2, 0.1], color: ["#8a0a18", "#2a0306"], alpha: [1, 0.6] });
  }
}
