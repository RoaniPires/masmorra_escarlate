import type { Posicao } from "../componentes/componentes";
import { intervaloDaHorda } from "../calculo/forca";
import { CHANCE_DE_LONGE, LIMITE, NASCE_LONGE, NASCE_PERTO } from "../calculo/arena";
import { AGUA_VIVA, CORREDOR_NO_DUELO, ESCARAVELHO, SEMEADOR, sortearTipo, type TipoInimigo } from "../calculo/inimigos";
import { criarInimigo } from "../entidades/inimigo";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

const MAXIMO = 120;
const INTERVALO_MINIMO = 0.15;
/** A cada inimigo, a espera fica 1,5% menor. */
const ACELERACAO = 0.985;

/** Faz os inimigos nascerem em volta do jogador, cada vez mais rápido e mais fortes. */
export function sistemaNascerInimigos(mundo: Mundo, { dt, sortear }: Quadro): void {
  // No duelo com o chefe ficam os que já estavam e nascem só corredores, num ritmo fixo.
  // Enquanto o Coração da Tormenta bate, vem uma horda, sem quem atira e sem o escaravelho.
  const horda = mundo.with("coracaoTormenta").size > 0;
  const duelo = mundo.with("chefe").size > 0;
  const jogador = mundo.with("jogador", "posicao").first?.posicao ?? { x: 0, z: 0 };

  for (const { ninho } of mundo.with("ninho")) {
    ninho.falta -= dt;
    if (ninho.falta > 0) continue;

    if (horda) {
      const intervalo = intervaloDaHorda(mundo.with("jogador", "arma").first?.arma);
      // Num quadro lento cabe mais de um.
      while (ninho.falta <= 0) {
        ninho.falta += intervalo;
        if (mundo.with("persegue").size < MAXIMO) criarInimigo(mundo, sortearLugar(sortear, jogador), tipoDaHorda(mundo, ninho.chamados, sortear()), ninho.chamados);
      }
      continue;
    }
    if (duelo) {
      // A dificuldade fica congelada até o chefe cair.
      ninho.falta = CORREDOR_NO_DUELO;
      if (mundo.with("persegue").size < MAXIMO) criarInimigo(mundo, sortearLugar(sortear, jogador), "corredor", ninho.chamados);
      continue;
    }

    ninho.intervalo = Math.max(INTERVALO_MINIMO, ninho.intervalo * ACELERACAO);
    ninho.falta = ninho.intervalo;

    if (mundo.with("persegue").size < MAXIMO) {
      const lugar = sortearLugar(sortear, jogador);
      criarInimigo(mundo, lugar, escolherTipo(mundo, ninho.chamados, sortear()), ninho.chamados);
    }
    // Conta mesmo com a arena cheia, senão bastaria fugir para o jogo parar de ficar difícil.
    ninho.chamados += 1;
  }
}

/**
 * Sorteia onde o inimigo nasce: quase sempre perto, logo fora da visão, às vezes longe.
 * Se o lugar cair fora da arena, tenta do outro lado do jogador; se ainda cair, encosta na parede.
 */
function sortearLugar(sortear: () => number, jogador: Posicao): Posicao {
  const faixa = sortear() < CHANCE_DE_LONGE ? NASCE_LONGE : NASCE_PERTO;
  const angulo = sortear() * Math.PI * 2;
  const distancia = faixa.de + sortear() * (faixa.ate - faixa.de);
  const em = (sentido: number): Posicao => ({
    x: jogador.x + Math.cos(angulo) * distancia * sentido,
    z: jogador.z + Math.sin(angulo) * distancia * sentido,
  });
  const dentro = ({ x, z }: Posicao) => Math.max(Math.abs(x), Math.abs(z)) <= LIMITE;
  const lugar = [em(1), em(-1)].find(dentro) ?? em(-1);
  return { x: Math.min(LIMITE, Math.max(-LIMITE, lugar.x)), z: Math.min(LIMITE, Math.max(-LIMITE, lugar.z)) };
}

/** Na horda, quem seria semeador ou escaravelho vem como comum. */
function tipoDaHorda(mundo: Mundo, chamados: number, sorteio: number): TipoInimigo {
  const tipo = escolherTipo(mundo, chamados, sorteio);
  return tipo === "semeador" || tipo === "escaravelho" ? "comum" : tipo;
}

/** Sorteia o tipo; o semeador, a água-viva e o escaravelho só vêm depois da primeira queda do chefe, e nunca passam do máximo. */
function escolherTipo(mundo: Mundo, chamados: number, sorteio: number): TipoInimigo {
  const derrotados = mundo.with("relogio").first?.relogio.derrotados ?? 0;
  const tipo = sortearTipo(chamados, sorteio, derrotados);
  if (tipo === "viva") {
    const grandes = [...mundo.with("aguaViva")].filter(({ aguaViva }) => aguaViva.tamanho === 0).length;
    return grandes < AGUA_VIVA.maximo ? tipo : "comum";
  }
  if (tipo === "escaravelho") return mundo.with("escaravelho").size < ESCARAVELHO.maximo ? tipo : "comum";
  if (tipo !== "semeador") return tipo;
  const vivos = [...mundo.with("aparencia", "persegue")].filter((i) => i.aparencia === "semeador").length;
  return vivos < SEMEADOR.maximo ? tipo : "comum";
}
