import { ENTRADA_DO_CHEFE } from "../calculo/arena";
import { criarChefe } from "../entidades/chefe";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Segundos de partida até o chefe chegar. */
const HORA_DO_CHEFE = 120;

/** Conta o tempo da partida e traz o chefe na hora dele. */
export function sistemaChamarChefe(mundo: Mundo, { dt }: Quadro): void {
  for (const { relogio } of mundo.with("relogio")) {
    relogio.segundos += dt;
    if (relogio.chefeVeio || relogio.segundos < HORA_DO_CHEFE) continue;

    relogio.chefeVeio = true;
    const jogador = mundo.with("jogador", "posicao").first?.posicao;
    const lugar = { x: (jogador?.x ?? 0) > 0 ? -ENTRADA_DO_CHEFE : ENTRADA_DO_CHEFE, z: 0 };
    criarChefe(mundo, lugar);
    avisar(mundo, { tipo: "chefe" }, lugar);
  }
}
