import { expect, test } from "vitest";
import { PULSO } from "../calculo/pulso";
import type { Componentes } from "../componentes/componentes";
import { criarMundo } from "../mundo/mundo";
import { sistemaEsfriarNaNevasca } from "./esfriar-na-nevasca";

const DENTRO = { x: PULSO.raio + 0.3, z: 0 };
const FORA = { x: 0, z: PULSO.raio + 0.5 };

function nevasca(inimigo: Partial<Componentes>, pulso = true) {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 0, z: 0 }, arma: { falta: PULSO.tique, intervalo: 0.4, tiros: 1, pulso } });
  const alvo = mundo.add({ persegue: 2, raio: 0.4, posicao: { ...DENTRO }, velocidade: { x: 0, z: 0 }, vida: { resta: 9, protecao: 0 }, ...inimigo });
  /** Passa segundos em quadros de 0,1 s; a cada quadro a perseguição devolve a rapidez cheia. */
  const passar = (segundos: number) => {
    for (let t = 0; t < segundos - 1e-6; t += 0.1) {
      alvo.velocidade.x = -2;
      sistemaEsfriarNaNevasca(mundo, { dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => 0.5 });
    }
  };
  return { mundo, alvo, passar };
}

test("quem fica dentro da nevasca vai ficando mais lento", () => {
  const { alvo, passar } = nevasca({});
  passar(0.5);
  const antes = alvo.velocidade.x;
  passar(0.5);
  expect(antes).toBeLessThan(0);
  expect(antes).toBeGreaterThan(-2);
  expect(alvo.velocidade.x).toBeGreaterThan(antes);
  expect(alvo.paralisado).toBeUndefined();
});

test("depois do tempo seguido dentro, congela e para de vez", () => {
  const { alvo, passar } = nevasca({});
  passar(PULSO.ateCongelar);
  expect(alvo.paralisado).toBeDefined();
  expect(alvo.velocidade.x).toBe(0);
});

test("congelado, fica parado enquanto estiver dentro", () => {
  const { alvo, passar } = nevasca({ vida: { resta: 99, protecao: 0 } });
  passar(PULSO.ateCongelar + 3);
  expect(alvo.paralisado).toBeDefined();
});

test("fora da nevasca, descongela devagar e volta a andar", () => {
  const { alvo, passar } = nevasca({ vida: { resta: 99, protecao: 0 } });
  passar(PULSO.ateCongelar);
  alvo.posicao.x = FORA.x;
  alvo.posicao.z = FORA.z;
  passar(0.5);
  expect(alvo.velocidade.x).toBeGreaterThan(-2);
  passar(PULSO.degelo + 0.5);
  expect(alvo.paralisado).toBeUndefined();
  expect(alvo.frio).toBeUndefined();
  expect(alvo.velocidade.x).toBe(-2);
});

test("a nevasca tira 1,5 de vida por segundo de quem está dentro", () => {
  const { alvo, passar } = nevasca({});
  passar(2);
  expect(alvo.vida?.resta).toBe(6);
});

test("quem a nevasca mata some e deixa gema", () => {
  const { mundo, passar } = nevasca({ vida: { resta: 1, protecao: 0 } });
  passar(1);
  expect(mundo.with("persegue").size).toBe(0);
  expect(mundo.with("gema").size).toBe(1);
});

test("quem está fora não esfria nem perde vida", () => {
  const { alvo, passar } = nevasca({ posicao: { ...FORA } });
  passar(2);
  expect(alvo.velocidade.x).toBe(-2);
  expect(alvo.vida?.resta).toBe(9);
});

test("o chefe fica no máximo 50% mais lento e nunca congela", () => {
  const { alvo, passar } = nevasca({ chefe: { total: 99 }, vida: { resta: 99, protecao: 0 } });
  passar(PULSO.ateCongelar + 1);
  expect(alvo.paralisado).toBeUndefined();
  expect(alvo.velocidade.x).toBeCloseTo(-2 * (1 - PULSO.lentidaoDoChefe));
});

test("sem o card, não há nevasca", () => {
  const { alvo, passar } = nevasca({}, false);
  passar(2);
  expect(alvo.velocidade.x).toBe(-2);
  expect(alvo.vida?.resta).toBe(9);
});

test("com a nevasca maior, alcança mais longe", () => {
  const { mundo, alvo, passar } = nevasca({ posicao: { ...FORA } });
  for (const { arma } of mundo.with("arma")) arma.raioDoPulso = PULSO.raio + 1;
  passar(1);
  expect(alvo.velocidade.x).toBeGreaterThan(-2);
});

test("com o frio cortante, congela antes do tempo normal", () => {
  const { mundo, alvo, passar } = nevasca({ vida: { resta: 99, protecao: 0 } });
  for (const { arma } of mundo.with("arma")) arma.ateCongelar = PULSO.ateCongelar - 0.5;
  passar(PULSO.ateCongelar - 0.5);
  expect(alvo.paralisado).toBeDefined();
});

test("com o Golpe forte, a nevasca fere mais", () => {
  const { mundo, alvo, passar } = nevasca({});
  for (const { arma } of mundo.with("arma")) arma.dano = 2;
  passar(1);
  expect(alvo.vida?.resta).toBe(6);
});
