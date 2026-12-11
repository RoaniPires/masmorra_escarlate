import { HORA_DO_CHEFE } from "../calculo/chefe";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";

/** Conta a vitória quando o chefe cai e marca quando vem o próximo. A partida segue. */
export function sistemaVencer(mundo: Mundo): void {
  const jogador = mundo.with("jogador", "posicao").first;
  if (!jogador || mundo.with("chefe").size > 0) return;

  for (const { relogio } of mundo.with("relogio")) {
    if (relogio.derrotados >= relogio.chefes) continue;
    relogio.derrotados = relogio.chefes;
    relogio.proximoChefe = relogio.segundos + HORA_DO_CHEFE;
    avisar(mundo, { tipo: "vitoria" }, jogador.posicao);
  }
}
