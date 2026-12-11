import { SEMEADOR } from "../calculo/inimigos";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Faz as poças secarem e as bolotas caírem, virando poças onde caem. */
export function sistemaCairBolotas(mundo: Mundo, { dt }: Quadro): void {
  for (const poca of mundo.with("poca")) {
    poca.poca.resta -= dt;
    if (poca.poca.resta <= 0) mundo.remove(poca);
  }

  for (const bolota of mundo.with("bolota", "posicao")) {
    bolota.bolota.falta -= dt;
    if (bolota.bolota.falta > 0) continue;
    mundo.remove(bolota);
    const { x, z } = bolota.posicao;
    mundo.add({ poca: { raio: SEMEADOR.poca.raio, resta: SEMEADOR.poca.dura }, posicao: { x, z } });
    avisar(mundo, { tipo: "respingo" }, { x, z });
  }
}
