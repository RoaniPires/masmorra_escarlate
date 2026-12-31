import { LORDE } from "../calculo/chefe";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** O Lorde golpeia de tempos em tempos, na direção do jogador: um corte agora e o eco dele, do mesmo lugar, um instante depois. */
export function sistemaGolpear(world: GameWorld, { dt }: Frame): void {
  const alvo = world.with("player", "position").first?.position;
  if (!alvo) return;
  for (const { strike, position } of world.with("strike", "position").without("paralyzed")) {
    strike.timeLeft -= dt;
    if (strike.timeLeft > 0) continue;
    strike.timeLeft += strike.interval;
    const angulo = Math.atan2(alvo.z - position.z, alvo.x - position.x);
    for (const eco of [false, true]) {
      world.add({ position: { x: position.x, z: position.z }, slash: { angle: angulo, timeLeft: LORDE.corte.preparo + (eco ? LORDE.eco : 0), echo: eco } });
    }
  }
}
