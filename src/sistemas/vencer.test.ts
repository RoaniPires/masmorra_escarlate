import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaVencer } from "./vencer";

interface Situacao { spawned: number; chefeVivo: boolean; jogadorVivo: boolean }

function preparar({ spawned, chefeVivo, jogadorVivo }: Situacao) {
  const world = createWorld();
  const relogio = { seconds: 130, bosses: spawned, defeated: 0, nextBossAt: Infinity };
  world.add({ clock: relogio });
  if (chefeVivo) world.add({ boss: { total: 10 } });
  if (jogadorVivo) world.add({ player: { speed: 6 }, position: { x: 0, z: 0 } });
  const passar = () => sistemaVencer(world);
  const avisos = () => [...world.with("event")].map((e) => e.event.kind);
  return { clock: relogio, passar, avisos };
}

test("matar o chefe conta a vitória e avisa", () => {
  const { clock, passar, avisos } = preparar({ spawned: 1, chefeVivo: false, jogadorVivo: true });
  passar();
  expect(clock.defeated).toBe(1);
  expect(avisos()).toEqual(["victory"]);
});

test("a partida segue, e o próximo chefe vem 2 minutos depois", () => {
  const { clock, passar } = preparar({ spawned: 1, chefeVivo: false, jogadorVivo: true });
  passar();
  expect(clock.nextBossAt).toBe(250);
});

test("cada chefe conta uma vez só", () => {
  const { clock, passar } = preparar({ spawned: 1, chefeVivo: false, jogadorVivo: true });
  passar();
  passar();
  expect(clock.defeated).toBe(1);
});

test("com o chefe vivo, ainda não", () => {
  const { clock, passar } = preparar({ spawned: 1, chefeVivo: true, jogadorVivo: true });
  passar();
  expect(clock.defeated).toBe(0);
});

test("antes do chefe vir, ainda não", () => {
  const { clock, passar } = preparar({ spawned: 0, chefeVivo: false, jogadorVivo: true });
  passar();
  expect(clock.defeated).toBe(0);
});

test("quem morre junto com o chefe não conta", () => {
  const { clock, passar } = preparar({ spawned: 1, chefeVivo: false, jogadorVivo: false });
  passar();
  expect(clock.defeated).toBe(0);
});
