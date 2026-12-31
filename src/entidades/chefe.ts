import { ataquesDaVolta, CHEGADA, intervaloDoCuspe, intervaloDoGolpe, REDEMOINHO } from "../calculo/chefe";
import { ritmoDoChefe, vidaDoChefe } from "../calculo/forca";
import type { Weapon, Position } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

/** A arma do jogador quando o chefe chega: é por ela que ele mede a própria vida e o ritmo. */
function armaDoJogador(world: GameWorld): Weapon | undefined {
  return world.with("player", "weapon").first?.weapon;
}

/**
 * O Guardião Escarlate. "volta": 0 no primeiro chefe, 1 no segundo, e assim por diante.
 * Quem volta do coração traz a vida que lhe resta e a vida cheia que tinha.
 */
export function criarChefe(world: GameWorld, posicao: Position, volta = 0, resta?: number, cheia?: number): void {
  const arma = armaDoJogador(world);
  const total = cheia ?? vidaDoChefe(arma, volta);
  const guardiao = world.add({
    position: posicao,
    velocity: { x: 0, z: 0 },
    chase: 1.6,
    radius: 1.5,
    reward: 0,
    health: { remaining: resta ?? total, immunity: 0 },
    boss: { total },
    spit: { timeLeft: 2, interval: intervaloDoCuspe(volta, ritmoDoChefe(arma)), attacks: ataquesDaVolta(volta), turn: 0 },
    appearance: "boss",
  });
  // Quem volta do coração não tem chegada: aparece e já luta.
  if (resta === undefined) world.addComponent(guardiao, "arriving", { timeLeft: CHEGADA });
}

/**
 * O Lorde do Instante. "volta" é o número do chefe (o mesmo que conta as voltas do Guardião).
 * Quem volta do coração traz a vida que lhe resta e a vida cheia que tinha.
 */
export function criarLorde(world: GameWorld, posicao: Position, volta: number, resta?: number, cheia?: number): void {
  const arma = armaDoJogador(world);
  const total = cheia ?? vidaDoChefe(arma, volta);
  const lorde = world.add({
    position: posicao,
    velocity: { x: 0, z: 0 },
    chase: 1.6,
    radius: 1.4,
    reward: 0,
    health: { remaining: resta ?? total, immunity: 0 },
    boss: { total },
    lord: { lap: volta },
    strike: { timeLeft: 2, interval: intervaloDoGolpe(volta, ritmoDoChefe(arma)) },
    appearance: "lord",
  });
  // Quem volta do coração não tem chegada: aparece e já luta.
  if (resta === undefined) world.addComponent(lorde, "arriving", { timeLeft: CHEGADA });
}

export function criarBala(world: GameWorld, { x, z }: Position, angulo: number): void {
  const rapidez = 5;
  world.add({
    position: { x, z },
    velocity: { x: Math.cos(angulo) * rapidez, z: Math.sin(angulo) * rapidez },
    bullet: true,
    appearance: "bullet",
  });
}

/** Uma bala do redemoinho: sai do centro e gira em volta dele enquanto se afasta. */
export function criarBalaEmEspiral(world: GameWorld, centro: Position, angulo: number): void {
  const { afasta, gira } = REDEMOINHO;
  world.add({
    position: { x: centro.x, z: centro.z },
    velocity: { x: Math.cos(angulo) * afasta, z: Math.sin(angulo) * afasta },
    spiral: { x: centro.x, z: centro.z, outwardSpeed: afasta, spinSpeed: gira },
    bullet: true,
    appearance: "bullet",
  });
}
