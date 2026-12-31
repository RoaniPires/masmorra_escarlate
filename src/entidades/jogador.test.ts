import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { criarJogador } from "./jogador";

test("o jogador nasce parado no centro da arena", () => {
  const mundo = criarMundo();
  criarJogador(mundo);

  const [jogador] = mundo.with("jogador", "posicao", "velocidade", "aparencia");
  expect(jogador?.posicao).toEqual({ x: 0, z: 0 });
  expect(jogador?.velocidade).toEqual({ x: 0, z: 0 });
});

test("a arcanista atira três vezes por segundo", () => {
  const mundo = criarMundo();
  criarJogador(mundo);
  expect(mundo.with("arma").first?.arma.intervalo).toBeCloseTo(0.33);
});
