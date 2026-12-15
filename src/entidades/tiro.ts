import type { Posicao, Velocidade } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

/** Um tiro da arcanista: a estrela, ou a Adaga Mental quem tem o card. */
export function criarTiro(mundo: Mundo, posicao: Posicao, velocidade: Velocidade, adaga = false): void {
  if (adaga) mundo.add({ posicao, velocidade, tiro: true, adaga: true, aparencia: "adaga" });
  else mundo.add({ posicao, velocidade, tiro: true, aparencia: "tiro" });
}
