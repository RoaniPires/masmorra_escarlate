import { agenda } from "./agenda";
import { criarPartida } from "./entidades/partida";
import { escutarControles } from "./entrada/controles";
import { criarPainel } from "./hud/painel";
import { soLeitura } from "./mundo/mundo";
import { criarCena } from "./render/cena";

const alvo = document.querySelector<HTMLElement>("#jogo");
if (!alvo) throw new Error("A página não tem o elemento #jogo.");

let mundo = criarPartida();

const lerEntrada = escutarControles(alvo);
const desenharCena = criarCena(alvo);
const desenharPainel = criarPainel(() => {
  mundo = criarPartida();
});

let anterior = performance.now();

// Isto se repete umas 60 vezes por segundo.
function quadro(agora: number): void {
  // Segundos desde o último quadro. O teto evita um salto quando a aba volta do segundo plano.
  const dt = Math.min(0.05, Math.max(0, (agora - anterior) / 1000));
  anterior = agora;

  // 1. Ler
  const entrada = lerEntrada();

  // 2. Calcular (sem jogador, a partida acabou e tudo para)
  const jogando = mundo.with("jogador").size > 0;
  if (jogando) for (const sistema of agenda) sistema(mundo, { dt, entrada, sortear: Math.random });

  // 3. Desenhar
  desenharCena(soLeitura(mundo));
  desenharPainel(soLeitura(mundo));

  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);
