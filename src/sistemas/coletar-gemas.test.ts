import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaColetarGemas } from "./coletar-gemas";

function preparar(distancia: number) {
  const mundo = criarMundo();
  const experiencia = { nivel: 1, pontos: 0, meta: 4 };
  const velocidade = { x: 0, z: 0 };
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, coleta: { alcance: 2 }, experiencia });
  mundo.add({ gema: true, posicao: { x: distancia, z: 0 }, velocidade });
  sistemaColetarGemas(mundo);
  return { experiencia, velocidade, gemas: mundo.with("gema").size };
}

test("a gema encostada é coletada e vira experiência", () => {
  const { experiencia, gemas } = preparar(0.3);
  expect(gemas).toBe(0);
  expect(experiencia.pontos).toBe(1);
});

test("a gema por perto vem na direção do jogador", () => {
  const { velocidade, gemas } = preparar(1.5);
  expect(gemas).toBe(1);
  expect(velocidade.x).toBeLessThan(0);
});

test("a gema longe fica parada", () => {
  const { velocidade, experiencia } = preparar(3);
  expect(velocidade.x).toBe(0);
  expect(experiencia.pontos).toBe(0);
});

test("avisa quando coleta", () => {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 0, z: 0 }, coleta: { alcance: 2 }, experiencia: { nivel: 1, pontos: 0, meta: 4 } });
  mundo.add({ gema: true, posicao: { x: 0, z: 0 }, velocidade: { x: 0, z: 0 } });
  sistemaColetarGemas(mundo);
  expect([...mundo.with("evento")].map((e) => e.evento.tipo)).toEqual(["gema"]);
});

test("a gema puxada pelo Ímã vem de qualquer distância", () => {
  const mundo = criarMundo();
  const velocidade = { x: 0, z: 0 };
  mundo.add({ posicao: { x: 0, z: 0 }, coleta: { alcance: 2 }, experiencia: { nivel: 1, pontos: 0, meta: 4 } });
  mundo.add({ gema: true, puxada: true, posicao: { x: 40, z: 0 }, velocidade });
  sistemaColetarGemas(mundo);
  expect(velocidade.x).toBeLessThan(0);
});
