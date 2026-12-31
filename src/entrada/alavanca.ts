import type { PlayerInput } from "../mundo/frame";

/** Ponto da tela, em pixels. */
export interface Ponto {
  x: number;
  y: number;
}

/** Arrasto menor que isto é tremor do dedo. */
const TREMOR = 6;

/** O centro nunca fica mais longe do dedo do que isto. */
const CORDA = 24;

/** A direção do centro até o dedo, e o centro novo, puxado pelo dedo como se houvesse uma corda. */
export function puxar(centro: Ponto, dedo: Ponto): { centro: Ponto; direcao: PlayerInput } {
  const x = dedo.x - centro.x;
  const y = dedo.y - centro.y;
  const distancia = Math.hypot(x, y);
  if (distancia < TREMOR) return { centro, direcao: { x: 0, z: 0 } };

  const direcao = { x: x / distancia, z: y / distancia };
  if (distancia <= CORDA) return { centro, direcao };
  return { centro: { x: dedo.x - direcao.x * CORDA, y: dedo.y - direcao.z * CORDA }, direcao };
}
