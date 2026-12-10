import { FICHAS, resistenciaDe, type TipoInimigo } from "../calculo/inimigos";
import type { Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

/** O quanto o inimigo aguenta depende de quantos já foram chamados na partida. */
export function criarInimigo(mundo: Mundo, posicao: Posicao, tipo: TipoInimigo, chamados: number): void {
  const { rapidez, raio, recompensa } = FICHAS[tipo];
  mundo.add({
    posicao,
    velocidade: { x: 0, z: 0 },
    persegue: rapidez,
    raio,
    recompensa,
    vida: { resta: resistenciaDe(tipo, chamados), protecao: 0 },
    aparencia: tipo,
  });
}
