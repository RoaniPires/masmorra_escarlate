import { ESCARAVELHO } from "../calculo/inimigos";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** A que distância da própria borda, em casas, ele considera que encostou. */
const FOLGA = 0.5;

/**
 * O escaravelho vira devagar para o jogador e anda para onde está virado, como uma carroça:
 * quem corre em volta dele chega às costas antes que ele termine de virar.
 */
export function sistemaInvestir(world: GameWorld, { dt }: Frame): void {
  const alvo = world.with("player", "position").first?.position;
  if (!alvo) return;
  for (const { scarab, position, velocity, chase, radius } of world.with("scarab", "position", "velocity", "chase", "radius").without("paralyzed")) {
    const x = alvo.x - position.x;
    const z = alvo.z - position.z;
    const falta = Math.atan2(Math.sin(Math.atan2(x, z) - scarab.heading), Math.cos(Math.atan2(x, z) - scarab.heading));
    const passo = ESCARAVELHO.virada * dt;
    scarab.heading += Math.max(-passo, Math.min(passo, falta));
    const anda = Math.hypot(x, z) > FOLGA + radius;
    velocity.x = anda ? Math.sin(scarab.heading) * chase : 0;
    velocity.z = anda ? Math.cos(scarab.heading) * chase : 0;
  }
}
