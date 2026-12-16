import { PULSO } from "../calculo/pulso";
import type { Componentes } from "../componentes/componentes";
import { avisar } from "../entidades/evento";
import { ferirInimigo } from "../entidades/ferida";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/**
 * A nevasca do Pulso Glacial: a cada rajada, fere quem está dentro dela e congela quem aguenta.
 * O chefe só fica lento; congela num 20 no d20.
 */
export function sistemaPulsar(mundo: Mundo, { dt, sortear }: Quadro): void {
  for (const { arma, posicao } of mundo.with("arma", "posicao")) {
    if (!arma.pulso) continue;
    arma.falta = Math.max(0, arma.falta - dt);
    if (arma.falta > 0) continue;

    arma.falta = PULSO.intervalo;
    avisar(mundo, { tipo: "pulso" }, posicao);
    for (const inimigo of [...mundo.with("persegue", "posicao", "raio")]) {
      const distancia = Math.hypot(inimigo.posicao.x - posicao.x, inimigo.posicao.z - posicao.z);
      if (distancia - inimigo.raio > PULSO.raio) continue;
      if (!ferirInimigo(mundo, inimigo, PULSO.dano, sortear)) continue;
      if (inimigo.chefe && sortear() < 1 - PULSO.chanceNoChefe) frear(mundo, inimigo);
      else congelar(mundo, inimigo);
    }
  }
}

/** Congela quem não está congelado; quem já está, fica como está. Ele para na hora. */
function congelar(mundo: Mundo, inimigo: Partial<Componentes>): void {
  if (inimigo.paralisado) return;
  mundo.addComponent(inimigo, "paralisado", { resta: PULSO.congela });
  if (inimigo.velocidade) {
    inimigo.velocidade.x = 0;
    inimigo.velocidade.z = 0;
  }
}

/** Deixa o chefe lento, ou renova a lentidão. */
function frear(mundo: Mundo, inimigo: Partial<Componentes>): void {
  if (inimigo.lento) inimigo.lento.resta = PULSO.tempoLento;
  else mundo.addComponent(inimigo, "lento", { resta: PULSO.tempoLento });
}
