import { BufferAttribute, type BufferGeometry, Color, ConeGeometry, MathUtils, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { relief, noise } from "../noise";

const { clamp, smoothstep: smooth } = MathUtils;

/** Radius of the head, in tiles. */
const RADIUS = 0.32;
/** Angle, from the top of the head, at which the mouth cuts the sphere. */
const MOUTH_ANGLE = 1.95;
/** Height of the mouth: the hinge of the jaw is there. */
export const MOUTH = RADIUS * Math.cos(MOUTH_ANGLE);

/** Each part has a number, so that the graphics card knows how to move it. */
const PART = { skull: 0, jaw: 1, throat: 2, leftWing: 3, rightWing: 4, leftHindWing: 5, rightHindWing: 6, ribbon: 7 };

const DARK_STONE = new Color("#4a433c");
const LIGHT_STONE = new Color("#ddd3c4");
const SCARLET = new Color("#c41a28");
const BONE = new Color("#ded0b4");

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

/** The crack runs crooked down the forehead. Returns the distance from a point to it. */
const crack = (d: Vector3) => d.x - (0.1 + 0.06 * Math.sin(d.y * 9) + 0.02 * Math.sin(d.y * 23));

interface Relief {
  hair: number;
  eye: number;
  height: number;
}

/** The child's face: the medium shapes. The fine lines are in the motion file, drawn pixel by pixel. */
function faceRelief(d: Vector3): Relief {
  const front = smooth(d.z, 0.1, 0.8);
  const sideX = Math.abs(d.x);
  const hair = clamp(smooth(d.y, 0.38, 0.62) + smooth(-d.z, 0.15, 0.6) * smooth(d.y, -0.35, 0.15), 0, 1) * (1 - smooth(d.z, 0.3, 0.7) * (1 - smooth(d.y, 0.5, 0.75)));
  const eye = bump(sideX - 0.3, 0.12) * bump(d.y - 0.06, 0.09);
  const nose = 0.07 * bump(d.x, 0.05) * bump(d.y + 0.04, 0.1) + 0.11 * bump(d.x, 0.06) * bump(d.y + 0.15, 0.055) + 0.035 * bump(sideX - 0.05, 0.03) * bump(d.y + 0.19, 0.035);
  const eyes = -0.09 * eye + 0.05 * bump(sideX - 0.3, 0.085) * bump(d.y - 0.07, 0.035) - 0.03 * bump(sideX - 0.3, 0.09) * bump(d.y + 0.02, 0.03) + 0.06 * bump(sideX - 0.27, 0.15) * bump(d.y - 0.2, 0.045);
  const mouth = 0.045 * bump(d.x, 0.11) * bump(d.y + 0.315, 0.028) - 0.02 * bump(d.x, 0.02) * bump(d.y + 0.27, 0.035) + 0.045 * bump(d.x, 0.1) * bump(d.y + 0.44, 0.03) - 0.025 * bump(d.x, 0.13) * bump(d.y + 0.5, 0.025);
  const face = (0.15 * bump(sideX - 0.4, 0.19) * bump(d.y + 0.21, 0.16) + nose + eyes + mouth + 0.09 * bump(d.x, 0.17) * bump(d.y + 0.64, 0.11)) * front;
  const groove = -0.06 * bump(crack(d), 0.028) * smooth(d.z, -0.3, 0.2);
  return { hair, eye, height: face + groove + 0.035 * hair + relief(d.x * 5, d.y * 5, d.z * 5, 2) * 0.012 };
}

function paintStone(d: Vector3, color: Color, { height, hair, eye }: Relief): number {
  color.lerpColors(DARK_STONE, LIGHT_STONE, clamp(0.72 + height * 3 + relief(d.x * 7, d.y * 7, d.z * 7, 3) * 0.5 - hair * 0.15 - eye * 0.3, 0, 1));
  color.lerp(new Color("#2a1614"), clamp(eye * 0.9, 0, 0.85));
  const vein = (1 - Math.abs(noise(d.x * 6, d.y * 6, d.z * 6))) ** 18 * bump(crack(d), 0.12);
  const cut = bump(crack(d), 0.026) * smooth(d.z, -0.3, 0.2);
  color.lerp(new Color("#5a0710"), clamp(vein * 0.9, 0, 1)).lerp(new Color("#3a0608"), clamp(cut * 0.8, 0, 1));
  return vein * 0.3;
}

/** A slice of the head: the skull goes down to the mouth, and the jaw from the mouth down. */
function sculptHead(start: number, size: number, part: number, rings: number): BufferGeometry {
  const smoothGeometry = new SphereGeometry(1, 40, rings, 0, Math.PI * 2, start, size);
  smoothGeometry.deleteAttribute("uv");
  smoothGeometry.deleteAttribute("normal");
  const geometry = mergeVertices(smoothGeometry, 1e-4);
  const positions = geometry.getAttribute("position");
  const d = new Vector3();
  const reliefs: Relief[] = [];
  for (let i = 0; i < positions.count; i++) {
    d.fromBufferAttribute(positions, i).normalize();
    const r = faceRelief(d);
    reliefs.push(r);
    const radius = RADIUS * (1 + r.height);
    // The neck, broken where the head came off the statue.
    const y = Math.max(-0.235 + relief(d.x * 9, 0, d.z * 9, 2) * 0.035, d.y * radius);
    positions.setXYZ(i, d.x * radius, y, d.z * radius * 0.96);
  }
  geometry.computeVertexNormals();
  return tint(geometry, part, (p, color, i) => {
    if (p.y < -0.21) {
      color.lerpColors(new Color("#3a0508"), SCARLET, clamp(0.6 + relief(p.x * 20, 0, p.z * 20, 2) * 2, 0, 1));
      return 0.9;
    }
    return paintStone(d.copy(p).normalize(), color, reliefs[i] ?? { height: 0, hair: 0, eye: 0 });
  });
}

/** A row of thin teeth in the mouth. The direction is 1 for the upper ones and -1 for the lower ones. */
function sculptTeeth(part: number, direction: 1 | -1): BufferGeometry[] {
  return Array.from({ length: 15 }, (_, i) => {
    const angle = -1.15 + i * (2.3 / 14);
    const height = 0.05 + 0.05 * bump(angle, 0.6) + (i % 2) * 0.015;
    const tooth = new ConeGeometry(0.012, height, 4, 1);
    tooth.translate(0, (-direction * height) / 2, 0).rotateX(direction * 0.25).translate(0, MOUTH + direction * 0.005, 0.275).rotateY(angle);
    return tint(tooth, part, (_point, color) => {
      color.copy(BONE);
      return 0;
    });
  });
}

/** Spiral stone curls, spread over the head. */
function sculptCurls(): BufferGeometry[] {
  const curls: BufferGeometry[] = [];
  const count = 110;
  const turn = new Quaternion();
  const front = new Vector3(0, 0, 1);
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const angle = i * 2.39996;
    const d = new Vector3(Math.cos(angle) * Math.sqrt(1 - y * y), y, Math.sin(angle) * Math.sqrt(1 - y * y));
    const r = faceRelief(d);
    if (r.hair < 0.6) continue;
    const size = 0.028 + (i % 3) * 0.005;
    const curl = new TorusGeometry(size, size * 0.55, 4, 7, Math.PI * 1.6);
    curl.rotateZ(i).applyQuaternion(turn.setFromUnitVectors(front, d));
    const spot = d.multiplyScalar(RADIUS * (1 + r.height) - size * 0.05);
    curl.translate(spot.x, spot.y, spot.z * 0.96);
    curls.push(
      tint(curl, PART.skull, (p, color) => {
        color.lerpColors(DARK_STONE, LIGHT_STONE, clamp(0.55 + (p.length() - RADIUS * 1.05) * 6 + relief(p.x * 20, p.y * 20, p.z * 20, 2), 0, 1));
        return 0;
      }),
    );
  }
  return curls;
}

/** Insect wing: thin membrane with dark veins. */
function sculptWing(part: number, side: 1 | -1, length: number, width: number, rise: number, sweep: number): BufferGeometry {
  const wing = new PlaneGeometry(1, 1, 10, 4);
  const positions = wing.getAttribute("position");
  const spots: [number, number][] = [];
  for (let i = 0; i < positions.count; i++) {
    const u = positions.getX(i) + 0.5;
    const v = positions.getY(i) * 2;
    const x = u * length;
    const y = v * width * 0.5 * Math.sin(Math.PI * Math.min(u, 0.985)) ** 0.6 * (0.8 + 0.4 * u);
    const x1 = x * Math.cos(rise) - y * Math.sin(rise);
    const y1 = x * Math.sin(rise) + y * Math.cos(rise);
    positions.setXYZ(i, side * (0.16 + x1 * Math.cos(sweep)), 0.1 + y1, -0.1 - x1 * Math.sin(sweep) + v * 0.02);
    spots.push([u, v]);
  }
  wing.computeVertexNormals();
  return tint(wing, part, (_point, color, i) => {
    const [u, v] = spots[i] ?? [0, 0];
    const vein = Math.max(bump(v - 0.45, 0.07), bump(v + 0.35, 0.07), bump(v, 0.05), bump(u - 0.35, 0.03), bump(u - 0.68, 0.025));
    color.lerpColors(new Color("#e0b68a"), new Color("#7a5a6e"), clamp(u + Math.abs(v) * 0.3, 0, 1)).lerp(new Color("#2a1008"), vein * 0.85);
    return 0.08 * (1 - u);
  });
}

/** Prayer ribbon tied to the neck, with red letters. */
function sculptRibbon(): BufferGeometry {
  const length = 1.15;
  const ribbon = new PlaneGeometry(0.085, length, 1, 16);
  const positions = ribbon.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const t = 0.5 - positions.getY(i) / length;
    const x = positions.getX(i);
    const tear = t > 0.93 ? (Math.abs(x) * 6 - 0.2) * (t - 0.93) * 3 : 0;
    positions.setXYZ(i, x * (1 - t * 0.25) + Math.sin(t * 4) * 0.03, -0.2 - t * 0.14, -0.14 - t * length + tear);
  }
  ribbon.computeVertexNormals();
  return tint(ribbon, PART.ribbon, (p, color) => {
    const t = (-0.14 - p.z) / length;
    const letter = bump(((t * 15) % 1) - 0.5, 0.18) * bump(p.x, 0.02);
    color.lerpColors(new Color("#d9c8a0"), new Color("#5a3a2a"), clamp(t * 1.2 - 0.1, 0, 1)).lerp(new Color("#7a0c18"), letter * 0.9);
    return letter * 0.25;
  });
}

/** The Cherub in two pieces: the opaque body and the translucent wings. */
export function sculptCherub(): { body: BufferGeometry; wings: BufferGeometry } {
  const throat = new SphereGeometry(0.255, 14, 8).translate(0, -0.06, 0.01);
  const body = mergeGeometries([
    sculptHead(0, MOUTH_ANGLE, PART.skull, 24),
    sculptHead(MOUTH_ANGLE, Math.PI - MOUTH_ANGLE, PART.jaw, 9),
    tint(throat, PART.throat, (p, color) => {
      color.lerpColors(new Color("#1a0204"), new Color("#7a0812"), clamp(p.z * 3, 0, 1));
      return clamp(p.z * 2, 0, 0.5);
    }),
    ...sculptCurls(),
    ...sculptTeeth(PART.skull, 1),
    ...sculptTeeth(PART.jaw, -1),
    sculptRibbon(),
  ]);
  const wings = mergeGeometries([
    sculptWing(PART.leftWing, -1, 0.72, 0.24, 0.22, 0.55),
    sculptWing(PART.rightWing, 1, 0.72, 0.24, 0.22, 0.55),
    sculptWing(PART.leftHindWing, -1, 0.52, 0.18, -0.18, 0.95),
    sculptWing(PART.rightHindWing, 1, 0.52, 0.18, -0.18, 0.95),
  ]);
  return { body, wings };
}
