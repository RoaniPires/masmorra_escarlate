import { ADAGA } from "../calculo/adaga";
import type { Posicao } from "../componentes/componentes";
import { criarTiro } from "../entidades/tiro";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Até quantas casas a arma alcança. */
const ALCANCE = 9;
const RAPIDEZ_DO_TIRO = 16;
/** Ângulo entre um tiro e o vizinho no leque, em radianos. */
const ABERTURA = 0.18;

/** Atira no inimigo mais próximo de quem tem arma. */
export function sistemaAtirar(mundo: Mundo, { dt }: Quadro): void {
  for (const { arma, posicao } of mundo.with("arma", "posicao")) {
    arma.falta = Math.max(0, arma.falta - dt);
    if (arma.falta > 0) continue;

    const alvo = maisProximo(mundo, posicao);
    if (!alvo) continue;

    const mira = Math.atan2(alvo.z - posicao.z, alvo.x - posicao.x);
    const rapidez = arma.adaga ? ADAGA.rapidez : RAPIDEZ_DO_TIRO;
    for (let i = 0; i < arma.tiros; i++) {
      // O leque fica centrado no alvo: com 3 tiros, os desvios são -1, 0 e 1.
      const angulo = mira + (i - (arma.tiros - 1) / 2) * ABERTURA;
      criarTiro(
        mundo,
        { x: posicao.x, z: posicao.z },
        { x: Math.cos(angulo) * rapidez, z: Math.sin(angulo) * rapidez },
        arma.adaga,
      );
    }
    avisar(mundo, { tipo: "tiro" }, posicao);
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
