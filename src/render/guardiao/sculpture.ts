import { type BufferGeometry, CatmullRomCurve3, ConeGeometry, type Curve, MathUtils, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { bump, hex, type Paint, reshape, sculpt, solid, tint } from "../creatures/sculpt";
import { createRandom, noise, relief } from "../noise";
import { progressAlong } from "../tube";
import { annotate, TENTACLES } from "./tentacles";

const { smoothstep, clamp } = MathUtils;

const BLOOD = hex("#1d0509");
const FLESH = hex("#7a1a26");
const WOUND = hex("#c9594f");
const OLD_BONE = hex("#2a1610");
const BONE = hex("#e8d3ac");

const UP = new Vector3(0, 1, 0);

/** The eyeball, bulging a little in front. The pupil faces +z. */
export function sculptEyeball(): BufferGeometry {
  const eyeball = new SphereGeometry(1, 56, 40);
  reshape(eyeball, (p) => {
    const distance = Math.acos(clamp(p.y, -1, 1));
    p.multiplyScalar(1 + 0.07 * (1 - smoothstep(distance, 0.3, 0.7)));
  });
  return eyeball.rotateX(Math.PI / 2);
}

/** Half a sphere of crumpled flesh, with wrinkles and warts. The side is 1 for the upper one and -1 for the lower. */
export function sculptEyelid(side: 1 | -1): BufferGeometry {
  const heights: number[] = [];
  const eyelid = sculpt(new SphereGeometry(1.1, 110, 50, 0, Math.PI * 2, 0, Math.PI / 2), (d) => {
    d.normalize();
    const y = d.y * side;
    const front = smoothstep(d.z, 0.1, 0.9);
    const mass = relief(d.x * 2.4, y * 2.4, d.z * 2.4);
    const band = front * smoothstep(d.y, 0.03, 0.2) * (1 - smoothstep(d.y, 0.5, 0.95));
    const wrinkle = Math.sin(d.y * 34 + relief(d.x * 3, y * 3, d.z * 3) * 7) * band;
    const wart = Math.max(0, noise(d.x * 8, y * 8, d.z * 8) - 0.28) * (1 - front * 0.7);
    heights.push(mass * 1.3 + wrinkle * 0.35 + wart * 1.5);
    d.multiplyScalar(1.12 + mass * 0.18 + wrinkle * 0.024 + wart * 0.45 + bump(d.y, 0.07) * 0.1);
  });
  // The bottom of the folds is dark, and the top, light.
  tint(eyelid, 0, (_point, color, i) => {
    const t = clamp(0.5 + (heights[i] ?? 0), 0, 1);
    if (t < 0.5) color.lerpColors(BLOOD, FLESH, t * 2);
    else color.lerpColors(FLESH, WOUND, t * 2 - 1);
    return 0;
  });
  return side < 0 ? eyelid.rotateZ(Math.PI) : eyelid;
}

interface RoughTube {
  segments: number;
  sides: number;
  /** Thickness at each height, from 0 (base) to 1 (tip). */
  width: (t: number) => number;
  /** "unevenness" is how much the point sticks out. */
  paint: (color: Parameters<Paint>[1], t: number, unevenness: number) => void;
}

/** A tube that narrows to the tip, with an uneven surface: it makes both horns and tentacles. */
function sculptRoughTube(curve: Curve<Vector3>, { segments, sides, width, paint }: RoughTube): BufferGeometry {
  const ring = sides + 1;
  const center = new Vector3();
  const unevenness: number[] = [];
  const tube = reshape(new TubeGeometry(curve, segments, 1, sides, false), (p, i) => {
    const t = progressAlong(i, segments, sides);
    if (i % ring === 0) curve.getPointAt(t, center);
    const angle = ((i % ring) / sides) * Math.PI * 2;
    const lump = relief(Math.cos(angle) * 1.5 + center.x * 3, center.y * 5, Math.sin(angle) * 1.5 + center.z * 3, 3);
    unevenness.push(lump);
    p.sub(center).multiplyScalar(width(t) * (1 + lump * 0.25)).add(center);
  });
  return tint(tube, 0, (_point, color, i) => {
    paint(color, progressAlong(i, segments, sides), unevenness[i] ?? 0);
    return 0;
  });
}

/** Crown of nine horns. */
export function sculptHorns(): BufferGeometry {
  return mergeGeometries(Array.from({ length: 9 }, (_, k) => {
    const i = k - 4, angle = i * 0.34, length = 1.15 - Math.abs(i) * 0.12;
    const direction = new Vector3(Math.sin(angle), Math.cos(angle), -0.45).normalize();
    const base = direction.clone().multiplyScalar(0.98);
    const middle = direction.clone().multiplyScalar(1.1 + length * 0.55).add(new Vector3(0, 0, -0.28));
    const tip = direction.clone().multiplyScalar(1.1 + length * 0.9).add(new Vector3(Math.sin(angle) * 0.1, 0.16, 0.34));
    return sculptRoughTube(new CatmullRomCurve3([base, middle, tip]), {
      segments: 30,
      sides: 9,
      width: (t) => 0.17 * ((1 - t) ** 0.75 * (1 + 0.09 * Math.sin(t * 60)) + 0.01),
      paint: (color, t, lump) => color.lerpColors(OLD_BONE, BONE, clamp(t * 1.25 + lump * 0.7, 0, 1)),
    });
  }));
}

/** Bone thorns on the edge of the eyelid. */
export function sculptLashes(side: 1 | -1): BufferGeometry {
  return mergeGeometries(Array.from({ length: 15 }, (_, k) => {
    const angle = (k - 7) * 0.17, sin = Math.sin(angle), cos = Math.cos(angle);
    const outward = new Vector3(sin, -0.35 * side, cos).normalize();
    const thorn = new ConeGeometry(0.05, 0.3 + 0.1 * Math.cos(angle * 1.4), 6, 3).translate(0, 0.14, 0);
    thorn.applyQuaternion(new Quaternion().setFromUnitVectors(UP, outward)).translate(sin * 1.2, 0.05 * side, cos * 1.2);
    return tint(thorn, 0, (p, color) => {
      color.lerpColors(OLD_BONE, BONE, clamp((Math.hypot(p.x, p.z) - 1.15) * 4, 0, 1));
      return 0;
    });
  }));
}

/** Tentacles that go down and spread over the floor, with suckers. */
export function sculptTentacles(): BufferGeometry {
  const random = createRandom(7);
  const segments = 36, sides = 9;
  return mergeGeometries(Array.from({ length: TENTACLES }, (_, i) => {
    const angle = (i / TENTACLES) * Math.PI * 2 + 0.2;
    const x = Math.cos(angle), z = Math.sin(angle);
    const spread = 1.3 + random() * 0.8;
    const start = i % 2 ? 0.6 : 0.4;
    const path: [distance: number, height: number][] = [
      [start, -0.7],
      [start + 0.35, -1],
      [start + 0.4, -1.4],
      [start + 0.4 + spread * 0.5, -1.6],
      [start + 0.4 + spread, -1.5 + random() * 0.4],
    ];
    const curve = new CatmullRomCurve3(path.map(([distance, height]) => new Vector3(x * distance, height, z * distance)));
    const radius = 0.17 + random() * 0.05;
    const width = (t: number) => radius * ((1 - t) ** 0.8 + 0.03);
    const arm = sculptRoughTube(curve, { segments, sides, width, paint: (color, t, lump) => color.lerpColors(FLESH, BLOOD, clamp(t * 0.8 - lump, 0, 1)) });
    annotate(arm, i, angle, curve, (index) => progressAlong(index, segments, sides));
    return [arm, ...sculptSuckers(curve, i, angle, width)];
  }).flat());
}

function sculptSuckers(curve: Curve<Vector3>, tentacle: number, angle: number, widthAt: (t: number) => number): BufferGeometry[] {
  const inward = new Vector3(-Math.cos(angle), 0, -Math.sin(angle));
  const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), inward);
  return Array.from({ length: 8 }, (_, i) => {
    const t = 0.2 + i * 0.08;
    const radius = widthAt(t);
    const spot = curve.getPointAt(t).addScaledVector(inward, radius * 0.95);
    const sucker = new TorusGeometry(radius * 0.42, radius * 0.2, 5, 8).applyQuaternion(rotation).translate(spot.x, spot.y, spot.z);
    annotate(sucker, tentacle, angle, curve, () => t);
    return tint(sucker, 0, solid("#d98a78"));
  });
}
