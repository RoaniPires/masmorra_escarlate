import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaTerminarChegada } from "./terminar-chegada";

test("quando o tempo da chegada acaba, o jogo volta a andar", () => {
  const mundo = criarMundo();
  mundo.add({ chefe: { total: 10 }, chegando: { falta: 1 } });
  const passar = (dt: number) => sistemaTerminarChegada(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  passar(0.6);
  expect(mundo.with("chegando").size).toBe(1);
  passar(0.6);
  expect(mundo.with("chegando").size).toBe(0);
  expect(mundo.with("chefe").size).toBe(1);
});
