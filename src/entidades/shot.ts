import type { Components, Position, Velocity } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

/** What changes from one shot to another. With a target, it flies homing in on it. */
export interface ShotOptions {
  dagger?: boolean | undefined;
  target?: Partial<Components> | undefined;
  /** How much health it takes; 1 when absent. */
  damage?: number | undefined;
  /** How many more times it bounces and whom it has already hurt. */
  bounces?: number | undefined;
  wounded?: Partial<Components>[] | undefined;
}

/** One of the arcanist's shots: the star, or the Mind Dagger for whoever has the card. */
export function createShot(world: GameWorld, position: Position, velocity: Velocity, { dagger, target, damage, bounces = 0, wounded = [] }: ShotOptions = {}): void {
  const shot = dagger
    ? world.add({ position, velocity, shot: true, dagger: true, appearance: "dagger" })
    : world.add({ position, velocity, shot: true, appearance: "shot" });
  if (target) world.addComponent(shot, "homing", { target, age: 0 });
  if (damage !== undefined) world.addComponent(shot, "damage", damage);
  if (bounces > 0 || wounded.length > 0) world.addComponent(shot, "bounce", { remaining: bounces, wounded });
}
