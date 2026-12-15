import type { Componentes } from "../componentes/componentes";

/** Tamanho e cor de cada aparência. Hoje cada uma tem modelo próprio; os estilhaços ainda usam a cor daqui. */
export const VISUAL: Record<Componentes["aparencia"], { tamanho: number; cor: string; brilha?: true }> = {
  heroi: { tamanho: 1, cor: "#d81e3a" },
  comum: { tamanho: 0.8, cor: "#8f1424" },
  corredor: { tamanho: 0.55, cor: "#b9ae9f" },
  bruto: { tamanho: 1.5, cor: "#8a1e26" },
  tiro: { tamanho: 0.3, cor: "#ffcf6b", brilha: true },
  adaga: { tamanho: 0.3, cor: "#c08bff", brilha: true },
  chefe: { tamanho: 3, cor: "#7a1a26" },
  bala: { tamanho: 0.45, cor: "#ff3b5c", brilha: true },
  gema: { tamanho: 0.25, cor: "#5ad1e6", brilha: true },
  coracao: { tamanho: 0.4, cor: "#ff3b5c", brilha: true },
  semeador: { tamanho: 1.6, cor: "#5a0c16" },
  viva: { tamanho: 1.6, cor: "#c0143a" },
  escaravelho: { tamanho: 2, cor: "#2e1612" },
  lorde: { tamanho: 3, cor: "#4a1016" },
  coracaoTormenta: { tamanho: 2, cor: "#6a0a14" },
};
