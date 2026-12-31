/**
 * A Adaga Mental, card que troca a estrela da arcanista por adagas: mais lentas, mas que saltam
 * para outro inimigo e paralisam quem aguenta. Nos chefes, a paralisia só pega num 20 no d20.
 */
export const ADAGA = {
  /** Casas por segundo. */
  rapidez: 10,
  /** Quantas vezes ela ricocheteia, sem contar as cartas de Ricochete. */
  saltos: 1,
  /** Segundos de paralisia. */
  paralisia: 0.8,
  /** Chance de paralisar um chefe a cada acerto: só o 20 no d20. */
  chanceNoChefe: 1 / 20,
};
