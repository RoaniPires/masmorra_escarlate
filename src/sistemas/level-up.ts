import type { Weapon, Upgrade } from "../componentes/components";
import { UPGRADES, levelGoal } from "../calculo/levels";
import { announce } from "../entidades/event";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

const OPTIONS = 3;

/** Levels up whoever has gathered enough gems and offers the upgrades. */
export function levelUpSystem(world: GameWorld, { random }: Frame): void {
  for (const entity of world.with("experience").without("choice")) {
    const { experience } = entity;
    if (experience.points < experience.goal) continue;

    experience.points -= experience.goal;
    experience.level += 1;
    experience.goal = levelGoal(experience.level);
    announce(world, { kind: "levelUp" }, entity.position ?? { x: 0, z: 0 });
    const offers = UPGRADES.filter((upgrade) => fits(upgrade, entity.weapon));
    world.addComponent(entity, "choice", { options: drawUpgrades(offers, random) });
  }
}

/**
 * The Mind Dagger and the Glacial Pulse replace the star: they count once, and each excludes the other.
 * With the Pulse, which does not shoot, shots, fire rate and bounces are useless; without it, so are the
 * blizzard cards.
 */
function fits(upgrade: Upgrade, weapon: Weapon | undefined): boolean {
  const replaced = weapon?.dagger === true || weapon?.pulse === true;
  if (upgrade === "dagger" || upgrade === "pulse") return !replaced;
  if (upgrade === "shots" || upgrade === "fireRate" || upgrade === "bounce") return weapon?.pulse !== true;
  if (upgrade === "area" || upgrade === "cold") return weapon?.pulse === true;
  return true;
}

function drawUpgrades(offers: readonly Upgrade[], random: () => number): Upgrade[] {
  const remaining = [...offers];
  const options: Upgrade[] = [];
  while (options.length < OPTIONS) {
    options.push(...remaining.splice(Math.floor(random() * remaining.length), 1));
  }
  return options;
}
