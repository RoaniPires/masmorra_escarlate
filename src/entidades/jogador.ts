import { INTERVALO_INICIAL } from "../calculo/forca";
import { metaDoNivel } from "../calculo/niveis";
import type { GameWorld } from "../mundo/world";

const RAPIDEZ = 6;

export function criarJogador(world: GameWorld): void {
  world.add({
    position: { x: 0, z: 0 },
    velocity: { x: 0, z: 0 },
    player: { speed: RAPIDEZ },
    knockback: { x: 0, z: 0 },
    weapon: { timeLeft: 0, interval: INTERVALO_INICIAL, shots: 1 },
    health: { remaining: 5, immunity: 0, max: 5 },
    poison: { time: 0, away: 0, stage: 0 },
    pickup: { range: 2.5 },
    experience: { level: 1, points: 0, goal: metaDoNivel(1) },
    appearance: "hero",
  });
}
