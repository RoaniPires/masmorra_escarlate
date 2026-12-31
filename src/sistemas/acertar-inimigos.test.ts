import { expect, test } from "vitest";
import { ADAGA } from "../calculo/adaga";
import { CORACAO } from "../calculo/chefe";
import type { Componentes } from "../componentes/componentes";
import { CHANCE_DE_CORACAO, ESCARAVELHO, ESPERA_DO_CORACAO } from "../calculo/inimigos";
import { criarMundo } from "../mundo/mundo";
import { sistemaAcertarInimigos } from "./acertar-inimigos";

const quadro = (sorteio = 0.99) => ({ dt: 0.1, entrada: { x: 0, z: 0 }, sortear: () => sorteio });

function disparar(tiros: number, inimigos: { x: number; z: number }[]) {
  const mundo = criarMundo();
  for (let i = 0; i < tiros; i++) mundo.add({ tiro: true, posicao: { x: 0, z: 0 } });
  for (const posicao of inimigos) mundo.add({ persegue: 2, raio: 0.4, posicao });
  sistemaAcertarInimigos(mundo, quadro());
  return { tiros: mundo.with("tiro").size, inimigos: mundo.with("persegue").size };
}

test("o tiro que encosta mata o inimigo e some", () => {
  expect(disparar(1, [{ x: 0.4, z: 0 }])).toEqual({ tiros: 0, inimigos: 0 });
});

test("o tiro que passa longe não faz nada", () => {
  expect(disparar(1, [{ x: 2, z: 0 }])).toEqual({ tiros: 1, inimigos: 1 });
});

test("um tiro mata um inimigo só", () => {
  expect(disparar(1, [{ x: 0.4, z: 0 }, { x: -0.4, z: 0 }])).toEqual({ tiros: 0, inimigos: 1 });
});

test("dois tiros no mesmo inimigo gastam um tiro só", () => {
  expect(disparar(2, [{ x: 0.4, z: 0 }])).toEqual({ tiros: 1, inimigos: 0 });
});

test("cada inimigo morto conta um ponto", () => {
  const mundo = criarMundo();
  const placar = { mortos: 3 };
  mundo.add({ placar });
  mundo.add({ tiro: true, posicao: { x: 0, z: 0 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: 0 } });
  sistemaAcertarInimigos(mundo, quadro());
  expect(placar.mortos).toBe(4);
});

test("o inimigo morto deixa uma gema onde estava", () => {
  const mundo = criarMundo();
  mundo.add({ tiro: true, posicao: { x: 3, z: 2 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 3, z: 2 } });
  sistemaAcertarInimigos(mundo, quadro());
  const gemas = mundo.with("gema", "posicao");
  expect(gemas.size).toBe(1);
  expect(gemas.first?.posicao).toEqual({ x: 3, z: 2 });
});

test("inimigo resistente aguenta mais de um tiro", () => {
  const mundo = criarMundo();
  const placar = { mortos: 0 };
  const vida = { resta: 2, protecao: 0 };
  mundo.add({ placar });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: 0 }, vida });
  const atingir = () => {
    mundo.add({ tiro: true, posicao: { x: 0, z: 0 } });
    sistemaAcertarInimigos(mundo, quadro());
  };

  atingir();
  expect(vida.resta).toBe(1);
  expect(mundo.with("tiro").size).toBe(0);
  expect(placar.mortos).toBe(0);

  atingir();
  expect(mundo.with("persegue").size).toBe(0);
  expect(placar.mortos).toBe(1);
});

test("inimigo maior é atingido de mais longe", () => {
  const mundo = criarMundo();
  mundo.add({ tiro: true, posicao: { x: 0.9, z: 0 } });
  mundo.add({ persegue: 2, raio: 0.75, posicao: { x: 0, z: 0 } });
  sistemaAcertarInimigos(mundo, quadro());
  expect(mundo.with("persegue").size).toBe(0);
});

test("inimigo que vale mais deixa mais gemas", () => {
  const mundo = criarMundo();
  mundo.add({ tiro: true, posicao: { x: 0, z: 0 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: 0 }, recompensa: 3 });
  sistemaAcertarInimigos(mundo, quadro());
  expect(mundo.with("gema").size).toBe(3);
});

test("avisa quando fere e quando mata", () => {
  const avisos = (resta: number) => {
    const mundo = criarMundo();
    mundo.add({ tiro: true, posicao: { x: 1, z: 0 } });
    mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 1, z: 0 }, vida: { resta, protecao: 0 }, aparencia: "bruto" });
    sistemaAcertarInimigos(mundo, quadro());
    return [...mundo.with("evento", "posicao")].map(({ evento, posicao }) => ({ ...evento, x: posicao.x }));
  };
  expect(avisos(2)).toMatchObject([{ tipo: "acerto", x: 1 }]);
  expect(avisos(1)).toMatchObject([{ tipo: "morte", quem: "bruto", x: 1 }]);
});

function matar(sorteio: number, vida: { resta: number; maximo: number }, coracaoNoChao = false) {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 9, z: 9 }, vida: { ...vida, protecao: 0 } });
  if (coracaoNoChao) mundo.add({ coracao: true, posicao: { x: 5, z: 5 } });
  mundo.add({ tiro: true, posicao: { x: 0, z: 0 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0.4, z: 0 }, recompensa: 3 });
  sistemaAcertarInimigos(mundo, quadro(sorteio));
  return { gemas: mundo.with("gema").size, coracoes: mundo.with("coracao").size };
}

test("faltando vida, raramente o monstro deixa um coração no lugar das gemas", () => {
  expect(matar(CHANCE_DE_CORACAO / 2, { resta: 3, maximo: 5 })).toEqual({ gemas: 0, coracoes: 1 });
});

test("quase sempre, deixa as gemas", () => {
  expect(matar(CHANCE_DE_CORACAO * 2, { resta: 3, maximo: 5 })).toEqual({ gemas: 3, coracoes: 0 });
});

test("com a vida cheia, nunca deixa coração", () => {
  expect(matar(0, { resta: 5, maximo: 5 })).toEqual({ gemas: 3, coracoes: 0 });
});

test("com um coração já no chão, não deixa outro", () => {
  expect(matar(0, { resta: 3, maximo: 5 }, true)).toEqual({ gemas: 3, coracoes: 1 });
});

function matarViva(tamanho: number) {
  const mundo = criarMundo();
  const placar = { mortos: 0 };
  mundo.add({ placar });
  mundo.add({ tiro: true, posicao: { x: 0, z: 0 } });
  mundo.add({ persegue: 2, raio: 0.8, posicao: { x: 0, z: 0 }, vida: { resta: 1, protecao: 0 }, aguaViva: { tamanho, forca: 9 }, aparencia: "viva" });
  sistemaAcertarInimigos(mundo, quadro());
  return { mundo, placar };
}

test("a água-viva que morre não some: para e começa a se dividir", () => {
  const { mundo, placar } = matarViva(0);
  const viva = mundo.with("aguaViva", "mitose").first;
  expect(viva).toBeDefined();
  expect(viva?.persegue).toBeUndefined();
  expect(placar.mortos).toBe(1);
  expect(mundo.with("gema").size).toBeGreaterThan(0);
});

test("a menor água-viva não se divide: morre de vez", () => {
  const { mundo } = matarViva(2);
  expect(mundo.with("aguaViva").size).toBe(0);
});

function atirarNoEscaravelho(tiroEm: { x: number; z: number }, velocidade: { x: number; z: number }, pa = 5) {
  const mundo = criarMundo();
  const vida = { resta: 10, protecao: 0 };
  const tiro = mundo.add({ tiro: true, posicao: tiroEm, velocidade });
  const besouro = mundo.add({ persegue: 1.8, raio: 1.1, posicao: { x: 0, z: 0 }, vida, escaravelho: { rumo: 0 }, pa: { resta: pa, total: 5 } });
  sistemaAcertarInimigos(mundo, quadro(0.5));
  return { mundo, tiro, besouro, vida };
}

test("o tiro que vem de frente bate na pá e volta, sem ferir", () => {
  const { mundo, tiro, besouro, vida } = atirarNoEscaravelho({ x: 0, z: 1.2 }, { x: 0, z: -12 });
  expect(mundo.has(tiro)).toBe(true);
  expect(tiro.velocidade.z).toBeGreaterThan(0);
  expect(tiro.refletido).toBe(true);
  expect(vida.resta).toBe(10);
  expect(besouro.pa?.resta).toBe(4);
});

test("o tiro por trás acerta o corpo", () => {
  const { mundo, tiro, vida } = atirarNoEscaravelho({ x: 0, z: -1.2 }, { x: 0, z: 12 });
  expect(mundo.has(tiro)).toBe(false);
  expect(vida.resta).toBe(9);
});

test("o tiro devolvido não acerta escaravelho, mas acerta os outros", () => {
  const mundo = criarMundo();
  const vida = { resta: 10, protecao: 0 };
  mundo.add({ tiro: true, refletido: true, posicao: { x: 0, z: -1.2 }, velocidade: { x: 0, z: 12 } });
  mundo.add({ persegue: 1.8, raio: 1.1, posicao: { x: 0, z: 0 }, vida, escaravelho: { rumo: 0 }, pa: { resta: 5, total: 5 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0.3, z: -1.2 } });
  sistemaAcertarInimigos(mundo, quadro());
  expect(vida.resta).toBe(10);
  expect(mundo.with("persegue").size).toBe(1);
});

test("quando a pá quebra, o escaravelho fica lento e sem pá", () => {
  const { besouro } = atirarNoEscaravelho({ x: 0, z: 1.2 }, { x: 0, z: -12 }, 1);
  expect(besouro.pa).toBeUndefined();
  expect(besouro.persegue).toBe(ESCARAVELHO.ferido);
});

test("o Lorde que cai deixa o Coração da Tormenta no lugar, que também é chefe", () => {
  const mundo = criarMundo();
  mundo.add({ tiro: true, posicao: { x: 2, z: 2 } });
  mundo.add({ persegue: 1.6, raio: 1.4, posicao: { x: 2, z: 2 }, vida: { resta: 1, protecao: 0 }, chefe: { total: 300 }, lorde: { volta: 1 }, aparencia: "lorde" });
  sistemaAcertarInimigos(mundo, quadro());
  expect(mundo.with("lorde").size).toBe(0);
  const coracao = mundo.with("coracaoTormenta", "chefe", "vida", "posicao").first;
  expect(coracao?.coracaoTormenta).toEqual({ resta: CORACAO.dura, total: 300, volta: 1 });
  expect(coracao?.vida.resta).toBe(Math.round(300 * CORACAO.fracao));
  expect(coracao?.posicao).toEqual({ x: 2, z: 2 });
});

test("o Coração da Tormenta não passa do que a arma do jogador destrói a tempo", () => {
  const mundo = criarMundo();
  mundo.add({ jogador: { rapidez: 6 }, arma: { falta: 0, intervalo: 0.33, tiros: 1, pulso: true } });
  mundo.add({ tiro: true, posicao: { x: 2, z: 2 } });
  mundo.add({ persegue: 1.6, raio: 1.4, posicao: { x: 2, z: 2 }, vida: { resta: 1, protecao: 0 }, chefe: { total: 300 }, lorde: { volta: 1 }, aparencia: "lorde" });
  sistemaAcertarInimigos(mundo, quadro());
  const resta = mundo.with("coracaoTormenta", "vida").first?.vida.resta ?? 0;
  expect(resta).toBeGreaterThan(0);
  expect(resta / 1.5).toBeLessThan(CORACAO.dura);
});

test("o Guardião que cai também deixa o Coração da Tormenta, na volta em que veio", () => {
  const mundo = criarMundo();
  mundo.add({ relogio: { segundos: 500, chefes: 3, derrotados: 2, proximoChefe: Infinity } });
  mundo.add({ tiro: true, posicao: { x: 2, z: 2 } });
  mundo.add({ persegue: 1.6, raio: 1.5, posicao: { x: 2, z: 2 }, vida: { resta: 1, protecao: 0 }, chefe: { total: 300 }, aparencia: "chefe" });
  sistemaAcertarInimigos(mundo, quadro());
  expect(mundo.with("coracaoTormenta").first?.coracaoTormenta).toEqual({ resta: CORACAO.dura, total: 300, volta: 2 });
});

test("o Coração da Tormenta destruído não deixa outro", () => {
  const mundo = criarMundo();
  mundo.add({ tiro: true, posicao: { x: 2, z: 2 } });
  mundo.add({ persegue: 0, raio: 1, posicao: { x: 2, z: 2 }, vida: { resta: 1, protecao: 0 }, chefe: { total: 40 }, coracaoTormenta: { resta: 5, total: 100, volta: 0 } });
  sistemaAcertarInimigos(mundo, quadro());
  expect(mundo.with("chefe").size).toBe(0);
});

test("enquanto o Coração bate, o monstro comum aguenta mais; o próprio Coração, não", () => {
  const mundo = criarMundo();
  const comum = { resta: 10, protecao: 0 };
  const coracao = { resta: 10, protecao: 0 };
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: 0 }, vida: comum });
  mundo.add({ persegue: 0, raio: 1, posicao: { x: 9, z: 0 }, vida: coracao, chefe: { total: 40 }, coracaoTormenta: { resta: 5, total: 100, volta: 0 } });
  for (const x of [0, 9]) mundo.add({ tiro: true, posicao: { x, z: 0 } });
  sistemaAcertarInimigos(mundo, quadro());
  expect(comum.resta).toBeCloseTo(10 - 1 / CORACAO.couraca);
  expect(coracao.resta).toBe(9);
});

function matarComRelogio(ultimoCoracao?: number) {
  const mundo = criarMundo();
  const relogio = { segundos: 100, chefes: 0, derrotados: 0, proximoChefe: 120, ...(ultimoCoracao === undefined ? {} : { ultimoCoracao }) };
  mundo.add({ relogio });
  mundo.add({ jogador: { rapidez: 6 }, posicao: { x: 9, z: 9 }, vida: { resta: 3, maximo: 5, protecao: 0 } });
  mundo.add({ tiro: true, posicao: { x: 0, z: 0 } });
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0.4, z: 0 }, recompensa: 3 });
  sistemaAcertarInimigos(mundo, quadro(0));
  return { relogio, coracoes: mundo.with("coracao").size };
}

test("um coração não cai antes de passar a espera desde o último", () => {
  expect(matarComRelogio(100 - ESPERA_DO_CORACAO + 1).coracoes).toBe(0);
});

test("passada a espera, pode cair de novo, e o relógio anota quando", () => {
  const { relogio, coracoes } = matarComRelogio(100 - ESPERA_DO_CORACAO - 1);
  expect(coracoes).toBe(1);
  expect(relogio.ultimoCoracao).toBe(100);
});

test("o primeiro coração da partida não espera nada", () => {
  expect(matarComRelogio().coracoes).toBe(1);
});

function adagar(inimigo: Partial<Componentes>, sorteio = 0.5) {
  const mundo = criarMundo();
  const alvo = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: 0 }, velocidade: { x: 2, z: 1 }, vida: { resta: 1, protecao: 0 }, ...inimigo });
  const acertar = () => {
    mundo.add({ tiro: true, adaga: true, posicao: { x: 0, z: 0 } });
    sistemaAcertarInimigos(mundo, quadro(sorteio));
  };
  return { mundo, alvo, acertar };
}

test("a adaga fere igual à estrela: o inimigo de 1 de vida cai na primeira", () => {
  const { mundo, acertar } = adagar({});
  acertar();
  expect(mundo.with("persegue").size).toBe(0);
});

test("o bruto de 4 de vida aguenta 3 adagas e cai na 4ª", () => {
  const { mundo, acertar } = adagar({ vida: { resta: 4, protecao: 0 } });
  for (let i = 0; i < 3; i++) acertar();
  expect(mundo.with("persegue").size).toBe(1);
  acertar();
  expect(mundo.with("persegue").size).toBe(0);
});

test("a adaga paralisa quem acerta e ele para na hora", () => {
  const { alvo, acertar } = adagar({ vida: { resta: 2, protecao: 0 } });
  acertar();
  expect(alvo.paralisado).toEqual({ resta: ADAGA.paralisia });
  expect(alvo.velocidade).toEqual({ x: 0, z: 0 });
});

test("a paralisia não renova: a adaga em quem já está paralisado só fere", () => {
  const { alvo, acertar } = adagar({ vida: { resta: 2, protecao: 0 }, paralisado: { resta: 0.1 } });
  acertar();
  expect(alvo.paralisado).toEqual({ resta: 0.1 });
  expect(alvo.vida?.resta).toBeCloseTo(1);
});

test("a estrela não paralisa", () => {
  const mundo = criarMundo();
  const alvo = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: 0 }, vida: { resta: 2, protecao: 0 } });
  mundo.add({ tiro: true, posicao: { x: 0, z: 0 } });
  sistemaAcertarInimigos(mundo, quadro(0.99));
  expect(alvo.paralisado).toBeUndefined();
});

test.each([
  [0.95, true],
  [0.94, false],
])("no chefe, a adaga só paralisa num 20 no d20 (sorteio %d)", (sorteio, paralisa) => {
  const { alvo, acertar } = adagar({ vida: { resta: 30, protecao: 0 }, chefe: { total: 30 } }, sorteio);
  acertar();
  expect(alvo.paralisado !== undefined).toBe(paralisa);
});

test("o tiro com mais dano tira mais vida", () => {
  const mundo = criarMundo();
  const vida = { resta: 4, protecao: 0 };
  mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: 0 }, vida });
  mundo.add({ tiro: true, dano: 1.5, posicao: { x: 0, z: 0 } });
  sistemaAcertarInimigos(mundo, quadro());
  expect(vida.resta).toBe(2.5);
});

function ricochetear(resta: number, outros: { x: number; z: number }[]) {
  const mundo = criarMundo();
  const primeiro = mundo.add({ persegue: 2, raio: 0.4, posicao: { x: 0, z: 0 }, vida: { resta: 9, protecao: 0 } });
  const vizinhos = outros.map((posicao) => mundo.add({ persegue: 2, raio: 0.4, posicao, vida: { resta: 9, protecao: 0 } }));
  mundo.add({ tiro: true, adaga: true, dano: 1.5, aparencia: "adaga", posicao: { x: -0.3, z: 0 }, velocidade: { x: 10, z: 0 }, salto: { resta, feridos: [] } });
  sistemaAcertarInimigos(mundo, quadro());
  return { mundo, primeiro, vizinhos };
}

test("o tiro que ricocheteia fere e salta para o inimigo mais próximo do que acertou", () => {
  const { mundo, primeiro, vizinhos } = ricochetear(1, [{ x: 0, z: 5 }, { x: 0, z: 3 }]);
  expect(primeiro.vida?.resta).toBe(7.5);
  const tiros = [...mundo.with("tiro", "guiado", "salto", "velocidade")];
  expect(tiros).toHaveLength(1);
  const [tiro] = tiros;
  expect(tiro?.guiado.alvo).toBe(vizinhos[1]);
  expect(tiro?.salto).toEqual({ resta: 0, feridos: [primeiro] });
  expect(tiro?.adaga).toBe(true);
  expect(tiro?.dano).toBe(1.5);
  expect(Math.hypot(tiro?.velocidade.x ?? 0, tiro?.velocidade.z ?? 0)).toBeCloseTo(10);
});

test("depois do último salto, o tiro some", () => {
  expect(ricochetear(0, [{ x: 0, z: 3 }]).mundo.with("tiro").size).toBe(0);
});

test("sem ninguém por perto, o tiro não salta", () => {
  expect(ricochetear(2, [{ x: 0, z: 20 }]).mundo.with("tiro").size).toBe(0);
});

test("o tiro que saltou não fere de novo quem ele já feriu", () => {
  const { mundo, primeiro } = ricochetear(2, [{ x: 0, z: 3 }]);
  sistemaAcertarInimigos(mundo, quadro());
  expect(primeiro.vida?.resta).toBe(7.5);
  expect(mundo.with("tiro").size).toBe(1);
});
