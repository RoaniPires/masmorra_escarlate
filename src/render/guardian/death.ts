import { MathUtils } from "three";
import { TILT } from "./body";
import type { Moment, Stage } from "./stage";

const { smoothstep } = MathUtils;

/** How long the death lasts, in seconds, and when the body bursts. */
export const DEATH_TIME = 3.4;
export const BURST_AT = 2.1;

const PIECES = [["#8a1c2a", 60], ["#e8d3ac", 24], ["#f0ddd0", 20], ["#ff8a2b", 16]] as const;

/** The eye opens wide, trembles, rolls back and bursts; the tentacles wither. */
export function createDeath({ body, wave, crater, effects }: Stage) {
  let spurts = 0;

  /** Blood spurts from one side and another during the agony. */
  function spurt(x: number, z: number): void {
    spurts += 1;
    const angle = spurts * 2.2;
    effects.release({ x: x + Math.cos(angle), y: 2.6, z: z + Math.sin(angle), color: "#a02030", count: 10, strength: 3, size: 1 });
    effects.shake(0.14);
  }

  function burst(x: number, z: number): void {
    body.head.visible = false;
    for (const [color, count] of PIECES) effects.release({ x, y: 2.4, z, color, count, strength: 7, size: 1.5 });
    wave.release(x, z);
    effects.shake(0.6);
  }

  function writhe(agony: number, { t, dt, now }: Moment): void {
    const tremble = agony * 0.14;
    body.head.scale.setScalar(1 + smoothstep(t, 1.7, BURST_AT) * 0.35);
    body.head.position.set((Math.random() - 0.5) * tremble, -0.5 * smoothstep(t, 1.1, 1.8) + (Math.random() - 0.5) * tremble, 0);
    body.head.rotation.set(TILT - agony * 0.15, 0, Math.sin(t * 26) * 0.12 * agony);
    const rolls = t > 0.9;
    body.turnEye(rolls ? -1.15 : 0, 0, rolls ? 4 : 10, 6, dt);
    body.openEyelids(1 + smoothstep(t, 0, 0.15) * 0.5);
    const flicker = 0.5 + 0.5 * Math.sin(t * t * 22);
    const white = t < 0.12 ? 0.5 : t < BURST_AT ? smoothstep(t, 1.6, BURST_AT) * 0.5 : 0;
    body.lightUp(1 + flicker * 3 * agony, white, now);
  }

  return {
    reset(): void {
      spurts = 0;
    },
    update(moment: Moment): void {
      const { t } = moment;
      const { x, z } = body.group.position;
      writhe(smoothstep(t, 0.15, 1.6), moment);
      if (t >= BURST_AT) body.fury = 0;
      crater.embers.value = 0.35 * (1 - smoothstep(t, BURST_AT, DEATH_TIME));
      body.tentacles.body.value = 0;
      body.tentacles.wither.value = smoothstep(t, 1.2, 2.6);
      // At the end, what is left sinks.
      body.group.position.y -= smoothstep(t, DEATH_TIME - 0.7, DEATH_TIME) * 0.9;

      if (t < 1.6 && t > 0.4 + spurts * 0.3) spurt(x, z);
      if (t >= BURST_AT && body.head.visible) burst(x, z);
    },
  };
}
