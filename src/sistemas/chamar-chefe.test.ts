import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaChamarChefe } from "./chamar-chefe";

function preparar(segundos: number, jogador = { x: 5, z: 0 }) {
  const mundo = criarMundo();
  const relogio = { segundos, chefeVeio: false };
  mundo.add({ relogio });
  mundo.add({ jogador: { rapidez: 6 }, posicao: jogador });
  const passar = (dt: number) => sistemaChamarChefe(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  return { mundo, relogio, passar, chefes: mundo.with("chefe", "posicao", "vida") };
}

test("o relógio conta o tempo de partida", () => {
  const { relogio, passar, chefes } = preparar(0);
  passar(0.5);
  expect(relogio.segundos).toBe(0.5);
  expect(chefes.size).toBe(0);
});

test("aos 2 minutos vem um chefe só, com aviso", () => {
  const { mundo, passar, chefes } = preparar(119.9);
  passar(0.2);
  passar(0.2);
  expect(chefes.size).toBe(1);
  expect([...mundo.with("evento")].map((e) => e.evento.tipo)).toEqual(["chefe"]);
});

test("o chefe entra do lado oposto ao do jogador", () => {
  const direita = preparar(120, { x: 5, z: 0 });
  direita.passar(0.1);
  expect(direita.chefes.first?.posicao.x).toBeLessThan(0);
  const esquerda = preparar(120, { x: -5, z: 0 });
  esquerda.passar(0.1);
  expect(esquerda.chefes.first?.posicao.x).toBeGreaterThan(0);
});

test("o chefe entra chegando, com o jogo parado", () => {
  const { mundo, passar } = preparar(120);
  passar(0.1);
  expect(mundo.with("chefe", "chegando").size).toBe(1);
});
