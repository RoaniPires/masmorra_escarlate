import { LORDE } from "../calculo/chefe";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** O Lorde golpeia de tempos em tempos, na direção do jogador: um corte agora e o eco dele, do mesmo lugar, um instante depois. */
export function sistemaGolpear(mundo: Mundo, { dt }: Quadro): void {
  const alvo = mundo.with("jogador", "posicao").first?.posicao;
  if (!alvo) return;
  for (const { golpe, posicao } of mundo.with("golpe", "posicao").without("paralisado")) {
    golpe.falta -= dt;
    if (golpe.falta > 0) continue;
    golpe.falta += golpe.intervalo;
    const angulo = Math.atan2(alvo.z - posicao.z, alvo.x - posicao.x);
    for (const eco of [false, true]) {
      mundo.add({ posicao: { x: posicao.x, z: posicao.z }, corte: { angulo, falta: LORDE.corte.preparo + (eco ? LORDE.eco : 0), eco } });
    }
  }
}
