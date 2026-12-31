import type { Scene, Texture } from "three";
import type { ReadonlyWorld } from "../../mundo/world";
import type { Particles } from "../disparos/particles";
import { createGemCrystals, type Gem } from "./gem-crystals";

/** Draws the gems. Returns the function that updates them every frame. */
export function createGems(scene: Scene, environment: Texture, glow: Particles): (world: ReadonlyWorld, dt: number) => void {
  const draw = createGemCrystals(scene, environment, glow);
  let who: object | undefined;

  return (world, dt) => {
    const [player] = world.with("player");
    // New run: the gems of the previous one vanish without bursting.
    const restarted = player !== who;
    who = player;
    const gems: Gem[] = [];
    if (!restarted) {
      for (const entity of world.with("gem", "position", "velocity")) {
        const { position, velocity } = entity;
        gems.push({ id: entity, x: position.x, z: position.z, vx: velocity.x, vz: velocity.z });
      }
    }
    draw(gems, dt, restarted);
  };
}
