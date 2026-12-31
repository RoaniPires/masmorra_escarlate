import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** Quanto o tiro guiado vira logo que sai, em radianos por segundo. */
const VIRADA = 5;
/** Quanto a virada cresce a cada segundo de voo: a curva vai fechando e o tiro não fica rodando em volta do alvo. */
const FECHA = 25;

/**
 * Vira o tiro guiado aos poucos na direção do seu inimigo, sem mudar a rapidez. Se o inimigo some,
 * deixa de ser alvo ou o tiro é devolvido pela pá, o tiro segue reto.
 */
export function sistemaGuiarTiros(mundo: Mundo, { dt }: Quadro): void {
  for (const tiro of [...mundo.with("guiado", "posicao", "velocidade")]) {
    const { guiado, posicao, velocidade } = tiro;
    const { alvo } = guiado;
    if (tiro.refletido || alvo.persegue === undefined || !alvo.posicao || !mundo.has(alvo)) {
      mundo.removeComponent(tiro, "guiado");
      continue;
    }
    guiado.idade += dt;
    const rapidez = Math.hypot(velocidade.x, velocidade.z);
    const rumo = Math.atan2(velocidade.z, velocidade.x);
    const falta = Math.atan2(alvo.posicao.z - posicao.z, alvo.posicao.x - posicao.x) - rumo;
    // A diferença de ângulo entre -π e π, para virar pelo lado mais curto.
    const curta = Math.atan2(Math.sin(falta), Math.cos(falta));
    const limite = (VIRADA + FECHA * guiado.idade) * dt;
    const novo = rumo + Math.max(-limite, Math.min(limite, curta));
    velocidade.x = Math.cos(novo) * rapidez;
    velocidade.z = Math.sin(novo) * rapidez;
  }
}
