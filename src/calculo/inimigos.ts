import { resistencia } from "./dificuldade";

export type TipoInimigo = "comum" | "corredor" | "bruto";

export interface Ficha {
  /** Casas por segundo. */
  rapidez: number;
  /** Do centro até a borda, em casas. */
  raio: number;
  /** Quantas gemas deixa ao morrer. */
  recompensa: number;
}

export const FICHAS: Record<TipoInimigo, Ficha> = {
  comum: { rapidez: 2.5, raio: 0.4, recompensa: 1 },
  corredor: { rapidez: 3.6, raio: 0.28, recompensa: 1 },
  bruto: { rapidez: 1.4, raio: 0.75, recompensa: 3 },
};

/** Depois de quantos inimigos cada tipo começa a aparecer, e com que chance. */
const CORREDOR = { apartirDe: 15, chance: 0.2 };
const BRUTO = { apartirDe: 40, chance: 0.12 };

/** Chance de um monstro morto deixar um coração no lugar das gemas, se faltar vida ao jogador. */
export const CHANCE_DE_CORACAO = 0.03;

/** Durante a luta com o chefe, de quantos em quantos segundos nasce um corredor. */
export const CORREDOR_NO_DUELO = 0.6;

/** Escolhe o tipo do próximo inimigo. O sorteio vai de 0 a 1. */
export function sortearTipo(chamados: number, sorteio: number): TipoInimigo {
  if (chamados >= BRUTO.apartirDe && sorteio < BRUTO.chance) return "bruto";
  if (chamados >= CORREDOR.apartirDe && sorteio < BRUTO.chance + CORREDOR.chance) return "corredor";
  return "comum";
}

/** Quantos tiros o inimigo aguenta. */
export function resistenciaDe(tipo: TipoInimigo, chamados: number): number {
  if (tipo === "corredor") return 1;
  const normal = resistencia(chamados);
  return tipo === "bruto" ? 2 + normal * 2 : normal;
}
