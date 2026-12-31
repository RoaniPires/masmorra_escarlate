import { JELLYFISH, jellyfishShape } from "../calculo/enemies";
import type { Position } from "../componentes/components";
import { announce } from "../entidades/event";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/**
 * Poisons a player who stays near any jellyfish: one heart every few seconds. There is a single timer, no
 * matter how many are near. Away from all of them for a while, the poison wears off.
 */
export function poisonPlayerSystem(world: GameWorld, { dt }: Frame): void {
  for (const player of world.with("player", "position", "health", "poison")) {
    const { poison, health, position } = player;
    if (isNearJellyfish(world, position)) {
      poison.time += dt;
      poison.away = 0;
    } else {
      poison.away += dt;
      if (poison.away >= JELLYFISH.poison.clearAfter) poison.time = 0;
    }
    const { blink, half, strike } = JELLYFISH.poison;
    poison.stage = poison.time >= strike ? 0 : poison.time >= half ? 2 : poison.time >= blink ? 1 : 0;
    if (poison.time < strike) continue;

    poison.time -= strike;
    health.remaining -= 1;
    announce(world, { kind: "hurt" }, position);
    if (health.remaining <= 0) {
      announce(world, { kind: "gameOver" }, position);
      world.remove(player);
    }
  }
}

/** Only living ones poison: one that is splitting has already lost "chase". */
function isNearJellyfish(world: GameWorld, place: Position): boolean {
  for (const { jellyfish, position } of world.with("jellyfish", "chase", "position")) {
    const range = JELLYFISH.range * jellyfishShape(jellyfish.size).scale;
    if (Math.hypot(position.x - place.x, position.z - place.z) <= range) return true;
  }
  return false;
}
