import { MathUtils, RepeatWrapping, type Texture } from "three";
import { colorTexture, createSheet } from "../canvas";
import { noise, relief } from "../noise";

const { smoothstep, lerp, clamp } = MathUtils;

const WIDTH = 512;
const HEIGHT = 256;

/** The angle, from the pupil, that the iris reaches. In radians. */
const IRIS = 0.56;

interface Pixel {
  r: number;
  g: number;
  b: number;
  /** How much it glows by itself, from 0 to 1. */
  glow: number;
}

/**
 * Paints the eyeball and, in a second image, only what glows. Each column of the image is an angle around the
 * pupil, and each row, the distance to it.
 */
export function paintEye(): { map: Texture; emissiveMap: Texture } {
  const color = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  const light = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let row = 0; row < HEIGHT; row++) {
    const distance = (row / HEIGHT) * Math.PI;
    for (let column = 0; column < WIDTH; column++) {
      const angle = (column / WIDTH) * Math.PI * 2;
      const x = Math.cos(angle), y = Math.sin(angle);
      const { r, g, b, glow } = distance < IRIS ? irisAt(distance, x, y) : whiteAt(distance, x, y);
      const i = (row * WIDTH + column) * 4;
      color.set([r, g, b, 255], i);
      light.set([r * glow, g * glow, b * glow, 255], i);
    }
  }
  return { map: createTexture(color), emissiveMap: createTexture(light) };
}

function irisAt(distance: number, x: number, y: number): Pixel {
  const t = distance / IRIS;
  const fiber = 0.75 + relief(x * 16, y * 16, distance * 4, 3) * 1.3;
  const heat = smoothstep(1 - t, 0.1, 0.75);
  const outline = 1 - smoothstep(t, 0.82, 1) * 0.9;
  const pupil = smoothstep(((distance * x) / 0.1) ** 2 + ((distance * y) / 0.44) ** 2, 0.85, 1.25);
  const light = fiber * outline * pupil;
  return {
    r: lerp(150, 255, heat) * light,
    g: lerp(14, 176, heat * heat) * light,
    b: lerp(20, 30, heat) * light,
    glow: outline * pupil * (1 - t * 0.55),
  };
}

/** The white of the eye, with veins that thicken towards the back. */
function whiteAt(distance: number, across: number, up: number): Pixel {
  const x = Math.sin(distance) * across, y = Math.sin(distance) * up, z = Math.cos(distance);
  const twist = relief(x * 3, y * 3, z * 3, 2) * 2;
  const thick = (1 - Math.abs(noise(x * 4 + twist, y * 4 + twist, z * 4))) ** 14;
  const thin = (1 - Math.abs(noise(x * 9 - twist, y * 9, z * 9 + twist))) ** 16 * 0.7;
  const vein = clamp((thick + thin) * smoothstep(distance, IRIS, 1.1), 0, 1);
  const dirt = smoothstep(distance, 0.7, 1.5);
  const edge = smoothstep(distance, IRIS, IRIS + 0.07);
  const tone = (clean: number, worn: number, blood: number, ring: number) => lerp(ring, lerp(lerp(clean, worn, dirt), blood, vein), edge);
  return { r: tone(236, 190, 150, 60), g: tone(215, 110, 12, 12), b: tone(186, 90, 22, 14), glow: 0 };
}

function createTexture(pixels: Uint8ClampedArray<ArrayBuffer>): Texture {
  const { canvas, g } = createSheet(WIDTH, HEIGHT);
  g.putImageData(new ImageData(pixels, WIDTH, HEIGHT), 0, 0);
  const texture = colorTexture(canvas);
  texture.wrapS = RepeatWrapping;
  return texture;
}
