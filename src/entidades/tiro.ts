import type { Componentes, Posicao, Velocidade } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

/** Um tiro da arcanista: a estrela, ou a Adaga Mental quem tem o card. Com alvo, sai guiado até ele. */
export function criarTiro(mundo: Mundo, posicao: Posicao, velocidade: Velocidade, adaga = false, alvo?: Partial<Componentes>): void {
  const tiro = adaga
    ? mundo.add({ posicao, velocidade, tiro: true, adaga: true, aparencia: "adaga" })
    : mundo.add({ posicao, velocidade, tiro: true, aparencia: "tiro" });
  if (alvo) mundo.addComponent(tiro, "guiado", { alvo, idade: 0 });
}
