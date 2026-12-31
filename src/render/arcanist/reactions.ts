import { MathUtils } from "three";
import type { Motion } from "./motion";
import type { Parts } from "./parts";

/** What the game tells the figure. "cast", "hurt" and "fall" count from 0 since they started; -1 is off. */
export interface FigureState { walking: boolean; aiming: boolean; cast: number; hurt: number; fall: number; pace: number; flying: boolean }

/** The cast: the runes open on the floor. Returns the jolt it gives to the body and the flare of the crystal. */
function castSpell({ runes }: Parts, state: FigureState, dt: number) {
  if (state.cast < 0) return { jolt: 0, flare: 0 };
  state.cast += dt / 0.3;
  const c = state.cast;
  runes.material.opacity = 0.55 * (c < 0.15 ? c / 0.15 : Math.max(0, 1 - (c - 0.15) / 0.85));
  runes.scale.setScalar(0.8 + c * 0.7);
  runes.rotation.z += dt * 2;
  if (c >= 1) { state.cast = -1; runes.material.opacity = 0; }
  return { jolt: Math.sin(Math.min(1, c) * Math.PI), flare: Math.max(0, 1 - c * 1.6) };
}

/**
 * Aiming: she points the staff; the free hand opens to the side and the cape blows back with each shot.
 */
export function aimStaff(parts: Parts, motion: Motion, state: FigureState, dt: number): void {
  const { rightArm, rightElbow, leftArm, staff, body, aura, crystalMaterial } = parts;
  const { time: t, walk, flight } = motion;
  motion.raise += ((state.aiming && state.fall < 0 ? 1 : 0) - motion.raise) * Math.min(1, dt * 12);
  const { jolt, flare } = castSpell(parts, state, dt);
  motion.gust += (jolt - motion.gust) * Math.min(1, dt * 14);
  // Sitting on the staff, she does not raise it: she shoots from where it is.
  const aim = motion.raise * Math.max(0, 1 - flight);
  if (aim > 0.001) {
    rightArm.rotation.x = MathUtils.lerp(rightArm.rotation.x, -1.35 + jolt * 0.18, aim);
    rightArm.rotation.z = -0.5 + 0.2 * aim;
    rightElbow.rotation.x *= 1 - aim;
    staff.rotation.x = -rightArm.rotation.x - rightElbow.rotation.x + 0.1 + 0.62 * aim - jolt * 0.25;
    staff.rotation.z = -rightArm.rotation.z + 0.1;
    leftArm.rotation.z += 0.45 * aim * (1 - walk * 0.6);
    body.rotation.x -= 0.05 * aim + 0.05 * jolt;
  }
  aura.scale.setScalar(0.42 + flare * 0.5 + Math.sin(t * 4) * 0.03);
  crystalMaterial.emissiveIntensity = 1.5 + flare * 2.5;
}

/** A hit: she shrinks back, flashes white and closes her eyes. */
export function flinch({ body, neck, flash, materials, express }: Parts, state: FigureState, dt: number): void {
  if (state.hurt < 0) return;
  state.hurt += dt / 0.4;
  const d = state.hurt, k = Math.sin(Math.min(1, d) * Math.PI);
  body.scale.set(1 + k * 0.07, 1 - k * 0.08, 1 + k * 0.07);
  body.rotation.x -= k * 0.3;
  neck.rotation.x -= k * 0.15;
  if (d < 0.35) flash.value = 0.6;
  if (d < 0.35) for (const { m } of materials) { m.emissive.setScalar(0.9); m.emissiveIntensity = 1; }
  if (d < 0.7) express("pain");
  if (d >= 1) state.hurt = -1;
}

/** Falling: kneels and sits, the head hangs and the little stars spin. */
export function fall(parts: Parts, { time: t }: Motion, state: FigureState, hip: number, dt: number): void {
  const { body, waist, neck, legs, leftArm, leftElbow, rightArm, rightElbow, staff, book, dizzyStars, express } = parts;
  const q = state.fall;
  if (q >= 0.35) express("dizzy");
  dizzyStars.visible = q >= 0.5;
  if (q < 0) return;
  state.fall = Math.min(state.fall + dt / 0.9, 3);
  const k = Math.min(1, q / 0.35), bounce = q > 0.35 && q < 0.6 ? Math.sin(((q - 0.35) / 0.25) * Math.PI) * 0.04 : 0;
  body.position.y = MathUtils.lerp(hip, 0.1, k) + bounce;
  body.rotation.set(-0.25 * k, 0, 0);
  waist.rotation.set(0, 0, 0);
  neck.rotation.x = 0.1 * k - 0.3 * (1 - k);
  neck.rotation.y = 0;
  neck.rotation.z = Math.sin(t * 3) * 0.07 * k;
  for (const { thigh, shin, foot, side } of legs) {
    thigh.position.set(0.08 * side, MathUtils.lerp(hip, 0.08, k), 0.04 * k);
    thigh.rotation.set(-1.5 * k, 0.14 * side * k, 0);
    shin.rotation.x = (side > 0 ? 0.1 : 0.35) * k;
    foot.rotation.x = -0.15 * k;
    if (side < 0) thigh.rotation.x -= 0.2 * k;
  }
  leftElbow.rotation.x = -0.2;
  rightElbow.rotation.x = 0;
  rightArm.rotation.set(-0.3 * k, 0, -0.5 - 0.6 * k);
  staff.rotation.set(0.3 * k, 0, 0.62 + 1.1 * k);
  leftArm.rotation.set(-0.3 * k, 0, 0.42 + 0.5 * k);
  book.position.set(0.45, 0.95 - 0.87 * k, 0.15);
  book.rotation.set((-Math.PI / 2) * k - 0.85 * (1 - k), -0.25, 0);
  dizzyStars.rotation.y = t * 4;
}
