import type { Components } from "../componentes/components";

/** Tamanho e cor de cada aparência. Hoje cada uma tem modelo próprio; os estilhaços ainda usam a cor daqui. */
export const VISUAL: Record<Components["appearance"], { tamanho: number; cor: string; brilha?: true }> = {
  hero: { tamanho: 1, cor: "#d81e3a" },
  common: { tamanho: 0.8, cor: "#8f1424" },
  runner: { tamanho: 0.55, cor: "#b9ae9f" },
  brute: { tamanho: 1.5, cor: "#8a1e26" },
  shot: { tamanho: 0.3, cor: "#ffcf6b", brilha: true },
  dagger: { tamanho: 0.3, cor: "#c08bff", brilha: true },
  boss: { tamanho: 3, cor: "#7a1a26" },
  bullet: { tamanho: 0.45, cor: "#ff3b5c", brilha: true },
  gem: { tamanho: 0.25, cor: "#5ad1e6", brilha: true },
  heart: { tamanho: 0.4, cor: "#ff3b5c", brilha: true },
  sower: { tamanho: 1.6, cor: "#5a0c16" },
  jellyfish: { tamanho: 1.6, cor: "#c0143a" },
  scarab: { tamanho: 2, cor: "#2e1612" },
  lord: { tamanho: 3, cor: "#4a1016" },
  stormHeart: { tamanho: 2, cor: "#6a0a14" },
};
