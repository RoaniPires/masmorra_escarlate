import type { Evento } from "../../componentes/componentes";
import type { MundoLeitura } from "../../mundo/mundo";
import { ESTOURO } from "../guardiao/chegada";
import type { Toque } from "./mesa";
import type { NomeDoSom } from "./receitas";

/** A gema seguinte sobe um degrau se vier em até isto, em segundos. */
const SEQUENCIA = 0.7;
/** Os degraus, em semitons: a escala de cinco notas, em que nada desafina. */
const DEGRAUS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24] as const;
/** Casas até o som perder metade da força, e até ir de todo para um lado. */
const LONGE = 14;
const LARGURA = 16;

const MORTES: Partial<Record<NonNullable<Evento["quem"]>, NomeDoSom>> = {
  comum: "mortePenitente",
  corredor: "morteQuerubim",
  bruto: "morteSino",
  semeador: "morteSemeador",
  viva: "morteViva",
  escaravelho: "morteEscaravelho",
  chefe: "morteGuardiao",
  lorde: "morteLorde",
  coracaoTormenta: "morteCoracao",
};

/** O que a partida está fazendo soar agora: os sons novos deste quadro, e se a nevasca sopra. */
export interface Ouvido {
  toques: Toque[];
  ventando: boolean;
}

/** Traduz o que aconteceu no mundo em sons. */
export function criarOuvido(): (mundo: MundoLeitura, agora: number) => Ouvido {
  const heroi = { x: 0, z: 0 };
  let degrau = 0;
  let ultimaGema = -Infinity;
  let escolhendo = false;
  let congelados = new Set<object>();

  function gema(agora: number): Toque {
    degrau = agora - ultimaGema < SEQUENCIA ? degrau + 1 : 0;
    // No alto da escada, fica passeando pelas três últimas notas.
    if (degrau >= DEGRAUS.length) degrau = DEGRAUS.length - 3;
    ultimaGema = agora;
    return { nome: "gema", altura: 2 ** ((DEGRAUS[degrau] ?? 0) / 12) };
  }

  return (mundo, agora) => {
    const [jogador] = mundo.with("jogador", "posicao", "arma");
    if (jogador) {
      heroi.x = jogador.posicao.x;
      heroi.z = jogador.posicao.z;
    }
    const arma = jogador?.arma;
    const [redemoinho] = mundo.with("rajada", "cuspe");
    const [desceu] = mundo.with("lorde", "chegando");
    const caiu = [...mundo.with("evento")].map(({ evento }) => evento.quem);

    function traduzir({ tipo, quem }: Evento): Toque | undefined {
      switch (tipo) {
        // Cada carta Golpe forte deixa o tiro um pouco mais grave.
        case "tiro": return { nome: arma?.adaga ? "adaga" : "estrela", altura: 1 - Math.min(0.24, ((arma?.dano ?? 1) - 1) * 0.08) };
        case "acerto": return { nome: arma?.pulso ? "friagem" : arma?.adaga ? "cravar" : "acerto" };
        case "morte": {
          const nome = quem && MORTES[quem];
          return nome && { nome };
        }
        case "gema": return gema(agora);
        case "chefe": return { nome: desceu ? "chegaLorde" : "chegaGuardiao" };
        case "cuspe": return { nome: (redemoinho?.rajada.resta ?? 0) > 0 ? "redemoinho" : "roda" };
        // A música da vitória espera o corpo do chefe acabar de cair.
        case "vitoria": return { nome: "vitoria", atraso: caiu.includes("chefe") ? ESTOURO + 0.7 : 1.1 };
        default: return { nome: tipo };
      }
    }

    // Dez mortes iguais no mesmo quadro tocam um som só, o da mais perto.
    const toques = new Map<NomeDoSom, Toque>();
    for (const { evento, posicao } of mundo.with("evento", "posicao")) {
      if (evento.tipo === "gema" && toques.has("gema")) continue;
      const toque = traduzir(evento);
      if (!toque) continue;
      const x = posicao.x - heroi.x;
      const perto = 1 / (1 + (Math.hypot(x, posicao.z - heroi.z) / LONGE) ** 2);
      if (perto <= (toques.get(toque.nome)?.perto ?? 0)) continue;
      toques.set(toque.nome, { ...toque, perto, lado: Math.max(-0.7, Math.min(0.7, x / LARGURA)) });
    }

    const parado = [...mundo.with("paralisado", "persegue")];
    if (arma?.pulso && parado.some((quem) => !congelados.has(quem))) toques.set("congelar", { nome: "congelar" });
    congelados = new Set(parado);

    const escolhe = ha(mundo.with("escolha"));
    if (escolhendo && !escolhe && jogador) toques.set("carta", { nome: "carta" });
    escolhendo = escolhe;

    const jogando = !escolhe && !ha(mundo.with("pausado")) && !ha(mundo.with("chegando"));
    return { toques: [...toques.values()], ventando: jogando && arma?.pulso === true };
  };
}

/** Diz se a busca achou alguém. */
function ha(busca: Iterable<object>): boolean {
  const [primeiro] = busca;
  return primeiro !== undefined;
}
