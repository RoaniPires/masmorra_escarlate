import type { Posicao, Velocidade } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

export function criarTiro(mundo: Mundo, posicao: Posicao, velocidade: Velocidade): void {
  mundo.add({ posicao, velocidade, tiro: true, aparencia: "tiro" });
}
