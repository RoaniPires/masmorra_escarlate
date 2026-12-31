import type { MundoLeitura } from "../../mundo/mundo";
import { criarMesa, type Mesa, prepararSons } from "./mesa";
import { criarOuvido } from "./ouvido";
import type { NomeDoSom } from "./receitas";

export interface Som {
  tocar: (mundo: MundoLeitura) => void;
  ligar: (ligado: boolean) => void;
}

export function criarSom(): Som {
  let contexto: AudioContext | null = null;
  let mesa: Mesa | null = null;
  let ligado = true;
  const ouvir = criarOuvido();

  // Montar os sons não precisa de permissão: começa já, e o que ficar pronto já pode tocar.
  const sons = new Map<NomeDoSom, AudioBuffer[]>();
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

  return {
    ligar: (valor) => {
      ligado = valor;
      mesa?.ligar(valor);
    },
    tocar: (mundo) => {
      if (contexto?.state !== "running" || !mesa) return;
      const { toques, ventando } = ouvir(mundo, contexto.currentTime);
      mesa.ventar(ventando);
      if (ligado) for (const toque of toques) mesa.tocar(toque);
    },
  };
}
