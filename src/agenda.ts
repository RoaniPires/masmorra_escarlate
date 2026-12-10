import type { Sistema } from "./mundo/quadro";
import { sistemaControlarJogador } from "./sistemas/controlar-jogador";
import { sistemaMover } from "./sistemas/mover";
import { sistemaSegurarNasParedes } from "./sistemas/segurar-nas-paredes";

/** Os sistemas, na ordem em que rodam a cada quadro. */
export const agenda: readonly Sistema[] = [
  sistemaControlarJogador,
  sistemaMover,
  sistemaSegurarNasParedes,
];
