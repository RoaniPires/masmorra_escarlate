import type { Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

export function criarCoracao(mundo: Mundo, posicao: Posicao): void {
  mundo.add({ posicao, velocidade: { x: 0, z: 0 }, coracao: true, aparencia: "coracao" });
}
