import type { Mundo } from "../mundo/mundo";

/** Espaço livre, em casas, entre as bordas de dois inimigos. */
const FOLGA = 0.1;
/** Do centro do jogador até a borda, em casas, para quem tem corpo sólido. */
const RAIO_DO_JOGADOR = 0.4;

/** Afasta os inimigos que estão um em cima do outro, e empurra para fora do jogador quem tem corpo sólido. */
export function sistemaSepararInimigos(mundo: Mundo): void {
  const inimigos = [...mundo.with("persegue", "posicao", "raio")];

  for (const [i, { posicao: a, raio: raioA }] of inimigos.entries()) {
    for (const { posicao: b, raio: raioB } of inimigos.slice(i + 1)) {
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

  const jogador = mundo.with("jogador", "posicao").first?.posicao;
  if (!jogador) return;
  for (const { posicao, raio } of mundo.with("solido", "posicao", "raio")) {
    const x = posicao.x - jogador.x;
    const z = posicao.z - jogador.z;
    const distancia = Math.hypot(x, z);
    const espaco = raio + RAIO_DO_JOGADOR;
    if (distancia >= espaco) continue;
    posicao.x = jogador.x + (distancia > 0 ? x / distancia : 1) * espaco;
    posicao.z = jogador.z + (distancia > 0 ? z / distancia : 0) * espaco;
  }
}
