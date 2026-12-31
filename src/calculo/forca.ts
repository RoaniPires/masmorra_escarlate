import type { Weapon } from "../componentes/components";
import { CORACAO } from "./chefe";
import { PULSO } from "./pulso";

/** Segundos entre um tiro e outro, no começo da partida. */
export const INTERVALO_INICIAL = 0.33;

/**
 * O ajuste dos chefes, que não é o dos monstros comuns: a vida deles é medida em segundos de ataque
 * do jogador, sem errar nenhum. Assim a luta é um perigo para o forte e não se arrasta para o fraco.
 */
const DUELO = {
  /** Quanto o primeiro chefe aguenta de quem ainda tem a arma do começo. */
  segundos: 50,
  /** Quanto a mais ele aguenta a cada volta, e o máximo. */
  porVolta: 0.12,
  maximoDaVolta: 1.6,
  /** A parte da força que o chefe não acompanha: é o que faz a carta boa valer a pena. */
  vantagem: 0.15,
  /** Por mais forte que o jogador seja, a luta não encolhe abaixo desta fração. */
  minimo: 0.4,
  /** A cada vez que a força dobra, o chefe espera esta fração a menos entre os ataques. */
  pressa: 0.08,
  ritmoMinimo: 0.6,
};

/** Quanto de vida a arma tira de um inimigo só, por segundo, sem errar. */
export function danoPorSegundo(arma: Weapon | undefined): number {
  if (!arma) return 1 / INTERVALO_INICIAL;
  const dano = arma.damage ?? 1;
  return arma.pulse ? PULSO.dano * dano : (arma.shots * dano) / arma.interval;
}

/** Quantas vezes a arma do começo da partida o jogador tem agora. */
export function forcaDe(arma: Weapon | undefined): number {
  return danoPorSegundo(arma) * INTERVALO_INICIAL;
}

/** A vida com que o chefe chega, conforme a arma do jogador e a volta (0 é o primeiro chefe). */
export function vidaDoChefe(arma: Weapon | undefined, volta: number): number {
  const encurta = Math.max(DUELO.minimo, Math.max(1, forcaDe(arma)) ** -DUELO.vantagem);
  const alonga = Math.min(DUELO.maximoDaVolta, 1 + DUELO.porVolta * volta);
  return Math.round(danoPorSegundo(arma) * DUELO.segundos * encurta * alonga);
}

/** O máximo que o Coração da Tormenta aguenta: um terço do tempo dele, porque a horda fica com boa parte dos tiros. */
export function vidaDoCoracao(arma: Weapon | undefined): number {
  return Math.floor((danoPorSegundo(arma) * CORACAO.dura) / 3);
}

/** Segundos entre um monstro e outro da horda do Coração: quanto mais forte o jogador, mais monstros. */
export function intervaloDaHorda(arma: Weapon | undefined): number {
  return Math.max(CORACAO.horda.forte, CORACAO.horda.fraco / Math.max(1, forcaDe(arma)) ** 0.35);
}

/** Por quanto se multiplica a espera entre os ataques do chefe: 1 no começo, menos contra o forte. */
export function ritmoDoChefe(arma: Weapon | undefined): number {
  return Math.max(DUELO.ritmoMinimo, 1 - DUELO.pressa * Math.log2(Math.max(1, forcaDe(arma))));
}
