import type { Camera } from "three";
import type { MundoLeitura } from "../mundo/mundo";

const DURACAO = 0.35;
const FORCA = 0.5;

/** Quem pede menos movimento no aparelho não vê a tela tremer. */
const CALMO = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Devolve a função que sacode a câmera quando o jogador é ferido ou o chefe chega. */
export function criarTremor(camera: Camera): (mundo: MundoLeitura, dt: number) => void {
  let resta = 0;
  return (mundo, dt) => {
    resta = Math.max(0, resta - dt);
    for (const { evento } of mundo.with("evento")) if (evento.tipo === "dor" || evento.tipo === "chefe") resta = DURACAO;
    if (CALMO) return;

    const forca = (resta / DURACAO) * FORCA;
    camera.position.x += (Math.random() - 0.5) * 2 * forca;
    camera.position.y += (Math.random() - 0.5) * 2 * forca;
  };
}
