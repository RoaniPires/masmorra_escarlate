import { vezDoLorde } from "../calculo/chefe";
import { criarChefe, criarLorde } from "../entidades/chefe";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** O Coração da Tormenta bate: se o tempo acabar antes de ele ser destruído, o chefe que o deixou volta com metade da vida. */
export function sistemaBater(mundo: Mundo, { dt }: Quadro): void {
  for (const coracao of [...mundo.with("coracaoTormenta", "posicao")]) {
    const { coracaoTormenta, posicao } = coracao;
    coracaoTormenta.resta -= dt;
    if (coracaoTormenta.resta > 0) continue;
    const lugar = { x: posicao.x, z: posicao.z };
    mundo.remove(coracao);
    const voltar = vezDoLorde(coracaoTormenta.volta) ? criarLorde : criarChefe;
    voltar(mundo, lugar, coracaoTormenta.volta, Math.ceil(coracaoTormenta.total / 2), coracaoTormenta.total);
    avisar(mundo, { tipo: "renascer" }, lugar);
  }
}
