import { expect, test } from "vitest";
import { criarPartida } from "../entidades/partida";
import type { GameWorld } from "../mundo/world";
import type { PlayerInput } from "../mundo/frame";
import { sistemaPausar } from "./pausar";

const pedir = (world: GameWorld, pausa: PlayerInput["pause"]) =>
  sistemaPausar(world, { dt: 0.016, input: { x: 0, z: 0, pause: pausa }, random: () => 0 });
const pausado = (world: GameWorld) => world.with("paused").size > 0;

test("o Esc pausa e, apertado de novo, retoma", () => {
  const world = criarPartida();
  pedir(world, "toggle");
  expect(pausado(world)).toBe(true);
  pedir(world, "toggle");
  expect(pausado(world)).toBe(false);
});

test("perder o foco pausa, e perder de novo não retoma", () => {
  const world = criarPartida();
  pedir(world, "pause");
  pedir(world, "pause");
  expect(pausado(world)).toBe(true);
});

test("tocar na tela retoma, mas não pausa", () => {
  const world = criarPartida();
  pedir(world, "resume");
  expect(pausado(world)).toBe(false);
  pedir(world, "pause");
  pedir(world, "resume");
  expect(pausado(world)).toBe(false);
});

test("sem pedido, nada muda", () => {
  const world = criarPartida();
  pedir(world, "pause");
  pedir(world, undefined);
  expect(pausado(world)).toBe(true);
});
