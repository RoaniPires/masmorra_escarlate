import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaVencer } from "./vencer";

function venceu({ chefeVeio, chefeVivo, jogadorVivo }: { chefeVeio: boolean; chefeVivo: boolean; jogadorVivo: boolean }) {
  const mundo = criarMundo();
  mundo.add({ relogio: { segundos: 130, chefeVeio } });
  if (chefeVivo) mundo.add({ chefe: { total: 10 } });
  if (jogadorVivo) mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  sistemaVencer(mundo);
  return mundo.with("venceu").size === 1;
}

test("vence quem mata o chefe", () => {
  expect(venceu({ chefeVeio: true, chefeVivo: false, jogadorVivo: true })).toBe(true);
});

test("com o chefe vivo, ainda não", () => {
  expect(venceu({ chefeVeio: true, chefeVivo: true, jogadorVivo: true })).toBe(false);
});

test("antes do chefe vir, ainda não", () => {
  expect(venceu({ chefeVeio: false, chefeVivo: false, jogadorVivo: true })).toBe(false);
});

test("quem morre junto com o chefe não vence", () => {
  expect(venceu({ chefeVeio: true, chefeVivo: false, jogadorVivo: false })).toBe(false);
});
