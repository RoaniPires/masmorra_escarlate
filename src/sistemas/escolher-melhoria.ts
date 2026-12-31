import { PULSO } from "../calculo/pulso";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Aplica a melhoria que o jogador escolheu e libera o jogo. */
export function sistemaEscolherMelhoria(world: GameWorld, { choice: melhoria }: Frame): void {
  if (!melhoria) return;

  for (const entidade of world.with("choice", "player", "weapon", "health", "pickup")) {
    const { choice, player, weapon, health, pickup } = entidade;
    if (!choice.options.includes(melhoria)) continue;

    switch (melhoria) {
      case "fireRate":
        weapon.interval *= 0.8;
        break;
      case "speed":
        player.speed *= 1.12;
        break;
      case "health":
        // Mais um coração, e todos voltam cheios.
        if (health.max !== undefined) health.max += 1;
        health.remaining = health.max ?? health.remaining + 1;
        break;
      case "shots":
        weapon.shots += 1;
        break;
      case "magnet":
        pickup.range *= 1.5;
        for (const gema of [...world.with("gem").without("pulled")]) world.addComponent(gema, "pulled", true);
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
        weapon.pulseRadius = (weapon.pulseRadius ?? PULSO.raio) * PULSO.maior;
        break;
      case "cold":
        weapon.timeToFreeze = (weapon.timeToFreeze ?? PULSO.ateCongelar) * PULSO.cortante;
        break;
    }
    world.removeComponent(entidade, "choice");
  }
}
