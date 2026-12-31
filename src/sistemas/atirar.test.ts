import { expect, test } from "vitest";
import type { Weapon } from "../componentes/components";
import { createWorld } from "../mundo/world";
import { sistemaAtirar } from "./atirar";

function preparar(...inimigos: { x: number; z: number }[]) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 1 } });
  for (const posicao of inimigos) world.add({ chase: 2, radius: 0.4, position: posicao });
  const passar = (dt: number) =>
    sistemaAtirar(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { passar, shots: world.with("shot", "position", "velocity") };
}

test("atira no inimigo mais próximo", () => {
  const { passar, shots } = preparar({ x: 6, z: 0 }, { x: 0, z: -3 });
  passar(0.1);
  expect(shots.size).toBe(1);
  expect(shots.first?.velocity.x).toBeCloseTo(0);
  expect(shots.first?.velocity.z).toBeLessThan(0);
});

test("o tiro sai de onde o atirador está", () => {
  const { passar, shots } = preparar({ x: 3, z: 0 });
  passar(0.1);
  expect(shots.first?.position).toEqual({ x: 0, z: 0 });
});

test("espera entre um tiro e outro", () => {
  const { passar, shots } = preparar({ x: 3, z: 0 });
  passar(0.1);
  passar(0.5);
  expect(shots.size).toBe(1);
  passar(0.5);
  expect(shots.size).toBe(2);
});

test("não atira em quem está longe", () => {
  const { passar, shots } = preparar({ x: 11, z: 0 });
  passar(0.1);
  expect(shots.size).toBe(0);
});

test("sem inimigo, guarda o tiro para quando aparecer um", () => {
  const { passar, shots } = preparar();
  passar(5);
  expect(shots.size).toBe(0);
});

test("com três tiros, sai um leque simétrico com o do meio no alvo", () => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 3 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });

  const [a, b, c] = [...world.with("shot", "velocity")].map((t) => t.velocity).sort((m, n) => m.z - n.z);
  expect(b?.z).toBeCloseTo(0);
  expect(b?.x).toBeGreaterThan(0);
  expect(a?.z).toBeLessThan(0);
  expect(a?.z).toBeCloseTo(-(c?.z ?? 0));
});

test("cada disparo avisa uma vez só, mesmo em leque", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 3 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["shot"]);
});

test("com a Adaga Mental, sai uma adaga a 10 casas por segundo no lugar da estrela", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 1, dagger: true } });
  world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const adaga = world.with("shot", "velocity").first;
  expect(adaga?.dagger).toBe(true);
  expect(adaga?.appearance).toBe("dagger");
  expect(adaga?.velocity.x).toBeCloseTo(10);
  expect(adaga?.velocity.z).toBeCloseTo(0);
});

function direcoes(world: ReturnType<typeof createWorld>) {
  return [...world.with("shot", "velocity")].map((t) => Math.atan2(t.velocity.z, t.velocity.x));
}

test("com mais tiros, cada um vai num inimigo diferente, dos mais próximos para os mais longe", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 2 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 8 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 3, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: -5 } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const angulos = direcoes(world).sort((a, b) => a - b);
  expect(angulos[0]).toBeCloseTo(-Math.PI / 2);
  expect(angulos[1]).toBeCloseTo(0);
});

test("com mais tiros que inimigos, todos levam um e os que sobram recomeçam pelo mais próximo", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 3 } });
  const perto = world.add({ chase: 2, radius: 0.4, position: { x: 3, z: 0 } });
  const longe = world.add({ chase: 2, radius: 0.4, position: { x: 0, z: -5 } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const alvos = [...world.with("shot", "homing")].map((t) => t.homing.target);
  expect(alvos.filter((a) => a === longe)).toHaveLength(1);
  expect(alvos.filter((a) => a === perto)).toHaveLength(2);
});

test("os tiros extras ignoram quem está fora do alcance", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 2 } });
  const perto = world.add({ chase: 2, radius: 0.4, position: { x: 3, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: -12 } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect([...world.with("shot", "homing")].map((t) => t.homing.target)).toEqual([perto, perto]);
});

test("cada tiro sai guiado para o seu inimigo", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 2 } });
  const perto = world.add({ chase: 2, radius: 0.4, position: { x: 3, z: 0 } });
  const longe = world.add({ chase: 2, radius: 0.4, position: { x: 0, z: -5 } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect([...world.with("shot", "homing")].map((t) => t.homing.target)).toEqual([perto, longe]);
});

test("os tiros no mesmo inimigo saem bem abertos, para fazer a curva até ele", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 3 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const angulos = [...world.with("shot", "velocity")].map((t) => Math.atan2(t.velocity.z, t.velocity.x)).sort((a, b) => a - b);
  expect(angulos[2] ?? 0).toBeGreaterThan(0.6);
  expect(angulos[0] ?? 0).toBeLessThan(-0.6);
});

test("com o Pulso Glacial, a arcanista não atira", () => {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 1, pulse: true } });
  world.add({ chase: 2, position: { x: 3, z: 0 } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  expect(world.with("shot").size).toBe(0);
});

function atirarCom(arma: Partial<Weapon>) {
  const world = createWorld();
  world.add({ position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: 1, ...arma } });
  world.add({ chase: 2, radius: 0.4, position: { x: 5, z: 0 } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  return world.with("shot").first;
}

test("a estrela comum não ricocheteia", () => expect(atirarCom({})?.bounce).toBeUndefined());
test("com Ricochete, o tiro leva os saltos da arma", () => expect(atirarCom({ bounces: 2 })?.bounce?.remaining).toBe(2));
test("a adaga já ricocheteia uma vez, e o Ricochete soma", () => {
  expect(atirarCom({ dagger: true })?.bounce?.remaining).toBe(1);
  expect(atirarCom({ dagger: true, bounces: 2 })?.bounce?.remaining).toBe(3);
});
test("com Golpe forte, o tiro leva o dano da arma", () => expect(atirarCom({ damage: 1.5 })?.damage).toBe(1.5));

/** Os ângulos entre os lugares vizinhos de onde os tiros nascem, em volta da arcanista, do menor para o maior. */
function vaosDaSaida(tiros: number, inimigos: { x: number; z: number }[]) {
  const world = createWorld();
  world.add({ position: { x: 2, z: 1 }, weapon: { timeLeft: 0, interval: 1, shots: tiros } });
  for (const { x, z } of inimigos) world.add({ chase: 2, radius: 0.4, position: { x: 2 + x, z: 1 + z } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const saidas = [...world.with("shot", "position")].map(({ position }) => ({ x: position.x - 2, z: position.z - 1 }));
  const angulos = saidas.map(({ x, z }) => Math.atan2(z, x)).sort((a, b) => a - b);
  const vaos = angulos.map((a, i) => (angulos[i + 1] ?? (angulos[0] ?? 0) + Math.PI * 2) - a).sort((a, b) => a - b);
  return { saidas, vaos };
}

test("vários tiros nascem numa roda em volta da arcanista, e não no mesmo ponto", () => {
  const { saidas } = vaosDaSaida(4, [{ x: 6, z: 0 }]);
  for (const { x, z } of saidas) expect(Math.hypot(x, z)).toBeCloseTo(0.9);
});

test("mesmo com os inimigos todos do mesmo lado, nenhum tiro nasce em cima de outro", () => {
  const { vaos } = vaosDaSaida(6, [{ x: 6, z: 0 }, { x: 6, z: 0.2 }, { x: 6, z: -0.2 }, { x: 7, z: 0.1 }, { x: 7, z: -0.1 }, { x: 8, z: 0 }]);
  expect(vaos[0]).toBeGreaterThan(0.35);
});

test("com tiros demais, eles dividem a roda por igual", () => {
  const { vaos } = vaosDaSaida(20, [{ x: 6, z: 0 }]);
  expect(vaos[0]).toBeGreaterThan(((Math.PI * 2) / 20) * 0.8);
});

test("num inimigo só, os tiros saem para o lado dele, nunca para trás", () => {
  const { saidas } = vaosDaSaida(7, [{ x: 6, z: 0 }]);
  for (const { x } of saidas) expect(x).toBeGreaterThan(0);
});

test("com o inimigo colado, os tiros nascem antes dele", () => {
  const { saidas } = vaosDaSaida(3, [{ x: 1, z: 0 }]);
  for (const { x, z } of saidas) expect(Math.hypot(x, z)).toBeLessThanOrEqual(0.5 + 1e-9);
});

test.each([[1, 1], [2, 1], [5, 3]])("com o Coração da Tormenta ao alcance, metade dos tiros vai nele, mesmo com a horda mais perto (%d tiros)", (quantos, nele) => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, weapon: { timeLeft: 0, interval: 1, shots: quantos } });
  for (let i = 0; i < 6; i++) world.add({ chase: 2, radius: 0.4, position: { x: -2, z: i - 3 } });
  const coracao = world.add({ chase: 0, radius: 1, position: { x: 7, z: 0 }, boss: { total: 40 }, stormHeart: { remaining: 5, total: 100, lap: 0 } });
  sistemaAtirar(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0 });
  const alvos = [...world.with("homing")].map((t) => t.homing.target);
  expect(alvos).toHaveLength(quantos);
  expect(alvos.filter((a) => a === coracao)).toHaveLength(nele);
});
