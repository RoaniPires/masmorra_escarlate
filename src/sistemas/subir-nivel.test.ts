import { expect, test } from "vitest";
import { createWorld } from "../mundo/world";
import { sistemaSubirNivel } from "./subir-nivel";

function preparar(pontos: number, sorteio = 0, adaga = false, pulso = false) {
  const world = createWorld();
  const experiencia = { level: 1, points: pontos, goal: 4 };
  world.add({ player: { speed: 6 }, experience: experiencia, weapon: { timeLeft: 0, interval: 0.4, shots: 1, dagger: adaga, pulse: pulso } });
  const passar = () =>
    sistemaSubirNivel(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => sorteio });
  return { world, experience: experiencia, passar, escolhas: world.with("choice") };
}

test("sem gemas suficientes não sobe", () => {
  const { experience, passar, escolhas } = preparar(3);
  passar();
  expect(experience.level).toBe(1);
  expect(escolhas.size).toBe(0);
});

test("ao completar a meta, sobe, guarda a sobra e a próxima meta é maior", () => {
  const { experience, passar } = preparar(5);
  passar();
  expect(experience).toEqual({ level: 2, points: 1, goal: 7 });
});

test.each([0, 0.5, 0.99])("oferece três melhorias diferentes (sorteio %d)", (sorteio) => {
  const { passar, escolhas } = preparar(4, sorteio);
  passar();
  const opcoes = escolhas.first?.choice.options ?? [];
  expect(opcoes.every(Boolean)).toBe(true);
  expect(new Set(opcoes).size).toBe(3);
});

test("não sobe de novo antes de escolher", () => {
  const { experience, passar } = preparar(99);
  passar();
  passar();
  expect(experience.level).toBe(2);
});

test("avisa quando sobe", () => {
  const { world, passar } = preparar(4);
  passar();
  expect([...world.with("event")].map((e) => e.event.kind)).toEqual(["levelUp"]);
});

test("a Adaga Mental pode aparecer já no primeiro nível", () => {
  const { passar, escolhas } = preparar(4, 0.99);
  passar();
  expect(escolhas.first?.choice.options).toContain("dagger");
});

test.each([0, 0.5, 0.99])("quem já tem a Adaga Mental não a recebe de novo (sorteio %d)", (sorteio) => {
  const { passar, escolhas } = preparar(4, sorteio, true);
  passar();
  const opcoes = escolhas.first?.choice.options ?? [];
  expect(opcoes).not.toContain("dagger");
  expect(new Set(opcoes).size).toBe(3);
});

test("o Pulso Glacial pode aparecer já no primeiro nível", () => {
  const ofertas = [0, 0.2, 0.4, 0.6, 0.8, 0.99].flatMap((sorteio) => {
    const { passar, escolhas } = preparar(4, sorteio);
    passar();
    return escolhas.first?.choice.options ?? [];
  });
  expect(ofertas).toContain("pulse");
});

test.each([0, 0.3, 0.6, 0.99])("com a Adaga, não vem o Pulso; com o Pulso, nem a Adaga, nem tiros, nem cadência (sorteio %d)", (sorteio) => {
  const adaga = preparar(4, sorteio, true);
  adaga.passar();
  expect(adaga.escolhas.first?.choice.options).not.toContain("pulse");

  const pulso = preparar(4, sorteio, false, true);
  pulso.passar();
  const opcoes = pulso.escolhas.first?.choice.options ?? [];
  for (const fora of ["pulse", "dagger", "shots", "fireRate"]) expect(opcoes).not.toContain(fora);
  expect(new Set(opcoes).size).toBe(3);
});

test.each([0, 0.3, 0.6, 0.99])("as melhorias da nevasca só vêm para quem tem o Pulso Glacial (sorteio %d)", (sorteio) => {
  const sem = preparar(4, sorteio);
  sem.passar();
  for (const fora of ["area", "cold"]) expect(sem.escolhas.first?.choice.options).not.toContain(fora);
});

test("com o Pulso Glacial, a Nevasca maior e o Frio cortante podem aparecer", () => {
  const ofertas = [0, 0.2, 0.4, 0.6, 0.8, 0.99].flatMap((sorteio) => {
    const { passar, escolhas } = preparar(4, sorteio, false, true);
    passar();
    return escolhas.first?.choice.options ?? [];
  });
  expect(ofertas).toContain("area");
  expect(ofertas).toContain("cold");
});

function todasAsOfertas(adaga: boolean, pulso: boolean) {
  return Array.from({ length: 40 }, (_, i) => i / 40).flatMap((sorteio) => {
    const { passar, escolhas } = preparar(4, sorteio, adaga, pulso);
    passar();
    return escolhas.first?.choice.options ?? [];
  });
}

test("o Ricochete e o Golpe forte podem aparecer para quem atira", () => {
  expect(todasAsOfertas(false, false)).toEqual(expect.arrayContaining(["bounce", "power"]));
});

test("com o Pulso Glacial, vem o Golpe forte, mas não o Ricochete", () => {
  const ofertas = todasAsOfertas(false, true);
  expect(ofertas).toContain("power");
  expect(ofertas).not.toContain("bounce");
});
