import { expect, test } from "vitest";
import { LORDE } from "../calculo/chefe";
import { createWorld } from "../mundo/world";
import { sistemaGolpear } from "./golpear";

function preparar(falta: number) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 5 } });
  const golpe = { timeLeft: falta, interval: 2 };
  world.add({ lord: { lap: 1 }, position: { x: 0, z: 0 }, strike: golpe });
  const passar = (dt: number) => sistemaGolpear(world, { dt, input: { x: 0, z: 0 }, random: () => 0.5 });
  return { world, strike: golpe, passar };
}

test("antes da hora, não golpeia", () => {
  const { world, passar } = preparar(1);
  passar(0.5);
  expect(world.with("slash").size).toBe(0);
});

test("na hora, solta um corte para o jogador e o eco dele, um instante depois, do mesmo lugar", () => {
  const { world, strike, passar } = preparar(0.05);
  passar(0.1);
  const cortes = [...world.with("slash", "position")];
  expect(cortes).toHaveLength(2);
  const [agora, eco] = [cortes.find((c) => !c.slash.echo), cortes.find((c) => c.slash.echo)];
  expect(agora?.slash.timeLeft).toBeCloseTo(LORDE.corte.preparo);
  expect(eco?.slash.timeLeft).toBeCloseTo(LORDE.corte.preparo + LORDE.eco);
  expect(agora?.slash.angle).toBeCloseTo(Math.PI / 2);
  expect(eco?.position).toEqual({ x: 0, z: 0 });
  expect(strike.timeLeft).toBeCloseTo(2 - 0.05);
});

test("o Lorde paralisado não golpeia, e o tempo do golpe espera", () => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 5, z: 0 } });
  const lorde = world.add({ strike: { timeLeft: 0.05, interval: 2 }, position: { x: 0, z: 0 }, paralyzed: { remaining: 0.5 } });
  sistemaGolpear(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(world.with("slash").size).toBe(0);
  expect(lorde.strike.timeLeft).toBe(0.05);
});
