import { AGUA_VIVA, tamanhoDaViva } from "../calculo/inimigos";
import type { Posicao } from "../componentes/componentes";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/**
 * Envenena o jogador que fica perto de alguma água-viva: um coração a cada poucos segundos.
 * É um relógio só, não importa quantas estejam perto. Longe de todas por um tempo, o veneno passa.
 */
export function sistemaEnvenenar(mundo: Mundo, { dt }: Quadro): void {
  for (const jogador of mundo.with("jogador", "posicao", "vida", "veneno")) {
    const { veneno, vida, posicao } = jogador;
    if (pertoDeAlguma(mundo, posicao)) {
      veneno.tempo += dt;
      veneno.fora = 0;
    } else {
      veneno.fora += dt;
      if (veneno.fora >= AGUA_VIVA.veneno.demora) veneno.tempo = 0;
    }
    const { pisca, meio, golpe } = AGUA_VIVA.veneno;
    veneno.estagio = veneno.tempo >= golpe ? 0 : veneno.tempo >= meio ? 2 : veneno.tempo >= pisca ? 1 : 0;
    if (veneno.tempo < golpe) continue;

    veneno.tempo -= golpe;
    vida.resta -= 1;
    avisar(mundo, { tipo: "dor" }, posicao);
    if (vida.resta <= 0) {
      avisar(mundo, { tipo: "fim" }, posicao);
      mundo.remove(jogador);
    }
  }
}

/** Só as vivas envenenam: a que está se dividindo já perdeu o "persegue". */
function pertoDeAlguma(mundo: Mundo, lugar: Posicao): boolean {
  for (const { aguaViva, posicao } of mundo.with("aguaViva", "persegue", "posicao")) {
    const alcance = AGUA_VIVA.alcance * tamanhoDaViva(aguaViva.tamanho).escala;
    if (Math.hypot(posicao.x - lugar.x, posicao.z - lugar.z) <= alcance) return true;
  }
  return false;
}
