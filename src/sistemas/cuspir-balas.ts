import { criarBala } from "../entidades/chefe";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

const BALAS = 10;

/** Faz o chefe soltar uma roda de balas de tempos em tempos. */
export function sistemaCuspirBalas(mundo: Mundo, { dt, sortear }: Quadro): void {
  for (const { cuspe, posicao } of mundo.with("cuspe", "posicao")) {
    cuspe.falta -= dt;
    if (cuspe.falta > 0) continue;

    cuspe.falta = cuspe.intervalo;
    avisar(mundo, { tipo: "cuspe" }, posicao);
    // A roda sai girada um pouco diferente a cada vez, para não haver um lugar sempre seguro.
    const giro = sortear() * Math.PI * 2;
    for (let i = 0; i < BALAS; i++) criarBala(mundo, posicao, giro + (i / BALAS) * Math.PI * 2);
  }
}
