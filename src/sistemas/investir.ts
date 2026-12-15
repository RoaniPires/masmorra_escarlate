import { ESCARAVELHO } from "../calculo/inimigos";
import type { Mundo } from "../mundo/mundo";
import type { Quadro } from "../mundo/quadro";

/** A que distância da própria borda, em casas, ele considera que encostou. */
const FOLGA = 0.5;

/**
 * O escaravelho vira devagar para o jogador e anda para onde está virado, como uma carroça:
 * quem corre em volta dele chega às costas antes que ele termine de virar.
 */
export function sistemaInvestir(mundo: Mundo, { dt }: Quadro): void {
  const alvo = mundo.with("jogador", "posicao").first?.posicao;
  if (!alvo) return;
  for (const { escaravelho, posicao, velocidade, persegue, raio } of mundo.with("escaravelho", "posicao", "velocidade", "persegue", "raio").without("paralisado")) {
    const x = alvo.x - posicao.x;
    const z = alvo.z - posicao.z;
    const falta = Math.atan2(Math.sin(Math.atan2(x, z) - escaravelho.rumo), Math.cos(Math.atan2(x, z) - escaravelho.rumo));
    const passo = ESCARAVELHO.virada * dt;
    escaravelho.rumo += Math.max(-passo, Math.min(passo, falta));
    const anda = Math.hypot(x, z) > FOLGA + raio;
    velocidade.x = anda ? Math.sin(escaravelho.rumo) * persegue : 0;
    velocidade.z = anda ? Math.cos(escaravelho.rumo) * persegue : 0;
  }
}
