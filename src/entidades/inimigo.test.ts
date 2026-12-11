import { expect, test } from "vitest";
import { SEMEADOR } from "../calculo/inimigos";
import { criarMundo } from "../mundo/mundo";
import { criarInimigo } from "./inimigo";

test("o semeador nasce girando, cuspindo e com corpo sólido", () => {
  const mundo = criarMundo();
  criarInimigo(mundo, { x: 0, z: 0 }, "semeador", 0);
  const semeador = mundo.with("orbita", "semeia", "solido").first;
  expect(semeador?.orbita.distancia).toBe(SEMEADOR.distancia);
  expect(semeador?.semeia.intervalo).toBe(SEMEADOR.intervalo);
});

test("os outros vêm direto, sem girar nem cuspir", () => {
  const mundo = criarMundo();
  criarInimigo(mundo, { x: 0, z: 0 }, "comum", 0);
  expect(mundo.with("orbita").size + mundo.with("semeia").size).toBe(0);
});
