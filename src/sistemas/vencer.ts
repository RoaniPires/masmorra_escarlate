import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";

/** Encerra a partida com vitória quando o chefe morre. */
export function sistemaVencer(mundo: Mundo): void {
  const chefeVeio = mundo.with("relogio").first?.relogio.chefeVeio ?? false;
  if (!chefeVeio || mundo.with("chefe").size > 0) return;

  const jogador = mundo.with("jogador", "posicao").first;
  if (!jogador) return;
  mundo.add({ venceu: true });
  avisar(mundo, { tipo: "vitoria" }, jogador.posicao);
}
