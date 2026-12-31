import type { Attack } from "../componentes/components";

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
export function ataquesDaVolta(volta: number): readonly Attack[] {
  return volta >= 1 ? ["wheel", "whirlwind"] : ["wheel"];
}

/** Segundos entre um ataque e outro: 15% menos a cada volta, e menos ainda contra o jogador forte (ritmo), nunca abaixo de 1,2. */
export function intervaloDoCuspe(volta: number, ritmo = 1): number {
  return Math.max(1.2, 2.2 * 0.85 ** volta * ritmo);
}

/**
 * O Lorde do Instante, o segundo chefe: vem nas voltas ímpares, revezando com o Guardião.
 * Golpeia com as foices num leque à frente, e um eco repete o mesmo golpe, do mesmo lugar, um
 * instante depois.
 */
export const LORDE = {
  /** O corte: alcance em casas, meia abertura do leque em radianos e quanto ele demora a descer. */
  corte: { alcance: 4, abertura: 0.9, preparo: 0.45 },
  /** Segundos entre o golpe e o eco dele. */
  eco: 1,
};

/**
 * O Coração da Tormenta: fica no lugar de todo chefe que cai. Se não for destruído a tempo, o chefe
 * volta. Enquanto bate, chama uma horda e deixa os monstros comuns mais rápidos e mais resistentes.
 */
export const CORACAO = {
  /** Quantos segundos ele dá ao jogador e quanto aguenta, em fração da vida do chefe. */
  dura: 20,
  fracao: 0.4,
  /** De quantos em quantos segundos nasce um monstro da horda: contra a arma do começo e, no máximo, contra a mais forte. */
  horda: { fraco: 0.12, forte: 0.04 },
  /** Quantas vezes a rapidez e a resistência dos monstros comuns aumentam. */
  pressa: 1.3,
  couraca: 1.5,
};

/** Diz se o chefe de número "chamados" (0 é o primeiro) é o Lorde. */
export function vezDoLorde(chamados: number): boolean {
  return chamados % 2 === 1;
}

/** Segundos entre um golpe do Lorde e outro: 12% menos a cada volta, e menos ainda contra o jogador forte (ritmo), nunca abaixo de 1,4. */
export function intervaloDoGolpe(volta: number, ritmo = 1): number {
  return Math.max(1.4, 2.6 * 0.88 ** volta * ritmo);
}
