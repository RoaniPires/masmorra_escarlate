import { expect, test } from "vitest";
import { LIMITE } from "../calculo/arena";
import { criarMundo } from "../mundo/mundo";
import { sistemaSegurarNasParedes } from "./segurar-nas-paredes";

function segurar(x: number, z: number) {
  const mundo = criarMundo();
  const posicao = { x, z };
  mundo.add({ posicao, jogador: { rapidez: 6 } });
  sistemaSegurarNasParedes(mundo);
  return posicao;
}

test("o jogador não atravessa as paredes", () => {
  expect(segurar(999, -999)).toEqual({ x: LIMITE, z: -LIMITE });
});

test("dentro da arena nada muda", () => {
  expect(segurar(2, 3)).toEqual({ x: 2, z: 3 });
});

test("os inimigos também não atravessam", () => {
  const mundo = criarMundo();
  const posicao = { x: 999, z: 0 };
  mundo.add({ posicao, persegue: 2, raio: 0.4 });
  sistemaSegurarNasParedes(mundo);
  expect(posicao.x).toBe(LIMITE);
});
