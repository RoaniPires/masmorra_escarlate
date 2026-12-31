import { ADAGA } from "../calculo/adaga";
import type { Componentes, Posicao } from "../componentes/componentes";
import { criarTiro } from "../entidades/tiro";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Até quantas casas a arma alcança. */
const ALCANCE = 9;
const RAPIDEZ_DO_TIRO = 16;
/** Ângulo de saída entre dois tiros que vão no mesmo inimigo, em radianos: eles fazem a curva até ele. */
const ABERTURA = 0.75;

/**
 * Atira nos inimigos mais próximos de quem tem arma: cada tiro num inimigo diferente, do mais perto
 * para o mais longe; se sobrarem tiros, recomeçam pelo mais próximo.
 */
export function sistemaAtirar(mundo: Mundo, { dt }: Quadro): void {
  for (const { arma, posicao } of mundo.with("arma", "posicao")) {
    // Com o Pulso Glacial, quem ataca é a nevasca.
    if (arma.pulso) continue;
    arma.falta = Math.max(0, arma.falta - dt);
    if (arma.falta > 0) continue;

    const alvos = maisProximos(mundo, posicao).slice(0, arma.tiros);
    if (alvos.length === 0) continue;

    const saltos = (arma.saltos ?? 0) + (arma.adaga ? ADAGA.saltos : 0);
    const rapidez = arma.adaga ? ADAGA.rapidez : RAPIDEZ_DO_TIRO;
    for (let i = 0; i < arma.tiros; i++) {
      const alvo = alvos[i % alvos.length];
      const destino = alvo?.posicao ?? posicao;
      const mira = Math.atan2(destino.z - posicao.z, destino.x - posicao.x);
      // Os tiros que vão no mesmo inimigo saem abertos em volta dele (com 3, desvios -1, 0 e 1) e se fecham nele.
      const noMesmo = Math.ceil((arma.tiros - (i % alvos.length)) / alvos.length);
      const ordem = Math.floor(i / alvos.length);
      const angulo = mira + (ordem - (noMesmo - 1) / 2) * ABERTURA;
      criarTiro(
        mundo,
        { x: posicao.x, z: posicao.z },
        { x: Math.cos(angulo) * rapidez, z: Math.sin(angulo) * rapidez },
        { adaga: arma.adaga, alvo, dano: arma.dano, saltos },
      );
    }
    avisar(mundo, { tipo: "tiro" }, posicao);
    arma.falta = arma.intervalo;
  }
}

/** Os inimigos ao alcance, do mais perto para o mais longe. */
function maisProximos(mundo: Mundo, origem: Posicao): Partial<Componentes>[] {
  const perto: { inimigo: Partial<Componentes>; distancia: number }[] = [];
  for (const inimigo of mundo.with("persegue", "posicao")) {
    const distancia = Math.hypot(inimigo.posicao.x - origem.x, inimigo.posicao.z - origem.z);
    if (distancia <= ALCANCE) perto.push({ inimigo, distancia });
  }
  return perto.sort((a, b) => a.distancia - b.distancia).map((p) => p.inimigo);
}
