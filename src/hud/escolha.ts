import type { Melhoria } from "../componentes/componentes";
import type { MundoLeitura } from "../mundo/mundo";
import { achar } from "./elemento";
import { ICONES } from "./icones";

const TEXTOS: Record<Melhoria, { titulo: string; efeito: string; valor: string }> = {
  cadencia: { titulo: "Dedo leve", efeito: "Atira mais rápido", valor: "−20% de espera" },
  rapidez: { titulo: "Pés ligeiros", efeito: "Anda mais rápido", valor: "+12% de velocidade" },
  vida: { titulo: "Coração extra", efeito: "Mais um coração, para sempre, e cura todos os outros", valor: "+1 coração" },
  tiros: { titulo: "Mira dividida", efeito: "Mais 1 tiro por vez, cada um num inimigo diferente", valor: "+1 tiro" },
  ima: { titulo: "Ímã", efeito: "Puxa agora todas as gemas do chão e, depois, as de mais longe", valor: "+50% de alcance" },
  adaga: { titulo: "Adaga Mental", efeito: "Troca o tiro por adagas mais lentas, que saltam para outro inimigo e paralisam quem aguenta", valor: "Paralisa por 0,8 s" },
  pulso: { titulo: "Pulso Glacial", efeito: "Troca o tiro por uma nevasca em volta de você: quem fica dentro esfria até congelar e perde vida", valor: "Congela em 1,2 s" },
  area: { titulo: "Nevasca maior", efeito: "A nevasca alcança mais longe", valor: "+15% de raio" },
  salto: { titulo: "Ricochete", efeito: "Cada tiro que acerta salta para outro inimigo", valor: "+1 salto" },
  forca: { titulo: "Golpe forte", efeito: "Todo ataque fere mais", valor: "+50% de dano" },
  frio: { titulo: "Frio cortante", efeito: "Quem entra na nevasca congela mais rápido", valor: "−15% de tempo" },
};

/** Quanto dura a animação da carta escolhida antes de o jogo voltar. */
const ESPERA_ESCOLHA = 450;

/**
 * Pinta a arte própria de uma melhoria dentro da janela da carta e diz se pintou.
 * Quem não tem arte própria fica com o símbolo padrão.
 */
export type PintarArte = (melhoria: Melhoria, janela: HTMLElement) => boolean;

/** Uma carta montada uma vez só: a cada escolha, só o texto e a arte mudam. */
interface Carta {
  botao: HTMLButtonElement;
  janela: HTMLElement;
  nome: HTMLElement;
  efeito: HTMLElement;
  valor: HTMLElement;
}

const usar = (id: string, classe: string): string => `<svg class="${classe}"><use href="#${id}"/></svg>`;

const MODELO = `
  <div class="face verso">${usar("s-verso", "")}</div>
  <div class="face frente">
    ${usar("s-estrela", "marca")}
    <div class="arte"></div>
    ${usar("s-moldura", "moldura")}${usar("s-janela", "moldura janela")}
    ${usar("s-fita", "fita")}<span class="nome"></span>${usar("s-divisor", "divisor")}
    <span class="efeito"></span>
    <span class="valor"><svg viewBox="0 0 16 16"><path d="M8 1 L9.5 6.5 L15 8 L9.5 9.5 L8 15 L6.5 9.5 L1 8 L6.5 6.5Z" fill="currentColor"/></svg><span></span></span>
  </div>`;

const FAISCAS = Array.from(
  { length: 7 },
  (_, k) => `<i class="faisca" style="left:${12 + k * 12}%;top:${62 + (k % 3) * 11}%;animation-delay:${(k * 0.47).toFixed(2)}s"></i>`,
).join("");

function montarCarta(indice: number, aoClicar: (indice: number) => void): Carta {
  const botao = document.createElement("button");
  botao.className = "carta";
  botao.style.setProperty("--i", String(indice));
  botao.innerHTML = MODELO;
  botao.addEventListener("click", () => aoClicar(indice));
  const parte = (seletor: string): HTMLElement => {
    const el = botao.querySelector<HTMLElement>(seletor);
    if (!el) throw new Error(`A carta não tem ${seletor}.`);
    return el;
  };
  return { botao, janela: parte(".arte"), nome: parte(".nome"), efeito: parte(".efeito"), valor: parte(".valor span") };
}

function arteDoSimbolo(melhoria: Melhoria): string {
  return `<div class="raios"></div>${usar("s-runas", "runas")}${usar("s-runas2", "runas dentro")}<div class="chao"></div>${FAISCAS}
    <svg class="icone" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${ICONES[melhoria]}</svg>`;
}

/** Mostra as melhorias quando o jogador sobe de nível. */
export function criarTelaDeEscolha(
  aoEscolher: (melhoria: Melhoria) => void,
  pintarArte: PintarArte = () => false,
): (mundo: MundoLeitura) => void {
  const tela = achar("escolha");
  const lista = achar("opcoes");
  let mostradas: readonly Melhoria[] | null = null;
  let escolhendo = false;

  const escolher = (indice: number): void => {
    const melhoria = mostradas?.[indice];
    if (!melhoria || escolhendo) return;
    escolhendo = true;
    cartas.forEach((carta, k) => carta.botao.classList.add(k === indice ? "escolhida" : "recusada"));
    setTimeout(() => aoEscolher(melhoria), ESPERA_ESCOLHA);
  };
  const cartas = [0, 1, 2].map((k) => montarCarta(k, escolher));

  addEventListener("keydown", (e) => {
    if (/^(Digit|Numpad)[1-3]$/.test(e.code)) escolher(Number(e.code.at(-1)) - 1);
  });

  return (mundo) => {
    const [jogador] = mundo.with("escolha");
    const opcoes = jogador?.escolha.opcoes ?? null;
    if (opcoes === mostradas) return;
    mostradas = opcoes;
    escolhendo = false;
    tela.hidden = !opcoes;
    if (!opcoes) return;

    lista.replaceChildren(
      ...opcoes.flatMap((melhoria, k) => {
        const carta = cartas[k];
        if (!carta) return [];
        const { titulo, efeito, valor } = TEXTOS[melhoria];
        carta.nome.textContent = titulo;
        carta.efeito.textContent = efeito;
        carta.valor.textContent = valor;
        carta.janela.replaceChildren();
        if (!pintarArte(melhoria, carta.janela)) carta.janela.innerHTML = arteDoSimbolo(melhoria);
        // reinicia a entrada: as cartas chegam viradas e giram
        carta.botao.classList.remove("entra", "escolhida", "recusada");
        void carta.botao.offsetWidth;
        carta.botao.classList.add("entra");
        return [carta.botao];
      }),
    );
  };
}
