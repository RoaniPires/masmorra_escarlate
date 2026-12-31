import { expect, test } from "vitest";
import { AGUA_VIVA, tamanhoDaViva } from "../calculo/inimigos";
import { createWorld } from "../mundo/world";
import { sistemaEnvenenar } from "./envenenar";

const { golpe, demora } = AGUA_VIVA.veneno;

function preparar(vivas: { x: number; size?: number; mitosis?: boolean }[]) {
  const world = createWorld();
  const vida = { remaining: 5, immunity: 0, max: 5 };
  const veneno = { time: 0, away: 0, stage: 0 };
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, health: vida, poison: veneno });
  for (const { x, size = 0, mitosis } of vivas) {
    const viva = world.add({ chase: 2, radius: 0.8, position: { x, z: 0 }, jellyfish: { size, strength: 9 } });
    if (mitosis) {
      world.removeComponent(viva, "chase");
      world.addComponent(viva, "mitosis", { remaining: 1 });
    }
  }
  const passar = (segundos: number) => {
    for (let t = 0; t < segundos - 1e-9; t += 0.1) sistemaEnvenenar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  };
  return { world, health: vida, poison: veneno, passar };
}

test("perto da água-viva, o veneno tira um coração depois de alguns segundos", () => {
  const { health, passar } = preparar([{ x: AGUA_VIVA.alcance - 0.1 }]);
  passar(golpe - 0.2);
  expect(health.remaining).toBe(5);
  passar(0.3);
  expect(health.remaining).toBe(4);
});

test("longe do alcance, nada acontece", () => {
  const { health, poison, passar } = preparar([{ x: AGUA_VIVA.alcance + 0.3 }]);
  passar(golpe + 1);
  expect(health.remaining).toBe(5);
  expect(poison.time).toBe(0);
});

test("várias águas-vivas perto não somam o veneno", () => {
  const { health, passar } = preparar([{ x: 1 }, { x: -1 }, { x: 1.5 }]);
  passar(golpe + 0.2);
  expect(health.remaining).toBe(4);
});

test("a menor alcança menos", () => {
  const { health, passar } = preparar([{ x: AGUA_VIVA.alcance * tamanhoDaViva(2).escala + 0.2, size: 2 }]);
  passar(golpe + 0.2);
  expect(health.remaining).toBe(5);
});

test("a que está se dividindo não envenena", () => {
  const { health, passar } = preparar([{ x: 1, mitosis: true }]);
  passar(golpe + 0.2);
  expect(health.remaining).toBe(5);
});

test("sair por pouco tempo guarda o veneno; sair por mais que a demora, passa", () => {
  const { world, poison, passar } = preparar([{ x: 1 }]);
  passar(1.5);
  const viva = world.with("jellyfish", "position").first;
  if (viva) viva.position.x = 10;
  passar(demora / 2);
  expect(poison.time).toBeCloseTo(1.5);
  passar(demora);
  expect(poison.time).toBe(0);
});

test("o veneno que acaba com a vida tira o jogador do jogo", () => {
  const { world, health, passar } = preparar([{ x: 1 }]);
  health.remaining = 1;
  passar(golpe + 0.2);
  expect(world.with("player").size).toBe(0);
});

test("o coração avisa o veneno: pisca, depois fica pela metade, e volta ao normal ao perder", () => {
  const { poison, passar } = preparar([{ x: 1 }]);
  passar(AGUA_VIVA.veneno.pisca - 0.2);
  expect(poison.stage).toBe(0);
  passar(0.3);
  expect(poison.stage).toBe(1);
  passar(AGUA_VIVA.veneno.meio - AGUA_VIVA.veneno.pisca);
  expect(poison.stage).toBe(2);
  passar(golpe - AGUA_VIVA.veneno.meio);
  expect(poison.stage).toBe(0);
});
