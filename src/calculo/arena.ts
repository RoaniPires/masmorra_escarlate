/** Do centro da arena até a parede, em casas. */
export const METADE = 24;

/** Até onde o centro do jogador chega: meia casa antes da parede, que é metade do corpo dele. */
export const LIMITE = METADE - 0.5;

/** Do centro até onde o chefe aparece: longe da parede, para a cratera caber inteira. */
export const ENTRADA_DO_CHEFE = METADE - 5;

/** A quantas casas do jogador o chefe sai do chão: perto, para a luta começar na tela. */
export const DISTANCIA_DO_CHEFE = 10;

/** Onde os inimigos nascem perto: logo fora do que o jogador enxerga, em casas a partir dele. */
export const NASCE_PERTO = { de: 13, ate: 16 };

/** Onde nascem longe: no escuro, para quem anda pelo mapa ir topando com eles. */
export const NASCE_LONGE = { de: 20, ate: 34 };

/** De cada dez que nascem, quantos nascem longe. */
export const CHANCE_DE_LONGE = 0.3;
