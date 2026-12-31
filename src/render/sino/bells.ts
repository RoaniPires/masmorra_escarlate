import type { Scene, Texture } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import { advanceAttack, faceTarget, updateFlash } from "../creatures/behavior";
import { createHerd, type Creature, hasDied } from "../creatures/herd";
import { createBodyMaterials } from "../creatures/material";
import { chill, hasBlizzard, makeFreezable } from "../ice-shader";
import { BELL_SHADER } from "./motion";
import { sculptBell } from "./sculpture";

const MAX = 40;
/** Seconds the flesh takes to deflate and the bell to crumble. */
const DEATH_TIME = 2.2;
/** At this distance from the player, in tiles, it raises the bell. */
const NEAR = 2;
const ATTACK_TIME = 0.9;
const REST_TIME = 0.5;
/** The brute is heavy: it turns slowly. */
const TURN_SPEED = 2.5;

interface Bell extends Creature {
  ice: number;
  frozenAt: number;
  seed: number;
  lastHealth: number;
  flash: number;
  /** Seconds since the attack started. */
  attack: number;
  walking: boolean;
}

/** Draws all the brutes. Returns the function that updates them every frame. */
export function createBells(scene: Scene, environment: Texture): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const body = createBodyMaterials(BELL_SHADER, clock, { envMap: environment, envMapIntensity: 0.45 });
  makeFreezable(body.material);
  makeFreezable(body.shadow);
  const herd = createHerd({
    scene,
    models: [{ geometry: sculptBell(), ...body }],
    max: MAX,
    deathTime: DEATH_TIME,
    attributes: { aState: 4, aFlash: 1, aIce: 2 },
    write(i, s: Bell, { aState, aFlash, aIce }) {
      aState.setXYZW(i, s.seed, Math.min(1, s.attack / ATTACK_TIME), s.death, s.walking && s.attack === 0 ? 1 : 0);
      aFlash.setX(i, s.flash > 0 ? 1 : 0);
      aIce.setXY(i, s.ice, s.frozenAt);
    },
    fall: (s) => ({ ...s, attack: 0, flash: 0, walking: false }),
  });

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    const freezes = hasBlizzard(world);
    for (const entity of world.with("position", "velocity", "health", "appearance")) {
      if (entity.appearance !== "brute" || herd.isFull()) continue;
      const { position, velocity, health, cold } = entity;
      const s = herd.follow(entity, () => ({ x: 0, z: 0, heading: 0, death: 0, ice: 0, frozenAt: 0, seed: Math.random(), lastHealth: health.remaining, flash: 0, attack: 0, walking: false }));
      s.x = position.x;
      s.z = position.z;
      s.walking = Math.hypot(velocity.x, velocity.z) > 0.1;
      const distance = faceTarget(s, player?.position, dt * TURN_SPEED);
      s.attack = advanceAttack(s.attack, distance < NEAR, ATTACK_TIME + REST_TIME, dt);
      updateFlash(s, health.remaining, dt);
      chill(s, freezes ? (cold?.level ?? 0) : 0, clock.value, dt);
      herd.draw(s, dt);
    }
    herd.endFrame(hasDied(world, "brute"), dt);
  };
}
