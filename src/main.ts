import { agenda, agendaDaPausa } from "./agenda";
import { criarPartida } from "./entidades/partida";
import { escutarControles } from "./entrada/controles";
import type { Melhoria } from "./componentes/componentes";
import { criarBotaoDeMusica, criarBotaoDeSom } from "./hud/botao-som";
import { criarBarraDoChefe } from "./hud/chefe";
import { criarTelaDeEscolha } from "./hud/escolha";
import { criarPainel } from "./hud/painel";
import { soLeitura } from "./mundo/mundo";
import { criarArtesDasCartas } from "./render/cartas/artes";
import { criarCena } from "./render/cena";
import { criarSom } from "./render/som/som";

const alvo = document.querySelector<HTMLElement>("#jogo");
if (!alvo) throw new Error("A página não tem o elemento #jogo.");

let mundo = criarPartida();

const lerEntrada = escutarControles(alvo);
const desenharCena = criarCena(alvo);
const desenharPainel = criarPainel(() => {
  mundo = criarPartida();
});

const som = criarSom();
criarBotaoDeSom(som.ligar);
criarBotaoDeMusica(som.ligarMusica);

const desenharChefe = criarBarraDoChefe();
let escolha: Melhoria | undefined;
const desenharEscolha = criarTelaDeEscolha((melhoria) => {
  escolha = melhoria;
}, criarArtesDasCartas());

let anterior = performance.now();

// Isto se repete umas 60 vezes por segundo.
function quadro(agora: number): void {
  // Segundos desde o último quadro. O teto evita um salto quando a aba volta do segundo plano.
  const dt = Math.min(0.05, Math.max(0, (agora - anterior) / 1000));
  anterior = agora;

  // 1. Ler
  const entrada = lerEntrada();

  // 2. Calcular (com o jogador morto, na pausa, na escolha de melhoria e na chegada do chefe, o jogo fica parado)
  const parado =
    mundo.with("jogador").size === 0 ||
    mundo.with("pausado").size > 0 ||
    mundo.with("escolha").size > 0 ||
    mundo.with("chegando").size > 0;
  for (const sistema of parado ? agendaDaPausa : agenda) {
    sistema(mundo, { dt, entrada, escolha, sortear: Math.random });
  }
  escolha = undefined;

  // 3. Desenhar
  desenharCena(soLeitura(mundo), dt);
  som.tocar(soLeitura(mundo));
  desenharPainel(soLeitura(mundo));
  desenharEscolha(soLeitura(mundo));
  desenharChefe(soLeitura(mundo));

  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);
