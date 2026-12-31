import { achar } from "./elemento";

interface Chave {
  /** O elemento do botão, e o nome com que a escolha fica guardada no navegador. */
  id: string;
  guardado: string;
  ligado: string;
  desligado: string;
  tecla: string;
}

/** Botão que liga e desliga todo o som. A tecla M faz o mesmo. */
export function criarBotaoDeSom(aoMudar: (ligado: boolean) => void): void {
  criarBotao({ id: "som", guardado: "masmorra-som", ligado: "Som: ligado", desligado: "Som: desligado", tecla: "KeyM" }, aoMudar);
}

/** Botão que liga e desliga só a música. A tecla N faz o mesmo. */
export function criarBotaoDeMusica(aoMudar: (ligada: boolean) => void): void {
  criarBotao({ id: "musica", guardado: "masmorra-musica", ligado: "Música: ligada", desligado: "Música: desligada", tecla: "KeyN" }, aoMudar);
}

function criarBotao(chave: Chave, aoMudar: (ligado: boolean) => void): void {
  const botao = achar(chave.id);
  let ligado = lembrar(chave.guardado);

  function aplicar(): void {
    botao.textContent = ligado ? chave.ligado : chave.desligado;
    aoMudar(ligado);
  }
  function alternar(): void {
    ligado = !ligado;
    guardar(chave.guardado, ligado);
    aplicar();
  }

  botao.addEventListener("click", () => {
    alternar();
    botao.blur(); // senão o espaço desligaria o som no meio do jogo
  });
  addEventListener("keydown", (e) => {
    if (e.code === chave.tecla && !e.repeat) alternar();
  });
  aplicar();
}

// O navegador pode recusar a memória local; nesse caso, o som só volta ligado na próxima vez.
function lembrar(guardado: string): boolean {
  try {
    return localStorage.getItem(guardado) !== "desligado";
  } catch {
    return true;
  }
}

function guardar(guardado: string, ligado: boolean): void {
  try {
    localStorage.setItem(guardado, ligado ? "ligado" : "desligado");
  } catch {
    /* sem memória, sem problema */
  }
}
