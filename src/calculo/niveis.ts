import type { Upgrade } from "../componentes/components";

export const MELHORIAS: readonly Upgrade[] = ["fireRate", "speed", "health", "shots", "magnet", "bounce", "power", "dagger", "pulse", "area", "cold"];

/** Quantas gemas é preciso juntar para sair deste nível. */
export function metaDoNivel(nivel: number): number {
  return 4 + (nivel - 1) * 3;
}
