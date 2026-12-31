import { AMORTECIMENTO } from "../calculo/chefe";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Transforma a direção apertada na velocidade do jogador, somando o empurrão, que vai sumindo. */
export function sistemaControlarJogador(world: GameWorld, { input, dt }: Frame): void {
  // Na diagonal o comprimento passa de 1; dividir por ele evita andar mais rápido.
  const comprimento = Math.max(1, Math.hypot(input.x, input.z));

  for (const { player, velocity, knockback } of world.with("player", "velocity")) {
    velocity.x = (input.x / comprimento) * player.speed + (knockback?.x ?? 0);
    velocity.z = (input.z / comprimento) * player.speed + (knockback?.z ?? 0);
    if (!knockback) continue;
    const resta = Math.max(0, 1 - dt * AMORTECIMENTO);
    knockback.x *= resta;
    knockback.z *= resta;
  }
}
