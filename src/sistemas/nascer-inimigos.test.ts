import { expect, test } from "vitest";
import { LIMITE, NASCE_LONGE, NASCE_PERTO } from "../calculo/arena";
import { CORACAO } from "../calculo/chefe";
import { AGUA_VIVA, CORREDOR_NO_DUELO, ESCARAVELHO, SEMEADOR } from "../calculo/inimigos";
import { criarMundo } from "../mundo/mundo";
import { sistemaNascerInimigos } from "./nascer-inimigos";

function preparar(falta: number, jogador = { x: 0, z: 0 }) {
  const mundo = criarMundo();
  const ninho = { falta, intervalo: 1, chamados: 0 };
  mundo.add({ ninho });
  mundo.add({ jogador: { rapidez: 6 }, posicao: jogador });
  const passar = (dt: number, sorteio = 0.5) =>
    sistemaNascerInimigos(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => sorteio });
  return { ninho, passar, inimigos: mundo.with("persegue", "posicao") };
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

function distancia(inimigos: ReturnType<typeof preparar>["inimigos"], jogador = { x: 0, z: 0 }) {
  const [inimigo] = inimigos;
  const { x, z } = inimigo?.posicao ?? jogador;
  return Math.hypot(x - jogador.x, z - jogador.z);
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
  const { x, z } = inimigo?.posicao ?? canto;
  expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(LIMITE);
  expect(distancia(inimigos, canto)).toBeGreaterThanOrEqual(NASCE_PERTO.de);
});

test("nasce cada vez mais rápido, até um mínimo", () => {
  const { ninho, passar } = preparar(0);
  passar(0.1);
  expect(ninho.intervalo).toBeLessThan(1);
  for (let i = 0; i < 500; i++) passar(1);
  expect(ninho.intervalo).toBe(0.15);
});

test("para de nascer com a arena cheia", () => {
  const { passar, inimigos } = preparar(0);
  for (let i = 0; i < 500; i++) passar(1);
  expect(inimigos.size).toBe(120);
});

test("quem nasce depois é mais resistente", () => {
  const { ninho, passar, inimigos } = preparar(0);
  passar(1);
  ninho.chamados = 500;
  passar(1);
  const [primeiro, segundo] = [...inimigos].map((i) => i.vida?.resta ?? 0).sort((a, b) => a - b);
  expect(segundo).toBeGreaterThan(primeiro ?? 0);
});

test("a dificuldade sobe mesmo com a arena cheia", () => {
  const { ninho, passar } = preparar(0);
  for (let i = 0; i < 200; i++) passar(1);
  expect(ninho.chamados).toBe(200);
});

test("com a partida avançada nasce também o bruto", () => {
  const { ninho, passar, inimigos } = preparar(0);
  ninho.chamados = 60;
  passar(1, 0);
  expect(inimigos.first?.aparencia).toBe("bruto");
});

function duelo() {
  const mundo = criarMundo();
  const ninho = { falta: 0, intervalo: 1, chamados: 100 };
  mundo.add({ ninho });
  mundo.add({ chefe: { total: 10 } });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  const passar = (dt: number) => sistemaNascerInimigos(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0.5 });
  return { ninho, passar, inimigos: mundo.with("persegue", "aparencia") };
}

test("com o chefe na arena, só nascem corredores", () => {
  const { passar, inimigos } = duelo();
  for (let i = 0; i < 30; i++) passar(0.1);
  expect(inimigos.size).toBeGreaterThan(0);
  expect([...inimigos].every((i) => i.aparencia === "corredor")).toBe(true);
});

test("com o chefe na arena, os corredores nascem no ritmo do duelo", () => {
  const { passar, inimigos } = duelo();
  for (let i = 0; i < 60; i++) passar(0.1);
  const esperados = 6 / CORREDOR_NO_DUELO;
  expect(inimigos.size).toBeGreaterThanOrEqual(esperados - 1);
  expect(inimigos.size).toBeLessThanOrEqual(esperados + 1);
});

test("durante o duelo, a dificuldade não sobe", () => {
  const { ninho, passar } = duelo();
  for (let i = 0; i < 60; i++) passar(0.1);
  expect(ninho.intervalo).toBe(1);
  expect(ninho.chamados).toBe(100);
});

function depoisDoChefe(semeadoresVivos: number) {
  const mundo = criarMundo();
  mundo.add({ ninho: { falta: 0, intervalo: 1, chamados: 500 } });
  mundo.add({ relogio: { segundos: 300, chefes: 1, derrotados: 1, proximoChefe: 400 } });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  for (let i = 0; i < semeadoresVivos; i++) mundo.add({ persegue: 5, raio: 0.85, posicao: { x: 30, z: i }, aparencia: "semeador" });
  sistemaNascerInimigos(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 1 - SEMEADOR.chance / 2 });
  return [...mundo.with("persegue", "aparencia")].filter((i) => i.aparencia === "semeador").length;
}

test("depois que o chefe cai, nasce semeador", () => {
  expect(depoisDoChefe(0)).toBe(1);
});

test("nunca há mais semeadores vivos que o máximo", () => {
  expect(depoisDoChefe(SEMEADOR.maximo)).toBe(SEMEADOR.maximo);
});

function vivasDepoisDoChefe(grandes: number) {
  const mundo = criarMundo();
  mundo.add({ ninho: { falta: 0, intervalo: 1, chamados: 500 } });
  mundo.add({ relogio: { segundos: 300, chefes: 1, derrotados: 1, proximoChefe: 400 } });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  for (let i = 0; i < grandes; i++) mundo.add({ persegue: 2, raio: 0.8, posicao: { x: 30, z: i }, aguaViva: { tamanho: 0, forca: 9 } });
  sistemaNascerInimigos(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 1 - SEMEADOR.chance - AGUA_VIVA.chance / 2 });
  return mundo.with("aguaViva").size;
}

test("depois que o chefe cai, nasce água-viva", () => {
  expect(vivasDepoisDoChefe(0)).toBe(1);
});

test("nunca há mais águas-vivas grandes que o máximo", () => {
  expect(vivasDepoisDoChefe(AGUA_VIVA.maximo)).toBe(AGUA_VIVA.maximo);
});

function escaravelhosDepoisDoChefe(vivos: number) {
  const mundo = criarMundo();
  mundo.add({ ninho: { falta: 0, intervalo: 1, chamados: 500 } });
  mundo.add({ relogio: { segundos: 300, chefes: 1, derrotados: 1, proximoChefe: 400 } });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  for (let i = 0; i < vivos; i++) mundo.add({ persegue: 2, raio: 1.1, posicao: { x: 30, z: i }, escaravelho: { rumo: 0 } });
  sistemaNascerInimigos(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 1 - SEMEADOR.chance - AGUA_VIVA.chance - ESCARAVELHO.chance / 2 });
  return mundo.with("escaravelho").size;
}

test("depois que o chefe cai, nasce escaravelho", () => {
  expect(escaravelhosDepoisDoChefe(0)).toBe(1);
});

test("nunca há mais escaravelhos que o máximo", () => {
  expect(escaravelhosDepoisDoChefe(ESCARAVELHO.maximo)).toBe(ESCARAVELHO.maximo);
});

function horda(sorteio: number, dt = 0.05) {
  const mundo = criarMundo();
  mundo.add({ ninho: { falta: 0, intervalo: 1, chamados: 500 } });
  mundo.add({ relogio: { segundos: 300, chefes: 2, derrotados: 1, proximoChefe: Infinity } });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 } });
  mundo.add({ chefe: { total: 40 }, coracaoTormenta: { resta: 20, total: 100, volta: 1 } });
  for (let t = 0; t < 5; t += dt) sistemaNascerInimigos(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => sorteio });
  return [...mundo.with("persegue", "aparencia")].map((i) => i.aparencia);
}

test.each([0.02, 0.05, 0.5])("enquanto o Coração da Tormenta bate, nasce uma horda, mesmo com quadros lentos (%d s)", (dt) => {
  expect(horda(0.5, dt).length).toBeGreaterThanOrEqual(5 / CORACAO.horda.fraco - 2);
  expect(horda(0.5, dt).length).toBeGreaterThan(4 * (5 / CORREDOR_NO_DUELO));
});

test("a horda não traz semeador nem escaravelho", () => {
  expect(new Set(horda(1 - SEMEADOR.chance / 2))).toEqual(new Set(["comum"]));
  expect(new Set(horda(1 - SEMEADOR.chance - AGUA_VIVA.chance - ESCARAVELHO.chance / 2))).toEqual(new Set(["comum"]));
});
