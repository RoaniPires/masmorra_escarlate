import { expect, test } from "vitest";
import { LIMITE } from "../calculo/arena";
import { criarMundo } from "../mundo/mundo";
import { sistemaSegurarNasParedes } from "./segurar-nas-paredes";

function segurar(x: number, z: number) {
  const mundo = criarMundo();
  const posicao = { x, z };
  mundo.add({ posicao, jogador: 6 });
  sistemaSegurarNasParedes(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  return posicao;
}

test("o jogador não atravessa as paredes", () => {
  expect(segurar(999, -999)).toEqual({ x: LIMITE, z: -LIMITE });
});

test("dentro da arena nada muda", () => {
  expect(segurar(2, 3)).toEqual({ x: 2, z: 3 });
});
