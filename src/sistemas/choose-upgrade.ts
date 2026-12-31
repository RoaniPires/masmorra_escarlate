import { GLACIAL_PULSE } from "../calculo/glacial-pulse";
import type { Upgrade } from "../componentes/components";
import type { EntityWith, GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Applies the upgrade the player chose and releases the game. */
export function chooseUpgradeSystem(world: GameWorld, { choice: upgrade }: Frame): void {
  if (!upgrade) return;

  for (const entity of world.with("choice", "player", "weapon", "health", "pickup")) {
    if (!entity.choice.options.includes(upgrade)) continue;

    applyUpgrade(world, entity, upgrade);
    world.removeComponent(entity, "choice");
  }
}

function applyUpgrade(world: GameWorld, { player, weapon, health, pickup }: EntityWith<"player" | "weapon" | "health" | "pickup">, upgrade: Upgrade): void {
  switch (upgrade) {
    case "fireRate":
      weapon.interval *= 0.8;
      break;
    case "speed":
      player.speed *= 1.12;
      break;
    case "health":
      // One more heart, and all of them are refilled.
      if (health.max !== undefined) health.max += 1;
      health.remaining = health.max ?? health.remaining + 1;
      break;
    case "shots":
      weapon.shots += 1;
      break;
    case "magnet":
      pickup.range *= 1.5;
      for (const gem of [...world.with("gem").without("pulled")]) world.addComponent(gem, "pulled", true);
      break;
    case "bounce":
      weapon.bounces = (weapon.bounces ?? 0) + 1;
      break;
    case "power":
      weapon.damage = (weapon.damage ?? 1) + 0.5;
      break;
    case "dagger":
      weapon.dagger = true;
      break;
    case "pulse":
      weapon.pulse = true;
      break;
    case "area":
      weapon.pulseRadius = (weapon.pulseRadius ?? GLACIAL_PULSE.radius) * GLACIAL_PULSE.biggerFactor;
      break;
    case "cold":
      weapon.timeToFreeze = (weapon.timeToFreeze ?? GLACIAL_PULSE.timeToFreeze) * GLACIAL_PULSE.bitingFactor;
      break;
  }
}
