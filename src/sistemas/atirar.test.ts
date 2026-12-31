import { expect, test } from "vitest";
import type { Arma } from "../componentes/componentes";
import { criarMundo } from "../mundo/mundo";
import { sistemaAtirar } from "./atirar";

function preparar(...inimigos: { x: number; z: number }[]) {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: 1 } });
  for (const posicao of inimigos) mundo.add({ persegue: 2, raio: 0.4, posicao });
  const passar = (dt: number) =>
    sistemaAtirar(mundo, { dt, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  return { passar, tiros: mundo.with("tiro", "posicao", "velocidade") };
}

test("atira no inimigo mais próximo", () => {
  const { passar, tiros } = preparar({ x: 6, z: 0 }, { x: 0, z: -3 });
  passar(0.1);
  expect(tiros.size).toBe(1);
  expect(tiros.first?.velocidade.x).toBeCloseTo(0);
  expect(tiros.first?.velocidade.z).toBeLessThan(0);
});

test("o tiro sai de onde o atirador está", () => {
  const { passar, tiros } = preparar({ x: 3, z: 0 });
  passar(0.1);
  expect(tiros.first?.posicao).toEqual({ x: 0, z: 0 });
});

test("espera entre um tiro e outro", () => {
  const { passar, tiros } = preparar({ x: 3, z: 0 });
  passar(0.1);
  passar(0.5);
  expect(tiros.size).toBe(1);
  passar(0.5);
  expect(tiros.size).toBe(2);
});

test("não atira em quem está longe", () => {
  const { passar, tiros } = preparar({ x: 11, z: 0 });
  passar(0.1);
  expect(tiros.size).toBe(0);
});

test("sem inimigo, guarda o tiro para quando aparecer um", () => {
  const { passar, tiros } = preparar();
  passar(5);
  expect(tiros.size).toBe(0);
});

test("com três tiros, sai um leque simétrico com o do meio no alvo", () => {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: 3 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 5, z: 0 } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });

  const [a, b, c] = [...mundo.with("tiro", "velocidade")].map((t) => t.velocidade).sort((m, n) => m.z - n.z);
  expect(b?.z).toBeCloseTo(0);
  expect(b?.x).toBeGreaterThan(0);
  expect(a?.z).toBeLessThan(0);
  expect(a?.z).toBeCloseTo(-(c?.z ?? 0));
});

test("cada disparo avisa uma vez só, mesmo em leque", () => {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: 3 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 5, z: 0 } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  expect([...mundo.with("evento")].map((e) => e.evento.tipo)).toEqual(["tiro"]);
});

test("com a Adaga Mental, sai uma adaga a 10 casas por segundo no lugar da estrela", () => {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: 1, adaga: true } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 5, z: 0 } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  const adaga = mundo.with("tiro", "velocidade").first;
  expect(adaga?.adaga).toBe(true);
  expect(adaga?.aparencia).toBe("adaga");
  expect(adaga?.velocidade.x).toBeCloseTo(10);
  expect(adaga?.velocidade.z).toBeCloseTo(0);
});

function direcoes(mundo: ReturnType<typeof criarMundo>) {
  return [...mundo.with("tiro", "velocidade")].map((t) => Math.atan2(t.velocidade.z, t.velocidade.x));
}

test("com mais tiros, cada um vai num inimigo diferente, dos mais próximos para os mais longe", () => {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: 2 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: 8 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 3, z: 0 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: -5 } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  const angulos = direcoes(mundo).sort((a, b) => a - b);
  expect(angulos[0]).toBeCloseTo(-Math.PI / 2);
  expect(angulos[1]).toBeCloseTo(0);
});

test("com mais tiros que inimigos, todos levam um e os que sobram recomeçam pelo mais próximo", () => {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: 3 } });
  const perto = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 3, z: 0 } });
  const longe = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: -5 } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  const alvos = [...mundo.with("tiro", "guiado")].map((t) => t.guiado.alvo);
  expect(alvos.filter((a) => a === longe)).toHaveLength(1);
  expect(alvos.filter((a) => a === perto)).toHaveLength(2);
});

test("os tiros extras ignoram quem está fora do alcance", () => {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: 2 } });
  const perto = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 3, z: 0 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: -12 } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  expect([...mundo.with("tiro", "guiado")].map((t) => t.guiado.alvo)).toEqual([perto, perto]);
});

test("cada tiro sai guiado para o seu inimigo", () => {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: 2 } });
  const perto = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 3, z: 0 } });
  const longe = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: -5 } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  expect([...mundo.with("tiro", "guiado")].map((t) => t.guiado.alvo)).toEqual([perto, longe]);
});

test("os tiros no mesmo inimigo saem bem abertos, para fazer a curva até ele", () => {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: 3 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 5, z: 0 } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  const angulos = [...mundo.with("tiro", "velocidade")].map((t) => Math.atan2(t.velocidade.z, t.velocidade.x)).sort((a, b) => a - b);
  expect(angulos[2] ?? 0).toBeGreaterThan(0.6);
  expect(angulos[0] ?? 0).toBeLessThan(-0.6);
});

test("com o Pulso Glacial, a arcanista não atira", () => {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: 1, pulso: true } });
  mundo.add({ persegue: 2, posicao: { x: 3, z: 0 } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  expect(mundo.with("tiro").size).toBe(0);
});

function atirarCom(arma: Partial<Arma>) {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: 1, ...arma } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 5, z: 0 } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  return mundo.with("tiro").first;
}

test("a estrela comum não ricocheteia", () => expect(atirarCom({})?.salto).toBeUndefined());
test("com Ricochete, o tiro leva os saltos da arma", () => expect(atirarCom({ saltos: 2 })?.salto?.resta).toBe(2));
test("a adaga já ricocheteia uma vez, e o Ricochete soma", () => {
  expect(atirarCom({ adaga: true })?.salto?.resta).toBe(1);
  expect(atirarCom({ adaga: true, saltos: 2 })?.salto?.resta).toBe(3);
});
test("com Golpe forte, o tiro leva o dano da arma", () => expect(atirarCom({ dano: 1.5 })?.dano).toBe(1.5));

/** Os ângulos entre os lugares vizinhos de onde os tiros nascem, em volta da arcanista, do menor para o maior. */
function vaosDaSaida(tiros: number, inimigos: { x: number; z: number }[]) {
  const mundo = criarMundo();
  mundo.add({ posicao: { x: 2, z: 1 }, arma: { falta: 0, intervalo: 1, tiros } });
  for (const { x, z } of inimigos) mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 2 + x, z: 1 + z } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  const saidas = [...mundo.with("tiro", "posicao")].map(({ posicao }) => ({ x: posicao.x - 2, z: posicao.z - 1 }));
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
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, arma: { falta: 0, intervalo: 1, tiros: quantos } });
  for (let i = 0; i < 6; i++) mundo.add({ persegue: 2, raio: 0.4, posicao: { x: -2, z: i - 3 } });
  const coracao = mundo.add({ persegue: 0, raio: 1, posicao: { x: 7, z: 0 }, chefe: { total: 40 }, coracaoTormenta: { resta: 5, total: 100, volta: 0 } });
  sistemaAtirar(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0 });
  const alvos = [...mundo.with("guiado")].map((t) => t.guiado.alvo);
  expect(alvos).toHaveLength(quantos);
  expect(alvos.filter((a) => a === coracao)).toHaveLength(nele);
});
