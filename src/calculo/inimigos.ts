import { resistencia } from "./dificuldade";

export type TipoInimigo = "comum" | "corredor" | "bruto" | "semeador" | "viva" | "escaravelho";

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
  semeador: { rapidez: 5, raio: 0.85, recompensa: 4 },
  viva: { rapidez: 1.8, raio: 0.8, recompensa: 2 },
  escaravelho: { rapidez: 1.8, raio: 1.1, recompensa: 6 },
};

/** Depois de quantos inimigos cada tipo começa a aparecer, e com que chance. */
const CORREDOR = { apartirDe: 15, chance: 0.2 };
const BRUTO = { apartirDe: 40, chance: 0.12 };

/**
 * O Semeador: só depois da primeira queda do chefe. Gira em volta do jogador e cospe bolotas
 * que caem onde ele vai estar e deixam poças que ferem.
 */
export const SEMEADOR = {
  /** De cada cem que nascem, quantos são semeadores. */
  chance: 0.08,
  /** Quantos podem estar vivos ao mesmo tempo. */
  maximo: 3,
  /** A quantas casas do jogador ele gira. */
  distancia: 7,
  /** Segundos entre uma bolota e outra. */
  intervalo: 1,
  /** Segundos que a bolota leva para cair. */
  voo: 0.6,
  /** A poça: raio em casas e quantos segundos dura. */
  poca: { raio: 1.3, dura: 4 },
};

/**
 * A Água-Viva Rubra: só depois da primeira queda do chefe. Flutua até o jogador e envenena quem
 * fica perto dela; encostar não fere. Ao morrer, se divide em duas menores, até o terceiro tamanho.
 */
export const AGUA_VIVA = {
  /** De cada cem que nascem, quantas são águas-vivas. */
  chance: 0.06,
  /** Quantas grandes podem estar vivas ao mesmo tempo. */
  maximo: 2,
  /** Do maior ao menor: tamanho do corpo e casas por segundo. */
  tamanhos: [
    { escala: 1, rapidez: 1.8 },
    { escala: 0.62, rapidez: 2.8 },
    { escala: 0.38, rapidez: 4.2 },
  ],
  /** Até quantas casas o veneno alcança, na maior; as menores alcançam menos, na mesma proporção. */
  alcance: 2.2,
  /** Segundos que a divisão leva, e a quantas casas, na maior, as duas filhas nascem uma da outra. */
  mitose: 0.8,
  afasta: 0.95,
  /** O veneno, em segundos perto dela: o coração pisca, perde metade e some. Longe por "demora", passa. */
  veneno: { pisca: 1, meio: 2, golpe: 3, demora: 1.2 },
};

/** O tamanho da água-viva: 0 é a maior. */
export function tamanhoDaViva(tamanho: number) {
  const { tamanhos } = AGUA_VIVA;
  return tamanhos[Math.min(tamanhos.length - 1, Math.max(0, tamanho))] ?? { escala: 1, rapidez: 1.8 };
}

/** A menor não se divide mais. */
export const ULTIMO_TAMANHO = 2;

/**
 * O Escaravelho Rubro: só depois da primeira queda do chefe. Não fere: empurra o jogador, de
 * preferência para cima dos outros. A pá na frente da cabeça devolve os tiros que vêm de frente,
 * desviados; quando ela quebra, ele fica lento e passa a ferir ao encostar.
 */
export const ESCARAVELHO = {
  /** De cada cem que nascem, quantos são escaravelhos. */
  chance: 0.05,
  /** Quantos podem estar vivos ao mesmo tempo. */
  maximo: 2,
  /** Quanto ele vira por segundo, em radianos: devagar, para dar para dar a volta nele. */
  virada: 1.6,
  /** O impulso do empurrão, em casas por segundo. */
  empurrao: 12,
  /** A pá aguenta tantas vezes a resistência de um comum. */
  pa: 4,
  /** Rapidez depois que a pá quebra. */
  ferido: 1,
  /** Até quanto, em radianos, o tiro devolvido desvia do espelho perfeito. */
  desvio: 0.52,
};

/** Chance de um monstro morto deixar um coração no lugar das gemas, se faltar vida ao jogador. */
export const CHANCE_DE_CORACAO = 0.03;

/** Segundos de partida entre um coração e outro: nunca caem em sequência. */
export const ESPERA_DO_CORACAO = 20;

/** Durante a luta com o chefe, de quantos em quantos segundos nasce um corredor. */
export const CORREDOR_NO_DUELO = 0.6;

/** Escolhe o tipo do próximo inimigo. O sorteio vai de 0 a 1; "derrotados" é quantos chefes já caíram. */
export function sortearTipo(chamados: number, sorteio: number, derrotados = 0): TipoInimigo {
  // O semeador fica com o fim do sorteio, para não mudar a chance dos outros.
  if (derrotados >= 1 && sorteio >= 1 - SEMEADOR.chance) return "semeador";
  // A água-viva fica logo antes do semeador, também no fim do sorteio.
  if (derrotados >= 1 && sorteio >= 1 - SEMEADOR.chance - AGUA_VIVA.chance) return "viva";
  if (derrotados >= 1 && sorteio >= 1 - SEMEADOR.chance - AGUA_VIVA.chance - ESCARAVELHO.chance) return "escaravelho";
  if (chamados >= BRUTO.apartirDe && sorteio < BRUTO.chance) return "bruto";
  if (chamados >= CORREDOR.apartirDe && sorteio < BRUTO.chance + CORREDOR.chance) return "corredor";
  return "comum";
}

/** Quantos tiros o inimigo aguenta. */
export function resistenciaDe(tipo: TipoInimigo, chamados: number): number {
  if (tipo === "corredor") return 1;
  const normal = resistencia(chamados);
  if (tipo === "semeador") return normal * 4;
  if (tipo === "viva") return normal * 3;
  if (tipo === "escaravelho") return normal * 6;
  return tipo === "bruto" ? 2 + normal * 2 : normal;
}
