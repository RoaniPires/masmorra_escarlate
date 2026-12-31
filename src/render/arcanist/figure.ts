import { MathUtils, PointLight, type Texture } from "three";
import { fly, rideStaff } from "./flight";
import { createGait } from "./gait";
import { createMotion, createSpring, type Motion } from "./motion";
import { buildParts, type Parts } from "./parts";
import { aimStaff, fall, flinch, type FigureState } from "./reactions";

/*
 * The Arcanist, heroine of the game. Drawn for the camera above: what shows the most is the cape, the long
 * hair and the hat brim, so that is where the embroidery and the runes are. The materials are the same as
 * the monsters' (cloth, leather, metal), so she belongs to the same world.
 */

/** Moves what never stops, even when she does: the hair, the book and the crystal of the staff. */
function sway(parts: Parts, { time: t, stride, walk, flight, hairLift, sideLag }: Motion): void {
  const { swaying, wind, book, leftCover, rightCover, crystal, splinters } = parts;
  swaying.forEach(({ g, weight, phase }) => {
    g.rotation.set((0.05 + 0.24 * hairLift + Math.sin(stride * 2 - 1.2 + phase * 0.3) * 0.05 * walk) * (weight > 0.9 ? 1 : 0.35), 0, (sideLag * 0.3 + Math.sin(t * 1.9 + phase * 0.8) * 0.02) * weight);
  });
  wind.value.set(sideLag * 0.3, 0.34 * hairLift, stride, 0.25 + walk);
  book.position.set(0.42 + Math.sin(t * 0.9) * 0.02, 0.95 + 0.3 * flight + Math.sin(t * 1.7) * 0.04, 0.12 - 0.12 * walk - 0.2 * flight);
  leftCover.rotation.y = 0.45;
  rightCover.rotation.y = -0.45 - Math.max(0, Math.sin(t * 0.8)) ** 20 * 0.4;
  book.rotation.set(-0.85, -0.25, 0);
  crystal.rotation.y = t * 1.4;
  crystal.position.y = Math.sin(t * 2.3) * 0.012;
  for (const { piece, phase } of splinters) {
    const a = t * 1.8 + phase;
    piece.position.set(Math.cos(a) * 0.1, Math.sin(a * 2) * 0.03, Math.sin(a) * 0.1);
  }
}

/** Builds the Arcanist. "animate" advances the animations according to "state". */
export function buildFigure(environment: Texture) {
  const motion = createMotion(), parts = buildParts(environment, motion);
  const { root, faces, materials, flash, express, hat, tip, pendant, neck, skirt, cape } = parts;
  const state: FigureState = { walking: false, aiming: false, cast: -1, hurt: -1, fall: -1, pace: 6, flying: false };
  const pose = createGait(parts, motion), flightSpring = createSpring(55, 11);
  let previousTurn = 0, blinkTimer = 2;

  /** How fast, how high and to which side she goes in this frame. */
  function advance(dt: number): void {
    motion.time += dt;
    motion.walk += ((state.walking && state.fall < 0 ? 1 : 0) - motion.walk) * Math.min(1, dt * 7);
    // Too fast to walk gracefully, she flies: the legs stop stepping and the body glides.
    motion.flight = Math.max(0, flightSpring(state.flying && state.fall < 0 ? 1 : 0, dt));
    motion.tread = motion.walk * Math.max(0, 1 - motion.flight);
    // The stride follows her pace, so the standing foot does not slide on the floor.
    motion.stride += dt * MathUtils.lerp(MathUtils.clamp(state.pace * 1.7, 6, 18) * motion.walk, 3, Math.min(1, motion.flight));
    // How much she turned in this frame: the cape, the hair and the hat stay behind and then catch up.
    const rotation = root.rotation.y, turned = Math.atan2(Math.sin(rotation - previousTurn), Math.cos(rotation - previousTurn)) / Math.max(dt, 0.001);
    previousTurn = rotation;
    motion.lean += (MathUtils.clamp(-turned * 0.15, -1, 1) - motion.lean) * Math.min(1, dt * 7);
  }

  function blink(dt: number): void {
    blinkTimer -= dt;
    const closed = blinkTimer < 0.11 && state.fall < 0;
    if (blinkTimer < 0) blinkTimer = 2 + Math.random() * 2.5;
    express(closed ? "blinking" : "open");
  }

  /** Advances the animation. */
  function animate(dt: number): void {
    advance(dt);
    const hip = pose(dt);
    fly(parts, motion);
    sway(parts, motion);
    for (const { m, base, strength } of materials) {
      m.emissive.copy(base);
      m.emissiveIntensity = strength;
    }
    flash.value = 0;
    blink(dt);
    aimStaff(parts, motion, state, dt);
    flinch(parts, state, dt);
    fall(parts, motion, state, hip, dt);
    if (motion.flight > 0.001) rideStaff(parts, motion);
    tip.move();
    skirt.move();
    cape.move();
    const end = tip.end();
    if (end) pendant.position.copy(end);
    pendant.rotation.x = -hat.rotation.x - neck.rotation.x;
  }

  // The lantern is not part of the figure: whoever draws it puts it straight in the scene (see arcanist.ts).
  const light = new PointLight("#bfe6ff", 0, 13, 1.6);
  return { root, state, animate, light, faces };
}
