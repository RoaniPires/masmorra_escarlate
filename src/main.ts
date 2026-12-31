import { agenda, agendaDaPausa } from "./agenda";
import { criarPartida } from "./entidades/partida";
import { escutarControles } from "./entrada/controles";
import type { Upgrade } from "./componentes/components";
import { criarBotaoDeMusica, criarBotaoDeSom } from "./hud/botao-som";
import { criarBarraDoChefe } from "./hud/chefe";
import { criarTelaDeEscolha } from "./hud/escolha";
import { criarPainel } from "./hud/painel";
import { asReadonly } from "./mundo/world";
import { criarArtesDasCartas } from "./render/cartas/artes";
import { criarCena } from "./render/cena";
import { createSound } from "./render/som/sound";

const alvo = document.querySelector<HTMLElement>("#jogo");
if (!alvo) throw new Error("A página não tem o elemento #jogo.");

let world = criarPartida();

const lerEntrada = escutarControles(alvo);
const desenharCena = criarCena(alvo);
const desenharPainel = criarPainel(() => {
  world = criarPartida();
});

const som = createSound();
criarBotaoDeSom(som.setEnabled);
criarBotaoDeMusica(som.setMusicEnabled);

const desenharChefe = criarBarraDoChefe();
let escolha: Upgrade | undefined;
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
    world.with("player").size === 0 ||
    world.with("paused").size > 0 ||
    world.with("choice").size > 0 ||
    world.with("arriving").size > 0;
  for (const sistema of parado ? agendaDaPausa : agenda) {
    sistema(world, { dt, input: entrada, choice: escolha, random: Math.random });
  }
  escolha = undefined;

  // 3. Desenhar
  desenharCena(asReadonly(world), dt);
  som.play(asReadonly(world));
  desenharPainel(asReadonly(world));
  desenharEscolha(asReadonly(world));
  desenharChefe(asReadonly(world));

  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);
