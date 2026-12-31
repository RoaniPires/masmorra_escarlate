import { type BufferGeometry, CatmullRomCurve3, ConeGeometry, MathUtils, Quaternion, Vector3 } from "three";
import { tint } from "../creatures/sculpt";
import { interpolate, type Keyframe } from "../keyframes";
import { createTube, progressAlong } from "../tube";
import { BONE, LIGHT_SHELL, SHELL, tintBone, UP } from "./parts";

const { clamp } = MathUtils;

const THICKNESS: Keyframe[] = [[0, 0.8], [0.24, 0.5], [0.31, 1.25], [0.37, 1.2], [0.45, 0.55], [0.6, 1.2], [0.72, 1], [1, 0.03]];
const SEGMENTS = 14;
const SIDES = 5;

/** Insect arm, folded like that of a mantis and ending in a barbed blade. */
export function sculptArm(part: number, path: [number, number, number][], radius: number): BufferGeometry[] {
  const curve = new CatmullRomCurve3(path.map(([x, y, z]) => new Vector3(x, y, z)), false, "catmullrom", 0.35);
  const arm = tint(createTube(curve, (t) => radius * interpolate(t, THICKNESS), SEGMENTS, SIDES), part, (_point, color, i) => {
    const t = progressAlong(i, SEGMENTS, SIDES);
    color.lerpColors(SHELL, LIGHT_SHELL, clamp(t * 1.1 - 0.15 + Math.sin(t * 60) * 0.15, 0, 1));
    if (t > 0.72) color.lerp(BONE, (t - 0.72) * 2.8);
    return t > 0.34 && t < 0.4 ? 0.25 : 0;
  });

  const barbs = [0.52, 0.65, 0.78].map((t) => {
    const spot = curve.getPointAt(t);
    const direction = curve.getTangentAt(t);
    const outward = new Vector3(0, -direction.z, direction.y).normalize().addScaledVector(direction, 0.7).normalize();
    const barb = new ConeGeometry(radius * 0.35, radius * 1.7, 4, 1).translate(0, radius * 1.2, 0);
    barb.applyQuaternion(new Quaternion().setFromUnitVectors(UP, outward)).translate(spot.x, spot.y, spot.z);
    return tintBone(barb, part);
  });
  return [arm, ...barbs];
}
