import type { Scene, Texture } from "three";
import { JELLYFISH, jellyfishShape } from "../../calculo/enemies";
import type { ReadonlyWorld } from "../../mundo/world";
import { faceTarget } from "../creatures/behavior";
import { createHerd, type Creature, hasDied } from "../creatures/herd";
import { createBodyMaterials } from "../creatures/material";
import type { Particles } from "../disparos/particles";
import { createClouds } from "./cloud";
import { drizzle, glimmer, releaseMist } from "./jellyfish-effects";
import { JELLYFISH_SHADER } from "./motion";
import { sculptInsides, sculptJelly } from "./sculpture";

const MAX = 16;
/** Seconds the smallest one takes to wither and go out. */
const DEATH_TIME = 1.4;
const TURN_SPEED = 5;

interface Jelly extends Creature {
  seed: number;
  size: number;
  /** How far the mitosis is, from 0 to 1. */
  split: number;
  walking: number;
}

/** Draws the jellyfish and their clouds. Returns the function that updates them every frame. */
export function createJellyfish(scene: Scene, environment: Texture, glow: Particles, smoke: Particles): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const look = { envMap: environment, envMapIntensity: 0.8, roughness: 0.15 };
  const jelly = createBodyMaterials(JELLYFISH_SHADER, clock, { ...look, transparent: true, depthWrite: false });
  const insides = createBodyMaterials({ ...JELLYFISH_SHADER, key: "jellyfish-insides" }, clock, look);
  const herd = createHerd({
    scene,
    models: [{ geometry: sculptJelly(), ...jelly, receivesShadow: false, order: 1 }, { geometry: sculptInsides(), ...insides, receivesShadow: false }],
    max: MAX,
    size: (v: Jelly) => v.size,
    deathTime: DEATH_TIME,
    attributes: { aState: 4 },
    write(i, v: Jelly, { aState }, dt) {
      aState.setXYZW(i, v.seed, v.split, v.death, v.walking);
      const strength = v.death > 0 ? Math.max(0, 1 - v.death * 1.6) : Math.max(0, 1 - v.split * 1.2);
      if (clouds.draw(i, v.x, v.z, JELLYFISH.range * v.size, strength, dt)) releaseMist(smoke, v.x, v.z, v.size);
      if (strength > 0.5 && Math.random() < dt * 14 * v.size) drizzle(glow, v.x, v.z, v.size);
    },
    fall(v, someDied) {
      // Whoever finished mitosis has already become the daughters.
      if (v.split > 0) return undefined;
      if (someDied) glimmer(glow, v.x, v.z, v.size);
      return { ...v, walking: 0, death: 0.001 };
    },
  });
  const clouds = createClouds(scene, MAX, clock);

  return (world, dt) => {
    clock.value += dt;
    const [player] = world.with("player", "position");
    for (const entity of world.with("jellyfish", "position")) {
      if (herd.isFull()) break;
      const { jellyfish, position, velocity, mitosis } = entity;
      const v = herd.follow(entity, () => ({ x: 0, z: 0, heading: 0, death: 0, seed: Math.random(), size: jellyfishShape(jellyfish.size).scale, split: 0, walking: 0 }));
      v.x = position.x;
      v.z = position.z;
      const split = mitosis ? 1 - Math.max(0, mitosis.remaining) / JELLYFISH.mitosis : 0;
      if (split > 0 && v.split === 0) glimmer(glow, v.x, v.z, v.size);
      v.split = split;
      if (!mitosis) faceTarget(v, player?.position, dt * TURN_SPEED);
      const moving = !mitosis && velocity !== undefined && Math.hypot(velocity.x, velocity.z) > 0.3 ? 1 : 0;
      v.walking += (moving - v.walking) * Math.min(1, dt * 4);
      herd.draw(v, dt);
    }
    clouds.finish(herd.endFrame(hasDied(world, "jellyfish"), dt));
  };
}
