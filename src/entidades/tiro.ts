import type { Componentes, Posicao, Velocidade } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

/** O que muda de um tiro para outro. Com alvo, sai guiado até ele. */
export interface FichaDoTiro {
  adaga?: boolean | undefined;
  alvo?: Partial<Componentes> | undefined;
  /** Quanto de vida tira; sem isto, 1. */
  dano?: number | undefined;
  /** Quantas vezes ainda ricocheteia e quem já feriu. */
  saltos?: number | undefined;
  feridos?: Partial<Componentes>[] | undefined;
}

/** Um tiro da arcanista: a estrela, ou a Adaga Mental quem tem o card. */
export function criarTiro(mundo: Mundo, posicao: Posicao, velocidade: Velocidade, { adaga, alvo, dano, saltos = 0, feridos = [] }: FichaDoTiro = {}): void {
  const tiro = adaga
    ? mundo.add({ posicao, velocidade, tiro: true, adaga: true, aparencia: "adaga" })
    : mundo.add({ posicao, velocidade, tiro: true, aparencia: "tiro" });
  if (alvo) mundo.addComponent(tiro, "guiado", { alvo, idade: 0 });
  if (dano !== undefined) mundo.addComponent(tiro, "dano", dano);
  if (saltos > 0 || feridos.length > 0) mundo.addComponent(tiro, "salto", { resta: saltos, feridos });
}
