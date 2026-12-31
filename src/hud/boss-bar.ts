import type { ReadonlyWorld } from "../world/world";
import { findElement } from "./element";

/** Shows the boss's health while it is in the arena. */
export function createBossBar(): (world: ReadonlyWorld) => void {
  const box = findElement("boss");
  const bar = findElement("boss-health");
  const name = findElement("boss-name");
  let shown = 0;

  return (world) => {
    const [boss] = world.with("boss", "health");
    const remaining = boss ? boss.health.remaining / boss.boss.total : 0;
    // The name changes with who is in the arena.
    const title = boss?.lord ? "Lorde do Instante" : boss?.stormHeart ? "Coração da Tormenta" : "Guardião Escarlate";
    if (name.textContent !== title) name.textContent = title;
    if (remaining === shown) return;
    shown = remaining;
    box.hidden = remaining === 0;
    bar.style.width = `${remaining * 100}%`;
  };
}
