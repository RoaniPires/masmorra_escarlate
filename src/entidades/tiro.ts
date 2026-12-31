import type { Components, Position, Velocity } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

/** O que muda de um tiro para outro. Com alvo, sai guiado até ele. */
export interface FichaDoTiro {
  adaga?: boolean | undefined;
  alvo?: Partial<Components> | undefined;
  /** Quanto de vida tira; sem isto, 1. */
  dano?: number | undefined;
  /** Quantas vezes ainda ricocheteia e quem já feriu. */
  saltos?: number | undefined;
  feridos?: Partial<Components>[] | undefined;
}

/** Um tiro da arcanista: a estrela, ou a Adaga Mental quem tem o card. */
export function criarTiro(world: GameWorld, posicao: Position, velocidade: Velocity, { adaga, alvo, dano, saltos = 0, feridos = [] }: FichaDoTiro = {}): void {
  const tiro = adaga
    ? world.add({ position: posicao, velocity: velocidade, shot: true, dagger: true, appearance: "dagger" })
    : world.add({ position: posicao, velocity: velocidade, shot: true, appearance: "shot" });
  if (alvo) world.addComponent(tiro, "homing", { target: alvo, age: 0 });
  if (dano !== undefined) world.addComponent(tiro, "damage", dano);
  if (saltos > 0 || feridos.length > 0) world.addComponent(tiro, "bounce", { remaining: saltos, wounded: feridos });
}
