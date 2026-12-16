import { expect, test } from "vitest";
import { PULSO } from "../calculo/pulso";
import { criarMundo } from "../mundo/mundo";
import { sistemaEsfriarNaNevasca } from "./esfriar-na-nevasca";

const quadro = { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 };

function nevasca(pulso: boolean) {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, arma: { falta: 1, intervalo: 0.4, tiros: 1, pulso } });
  const dentro = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: PULSO.raio + 0.3, z: 0 }, velocidade: { x: -2, z: 0 } });
  const fora = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: PULSO.raio + 0.5 }, velocidade: { x: 0, z: -2 } });
  sistemaEsfriarNaNevasca(mundo, quadro);
  return { dentro, fora };
}

test("quem está dentro da nevasca anda 30% mais devagar; quem está fora, não", () => {
  const { dentro, fora } = nevasca(true);
  expect(dentro.velocidade.x).toBeCloseTo(-2 * (1 - PULSO.gelaNaArea));
  expect(fora.velocidade.z).toBe(-2);
});

test("sem o Pulso Glacial, ninguém esfria", () => {
  expect(nevasca(false).dentro.velocidade.x).toBe(-2);
});
