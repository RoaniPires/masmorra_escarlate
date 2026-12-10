import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";

const gerador = new ImprovedNoise();

/** Um valor irregular, mas sem saltos, para cada ponto do espaço. É o que dá textura natural às peças. */
export function ruido(x: number, y: number, z: number): number {
  return gerador.noise(x + 31.4, y + 17.7, z + 5.2);
}

/** Ruído somado em várias escalas: formas grandes com detalhes pequenos por cima. */
export function relevo(x: number, y: number, z: number, camadas = 4): number {
  let soma = 0;
  let forca = 0.5;
  let escala = 1;
  for (let i = 0; i < camadas; i++) {
    soma += forca * ruido(x * escala, y * escala, z * escala);
    escala *= 2.03;
    forca *= 0.5;
  }
  return soma;
}

/** Sorteio que dá sempre a mesma sequência, para o monstro nascer igual em toda partida. */
export function criarSorteio(semente: number): () => number {
  let atual = semente;
  return () => {
    atual = (atual * 16807) % 2147483647;
    return atual / 2147483647;
  };
}
