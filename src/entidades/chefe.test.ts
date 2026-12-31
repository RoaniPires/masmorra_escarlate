import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { CHEGADA, LORDE } from "../calculo/chefe";
import { criarChefe, criarLorde } from "./chefe";

function chefe(volta: number) {
  const world = createWorld();
  criarChefe(world, { x: 0, z: 0 }, volta);
  return world.with("boss", "spit").first?.spit;
}

test("na primeira volta, o chefe só tem a roda", () => {
  expect(chefe(0)?.attacks).toEqual(["wheel"]);
  expect(chefe(0)?.interval).toBeCloseTo(2.2);
});

test("a partir da segunda volta, ganha o redemoinho", () => {
  expect(chefe(1)?.attacks).toContain("whirlwind");
});

test("a cada volta ataca mais vezes, até um limite", () => {
  expect(chefe(1)?.interval ?? 0).toBeLessThan(chefe(0)?.interval ?? 0);
  expect(chefe(2)?.interval ?? 0).toBeLessThan(chefe(1)?.interval ?? 0);
  expect(chefe(20)?.interval).toBeCloseTo(1.2);
});

test("o Lorde chega como chefe, sem cuspir, e golpeia", () => {
  const world = createWorld();
  criarLorde(world, { x: 0, z: 0 }, 1);
  const lorde = world.with("lord", "boss", "health", "strike", "arriving", "chase").first;
  expect(lorde?.arriving.timeLeft).toBe(CHEGADA);
  expect(lorde?.health.remaining).toBe(lorde?.boss.total);
  expect(lorde?.spit).toBeUndefined();
  expect(lorde?.appearance).toBe("lord");
  expect(LORDE.eco).toBeGreaterThan(0);
});

test("o Lorde que volta do coração chega com a vida que lhe deram, sem cerimônia", () => {
  const world = createWorld();
  criarLorde(world, { x: 0, z: 0 }, 1, 50);
  const lorde = world.with("lord", "health").first;
  expect(lorde?.health.remaining).toBe(50);
  expect(lorde?.arriving).toBeUndefined();
});

test.each([criarChefe, criarLorde])("o chefe chega com vida e ritmo à altura da arma do jogador", (criar) => {
  const chegar = (tiros: number) => {
    const world = createWorld();
    world.add({ player: { speed: 6 }, weapon: { timeLeft: 0, interval: 0.33, shots: tiros } });
    criar(world, { x: 0, z: 0 }, 0);
    const quem = world.with("boss", "health").first;
    return { total: quem?.boss.total ?? 0, remaining: quem?.health.remaining, interval: (quem?.spit ?? quem?.strike)?.interval ?? 0 };
  };
  const fraco = chegar(1);
  const forte = chegar(8);
  expect(forte.total).toBeGreaterThan(3 * fraco.total);
  expect(forte.remaining).toBe(forte.total);
  expect(forte.interval).toBeLessThan(fraco.interval);
});
