import type { Camera } from "three";
import type { MundoLeitura } from "../mundo/mundo";

const DURACAO = 0.35;
const FORCA = 0.5;

/** Quem pede menos movimento no aparelho não vê a tela tremer. */
const CALMO = matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface Tremor {
  /** Chame depois de posicionar a câmera. */
  aplicar: (mundo: MundoLeitura, dt: number) => void;
  sacudir: (segundos: number) => void;
}

/** Sacode a câmera quando o jogador é ferido, o chefe chega ou alguém pede. */
export function criarTremor(camera: Camera): Tremor {
  let resta = 0;
  const sacudir = (segundos: number) => {
    resta = Math.max(resta, segundos);
  };
  return {
    sacudir,
    aplicar: (mundo, dt) => {
      resta = Math.max(0, resta - dt);
      for (const { evento } of mundo.with("evento")) {
        if (evento.tipo === "dor" || evento.tipo === "chefe") sacudir(DURACAO);
      }
      if (CALMO) return;

      const forca = Math.min(1, resta / DURACAO) * FORCA;
      camera.position.x += (Math.random() - 0.5) * 2 * forca;
      camera.position.y += (Math.random() - 0.5) * 2 * forca;
    },
  };
}
