import { expect, test } from "vitest";
import { puxar } from "./alavanca";

test("um arrasto curto já anda na rapidez total", () => {
  expect(puxar({ x: 100, y: 100 }, { x: 110, y: 100 }).direcao).toEqual({ x: 1, z: 0 });
});

test("o tremor do dedo não anda", () => {
  expect(puxar({ x: 100, y: 100 }, { x: 103, y: 100 }).direcao).toEqual({ x: 0, z: 0 });
});

test("depois de arrastar longe, voltar um pouco já inverte a direção", () => {
  const { centro } = puxar({ x: 100, y: 100 }, { x: 300, y: 100 });
  expect(puxar(centro, { x: 265, y: 100 }).direcao).toEqual({ x: -1, z: 0 });
});

test("arrastar para baixo anda para baixo", () => {
  expect(puxar({ x: 100, y: 100 }, { x: 100, y: 150 }).direcao).toEqual({ x: 0, z: 1 });
});
