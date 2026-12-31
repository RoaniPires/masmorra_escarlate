import type { GameWorld } from "../mundo/world";

/** Espaço livre, em casas, entre as bordas de dois inimigos. */
const FOLGA = 0.1;
/** Do centro do jogador até a borda, em casas, para quem tem corpo sólido. */
const RAIO_DO_JOGADOR = 0.4;

/** Afasta os inimigos que estão um em cima do outro, e empurra para fora do jogador quem tem corpo sólido. */
export function sistemaSepararInimigos(world: GameWorld): void {
  const inimigos = [...world.with("chase", "position", "radius")];

  for (const [i, { position: a, radius: raioA }] of inimigos.entries()) {
    for (const { position: b, radius: raioB } of inimigos.slice(i + 1)) {
      const x = b.x - a.x;
      const z = b.z - a.z;
      const distancia = Math.hypot(x, z);
      const espaco = raioA + raioB + FOLGA;
      if (distancia >= espaco) continue;

      // Cada um recua metade do que falta. No mesmo ponto não há direção, então vão para os lados.
      const recuo = (espaco - distancia) / 2;
      const paraX = distancia > 0 ? x / distancia : 1;
      const paraZ = distancia > 0 ? z / distancia : 0;
      a.x -= paraX * recuo;
      a.z -= paraZ * recuo;
      b.x += paraX * recuo;
      b.z += paraZ * recuo;
    }
  }

  const player = world.with("player", "position").first?.position;
  if (!player) return;
  for (const { position, radius } of world.with("solid", "position", "radius")) {
    const x = position.x - player.x;
    const z = position.z - player.z;
    const distancia = Math.hypot(x, z);
    const espaco = radius + RAIO_DO_JOGADOR;
    if (distancia >= espaco) continue;
    position.x = player.x + (distancia > 0 ? x / distancia : 1) * espaco;
    position.z = player.z + (distancia > 0 ? z / distancia : 0) * espaco;
  }
}
