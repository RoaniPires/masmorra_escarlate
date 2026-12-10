import type { MundoLeitura } from "../mundo/mundo";
import { achar } from "./elemento";

/** Mostra a vida do chefe enquanto ele estiver na arena. */
export function criarBarraDoChefe(): (mundo: MundoLeitura) => void {
  const caixa = achar("chefe");
  const barra = achar("vida-chefe");
  let mostrada = 0;

  return (mundo) => {
    const [quem] = mundo.with("chefe", "vida");
    const resta = quem ? quem.vida.resta / quem.chefe.total : 0;
    if (resta === mostrada) return;
    mostrada = resta;
    caixa.hidden = resta === 0;
    barra.style.width = `${resta * 100}%`;
  };
}
