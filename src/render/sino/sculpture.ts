import { BufferAttribute, type BufferGeometry, CatmullRomCurve3, Color, LatheGeometry, MathUtils, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { relief, noise } from "../noise";
import { interpolate, type Keyframe } from "../keyframes";

const { clamp, smoothstep: smooth } = MathUtils;

/** Height of the mouth of the bell, above the floor. */
export const BASE = 0.3;

/** Each part has a number, so that the graphics card knows how to move it. */
const PART = { bronze: 0, handle: 1, flesh: 2, eye: 3, tongue: 4, chain: 5 };

const bump = (distance: number, width: number) => Math.exp(-((distance / width) ** 2));

/** Colors each point and returns how much it glows by itself. */
type Paint = (point: Vector3, color: Color, index: number) => number;

function tint(geometry: BufferGeometry, part: number, paint: Paint): BufferGeometry {
  const positions = geometry.getAttribute("position");
  const colors = new Float32Array(positions.count * 3);
  const data = new Float32Array(positions.count * 2);
  const point = new Vector3();
  const color = new Color();
  for (let i = 0; i < positions.count; i++) {
    const glow = paint(point.fromBufferAttribute(positions, i), color, i);
    color.toArray(colors, i * 3);
    data.set([part, glow], i * 2);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setAttribute("aPart", new BufferAttribute(data, 2));
  geometry.deleteAttribute("uv");
  return geometry;
}

/** Radius of the bell at each height, from the mouth to the top, with the bands in relief. */
const PROFILE: Keyframe[] = [[0, 0.8], [0.06, 0.82], [0.12, 0.75], [0.25, 0.66], [0.45, 0.6], [0.65, 0.56], [0.85, 0.53], [1.02, 0.5], [1.15, 0.45], [1.27, 0.34], [1.35, 0.18], [1.38, 0.001]];
const bellRadius = (y: number) => interpolate(y, PROFILE) + 0.018 * (bump(y - 0.16, 0.018) + bump(y - 0.2, 0.018) + bump(y - 0.98, 0.02) + bump(y - 1.14, 0.02));

/** The bell, with a thick wall: goes up outside and down inside. Dented, because it fell from the tower. */
function sculptBronze(): BufferGeometry {
  const rows = 30;
  const profile: Vector2[] = [];
  for (let i = rows; i >= 0; i--) {
    const y = (i / rows) * 1.3;
    profile.push(new Vector2(Math.max(0.001, bellRadius(y) - 0.06), y));
  }
  for (let i = 0; i <= rows; i++) {
    const y = (i / rows) * 1.38;
    profile.push(new Vector2(bellRadius(y), y));
  }
  const smoothGeometry = new LatheGeometry(profile, 40);
  smoothGeometry.deleteAttribute("uv");
  smoothGeometry.deleteAttribute("normal");
  const bell = mergeVertices(smoothGeometry, 1e-4);
  const positions = bell.getAttribute("position");
  const p = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    p.fromBufferAttribute(positions, i);
    const angle = Math.atan2(p.x, p.z);
    const dent = 1 - 0.07 * bump(angle - 0.9, 0.3) * bump(p.y - 0.35, 0.25) + relief(Math.sin(angle) * 2, p.y * 2, Math.cos(angle) * 2, 2) * 0.03;
    const warp = p.y < 0.05 ? 0.03 * Math.sin(angle) : 0;
    positions.setXYZ(i, p.x * dent, p.y + BASE + warp, p.z * dent);
  }
  bell.computeVertexNormals();

  return tint(bell, PART.bronze, (point, color) => {
    const angle = Math.atan2(point.x, point.z);
    const y = point.y - BASE;
    if (Math.hypot(point.x, point.z) < bellRadius(y) - 0.03) {
      color.set("#1a0a08");
      return 0;
    }
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    // The red corrosion of the Storm climbs from the mouth.
    const rust = smooth(relief(s * 2.5, y * 2.5, c * 2.5, 4) + (0.75 - y) * 0.35, 0.05, 0.35);
    color.lerpColors(new Color("#3a2612"), new Color("#8a6232"), clamp(0.4 + relief(s * 6, y * 6, c * 6, 3) * 1.4, 0, 1));
    color.lerp(new Color("#2a2a1c"), clamp(bump(y - 0.16, 0.05) + bump(y - 0.98, 0.06), 0, 0.5));
    color.lerp(new Color("#22040a"), rust * 0.95);
    const vein = (1 - Math.abs(noise(s * 5, y * 5, c * 5))) ** 26 * rust;
    color.lerp(new Color("#8a0e1c"), vein * 0.8);
    return vein * 0.35;
  });
}

/** The broken handles on top and a piece of chain dragging behind. */
function sculptHandles(): BufferGeometry[] {
  const handles = ([[0, 0, true], [Math.PI / 2, 0.35, false], [Math.PI / 2, -0.35, true]] as const).map(([turn, tilt, intact]) => {
    const handle = new TorusGeometry(0.17, 0.045, 6, 14, Math.PI * (intact ? 1 : 0.6));
    handle.rotateY(turn).rotateZ(tilt * 0.3).translate(0, BASE + 1.36, 0);
    return tint(handle, PART.handle, (p, color) => {
      color.lerpColors(new Color("#3a2410"), new Color("#9a6a34"), clamp(0.5 + relief(p.x * 12, p.y * 12, p.z * 12, 2) * 1.5, 0, 1));
      return 0;
    });
  });
  const links = Array.from({ length: 6 }, (_, i) => {
    const link = new TorusGeometry(0.06, 0.017, 4, 8).scale(1, 1.5, 1);
    if (i % 2) link.rotateY(Math.PI / 2);
    link.rotateX(Math.PI / 2 - 0.35).translate(0.12, BASE + 1.2 - i * 0.2, -0.3 - i * 0.14);
    return tint(link, PART.chain, (_point, color) => {
      color.set("#4a3a2a");
      return 0;
    });
  });
  return [...handles, ...links];
}

/** The living mass that carries the bell, coming out of the mouth. */
function sculptFlesh(): BufferGeometry {
  const smoothGeometry = new SphereGeometry(1, 40, 20);
  smoothGeometry.deleteAttribute("uv");
  smoothGeometry.deleteAttribute("normal");
  const flesh = mergeVertices(smoothGeometry, 1e-4);
  const positions = flesh.getAttribute("position");
  const d = new Vector3();
  const folds: number[] = [];
  for (let i = 0; i < positions.count; i++) {
    d.fromBufferAttribute(positions, i).normalize();
    const lump = relief(d.x * 2.2, d.y * 2.2, d.z * 2.2, 4);
    const fold = Math.sin(d.y * 20 + lump * 8) * 0.02;
    folds.push(lump + fold * 3);
    const r = 1 + lump * 0.3 + fold;
    const y = d.y * r;
    const radius = (y > 0 ? 0.68 : 0.9 + 0.06 * Math.sin(Math.atan2(d.x, d.z) * 5)) * r;
    positions.setXYZ(i, d.x * radius, Math.max(0.02, 0.28 + y * (y > 0 ? 0.55 : 0.3)), d.z * radius);
  }
  flesh.computeVertexNormals();
  return tint(flesh, PART.flesh, (p, color, i) => {
    const vein = (1 - Math.abs(noise(p.x * 7, p.y * 7, p.z * 7))) ** 12;
    color.lerpColors(new Color("#120104"), new Color("#6e1420"), clamp(0.5 + (folds[i] ?? 0) * 1.6, 0, 1)).lerp(new Color("#d0283a"), vein * 0.6);
    return vein * 0.5 + (p.y < 0.06 ? 0.15 : 0);
  });
}

/** Eyes peeking from under the mouth of the bell: [angle, distance, size]. */
const EYES = [[0.05, 0.95, 1], [0.38, 0.9, 0.5], [-0.32, 0.92, 0.7], [0.2, 0.86, 0.25], [-0.62, 0.88, 0.35], [0.7, 0.86, 0.8], [-0.12, 0.83, 0.2]] as const;

function sculptEyes(): BufferGeometry[] {
  return EYES.map(([angle, distance, size]) => {
    const center = new Vector3(Math.sin(angle) * distance * 0.97, 0.17 + size * 0.05, Math.cos(angle) * distance * 0.97);
    const front = new Vector3(Math.sin(angle), 0.25, Math.cos(angle)).normalize();
    const eye = new SphereGeometry(0.032 + size * 0.035, 10, 8).rotateX(-0.25).translate(center.x, center.y, center.z);
    const direction = new Vector3();
    return tint(eye, PART.eye, (p, color) => {
      const facing = direction.copy(p).sub(center).normalize().dot(front);
      if (facing > 0.93) {
        color.set("#050102");
        return 0;
      }
      if (facing > 0.72) {
        color.lerpColors(new Color("#ffb02e"), new Color("#a81420"), (0.93 - facing) * 5);
        return 1.2;
      }
      color.set("#a88a6e").lerp(new Color("#5a0a12"), clamp(1.2 - facing, 0, 1) * 0.8);
      return 0;
    });
  });
}

/** Strips of flesh that drag along the floor. */
function sculptTongues(): BufferGeometry[] {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (i / 6) * Math.PI * 2 + 0.5;
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    const length = 0.6 + (i % 3) * 0.25;
    const path: [number, number][] = [[0.7, 0.25], [0.95, 0.1], [1.2 + length * 0.4, 0.04], [1.25 + length, 0.03]];
    const curve = new CatmullRomCurve3(path.map(([r, y]) => new Vector3(x * r + z * 0.05 * r * r, y, z * r - x * 0.05 * r * r)));
    const segments = 14;
    const sides = 6;
    const tongue = new TubeGeometry(curve, segments, 0.09, sides, false);
    const positions = tongue.getAttribute("position");
    const center = new Vector3();
    const p = new Vector3();
    for (let k = 0; k < positions.count; k++) {
      const t = Math.floor(k / (sides + 1)) / segments;
      curve.getPointAt(t, center);
      p.fromBufferAttribute(positions, k).sub(center).multiplyScalar((1 - t) ** 0.7 + 0.08);
      p.y *= 0.55;
      p.add(center);
      positions.setXYZ(k, p.x, Math.max(0.01, p.y), p.z);
    }
    tongue.computeVertexNormals();
    return tint(tongue, PART.tongue, (point, color) => {
      color.lerpColors(new Color("#5a0e16"), new Color("#170204"), clamp((Math.hypot(point.x, point.z) - 0.8) * 0.9, 0, 1));
      return 0;
    });
  });
}

/** The whole Bell in a single piece. */
export function sculptBell(): BufferGeometry {
  return mergeGeometries([sculptBronze(), ...sculptHandles(), sculptFlesh(), ...sculptEyes(), ...sculptTongues()]);
}
