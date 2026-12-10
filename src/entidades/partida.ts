import { criarMundo, type Mundo } from "../mundo/mundo";
import { criarJogador } from "./jogador";
import { criarNinho } from "./ninho";

/** Monta um mundo novo, pronto para jogar. */
export function criarPartida(): Mundo {
  const mundo = criarMundo();
  criarJogador(mundo);
  criarNinho(mundo);
  mundo.add({ placar: { mortos: 0 } });
  return mundo;
}
