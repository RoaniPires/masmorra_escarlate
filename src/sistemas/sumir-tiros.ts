import { LIMITE } from "../calculo/arena";
import type { GameWorld } from "../mundo/world";

/** Tira do jogo os tiros e as balas que bateram na parede. */
export function sistemaSumirTiros(world: GameWorld): void {
  for (const tiro of [...world.with("shot", "position"), ...world.with("bullet", "position")]) {
    const { x, z } = tiro.position;
    if (Math.max(Math.abs(x), Math.abs(z)) > LIMITE) world.remove(tiro);
  }
}
