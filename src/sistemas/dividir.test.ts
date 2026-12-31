import { expect, test } from "vitest";
import { AGUA_VIVA, tamanhoDaViva } from "../calculo/inimigos";
import { createWorld } from "../mundo/world";
import { sistemaDividir } from "./dividir";

const quadro = (dt: number) => ({ dt, input: { x: 0, z: 0 }, random: () => 0.5 });

function dividindo(resta: number) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  world.add({ position: { x: 4, z: 0 }, radius: 0.8, jellyfish: { size: 0, strength: 9 }, mitosis: { remaining: resta } });
  return world;
}

test("enquanto a mitose não termina, continua uma só", () => {
  const world = dividindo(AGUA_VIVA.mitose);
  sistemaDividir(world, quadro(0.1));
  expect(world.with("jellyfish").size).toBe(1);
});

test("quando a mitose termina, vira duas do tamanho seguinte, uma de cada lado", () => {
  const world = dividindo(0.05);
  sistemaDividir(world, quadro(0.1));
  const filhas = [...world.with("jellyfish", "position", "chase")];
  expect(filhas).toHaveLength(2);
  expect(world.with("mitosis").size).toBe(0);
  for (const { jellyfish, position } of filhas) {
    expect(jellyfish.size).toBe(1);
    expect(Math.hypot(position.x - 4, position.z)).toBeCloseTo(AGUA_VIVA.afasta * tamanhoDaViva(0).escala);
  }
  const [a, b] = filhas;
  expect(((a?.position.x ?? 0) + (b?.position.x ?? 0)) / 2).toBeCloseTo(4);
  expect(((a?.position.z ?? 0) + (b?.position.z ?? 0)) / 2).toBeCloseTo(0);
});
