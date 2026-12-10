import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Anda com tudo o que tem posição e velocidade. */
export function sistemaMover(mundo: Mundo, { dt }: Quadro): void {
  for (const { posicao, velocidade } of mundo.with("posicao", "velocidade")) {
    posicao.x += velocidade.x * dt;
    posicao.z += velocidade.z * dt;
  }
}
