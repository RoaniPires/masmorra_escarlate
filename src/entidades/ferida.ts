import { CORACAO } from "../calculo/chefe";
import { vidaDoCoracao } from "../calculo/forca";
import { AGUA_VIVA, CHANCE_DE_CORACAO, ESPERA_DO_CORACAO, ULTIMO_TAMANHO } from "../calculo/inimigos";
import type { Componentes, Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";
import { criarCoracao } from "./coracao";
import { avisar } from "./evento";
import { criarGema } from "./gema";

/**
 * Tira vida do inimigo e diz se ele aguentou. Se morrer, conta o ponto e deixa as gemas; faltando
 * vida ao jogador, raramente deixa um coração no lugar delas, um por vez no chão.
 */
export function ferirInimigo(mundo: Mundo, inimigo: Partial<Componentes>, dano: number, sortear: () => number): boolean {
  const posicao = inimigo.posicao ?? { x: 0, z: 0 };
  // Enquanto o Coração da Tormenta bate, os monstros comuns aguentam mais.
  const couraca = !inimigo.chefe && mundo.with("coracaoTormenta").size > 0 ? CORACAO.couraca : 1;
  // O arredondamento evita que três terços deixem um resto.
  const sobra = inimigo.vida ? Math.round((inimigo.vida.resta - dano / couraca) * 1e6) / 1e6 : 0;
  if (inimigo.vida && sobra > 0.001) {
    inimigo.vida.resta = sobra;
    avisar(mundo, { tipo: "acerto" }, posicao);
    return true;
  }
  const { x: gemaX, z: gemaZ } = posicao;
  if (podeCair(mundo) && sortear() < CHANCE_DE_CORACAO) {
    criarCoracao(mundo, { x: gemaX, z: gemaZ });
    const relogio = mundo.with("relogio").first?.relogio;
    if (relogio) relogio.ultimoCoracao = relogio.segundos;
  }
  else for (let i = 0; i < (inimigo.recompensa ?? 1); i++) criarGema(mundo, { x: gemaX + i * 0.3, z: gemaZ });
  avisar(mundo, { tipo: "morte", quem: inimigo.aparencia }, posicao);
  // O chefe que cai deixa no lugar o Coração da Tormenta, que segura a luta até ser destruído.
  if (inimigo.chefe && !inimigo.coracaoTormenta) deixarCoracao(mundo, posicao, inimigo.chefe.total, inimigo.lorde?.volta ?? voltaAtual(mundo));
  // A água-viva não some: para e se divide. Sem "persegue", ninguém mais a acerta.
  if (inimigo.aguaViva && inimigo.aguaViva.tamanho < ULTIMO_TAMANHO) {
    mundo.removeComponent(inimigo, "persegue");
    mundo.addComponent(inimigo, "mitose", { resta: AGUA_VIVA.mitose });
  } else mundo.remove(inimigo);
  for (const { placar } of mundo.with("placar")) placar.mortos += 1;
  return false;
}

/** Em que volta dos chefes a partida está: 0 enquanto se luta com o primeiro. */
function voltaAtual(mundo: Mundo): number {
  return Math.max(0, (mundo.with("relogio").first?.relogio.chefes ?? 1) - 1);
}

/** Põe o Coração da Tormenta onde o chefe caiu. */
function deixarCoracao(mundo: Mundo, { x, z }: Posicao, total: number, volta: number): void {
  const cheio = Math.round(total * CORACAO.fracao);
  const arma = mundo.with("jogador", "arma").first?.arma;
  // Ele tem hora para acabar: não pode aguentar mais do que a arma do jogador destrói a tempo.
  const resistencia = arma ? Math.min(cheio, vidaDoCoracao(arma)) : cheio;
  mundo.add({
    posicao: { x, z },
    velocidade: { x: 0, z: 0 },
    persegue: 0,
    raio: 1,
    recompensa: 0,
    vida: { resta: resistencia, protecao: 0 },
    chefe: { total: resistencia },
    coracaoTormenta: { resta: CORACAO.dura, total, volta },
    aparencia: "coracaoTormenta",
  });
}

/** Só cai coração se falta vida ao jogador, não há outro no chão e já passou a espera desde o último. */
function podeCair(mundo: Mundo): boolean {
  const vida = mundo.with("jogador", "vida").first?.vida;
  if (vida?.maximo === undefined || vida.resta >= vida.maximo) return false;
  const relogio = mundo.with("relogio").first?.relogio;
  if (relogio?.ultimoCoracao !== undefined && relogio.segundos - relogio.ultimoCoracao < ESPERA_DO_CORACAO) return false;
  return mundo.with("coracao").size === 0;
}
