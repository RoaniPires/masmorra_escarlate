import { expect, test } from "vitest";
import type { Arma, Melhoria } from "../componentes/componentes";
import { criarMundo } from "../mundo/mundo";
import { sistemaEscolherMelhoria } from "./escolher-melhoria";

function escolher(escolha: Melhoria | undefined, opcoes: Melhoria[] = ["cadencia", "rapidez", "vida", "tiros", "ima"]) {
  const mundo = criarMundo();
  const jogador = { rapidez: 6 };
  const arma: Arma = { falta: 0, intervalo: 0.4, tiros: 1 };
  const vida = { resta: 2, protecao: 0, maximo: 5 };
  const coleta = { alcance: 2 };
  mundo.add({ jogador, arma, vida, coleta, escolha: { opcoes } });
  sistemaEscolherMelhoria(mundo, { dt: 0, entrada: { x: 0, z: 0 }, escolha, sortear: () => 0 });
  return { jogador, arma, vida, coleta, pendente: mundo.with("escolha").size === 1 };
}

test("cadência: atira mais rápido", () => expect(escolher("cadencia").arma.intervalo).toBeLessThan(0.4));
test("rapidez: anda mais rápido", () => expect(escolher("rapidez").jogador.rapidez).toBeGreaterThan(6));
test("vida: ganha um de vida", () => expect(escolher("vida").vida.resta).toBe(3));
test("vida: o máximo de corações sobe de vez", () => expect(escolher("vida").vida.maximo).toBe(6));
test("tiros: um tiro a mais de cada vez", () => expect(escolher("tiros").arma.tiros).toBe(2));
test("ímã: puxa gemas de mais longe", () => expect(escolher("ima").coleta.alcance).toBeGreaterThan(2));
test("adaga mental: a arma passa a atirar adagas", () => expect(escolher("adaga", ["adaga", "vida", "ima"]).arma.adaga).toBe(true));

test("pulso glacial: a arma para de atirar e solta a nevasca", () => expect(escolher("pulso", ["pulso", "vida", "ima"]).arma.pulso).toBe(true));

test("escolher libera o jogo", () => expect(escolher("vida").pendente).toBe(false));

test("sem escolher, continua esperando", () => expect(escolher(undefined).pendente).toBe(true));

test("não vale escolher o que não foi oferecido", () => {
  const { pendente, vida } = escolher("vida", ["tiros", "ima", "rapidez"]);
  expect(pendente).toBe(true);
  expect(vida.resta).toBe(2);
});
