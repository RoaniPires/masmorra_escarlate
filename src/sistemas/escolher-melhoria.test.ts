import { expect, test } from "vitest";
import type { Weapon, Upgrade } from "../componentes/components";
import { PULSO } from "../calculo/pulso";
import { createWorld } from "../mundo/world";
import { sistemaEscolherMelhoria } from "./escolher-melhoria";

function escolher(escolha: Upgrade | undefined, opcoes: Upgrade[] = ["fireRate", "speed", "health", "shots", "magnet"]) {
  const world = createWorld();
  const player = { speed: 6 };
  const arma: Weapon = { timeLeft: 0, interval: 0.4, shots: 1 };
  const vida = { remaining: 2, immunity: 0, max: 5 };
  const coleta = { range: 2 };
  world.add({ player, weapon: arma, health: vida, pickup: coleta, choice: { options: opcoes } });
  world.add({ gem: true, position: { x: 40, z: 0 }, velocity: { x: 0, z: 0 } });
  sistemaEscolherMelhoria(world, { dt: 0, input: { x: 0, z: 0 }, choice: escolha, random: () => 0 });
  return { world, player, weapon: arma, health: vida, pickup: coleta, pendente: world.with("choice").size === 1 };
}

test("cadência: atira mais rápido", () => expect(escolher("fireRate").weapon.interval).toBeLessThan(0.4));
test("rapidez: anda mais rápido", () => expect(escolher("speed").player.speed).toBeGreaterThan(6));
test("vida: ganha um coração e cura todos os outros", () => expect(escolher("health").health.remaining).toBe(6));
test("vida: o máximo de corações sobe de vez", () => expect(escolher("health").health.max).toBe(6));
test("tiros: um tiro a mais de cada vez", () => expect(escolher("shots").weapon.shots).toBe(2));
test("ímã: puxa gemas de mais longe", () => expect(escolher("magnet").pickup.range).toBeGreaterThan(2));
test("adaga mental: a arma passa a atirar adagas", () => expect(escolher("dagger", ["dagger", "health", "magnet"]).weapon.dagger).toBe(true));

test("pulso glacial: a arma para de atirar e solta a nevasca", () => expect(escolher("pulse", ["pulse", "health", "magnet"]).weapon.pulse).toBe(true));

test("nevasca maior: o raio da nevasca cresce 15%", () => {
  expect(escolher("area", ["area", "health", "magnet"]).weapon.pulseRadius).toBeCloseTo(PULSO.raio * 1.15);
});
test("frio cortante: congela 15% mais rápido", () => {
  expect(escolher("cold", ["cold", "health", "magnet"]).weapon.timeToFreeze).toBeCloseTo(PULSO.ateCongelar * 0.85);
});
test("as melhorias da nevasca se somam", () => {
  const world = createWorld();
  const arma: Weapon = { timeLeft: 0, interval: 0.4, shots: 1, pulse: true };
  const player = world.add({ player: { speed: 6 }, weapon: arma, health: { remaining: 2, immunity: 0 }, pickup: { range: 2 } });
  for (let i = 0; i < 2; i++) {
    world.addComponent(player, "choice", { options: ["area", "health", "magnet"] });
    sistemaEscolherMelhoria(world, { dt: 0, input: { x: 0, z: 0 }, choice: "area", random: () => 0 });
  }
  expect(arma.pulseRadius).toBeCloseTo(PULSO.raio * 1.15 * 1.15);
});

test("escolher libera o jogo", () => expect(escolher("health").pendente).toBe(false));

test("sem escolher, continua esperando", () => expect(escolher(undefined).pendente).toBe(true));

test("não vale escolher o que não foi oferecido", () => {
  const { pendente, health } = escolher("health", ["shots", "magnet", "speed"]);
  expect(pendente).toBe(true);
  expect(health.remaining).toBe(2);
});

test("ímã: puxa na hora todas as gemas do chão", () => {
  expect(escolher("magnet").world.with("gem", "pulled").size).toBe(1);
  expect(escolher("health").world.with("gem", "pulled").size).toBe(0);
});
test("ricochete: cada tiro salta mais uma vez", () => expect(escolher("bounce", ["bounce", "health", "magnet"]).weapon.bounces).toBe(1));
test("golpe forte: cada ataque fere metade a mais", () => expect(escolher("power", ["power", "health", "magnet"]).weapon.damage).toBe(1.5));
