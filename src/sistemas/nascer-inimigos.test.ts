import { expect, test } from "vitest";
import { LIMITE, NASCE_LONGE, NASCE_PERTO } from "../calculo/arena";
import { CORACAO } from "../calculo/chefe";
import { AGUA_VIVA, CORREDOR_NO_DUELO, ESCARAVELHO, SEMEADOR } from "../calculo/inimigos";
import { createWorld } from "../mundo/world";
import { sistemaNascerInimigos } from "./nascer-inimigos";

function preparar(falta: number, player = { x: 0, z: 0 }) {
  const world = createWorld();
  const ninho = { timeLeft: falta, interval: 1, spawned: 0 };
  world.add({ spawner: ninho });
  world.add({ player: { speed: 6 }, position: player });
  const passar = (dt: number, sorteio = 0.5) =>
    sistemaNascerInimigos(world, { dt, input: { x: 0, z: 0 }, random: () => sorteio });
  return { spawner: ninho, passar, inimigos: world.with("chase", "position") };
}

test("antes da hora ninguém nasce", () => {
  const { passar, inimigos } = preparar(1);
  passar(0.5);
  expect(inimigos.size).toBe(0);
});

test("na hora certa nasce um", () => {
  const { passar, inimigos } = preparar(1);
  passar(0.5);
  passar(0.5);
  expect(inimigos.size).toBe(1);
});

function distancia(inimigos: ReturnType<typeof preparar>["inimigos"], player = { x: 0, z: 0 }) {
  const [inimigo] = inimigos;
  const { x, z } = inimigo?.position ?? player;
  return Math.hypot(x - player.x, z - player.z);
}

test.each([0.3, 0.5, 0.99])("a maioria nasce perto, logo fora da visão (sorteio %d)", (sorteio) => {
  const { passar, inimigos } = preparar(0);
  passar(0.1, sorteio);
  expect(distancia(inimigos)).toBeGreaterThanOrEqual(NASCE_PERTO.de);
  expect(distancia(inimigos)).toBeLessThanOrEqual(NASCE_PERTO.ate);
});

test.each([0, 0.15, 0.29])("alguns nascem longe (sorteio %d)", (sorteio) => {
  const { passar, inimigos } = preparar(0);
  passar(0.1, sorteio);
  expect(distancia(inimigos)).toBeGreaterThanOrEqual(NASCE_LONGE.de);
  expect(distancia(inimigos)).toBeLessThanOrEqual(NASCE_LONGE.ate);
});

test.each([0, 0.3, 0.6, 0.99])("com o jogador num canto, nasce dentro da arena e fora da visão (sorteio %d)", (sorteio) => {
  const canto = { x: LIMITE, z: LIMITE };
  const { passar, inimigos } = preparar(0, canto);
  passar(0.1, sorteio);
  const [inimigo] = inimigos;
  const { x, z } = inimigo?.position ?? canto;
  expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(LIMITE);
  expect(distancia(inimigos, canto)).toBeGreaterThanOrEqual(NASCE_PERTO.de);
});

test("nasce cada vez mais rápido, até um mínimo", () => {
  const { spawner, passar } = preparar(0);
  passar(0.1);
  expect(spawner.interval).toBeLessThan(1);
  for (let i = 0; i < 500; i++) passar(1);
  expect(spawner.interval).toBe(0.15);
});

test("para de nascer com a arena cheia", () => {
  const { passar, inimigos } = preparar(0);
  for (let i = 0; i < 500; i++) passar(1);
  expect(inimigos.size).toBe(120);
});

test("quem nasce depois é mais resistente", () => {
  const { spawner, passar, inimigos } = preparar(0);
  passar(1);
  spawner.spawned = 500;
  passar(1);
  const [primeiro, segundo] = [...inimigos].map((i) => i.health?.remaining ?? 0).sort((a, b) => a - b);
  expect(segundo).toBeGreaterThan(primeiro ?? 0);
});

test("a dificuldade sobe mesmo com a arena cheia", () => {
  const { spawner, passar } = preparar(0);
  for (let i = 0; i < 200; i++) passar(1);
  expect(spawner.spawned).toBe(200);
});

test("com a partida avançada nasce também o bruto", () => {
  const { spawner, passar, inimigos } = preparar(0);
  spawner.spawned = 60;
  passar(1, 0);
  expect(inimigos.first?.appearance).toBe("brute");
});

function duelo() {
  const world = createWorld();
  const ninho = { timeLeft: 0, interval: 1, spawned: 100 };
  world.add({ spawner: ninho });
  world.add({ boss: { total: 10 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  const passar = (dt: number) => sistemaNascerInimigos(world, { dt, input: { x: 0, z: 0 }, random: () => 0.5 });
  return { spawner: ninho, passar, inimigos: world.with("chase", "appearance") };
}

test("com o chefe na arena, só nascem corredores", () => {
  const { passar, inimigos } = duelo();
  for (let i = 0; i < 30; i++) passar(0.1);
  expect(inimigos.size).toBeGreaterThan(0);
  expect([...inimigos].every((i) => i.appearance === "runner")).toBe(true);
});

test("com o chefe na arena, os corredores nascem no ritmo do duelo", () => {
  const { passar, inimigos } = duelo();
  for (let i = 0; i < 60; i++) passar(0.1);
  const esperados = 6 / CORREDOR_NO_DUELO;
  expect(inimigos.size).toBeGreaterThanOrEqual(esperados - 1);
  expect(inimigos.size).toBeLessThanOrEqual(esperados + 1);
});

test("durante o duelo, a dificuldade não sobe", () => {
  const { spawner, passar } = duelo();
  for (let i = 0; i < 60; i++) passar(0.1);
  expect(spawner.interval).toBe(1);
  expect(spawner.spawned).toBe(100);
});

function depoisDoChefe(semeadoresVivos: number) {
  const world = createWorld();
  world.add({ spawner: { timeLeft: 0, interval: 1, spawned: 500 } });
  world.add({ clock: { seconds: 300, bosses: 1, defeated: 1, nextBossAt: 400 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  for (let i = 0; i < semeadoresVivos; i++) world.add({ chase: 5, radius: 0.85, position: { x: 30, z: i }, appearance: "sower" });
  sistemaNascerInimigos(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 1 - SEMEADOR.chance / 2 });
  return [...world.with("chase", "appearance")].filter((i) => i.appearance === "sower").length;
}

test("depois que o chefe cai, nasce semeador", () => {
  expect(depoisDoChefe(0)).toBe(1);
});

test("nunca há mais semeadores vivos que o máximo", () => {
  expect(depoisDoChefe(SEMEADOR.maximo)).toBe(SEMEADOR.maximo);
});

function vivasDepoisDoChefe(grandes: number) {
  const world = createWorld();
  world.add({ spawner: { timeLeft: 0, interval: 1, spawned: 500 } });
  world.add({ clock: { seconds: 300, bosses: 1, defeated: 1, nextBossAt: 400 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  for (let i = 0; i < grandes; i++) world.add({ chase: 2, radius: 0.8, position: { x: 30, z: i }, jellyfish: { size: 0, strength: 9 } });
  sistemaNascerInimigos(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 1 - SEMEADOR.chance - AGUA_VIVA.chance / 2 });
  return world.with("jellyfish").size;
}

test("depois que o chefe cai, nasce água-viva", () => {
  expect(vivasDepoisDoChefe(0)).toBe(1);
});

test("nunca há mais águas-vivas grandes que o máximo", () => {
  expect(vivasDepoisDoChefe(AGUA_VIVA.maximo)).toBe(AGUA_VIVA.maximo);
});

function escaravelhosDepoisDoChefe(vivos: number) {
  const world = createWorld();
  world.add({ spawner: { timeLeft: 0, interval: 1, spawned: 500 } });
  world.add({ clock: { seconds: 300, bosses: 1, defeated: 1, nextBossAt: 400 } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  for (let i = 0; i < vivos; i++) world.add({ chase: 2, radius: 1.1, position: { x: 30, z: i }, scarab: { heading: 0 } });
  sistemaNascerInimigos(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 1 - SEMEADOR.chance - AGUA_VIVA.chance - ESCARAVELHO.chance / 2 });
  return world.with("scarab").size;
}

test("depois que o chefe cai, nasce escaravelho", () => {
  expect(escaravelhosDepoisDoChefe(0)).toBe(1);
});

test("nunca há mais escaravelhos que o máximo", () => {
  expect(escaravelhosDepoisDoChefe(ESCARAVELHO.maximo)).toBe(ESCARAVELHO.maximo);
});

function horda(sorteio: number, dt = 0.05) {
  const world = createWorld();
  world.add({ spawner: { timeLeft: 0, interval: 1, spawned: 500 } });
  world.add({ clock: { seconds: 300, bosses: 2, defeated: 1, nextBossAt: Infinity } });
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  world.add({ boss: { total: 40 }, stormHeart: { remaining: 20, total: 100, lap: 1 } });
  for (let t = 0; t < 5; t += dt) sistemaNascerInimigos(world, { dt, input: { x: 0, z: 0 }, random: () => sorteio });
  return [...world.with("chase", "appearance")].map((i) => i.appearance);
}

test.each([0.02, 0.05, 0.5])("enquanto o Coração da Tormenta bate, nasce uma horda, mesmo com quadros lentos (%d s)", (dt) => {
  expect(horda(0.5, dt).length).toBeGreaterThanOrEqual(5 / CORACAO.horda.fraco - 2);
  expect(horda(0.5, dt).length).toBeGreaterThan(4 * (5 / CORREDOR_NO_DUELO));
});

test("a horda não traz semeador nem escaravelho", () => {
  expect(new Set(horda(1 - SEMEADOR.chance / 2))).toEqual(new Set(["common"]));
  expect(new Set(horda(1 - SEMEADOR.chance - AGUA_VIVA.chance - ESCARAVELHO.chance / 2))).toEqual(new Set(["common"]));
});
