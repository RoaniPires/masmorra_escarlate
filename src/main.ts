import { agenda } from "./agenda";
import { criarJogador } from "./entidades/jogador";
import { criarNinho } from "./entidades/ninho";
import { escutarControles } from "./entrada/controles";
import { criarMundo, soLeitura } from "./mundo/mundo";
import { criarCena } from "./render/cena";

const alvo = document.querySelector<HTMLElement>("#jogo");
if (!alvo) throw new Error("A página não tem o elemento #jogo.");

const mundo = criarMundo();
criarJogador(mundo);
criarNinho(mundo);

const lerEntrada = escutarControles(alvo);
const desenhar = criarCena(alvo);

let anterior = performance.now();

// Isto se repete umas 60 vezes por segundo.
function quadro(agora: number): void {
  // Segundos desde o último quadro. O teto evita um salto quando a aba volta do segundo plano.
  const dt = Math.min(0.05, Math.max(0, (agora - anterior) / 1000));
  anterior = agora;

  // 1. Ler
  const entrada = lerEntrada();

  // 2. Calcular
  for (const sistema of agenda) sistema(mundo, { dt, entrada, sortear: Math.random });

  // 3. Desenhar
  desenhar(soLeitura(mundo));

  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);
