import * as T from "three";
import { createLump } from "../creatures/sculpt";
import { chitin, createLimb, createPiece, PART } from "./parts";

const { clamp } = T.MathUtils;

/** From front to back: how far ahead each pair of legs is, and how far from the middle it starts. */
const ROOTS: [z: number, x: number][] = [[0.75, 0.62], [0.1, 0.7], [-0.6, 0.66]];
/** The legs that step together; the other three go next. */
const FIRST_TRIPOD = [0, 3, 4];

/** Six spiny legs of three segments, planted on the floor. */
export function sculptLegs(): T.BufferGeometry[] {
  return ROOTS.flatMap(([z, rootX], pair) => [-1, 1].flatMap((side) => sculptLeg(pair * 2 + (side > 0 ? 0 : 1), side, rootX, z)));
}

function sculptLeg(i: number, side: number, rootX: number, z: number): T.BufferGeometry[] {
  const phase = FIRST_TRIPOD.includes(i) ? 0 : Math.PI;
  const spread = z > 0.5 ? 0.5 : z < -0.3 ? -0.45 : 0;
  // Uneven legs: some longer, others crooked.
  const crooked = 0.85 + (((i * 37) % 7) / 7) * 0.35;
  const root = new T.Vector3(side * rootX, 0.48, z);
  const knee = new T.Vector3(side * (rootX + 0.42 * crooked), 0.72 * crooked, z + spread * 0.4 + (crooked - 1) * 0.3);
  const ankle = new T.Vector3(side * (rootX + 0.72 * crooked), 0.28, z + spread * 0.8 - (crooked - 1) * 0.4);
  const foot = new T.Vector3(side * (rootX + 0.86 * crooked), 0.02, z + spread);
  const thorns = [0, 1, 2].map((e) => {
    const spot = knee.clone().lerp(ankle, 0.25 + e * 0.2);
    return new T.ConeGeometry(0.03, 0.14, 5).translate(0, 0.05, 0).rotateZ(-side * 1.2).translate(spot.x, spot.y, spot.z);
  });
  const pieces = [
    createLimb([root, knee], (t) => 0.13 - 0.03 * t * t + 0.03 * Math.sin(t * Math.PI)),
    createLimb([knee, ankle, foot], (t) => 0.095 - 0.07 * t),
    createLump(knee, new T.Vector3(0.12, 0.12, 0.12), 8),
    ...thorns,
  ];
  // The closer to the foot, the more it moves.
  const followAt = (p: T.Vector3) => clamp(1 - p.y / 0.9, 0, 1) * clamp(Math.abs(p.x) - rootX, 0, 1.2);
  return pieces.map((piece) => createPiece(piece, PART.chitin, "leg", chitin, phase, followAt));
}

/** Antennae like whips: long, crooked and full of knots. */
export function sculptAntennae(): T.BufferGeometry[] {
  return [-1, 1].map((side) => {
    const path = [new T.Vector3(side * 0.22, 0.7, 1.15), new T.Vector3(side * 0.5, 1.1, 1.3), new T.Vector3(side * 0.85, 1.25, 1.1), new T.Vector3(side * 1.15, 1.05, 0.7)];
    const antenna = createLimb(path, (t) => (0.028 - 0.02 * t) * (1 + 0.35 * Math.abs(Math.sin(t * 40))), 6, 40);
    return createPiece(antenna, PART.chitin, "antenna", chitin, side, (p) => clamp(Math.abs(p.x) / 1.15, 0, 1));
  });
}
