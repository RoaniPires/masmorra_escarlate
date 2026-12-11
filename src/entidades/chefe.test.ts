import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { criarChefe } from "./chefe";

function chefe(volta: number) {
  const mundo = criarMundo();
  criarChefe(mundo, { x: 0, z: 0 }, volta);
  return mundo.with("chefe", "cuspe").first?.cuspe;
}

test("na primeira volta, o chefe só tem a roda", () => {
  expect(chefe(0)?.ataques).toEqual(["roda"]);
  expect(chefe(0)?.intervalo).toBeCloseTo(2.2);
});

test("a partir da segunda volta, ganha o redemoinho", () => {
  expect(chefe(1)?.ataques).toContain("redemoinho");
});

test("a cada volta ataca mais vezes, até um limite", () => {
  expect(chefe(1)?.intervalo ?? 0).toBeLessThan(chefe(0)?.intervalo ?? 0);
  expect(chefe(2)?.intervalo ?? 0).toBeLessThan(chefe(1)?.intervalo ?? 0);
  expect(chefe(20)?.intervalo).toBeCloseTo(1.2);
});
