import { expect, test } from "vitest";
import { AGUA_VIVA, tamanhoDaViva } from "../calculo/inimigos";
import { criarMundo } from "../mundo/mundo";
import { sistemaDividir } from "./dividir";

const quadro = (dt: number) => ({ dt, entrada: { x: 0, z: 0 }, sortear: () => 0.5 });

function dividindo(resta: number) {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  mundo.add({ posicao: { x: 4, z: 0 }, raio: 0.8, aguaViva: { tamanho: 0, forca: 9 }, mitose: { resta } });
  return mundo;
}

test("enquanto a mitose não termina, continua uma só", () => {
  const mundo = dividindo(AGUA_VIVA.mitose);
  sistemaDividir(mundo, quadro(0.1));
  expect(mundo.with("aguaViva").size).toBe(1);
});

test("quando a mitose termina, vira duas do tamanho seguinte, uma de cada lado", () => {
  const mundo = dividindo(0.05);
  sistemaDividir(mundo, quadro(0.1));
  const filhas = [...mundo.with("aguaViva", "posicao", "persegue")];
  expect(filhas).toHaveLength(2);
  expect(mundo.with("mitose").size).toBe(0);
  for (const { aguaViva, posicao } of filhas) {
    expect(aguaViva.tamanho).toBe(1);
    expect(Math.hypot(posicao.x - 4, posicao.z)).toBeCloseTo(AGUA_VIVA.afasta * tamanhoDaViva(0).escala);
  }
  const [a, b] = filhas;
  expect(((a?.posicao.x ?? 0) + (b?.posicao.x ?? 0)) / 2).toBeCloseTo(4);
  expect(((a?.posicao.z ?? 0) + (b?.posicao.z ?? 0)) / 2).toBeCloseTo(0);
});
