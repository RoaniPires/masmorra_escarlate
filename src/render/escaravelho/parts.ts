import { type BufferGeometry, CatmullRomCurve3, MathUtils, Vector3 } from "three";
import { hex, type Paint, rig, tint } from "../creatures/sculpt";
import { relief } from "../noise";
import { createTube } from "../tube";

/* What the scarab is assembled with. */

const { clamp } = MathUtils;

/** Each part has a number, so that the graphics card knows how to color it. */
export const PART = { shell: 0, flesh: 1, chitin: 2, glow: 3, bone: 4, shovel: 5, rim: 6 };
/** And the region it belongs to has another, which says how it moves. */
const REGION = { body: 0, leg: 1, head: 2, elytron: 3, antenna: 4 };

/** The top of the back, where the two hard wings meet. */
export const SEAM = new Vector3(0, 1.18, -0.25);

/** Paints a piece and says how it moves: "side" is which elytron or antenna it is, or the phase of the leg. */
export const createPiece = (geometry: BufferGeometry, part: number, region: keyof typeof REGION, paint: Paint, side = 0, followAt?: (point: Vector3) => number): BufferGeometry => rig(tint(geometry, part, paint), REGION[region], side, followAt);

export const createLimb = (path: Vector3[], width: (t: number) => number, sides = 8, segments = 12): BufferGeometry => createTube(new CatmullRomCurve3(path, false, "catmullrom", 0.2), width, segments, sides);

export const shell: Paint = (p, c) => {
  c.lerpColors(hex("#0a0506"), hex("#2e1612"), clamp(0.5 + relief(p.x * 5, p.y * 5, p.z * 5, 3) * 1.6, 0, 1));
  c.lerp(hex("#4a0a10"), clamp(relief(p.x * 9 + 2, p.y * 9, p.z * 9, 2) * 2.5 - 0.3, 0, 0.6));
  return 0;
};
export const chitin: Paint = (p, c) => {
  c.lerpColors(hex("#0c0608"), hex("#2a1418"), clamp(0.5 + relief(p.x * 8, p.y * 8, p.z * 8, 2) * 1.5, 0, 1));
  return 0;
};
export const flesh: Paint = (p, c) => {
  c.lerpColors(hex("#2a0408"), hex("#7a1018"), clamp(0.5 + relief(p.x * 7, p.y * 7, p.z * 7, 2) * 1.5, 0, 1));
  return 0.1;
};
