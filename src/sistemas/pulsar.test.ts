import { expect, test } from "vitest";
import { PULSO } from "../calculo/pulso";
import type { Componentes } from "../componentes/componentes";
import { criarMundo } from "../mundo/mundo";
import { sistemaPulsar } from "./pulsar";

const quadro = (dt: number, sorteio = 0.5) => ({ dt, entrada: { x: 0, z: 0 }, sortear: () => sorteio });

function nevasca(inimigos: Partial<Componentes>[], falta = 0) {
  const mundo = criarMundo();
  const arma = { falta, intervalo: 0.4, tiros: 1, pulso: true };
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, arma });
  const alvos = inimigos.map((i) => mundo.add({ persegue: 2, raio: 0.4, velocidade: { x: 1, z: 1 }, vida: { resta: 3, protecao: 0 }, posicao: { x: 1, z: 0 }, ...i }));
  return { mundo, arma, alvos, pulsar: (dt = 0.1, sorteio?: number) => sistemaPulsar(mundo, quadro(dt, sorteio)) };
}

test("a rajada tira 1 de vida de quem está dentro da nevasca e avisa", () => {
  const { mundo, alvos: [alvo], pulsar } = nevasca([{}]);
  pulsar();
  expect(alvo?.vida?.resta).toBe(2);
  expect([...mundo.with("evento")].map((e) => e.evento.tipo)).toContain("pulso");
});

test("quem encosta na borda leva; quem está fora, não", () => {
  const { alvos: [dentro, fora], pulsar } = nevasca([{ posicao: { x: PULSO.raio + 0.4, z: 0 } }, { posicao: { x: 0, z: PULSO.raio + 0.5 } }]);
  pulsar();
  expect(dentro?.vida?.resta).toBe(2);
  expect(fora?.vida?.resta).toBe(3);
});

test("quem sobrevive fica congelado por 1 s e para na hora", () => {
  const { alvos: [alvo], pulsar } = nevasca([{}]);
  pulsar();
  expect(alvo?.paralisado?.resta).toBe(PULSO.congela);
  expect(alvo?.velocidade).toEqual({ x: 0, z: 0 });
});

test("quem morre na rajada some e deixa gema", () => {
  const { mundo, pulsar } = nevasca([{ vida: { resta: 1, protecao: 0 } }]);
  pulsar();
  expect(mundo.with("persegue").size).toBe(0);
  expect(mundo.with("gema").size).toBe(1);
});

test("a rajada vem a cada 1,2 s", () => {
  const { alvos: [alvo], arma, pulsar } = nevasca([{ vida: { resta: 9, protecao: 0 } }]);
  pulsar();
  expect(arma.falta).toBeCloseTo(PULSO.intervalo);
  pulsar(1.1);
  expect(alvo?.vida?.resta).toBe(8);
  pulsar(0.1);
  expect(alvo?.vida?.resta).toBe(7);
});

test("sem o card, não há rajada", () => {
  const { mundo, alvos: [alvo], arma } = nevasca([{}]);
  arma.pulso = false;
  sistemaPulsar(mundo, quadro(0.1));
  expect(alvo?.vida?.resta).toBe(3);
});

test.each([
  [0.5, false],
  [0.96, true],
])("no chefe, a rajada deixa lento e só congela num 20 no d20 (sorteio %d)", (sorteio, congela) => {
  const { alvos: [chefe], pulsar } = nevasca([{ chefe: { total: 30 }, vida: { resta: 30, protecao: 0 } }]);
  pulsar(0.1, sorteio);
  expect(chefe?.vida?.resta).toBe(29);
  expect(chefe?.paralisado !== undefined).toBe(congela);
  expect(chefe?.lento?.resta).toBe(congela ? undefined : PULSO.tempoLento);
});
