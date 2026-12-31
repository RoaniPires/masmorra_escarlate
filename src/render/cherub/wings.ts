import { type BufferGeometry, MathUtils, PlaneGeometry } from "three";
import { bump, hex, reshape, tint } from "../creatures/sculpt";
import { PART } from "./parts";

const { clamp } = MathUtils;

/** Insect wing: thin membrane with dark veins. */
export function sculptWing(part: number, side: 1 | -1, length: number, width: number, rise: number, sweep: number): BufferGeometry {
  const spots: [number, number][] = [];
  const wing = reshape(new PlaneGeometry(1, 1, 10, 4), (p, i) => {
    const u = p.x + 0.5;
    const v = p.y * 2;
    const x = u * length;
    const y = v * width * 0.5 * Math.sin(Math.PI * Math.min(u, 0.985)) ** 0.6 * (0.8 + 0.4 * u);
    const x1 = x * Math.cos(rise) - y * Math.sin(rise);
    const y1 = x * Math.sin(rise) + y * Math.cos(rise);
    p.set(side * (0.16 + x1 * Math.cos(sweep)), 0.1 + y1, -0.1 - x1 * Math.sin(sweep) + v * 0.02);
    spots[i] = [u, v];
  });
  return tint(wing, part, (_point, color, i) => {
    const [u, v] = spots[i] ?? [0, 0];
    const vein = Math.max(bump(v - 0.45, 0.07), bump(v + 0.35, 0.07), bump(v, 0.05), bump(u - 0.35, 0.03), bump(u - 0.68, 0.025));
    color.lerpColors(hex("#e0b68a"), hex("#7a5a6e"), clamp(u + Math.abs(v) * 0.3, 0, 1)).lerp(hex("#2a1008"), vein * 0.85);
    return 0.08 * (1 - u);
  });
}

/** Prayer ribbon tied to the neck, with red letters. */
export function sculptRibbon(): BufferGeometry {
  const length = 1.15;
  const ribbon = reshape(new PlaneGeometry(0.085, length, 1, 16), (p) => {
    const t = 0.5 - p.y / length;
    const tear = t > 0.93 ? (Math.abs(p.x) * 6 - 0.2) * (t - 0.93) * 3 : 0;
    p.set(p.x * (1 - t * 0.25) + Math.sin(t * 4) * 0.03, -0.2 - t * 0.14, -0.14 - t * length + tear);
  });
  return tint(ribbon, PART.ribbon, (p, color) => {
    const t = (-0.14 - p.z) / length;
    const letter = bump(((t * 15) % 1) - 0.5, 0.18) * bump(p.x, 0.02);
    color.lerpColors(hex("#d9c8a0"), hex("#5a3a2a"), clamp(t * 1.2 - 0.1, 0, 1)).lerp(hex("#7a0c18"), letter * 0.9);
    return letter * 0.25;
  });
}
