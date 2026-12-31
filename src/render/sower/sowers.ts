import type { Scene, Texture } from "three";
import type { ReadonlyWorld } from "../../world/world";
import { faceTarget, updateFlash } from "../creatures/behavior";
import { createHerd, type Creature, hasDied } from "../creatures/herd";
import { createBodyMaterials } from "../creatures/material";
import { SOWER_SHADER } from "./motion";
import { sculptSower } from "./sculpture";

const MAX = 12;
/** Seconds the sac takes to burst and crumble. */
const DEATH_TIME = 2.4;
/** Seconds before the shot at which the sac starts to swell. */
const CHARGE_TIME = 0.8;
/** Seconds of the recoil after the shot. */
const RECOIL_TIME = 0.2;
/** Fraction of the animation at which the blob comes out (it is in the motion file). */
const SHOT_AT = 0.65;
const TURN_SPEED = 8;

interface Sower extends Creature {
  seed: number;
  lastHealth: number;
  flash: number;
  /** From 0 to 1; 0 is at rest. */
  attack: number;
  walking: number;
}

/** Draws all the sowers. Returns the function that updates them every frame. */
export function createSowers(scene: Scene, environment: Texture): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const herd = createHerd({
    scene,
    models: [{ geometry: sculptSower(), ...createBodyMaterials(SOWER_SHADER, clock, { envMap: environment, envMapIntensity: 0.5 }) }],
    max: MAX,
    deathTime: DEATH_TIME,
    attributes: { aState: 4, aFlash: 1 },
    write(i, s: Sower, { aState, aFlash }) {
      aState.setXYZW(i, s.seed, s.attack, s.death, s.walking);
      aFlash.setX(i, s.flash > 0 ? 1 : 0);
    },
    fall: (s) => ({ ...s, attack: 0, flash: 0, walking: 0 }),
  });

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    for (const entity of world.with("seeding", "position", "velocity", "health")) {
      if (herd.isFull()) break;
      const { seeding, position, velocity, health } = entity;
      const s = herd.follow(entity, () => ({ x: 0, z: 0, heading: 0, death: 0, seed: Math.random(), lastHealth: health.remaining, flash: 0, attack: 0, walking: 1 }));
      s.x = position.x;
      s.z = position.z;
      faceTarget(s, player?.position, dt * TURN_SPEED);
      s.attack = attackAt(seeding.timeLeft, seeding.interval - seeding.timeLeft);
      s.walking += ((Math.hypot(velocity.x, velocity.z) > 0.5 ? 1 : 0) - s.walking) * Math.min(1, dt * 6);
      updateFlash(s, health.remaining, dt);
      herd.draw(s, dt);
    }
    herd.endFrame(hasDied(world, "sower"), dt);
  };
}

/** The animation follows the clock of the shot: it swells before it and recoils right after. */
function attackAt(untilShot: number, sinceShot: number): number {
  if (untilShot < CHARGE_TIME) return ((CHARGE_TIME - untilShot) / CHARGE_TIME) * SHOT_AT;
  if (sinceShot < RECOIL_TIME) return SHOT_AT + (sinceShot / RECOIL_TIME) * (1 - SHOT_AT);
  return 0;
}
