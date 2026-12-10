import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaLimparEventos } from "./limpar-eventos";

test("os avisos do quadro anterior somem, e o resto fica", () => {
  const mundo = criarMundo();
  mundo.add({ evento: { tipo: "tiro" }, posicao: { x: 0, z: 0 } });
  mundo.add({ evento: { tipo: "dor" }, posicao: { x: 0, z: 0 } });
  mundo.add({ posicao: { x: 1, z: 1 } });
  sistemaLimparEventos(mundo);
  expect(mundo.with("evento").size).toBe(0);
  expect(mundo.with("posicao").size).toBe(1);
});
