import { ENTRADA_DO_CHEFE } from "../calculo/arena";
import { criarChefe } from "../entidades/chefe";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Segundos de partida até o chefe chegar. */
const HORA_DO_CHEFE = 120;
/** Quantas casas para o lado do jogador ele sai: com a parede empurrando, ainda fica dentro de DISTANCIA_DO_CHEFE. */
const AFASTAMENTO = 8;

/** Conta o tempo da partida e traz o chefe na hora dele. */
export function sistemaChamarChefe(mundo: Mundo, { dt }: Quadro): void {
  for (const { relogio } of mundo.with("relogio")) {
    relogio.segundos += dt;
    if (relogio.chefeVeio || relogio.segundos < HORA_DO_CHEFE) continue;

    relogio.chefeVeio = true;
    const jogador = mundo.with("jogador", "posicao").first?.posicao;
    // Sai ao lado do jogador, para o lado do centro, e nunca perto demais da parede.
    const { x, z } = jogador ?? { x: 0, z: 0 };
    const dentro = (valor: number) => Math.min(ENTRADA_DO_CHEFE, Math.max(-ENTRADA_DO_CHEFE, valor));
    const lugar = { x: dentro(x + (x > 0 ? -AFASTAMENTO : AFASTAMENTO)), z: dentro(z) };
    criarChefe(mundo, lugar);
    avisar(mundo, { tipo: "chefe" }, lugar);
  }
}
