import { CanvasTexture, SRGBColorSpace } from "three";

/** A blank canvas to paint a texture on. */
export function createSheet(width: number, height = width): { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("This browser cannot draw on a canvas.");
  return { canvas, g };
}

/** A texture whose colors are the ones painted, not raw numbers for a shader. */
export function colorTexture(canvas: HTMLCanvasElement, anisotropy = 1): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

export function withStops(gradient: CanvasGradient, stops: readonly (readonly [number, string])[]): CanvasGradient {
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

/** A round light that fades from the middle out, white to be colored by the material. */
export function softSpot(): CanvasTexture {
  const { canvas, g } = createSheet(64);
  g.fillStyle = withStops(g.createRadialGradient(32, 32, 0, 32, 32, 32), [[0, "rgba(255,255,255,1)"], [0.4, "rgba(255,255,255,.35)"], [1, "rgba(255,255,255,0)"]]);
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

export function fillOval(g: CanvasRenderingContext2D, paint: string | CanvasGradient, x: number, y: number, rx: number, ry: number): void {
  g.fillStyle = paint;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, 7);
  g.fill();
}

/** A circle drawn with the current line. */
export function strokeCircle(g: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  g.beginPath();
  g.arc(x, y, radius, 0, 7);
  g.stroke();
}
