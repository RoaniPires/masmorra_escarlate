import { STARTING_INTERVAL } from "../formulas/power";
import { levelGoal } from "../formulas/levels";
import type { Weapon } from "../components/components";
import type { GameWorld } from "../world/world";

const PLAYER_SPEED = 6;

export function createPlayer(world: GameWorld): void {
  world.add({
    position: { x: 0, z: 0 },
    velocity: { x: 0, z: 0 },
    player: { speed: PLAYER_SPEED },
    knockback: { x: 0, z: 0 },
    weapon: { timeLeft: 0, interval: STARTING_INTERVAL, shots: 1 },
    health: { remaining: 5, immunity: 0, max: 5 },
    poison: { time: 0, away: 0, stage: 0 },
    pickup: { range: 2.5 },
    experience: { level: 1, points: 0, goal: levelGoal(1) },
    appearance: "hero",
  });
}

export function playerWeapon(world: GameWorld): Weapon | undefined {
  return world.with("player", "weapon").first?.weapon;
}
