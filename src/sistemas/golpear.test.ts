import { expect, test } from "vitest";
import { LORDE } from "../calculo/chefe";
import { criarMundo } from "../mundo/mundo";
import { sistemaGolpear } from "./golpear";

function preparar(falta: number) {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 5 } });
  const golpe = { falta, intervalo: 2 };
  mundo.add({ lorde: { volta: 1 }, posicao: { x: 0, z: 0 }, golpe });
  const passar = (dt: number) => sistemaGolpear(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0.5 });
  return { mundo, golpe, passar };
}

test("antes da hora, não golpeia", () => {
  const { mundo, passar } = preparar(1);
  passar(0.5);
  expect(mundo.with("corte").size).toBe(0);
});

test("na hora, solta um corte para o jogador e o eco dele, um instante depois, do mesmo lugar", () => {
  const { mundo, golpe, passar } = preparar(0.05);
  passar(0.1);
  const cortes = [...mundo.with("corte", "posicao")];
  expect(cortes).toHaveLength(2);
  const [agora, eco] = [cortes.find((c) => !c.corte.eco), cortes.find((c) => c.corte.eco)];
  expect(agora?.corte.falta).toBeCloseTo(LORDE.corte.preparo);
  expect(eco?.corte.falta).toBeCloseTo(LORDE.corte.preparo + LORDE.eco);
  expect(agora?.corte.angulo).toBeCloseTo(Math.PI / 2);
  expect(eco?.posicao).toEqual({ x: 0, z: 0 });
  expect(golpe.falta).toBeCloseTo(2 - 0.05);
});

test("o Lorde paralisado não golpeia, e o tempo do golpe espera", () => {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 5, z: 0 } });
  const lorde = mundo.add({ golpe: { falta: 0.05, intervalo: 2 }, posicao: { x: 0, z: 0 }, paralisado: { resta: 0.5 } });
  sistemaGolpear(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  expect(mundo.with("corte").size).toBe(0);
  expect(lorde.golpe.falta).toBe(0.05);
});
