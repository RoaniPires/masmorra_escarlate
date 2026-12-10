import type { Sistema } from "./mundo/quadro";
import { sistemaControlarJogador } from "./sistemas/controlar-jogador";
import { sistemaMover } from "./sistemas/mover";
import { sistemaNascerInimigos } from "./sistemas/nascer-inimigos";
import { sistemaPerseguirJogador } from "./sistemas/perseguir-jogador";
import { sistemaSegurarNasParedes } from "./sistemas/segurar-nas-paredes";
import { sistemaSepararInimigos } from "./sistemas/separar-inimigos";

/** Os sistemas, na ordem em que rodam a cada quadro. */
export const agenda: readonly Sistema[] = [
  sistemaNascerInimigos,
  sistemaControlarJogador,
  sistemaPerseguirJogador,
  sistemaMover,
  sistemaSepararInimigos,
  sistemaSegurarNasParedes,
];
