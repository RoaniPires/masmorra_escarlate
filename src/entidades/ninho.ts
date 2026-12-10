import type { Mundo } from "../mundo/mundo";

/** Segundos até o primeiro inimigo, e também a primeira espera entre eles. */
const ESPERA = 1.5;

export function criarNinho(mundo: Mundo): void {
  mundo.add({ ninho: { falta: ESPERA, intervalo: ESPERA, nascidos: 0 } });
}
