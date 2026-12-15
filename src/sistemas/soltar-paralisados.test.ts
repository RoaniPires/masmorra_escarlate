import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaSoltarParalisados } from "./soltar-paralisados";

const quadro = (dt: number) => ({ dt, entrada: { x: 0, z: 0 }, sortear: () => 0 });

test("a paralisia passa com o tempo e, ao acabar, o inimigo fica livre", () => {
  const mundo = criarMundo();
  const inimigo = mundo.add({ persegue: 2, paralisado: { resta: 0.5 } });
  sistemaSoltarParalisados(mundo, quadro(0.3));
  expect(inimigo.paralisado?.resta).toBeCloseTo(0.2);
  sistemaSoltarParalisados(mundo, quadro(0.3));
  expect(inimigo.paralisado).toBeUndefined();
});
