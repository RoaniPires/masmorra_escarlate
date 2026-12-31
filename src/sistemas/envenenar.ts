import { AGUA_VIVA, tamanhoDaViva } from "../calculo/inimigos";
import type { Position } from "../componentes/components";
import { avisar } from "../entidades/evento";
import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/**
 * Envenena o jogador que fica perto de alguma água-viva: um coração a cada poucos segundos.
 * É um relógio só, não importa quantas estejam perto. Longe de todas por um tempo, o veneno passa.
 */
export function sistemaEnvenenar(world: GameWorld, { dt }: Frame): void {
  for (const player of world.with("player", "position", "health", "poison")) {
    const { poison, health, position } = player;
    if (pertoDeAlguma(world, position)) {
      poison.time += dt;
      poison.away = 0;
    } else {
      poison.away += dt;
      if (poison.away >= AGUA_VIVA.veneno.demora) poison.time = 0;
    }
    const { pisca, meio, golpe } = AGUA_VIVA.veneno;
    poison.stage = poison.time >= golpe ? 0 : poison.time >= meio ? 2 : poison.time >= pisca ? 1 : 0;
    if (poison.time < golpe) continue;

    poison.time -= golpe;
    health.remaining -= 1;
    avisar(world, { kind: "hurt" }, position);
    if (health.remaining <= 0) {
      avisar(world, { kind: "gameOver" }, position);
      world.remove(player);
    }
  }
}

/** Só as vivas envenenam: a que está se dividindo já perdeu o "persegue". */
function pertoDeAlguma(world: GameWorld, lugar: Position): boolean {
  for (const { jellyfish, position } of world.with("jellyfish", "chase", "position")) {
    const alcance = AGUA_VIVA.alcance * tamanhoDaViva(jellyfish.size).escala;
    if (Math.hypot(position.x - lugar.x, position.z - lugar.z) <= alcance) return true;
  }
  return false;
}
