import { expect, test } from "vitest";
import { EMPURRAO } from "../calculo/chefe";
import { ESCARAVELHO } from "../calculo/inimigos";
import { criarMundo } from "../mundo/mundo";
import { sistemaFerirJogador } from "./ferir-jogador";

function preparar(distancia: number, resta = 5) {
  const mundo = criarMundo();
  const vida = { resta, protecao: 0 };
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, vida });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: distancia, z: 0 } });
  const passar = (dt: number) =>
    sistemaFerirJogador(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  return { mundo, vida, passar };
}

test("o inimigo que encosta tira um de vida", () => {
  const { vida, passar } = preparar(0.9);
  passar(0.1);
  expect(vida.resta).toBe(4);
});

test("o inimigo longe não fere", () => {
  const { vida, passar } = preparar(1.5);
  passar(0.1);
  expect(vida.resta).toBe(5);
});

test("depois de um golpe, fica um segundo sem levar outro", () => {
  const { vida, passar } = preparar(0.9);
  passar(0.1);
  passar(0.5);
  expect(vida.resta).toBe(4);
  passar(0.5);
  expect(vida.resta).toBe(3);
});

test("cercado por vários, leva um golpe por vez", () => {
  const { mundo, vida, passar } = preparar(0.9);
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: -0.9, z: 0 } });
  passar(0.1);
  expect(vida.resta).toBe(4);
});

test("sem vida, o jogador sai do jogo", () => {
  const { mundo, passar } = preparar(0.9, 1);
  passar(0.1);
  expect(mundo.with("jogador").size).toBe(0);
});

test("avisa a dor e o fim", () => {
  const avisos = (resta: number) => {
    const { mundo, passar } = preparar(0.9, resta);
    passar(0.1);
    return [...mundo.with("evento")].map((e) => e.evento.tipo);
  };
  expect(avisos(5)).toEqual(["dor"]);
  expect(avisos(1).sort()).toEqual(["dor", "fim"]);
});

test("a bala do chefe fere e some", () => {
  const { mundo, vida, passar } = preparar(5);
  mundo.add({ bala: true, posicao: { x: 0.4, z: 0 } });
  mundo.add({ bala: true, posicao: { x: 4, z: 0 } });
  passar(0.1);
  expect(vida.resta).toBe(4);
  expect(mundo.with("bala").size).toBe(1);
});

function encostarNoChefe(protecao: number) {
  const mundo = criarMundo();
  const vida = { resta: 5, protecao };
  const empurrao = { x: 0, z: 0 };
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, vida, empurrao });
  mundo.add({ persegue: 2, raio: 1.5, posicao: { x: 1.5, z: 0 }, chefe: { total: 10 } });
  sistemaFerirJogador(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  return { vida, empurrao, avisos: [...mundo.with("evento")].map((e) => e.evento.tipo) };
}

test("encostar no chefe joga o jogador para trás e fere", () => {
  const { vida, empurrao, avisos } = encostarNoChefe(0);
  expect(empurrao.x).toBeCloseTo(-EMPURRAO);
  expect(empurrao.z).toBeCloseTo(0);
  expect(vida.resta).toBe(4);
  expect(avisos).toContain("repulsa");
});

test("mesmo protegido, o chefe empurra, mas não fere", () => {
  const { vida, empurrao } = encostarNoChefe(0.5);
  expect(empurrao.x).toBeCloseTo(-EMPURRAO);
  expect(vida.resta).toBe(5);
});

function pisar(distancia: number) {
  const mundo = criarMundo();
  const vida = { resta: 5, protecao: 0 };
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, vida });
  mundo.add({ poca: { raio: 1.3, resta: 2 }, posicao: { x: distancia, z: 0 } });
  sistemaFerirJogador(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  return vida.resta;
}

test("pisar numa poça fere", () => expect(pisar(1)).toBe(4));
test("fora da poça, nada", () => expect(pisar(2)).toBe(5));

test("encostar na água-viva não fere: o perigo dela é o veneno", () => {
  const mundo = criarMundo();
  const vida = { resta: 5, protecao: 0 };
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, vida });
  mundo.add({ persegue: 2, raio: 0.8, posicao: { x: 0.5, z: 0 }, aguaViva: { tamanho: 0, forca: 9 } });
  sistemaFerirJogador(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  expect(vida.resta).toBe(5);
});

function encostarNoEscaravelho(comPa: boolean) {
  const mundo = criarMundo();
  const vida = { resta: 5, protecao: 0 };
  const empurrao = { x: 0, z: 0 };
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, vida, empurrao });
  const besouro = mundo.add({ persegue: 1.8, raio: 1.1, posicao: { x: 1.5, z: 0 }, escaravelho: { rumo: 0 } });
  if (comPa) mundo.addComponent(besouro, "pa", { resta: 5, total: 5 });
  sistemaFerirJogador(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  return { vida, empurrao };
}

test("o escaravelho com a pá empurra para longe dele, sem ferir", () => {
  const { vida, empurrao } = encostarNoEscaravelho(true);
  expect(vida.resta).toBe(5);
  expect(empurrao.x).toBeCloseTo(-ESCARAVELHO.empurrao);
});

test("sem a pá, o escaravelho fere ao encostar e não empurra", () => {
  const { vida, empurrao } = encostarNoEscaravelho(false);
  expect(vida.resta).toBe(4);
  expect(empurrao.x).toBe(0);
});

test("o monstro paralisado ou congelado não fere ao encostar", () => {
  const { mundo, vida, passar } = preparar(0.9);
  for (const inimigo of [...mundo.with("persegue")]) mundo.addComponent(inimigo, "paralisado", { resta: 1 });
  passar(0.1);
  expect(vida.resta).toBe(5);
});

test("o chefe paralisado continua ferindo quem encosta", () => {
  const { mundo, vida, passar } = preparar(0.9);
  for (const inimigo of [...mundo.with("persegue")]) {
    mundo.addComponent(inimigo, "chefe", { total: 9 });
    mundo.addComponent(inimigo, "paralisado", { resta: 1 });
  }
  passar(0.1);
  expect(vida.resta).toBe(4);
});
