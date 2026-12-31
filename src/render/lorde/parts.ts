import { type BufferGeometry, CatmullRomCurve3, MathUtils, Quaternion, Vector3 } from "three";
import { hex, type Paint, rig, tint } from "../creatures/sculpt";
import { relief } from "../noise";
import { createTube } from "../tube";

/* What the Lord is assembled with. */

const { clamp } = MathUtils;

/** Each part has a number, so that the graphics card knows how to color it. */
export const PART = { chitin: 0, flesh: 1, bone: 2, glow: 3, glass: 4, cloth: 5 };
/** And the region it belongs to has another, which says how it moves. */
const REGION = { body: 0, tail: 1, scythe: 2, hand: 3, cloak: 4, ring: 5, head: 6 };

/** Where the chest is, with the hourglass, and the center of the rings. */
export const CHEST = new Vector3(0, 2.75, 0.05);
/** The hourglass sits this much ahead of the center of the chest. */
export const HOURGLASS_Z = CHEST.z + 0.22;

const UP = new Vector3(0, 1, 0);

/** Paints a piece and says how it moves: "side" is which side, strip of cloak or ring it is. */
export const createPiece = (geometry: BufferGeometry, part: keyof typeof PART, region: keyof typeof REGION, paint: Paint, side = 0, followAt?: (point: Vector3) => number): BufferGeometry => rig(tint(geometry, PART[part], paint), REGION[region], side, followAt);

export const createPath = (points: Vector3[]) => new CatmullRomCurve3(points, false, "catmullrom", 0.3);

export const createLimb = (points: Vector3[], width: (t: number) => number, sides = 10, segments = 24): BufferGeometry => createTube(createPath(points), width, segments, sides);

/** A limb flattened like a blade. */
export function createBlade(points: Vector3[], width: (t: number) => number, sides: number, segments: number, flatten: number): BufferGeometry {
  const path = createPath(points);
  const { binormals } = path.computeFrenetFrames(segments, false);
  return createTube(path, width, segments, sides, (_center, t) => binormals[Math.round(t * segments)] ?? UP, flatten);
}

/** Turns a piece made pointing up to another direction, and puts it in its place. */
export const aim = (geometry: BufferGeometry, direction: Vector3, x: number, y: number, z: number): BufferGeometry => geometry.applyQuaternion(new Quaternion().setFromUnitVectors(UP, direction.normalize())).translate(x, y, z);

export const chitin: Paint = (p, c) => {
  c.lerpColors(hex("#120406"), hex("#4a1016"), clamp(0.5 + relief(p.x * 4, p.y * 4, p.z * 4, 3) * 1.6, 0, 1));
  c.lerp(hex("#6a1a1a"), clamp(relief(p.x * 9 + 4, p.y * 9, p.z * 9, 2) * 2.4 - 0.4, 0, 0.5));
  return 0;
};
export const bone: Paint = (p, c) => {
  c.lerpColors(hex("#5a4838"), hex("#cdbb98"), clamp(0.5 + relief(p.x * 10, p.y * 10, p.z * 10, 2) * 1.6, 0, 1));
  return 0;
};
export const flesh: Paint = (p, c) => {
  c.lerpColors(hex("#2a0408"), hex("#8a1420"), clamp(0.5 + relief(p.x * 7, p.y * 7, p.z * 7, 2) * 1.6, 0, 1));
  return 0.12;
};
