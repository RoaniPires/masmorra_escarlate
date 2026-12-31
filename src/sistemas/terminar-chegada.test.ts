import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaTerminarChegada } from "./terminar-chegada";

test("quando o tempo da chegada acaba, o jogo volta a andar", () => {
  const world = createWorld();
  world.add({ boss: { total: 10 }, arriving: { timeLeft: 1 } });
  const passar = (dt: number) => sistemaTerminarChegada(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  passar(0.6);
  expect(world.with("arriving").size).toBe(1);
  passar(0.6);
  expect(world.with("arriving").size).toBe(0);
  expect(world.with("boss").size).toBe(1);
});
