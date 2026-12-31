import { type BufferGeometry, MathUtils, PlaneGeometry } from "three";
import { hex, reshape } from "../creatures/sculpt";
import { relief } from "../noise";
import { createPiece } from "./parts";

const { clamp } = MathUtils;

const STRIPS = 11;
/** Height of the shoulders, where the cloak hangs from. */
const TOP = 3.35;

/** Tatters of scarlet cloud that fall from the shoulders and the back, and ripple. */
export function sculptCloak(): BufferGeometry[] {
  return Array.from({ length: STRIPS }, (_, k) => {
    const a = Math.PI + (k / (STRIPS - 1) - 0.5) * 2.9, sin = Math.sin(a), cos = Math.cos(a);
    const width = 0.4 + (k % 3) * 0.08, length = 2.4 + ((k * 5) % 4) * 0.35;
    const strip = reshape(new PlaneGeometry(width, length, 3, 30), (p) => {
      const across = p.x, t = 0.5 - p.y / length;
      // The tip tears into uneven shreds.
      const tear = t > 0.85 ? Math.abs(Math.sin(across * 40 + k)) * 0.25 * length * (t - 0.85) : 0;
      const outward = 0.25 + t * 0.9;
      p.set(sin * 0.55 + sin * outward * t + cos * across, TOP - t * length + tear, cos * 0.4 + cos * outward * t - sin * across - t * 0.3);
    });
    return createPiece(strip, "cloth", "cloak", (p, c) => {
      c.lerpColors(hex("#140204"), hex("#4a0a12"), clamp(0.5 + relief(p.x * 3, p.y * 3, p.z * 3, 2) * 1.6, 0, 1));
      const vein = Math.pow(1 - Math.abs(relief(p.x * 5, p.y * 2, p.z * 5, 1) * 4), 12);
      c.lerp(hex("#c0200f"), clamp(vein, 0, 0.35));
      return clamp(vein, 0, 1) * 0.18;
    }, k, (p) => clamp((TOP - p.y) / length, 0, 1));
  });
}
