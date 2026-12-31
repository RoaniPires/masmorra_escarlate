import { expect, test } from "vitest";
import { LIMITE } from "../calculo/arena";
import { createWorld } from "../mundo/world";
import { sistemaSegurarNasParedes } from "./segurar-nas-paredes";

function segurar(x: number, z: number) {
  const world = createWorld();
  const posicao = { x, z };
  world.add({ position: posicao, player: { speed: 6 } });
  sistemaSegurarNasParedes(world);
  return posicao;
}

test("o jogador não atravessa as paredes", () => {
  expect(segurar(999, -999)).toEqual({ x: LIMITE, z: -LIMITE });
});

test("dentro da arena nada muda", () => {
  expect(segurar(2, 3)).toEqual({ x: 2, z: 3 });
});

test("os inimigos também não atravessam", () => {
  const world = createWorld();
  const posicao = { x: 999, z: 0 };
  world.add({ position: posicao, chase: 2, radius: 0.4 });
  sistemaSegurarNasParedes(world);
  expect(posicao.x).toBe(LIMITE);
});
