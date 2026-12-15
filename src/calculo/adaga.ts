/**
 * A Adaga Mental, card que troca a estrela da arcanista por adagas: mais lentas, que ferem um terço,
 * mas paralisam quem acertam. Nos chefes, a paralisia só pega num 20 no d20.
 */
export const ADAGA = {
  /** Casas por segundo. */
  rapidez: 7,
  /** Quanto de vida tira; a estrela tira 1. */
  dano: 1 / 3,
  /** Segundos de paralisia. */
  paralisia: 0.5,
  /** Chance de paralisar um chefe a cada acerto: só o 20 no d20. */
  chanceNoChefe: 1 / 20,
};
