import type { MundoLeitura } from "../mundo/mundo";
import { achar } from "./elemento";

/** Mostra a vida do chefe enquanto ele estiver na arena. */
export function criarBarraDoChefe(): (mundo: MundoLeitura) => void {
  const caixa = achar("chefe");
  const barra = achar("vida-chefe");
  const nome = achar("nome-chefe");
  let mostrada = 0;

  return (mundo) => {
    const [quem] = mundo.with("chefe", "vida");
    const resta = quem ? quem.vida.resta / quem.chefe.total : 0;
    // O nome muda com quem está na arena.
    const titulo = quem?.lorde ? "Lorde do Instante" : quem?.coracaoTormenta ? "Coração da Tormenta" : "Guardião Escarlate";
    if (nome.textContent !== titulo) nome.textContent = titulo;
    if (resta === mostrada) return;
    mostrada = resta;
    caixa.hidden = resta === 0;
    barra.style.width = `${resta * 100}%`;
  };
}
