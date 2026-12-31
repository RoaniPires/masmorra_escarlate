import { type BufferGeometry, CatmullRomCurve3, MathUtils, SphereGeometry, Vector3 } from "three";
import { hex, reshape, sculpt, tint } from "../creatures/sculpt";
import { noise, relief } from "../noise";
import { createTube } from "../tube";
import { PART } from "./parts";

const { clamp } = MathUtils;

/** The living mass that carries the bell, coming out of the mouth. */
export function sculptFlesh(): BufferGeometry {
  const folds: number[] = [];
  const d = new Vector3();
  const flesh = sculpt(new SphereGeometry(1, 40, 20), (p, i) => {
    d.copy(p).normalize();
    const lump = relief(d.x * 2.2, d.y * 2.2, d.z * 2.2, 4);
    const fold = Math.sin(d.y * 20 + lump * 8) * 0.02;
    folds[i] = lump + fold * 3;
    const r = 1 + lump * 0.3 + fold;
    const y = d.y * r;
    const radius = (y > 0 ? 0.68 : 0.9 + 0.06 * Math.sin(Math.atan2(d.x, d.z) * 5)) * r;
    p.set(d.x * radius, Math.max(0.02, 0.28 + y * (y > 0 ? 0.55 : 0.3)), d.z * radius);
  });
  return tint(flesh, PART.flesh, (p, color, i) => {
    const vein = (1 - Math.abs(noise(p.x * 7, p.y * 7, p.z * 7))) ** 12;
    color.lerpColors(hex("#120104"), hex("#6e1420"), clamp(0.5 + (folds[i] ?? 0) * 1.6, 0, 1)).lerp(hex("#d0283a"), vein * 0.6);
    return vein * 0.5 + (p.y < 0.06 ? 0.15 : 0);
  });
}

/** Eyes peeking from under the mouth of the bell: [angle, distance, size]. */
const EYES = [[0.05, 0.95, 1], [0.38, 0.9, 0.5], [-0.32, 0.92, 0.7], [0.2, 0.86, 0.25], [-0.62, 0.88, 0.35], [0.7, 0.86, 0.8], [-0.12, 0.83, 0.2]] as const;

export function sculptEyes(): BufferGeometry[] {
  return EYES.map(([angle, distance, size]) => {
    const center = new Vector3(Math.sin(angle) * distance * 0.97, 0.17 + size * 0.05, Math.cos(angle) * distance * 0.97);
    const front = new Vector3(Math.sin(angle), 0.25, Math.cos(angle)).normalize();
    const eye = new SphereGeometry(0.032 + size * 0.035, 10, 8).rotateX(-0.25).translate(center.x, center.y, center.z);
    const direction = new Vector3();
    return tint(eye, PART.eye, (p, color) => {
      const facing = direction.copy(p).sub(center).normalize().dot(front);
      if (facing > 0.93) {
        color.copy(hex("#050102"));
        return 0;
      }
      if (facing > 0.72) {
        color.lerpColors(hex("#ffb02e"), hex("#a81420"), (0.93 - facing) * 5);
        return 1.2;
      }
      color.copy(hex("#a88a6e")).lerp(hex("#5a0a12"), clamp(1.2 - facing, 0, 1) * 0.8);
      return 0;
    });
  });
}

/** Strips of flesh that drag along the floor. */
export function sculptTongues(): BufferGeometry[] {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (i / 6) * Math.PI * 2 + 0.5;
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    const length = 0.6 + (i % 3) * 0.25;
    const path: [number, number][] = [[0.7, 0.25], [0.95, 0.1], [1.2 + length * 0.4, 0.04], [1.25 + length, 0.03]];
    const curve = new CatmullRomCurve3(path.map(([r, y]) => new Vector3(x * r + z * 0.05 * r * r, y, z * r - x * 0.05 * r * r)));
    const tongue = createTube(curve, (t) => 0.09 * ((1 - t) ** 0.7 + 0.08), 14, 6, () => new Vector3(0, 1, 0), 0.55);
    reshape(tongue, (p) => p.setY(Math.max(0.01, p.y)));
    return tint(tongue, PART.tongue, (point, color) => {
      color.lerpColors(hex("#5a0e16"), hex("#170204"), clamp((Math.hypot(point.x, point.z) - 0.8) * 0.9, 0, 1));
      return 0;
    });
  });
}
