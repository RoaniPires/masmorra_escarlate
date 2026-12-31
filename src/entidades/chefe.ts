import { ataquesDaVolta, CHEGADA, intervaloDoCuspe, intervaloDoGolpe, REDEMOINHO } from "../calculo/chefe";
import { ritmoDoChefe, vidaDoChefe } from "../calculo/forca";
import type { Arma, Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

/** A arma do jogador quando o chefe chega: é por ela que ele mede a própria vida e o ritmo. */
function armaDoJogador(mundo: Mundo): Arma | undefined {
  return mundo.with("jogador", "arma").first?.arma;
}

/**
 * O Guardião Escarlate. "volta": 0 no primeiro chefe, 1 no segundo, e assim por diante.
 * Quem volta do coração traz a vida que lhe resta e a vida cheia que tinha.
 */
export function criarChefe(mundo: Mundo, posicao: Posicao, volta = 0, resta?: number, cheia?: number): void {
  const arma = armaDoJogador(mundo);
  const total = cheia ?? vidaDoChefe(arma, volta);
  const guardiao = mundo.add({
    posicao,
    velocidade: { x: 0, z: 0 },
    persegue: 1.6,
    raio: 1.5,
    recompensa: 0,
    vida: { resta: resta ?? total, protecao: 0 },
    chefe: { total },
    cuspe: { falta: 2, intervalo: intervaloDoCuspe(volta, ritmoDoChefe(arma)), ataques: ataquesDaVolta(volta), vez: 0 },
    aparencia: "chefe",
  });
  // Quem volta do coração não tem chegada: aparece e já luta.
  if (resta === undefined) mundo.addComponent(guardiao, "chegando", { falta: CHEGADA });
}

/**
 * O Lorde do Instante. "volta" é o número do chefe (o mesmo que conta as voltas do Guardião).
 * Quem volta do coração traz a vida que lhe resta e a vida cheia que tinha.
 */
export function criarLorde(mundo: Mundo, posicao: Posicao, volta: number, resta?: number, cheia?: number): void {
  const arma = armaDoJogador(mundo);
  const total = cheia ?? vidaDoChefe(arma, volta);
  const lorde = mundo.add({
    posicao,
    velocidade: { x: 0, z: 0 },
    persegue: 1.6,
    raio: 1.4,
    recompensa: 0,
    vida: { resta: resta ?? total, protecao: 0 },
    chefe: { total },
    lorde: { volta },
    golpe: { falta: 2, intervalo: intervaloDoGolpe(volta, ritmoDoChefe(arma)) },
    aparencia: "lorde",
  });
  // Quem volta do coração não tem chegada: aparece e já luta.
  if (resta === undefined) mundo.addComponent(lorde, "chegando", { falta: CHEGADA });
}

export function criarBala(mundo: Mundo, { x, z }: Posicao, angulo: number): void {
  const rapidez = 5;
  mundo.add({
    posicao: { x, z },
    velocidade: { x: Math.cos(angulo) * rapidez, z: Math.sin(angulo) * rapidez },
    bala: true,
    aparencia: "bala",
  });
}

/** Uma bala do redemoinho: sai do centro e gira em volta dele enquanto se afasta. */
export function criarBalaEmEspiral(mundo: Mundo, centro: Posicao, angulo: number): void {
  const { afasta, gira } = REDEMOINHO;
  mundo.add({
    posicao: { x: centro.x, z: centro.z },
    velocidade: { x: Math.cos(angulo) * afasta, z: Math.sin(angulo) * afasta },
    espiral: { x: centro.x, z: centro.z, afasta, gira },
    bala: true,
    aparencia: "bala",
  });
}
