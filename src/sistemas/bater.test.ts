import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaBater } from "./bater";

function preparar(resta: number) {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 3, z: 4 }, raio: 1, persegue: 0, vida: { resta: 30, protecao: 0 }, chefe: { total: 40 }, coracaoTormenta: { resta, total: 100, volta: 1 } });
  const passar = (dt: number) => sistemaBater(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0.5 });
  return { mundo, passar };
}

test("enquanto há tempo, o coração só bate", () => {
  const { mundo, passar } = preparar(5);
  passar(1);
  expect(mundo.with("coracaoTormenta").size).toBe(1);
  expect(mundo.with("lorde").size).toBe(0);
});

test("se o tempo acaba, o Lorde volta no lugar do coração, com metade da vida", () => {
  const { mundo, passar } = preparar(0.5);
  passar(1);
  expect(mundo.with("coracaoTormenta").size).toBe(0);
  const lorde = mundo.with("lorde", "vida", "posicao", "chefe").first;
  expect(lorde?.vida.resta).toBe(50);
  expect(lorde?.chefe.total).toBe(100);
  expect(lorde?.posicao).toEqual({ x: 3, z: 4 });
  expect([...mundo.with("evento")].map((e) => e.evento.tipo)).toContain("renascer");
});

test("se o coração era do Guardião, é o Guardião que volta, já lutando", () => {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 3, z: 4 }, raio: 1, persegue: 0, vida: { resta: 30, protecao: 0 }, chefe: { total: 40 }, coracaoTormenta: { resta: 0.5, total: 100, volta: 2 } });
  sistemaBater(mundo, { dt: 1, entrada: { x: 0, z: 0 }, sortear: () => 0.5 });
  expect(mundo.with("lorde").size).toBe(0);
  const guardiao = mundo.with("cuspe", "vida", "chefe").first;
  expect(guardiao?.vida.resta).toBe(50);
  expect(guardiao?.chefe.total).toBe(100);
  expect(guardiao?.chegando).toBeUndefined();
});
