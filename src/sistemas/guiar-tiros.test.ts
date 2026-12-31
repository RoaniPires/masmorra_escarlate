import { expect, test } from "vitest";
import { criarMundo } from "../mundo/mundo";
import { sistemaGuiarTiros } from "./guiar-tiros";

const quadro = (dt: number) => ({ dt, entrada: { x: 0, z: 0 }, sortear: () => 0 });

function preparar() {
  const mundo = criarMundo();
  const inimigo = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 6, z: 0 } });
  // Sai de lado, a 90° do alvo.
  const tiro = mundo.add({ tiro: true, posicao: { x: 0, z: 0 }, velocidade: { x: 0, z: -16 }, guiado: { alvo: inimigo, idade: 0 } });
  return { mundo, inimigo, tiro };
}

function voar(mundo: ReturnType<typeof criarMundo>, tiro: { posicao: { x: number; z: number }; velocidade: { x: number; z: number } }, segundos: number) {
  for (let t = 0; t < segundos; t += 1 / 60) {
    sistemaGuiarTiros(mundo, quadro(1 / 60));
    tiro.posicao.x += tiro.velocidade.x / 60;
    tiro.posicao.z += tiro.velocidade.z / 60;
  }
}

test("o tiro guiado vira na direção do alvo sem mudar a rapidez", () => {
  const { mundo, tiro } = preparar();
  sistemaGuiarTiros(mundo, quadro(0.05));
  expect(tiro.velocidade.x).toBeGreaterThan(0);
  expect(Math.hypot(tiro.velocidade.x, tiro.velocidade.z)).toBeCloseTo(16);
});

test("faz a curva aos poucos, e não de uma vez", () => {
  const { mundo, tiro } = preparar();
  sistemaGuiarTiros(mundo, quadro(1 / 60));
  expect(tiro.velocidade.z).toBeLessThan(-10);
});

test("chega no alvo mesmo saindo de lado, e mesmo com ele andando", () => {
  const { mundo, inimigo, tiro } = preparar();
  let menor = Infinity;
  for (let t = 0; t < 1.5; t += 1 / 60) {
    inimigo.posicao.z += 2 / 60;
    voar(mundo, tiro, 1 / 60);
    menor = Math.min(menor, Math.hypot(inimigo.posicao.x - tiro.posicao.x, inimigo.posicao.z - tiro.posicao.z));
  }
  expect(menor).toBeLessThan(0.5);
});

test("se o alvo some, o tiro segue reto", () => {
  const { mundo, inimigo, tiro } = preparar();
  mundo.remove(inimigo);
  sistemaGuiarTiros(mundo, quadro(0.05));
  expect(tiro.velocidade).toEqual({ x: 0, z: -16 });
  expect(tiro.guiado).toBeUndefined();
});

test("se o alvo deixa de ser alvo (a água-viva se dividindo), o tiro segue reto", () => {
  const { mundo, inimigo, tiro } = preparar();
  mundo.removeComponent(inimigo, "persegue");
  sistemaGuiarTiros(mundo, quadro(0.05));
  expect(tiro.velocidade).toEqual({ x: 0, z: -16 });
});

test("o tiro devolvido pela pá não é mais guiado", () => {
  const { mundo, tiro } = preparar();
  mundo.addComponent(tiro, "refletido", true);
  sistemaGuiarTiros(mundo, quadro(0.05));
  expect(tiro.velocidade).toEqual({ x: 0, z: -16 });
});

test("persegue também o alvo parado, como o Coração da Tormenta", () => {
  const { mundo, inimigo, tiro } = preparar();
  inimigo.persegue = 0;
  sistemaGuiarTiros(mundo, quadro(0.05));
  expect(tiro.guiado).toBeDefined();
  expect(tiro.velocidade.x).toBeGreaterThan(0);
});
