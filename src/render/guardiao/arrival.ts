import { BLOWS, BREAKOUT, poseAt, poseTentacles, PULLS, ROAR, SLAMS } from "./arrival-pose";
import { TILT } from "./body";
import type { Moment, Stage } from "./stage";

/** The floor cracks and bursts, the tentacles grab on, the body drags itself out and the eye opens. */
export function arrive(stage: Stage, moment: Moment): void {
  const { body, crater, effects } = stage;
  const { t, now } = moment;
  const pose = poseAt(t);
  poseTentacles(t, body.tentacles);
  crater.crack.value = pose.crack;
  crater.hole.value = pose.hole;
  crater.embers.value = pose.embers;
  effects.darken(pose.darkness);

  // The body trembles with effort while it rises.
  const effort = pose.height < -0.05 ? 0.03 : 0;
  body.head.visible = pose.height > -3.9;
  body.head.position.set(Math.sin(t * 43) * effort, pose.height, Math.sin(t * 37) * effort);
  body.head.rotation.set(TILT, 0, pose.lean);
  body.stretch(pose.stretch);
  body.tentacles.body.value = pose.height;
  body.eye.rotation.set(0.15, pose.gaze * 0.5, 0);
  body.openEyelids(pose.eyelids);
  body.lightUp(pose.glow, 0, now);
  shakeFloor(stage, moment);
}

/** Stones, dust and tremor, each at the instant of the hit that causes it. */
function shakeFloor({ body, wave, dust, effects }: Stage, { t, dt }: Moment): void {
  const { x, z } = body.group.position;
  const passed = (instant: number) => t >= instant && t - dt < instant;
  const throwStones = (atX: number, atZ: number, count: number, strength: number, size: number) => {
    effects.release({ x: atX, y: 0.2, z: atZ, color: "#77575c", count, strength, size });
  };

  for (const [i, blow] of BLOWS.entries()) {
    if (!passed(blow)) continue;
    throwStones(x, z, 5 + i * 3, 2 + i * 0.7, 0.6);
    dust.release({ x, z, count: 3, strength: 1.5, size: 1.2 });
    effects.shake(0.1 + i * 0.06);
  }
  if (passed(BREAKOUT)) {
    throwStones(x, z, 46, 6.5, 2.1);
    dust.release({ x, z, count: 16, strength: 5, size: 2.6 });
    effects.shake(0.5);
  }
  for (const [i, slam] of SLAMS.entries()) {
    if (!passed(slam)) continue;
    const angle = (i / SLAMS.length) * Math.PI * 2 + 0.2;
    const tipX = x + Math.cos(angle) * 3, tipZ = z + Math.sin(angle) * 3;
    throwStones(tipX, tipZ, 4, 2.6, 0.8);
    dust.release({ x: tipX, z: tipZ, count: 2, strength: 1.8, size: 1.3 });
    effects.shake(0.13);
  }
  for (const pull of PULLS) {
    if (!passed(pull)) continue;
    const angle = Math.random() * 6.28;
    throwStones(x + Math.cos(angle) * 1.8, z + Math.sin(angle) * 1.8, 9, 3.4, 1.2);
    dust.release({ x, z, count: 4, strength: 3, size: 1.6 });
    effects.shake(0.2);
  }
  if (passed(ROAR + 0.08)) {
    wave.release(x, z);
    dust.release({ x, z, count: 10, strength: 6, size: 1.6 });
    effects.shake(0.55);
  }
}
