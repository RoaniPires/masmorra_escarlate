import {
  BufferAttribute, type BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, MathUtils,
  PlaneGeometry, Quaternion, RingGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { createRandom, relief, noise } from "../noise";
import { interpolate, type Keyframe } from "../keyframes";

const { clamp, lerp } = MathUtils;

/** The Penitent is taller than wide. The motion file undoes and redoes this measure. */
export const STRETCH = 1.16;

/** Each part has a number, so that the graphics card knows how to move it. */
const PART = {
  robe: 0, hood: 1, leftMask: 2, rightMask: 3, bigArm: 4, eye: 5, halo: 6, thinArm: 7,
  cape: 8, stole: 9, shoulder: 10, slash1: 11, slash2: 12, slash3: 13,
};

const DARK_CLOTH = new Color("#0a0407");
const LIGHT_CLOTH = new Color("#380b14");
const ROT = new Color("#b3182c");
const PORCELAIN = new Color("#cdbba6");
const DIRTY_PORCELAIN = new Color("#7d6658");
const SHELL = new Color("#120709");
const LIGHT_SHELL = new Color("#5a1420");
const BONE = new Color("#e2cfae");
const BLOOD = new Color("#7a0c18");
const SOCKET = new Color("#14040a");
const TRIM = new Color("#6b4a24");
const IRIS = new Color("#ffb02e");
const OUTER_IRIS = new Color("#a81420");
const UP = new Vector3(0, 1, 0);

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

/** Moves each point of the geometry, leaving no seam where it closes. */
function sculpt(smoothGeometry: BufferGeometry, move: (point: Vector3) => void): BufferGeometry {
  smoothGeometry.deleteAttribute("uv");
  smoothGeometry.deleteAttribute("normal");
  const geometry = mergeVertices(smoothGeometry, 1e-4);
  const positions = geometry.getAttribute("position");
  const point = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    move(point.fromBufferAttribute(positions, i));
    positions.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Rounded hill: 1 at the center and 0 far away. */
const bump = (distance: number, width: number) => Math.exp(-((distance / width) ** 2));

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
function sew({ part, columns, rows, profile, bottom, top, train }: Cloth): BufferGeometry {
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
    color.lerp(ROT, clamp(vein * 0.9, 0, 0.85));
    return vein * 0.75;
  });
}

/** Shell open in front, with the tip fallen back. */
function sculptHood(): BufferGeometry {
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
    color.lerp(TRIM, rimAt(p) * 0.5);
    return 0;
  });
}

/** The eye of the Guardian, hidden behind the mask. */
function sculptEye(): BufferGeometry {
  const eye = new SphereGeometry(0.17, 16, 10);
  eye.rotateX(Math.PI / 2);
  eye.scale(0.95, 1.25, 0.8);
  eye.translate(0, 1.75, 0.15);
  return tint(eye, PART.eye, (p, color) => {
    const x = p.x / 0.16;
    const y = (p.y - 1.75) / 0.21;
    const distance = Math.hypot(x, y * 1.25);
    if ((x / 0.16) ** 2 + (y / 0.62) ** 2 < 1) {
      color.set("#050102");
      return 0;
    }
    if (distance > 0.72) {
      color.set("#5a0f16");
      return 0;
    }
    color.lerpColors(IRIS, OUTER_IRIS, clamp(distance * 1.35, 0, 1)).multiplyScalar(0.75 + 0.4 * Math.sin(Math.atan2(y, x) * 22));
    return 0.55 * (1 - distance);
  });
}

/** Half of a porcelain face, broken in the middle, with teeth hidden in the crack. */
function sculptMask(side: 1 | -1): BufferGeometry[] {
  const part = side < 0 ? PART.leftMask : PART.rightMask;
  const face = sculpt(new PlaneGeometry(1, 2, 6, 12), (p) => {
    const y = p.y;
    const cut = 0.014 + 0.03 * Math.abs(((y * 3.5 + 10) % 1) - 0.5) * 2;
    const chin = y < 0 ? 1 - 0.34 * y * y : 1;
    const half = 0.25 * Math.sqrt(Math.max(0.002, 1 - Math.abs(y) ** 2.4)) * chin;
    const x = lerp(Math.min(cut, half * 0.7), half, p.x + 0.5);
    const nose = 0.055 * bump(x, 0.045) * bump(y - 0.02, 0.22);
    const socket = -0.05 * bump(x - 0.115, 0.062) * bump(y - 0.2, 0.1);
    const cheek = 0.026 * bump(x - 0.16, 0.07) * bump(y + 0.1, 0.16);
    const curve = Math.sqrt(Math.max(0, 1 - (x / 0.27) ** 2)) * Math.sqrt(Math.max(0, 1 - y * y * 0.85));
    p.set(x * side, 1.75 + y * 0.36, 0.15 + 0.17 * curve + nose + socket + cheek);
  });
  tint(face, part, (p, color) => {
    const x = Math.abs(p.x);
    const y = (p.y - 1.75) / 0.36;
    color.lerpColors(PORCELAIN, DIRTY_PORCELAIN, clamp((x / 0.26) ** 3 * 0.8 + Math.max(0, -y - 0.3) * 0.3, 0, 1));
    color.lerp(SOCKET, clamp(bump(x - 0.115, 0.055) * bump(y - 0.2, 0.1) * 1.5, 0, 1));
    const tears = y < 0.18 && y > -0.62 ? bump(x - 0.112, 0.014) : 0;
    const mouth = bump(x, 0.075) * bump(y + 0.525, 0.022);
    color.lerp(BLOOD, clamp(tears * 0.95 + mouth * 0.9 + bump(x, 0.032) * 0.8, 0, 1));
    return bump(y - 0.2, 0.035) * bump(x - 0.115, 0.018) * 2.2 + bump(x, 0.018) * 0.2;
  });

  const teeth = Array.from({ length: 6 }, (_, i) => {
    const y = -0.55 + i * 0.21 + (side > 0 ? 0.1 : 0);
    const tooth = new ConeGeometry(0.02, 0.15 - Math.abs(y) * 0.06, 4, 1);
    tooth.rotateZ((side * Math.PI) / 2).rotateY(side * -0.25).translate(side * 0.075, 1.75 + y * 0.36, 0.25);
    return tintBone(tooth, part);
  });
  return [face, ...teeth];
}

function tintBone(geometry: BufferGeometry, part: number): BufferGeometry {
  return tint(geometry, part, (_point, color) => {
    color.copy(BONE);
    return 0;
  });
}

const THICKNESS: Keyframe[] = [[0, 0.8], [0.24, 0.5], [0.31, 1.25], [0.37, 1.2], [0.45, 0.55], [0.6, 1.2], [0.72, 1], [1, 0.03]];

/** Insect arm, folded like that of a mantis and ending in a barbed blade. */
function sculptArm(part: number, path: [number, number, number][], radius: number): BufferGeometry[] {
  const segments = 14;
  const sides = 5;
  const curve = new CatmullRomCurve3(path.map(([x, y, z]) => new Vector3(x, y, z)), false, "catmullrom", 0.35);
  const arm = new TubeGeometry(curve, segments, radius, sides, false);
  const positions = arm.getAttribute("position");
  const progressOf = (i: number) => Math.floor(i / (sides + 1)) / segments;
  const center = new Vector3();
  const p = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    const t = progressOf(i);
    curve.getPointAt(t, center);
    p.fromBufferAttribute(positions, i).sub(center).multiplyScalar(interpolate(t, THICKNESS)).add(center);
    positions.setXYZ(i, p.x, p.y, p.z);
  }
  arm.computeVertexNormals();
  tint(arm, part, (_point, color, i) => {
    const t = progressOf(i);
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

/** Priest's band hanging on the chest, with a golden hem. */
function sculptStole(side: 1 | -1, length: number): BufferGeometry {
  const stole = new PlaneGeometry(0.13, length, 4, 6);
  const positions = stole.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const t = 0.5 - positions.getY(i) / length;
    const x = side * 0.115 + positions.getX(i) + side * t * 0.05;
    positions.setXYZ(i, x, 1.46 - t * length, 0.27 + 0.2 * Math.min(1, t * 2.2) + t * 0.05);
  }
  stole.computeVertexNormals();
  return tint(stole, PART.stole, (p, color) => {
    const x = p.x - side * 0.115 - ((side * (1.46 - p.y)) / length) * 0.05;
    color.set(Math.abs(x) > 0.05 ? "#b8863f" : "#8f1424");
    return 0;
  });
}

/** Shell growing over one of the shoulders. */
function sculptShoulder(random: () => number): BufferGeometry[] {
  return Array.from({ length: 4 }, () => {
    const height = 0.16 + random() * 0.22;
    const spike = new ConeGeometry(0.06 + random() * 0.03, height, 4, 1).translate(0, height / 2, 0);
    spike.rotateX(-0.5 + random() * 0.7).rotateZ(0.35 + random() * 0.75);
    spike.translate(-0.2 - random() * 0.14, 1.4 + random() * 0.06, -0.14 + random() * 0.28);
    return tint(spike, PART.shoulder, (p, color) => {
      color.lerpColors(SHELL, LIGHT_SHELL, clamp((p.y - 1.42) * 3, 0, 1));
      return 0;
    });
  });
}

/** Loose thorns in the air around the head. A piece is missing. */
function sculptHalo(random: () => number): BufferGeometry[] {
  return [0, 1, 2, 3, 4, 5, 8].flatMap((i) => {
    const angle = (i / 9) * Math.PI * 2 + 0.3;
    const height = 0.2 + random() * 0.24;
    const thorn = new ConeGeometry(0.052, height, 3, 1);
    thorn.rotateZ(-0.35).translate(0, 0.46 + height / 2, 0).rotateZ(-angle).translate(0, 1.84, -0.26);
    const arc = new TorusGeometry(0.47, 0.028, 3, 3, 0.6);
    arc.rotateZ(Math.PI / 2 - angle - 0.3).translate(0, 1.84, -0.26);
    return [thorn, arc].map((geometry) =>
      tint(geometry, PART.halo, (p, color) => {
        const distance = Math.hypot(p.x, p.y - 1.84);
        color.lerpColors(LIGHT_SHELL, SHELL, clamp((distance - 0.45) * 3, 0, 1));
        return clamp(1 - Math.abs(distance - 0.44) * 45, 0, 1) * 1.1;
      }),
    );
  });
}

/** Red trail that the claw leaves in the air. */
function sculptSlash(part: number, turn: number): BufferGeometry {
  const slash = new RingGeometry(0.5, 1, 16, 1, 0, 2.5);
  const positions = slash.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const angle = Math.atan2(positions.getY(i), positions.getX(i));
    const inside = Math.hypot(positions.getX(i), positions.getY(i)) < 0.75;
    const radius = inside ? 1.12 - 0.17 * Math.sin(clamp(angle / 2.5, 0, 1) * Math.PI) : 1.14;
    positions.setXYZ(i, Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
  }
  slash.rotateZ(Math.PI / 2 - 1.25).rotateX(Math.PI / 2).rotateZ(turn).translate(0, 1, 0.1);
  return tint(slash, part, (_point, color) => {
    color.set("#300204");
    return 2;
  });
}

/** The whole Penitent in a single piece. */
export function sculptPenitent(): BufferGeometry {
  const random = createRandom(5);
  const whole = mergeGeometries([
    sew({
      part: PART.robe, columns: 44, rows: 8, bottom: 0.02, top: 1.56, train: 0.42,
      profile: [[0, 0.44], [0.25, 0.4], [0.55, 0.32], [0.75, 0.28], [0.9, 0.31], [1, 0.14]],
    }),
    sew({
      part: PART.cape, columns: 34, rows: 4, bottom: 0.62, top: 1.58, train: 0.2,
      profile: [[0, 0.46], [0.45, 0.43], [0.8, 0.35], [1, 0.17]],
    }),
    sculptHood(),
    sculptEye(),
    ...sculptMask(-1),
    ...sculptMask(1),
    sculptStole(-1, 0.98),
    sculptStole(1, 0.74),
    // Three arms: a big one on one side and two thin ones on the other.
    ...sculptArm(PART.bigArm, [[-0.2, 1.36, 0.08], [-0.6, 1.66, -0.02], [-0.84, 1.2, 0.3], [-0.76, 0.8, 0.66], [-0.46, 0.46, 1.05]], 0.085),
    ...sculptArm(PART.thinArm, [[0.2, 1.36, 0.08], [0.55, 1.5, 0.1], [0.68, 1.12, 0.38], [0.52, 0.92, 0.76]], 0.052),
    ...sculptArm(PART.thinArm, [[0.18, 1.2, 0.1], [0.5, 1.14, 0.16], [0.6, 0.8, 0.38], [0.4, 0.58, 0.66]], 0.044),
    ...sculptShoulder(random),
    ...sculptHalo(random),
    sculptSlash(PART.slash1, 0.5),
    sculptSlash(PART.slash2, -0.55),
    sculptSlash(PART.slash3, 0),
  ]);
  return whole.scale(1, STRETCH, 1);
}
