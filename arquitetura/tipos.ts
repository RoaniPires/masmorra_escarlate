// Proves, during type checking, what the compiler already prevents. If one of these lines starts
// to compile, tsc reports the unused @ts-expect-error. This file never runs.
import { createWorld, asReadonly } from "../src/mundo/world";

export function proofs(): void {
  const world = createWorld();
  const readonlyWorld = asReadonly(world);

  for (const e of world.with("position")) {
    e.position.x = 1; // changing a component's value is allowed
    // @ts-expect-error replacing the whole component by hand is not allowed
    e.position = { x: 0, z: 0 };
  }
  for (const e of readonlyWorld.with("position")) {
    // @ts-expect-error the renderer and the HUD do not change values
    e.position.x = 1;
  }
  // @ts-expect-error the renderer and the HUD do not create entities
  readonlyWorld.add({});
}
