import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";

/** Distância, em casas, em que a gema é coletada. */
const ENCOSTADO = 0.7;
const RAPIDEZ_DA_GEMA = 12;

/** Puxa as gemas próximas e transforma as encostadas em experiência. */
export function sistemaColetarGemas(mundo: Mundo): void {
  for (const { posicao, coleta, experiencia } of mundo.with("posicao", "coleta", "experiencia")) {
    for (const gema of mundo.with("gema", "posicao", "velocidade")) {
      const x = posicao.x - gema.posicao.x;
      const z = posicao.z - gema.posicao.z;
      const distancia = Math.hypot(x, z);
      if (distancia <= ENCOSTADO) {
        mundo.remove(gema);
        experiencia.pontos += 1;
        avisar(mundo, { tipo: "gema" }, posicao);
        continue;
      }
      const vem = gema.puxada === true || distancia <= coleta.alcance;
      gema.velocidade.x = vem ? (x / distancia) * RAPIDEZ_DA_GEMA : 0;
      gema.velocidade.z = vem ? (z / distancia) * RAPIDEZ_DA_GEMA : 0;
    }
  }
}
