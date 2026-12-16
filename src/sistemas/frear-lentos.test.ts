import { expect, test } from "vitest";
import { PULSO } from "../calculo/pulso";
import { criarMundo } from "../mundo/mundo";
import { sistemaFrearLentos } from "./frear-lentos";

const quadro = (dt: number) => ({ dt, entrada: { x: 0, z: 0 }, sortear: () => 0 });

test("o chefe lento anda 40% mais devagar até a lentidão passar", () => {
  const mundo = criarMundo();
  const chefe = mundo.add({ persegue: 2, velocidade: { x: 2, z: -1 }, lento: { resta: 0.5 } });
  sistemaFrearLentos(mundo, quadro(0.3));
  expect(chefe.velocidade.x).toBeCloseTo(2 * (1 - PULSO.lentidao));
  expect(chefe.velocidade.z).toBeCloseTo(-1 * (1 - PULSO.lentidao));
  expect(chefe.lento?.resta).toBeCloseTo(0.2);
  chefe.velocidade.x = 2;
  sistemaFrearLentos(mundo, quadro(0.3));
  expect(chefe.lento).toBeUndefined();
  expect(chefe.velocidade.x).toBe(2);
});
