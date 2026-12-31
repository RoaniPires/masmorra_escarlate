import { type BufferGeometry, CylinderGeometry, MathUtils, PlaneGeometry, SphereGeometry, type Vector3 } from "three";
import { bump, hex, reshape, sculpt, tint } from "../creatures/sculpt";
import { interpolate, type Keyframe } from "../keyframes";
import { noise, relief } from "../noise";
import { DARK_CLOTH, LIGHT_CLOTH, PART } from "./parts";

const { clamp, lerp } = MathUtils;

interface Cloth {
  part: number;
  columns: number;
  rows: number;
  /** Radius at each height, from 0 (hem) to 1 (collar). */
  profile: Keyframe[];
  bottom: number;
  top: number;
  train: number;
}

/** A cylinder that becomes clothing, with deep pleats and a ragged hem. */
export function sew({ part, columns, rows, profile, bottom, top, train }: Cloth): BufferGeometry {
  const pleats: { height: number; pleat: number; angle: number }[] = [];
  const geometry = sculpt(new CylinderGeometry(1, 1, 1, columns, rows, true), (p) => {
    const height = p.y + 0.5;
    const angle = Math.atan2(p.x, p.z);
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    const low = (1 - height) ** 1.6;
    const back = (1 - c) / 2;
    const pleat = Math.sin(angle * 9 + noise(s * 2, height * 2, c * 2) * 4);
    const tooth = Math.abs(Math.sin(angle * 6.5 + noise(s * 3, 1, c * 3) * 3)) * 0.75;
    const tear = (tooth + (noise(s * 5, 4, c * 5) + 0.5) * 0.6) * 0.62;
    const y = lerp(bottom, top, height) + tear * (1 - height) ** 3 - back * train * 0.15 * low;
    const unevenness = 1 + pleat * (0.05 + 0.11 * low) + relief(s * 3, y * 3, c * 3, 2) * 0.12;
    const radius = interpolate(height, profile) * unevenness + back * train * low;
    pleats.push({ height, pleat, angle });
    p.set(s * radius, y, c * radius * 0.86);
  });

  return tint(geometry, part, (p, color, i) => {
    const { height, pleat, angle } = pleats[i] ?? { height: 1, pleat: 0, angle: 0 };
    color.lerpColors(DARK_CLOTH, LIGHT_CLOTH, clamp(0.42 + pleat * 0.4 + relief(p.x * 5, p.y * 5, p.z * 5, 2) * 0.6, 0, 1));
    color.multiplyScalar(0.55 + 0.45 * clamp(pleat * 0.5 + 0.5, 0, 1));
    if (part === PART.cape) {
      color.multiplyScalar(0.8 + height * 0.5);
      return 0;
    }
    color.multiplyScalar(1 - 0.55 * clamp((p.y - 0.55) * 1.6, 0, 1)); // the shadow of the cape
    // The corruption climbs from the hem like veins.
    const vein = (1 - Math.abs(noise(Math.sin(angle) * 4, p.y * 4, Math.cos(angle) * 4))) ** 16 * clamp(1 - height * 2.2, 0, 1);
    color.lerp(hex("#b3182c"), clamp(vein * 0.9, 0, 0.85));
    return vein * 0.75;
  });
}

/** Shell open in front, with the tip fallen back. */
export function sculptHood(): BufferGeometry {
  const opening = 0.74;
  const rimAt = (p: Vector3) => bump(Math.abs(Math.atan2(p.x, p.z)) - opening, 0.16);
  const smoothGeometry = new SphereGeometry(1, 20, 11, Math.PI / 2 + opening, Math.PI * 2 - opening * 2, 0, Math.PI * 0.82);
  const hood = sculpt(smoothGeometry, (p) => {
    const upper = Math.max(0, p.y);
    const rim = rimAt(p);
    const swell = 1 + relief(p.x * 2.5, p.y * 2.5, p.z * 2.5, 3) * 0.16 + rim * 0.09;
    p.set(
      p.x * 0.33 * swell,
      1.74 + p.y * 0.42 * swell + upper ** 3 * 0.18,
      p.z * 0.34 * swell - upper ** 2.2 * 0.32 + 0.02 + rim * 0.05,
    );
  });
  return tint(hood, PART.hood, (p, color) => {
    color.lerpColors(DARK_CLOTH, LIGHT_CLOTH, clamp(0.45 + relief(p.x * 6, p.y * 6, p.z * 6, 3) * 1.5, 0, 1));
    color.lerp(hex("#6b4a24"), rimAt(p) * 0.5);
    return 0;
  });
}

/** Priest's band hanging on the chest, with a golden hem. */
export function sculptStole(side: 1 | -1, length: number): BufferGeometry {
  const stole = reshape(new PlaneGeometry(0.13, length, 4, 6), (p) => {
    const t = 0.5 - p.y / length;
    p.set(side * 0.115 + p.x + side * t * 0.05, 1.46 - t * length, 0.27 + 0.2 * Math.min(1, t * 2.2) + t * 0.05);
  });
  return tint(stole, PART.stole, (p, color) => {
    const x = p.x - side * 0.115 - ((side * (1.46 - p.y)) / length) * 0.05;
    color.copy(hex(Math.abs(x) > 0.05 ? "#b8863f" : "#8f1424"));
    return 0;
  });
}
