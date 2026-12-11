import { expect, test } from "vitest";
import { DISTANCIA_DO_CHEFE, ENTRADA_DO_CHEFE } from "../calculo/arena";
import { criarMundo } from "../mundo/mundo";
import { sistemaChamarChefe } from "./chamar-chefe";

function preparar(segundos: number, jogador = { x: 5, z: 0 }) {
  const mundo = criarMundo();
  const relogio = { segundos, chefes: 0, derrotados: 0, proximoChefe: 120 };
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

test.each([{ x: 20, z: -15 }, { x: -18, z: 19 }, { x: 0, z: 0 }])("o chefe sai do chão perto do jogador, longe da parede (%o)", (jogador) => {
  const { passar, chefes } = preparar(120, jogador);
  passar(0.1);
  const { x, z } = chefes.first?.posicao ?? { x: 99, z: 99 };
  expect(Math.hypot(x - jogador.x, z - jogador.z)).toBeLessThanOrEqual(DISTANCIA_DO_CHEFE);
  expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(ENTRADA_DO_CHEFE);
});

test("o chefe entra chegando, com o jogo parado", () => {
  const { mundo, passar } = preparar(120);
  passar(0.1);
  expect(mundo.with("chefe", "chegando").size).toBe(1);
});

test("com um chefe vivo, não vem outro", () => {
  const { mundo, relogio, passar, chefes } = preparar(400);
  relogio.proximoChefe = 240;
  mundo.add({ chefe: { total: 10 }, posicao: { x: 0, z: 0 }, vida: { resta: 10, protecao: 0 } });
  passar(0.1);
  expect(chefes.size).toBe(1);
});

test("chamado o chefe, o próximo só é marcado quando ele cair", () => {
  const { mundo, relogio, passar, chefes } = preparar(120);
  passar(0.1);
  for (const chefe of [...chefes]) mundo.remove(chefe);
  passar(1000);
  expect(relogio.chefes).toBe(1);
  expect(chefes.size).toBe(0);
});

test("o chefe que volta é mais forte", () => {
  const primeiro = preparar(120);
  primeiro.passar(0.1);
  const terceiro = preparar(120);
  terceiro.relogio.chefes = 2;
  terceiro.passar(0.1);
  expect(terceiro.chefes.first?.chefe.total ?? 0).toBeGreaterThan(primeiro.chefes.first?.chefe.total ?? 0);
  expect(terceiro.relogio.chefes).toBe(3);
});

test("o segundo chefe é o Lorde do Instante; o terceiro, o Guardião de novo", () => {
  const segundo = preparar(120);
  segundo.relogio.chefes = 1;
  segundo.passar(0.1);
  expect(segundo.mundo.with("lorde").size).toBe(1);
  const terceiro = preparar(120);
  terceiro.relogio.chefes = 2;
  terceiro.passar(0.1);
  expect(terceiro.mundo.with("lorde").size).toBe(0);
  expect(terceiro.mundo.with("cuspe").size).toBe(1);
});
