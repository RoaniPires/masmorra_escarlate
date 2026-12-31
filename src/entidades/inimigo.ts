import { resistencia } from "../calculo/dificuldade";
import { ESCARAVELHO, FICHAS, resistenciaDe, SEMEADOR, tamanhoDaViva, type TipoInimigo } from "../calculo/inimigos";
import type { Position } from "../componentes/components";
import type { GameWorld } from "../mundo/world";

/** O quanto o inimigo aguenta depende de quantos já foram chamados na partida. */
export function criarInimigo(world: GameWorld, posicao: Position, tipo: TipoInimigo, chamados: number): void {
  if (tipo === "jellyfish") {
    criarAguaViva(world, posicao, 0, resistenciaDe("jellyfish", chamados));
    return;
  }
  const { rapidez, raio, recompensa } = FICHAS[tipo];
  const inimigo = world.add({
    position: posicao,
    velocity: { x: 0, z: 0 },
    chase: rapidez,
    radius: raio,
    reward: recompensa,
    health: { remaining: resistenciaDe(tipo, chamados), immunity: 0 },
    appearance: tipo,
  });
  if (tipo === "scarab") {
    // Anda para onde está virado e carrega a pá, que devolve os tiros de frente.
    const pa = ESCARAVELHO.pa * resistencia(chamados);
    world.addComponent(inimigo, "scarab", { heading: 0 });
    world.addComponent(inimigo, "shovel", { remaining: pa, total: pa });
    return;
  }
  if (tipo !== "sower") return;
  // O semeador gira em volta do jogador, cospe bolotas e tem corpo sólido.
  world.addComponent(inimigo, "orbit", { distance: SEMEADOR.distancia });
  world.addComponent(inimigo, "seeding", { timeLeft: SEMEADOR.intervalo * 1.5, interval: SEMEADOR.intervalo });
  world.addComponent(inimigo, "solid", true);
}

/** Uma água-viva do tamanho dado (0, a maior); "forca" é quanto a maior aguentava. */
export function criarAguaViva(world: GameWorld, posicao: Position, tamanho: number, forca: number): void {
  const { escala, rapidez } = tamanhoDaViva(tamanho);
  world.add({
    position: posicao,
    velocity: { x: 0, z: 0 },
    chase: rapidez,
    radius: FICHAS.jellyfish.raio * escala,
    reward: tamanho === 0 ? FICHAS.jellyfish.recompensa : 1,
    // As filhas dividem a força da mãe: quanto menores, menos aguentam.
    health: { remaining: Math.max(1, Math.round(forca * escala * escala)), immunity: 0 },
    appearance: "jellyfish",
    jellyfish: { size: tamanho, strength: forca },
  });
}
