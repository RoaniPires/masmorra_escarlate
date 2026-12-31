import type { EntityWith, GameWorld } from "../world/world";
import { announce } from "./event";

const IMMUNITY_SECONDS = 1;

type LivingPlayer = EntityWith<"player" | "position" | "health">;

/** Takes one health from the player and, with none left, removes the player from the game. */
export function hurtPlayer(world: GameWorld, player: LivingPlayer): void {
  const { health, position } = player;
  health.remaining -= 1;
  announce(world, { kind: "hurt" }, position);
  if (health.remaining > 0) return;
  announce(world, { kind: "gameOver" }, position);
  world.remove(player);
}

/** A blow from outside: hurts and gives a moment without taking another. */
export function strikePlayer(world: GameWorld, player: LivingPlayer): void {
  player.health.immunity = IMMUNITY_SECONDS;
  hurtPlayer(world, player);
}
