import type { Ataque } from "../componentes/componentes";

/** Quanto dura a chegada do chefe, em segundos. */
export const CHEGADA = 5.6;

/** Segundos até o primeiro chefe, e entre a queda de um e a chegada do próximo. */
export const HORA_DO_CHEFE = 120;

/** Rapidez, em casas por segundo, com que o chefe joga para trás quem encosta nele. */
export const EMPURRAO = 14;

/** Quanto do empurrão some por segundo: com 6, ele dura uns 0,4 s e leva o jogador umas 2 casas. */
export const AMORTECIMENTO = 6;

/** O redemoinho: braços de balas que saem aos poucos, girando, e se afastam curvando para o lado. */
export const REDEMOINHO = { bracos: 3, levas: 12, intervalo: 0.1, passo: 0.35, afasta: 4, gira: 2.5 };

/** Os ataques de cada volta do chefe (0 é a primeira), em revezamento. */
export function ataquesDaVolta(volta: number): readonly Ataque[] {
  return volta >= 1 ? ["roda", "redemoinho"] : ["roda"];
}

/** Segundos entre um ataque e outro: 15% menos a cada volta, nunca abaixo de 1,2. */
export function intervaloDoCuspe(volta: number): number {
  return Math.max(1.2, 2.2 * 0.85 ** volta);
}
