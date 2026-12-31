import { expect, test } from "vitest";
import { DISTANCIA_DO_CHEFE, ENTRADA_DO_CHEFE } from "../calculo/arena";
import { createWorld } from "../mundo/world";
import { sistemaChamarChefe } from "./chamar-chefe";

function preparar(segundos: number, player = { x: 5, z: 0 }) {
  const world = createWorld();
  const relogio = { seconds: segundos, bosses: 0, defeated: 0, nextBossAt: 120 };
  world.add({ clock: relogio });
  world.add({ player: { speed: 6 }, position: player });
  const passar = (dt: number) => sistemaChamarChefe(world, { dt, input: { x: 0, z: 0 }, random: () => 0 });
  return { world, clock: relogio, passar, bosses: world.with("boss", "position", "health") };
}

test("o relógio conta o tempo de partida", () => {
  const { clock, passar, bosses } = preparar(0);
  passar(0.5);
  expect(clock.seconds).toBe(0.5);
  expect(bosses.size).toBe(0);
});

test("aos 2 minutos vem um chefe só, com aviso", () => {
  const { world, passar, bosses } = preparar(119.9);
  passar(0.2);
  passar(0.2);
  expect(bosses.size).toBe(1);
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["boss"]);
});

test("o chefe entra do lado oposto ao do jogador", () => {
  const direita = preparar(120, { x: 5, z: 0 });
  direita.passar(0.1);
  expect(direita.bosses.first?.position.x).toBeLessThan(0);
  const esquerda = preparar(120, { x: -5, z: 0 });
  esquerda.passar(0.1);
  expect(esquerda.bosses.first?.position.x).toBeGreaterThan(0);
});

test.each([{ x: 20, z: -15 }, { x: -18, z: 19 }, { x: 0, z: 0 }])("o chefe sai do chão perto do jogador, longe da parede (%o)", (player) => {
  const { passar, bosses } = preparar(120, player);
  passar(0.1);
  const { x, z } = bosses.first?.position ?? { x: 99, z: 99 };
  expect(Math.hypot(x - player.x, z - player.z)).toBeLessThanOrEqual(DISTANCIA_DO_CHEFE);
  expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(ENTRADA_DO_CHEFE);
});

test("o chefe entra chegando, com o jogo parado", () => {
  const { world, passar } = preparar(120);
  passar(0.1);
  expect(world.with("boss", "arriving").size).toBe(1);
});

test("com um chefe vivo, não vem outro", () => {
  const { world, clock, passar, bosses } = preparar(400);
  clock.nextBossAt = 240;
  world.add({ boss: { total: 10 }, position: { x: 0, z: 0 }, health: { remaining: 10, immunity: 0 } });
  passar(0.1);
  expect(bosses.size).toBe(1);
});

test("chamado o chefe, o próximo só é marcado quando ele cair", () => {
  const { world, clock, passar, bosses } = preparar(120);
  passar(0.1);
  for (const chefe of [...bosses]) world.remove(chefe);
  passar(1000);
  expect(clock.bosses).toBe(1);
  expect(bosses.size).toBe(0);
});

test("o chefe que volta é mais forte", () => {
  const primeiro = preparar(120);
  primeiro.passar(0.1);
  const terceiro = preparar(120);
  terceiro.clock.bosses = 2;
  terceiro.passar(0.1);
  expect(terceiro.bosses.first?.boss.total ?? 0).toBeGreaterThan(primeiro.bosses.first?.boss.total ?? 0);
  expect(terceiro.clock.bosses).toBe(3);
});

test("o segundo chefe é o Lorde do Instante; o terceiro, o Guardião de novo", () => {
  const segundo = preparar(120);
  segundo.clock.bosses = 1;
  segundo.passar(0.1);
  expect(segundo.world.with("lord").size).toBe(1);
  const terceiro = preparar(120);
  terceiro.clock.bosses = 2;
  terceiro.passar(0.1);
  expect(terceiro.world.with("lord").size).toBe(0);
  expect(terceiro.world.with("spit").size).toBe(1);
});
