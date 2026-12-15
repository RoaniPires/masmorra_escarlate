import { SEMEADOR } from "../calculo/inimigos";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Faz quem semeia cuspir bolotas no lugar onde o jogador vai estar quando elas caírem. */
export function sistemaSemear(mundo: Mundo, { dt }: Quadro): void {
  const jogador = mundo.with("jogador", "posicao").first;
  if (!jogador) return;
  const rumo = jogador.velocidade ?? { x: 0, z: 0 };

  for (const { semeia, posicao } of mundo.with("semeia", "posicao").without("paralisado")) {
    semeia.falta -= dt;
    if (semeia.falta > 0) continue;
    semeia.falta += semeia.intervalo;

    const { voo } = SEMEADOR;
    mundo.add({
      bolota: { x: posicao.x, z: posicao.z, falta: voo, total: voo },
      posicao: { x: jogador.posicao.x + rumo.x * voo, z: jogador.posicao.z + rumo.z * voo },
    });
    avisar(mundo, { tipo: "semear" }, posicao);
  }
}
