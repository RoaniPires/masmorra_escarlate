import type { Entrada } from "../mundo/quadro";

const TECLAS: Record<string, Entrada> = {
  KeyW: { x: 0, z: -1 },
  KeyS: { x: 0, z: 1 },
  KeyA: { x: -1, z: 0 },
  KeyD: { x: 1, z: 0 },
  ArrowUp: { x: 0, z: -1 },
  ArrowDown: { x: 0, z: 1 },
  ArrowLeft: { x: -1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
};

/** Quantos pixels o dedo arrasta até o jogador andar na rapidez total. */
const ARRASTO = 60;

const entre = (valor: number) => Math.min(1, Math.max(-1, valor));

/** Escuta teclado e toque. Devolve a função que diz para onde o jogador quer ir agora. */
export function escutarControles(alvo: HTMLElement): () => Entrada {
  const apertadas = new Set<string>();
  let dedo: { id: number; x: number; y: number } | null = null;
  let arrasto: Entrada = { x: 0, z: 0 };

  addEventListener("keydown", (e) => {
    if (!(e.code in TECLAS)) return;
    e.preventDefault();
    apertadas.add(e.code);
  });
  addEventListener("keyup", (e) => apertadas.delete(e.code));
  addEventListener("blur", () => {
    apertadas.clear();
    soltar();
  });

  function soltar(): void {
    dedo = null;
    arrasto = { x: 0, z: 0 };
  }
  alvo.addEventListener("pointerdown", (e) => {
    if (dedo) return;
    dedo = { id: e.pointerId, x: e.clientX, y: e.clientY };
    alvo.setPointerCapture(e.pointerId);
  });
  alvo.addEventListener("pointermove", (e) => {
    if (e.pointerId !== dedo?.id) return;
    arrasto = { x: entre((e.clientX - dedo.x) / ARRASTO), z: entre((e.clientY - dedo.y) / ARRASTO) };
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
    return { x: entre(soma.x), z: entre(soma.z) };
  };
}
