import { CORACAO } from "../calculo/chefe";
import { vidaDoCoracao } from "../calculo/forca";
import { AGUA_VIVA, CHANCE_DE_CORACAO, ESPERA_DO_CORACAO, ULTIMO_TAMANHO } from "../calculo/inimigos";
import type { Components, Position } from "../componentes/components";
import type { GameWorld } from "../mundo/world";
import { criarCoracao } from "./coracao";
import { avisar } from "./evento";
import { criarGema } from "./gema";

/**
 * Tira vida do inimigo e diz se ele aguentou. Se morrer, conta o ponto e deixa as gemas; faltando
 * vida ao jogador, raramente deixa um coração no lugar delas, um por vez no chão.
 */
export function ferirInimigo(world: GameWorld, inimigo: Partial<Components>, dano: number, random: () => number): boolean {
  const posicao = inimigo.position ?? { x: 0, z: 0 };
  // Enquanto o Coração da Tormenta bate, os monstros comuns aguentam mais.
  const couraca = !inimigo.boss && world.with("stormHeart").size > 0 ? CORACAO.couraca : 1;
  // O arredondamento evita que três terços deixem um resto.
  const sobra = inimigo.health ? Math.round((inimigo.health.remaining - dano / couraca) * 1e6) / 1e6 : 0;
  if (inimigo.health && sobra > 0.001) {
    inimigo.health.remaining = sobra;
    avisar(world, { kind: "hit" }, posicao);
    return true;
  }
  const { x: gemaX, z: gemaZ } = posicao;
  if (podeCair(world) && random() < CHANCE_DE_CORACAO) {
    criarCoracao(world, { x: gemaX, z: gemaZ });
    const relogio = world.with("clock").first?.clock;
    if (relogio) relogio.lastHeartAt = relogio.seconds;
  }
  else for (let i = 0; i < (inimigo.reward ?? 1); i++) criarGema(world, { x: gemaX + i * 0.3, z: gemaZ });
  avisar(world, { kind: "death", who: inimigo.appearance }, posicao);
  // O chefe que cai deixa no lugar o Coração da Tormenta, que segura a luta até ser destruído.
  if (inimigo.boss && !inimigo.stormHeart) deixarCoracao(world, posicao, inimigo.boss.total, inimigo.lord?.lap ?? voltaAtual(world));
  // A água-viva não some: para e se divide. Sem "persegue", ninguém mais a acerta.
  if (inimigo.jellyfish && inimigo.jellyfish.size < ULTIMO_TAMANHO) {
    world.removeComponent(inimigo, "chase");
    world.addComponent(inimigo, "mitosis", { remaining: AGUA_VIVA.mitose });
  } else world.remove(inimigo);
  for (const { score } of world.with("score")) score.kills += 1;
  return false;
}

/** Em que volta dos chefes a partida está: 0 enquanto se luta com o primeiro. */
function voltaAtual(world: GameWorld): number {
  return Math.max(0, (world.with("clock").first?.clock.bosses ?? 1) - 1);
}

/** Põe o Coração da Tormenta onde o chefe caiu. */
function deixarCoracao(world: GameWorld, { x, z }: Position, total: number, volta: number): void {
  const cheio = Math.round(total * CORACAO.fracao);
  const arma = world.with("player", "weapon").first?.weapon;
  // Ele tem hora para acabar: não pode aguentar mais do que a arma do jogador destrói a tempo.
  const resistencia = arma ? Math.min(cheio, vidaDoCoracao(arma)) : cheio;
  world.add({
    position: { x, z },
    velocity: { x: 0, z: 0 },
    chase: 0,
    radius: 1,
    reward: 0,
    health: { remaining: resistencia, immunity: 0 },
    boss: { total: resistencia },
    stormHeart: { remaining: CORACAO.dura, total, lap: volta },
    appearance: "stormHeart",
  });
}

/** Só cai coração se falta vida ao jogador, não há outro no chão e já passou a espera desde o último. */
function podeCair(world: GameWorld): boolean {
  const vida = world.with("player", "health").first?.health;
  if (vida?.max === undefined || vida.remaining >= vida.max) return false;
  const relogio = world.with("clock").first?.clock;
  if (relogio?.lastHeartAt !== undefined && relogio.seconds - relogio.lastHeartAt < ESPERA_DO_CORACAO) return false;
  return world.with("heart").size === 0;
}
