import { ENTRADA_DO_CHEFE } from "../calculo/arena";
import { vezDoLorde } from "../calculo/chefe";
import { criarChefe, criarLorde } from "../entidades/chefe";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Quantas casas para o lado do jogador ele sai: com a parede empurrando, ainda fica dentro de DISTANCIA_DO_CHEFE. */
const AFASTAMENTO = 8;

/** Conta o tempo da partida e traz o chefe na hora dele, de novo a cada vez que ele cai. */
export function sistemaChamarChefe(mundo: Mundo, { dt }: Quadro): void {
  for (const { relogio } of mundo.with("relogio")) {
    relogio.segundos += dt;
    if (mundo.with("chefe").size > 0 || relogio.segundos < relogio.proximoChefe) continue;

    // O próximo só é marcado quando este cair (sistemaVencer).
    relogio.proximoChefe = Infinity;
    const jogador = mundo.with("jogador", "posicao").first?.posicao;
    // Sai ao lado do jogador, para o lado do centro, e nunca perto demais da parede.
    const { x, z } = jogador ?? { x: 0, z: 0 };
    const dentro = (valor: number) => Math.min(ENTRADA_DO_CHEFE, Math.max(-ENTRADA_DO_CHEFE, valor));
    const lugar = { x: dentro(x + (x > 0 ? -AFASTAMENTO : AFASTAMENTO)), z: dentro(z) };
    // Revezam: o Guardião nas voltas pares, o Lorde do Instante nas ímpares.
    if (vezDoLorde(relogio.chefes)) criarLorde(mundo, lugar, relogio.chefes);
    else criarChefe(mundo, lugar, relogio.chefes);
    relogio.chefes += 1;
    avisar(mundo, { tipo: "chefe" }, lugar);
  }
}
