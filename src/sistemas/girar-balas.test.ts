import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaGirarBalas } from "./girar-balas";

test("a bala do redemoinho se afasta do centro e gira de lado", () => {
  const mundo = criarMundo();
  const velocidade = { x: 0, z: 0 };
  mundo.add({ bala: true, posicao: { x: 1, z: 0 }, velocidade, espiral: { x: 0, z: 0, afasta: 4, gira: 2.5 } });
  sistemaGirarBalas(mundo);
  expect(velocidade.x).toBeCloseTo(4);
  expect(velocidade.z).toBeCloseTo(2.5);
});

test("longe do centro, gira e se afasta no mesmo ritmo", () => {
  const mundo = criarMundo();
  const velocidade = { x: 0, z: 0 };
  mundo.add({ bala: true, posicao: { x: 3, z: 9 }, velocidade, espiral: { x: 3, z: 1, afasta: 4, gira: 2.5 } });
  sistemaGirarBalas(mundo);
  expect(Math.hypot(velocidade.x, velocidade.z)).toBeCloseTo(Math.hypot(4, 2.5));
});
