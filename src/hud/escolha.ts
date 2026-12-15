import type { Melhoria } from "../componentes/componentes";
import type { MundoLeitura } from "../mundo/mundo";
import { achar } from "./elemento";

const TEXTOS: Record<Melhoria, { titulo: string; efeito: string }> = {
  cadencia: { titulo: "Dedo leve", efeito: "Atira mais rápido" },
  rapidez: { titulo: "Pés ligeiros", efeito: "Anda mais rápido" },
  vida: { titulo: "Coração extra", efeito: "Mais um coração, para sempre, já cheio" },
  tiros: { titulo: "Leque", efeito: "Mais 1 tiro por vez" },
  ima: { titulo: "Ímã", efeito: "Puxa gemas de mais longe" },
  adaga: { titulo: "Adaga Mental", efeito: "Troca o tiro por adagas que paralisam, mas ferem bem menos" },
};

/** Mostra as melhorias quando o jogador sobe de nível. */
export function criarTelaDeEscolha(aoEscolher: (melhoria: Melhoria) => void): (mundo: MundoLeitura) => void {
  const tela = achar("escolha");
  const lista = achar("opcoes");
  let mostradas: readonly Melhoria[] | null = null;

  addEventListener("keydown", (e) => {
    const melhoria = /^(Digit|Numpad)[1-3]$/.test(e.code) ? mostradas?.[Number(e.code.at(-1)) - 1] : undefined;
    if (melhoria) aoEscolher(melhoria);
  });

  return (mundo) => {
    const [jogador] = mundo.with("escolha");
    const opcoes = jogador?.escolha.opcoes ?? null;
    if (opcoes === mostradas) return;
    mostradas = opcoes;

    tela.hidden = !opcoes;
    lista.replaceChildren(...(opcoes ?? []).map((melhoria) => criarBotao(melhoria, aoEscolher)));
  };
}

function criarBotao(melhoria: Melhoria, aoEscolher: (melhoria: Melhoria) => void): HTMLElement {
  const { titulo, efeito } = TEXTOS[melhoria];
  const botao = document.createElement("button");
  const nome = document.createElement("strong");
  nome.textContent = titulo;
  botao.append(nome, efeito);
  botao.addEventListener("click", () => aoEscolher(melhoria));
  return botao;
}
