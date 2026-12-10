import type { MundoLeitura } from "../mundo/mundo";
import { achar } from "./elemento";

/** Mostra vida, pontos e nível e, quando o jogador morre, a tela de fim. */
export function criarPainel(aoReiniciar: () => void): (mundo: MundoLeitura) => void {
  const vida = achar("vida");
  const pontos = achar("pontos");
  const nivel = achar("nivel");
  const barra = achar("barra");
  const fim = achar("fim");
  const resultado = achar("resultado");
  const reiniciar = achar("reiniciar");
  reiniciar.addEventListener("click", aoReiniciar);

  let mostrado = "";

  return (mundo) => {
    const [jogador] = mundo.with("jogador", "vida");
    const [contagem] = mundo.with("placar");
    const resta = jogador?.vida.resta ?? 0;
    const mortos = contagem?.placar.mortos ?? 0;

    const [aprendiz] = mundo.with("experiencia");
    const experiencia = aprendiz?.experiencia;

    // Só mexe na página quando algo mudou.
    const agora = `${resta}/${mortos}/${experiencia?.nivel}/${experiencia?.pontos}`;
    if (agora === mostrado) return;
    mostrado = agora;

    vida.textContent = "♥".repeat(resta);
    vida.setAttribute("aria-label", `Vida: ${resta}`);
    pontos.textContent = `${mortos}`;
    if (experiencia) {
      nivel.textContent = `Nível ${experiencia.nivel}`;
      barra.style.width = `${Math.min(100, (experiencia.pontos / experiencia.meta) * 100)}%`;
    }
    resultado.textContent = mortos === 1 ? "Você matou 1 inimigo" : `Você matou ${mortos} inimigos`;

    const acabou = !jogador;
    if (acabou && fim.hidden) {
      fim.hidden = false;
      reiniciar.focus(); // assim Enter e espaço já reiniciam
    } else if (!acabou) {
      fim.hidden = true;
      reiniciar.blur();
    }
  };
}
