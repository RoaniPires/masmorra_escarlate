import type { GameWorld } from "../mundo/world";
import type { Frame } from "../mundo/frame";

/** Pausa e retoma a partida conforme o pedido da entrada. A marca fica no relógio. */
export function sistemaPausar(world: GameWorld, { input }: Frame): void {
  const [relogio] = world.with("clock");
  if (!relogio || !input.pause) return;
  const pausar = input.pause === "pause" || (input.pause === "toggle" && !relogio.paused);
  if (pausar && !relogio.paused) world.addComponent(relogio, "paused", true);
  if (!pausar && relogio.paused) world.removeComponent(relogio, "paused");
}
