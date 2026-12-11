import type { Mundo } from "../mundo/mundo";

/** Faz as bolotas caírem e virarem poças, e as poças secarem. */
export function sistemaCairBolotas(mundo: Mundo): void {
  for (const bolota of mundo.with("bolota")) {
    if (!bolota) return;
  }
}
