import { AGUA_VIVA, tamanhoDaViva } from "../calculo/inimigos";
import { criarAguaViva } from "../entidades/inimigo";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** A água-viva que morreu se divide em duas menores, quando a mitose termina: uma de cada lado, olhando o jogador. */
export function sistemaDividir(mundo: Mundo, { dt }: Quadro): void {
  const jogador = mundo.with("jogador", "posicao").first?.posicao;
  for (const mae of [...mundo.with("mitose", "aguaViva", "posicao")]) {
    mae.mitose.resta -= dt;
    if (mae.mitose.resta > 0) continue;
    const { posicao, aguaViva } = mae;
    const x = (jogador?.x ?? posicao.x) - posicao.x;
    const z = (jogador?.z ?? posicao.z + 1) - posicao.z;
    const distancia = Math.hypot(x, z) || 1;
    const afasta = AGUA_VIVA.afasta * tamanhoDaViva(aguaViva.tamanho).escala;
    for (const lado of [-1, 1]) {
      const filha = { x: posicao.x - (z / distancia) * afasta * lado, z: posicao.z + (x / distancia) * afasta * lado };
      criarAguaViva(mundo, filha, aguaViva.tamanho + 1, aguaViva.forca);
    }
    avisar(mundo, { tipo: "mitose" }, posicao);
    mundo.remove(mae);
  }
}
