import type { Posicao } from "../componentes/componentes";
import { criarTiro } from "../entidades/tiro";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Até quantas casas a arma alcança. */
const ALCANCE = 9;
const RAPIDEZ_DO_TIRO = 16;

/** Atira no inimigo mais próximo de quem tem arma. */
export function sistemaAtirar(mundo: Mundo, { dt }: Quadro): void {
  for (const { arma, posicao } of mundo.with("arma", "posicao")) {
    arma.falta = Math.max(0, arma.falta - dt);
    if (arma.falta > 0) continue;

    const alvo = maisProximo(mundo, posicao);
    if (!alvo) continue;

    const x = alvo.x - posicao.x;
    const z = alvo.z - posicao.z;
    // No mesmo ponto não há direção; o 1 só evita dividir por zero.
    const distancia = Math.hypot(x, z) || 1;
    criarTiro(
      mundo,
      { x: posicao.x, z: posicao.z },
      { x: (x / distancia) * RAPIDEZ_DO_TIRO, z: (z / distancia) * RAPIDEZ_DO_TIRO },
    );
    arma.falta = arma.intervalo;
  }
}

function maisProximo(mundo: Mundo, origem: Posicao): Posicao | null {
  let alvo: Posicao | null = null;
  let menor = ALCANCE;
  for (const { posicao } of mundo.with("persegue", "posicao")) {
    const distancia = Math.hypot(posicao.x - origem.x, posicao.z - origem.z);
    if (distancia > menor) continue;
    menor = distancia;
    alvo = posicao;
  }
  return alvo;
}
