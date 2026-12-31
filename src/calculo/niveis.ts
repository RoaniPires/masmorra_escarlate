import type { Melhoria } from "../componentes/componentes";

export const MELHORIAS: readonly Melhoria[] = ["cadencia", "rapidez", "vida", "tiros", "ima", "salto", "forca", "adaga", "pulso", "area", "frio"];

/** Quantas gemas é preciso juntar para sair deste nível. */
export function metaDoNivel(nivel: number): number {
  return 4 + (nivel - 1) * 3;
}
