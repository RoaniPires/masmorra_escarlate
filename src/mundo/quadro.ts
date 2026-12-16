import type { Melhoria } from "../componentes/componentes";
import type { Mundo } from "./mundo";

/** Direção pedida pelo jogador, de -1 a 1 em cada eixo. */
export interface Entrada {
  x: number;
  z: number;
  /** Pedido de pausa deste quadro: o Esc alterna, perder o foco pausa e tocar na tela retoma. */
  pausa?: "alternar" | "pausar" | "retomar" | undefined;
}

/** O que um sistema recebe de fora a cada quadro. */
export interface Quadro {
  /** Segundos desde o último quadro. */
  dt: number;
  entrada: Entrada;
  /** A melhoria que o jogador acabou de escolher, se escolheu alguma. */
  escolha?: Melhoria | undefined;
  /** Número de 0 a 1. No jogo é Math.random; no teste, um valor fixo. */
  sortear: () => number;
}

export type Sistema = (mundo: Mundo, quadro: Quadro) => void;
