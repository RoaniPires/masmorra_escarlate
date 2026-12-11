import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaColetarCoracoes } from "./coletar-coracoes";

function preparar(distancia: number, resta: number) {
  const mundo = criarMundo();
  const vida = { resta, protecao: 0, maximo: 5 };
  const velocidade = { x: 0, z: 0 };
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, coleta: { alcance: 2 }, vida });
  mundo.add({ coracao: true, posicao: { x: distancia, z: 0 }, velocidade });
  sistemaColetarCoracoes(mundo);
  const avisos = [...mundo.with("evento")].map((e) => e.evento.tipo);
  return { vida, velocidade, coracoes: mundo.with("coracao").size, avisos };
}

test("o coração encostado é pego e devolve 1 de vida", () => {
  const { vida, coracoes, avisos } = preparar(0.3, 3);
  expect(coracoes).toBe(0);
  expect(vida.resta).toBe(4);
  expect(avisos).toEqual(["cura"]);
});

test("a vida não passa do máximo", () => {
  const { vida, coracoes } = preparar(0.3, 5);
  expect(coracoes).toBe(0);
  expect(vida.resta).toBe(5);
});

test("o coração por perto vem na direção do jogador", () => {
  const { velocidade, coracoes } = preparar(1.5, 3);
  expect(coracoes).toBe(1);
  expect(velocidade.x).toBeLessThan(0);
});
