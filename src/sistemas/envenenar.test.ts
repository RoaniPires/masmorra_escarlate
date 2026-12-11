import { expect, test } from "vitest";
import { AGUA_VIVA, tamanhoDaViva } from "../calculo/inimigos";
import { criarMundo } from "../mundo/mundo";
import { sistemaEnvenenar } from "./envenenar";

const { golpe, demora } = AGUA_VIVA.veneno;

function preparar(vivas: { x: number; tamanho?: number; mitose?: boolean }[]) {
  const mundo = criarMundo();
  const vida = { resta: 5, protecao: 0, maximo: 5 };
  const veneno = { tempo: 0, fora: 0, estagio: 0 };
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, vida, veneno });
  for (const { x, tamanho = 0, mitose } of vivas) {
    const viva = mundo.add({ persegue: 2, raio: 0.8, posicao: { x, z: 0 }, aguaViva: { tamanho, forca: 9 } });
    if (mitose) {
      mundo.removeComponent(viva, "persegue");
      mundo.addComponent(viva, "mitose", { resta: 1 });
    }
  }
  const passar = (segundos: number) => {
    for (let t = 0; t < segundos - 1e-9; t += 0.1) sistemaEnvenenar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  };
  return { mundo, vida, veneno, passar };
}

test("perto da água-viva, o veneno tira um coração depois de alguns segundos", () => {
  const { vida, passar } = preparar([{ x: AGUA_VIVA.alcance - 0.1 }]);
  passar(golpe - 0.2);
  expect(vida.resta).toBe(5);
  passar(0.3);
  expect(vida.resta).toBe(4);
});

test("longe do alcance, nada acontece", () => {
  const { vida, veneno, passar } = preparar([{ x: AGUA_VIVA.alcance + 0.3 }]);
  passar(golpe + 1);
  expect(vida.resta).toBe(5);
  expect(veneno.tempo).toBe(0);
});

test("várias águas-vivas perto não somam o veneno", () => {
  const { vida, passar } = preparar([{ x: 1 }, { x: -1 }, { x: 1.5 }]);
  passar(golpe + 0.2);
  expect(vida.resta).toBe(4);
});

test("a menor alcança menos", () => {
  const { vida, passar } = preparar([{ x: AGUA_VIVA.alcance * tamanhoDaViva(2).escala + 0.2, tamanho: 2 }]);
  passar(golpe + 0.2);
  expect(vida.resta).toBe(5);
});

test("a que está se dividindo não envenena", () => {
  const { vida, passar } = preparar([{ x: 1, mitose: true }]);
  passar(golpe + 0.2);
  expect(vida.resta).toBe(5);
});

test("sair por pouco tempo guarda o veneno; sair por mais que a demora, passa", () => {
  const { mundo, veneno, passar } = preparar([{ x: 1 }]);
  passar(1.5);
  const viva = mundo.with("aguaViva", "posicao").first;
  if (viva) viva.posicao.x = 10;
  passar(demora / 2);
  expect(veneno.tempo).toBeCloseTo(1.5);
  passar(demora);
  expect(veneno.tempo).toBe(0);
});

test("o veneno que acaba com a vida tira o jogador do jogo", () => {
  const { mundo, vida, passar } = preparar([{ x: 1 }]);
  vida.resta = 1;
  passar(golpe + 0.2);
  expect(mundo.with("jogador").size).toBe(0);
});

test("o coração avisa o veneno: pisca, depois fica pela metade, e volta ao normal ao perder", () => {
  const { veneno, passar } = preparar([{ x: 1 }]);
  passar(AGUA_VIVA.veneno.pisca - 0.2);
  expect(veneno.estagio).toBe(0);
  passar(0.3);
  expect(veneno.estagio).toBe(1);
  passar(AGUA_VIVA.veneno.meio - AGUA_VIVA.veneno.pisca);
  expect(veneno.estagio).toBe(2);
  passar(golpe - AGUA_VIVA.veneno.meio);
  expect(veneno.estagio).toBe(0);
});
