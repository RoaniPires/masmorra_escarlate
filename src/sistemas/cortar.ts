import { LORDE } from "../calculo/chefe";
import type { Position } from "../componentes/components";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

const SEGUNDOS_DE_PROTECAO = 1;

/** Os cortes descem: quem estiver no leque à frente, no instante do corte, perde vida. */
export function sistemaCortar(world: GameWorld, { dt }: Frame): void {
  const player = world.with("player", "position", "health").first;
  for (const quem of [...world.with("slash", "position")]) {
    const { slash, position } = quem;
    slash.timeLeft -= dt;
    if (slash.timeLeft > 0) continue;
    avisar(world, { kind: "slash" }, position);
    world.remove(quem);
    if (!player || player.health.immunity > 0 || !noLeque(position, slash.angle, player.position)) continue;
    player.health.remaining -= 1;
    player.health.immunity = SEGUNDOS_DE_PROTECAO;
    avisar(world, { kind: "hurt" }, player.position);
    if (player.health.remaining <= 0) {
      avisar(world, { kind: "gameOver" }, player.position);
      world.remove(player);
    }
  }
}

/** Diz se o ponto está dentro do leque que sai de "origem" na direção "angulo". */
function noLeque(origem: Position, angulo: number, ponto: Position): boolean {
  const x = ponto.x - origem.x;
  const z = ponto.z - origem.z;
  if (Math.hypot(x, z) > LORDE.corte.alcance) return false;
  const desvio = Math.atan2(z, x) - angulo;
  return Math.abs(Math.atan2(Math.sin(desvio), Math.cos(desvio))) <= LORDE.corte.abertura;
}
