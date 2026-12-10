import { achar } from "./elemento";

const CHAVE = "masmorra-som";

/** Botão que liga e desliga o som. A tecla M faz o mesmo. */
export function criarBotaoDeSom(aoMudar: (ligado: boolean) => void): void {
  const botao = achar("som");
  let ligado = lembrar();

  function aplicar(): void {
    botao.textContent = ligado ? "Som: ligado" : "Som: desligado";
    aoMudar(ligado);
  }
  function alternar(): void {
    ligado = !ligado;
    guardar(ligado);
    aplicar();
  }

  botao.addEventListener("click", () => {
    alternar();
    botao.blur(); // senão o espaço desligaria o som no meio do jogo
  });
  addEventListener("keydown", (e) => {
    if (e.code === "KeyM" && !e.repeat) alternar();
  });
  aplicar();
}

// O navegador pode recusar a memória local; nesse caso, o som só volta ligado na próxima vez.
function lembrar(): boolean {
  try {
    return localStorage.getItem(CHAVE) !== "desligado";
  } catch {
    return true;
  }
}

function guardar(ligado: boolean): void {
  try {
    localStorage.setItem(CHAVE, ligado ? "ligado" : "desligado");
  } catch {
    /* sem memória, sem problema */
  }
}
