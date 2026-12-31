import { LORD } from "../../calculo/boss";
import type { Particles } from "../disparos/particles";
import { randomBetween } from "../math";

const { range, halfAngle } = LORD.slash;

export interface Slash {
  x: number;
  z: number;
  /** Where it points, on the floor (atan2 of z, x). */
  angle: number;
  echo: boolean;
  timeLeft: number;
}

/** The echo is a little weaker than the strike. */
const strengthOf = ({ echo }: Slash) => (echo ? 0.8 : 1);

/** Warning on the floor: sparks on the arc where the slash will pass. */
export function warn(glow: Particles, slash: Slash): void {
  for (let i = 0; i < 3; i++) {
    const a = slash.angle + randomBetween(-halfAngle, halfAngle), r = range * randomBetween(0.92, 1);
    glow.release({ x: slash.x + Math.cos(a) * r, y: 0.06, z: slash.z + Math.sin(a) * r, vy: 0.3, life: 0.25, size: [0.16 * strengthOf(slash), 0.04], color: ["#ff4a2a", "#a0000a"], alpha: [0.9, 0] });
  }
}

/** The slash coming down: a fan of sparks and red dust. */
export function strike(glow: Particles, smoke: Particles, slash: Slash): void {
  for (let i = 0; i < 46; i++) {
    const a = slash.angle + randomBetween(-halfAngle, halfAngle), r = randomBetween(1.2, range);
    const x = slash.x + Math.cos(a) * r, z = slash.z + Math.sin(a) * r;
    glow.release({ x, y: randomBetween(0.05, 0.4), z, vx: Math.cos(a) * 2, vy: randomBetween(0.5, 2.5), vz: Math.sin(a) * 2, gravity: -8, life: randomBetween(0.3, 0.7), size: [0.18 * strengthOf(slash), 0.03], color: ["#ffd0a0", "#ff1a1a"], alpha: [1, 0.4] });
    if (i % 3 === 0) smoke.release({ x, y: 0.1, z, vx: randomBetween(-0.5, 0.5), vy: randomBetween(0.2, 0.8), vz: randomBetween(-0.5, 0.5), life: randomBetween(0.6, 1), size: [0.4, 1.2], color: ["#6a0a14", "#200006"], alpha: [0.45, 0] });
  }
}
