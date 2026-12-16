import { PULSO } from "../calculo/pulso";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** O chefe na nevasca do Pulso Glacial anda mais devagar até a lentidão passar. Roda antes de mover. */
export function sistemaFrearLentos(mundo: Mundo, { dt }: Quadro): void {
  for (const entidade of [...mundo.with("lento")]) {
    entidade.lento.resta -= dt;
    if (entidade.lento.resta <= 0) {
      mundo.removeComponent(entidade, "lento");
      continue;
    }
    if (!entidade.velocidade) continue;
    entidade.velocidade.x *= 1 - PULSO.lentidao;
    entidade.velocidade.z *= 1 - PULSO.lentidao;
  }
}
