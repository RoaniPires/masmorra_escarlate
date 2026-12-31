import { expect, test } from "vitest";
import { LORDE } from "../calculo/chefe";
import { createWorld } from "../mundo/world";
import { sistemaCortar } from "./cortar";

function preparar(player: { x: number; z: number }, protecao = 0) {
  const world = createWorld();
  const vida = { remaining: 5, immunity: protecao };
  world.add({ player: { speed: 6 }, position: player, health: vida });
  world.add({ slash: { angle: 0, timeLeft: 0.2, echo: false }, position: { x: 0, z: 0 } });
  const passar = (dt: number) => sistemaCortar(world, { dt, input: { x: 0, z: 0 }, random: () => 0.5 });
  return { world, health: vida, passar };
}

test("antes de descer, o corte não fere", () => {
  const { health, passar } = preparar({ x: 2, z: 0 });
  passar(0.1);
  expect(health.remaining).toBe(5);
});

test("quem está no leque, quando o corte desce, perde vida, e o corte some", () => {
  const { world, health, passar } = preparar({ x: 2, z: 0.5 });
  passar(0.3);
  expect(health.remaining).toBe(4);
  expect(world.with("slash").size).toBe(0);
  expect([...world.with("event")].map((e) => e.event.kind)).toContain("slash");
});

test("fora do leque ou longe demais, nada", () => {
  for (const lugar of [{ x: -2, z: 0 }, { x: 0, z: 2.5 }, { x: LORDE.corte.alcance + 0.5, z: 0 }]) {
    const { health, passar } = preparar(lugar);
    passar(0.3);
    expect(health.remaining).toBe(5);
  }
});

test("protegido, não perde vida", () => {
  const { health, passar } = preparar({ x: 2, z: 0 }, 1);
  passar(0.3);
  expect(health.remaining).toBe(5);
});
