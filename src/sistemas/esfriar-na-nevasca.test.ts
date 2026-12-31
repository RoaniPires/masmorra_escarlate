import { expect, test } from "vitest";
import { PULSO } from "../calculo/pulso";
import type { Components } from "../componentes/components";
import { createWorld } from "../mundo/world";
import { sistemaEsfriarNaNevasca } from "./esfriar-na-nevasca";

const DENTRO = { x: PULSO.raio + 0.3, z: 0 };
const FORA = { x: 0, z: PULSO.raio + 0.5 };

function nevasca(inimigo: Partial<Components>, pulso = true) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 0, z: 0 }, weapon: { timeLeft: PULSO.tique, interval: 0.4, shots: 1, pulse: pulso } });
  const alvo = world.add({ chase: 2, radius: 0.4, position: { ...DENTRO }, velocity: { x: 0, z: 0 }, health: { remaining: 9, immunity: 0 }, ...inimigo });
  /** Passa segundos em quadros de 0,1 s; a cada quadro a perseguição devolve a rapidez cheia. */
  const passar = (segundos: number) => {
    for (let t = 0; t < segundos - 1e-6; t += 0.1) {
      alvo.velocity.x = -2;
      sistemaEsfriarNaNevasca(world, { dt: 0.1, input: { x: 0, z: 0 }, random: () => 0.5 });
    }
  };
  return { world, target: alvo, passar };
}

test("quem fica dentro da nevasca vai ficando mais lento", () => {
  const { target, passar } = nevasca({});
  passar(0.5);
  const antes = target.velocity.x;
  passar(0.5);
  expect(antes).toBeLessThan(0);
  expect(antes).toBeGreaterThan(-2);
  expect(target.velocity.x).toBeGreaterThan(antes);
  expect(target.paralyzed).toBeUndefined();
});

test("depois do tempo seguido dentro, congela e para de vez", () => {
  const { target, passar } = nevasca({});
  passar(PULSO.ateCongelar);
  expect(target.paralyzed).toBeDefined();
  expect(target.velocity.x).toBe(0);
});

test("congelado, fica parado enquanto estiver dentro", () => {
  const { target, passar } = nevasca({ health: { remaining: 99, immunity: 0 } });
  passar(PULSO.ateCongelar + 3);
  expect(target.paralyzed).toBeDefined();
});

test("fora da nevasca, descongela devagar e volta a andar", () => {
  const { target, passar } = nevasca({ health: { remaining: 99, immunity: 0 } });
  passar(PULSO.ateCongelar);
  target.position.x = FORA.x;
  target.position.z = FORA.z;
  passar(0.5);
  expect(target.velocity.x).toBeGreaterThan(-2);
  passar(PULSO.degelo + 0.5);
  expect(target.paralyzed).toBeUndefined();
  expect(target.cold).toBeUndefined();
  expect(target.velocity.x).toBe(-2);
});

test("a nevasca tira 1,5 de vida por segundo de quem está dentro", () => {
  const { target, passar } = nevasca({});
  passar(2);
  expect(target.health?.remaining).toBe(6);
});

test("quem a nevasca mata some e deixa gema", () => {
  const { world, passar } = nevasca({ health: { remaining: 1, immunity: 0 } });
  passar(1);
  expect(world.with("chase").size).toBe(0);
  expect(world.with("gem").size).toBe(1);
});

test("quem está fora não esfria nem perde vida", () => {
  const { target, passar } = nevasca({ position: { ...FORA } });
  passar(2);
  expect(target.velocity.x).toBe(-2);
  expect(target.health?.remaining).toBe(9);
});

test("o chefe fica no máximo 50% mais lento e nunca congela", () => {
  const { target, passar } = nevasca({ boss: { total: 99 }, health: { remaining: 99, immunity: 0 } });
  passar(PULSO.ateCongelar + 1);
  expect(target.paralyzed).toBeUndefined();
  expect(target.velocity.x).toBeCloseTo(-2 * (1 - PULSO.lentidaoDoChefe));
});

test("sem o card, não há nevasca", () => {
  const { target, passar } = nevasca({}, false);
  passar(2);
  expect(target.velocity.x).toBe(-2);
  expect(target.health?.remaining).toBe(9);
});

test("com a nevasca maior, alcança mais longe", () => {
  const { world, target, passar } = nevasca({ position: { ...FORA } });
  for (const { weapon } of world.with("weapon")) weapon.pulseRadius = PULSO.raio + 1;
  passar(1);
  expect(target.velocity.x).toBeGreaterThan(-2);
});

test("com o frio cortante, congela antes do tempo normal", () => {
  const { world, target, passar } = nevasca({ health: { remaining: 99, immunity: 0 } });
  for (const { weapon } of world.with("weapon")) weapon.timeToFreeze = PULSO.ateCongelar - 0.5;
  passar(PULSO.ateCongelar - 0.5);
  expect(target.paralyzed).toBeDefined();
});

test("com o Golpe forte, a nevasca fere mais", () => {
  const { world, target, passar } = nevasca({});
  for (const { weapon } of world.with("weapon")) weapon.damage = 2;
  passar(1);
  expect(target.health?.remaining).toBe(6);
});
