import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaGuiarTiros } from "./guiar-tiros";

const quadro = (dt: number) => ({ dt, input: { x: 0, z: 0 }, random: () => 0 });

function preparar() {
  const world = createWorld();
  const inimigo = world.add({ chase: 2, radius: 0.4, position: { x: 6, z: 0 } });
  // Sai de lado, a 90° do alvo.
  const tiro = world.add({ shot: true, position: { x: 0, z: 0 }, velocity: { x: 0, z: -16 }, homing: { target: inimigo, age: 0 } });
  return { world, inimigo, shot: tiro };
}

function voar(world: ReturnType<typeof createWorld>, tiro: { position: { x: number; z: number }; velocity: { x: number; z: number } }, segundos: number) {
  for (let t = 0; t < segundos; t += 1 / 60) {
    sistemaGuiarTiros(world, quadro(1 / 60));
    tiro.position.x += tiro.velocity.x / 60;
    tiro.position.z += tiro.velocity.z / 60;
  }
}

test("o tiro guiado vira na direção do alvo sem mudar a rapidez", () => {
  const { world, shot } = preparar();
  sistemaGuiarTiros(world, quadro(0.05));
  expect(shot.velocity.x).toBeGreaterThan(0);
  expect(Math.hypot(shot.velocity.x, shot.velocity.z)).toBeCloseTo(16);
});

test("faz a curva aos poucos, e não de uma vez", () => {
  const { world, shot } = preparar();
  sistemaGuiarTiros(world, quadro(1 / 60));
  expect(shot.velocity.z).toBeLessThan(-10);
});

test("chega no alvo mesmo saindo de lado, e mesmo com ele andando", () => {
  const { world, inimigo, shot } = preparar();
  let menor = Infinity;
  for (let t = 0; t < 1.5; t += 1 / 60) {
    inimigo.position.z += 2 / 60;
    voar(world, shot, 1 / 60);
    menor = Math.min(menor, Math.hypot(inimigo.position.x - shot.position.x, inimigo.position.z - shot.position.z));
  }
  expect(menor).toBeLessThan(0.5);
});

test("se o alvo some, o tiro segue reto", () => {
  const { world, inimigo, shot } = preparar();
  world.remove(inimigo);
  sistemaGuiarTiros(world, quadro(0.05));
  expect(shot.velocity).toEqual({ x: 0, z: -16 });
  expect(shot.homing).toBeUndefined();
});

test("se o alvo deixa de ser alvo (a água-viva se dividindo), o tiro segue reto", () => {
  const { world, inimigo, shot } = preparar();
  world.removeComponent(inimigo, "chase");
  sistemaGuiarTiros(world, quadro(0.05));
  expect(shot.velocity).toEqual({ x: 0, z: -16 });
});

test("o tiro devolvido pela pá não é mais guiado", () => {
  const { world, shot } = preparar();
  world.addComponent(shot, "reflected", true);
  sistemaGuiarTiros(world, quadro(0.05));
  expect(shot.velocity).toEqual({ x: 0, z: -16 });
});

test("persegue também o alvo parado, como o Coração da Tormenta", () => {
  const { world, inimigo, shot } = preparar();
  inimigo.chase = 0;
  sistemaGuiarTiros(world, quadro(0.05));
  expect(shot.homing).toBeDefined();
  expect(shot.velocity.x).toBeGreaterThan(0);
});
