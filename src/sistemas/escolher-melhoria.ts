import { PULSO } from "../calculo/pulso";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Aplica a melhoria que o jogador escolheu e libera o jogo. */
export function sistemaEscolherMelhoria(mundo: Mundo, { escolha: melhoria }: Quadro): void {
  if (!melhoria) return;

  for (const entidade of mundo.with("escolha", "jogador", "arma", "vida", "coleta")) {
    const { escolha, jogador, arma, vida, coleta } = entidade;
    if (!escolha.opcoes.includes(melhoria)) continue;

    switch (melhoria) {
      case "cadencia":
        arma.intervalo *= 0.85;
        break;
      case "rapidez":
        jogador.rapidez *= 1.1;
        break;
      case "vida":
        vida.resta += 1;
        if (vida.maximo !== undefined) vida.maximo += 1;
        break;
      case "tiros":
        arma.tiros += 1;
        break;
      case "ima":
        coleta.alcance *= 1.4;
        break;
      case "adaga":
        arma.adaga = true;
        break;
      case "pulso":
        arma.pulso = true;
        break;
      case "area":
        arma.raioDoPulso = (arma.raioDoPulso ?? PULSO.raio) * PULSO.maior;
        break;
      case "frio":
        arma.ateCongelar = (arma.ateCongelar ?? PULSO.ateCongelar) * PULSO.cortante;
        break;
    }
    mundo.removeComponent(entidade, "escolha");
  }
}
