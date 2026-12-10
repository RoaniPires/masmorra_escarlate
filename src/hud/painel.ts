import type { MundoLeitura } from "../mundo/mundo";

/** Mostra vida e pontos e, quando o jogador morre, a tela de fim. */
export function criarPainel(aoReiniciar: () => void): (mundo: MundoLeitura) => void {
  const vida = achar("vida");
  const pontos = achar("pontos");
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

    // Só mexe na página quando algo mudou.
    const agora = `${resta}/${mortos}`;
    if (agora === mostrado) return;
    mostrado = agora;

    vida.textContent = "♥".repeat(resta);
    vida.setAttribute("aria-label", `Vida: ${resta}`);
    pontos.textContent = `${mortos}`;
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

function achar(id: string): HTMLElement {
  const elemento = document.getElementById(id);
  if (!elemento) throw new Error(`A página não tem o elemento #${id}.`);
  return elemento;
}
