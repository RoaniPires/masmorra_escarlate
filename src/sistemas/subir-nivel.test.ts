import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaSubirNivel } from "./subir-nivel";

function preparar(pontos: number, sorteio = 0, adaga = false, pulso = false) {
  const mundo = criarMundo();
  const experiencia = { nivel: 1, pontos, meta: 4 };
  mundo.add({ jogador: { rapidez: 6 }, experiencia, arma: { falta: 0, intervalo: 0.4, tiros: 1, adaga, pulso } });
  const passar = () =>
    sistemaSubirNivel(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => sorteio });
  return { mundo, experiencia, passar, escolhas: mundo.with("escolha") };
}

test("sem gemas suficientes não sobe", () => {
  const { experiencia, passar, escolhas } = preparar(3);
  passar();
  expect(experiencia.nivel).toBe(1);
  expect(escolhas.size).toBe(0);
});

test("ao completar a meta, sobe, guarda a sobra e a próxima meta é maior", () => {
  const { experiencia, passar } = preparar(5);
  passar();
  expect(experiencia).toEqual({ nivel: 2, pontos: 1, meta: 7 });
});

test.each([0, 0.5, 0.99])("oferece três melhorias diferentes (sorteio %d)", (sorteio) => {
  const { passar, escolhas } = preparar(4, sorteio);
  passar();
  const opcoes = escolhas.first?.escolha.opcoes ?? [];
  expect(opcoes.every(Boolean)).toBe(true);
  expect(new Set(opcoes).size).toBe(3);
});

test("não sobe de novo antes de escolher", () => {
  const { experiencia, passar } = preparar(99);
  passar();
  passar();
  expect(experiencia.nivel).toBe(2);
});

test("avisa quando sobe", () => {
  const { mundo, passar } = preparar(4);
  passar();
  expect([...mundo.with("evento")].map((e) => e.evento.tipo)).toEqual(["nivel"]);
});

test("a Adaga Mental pode aparecer já no primeiro nível", () => {
  const { passar, escolhas } = preparar(4, 0.99);
  passar();
  expect(escolhas.first?.escolha.opcoes).toContain("adaga");
});

test.each([0, 0.5, 0.99])("quem já tem a Adaga Mental não a recebe de novo (sorteio %d)", (sorteio) => {
  const { passar, escolhas } = preparar(4, sorteio, true);
  passar();
  const opcoes = escolhas.first?.escolha.opcoes ?? [];
  expect(opcoes).not.toContain("adaga");
  expect(new Set(opcoes).size).toBe(3);
});

test("o Pulso Glacial pode aparecer já no primeiro nível", () => {
  const ofertas = [0, 0.2, 0.4, 0.6, 0.8, 0.99].flatMap((sorteio) => {
    const { passar, escolhas } = preparar(4, sorteio);
    passar();
    return escolhas.first?.escolha.opcoes ?? [];
  });
  expect(ofertas).toContain("pulso");
});

test.each([0, 0.3, 0.6, 0.99])("com a Adaga, não vem o Pulso; com o Pulso, nem a Adaga, nem tiros, nem cadência (sorteio %d)", (sorteio) => {
  const adaga = preparar(4, sorteio, true);
  adaga.passar();
  expect(adaga.escolhas.first?.escolha.opcoes).not.toContain("pulso");

  const pulso = preparar(4, sorteio, false, true);
  pulso.passar();
  const opcoes = pulso.escolhas.first?.escolha.opcoes ?? [];
  for (const fora of ["pulso", "adaga", "tiros", "cadencia"]) expect(opcoes).not.toContain(fora);
  expect(new Set(opcoes).size).toBe(3);
});

test.each([0, 0.3, 0.6, 0.99])("as melhorias da nevasca só vêm para quem tem o Pulso Glacial (sorteio %d)", (sorteio) => {
  const sem = preparar(4, sorteio);
  sem.passar();
  for (const fora of ["area", "frio"]) expect(sem.escolhas.first?.escolha.opcoes).not.toContain(fora);
});

test("com o Pulso Glacial, a Nevasca maior e o Frio cortante podem aparecer", () => {
  const ofertas = [0, 0.2, 0.4, 0.6, 0.8, 0.99].flatMap((sorteio) => {
    const { passar, escolhas } = preparar(4, sorteio, false, true);
    passar();
    return escolhas.first?.escolha.opcoes ?? [];
  });
  expect(ofertas).toContain("area");
  expect(ofertas).toContain("frio");
});

function todasAsOfertas(adaga: boolean, pulso: boolean) {
  return Array.from({ length: 40 }, (_, i) => i / 40).flatMap((sorteio) => {
    const { passar, escolhas } = preparar(4, sorteio, adaga, pulso);
    passar();
    return escolhas.first?.escolha.opcoes ?? [];
  });
}

test("o Ricochete e o Golpe forte podem aparecer para quem atira", () => {
  expect(todasAsOfertas(false, false)).toEqual(expect.arrayContaining(["salto", "forca"]));
});

test("com o Pulso Glacial, vem o Golpe forte, mas não o Ricochete", () => {
  const ofertas = todasAsOfertas(false, true);
  expect(ofertas).toContain("forca");
  expect(ofertas).not.toContain("salto");
});
