import type { Sistema } from "./mundo/quadro";
import { sistemaControlarJogador } from "./sistemas/controlar-jogador";

/** Os sistemas, na ordem em que rodam a cada quadro. */
export const agenda: readonly Sistema[] = [sistemaControlarJogador];
