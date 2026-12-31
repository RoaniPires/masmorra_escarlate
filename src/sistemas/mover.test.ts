import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaMover } from "./mover";

function moverPor(quadros: number, dt: number) {
  const world = createWorld();
  const posicao = { x: 0, z: 0 };
  world.add({ position: posicao, velocity: { x: 6, z: -3 } });
  for (let i = 0; i < quadros; i++) {
    sistemaMover(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  }
  return posicao;
}

test("em meio segundo anda metade da velocidade", () => {
  expect(moverPor(1, 0.5)).toEqual({ x: 3, z: -1.5 });
});

test("anda o mesmo tanto a 60 ou a 144 quadros por segundo", () => {
  expect(moverPor(60, 1 / 60).x).toBeCloseTo(6);
  expect(moverPor(144, 1 / 144).x).toBeCloseTo(6);
});
