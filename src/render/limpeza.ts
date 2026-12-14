import type { Color as Cor, DirectionalLight, HemisphereLight } from "three";
import { Color } from "three";
import type { MundoLeitura } from "../mundo/mundo";
import type { Limpeza } from "./chao";

/** Quantos chefes derrotados até a arena ficar limpa. */
const PASSOS = 4;
/** Casas por segundo da onda de limpeza, e até onde ela vai. */
const ONDA = 22;
const ALCANCE = 150;

/** As cores da Tormenta e da ruína limpa: fundo, céu, chão (luz de baixo) e sol. */
const TORMENTA = { fundo: "#1a070b", ceu: "#c9b0c9", chao: "#3a2026", sol: "#ffd9c9" };
const LIMPA = { fundo: "#7aa6d8", ceu: "#dfefff", chao: "#5a5040", sol: "#fff4dc" };

/**
 * A Tormenta recua a cada chefe derrotado: o chão, as paredes e a luz vão da Tormenta à ruína
 * limpa em quatro passos. Cada passo chega numa onda que sai de onde o chefe caiu.
 */
export function criarLimpeza(limpeza: Limpeza, ceu: HemisphereLight, sol: DirectionalLight, fundo: Cor): (mundo: MundoLeitura, dt: number) => void {
  let passo = 0;
  let onda = -1;
  const queda = { x: 0, z: 0 };
  const de = new Color();
  const para = new Color();

  function pintar(quanto: number): void {
    fundo.set(de.set(TORMENTA.fundo).lerp(para.set(LIMPA.fundo), quanto));
    ceu.color.set(de.set(TORMENTA.ceu).lerp(para.set(LIMPA.ceu), quanto));
    ceu.groundColor.set(de.set(TORMENTA.chao).lerp(para.set(LIMPA.chao), quanto));
    sol.color.set(de.set(TORMENTA.sol).lerp(para.set(LIMPA.sol), quanto));
  }
  pintar(0);

  return (mundo, dt) => {
    limpeza.uT.value += dt;
    // Onde o último chefe caiu: a onda sai dali.
    for (const { evento, posicao } of mundo.with("evento", "posicao")) {
      if (evento.tipo === "morte" && (evento.quem === "chefe" || evento.quem === "coracaoTormenta")) {
        queda.x = posicao.x;
        queda.z = posicao.z;
      }
    }
    const [contagem] = mundo.with("relogio");
    const derrotados = contagem?.relogio.derrotados ?? 0;
    const alvo = Math.min(PASSOS, derrotados);
    if (alvo < passo) {
      // A partida recomeçou: a Tormenta volta de uma vez.
      passo = alvo;
      onda = -1;
      limpeza.uDe.value = limpeza.uPara.value = passo / PASSOS;
      limpeza.uOnda.value.z = 0;
      pintar(passo / PASSOS);
    } else if (alvo > passo && onda < 0) {
      limpeza.uDe.value = passo / PASSOS;
      passo += 1;
      limpeza.uPara.value = passo / PASSOS;
      onda = 0;
    }
    if (onda < 0) return;
    onda += dt * ONDA;
    limpeza.uOnda.value.set(queda.x, queda.z, onda);
    // A luz acompanha a onda enquanto ela cobre o que se vê.
    pintar(limpeza.uDe.value + (limpeza.uPara.value - limpeza.uDe.value) * Math.min(1, onda / 30));
    if (onda > ALCANCE) {
      onda = -1;
      limpeza.uDe.value = limpeza.uPara.value;
      limpeza.uOnda.value.z = 0;
    }
  };
}
