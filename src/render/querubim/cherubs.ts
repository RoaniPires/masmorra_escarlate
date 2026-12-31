import type { Scene } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { advanceAttack, faceTarget, updateFlash } from "../creatures/behavior";
import { createHerd, type Creature, hasDied } from "../creatures/herd";
import { createBodyMaterials } from "../creatures/material";
import { chill, hasBlizzard, makeFreezable } from "../ice-shader";
import { CHERUB_SHADER } from "./motion";
import { sculptCherub } from "./sculpture";

const MAX = 120;
const SIZE = 0.9;
/** Seconds the wings take to fall. */
const DEATH_TIME = 1.6;
/** At this distance from the player, in tiles, it dives. */
const NEAR = 1.4;
const DIVE_TIME = 0.5;
const REST_TIME = 0.3;
const TURN_SPEED = 10;

interface Cherub extends Creature {
  ice: number;
  frozenAt: number;
  seed: number;
  lastHealth: number;
  flash: number;
  /** Seconds since the dive started. */
  dive: number;
}

/** Draws all the runners. Returns the function that updates them every frame. */
export function createCherubs(scene: Scene): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const body = createBodyMaterials(CHERUB_SHADER, clock, {});
  const wings = createBodyMaterials({ ...CHERUB_SHADER, key: "cherub-wings" }, clock, { transparent: true, opacity: 0.55, depthWrite: false });
  for (const material of [body.material, body.shadow, wings.material, wings.shadow]) makeFreezable(material);
  const geometry = sculptCherub();
  const herd = createHerd({
    scene,
    models: [{ geometry: geometry.body, ...body }, { geometry: geometry.wings, ...wings, receivesShadow: false }],
    max: MAX,
    size: SIZE,
    deathTime: DEATH_TIME,
    attributes: { aState: 4, aFlash: 1, aIce: 2 },
    write(i, q: Cherub, { aState, aFlash, aIce }) {
      aState.setXYZW(i, q.seed, Math.min(1, q.dive / DIVE_TIME), q.death, 0);
      aFlash.setX(i, q.flash > 0 ? 1 : 0);
      aIce.setXY(i, q.ice, q.frozenAt);
    },
    fall: (q) => ({ ...q, dive: 0, flash: 0 }),
  });

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    const freezes = hasBlizzard(world);
    for (const entity of world.with("position", "health", "appearance")) {
      if (entity.appearance !== "runner" || herd.isFull()) continue;
      const { position, health, cold } = entity;
      const q = herd.follow(entity, () => ({ x: 0, z: 0, heading: 0, death: 0, ice: 0, frozenAt: 0, seed: Math.random(), lastHealth: health.remaining, flash: 0, dive: 0 }));
      q.x = position.x;
      q.z = position.z;
      const distance = faceTarget(q, player?.position, dt * TURN_SPEED);
      q.dive = advanceAttack(q.dive, distance < NEAR, DIVE_TIME + REST_TIME, dt);
      updateFlash(q, health.remaining, dt);
      chill(q, freezes ? (cold?.level ?? 0) : 0, clock.value, dt);
      herd.draw(q, dt);
    }
    herd.endFrame(hasDied(world, "runner"), dt);
  };
}
