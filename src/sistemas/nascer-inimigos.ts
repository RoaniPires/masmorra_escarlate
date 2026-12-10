import type { Posicao } from "../componentes/componentes";
import { LIMITE } from "../calculo/arena";
import { criarInimigo } from "../entidades/inimigo";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

const MAXIMO = 80;
const INTERVALO_MINIMO = 0.35;
/** A cada inimigo, a espera fica 3% menor. */
const ACELERACAO = 0.97;
const DISTANCIA_SEGURA = 5;

/** Faz os inimigos nascerem nas paredes, cada vez mais rápido. */
export function sistemaNascerInimigos(mundo: Mundo, { dt, sortear }: Quadro): void {
  for (const { ninho } of mundo.with("ninho")) {
    ninho.falta -= dt;
    if (ninho.falta > 0) continue;

    ninho.intervalo = Math.max(INTERVALO_MINIMO, ninho.intervalo * ACELERACAO);
    ninho.falta = ninho.intervalo;

    if (mundo.with("persegue").size < MAXIMO) {
      criarInimigo(mundo, longeDoJogador(mundo, sortearNaParede(sortear)));
    }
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
