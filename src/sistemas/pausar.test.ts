import { expect, test } from "vitest";
import { criarPartida } from "../entidades/partida";
import type { Mundo } from "../mundo/mundo";
import type { Entrada } from "../mundo/quadro";
import { sistemaPausar } from "./pausar";

const pedir = (mundo: Mundo, pausa: Entrada["pausa"]) =>
  sistemaPausar(mundo, { dt: 0.016, entrada: { x: 0, z: 0, pausa }, sortear: () => 0 });
const pausado = (mundo: Mundo) => mundo.with("pausado").size > 0;

test("o Esc pausa e, apertado de novo, retoma", () => {
  const mundo = criarPartida();
  pedir(mundo, "alternar");
  expect(pausado(mundo)).toBe(true);
  pedir(mundo, "alternar");
  expect(pausado(mundo)).toBe(false);
});

test("perder o foco pausa, e perder de novo não retoma", () => {
  const mundo = criarPartida();
  pedir(mundo, "pausar");
  pedir(mundo, "pausar");
  expect(pausado(mundo)).toBe(true);
});

test("tocar na tela retoma, mas não pausa", () => {
  const mundo = criarPartida();
  pedir(mundo, "retomar");
  expect(pausado(mundo)).toBe(false);
  pedir(mundo, "pausar");
  pedir(mundo, "retomar");
  expect(pausado(mundo)).toBe(false);
});

test("sem pedido, nada muda", () => {
  const mundo = criarPartida();
  pedir(mundo, "pausar");
  pedir(mundo, undefined);
  expect(pausado(mundo)).toBe(true);
});
