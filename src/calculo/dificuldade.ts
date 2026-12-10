/** Quantos tiros aguenta o próximo inimigo, conforme quantos já foram chamados. */
export function resistencia(chamados: number): number {
  return 1 + Math.floor(chamados / 200);
}

/** Rapidez que todos os inimigos ganham, em casas por segundo, conforme quantos já foram chamados. */
export function raiva(chamados: number): number {
  return Math.min(8, chamados * 0.003);
}
