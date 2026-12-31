import { expect, test } from "vitest";
import type { Arma, Melhoria } from "../componentes/componentes";
import { PULSO } from "../calculo/pulso";
import { criarMundo } from "../mundo/mundo";
import { sistemaEscolherMelhoria } from "./escolher-melhoria";

function escolher(escolha: Melhoria | undefined, opcoes: Melhoria[] = ["cadencia", "rapidez", "vida", "tiros", "ima"]) {
  const mundo = criarMundo();
  const jogador = { rapidez: 6 };
  const arma: Arma = { falta: 0, intervalo: 0.4, tiros: 1 };
  const vida = { resta: 2, protecao: 0, maximo: 5 };
  const coleta = { alcance: 2 };
  mundo.add({ jogador, arma, vida, coleta, escolha: { opcoes } });
  mundo.add({ gema: true, posicao: { x: 40, z: 0 }, velocidade: { x: 0, z: 0 } });
  sistemaEscolherMelhoria(mundo, { dt: 0, entrada: { x: 0, z: 0 }, escolha, sortear: () => 0 });
  return { mundo, jogador, arma, vida, coleta, pendente: mundo.with("escolha").size === 1 };
}

test("cadência: atira mais rápido", () => expect(escolher("cadencia").arma.intervalo).toBeLessThan(0.4));
test("rapidez: anda mais rápido", () => expect(escolher("rapidez").jogador.rapidez).toBeGreaterThan(6));
test("vida: ganha um coração e cura todos os outros", () => expect(escolher("vida").vida.resta).toBe(6));
test("vida: o máximo de corações sobe de vez", () => expect(escolher("vida").vida.maximo).toBe(6));
test("tiros: um tiro a mais de cada vez", () => expect(escolher("tiros").arma.tiros).toBe(2));
test("ímã: puxa gemas de mais longe", () => expect(escolher("ima").coleta.alcance).toBeGreaterThan(2));
test("adaga mental: a arma passa a atirar adagas", () => expect(escolher("adaga", ["adaga", "vida", "ima"]).arma.adaga).toBe(true));

test("pulso glacial: a arma para de atirar e solta a nevasca", () => expect(escolher("pulso", ["pulso", "vida", "ima"]).arma.pulso).toBe(true));

test("nevasca maior: o raio da nevasca cresce 15%", () => {
  expect(escolher("area", ["area", "vida", "ima"]).arma.raioDoPulso).toBeCloseTo(PULSO.raio * 1.15);
});
test("frio cortante: congela 15% mais rápido", () => {
  expect(escolher("frio", ["frio", "vida", "ima"]).arma.ateCongelar).toBeCloseTo(PULSO.ateCongelar * 0.85);
});
test("as melhorias da nevasca se somam", () => {
  const mundo = criarMundo();
  const arma: Arma = { falta: 0, intervalo: 0.4, tiros: 1, pulso: true };
  const jogador = mundo.add({ jogador: { rapidez: 6 }, arma, vida: { resta: 2, protecao: 0 }, coleta: { alcance: 2 } });
  for (let i = 0; i < 2; i++) {
    mundo.addComponent(jogador, "escolha", { opcoes: ["area", "vida", "ima"] });
    sistemaEscolherMelhoria(mundo, { dt: 0, entrada: { x: 0, z: 0 }, escolha: "area", sortear: () => 0 });
  }
  expect(arma.raioDoPulso).toBeCloseTo(PULSO.raio * 1.15 * 1.15);
});

test("escolher libera o jogo", () => expect(escolher("vida").pendente).toBe(false));

test("sem escolher, continua esperando", () => expect(escolher(undefined).pendente).toBe(true));

test("não vale escolher o que não foi oferecido", () => {
  const { pendente, vida } = escolher("vida", ["tiros", "ima", "rapidez"]);
  expect(pendente).toBe(true);
  expect(vida.resta).toBe(2);
});

test("ímã: puxa na hora todas as gemas do chão", () => {
  expect(escolher("ima").mundo.with("gema", "puxada").size).toBe(1);
  expect(escolher("vida").mundo.with("gema", "puxada").size).toBe(0);
});
test("ricochete: cada tiro salta mais uma vez", () => expect(escolher("salto", ["salto", "vida", "ima"]).arma.saltos).toBe(1));
test("golpe forte: cada ataque fere metade a mais", () => expect(escolher("forca", ["forca", "vida", "ima"]).arma.dano).toBe(1.5));
