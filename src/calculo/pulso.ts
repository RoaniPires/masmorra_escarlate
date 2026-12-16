/**
 * O Pulso Glacial, card que troca a estrela da arcanista por uma nevasca em volta dela: a cada rajada,
 * fere e congela quem está dentro. Nos chefes, a rajada só deixa lento; congela só num 20 no d20.
 */
export const PULSO = {
  /** Segundos entre uma rajada e outra. */
  intervalo: 1.2,
  /** Casas do centro da arcanista até a borda da nevasca. */
  raio: 3,
  /** Quanto de vida cada rajada tira; igual à estrela. */
  dano: 1,
  /** Quanto da rapidez a nevasca tira de todo monstro dentro dela, entre uma rajada e outra. */
  gelaNaArea: 0.3,
  /** Segundos que o inimigo fica congelado. */
  congela: 1,
  /** Nos chefes: quanto da rapidez a rajada tira e por quantos segundos. */
  lentidao: 0.4,
  tempoLento: 1.3,
  /** Chance de congelar um chefe a cada rajada: só o 20 no d20. */
  chanceNoChefe: 1 / 20,
};
