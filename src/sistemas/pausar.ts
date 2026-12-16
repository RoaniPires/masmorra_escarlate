import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Pausa e retoma a partida conforme o pedido da entrada. A marca fica no relógio. */
export function sistemaPausar(mundo: Mundo, { entrada }: Quadro): void {
  const [relogio] = mundo.with("relogio");
  if (!relogio || !entrada.pausa) return;
  const pausar = entrada.pausa === "pausar" || (entrada.pausa === "alternar" && !relogio.pausado);
  if (pausar && !relogio.pausado) mundo.addComponent(relogio, "pausado", true);
  if (!pausar && relogio.pausado) mundo.removeComponent(relogio, "pausado");
}
