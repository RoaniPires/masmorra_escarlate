import { resistencia } from "../calculo/dificuldade";
import { ESCARAVELHO, FICHAS, resistenciaDe, SEMEADOR, tamanhoDaViva, type TipoInimigo } from "../calculo/inimigos";
import type { Posicao } from "../componentes/componentes";
import type { Mundo } from "../mundo/mundo";

/** O quanto o inimigo aguenta depende de quantos já foram chamados na partida. */
export function criarInimigo(mundo: Mundo, posicao: Posicao, tipo: TipoInimigo, chamados: number): void {
  if (tipo === "viva") {
    criarAguaViva(mundo, posicao, 0, resistenciaDe("viva", chamados));
    return;
  }
  const { rapidez, raio, recompensa } = FICHAS[tipo];
  const inimigo = mundo.add({
    posicao,
    velocidade: { x: 0, z: 0 },
    persegue: rapidez,
    raio,
    recompensa,
    vida: { resta: resistenciaDe(tipo, chamados), protecao: 0 },
    aparencia: tipo,
  });
  if (tipo === "escaravelho") {
    // Anda para onde está virado e carrega a pá, que devolve os tiros de frente.
    const pa = ESCARAVELHO.pa * resistencia(chamados);
    mundo.addComponent(inimigo, "escaravelho", { rumo: 0 });
    mundo.addComponent(inimigo, "pa", { resta: pa, total: pa });
    return;
  }
  if (tipo !== "semeador") return;
  // O semeador gira em volta do jogador, cospe bolotas e tem corpo sólido.
  mundo.addComponent(inimigo, "orbita", { distancia: SEMEADOR.distancia });
  mundo.addComponent(inimigo, "semeia", { falta: SEMEADOR.intervalo * 1.5, intervalo: SEMEADOR.intervalo });
  mundo.addComponent(inimigo, "solido", true);
}

/** Uma água-viva do tamanho dado (0, a maior); "forca" é quanto a maior aguentava. */
export function criarAguaViva(mundo: Mundo, posicao: Posicao, tamanho: number, forca: number): void {
  const { escala, rapidez } = tamanhoDaViva(tamanho);
  mundo.add({
    posicao,
    velocidade: { x: 0, z: 0 },
    persegue: rapidez,
    raio: FICHAS.viva.raio * escala,
    recompensa: tamanho === 0 ? FICHAS.viva.recompensa : 1,
    // As filhas dividem a força da mãe: quanto menores, menos aguentam.
    vida: { resta: Math.max(1, Math.round(forca * escala * escala)), protecao: 0 },
    aparencia: "viva",
    aguaViva: { tamanho, forca },
  });
}
