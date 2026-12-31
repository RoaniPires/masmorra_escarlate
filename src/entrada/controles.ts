import type { PlayerInput } from "../mundo/frame";
import { puxar, type Ponto } from "./alavanca";

const TECLAS: Record<string, PlayerInput> = {
  KeyW: { x: 0, z: -1 },
  KeyS: { x: 0, z: 1 },
  KeyA: { x: -1, z: 0 },
  KeyD: { x: 1, z: 0 },
  ArrowUp: { x: 0, z: -1 },
  ArrowDown: { x: 0, z: 1 },
  ArrowLeft: { x: -1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
};

const entre = (valor: number) => Math.min(1, Math.max(-1, valor));

/** Escuta teclado e toque. Devolve a função que diz para onde o jogador quer ir agora. */
export function escutarControles(alvo: HTMLElement): () => PlayerInput {
  const apertadas = new Set<string>();
  let dedo: { id: number; centro: Ponto } | null = null;
  let arrasto: PlayerInput = { x: 0, z: 0 };
  let pausa: PlayerInput["pause"];

  addEventListener("keydown", (e) => {
    if (e.code === "Escape" && !e.repeat) pausa = "toggle";
    if (!(e.code in TECLAS)) return;
    e.preventDefault();
    apertadas.add(e.code);
  });
  addEventListener("keyup", (e) => apertadas.delete(e.code));
  addEventListener("blur", () => {
    apertadas.clear();
    soltar();
    pausa = "pause";
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pausa = "pause";
  });

  function soltar(): void {
    dedo = null;
    arrasto = { x: 0, z: 0 };
  }
  alvo.addEventListener("pointerdown", (e) => {
    pausa = "resume";
    if (dedo) return;
    dedo = { id: e.pointerId, centro: { x: e.clientX, y: e.clientY } };
    alvo.setPointerCapture(e.pointerId);
  });
  alvo.addEventListener("pointermove", (e) => {
    if (!dedo || e.pointerId !== dedo.id) return;
    const { centro, direcao } = puxar(dedo.centro, { x: e.clientX, y: e.clientY });
    dedo.centro = centro;
    arrasto = direcao;
  });
  for (const fim of ["pointerup", "pointercancel"] as const) {
    alvo.addEventListener(fim, (e) => {
      if (e.pointerId === dedo?.id) soltar();
    });
  }

  return () => {
    const soma = { ...arrasto };
    for (const codigo of apertadas) {
      soma.x += TECLAS[codigo]?.x ?? 0;
      soma.z += TECLAS[codigo]?.z ?? 0;
    }
    const pedido = pausa;
    pausa = undefined;
    return { x: entre(soma.x), z: entre(soma.z), pause: pedido };
  };
}
