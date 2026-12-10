import type { Mundo } from "../mundo/mundo";

/** Menor distância, em casas, entre dois inimigos. */
const ESPACO = 0.9;

/** Afasta os inimigos que estão um em cima do outro. */
export function sistemaSepararInimigos(mundo: Mundo): void {
  const lugares = [...mundo.with("persegue", "posicao")].map(({ posicao }) => posicao);

  for (const [i, a] of lugares.entries()) {
    for (const b of lugares.slice(i + 1)) {
      const x = b.x - a.x;
      const z = b.z - a.z;
      const distancia = Math.hypot(x, z);
      if (distancia >= ESPACO) continue;

      // Cada um recua metade do que falta. No mesmo ponto não há direção, então vão para os lados.
      const recuo = (ESPACO - distancia) / 2;
      const paraX = distancia > 0 ? x / distancia : 1;
      const paraZ = distancia > 0 ? z / distancia : 0;
      a.x -= paraX * recuo;
      a.z -= paraZ * recuo;
      b.x += paraX * recuo;
      b.z += paraZ * recuo;
    }
  }
}
