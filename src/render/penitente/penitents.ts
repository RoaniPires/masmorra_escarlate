import { MathUtils, type Scene, type Texture } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { advanceAttack, faceTarget, updateFlash } from "../creatures/behavior";
import { createHerd, type Creature, hasDied } from "../creatures/herd";
import { createBodyMaterials } from "../creatures/material";
import { chill, hasBlizzard, makeFreezable } from "../ice-shader";
import { PENITENT_SHADER } from "./motion";
import { sculptPenitent } from "./sculpture";

const { smoothstep } = MathUtils;

const MAX = 180;
const SIZE = 0.85;
/** Seconds the robe takes to fall and crumble. */
const DEATH_TIME = 1.1;
/** At this distance from the player, in tiles, it pounces. */
const NEAR = 1.7;
const POUNCE_TIME = 0.62;
const REST_TIME = 0.45;
/** How fast it turns to the player; it slows down as it gets there. */
const TURN_SPEED = 8;

interface Penitent extends Creature {
  ice: number;
  frozenAt: number;
  /** Random from 0 to 1, so that each one moves at its own time. */
  seed: number;
  lastHealth: number;
  flash: number;
  /** Seconds since the pounce started. */
  pounce: number;
  /** How far the mask is open, from 0 to 1: it opens near the player. */
  open: number;
}

/** Draws all the common enemies. Returns the function that updates them every frame. */
export function createPenitents(scene: Scene, environment: Texture): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const body = createBodyMaterials(PENITENT_SHADER, clock, { envMap: environment, envMapIntensity: 0.3 });
  makeFreezable(body.material, true);
  makeFreezable(body.shadow, true);
  const herd = createHerd({
    scene,
    models: [{ geometry: sculptPenitent(), ...body }],
    max: MAX,
    size: SIZE,
    deathTime: DEATH_TIME,
    attributes: { aState: 4, aFlash: 1, aIce: 2 },
    write(i, p: Penitent, { aState, aFlash, aIce }) {
      const open = p.death > 0 ? Number(p.death < 0.3) : p.open;
      aState.setXYZW(i, p.seed, open, Math.min(1, p.pounce / POUNCE_TIME), p.death);
      aFlash.setX(i, p.flash > 0 ? 1 : 0);
      aIce.setXY(i, p.ice, p.frozenAt);
    },
    fall: (p) => ({ ...p, pounce: 0, flash: 0 }),
  });

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    const freezes = hasBlizzard(world);
    for (const entity of world.with("position", "velocity", "health", "appearance")) {
      if (entity.appearance !== "common" || herd.isFull()) continue;
      const { position, velocity, health, cold } = entity;
      const p = herd.follow(entity, () => ({ x: 0, z: 0, heading: 0, death: 0, ice: 0, frozenAt: 0, seed: Math.random(), lastHealth: health.remaining, flash: 0, pounce: 0, open: 0 }));
      p.x = position.x;
      p.z = position.z;
      const distance = faceTarget(p, player?.position, 1 - Math.exp(-TURN_SPEED * dt));
      sway(p, velocity, clock.value);
      p.pounce = advanceAttack(p.pounce, distance < NEAR, POUNCE_TIME + REST_TIME, dt);
      p.open = 1 - smoothstep(distance, 2, 4);
      updateFlash(p, health.remaining, dt);
      chill(p, freezes ? (cold?.level ?? 0) : 0, clock.value, dt);
      herd.draw(p, dt);
    }
    herd.endFrame(hasDied(world, "common"), dt);
  };
}

/** Sways a little sideways as it glides, like cloth in the air. */
function sway(p: Penitent, velocity: { x: number; z: number }, now: number): void {
  const speed = Math.hypot(velocity.x, velocity.z) || 1;
  const offset = Math.sin(now * 2.2 + p.seed * 9) * 0.12;
  p.x -= (velocity.z / speed) * offset;
  p.z += (velocity.x / speed) * offset;
}
