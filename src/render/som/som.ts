import type { MundoLeitura } from "../../mundo/mundo";
import { criarMesa, type Mesa, prepararSons } from "./mesa";
import { criarOuvido } from "./ouvido";
import type { NomeDoLaco, NomeDoSom } from "./receitas";

export interface Som {
  tocar: (mundo: MundoLeitura) => void;
  ligar: (ligado: boolean) => void;
  ligarMusica: (ligada: boolean) => void;
}

export function criarSom(): Som {
  let contexto: AudioContext | null = null;
  let mesa: Mesa | null = null;
  let ligado = true;
  const ouvir = criarOuvido();
  let comMusica = true;

  // Buscar os sons não precisa de permissão: começa já, e o que chegar já pode tocar.
  const sons = new Map<NomeDoSom | NomeDoLaco, AudioBuffer[]>();
  void prepararSons((nome, versao) => {
    sons.set(nome, [...(sons.get(nome) ?? []), versao]);
  });

  // O navegador só deixa tocar som depois de um toque ou de uma tecla.
  function acordar(): void {
    contexto ??= new AudioContext();
    if (!mesa) {
      mesa = criarMesa(contexto, sons);
      mesa.ligar(ligado);
    }
    if (contexto.state !== "running") void contexto.resume();
  }
  for (const gesto of ["pointerdown", "pointerup", "keydown"]) addEventListener(gesto, acordar);
  // Com a aba escondida o jogo para, e o som para junto.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void contexto?.suspend();
    else void contexto?.resume();
  });

  return {
    ligar: (valor) => {
      ligado = valor;
      mesa?.ligar(valor);
    },
    ligarMusica: (valor) => {
      comMusica = valor;
    },
    tocar: (mundo) => {
      if (contexto?.state !== "running" || !mesa) return;
      const { toques, ventando, chefe } = ouvir(mundo);
      mesa.laco("caverna", 1, 1.5);
      mesa.laco("gotas", 1, 1.5);
      mesa.laco("vento", ventando ? 1 : 0, 0.35);
      mesa.laco("explorar", comMusica && !chefe ? 1 : 0, 1);
      mesa.laco("chefao", comMusica && chefe ? 1 : 0, 0.8);
      if (ligado) for (const toque of toques) mesa.tocar(toque);
    },
  };
}
