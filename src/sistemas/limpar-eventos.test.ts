import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaLimparEventos } from "./limpar-eventos";

test("os avisos do quadro anterior somem, e o resto fica", () => {
  const world = createWorld();
  world.add({ event: { kind: "shot" }, position: { x: 0, z: 0 } });
  world.add({ event: { kind: "hurt" }, position: { x: 0, z: 0 } });
  world.add({ position: { x: 1, z: 1 } });
  sistemaLimparEventos(world);
  expect(world.with("event").size).toBe(0);
  expect(world.with("position").size).toBe(1);
});
