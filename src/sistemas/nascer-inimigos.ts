import type { Posicao } from "../componentes/componentes";
import { LIMITE } from "../calculo/arena";
import { sortearTipo } from "../calculo/inimigos";
import { criarInimigo } from "../entidades/inimigo";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

const MAXIMO = 120;
const INTERVALO_MINIMO = 0.15;
/** A cada inimigo, a espera fica 1,5% menor. */
const ACELERACAO = 0.985;
const DISTANCIA_SEGURA = 5;

/** Faz os inimigos nascerem nas paredes, cada vez mais rápido e mais fortes. */
export function sistemaNascerInimigos(mundo: Mundo, { dt, sortear }: Quadro): void {
  // O duelo com o chefe é só com quem já estava na arena.
  if (mundo.with("chefe").size > 0) return;

  for (const { ninho } of mundo.with("ninho")) {
    ninho.falta -= dt;
    if (ninho.falta > 0) continue;

    ninho.intervalo = Math.max(INTERVALO_MINIMO, ninho.intervalo * ACELERACAO);
    ninho.falta = ninho.intervalo;

    if (mundo.with("persegue").size < MAXIMO) {
      const lugar = longeDoJogador(mundo, sortearNaParede(sortear));
      criarInimigo(mundo, lugar, sortearTipo(ninho.chamados, sortear()), ninho.chamados);
    }
    // Conta mesmo com a arena cheia, senão bastaria fugir para o jogo parar de ficar difícil.
    ninho.chamados += 1;
  }
}

function sortearNaParede(sortear: () => number): Posicao {
  const parede = Math.floor(sortear() * 4);
  const aoLongo = (sortear() * 2 - 1) * LIMITE;
  const lado = parede % 2 === 0 ? -LIMITE : LIMITE;
  return parede < 2 ? { x: aoLongo, z: lado } : { x: lado, z: aoLongo };
}

/** Se o lugar for perto do jogador, troca pelo lugar oposto da arena. */
function longeDoJogador(mundo: Mundo, lugar: Posicao): Posicao {
  for (const { posicao } of mundo.with("jogador", "posicao")) {
    if (Math.hypot(lugar.x - posicao.x, lugar.z - posicao.z) < DISTANCIA_SEGURA) {
      return { x: -lugar.x, z: -lugar.z };
    }
  }
  return lugar;
}
