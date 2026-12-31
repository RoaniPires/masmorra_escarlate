import { expect, test } from "vitest";
import { criarPartida } from "./partida";

test("a partida começa com o jogador inteiro, nenhum inimigo e placar zerado", () => {
  const world = criarPartida();
  expect(world.with("player", "health").first?.health).toEqual({ remaining: 5, immunity: 0, max: 5 });
  expect(world.with("score").first?.score).toEqual({ kills: 0 });
  expect(world.with("spawner").size).toBe(1);
  expect(world.with("chase").size).toBe(0);
});

test("uma partida não herda nada da anterior", () => {
  const anterior = criarPartida();
  for (const { health } of anterior.with("health")) health.remaining = 1;
  for (const { score } of anterior.with("score")) score.kills = 99;

  const nova = criarPartida();
  expect(nova.with("health").first?.health.remaining).toBe(5);
  expect(nova.with("score").first?.score.kills).toBe(0);
});
