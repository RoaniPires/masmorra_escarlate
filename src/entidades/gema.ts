import type { Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

export function criarGema(mundo: Mundo, posicao: Posicao): void {
  mundo.add({ posicao, velocidade: { x: 0, z: 0 }, gema: true, aparencia: "gema" });
}
