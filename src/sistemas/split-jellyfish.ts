import { JELLYFISH, jellyfishShape } from "../calculo/enemies";
import { createJellyfish } from "../entidades/enemy";
import { announce } from "../entidades/event";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/**
 * A dead jellyfish splits into two smaller ones when the mitosis ends: one on each side, as seen from the
 * player.
 */
export function splitJellyfishSystem(world: GameWorld, { dt }: Frame): void {
  const player = world.with("player", "position").first?.position;
  for (const mother of [...world.with("mitosis", "jellyfish", "position")]) {
    mother.mitosis.remaining -= dt;
    if (mother.mitosis.remaining > 0) continue;
    const { position, jellyfish } = mother;
    const x = (player?.x ?? position.x) - position.x;
    const z = (player?.z ?? position.z + 1) - position.z;
    const distance = Math.hypot(x, z) || 1;
    const offset = JELLYFISH.daughterOffset * jellyfishShape(jellyfish.size).scale;
    for (const side of [-1, 1]) {
      const daughter = { x: position.x - (z / distance) * offset * side, z: position.z + (x / distance) * offset * side };
      createJellyfish(world, daughter, jellyfish.size + 1, jellyfish.strength);
    }
    announce(world, { kind: "mitosis" }, position);
    world.remove(mother);
  }
}
