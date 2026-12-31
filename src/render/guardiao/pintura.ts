import { CanvasTexture, MathUtils, RepeatWrapping, SRGBColorSpace, type Texture } from "three";
import { relief, noise } from "../noise";

const { smoothstep: suave, lerp, clamp } = MathUtils;

const LARGURA = 512;
const ALTURA = 256;

/** Até que ângulo, a partir da pupila, vai a íris. Em radianos. */
const IRIS = 0.56;

interface Ponto {
  r: number;
  g: number;
  b: number;
  /** Quanto o ponto brilha sozinho, de 0 a 1. */
  luz: number;
}

/**
 * Pinta o globo ocular e, numa segunda imagem, só o que brilha.
 * Cada coluna da imagem é um ângulo em volta da pupila, e cada linha, a distância até ela.
 */
export function pintarOlho(): { cor: Texture; brilho: Texture } {
  const cor = new Uint8ClampedArray(LARGURA * ALTURA * 4);
  const brilho = new Uint8ClampedArray(LARGURA * ALTURA * 4);

  for (let linha = 0; linha < ALTURA; linha++) {
    const longe = (linha / ALTURA) * Math.PI;
    for (let coluna = 0; coluna < LARGURA; coluna++) {
      const volta = (coluna / LARGURA) * Math.PI * 2;
      const x = Math.cos(volta);
      const y = Math.sin(volta);
      const { r, g, b, luz } = longe < IRIS ? iris(longe, x, y) : branco(longe, x, y);
      const i = (linha * LARGURA + coluna) * 4;
      cor.set([r, g, b, 255], i);
      brilho.set([r * luz, g * luz, b * luz, 255], i);
    }
  }
  return { cor: criarTextura(cor), brilho: criarTextura(brilho) };
}

function iris(longe: number, x: number, y: number): Ponto {
  const t = longe / IRIS;
  const fibra = 0.75 + relief(x * 16, y * 16, longe * 4, 3) * 1.3;
  const calor = suave(1 - t, 0.1, 0.75);
  const contorno = 1 - suave(t, 0.82, 1) * 0.9;
  const pupila = suave(((longe * x) / 0.1) ** 2 + ((longe * y) / 0.44) ** 2, 0.85, 1.25);
  const claro = fibra * contorno * pupila;
  return {
    r: lerp(150, 255, calor) * claro,
    g: lerp(14, 176, calor * calor) * claro,
    b: lerp(20, 30, calor) * claro,
    luz: contorno * pupila * (1 - t * 0.55),
  };
}

/** O branco do olho, com veias que engrossam para trás. */
function branco(longe: number, volta: number, altura: number): Ponto {
  const x = Math.sin(longe) * volta;
  const y = Math.sin(longe) * altura;
  const z = Math.cos(longe);
  const torcida = relief(x * 3, y * 3, z * 3, 2) * 2;
  const grossa = (1 - Math.abs(noise(x * 4 + torcida, y * 4 + torcida, z * 4))) ** 14;
  const fina = (1 - Math.abs(noise(x * 9 - torcida, y * 9, z * 9 + torcida))) ** 16 * 0.7;
  const veia = clamp((grossa + fina) * suave(longe, IRIS, 1.1), 0, 1);
  const sujo = suave(longe, 0.7, 1.5);
  const borda = suave(longe, IRIS, IRIS + 0.07);
  const tom = (limpo: number, gasto: number, sangue: number, aro: number) =>
    lerp(aro, lerp(lerp(limpo, gasto, sujo), sangue, veia), borda);
  return { r: tom(236, 190, 150, 60), g: tom(215, 110, 12, 12), b: tom(186, 90, 22, 14), luz: 0 };
}

function criarTextura(pontos: Uint8ClampedArray<ArrayBuffer>): Texture {
  const tela = document.createElement("canvas");
  tela.width = LARGURA;
  tela.height = ALTURA;
  tela.getContext("2d")?.putImageData(new ImageData(pontos, LARGURA, ALTURA), 0, 0);
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.wrapS = RepeatWrapping;
  return textura;
}
