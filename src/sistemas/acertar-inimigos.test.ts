import { expect, test } from "vitest";
import { ADAGA } from "../calculo/adaga";
import { CORACAO } from "../calculo/chefe";
import type { Components } from "../componentes/components";
import { CHANCE_DE_CORACAO, ESCARAVELHO, ESPERA_DO_CORACAO } from "../calculo/inimigos";
import { createWorld } from "../mundo/world";
import { sistemaAcertarInimigos } from "./acertar-inimigos";

const quadro = (sorteio = 0.99) => ({ dt: 0.1, input: { x: 0, z: 0 }, random: () => sorteio });

function disparar(tiros: number, inimigos: { x: number; z: number }[]) {
  const world = createWorld();
  for (let i = 0; i < tiros; i++) world.add({ shot: true, position: { x: 0, z: 0 } });
  for (const posicao of inimigos) world.add({ chase: 2, radius: 0.4, position: posicao });
  sistemaAcertarInimigos(world, quadro());
  return { shots: world.with("shot").size, inimigos: world.with("chase").size };
}

test("o tiro que encosta mata o inimigo e some", () => {
  expect(disparar(1, [{ x: 0.4, z: 0 }])).toEqual({ shots: 0, inimigos: 0 });
});

test("o tiro que passa longe não faz nada", () => {
  expect(disparar(1, [{ x: 2, z: 0 }])).toEqual({ shots: 1, inimigos: 1 });
});

test("um tiro mata um inimigo só", () => {
  expect(disparar(1, [{ x: 0.4, z: 0 }, { x: -0.4, z: 0 }])).toEqual({ shots: 0, inimigos: 1 });
});

test("dois tiros no mesmo inimigo gastam um tiro só", () => {
  expect(disparar(2, [{ x: 0.4, z: 0 }])).toEqual({ shots: 1, inimigos: 0 });
});

test("cada inimigo morto conta um ponto", () => {
  const world = createWorld();
  const placar = { kills: 3 };
  world.add({ score: placar });
  world.add({ shot: true, position: { x: 0, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 } });
  sistemaAcertarInimigos(world, quadro());
  expect(placar.kills).toBe(4);
});

test("o inimigo morto deixa uma gema onde estava", () => {
  const world = createWorld();
  world.add({ shot: true, position: { x: 3, z: 2 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 3, z: 2 } });
  sistemaAcertarInimigos(world, quadro());
  const gemas = world.with("gem", "position");
  expect(gemas.size).toBe(1);
  expect(gemas.first?.position).toEqual({ x: 3, z: 2 });
});

test("inimigo resistente aguenta mais de um tiro", () => {
  const world = createWorld();
  const placar = { kills: 0 };
  const vida = { remaining: 2, immunity: 0 };
  world.add({ score: placar });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, health: vida });
  const atingir = () => {
    world.add({ shot: true, position: { x: 0, z: 0 } });
    sistemaAcertarInimigos(world, quadro());
  };

  atingir();
  expect(vida.remaining).toBe(1);
  expect(world.with("shot").size).toBe(0);
  expect(placar.kills).toBe(0);

  atingir();
  expect(world.with("chase").size).toBe(0);
  expect(placar.kills).toBe(1);
});

test("inimigo maior é atingido de mais longe", () => {
  const world = createWorld();
  world.add({ shot: true, position: { x: 0.9, z: 0 } });
  world.add({ chase: 2, radius: 0.75, position: { x: 0, z: 0 } });
  sistemaAcertarInimigos(world, quadro());
  expect(world.with("chase").size).toBe(0);
});

test("inimigo que vale mais deixa mais gemas", () => {
  const world = createWorld();
  world.add({ shot: true, position: { x: 0, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, reward: 3 });
  sistemaAcertarInimigos(world, quadro());
  expect(world.with("gem").size).toBe(3);
});

test("avisa quando fere e quando mata", () => {
  const avisos = (resta: number) => {
    const world = createWorld();
    world.add({ shot: true, position: { x: 1, z: 0 } });
    world.add({ chase: 2, radius: 0.4, position: { x: 1, z: 0 }, health: { remaining: resta, immunity: 0 }, appearance: "brute" });
    sistemaAcertarInimigos(world, quadro());
    return [...world.with("event", "position")].map(({ event, position }) => ({ ...event, x: position.x }));
  };
  expect(avisos(2)).toMatchObject([{ kind: "hit", x: 1 }]);
  expect(avisos(1)).toMatchObject([{ kind: "death", who: "brute", x: 1 }]);
});

function matar(sorteio: number, vida: { remaining: number; max: number }, coracaoNoChao = false) {
  const world = createWorld();
  world.add({ player: { speed: 6 }, position: { x: 9, z: 9 }, health: { ...vida, immunity: 0 } });
  if (coracaoNoChao) world.add({ heart: true, position: { x: 5, z: 5 } });
  world.add({ shot: true, position: { x: 0, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0.4, z: 0 }, reward: 3 });
  sistemaAcertarInimigos(world, quadro(sorteio));
  return { gemas: world.with("gem").size, coracoes: world.with("heart").size };
}

test("faltando vida, raramente o monstro deixa um coração no lugar das gemas", () => {
  expect(matar(CHANCE_DE_CORACAO / 2, { remaining: 3, max: 5 })).toEqual({ gemas: 0, coracoes: 1 });
});

test("quase sempre, deixa as gemas", () => {
  expect(matar(CHANCE_DE_CORACAO * 2, { remaining: 3, max: 5 })).toEqual({ gemas: 3, coracoes: 0 });
});

test("com a vida cheia, nunca deixa coração", () => {
  expect(matar(0, { remaining: 5, max: 5 })).toEqual({ gemas: 3, coracoes: 0 });
});

test("com um coração já no chão, não deixa outro", () => {
  expect(matar(0, { remaining: 3, max: 5 }, true)).toEqual({ gemas: 3, coracoes: 1 });
});

function matarViva(tamanho: number) {
  const world = createWorld();
  const placar = { kills: 0 };
  world.add({ score: placar });
  world.add({ shot: true, position: { x: 0, z: 0 } });
  world.add({ chase: 2, radius: 0.8, position: { x: 0, z: 0 }, health: { remaining: 1, immunity: 0 }, jellyfish: { size: tamanho, strength: 9 }, appearance: "jellyfish" });
  sistemaAcertarInimigos(world, quadro());
  return { world, score: placar };
}

test("a água-viva que morre não some: para e começa a se dividir", () => {
  const { world, score } = matarViva(0);
  const viva = world.with("jellyfish", "mitosis").first;
  expect(viva).toBeDefined();
  expect(viva?.chase).toBeUndefined();
  expect(score.kills).toBe(1);
  expect(world.with("gem").size).toBeGreaterThan(0);
});

test("a menor água-viva não se divide: morre de vez", () => {
  const { world } = matarViva(2);
  expect(world.with("jellyfish").size).toBe(0);
});

function atirarNoEscaravelho(tiroEm: { x: number; z: number }, velocidade: { x: number; z: number }, pa = 5) {
  const world = createWorld();
  const vida = { remaining: 10, immunity: 0 };
  const tiro = world.add({ shot: true, position: tiroEm, velocity: velocidade });
  const besouro = world.add({ chase: 1.8, radius: 1.1, position: { x: 0, z: 0 }, health: vida, scarab: { heading: 0 }, shovel: { remaining: pa, total: 5 } });
  sistemaAcertarInimigos(world, quadro(0.5));
  return { world, shot: tiro, besouro, health: vida };
}

test("o tiro que vem de frente bate na pá e volta, sem ferir", () => {
  const { world, shot, besouro, health } = atirarNoEscaravelho({ x: 0, z: 1.2 }, { x: 0, z: -12 });
  expect(world.has(shot)).toBe(true);
  expect(shot.velocity.z).toBeGreaterThan(0);
  expect(shot.reflected).toBe(true);
  expect(health.remaining).toBe(10);
  expect(besouro.shovel?.remaining).toBe(4);
});

test("o tiro por trás acerta o corpo", () => {
  const { world, shot, health } = atirarNoEscaravelho({ x: 0, z: -1.2 }, { x: 0, z: 12 });
  expect(world.has(shot)).toBe(false);
  expect(health.remaining).toBe(9);
});

test("o tiro devolvido não acerta escaravelho, mas acerta os outros", () => {
  const world = createWorld();
  const vida = { remaining: 10, immunity: 0 };
  world.add({ shot: true, reflected: true, position: { x: 0, z: -1.2 }, velocity: { x: 0, z: 12 } });
  world.add({ chase: 1.8, radius: 1.1, position: { x: 0, z: 0 }, health: vida, scarab: { heading: 0 }, shovel: { remaining: 5, total: 5 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0.3, z: -1.2 } });
  sistemaAcertarInimigos(world, quadro());
  expect(vida.remaining).toBe(10);
  expect(world.with("chase").size).toBe(1);
});

test("quando a pá quebra, o escaravelho fica lento e sem pá", () => {
  const { besouro } = atirarNoEscaravelho({ x: 0, z: 1.2 }, { x: 0, z: -12 }, 1);
  expect(besouro.shovel).toBeUndefined();
  expect(besouro.chase).toBe(ESCARAVELHO.ferido);
});

test("o Lorde que cai deixa o Coração da Tormenta no lugar, que também é chefe", () => {
  const world = createWorld();
  world.add({ shot: true, position: { x: 2, z: 2 } });
  world.add({ chase: 1.6, radius: 1.4, position: { x: 2, z: 2 }, health: { remaining: 1, immunity: 0 }, boss: { total: 300 }, lord: { lap: 1 }, appearance: "lord" });
  sistemaAcertarInimigos(world, quadro());
  expect(world.with("lord").size).toBe(0);
  const coracao = world.with("stormHeart", "boss", "health", "position").first;
  expect(coracao?.stormHeart).toEqual({ remaining: CORACAO.dura, total: 300, lap: 1 });
  expect(coracao?.health.remaining).toBe(Math.round(300 * CORACAO.fracao));
  expect(coracao?.position).toEqual({ x: 2, z: 2 });
});

test("o Coração da Tormenta não passa do que a arma do jogador destrói a tempo", () => {
  const world = createWorld();
  world.add({ player: { speed: 6 }, weapon: { timeLeft: 0, interval: 0.33, shots: 1, pulse: true } });
  world.add({ shot: true, position: { x: 2, z: 2 } });
  world.add({ chase: 1.6, radius: 1.4, position: { x: 2, z: 2 }, health: { remaining: 1, immunity: 0 }, boss: { total: 300 }, lord: { lap: 1 }, appearance: "lord" });
  sistemaAcertarInimigos(world, quadro());
  const resta = world.with("stormHeart", "health").first?.health.remaining ?? 0;
  expect(resta).toBeGreaterThan(0);
  expect(resta / 1.5).toBeLessThan(CORACAO.dura);
});

test("o Guardião que cai também deixa o Coração da Tormenta, na volta em que veio", () => {
  const world = createWorld();
  world.add({ clock: { seconds: 500, bosses: 3, defeated: 2, nextBossAt: Infinity } });
  world.add({ shot: true, position: { x: 2, z: 2 } });
  world.add({ chase: 1.6, radius: 1.5, position: { x: 2, z: 2 }, health: { remaining: 1, immunity: 0 }, boss: { total: 300 }, appearance: "boss" });
  sistemaAcertarInimigos(world, quadro());
  expect(world.with("stormHeart").first?.stormHeart).toEqual({ remaining: CORACAO.dura, total: 300, lap: 2 });
});

test("o Coração da Tormenta destruído não deixa outro", () => {
  const world = createWorld();
  world.add({ shot: true, position: { x: 2, z: 2 } });
  world.add({ chase: 0, radius: 1, position: { x: 2, z: 2 }, health: { remaining: 1, immunity: 0 }, boss: { total: 40 }, stormHeart: { remaining: 5, total: 100, lap: 0 } });
  sistemaAcertarInimigos(world, quadro());
  expect(world.with("boss").size).toBe(0);
});

test("enquanto o Coração bate, o monstro comum aguenta mais; o próprio Coração, não", () => {
  const world = createWorld();
  const comum = { remaining: 10, immunity: 0 };
  const coracao = { remaining: 10, immunity: 0 };
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, health: comum });
  world.add({ chase: 0, radius: 1, position: { x: 9, z: 0 }, health: coracao, boss: { total: 40 }, stormHeart: { remaining: 5, total: 100, lap: 0 } });
  for (const x of [0, 9]) world.add({ shot: true, position: { x, z: 0 } });
  sistemaAcertarInimigos(world, quadro());
  expect(comum.remaining).toBeCloseTo(10 - 1 / CORACAO.couraca);
  expect(coracao.remaining).toBe(9);
});

function matarComRelogio(ultimoCoracao?: number) {
  const world = createWorld();
  const relogio = { seconds: 100, bosses: 0, defeated: 0, nextBossAt: 120, ...(ultimoCoracao === undefined ? {} : { lastHeartAt: ultimoCoracao }) };
  world.add({ clock: relogio });
  world.add({ player: { speed: 6 }, position: { x: 9, z: 9 }, health: { remaining: 3, max: 5, immunity: 0 } });
  world.add({ shot: true, position: { x: 0, z: 0 } });
  world.add({ chase: 2, radius: 0.4, position: { x: 0.4, z: 0 }, reward: 3 });
  sistemaAcertarInimigos(world, quadro(0));
  return { clock: relogio, coracoes: world.with("heart").size };
}

test("um coração não cai antes de passar a espera desde o último", () => {
  expect(matarComRelogio(100 - ESPERA_DO_CORACAO + 1).coracoes).toBe(0);
});

test("passada a espera, pode cair de novo, e o relógio anota quando", () => {
  const { clock, coracoes } = matarComRelogio(100 - ESPERA_DO_CORACAO - 1);
  expect(coracoes).toBe(1);
  expect(clock.lastHeartAt).toBe(100);
});

test("o primeiro coração da partida não espera nada", () => {
  expect(matarComRelogio().coracoes).toBe(1);
});

function adagar(inimigo: Partial<Components>, sorteio = 0.5) {
  const world = createWorld();
  const alvo = world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, velocity: { x: 2, z: 1 }, health: { remaining: 1, immunity: 0 }, ...inimigo });
  const acertar = () => {
    world.add({ shot: true, dagger: true, position: { x: 0, z: 0 } });
    sistemaAcertarInimigos(world, quadro(sorteio));
  };
  return { world, target: alvo, acertar };
}

test("a adaga fere igual à estrela: o inimigo de 1 de vida cai na primeira", () => {
  const { world, acertar } = adagar({});
  acertar();
  expect(world.with("chase").size).toBe(0);
});

test("o bruto de 4 de vida aguenta 3 adagas e cai na 4ª", () => {
  const { world, acertar } = adagar({ health: { remaining: 4, immunity: 0 } });
  for (let i = 0; i < 3; i++) acertar();
  expect(world.with("chase").size).toBe(1);
  acertar();
  expect(world.with("chase").size).toBe(0);
});

test("a adaga paralisa quem acerta e ele para na hora", () => {
  const { target, acertar } = adagar({ health: { remaining: 2, immunity: 0 } });
  acertar();
  expect(target.paralyzed).toEqual({ remaining: ADAGA.paralisia });
  expect(target.velocity).toEqual({ x: 0, z: 0 });
});

test("a paralisia não renova: a adaga em quem já está paralisado só fere", () => {
  const { target, acertar } = adagar({ health: { remaining: 2, immunity: 0 }, paralyzed: { remaining: 0.1 } });
  acertar();
  expect(target.paralyzed).toEqual({ remaining: 0.1 });
  expect(target.health?.remaining).toBeCloseTo(1);
});

test("a estrela não paralisa", () => {
  const world = createWorld();
  const alvo = world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, health: { remaining: 2, immunity: 0 } });
  world.add({ shot: true, position: { x: 0, z: 0 } });
  sistemaAcertarInimigos(world, quadro(0.99));
  expect(alvo.paralyzed).toBeUndefined();
});

test.each([
  [0.95, true],
  [0.94, false],
])("no chefe, a adaga só paralisa num 20 no d20 (sorteio %d)", (sorteio, paralisa) => {
  const { target, acertar } = adagar({ health: { remaining: 30, immunity: 0 }, boss: { total: 30 } }, sorteio);
  acertar();
  expect(target.paralyzed !== undefined).toBe(paralisa);
});

test("o tiro com mais dano tira mais vida", () => {
  const world = createWorld();
  const vida = { remaining: 4, immunity: 0 };
  world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, health: vida });
  world.add({ shot: true, damage: 1.5, position: { x: 0, z: 0 } });
  sistemaAcertarInimigos(world, quadro());
  expect(vida.remaining).toBe(2.5);
});

function ricochetear(resta: number, outros: { x: number; z: number }[]) {
  const world = createWorld();
  const primeiro = world.add({ chase: 2, radius: 0.4, position: { x: 0, z: 0 }, health: { remaining: 9, immunity: 0 } });
  const vizinhos = outros.map((posicao) => world.add({ chase: 2, radius: 0.4, position: posicao, health: { remaining: 9, immunity: 0 } }));
  world.add({ shot: true, dagger: true, damage: 1.5, appearance: "dagger", position: { x: -0.3, z: 0 }, velocity: { x: 10, z: 0 }, bounce: { remaining: resta, wounded: [] } });
  sistemaAcertarInimigos(world, quadro());
  return { world, primeiro, vizinhos };
}

test("o tiro que ricocheteia fere e salta para o inimigo mais próximo do que acertou", () => {
  const { world, primeiro, vizinhos } = ricochetear(1, [{ x: 0, z: 5 }, { x: 0, z: 3 }]);
  expect(primeiro.health?.remaining).toBe(7.5);
  const tiros = [...world.with("shot", "homing", "bounce", "velocity")];
  expect(tiros).toHaveLength(1);
  const [tiro] = tiros;
  expect(tiro?.homing.target).toBe(vizinhos[1]);
  expect(tiro?.bounce).toEqual({ remaining: 0, wounded: [primeiro] });
  expect(tiro?.dagger).toBe(true);
  expect(tiro?.damage).toBe(1.5);
  expect(Math.hypot(tiro?.velocity.x ?? 0, tiro?.velocity.z ?? 0)).toBeCloseTo(10);
});

test("depois do último salto, o tiro some", () => {
  expect(ricochetear(0, [{ x: 0, z: 3 }]).world.with("shot").size).toBe(0);
});

test("sem ninguém por perto, o tiro não salta", () => {
  expect(ricochetear(2, [{ x: 0, z: 20 }]).world.with("shot").size).toBe(0);
});

test("o tiro que saltou não fere de novo quem ele já feriu", () => {
  const { world, primeiro } = ricochetear(2, [{ x: 0, z: 3 }]);
  sistemaAcertarInimigos(world, quadro());
  expect(primeiro.health?.remaining).toBe(7.5);
  expect(world.with("shot").size).toBe(1);
});
