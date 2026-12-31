import type { Upgrade } from "../componentes/components";

export const UPGRADES: readonly Upgrade[] = ["fireRate", "speed", "health", "shots", "magnet", "bounce", "power", "dagger", "pulse", "area", "cold"];

/** How many gems it takes to leave this level. */
export function levelGoal(level: number): number {
  return 4 + (level - 1) * 3;
}
