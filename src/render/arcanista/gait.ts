import { SHIN, SOLE, THIGH } from "./body";
import { createSpring, type Motion } from "./motion";
import type { Parts } from "./parts";
import { smooth } from "../math";

/** Bends the legs for this moment of the stride. Returns how high the hips are, resting on the feet. */
function bendLegs({ legs }: Parts, { stride, walk, tread }: Motion): number {
  // The stride is made only of smooth curves: any corner here becomes a jolt in the whole body.
  let sum = 0;
  for (const { thigh, shin, foot, side } of legs) {
    const f = stride + (side > 0 ? Math.PI : 0), front = Math.sin(f), coming = (0.5 + 0.5 * Math.cos(f + 0.5)) ** 2, leaving = (0.5 - 0.5 * front) ** 3, loose = side > 0 ? 1 - walk : 0;
    const q = -(0.08 + 0.6 * front) * tread - 0.16 * loose, j = (0.1 + 1.2 * coming) * tread + 0.3 * loose, p = (0.75 * leaving - 0.12 * (0.5 + 0.5 * front) ** 2 - (q + j) * (1 - coming) * 0.85) * tread - 0.1 * loose;
    // The feet land almost on a single line, one in front of the other.
    thigh.rotation.set(q, (1 - walk) * 0.18 * side, (0.03 * (1 - walk) - 0.065 * tread) * side);
    shin.rotation.x = j;
    foot.rotation.x = p;
    const footTilt = q + j + p, solePoint = SOLE * Math.cos(footTilt) + 0.11 * Math.sin(footTilt) * smooth(-0.1, 0.5, footTilt);
    sum += Math.exp(28 * (THIGH * Math.cos(q) + SHIN * Math.cos(q + j) + solePoint));
  }
  // The hips rest on the lowest foot; the change from one foot to the other is gradual.
  return Math.log(sum) / 28 - 0.012 + 0.04 * tread * Math.sin(stride) * Math.sin(stride);
}

/**
 * Standing and walking. The function it returns poses the whole body for this frame and says how high the
 * hips are.
 */
export function createGait(parts: Parts, motion: Motion): (dt: number) => number {
  const { legs, body, waist, neck, leftArm, leftElbow, rightArm, rightElbow, staff } = parts;
  const capeSpring = createSpring(70, 7), hairSpring = createSpring(85, 7), sideSpring = createSpring(75, 6.5);
  const headSpring = createSpring(140, 13), torsoSpring = createSpring(110, 13);

  return (dt) => {
    const { time: t, stride, walk, tread, flight, lean } = motion;
    const hip = bendLegs(parts, motion);
    const s = Math.sin(stride), breath = Math.sin(t * 2.2), swing = Math.sin(stride * 2 - 0.9), slow = Math.sin(t * 0.8) * (1 - walk);
    const run = Math.max(0, walk - 0.02);
    motion.capeLift = capeSpring(run * (0.85 - 0.15 * flight), dt);
    motion.hairLift = hairSpring(run * (0.8 - 0.1 * flight) + swing * 0.09 * tread, dt);
    motion.sideLag = sideSpring(lean + s * 0.2 * tread + slow * 0.08, dt);
    for (const { thigh, side } of legs) thigh.position.set(0.06 * side - 0.03 * s * tread + slow * 0.012, hip - 0.012 * s * side * tread, -0.02 * s * side * tread);
    // Hips: sway sideways and follow the leg that advances.
    body.position.set(-0.03 * s * tread + slow * 0.012, hip + breath * 0.003, 0);
    body.rotation.set(0.05 * tread, s * 0.2 * tread, -0.1 * s * tread + 0.06 * (1 - walk) + slow * 0.04 + lean * 0.12 * walk);
    body.scale.set(1, 1, 1);
    // Torso: upright and open, makes up for the hips with little turning and a moment of delay.
    const counter = Math.sin(stride - 0.35);
    waist.rotation.set(0.01 + torsoSpring(swing * 0.025 * tread, dt) + breath * 0.01, -counter * 0.32 * tread - slow * 0.05, 0.12 * counter * tread - 0.07 * (1 - walk) - slow * 0.06 + lean * 0.06 * walk);
    // The head makes up for the torso: the gaze stays steady while the body turns.
    neck.rotation.set(-0.3 - 0.05 * tread + headSpring(-swing * 0.03 * tread, dt) + Math.sin(t * 1.1) * 0.015, Math.sin(t * 0.7) * 0.1 * (1 - walk) + (counter * 0.32 - s * 0.2) * 0.9 * tread, -0.03 * counter * tread - lean * 0.06 + 0.04 * (1 - walk) + slow * 0.05);
    // Each arm advances with the leg on the opposite side, long and loose; the forearm arrives slightly
    // later.
    const lag = Math.sin(stride - 0.8);
    leftArm.rotation.set((-counter * 0.55 + 0.02) * tread - 0.12 * (1 - walk), -0.15 * counter * tread, 0.34 - 0.08 * tread + Math.sin(t * 1.8) * 0.02);
    leftElbow.rotation.set(-0.32 - (0.12 + 0.24 * lag) * tread, 0, -0.12);
    rightArm.rotation.set((-0.12 + counter * 0.2) * tread - 0.35 * (1 - walk), 0, -0.44 - 0.03 * lag * tread);
    rightElbow.rotation.x = -(0.55 - 0.1 * lag) * tread;
    staff.rotation.set(-rightArm.rotation.x - rightElbow.rotation.x + 0.1 + (0.14 + 0.05 * Math.sin(stride - 1.1)) * tread, 0, 0.6 + 0.3 * tread);
    return hip;
  };
}
