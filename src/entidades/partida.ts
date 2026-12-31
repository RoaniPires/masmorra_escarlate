import { HORA_DO_CHEFE } from "../calculo/chefe";
import { createWorld, type GameWorld } from "../mundo/world";
import { criarJogador } from "./jogador";
import { criarNinho } from "./ninho";

/** Monta um mundo novo, pronto para jogar. */
export function criarPartida(): GameWorld {
  const world = createWorld();
  criarJogador(world);
  criarNinho(world);
  world.add({ score: { kills: 0 } });
  world.add({ clock: { seconds: 0, bosses: 0, defeated: 0, nextBossAt: HORA_DO_CHEFE } });
  return world;
}
