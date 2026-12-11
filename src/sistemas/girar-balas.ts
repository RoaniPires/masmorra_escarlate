import type { Mundo } from "../mundo/mundo";

/** Faz as balas do redemoinho se afastarem do centro girando em volta dele. */
export function sistemaGirarBalas(mundo: Mundo): void {
  for (const { espiral, posicao, velocidade } of mundo.with("espiral", "posicao", "velocidade")) {
    const x = posicao.x - espiral.x;
    const z = posicao.z - espiral.z;
    const distancia = Math.hypot(x, z);
    if (distancia === 0) continue;
    const fora = { x: x / distancia, z: z / distancia };
    // De lado é o "para fora" girado um quarto de volta.
    velocidade.x = fora.x * espiral.afasta - fora.z * espiral.gira;
    velocidade.z = fora.z * espiral.afasta + fora.x * espiral.gira;
  }
}
