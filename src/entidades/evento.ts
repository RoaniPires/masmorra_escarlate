import type { Evento, Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

export function avisar(mundo: Mundo, evento: Evento, { x, z }: Posicao): void {
  mundo.add({ evento, posicao: { x, z } });
}
