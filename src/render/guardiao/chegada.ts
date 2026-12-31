import { ARRIVAL_SECONDS } from "../../calculo/boss";
import { interpolate, type Keyframe } from "../keyframes";
import type { Ondas } from "./tentaculos";

/** Na morte, quando o corpo estoura. */
export const ESTOURO = 2.1;
/** Quando o chão arrebenta. */
export const ROMPE = 1.1;

/** Três pancadas por baixo do chão, cada uma rachando mais. */
export const PANCADAS = [0.25, 0.6, 0.9] as const;
/** Os três puxões com que ele se arrasta para fora. */
export const PUXOES = [2.4, 3.05, 3.65] as const;
/** Quando ele dá o urro. */
export const URRO = 5.12;

/** Quando cada tentáculo sai. Fora de ordem, para não parecer coreografia. */
const SAIDAS = [1.12, 1.5, 1.25, 1.78, 1.34, 1.98, 1.16, 1.64, 1.88, 1.42] as const;
const CRESCE = 0.26;
const HESITA = 0.3;
const TOMBA = 0.34;

/** Quando cada tentáculo bate no chão. */
export const BATIDAS: readonly number[] = SAIDAS.map((saida) => saida + CRESCE + HESITA + TOMBA * 0.8);

const FENDA: Keyframe[] = [[0.2, 0], [0.26, 0.3], [0.55, 0.33], [0.61, 0.6], [0.85, 0.63], [0.91, 0.86], [ROMPE, 1]];
const BURACO: Keyframe[] = [[ROMPE, 0], [ROMPE + 0.1, 1.15], [ROMPE + 0.22, 1]];
const BRASA: Keyframe[] = [[0.1, 0], [0.26, 1], [0.5, 0.5], [0.62, 1.4], [0.8, 0.8], [ROMPE, 3], [1.8, 1.3], [URRO, 0.9], [URRO + 0.1, 2.2], [ARRIVAL_SECONDS, 0.45]];
const ESCURO: Keyframe[] = [[0, 0], [0.7, 1], [4.5, 1], [5.3, 0]];
const ALTURA: Keyframe[] = [[2.35, -4], [2.72, -2.15], [2.98, -2.45], [3.36, -1], [3.6, -1.28], [4.02, 0.3], [4.32, 0]];
const TOMBO: Keyframe[] = [[2.35, 0], [2.72, 0.17], [2.98, 0.1], [3.36, -0.2], [3.6, -0.11], [4.02, 0.1], [4.35, 0]];
const ESTICA: Keyframe[] = [[2.35, 1], [2.55, 1.13], [2.85, 0.92], [3.2, 1.13], [3.48, 0.92], [3.88, 1.15], [4.16, 0.86], [4.45, 1], [4.95, 1], [URRO, 0.84], [URRO + 0.12, 1.13], [ARRIVAL_SECONDS, 1]];
const ABERTO: Keyframe[] = [[4.3, 0], [4.42, 0.16], [4.54, 0.03], [4.62, 1.2], [4.95, 1], [URRO, 0.55], [URRO + 0.1, 1.55], [ARRIVAL_SECONDS, 1]];
/** O olho procura o jogador de um lado e do outro antes de encarar. */
const OLHAR: Keyframe[] = [[4.62, 0], [4.7, -1], [4.84, -1], [4.91, 1], [5.02, 1], [URRO, 0]];
const BRILHO: Keyframe[] = [[4.5, 0.2], [4.64, 2.2], [4.9, 1], [URRO, 1], [URRO + 0.1, 4], [ARRIVAL_SECONDS, 0.9]];

/** A pose do Guardião no instante t da chegada. */
export function posar(t: number) {
  return {
    fenda: interpolate(t, FENDA),
    buraco: interpolate(t, BURACO),
    brasa: interpolate(t, BRASA),
    escuro: interpolate(t, ESCURO),
    altura: interpolate(t, ALTURA),
    tombo: interpolate(t, TOMBO),
    estica: interpolate(t, ESTICA),
    aberto: interpolate(t, ABERTO),
    olhar: interpolate(t, OLHAR),
    brilho: interpolate(t, BRILHO),
  };
}

/** Põe cada tentáculo no seu momento: sai em pé, hesita e tomba no chão. */
export function posarTentaculos(t: number, ondas: Ondas): void {
  for (const [i, saida] of SAIDAS.entries()) {
    ondas.erguido.value[i] = interpolate(t, [[saida, 0], [saida + CRESCE, 1.06], [saida + CRESCE + HESITA, 1]]);
    const tomba = saida + CRESCE + HESITA;
    const parte = Math.min(1, Math.max(0, (t - tomba) / TOMBA));
    ondas.deitado.value[i] = parte * parte; // cai acelerando
  }
}
