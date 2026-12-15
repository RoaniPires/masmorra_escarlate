import { REDEMOINHO } from "../calculo/chefe";
import { criarBala, criarBalaEmEspiral } from "../entidades/chefe";
import { avisar } from "../entidades/evento";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

const BALAS = 10;

/** Faz o chefe atacar de tempos em tempos, revezando os ataques que ele tem. */
export function sistemaCuspirBalas(mundo: Mundo, { dt, sortear }: Quadro): void {
  for (const atirador of mundo.with("cuspe", "posicao").without("paralisado")) {
    const { cuspe, posicao } = atirador;

    cuspe.falta -= dt;
    // Quando o redemoinho começa neste quadro, a primeira leva sai já, sem descontar o tempo dele.
    let comecou = false;
    if (cuspe.falta <= 0) {
      cuspe.falta = cuspe.intervalo;
      const ataques = cuspe.ataques ?? ["roda"];
      const vez = cuspe.vez ?? 0;
      cuspe.vez = vez + 1;
      avisar(mundo, { tipo: "cuspe" }, posicao);
      // Cada ataque sai girado um pouco diferente, para não haver um lugar sempre seguro.
      const giro = sortear() * Math.PI * 2;

      if ((ataques[vez % ataques.length] ?? "roda") === "roda") {
        for (let i = 0; i < BALAS; i++) criarBala(mundo, posicao, giro + (i / BALAS) * Math.PI * 2);
      } else if (atirador.rajada) {
        comecou = true;
        atirador.rajada.resta = REDEMOINHO.levas;
        atirador.rajada.falta = 0;
        atirador.rajada.angulo = giro;
      } else {
        comecou = true;
        mundo.addComponent(atirador, "rajada", { resta: REDEMOINHO.levas, falta: 0, angulo: giro });
      }
    }

    // O redemoinho em andamento solta mais uma leva de braços, girando a boca.
    const { rajada } = atirador;
    if (!rajada || rajada.resta <= 0) continue;
    if (!comecou) rajada.falta -= dt;
    while (rajada.falta <= 0 && rajada.resta > 0) {
      for (let b = 0; b < REDEMOINHO.bracos; b++) {
        criarBalaEmEspiral(mundo, posicao, rajada.angulo + (b / REDEMOINHO.bracos) * Math.PI * 2);
      }
      rajada.angulo += REDEMOINHO.passo;
      rajada.resta -= 1;
      rajada.falta += REDEMOINHO.intervalo;
    }
  }
}
