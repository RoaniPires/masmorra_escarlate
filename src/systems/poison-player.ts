import { JELLYFISH, jellyfishShape } from "../formulas/enemies";
import { isWithin } from "../formulas/geometry";
import type { Position } from "../components/components";
import { hurtPlayer } from "../entities/player-damage";
import type { GameWorld } from "../world/world";
import type { Frame } from "../world/frame";

/**
 * Poisons a player who stays near any jellyfish: one heart every few seconds. There is a single timer, no
 * matter how many are near. Away from all of them for a while, the poison wears off.
 */
export function poisonPlayerSystem(world: GameWorld, { dt }: Frame): void {
  for (const player of world.with("player", "position", "health", "poison")) {
    const { poison, position } = player;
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
    hurtPlayer(world, player);
  }
}

/** Only living ones poison: one that is splitting has already lost "chase". */
function isNearJellyfish(world: GameWorld, place: Position): boolean {
  for (const { jellyfish, position } of world.with("jellyfish", "chase", "position")) {
    const range = JELLYFISH.range * jellyfishShape(jellyfish.size).scale;
    if (isWithin(position, place, range)) return true;
  }
  return false;
}
