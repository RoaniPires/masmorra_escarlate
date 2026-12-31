import type { Upgrade } from "../../componentes/components";
import { createDaggerArt } from "./dagger-art";

/**
 * The upgrade cards' own art. Paints the upgrade's art in the card's window and tells whether it did;
 * upgrades that have no art yet keep the card's default symbol.
 */
export function createCardArts(): (upgrade: Upgrade, artWindow: HTMLElement) => boolean {
  const arts: Partial<Record<Upgrade, (artWindow: HTMLElement) => void>> = { dagger: createDaggerArt() };
  return (upgrade, artWindow) => {
    const paint = arts[upgrade];
    paint?.(artWindow);
    return paint !== undefined;
  };
}
