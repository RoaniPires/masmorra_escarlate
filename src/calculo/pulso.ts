/**
 * O Pulso Glacial, card que troca a estrela da arcanista por uma nevasca em volta dela: quem fica
 * dentro vai esfriando, cada vez mais lento, até congelar, e perde vida aos poucos. O chefe só fica
 * lento; nunca congela de vez.
 */
export const PULSO = {
  /** Casas do centro da arcanista até a borda da nevasca. */
  raio: 3.5,
  /** Segundos seguidos dentro da nevasca até congelar. */
  ateCongelar: 1.2,
  /** Segundos fora da nevasca para descongelar de todo. */
  degelo: 2,
  /** Vida por segundo que a nevasca tira de quem está dentro: uma estrela e meia por segundo. */
  dano: 1.5,
  /** De quanto em quanto tempo o dano é cobrado, em segundos. */
  tique: 0.5,
  /** Cartas de melhoria: Nevasca maior aumenta o raio; Frio cortante encurta o tempo até congelar. */
  maior: 1.15,
  cortante: 0.85,
  /** O máximo de rapidez que o chefe perde, todo esfriado. */
  lentidaoDoChefe: 0.5,
};
