import type { Melhoria } from "../../componentes/componentes";
import { criarArteDaAdaga } from "./adaga";

/**
 * As artes próprias das cartas de melhoria. Pinta a da melhoria na janela da carta e diz se
 * pintou; as melhorias que ainda não têm arte ficam com o símbolo padrão da carta.
 */
export function criarArtesDasCartas(): (melhoria: Melhoria, janela: HTMLElement) => boolean {
  const artes: Partial<Record<Melhoria, (janela: HTMLElement) => void>> = { adaga: criarArteDaAdaga() };
  return (melhoria, janela) => {
    const pintar = artes[melhoria];
    pintar?.(janela);
    return pintar !== undefined;
  };
}
