import type { Camera } from "three";
import type { ReadonlyWorld } from "../mundo/world";

const DURACAO = 0.35;
const FORCA = 0.5;

/** Quem pede menos movimento no aparelho não vê a tela tremer. */
const CALMO = matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface Tremor {
  /** Chame depois de posicionar a câmera. */
  aplicar: (world: ReadonlyWorld, dt: number) => void;
  sacudir: (segundos: number) => void;
}

/** Sacode a câmera quando o jogador é ferido ou quando alguém pede. */
export function criarTremor(camera: Camera): Tremor {
  let resta = 0;
  const sacudir = (segundos: number) => {
    resta = Math.max(resta, segundos);
  };
  return {
    sacudir,
    aplicar: (world, dt) => {
      resta = Math.max(0, resta - dt);
      for (const { event } of world.with("event")) {
        if (event.kind === "hurt" || event.kind === "knockback") sacudir(DURACAO);
      }
      if (CALMO) return;

      const forca = Math.min(1, resta / DURACAO) * FORCA;
      camera.position.x += (Math.random() - 0.5) * 2 * forca;
      camera.position.y += (Math.random() - 0.5) * 2 * forca;
    },
  };
}
