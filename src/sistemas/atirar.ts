import { ADAGA } from "../calculo/adaga";
import type { Posicao } from "../componentes/componentes";
import { criarTiro } from "../entidades/tiro";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Até quantas casas a arma alcança. */
const ALCANCE = 9;
const RAPIDEZ_DO_TIRO = 16;
/** Ângulo entre dois tiros que vão no mesmo inimigo, em radianos. */
const ABERTURA = 0.18;

/**
 * Atira nos inimigos mais próximos de quem tem arma: cada tiro num inimigo diferente, do mais perto
 * para o mais longe; se sobrarem tiros, recomeçam pelo mais próximo.
 */
export function sistemaAtirar(mundo: Mundo, { dt }: Quadro): void {
  for (const { arma, posicao } of mundo.with("arma", "posicao")) {
    arma.falta = Math.max(0, arma.falta - dt);
    if (arma.falta > 0) continue;

    const alvos = maisProximos(mundo, posicao).slice(0, arma.tiros);
    if (alvos.length === 0) continue;

    const rapidez = arma.adaga ? ADAGA.rapidez : RAPIDEZ_DO_TIRO;
    for (let i = 0; i < arma.tiros; i++) {
      const alvo = alvos[i % alvos.length] ?? posicao;
      const mira = Math.atan2(alvo.z - posicao.z, alvo.x - posicao.x);
      // Os tiros que caem no mesmo inimigo abrem um leque centrado nele: com 3, desvios -1, 0 e 1.
      const noMesmo = Math.ceil((arma.tiros - (i % alvos.length)) / alvos.length);
      const ordem = Math.floor(i / alvos.length);
      const angulo = mira + (ordem - (noMesmo - 1) / 2) * ABERTURA;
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

/** Os inimigos ao alcance, do mais perto para o mais longe. */
function maisProximos(mundo: Mundo, origem: Posicao): Posicao[] {
  const perto: { posicao: Posicao; distancia: number }[] = [];
  for (const { posicao } of mundo.with("persegue", "posicao")) {
    const distancia = Math.hypot(posicao.x - origem.x, posicao.z - origem.z);
    if (distancia <= ALCANCE) perto.push({ posicao, distancia });
  }
  return perto.sort((a, b) => a.distancia - b.distancia).map((p) => p.posicao);
}
