/** Quanto dura a chegada do chefe, em segundos. */
export const CHEGADA = 5.6;

/** Segundos até o primeiro chefe, e entre a queda de um e a chegada do próximo. */
export const HORA_DO_CHEFE = 120;

/** Entre que distâncias do jogador, em casas, o chefe luta: mais perto ele recua, mais longe ele vem. */
export const DISTANCIA_DE_LUTA = { perto: 5, longe: 7 };

/** Rapidez, em casas por segundo, com que o chefe joga para trás quem encosta nele. */
export const EMPURRAO = 14;

/** Quanto do empurrão some por segundo: com 6, ele dura uns 0,4 s e leva o jogador umas 2 casas. */
export const AMORTECIMENTO = 6;
