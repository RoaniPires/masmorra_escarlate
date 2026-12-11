import { expect, test } from "vitest";
import { criarPartida } from "./partida";

test("a partida começa com o jogador inteiro, nenhum inimigo e placar zerado", () => {
  const mundo = criarPartida();
  expect(mundo.with("jogador", "vida").first?.vida).toEqual({ resta: 5, protecao: 0, maximo: 5 });
  expect(mundo.with("placar").first?.placar).toEqual({ mortos: 0 });
  expect(mundo.with("ninho").size).toBe(1);
  expect(mundo.with("persegue").size).toBe(0);
});

test("uma partida não herda nada da anterior", () => {
  const anterior = criarPartida();
  for (const { vida } of anterior.with("vida")) vida.resta = 1;
  for (const { placar } of anterior.with("placar")) placar.mortos = 99;

  const nova = criarPartida();
  expect(nova.with("vida").first?.vida.resta).toBe(5);
  expect(nova.with("placar").first?.placar.mortos).toBe(0);
});
