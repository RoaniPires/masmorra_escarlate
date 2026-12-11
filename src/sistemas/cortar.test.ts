import { expect, test } from "vitest";
import { LORDE } from "../calculo/chefe";
import { criarMundo } from "../mundo/mundo";
import { sistemaCortar } from "./cortar";

function preparar(jogador: { x: number; z: number }, protecao = 0) {
  const mundo = criarMundo();
  const vida = { resta: 5, protecao };
  mundo.add({ jogador: { rapidez: 6 }, posicao: jogador, vida });
  mundo.add({ corte: { angulo: 0, falta: 0.2, eco: false }, posicao: { x: 0, z: 0 } });
  const passar = (dt: number) => sistemaCortar(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0.5 });
  return { mundo, vida, passar };
}

test("antes de descer, o corte não fere", () => {
  const { vida, passar } = preparar({ x: 2, z: 0 });
  passar(0.1);
  expect(vida.resta).toBe(5);
});

test("quem está no leque, quando o corte desce, perde vida, e o corte some", () => {
  const { mundo, vida, passar } = preparar({ x: 2, z: 0.5 });
  passar(0.3);
  expect(vida.resta).toBe(4);
  expect(mundo.with("corte").size).toBe(0);
  expect([...mundo.with("evento")].map((e) => e.evento.tipo)).toContain("corte");
});

test("fora do leque ou longe demais, nada", () => {
  for (const lugar of [{ x: -2, z: 0 }, { x: 0, z: 2.5 }, { x: LORDE.corte.alcance + 0.5, z: 0 }]) {
    const { vida, passar } = preparar(lugar);
    passar(0.3);
    expect(vida.resta).toBe(5);
  }
});

test("protegido, não perde vida", () => {
  const { vida, passar } = preparar({ x: 2, z: 0 }, 1);
  passar(0.3);
  expect(vida.resta).toBe(5);
});
