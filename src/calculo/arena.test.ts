import { expect, test } from "vitest";
import { ENTRADA_DO_CHEFE, LIMITE, METADE } from "./arena";

test("a arena tem 96 casas de lado", () => {
  expect(METADE * 2).toBe(96);
});

test("o jogador para meia casa antes da parede, e o chefe aparece bem longe dela", () => {
  expect(LIMITE).toBe(METADE - 0.5);
  expect(ENTRADA_DO_CHEFE).toBeLessThan(LIMITE - 4);
});
