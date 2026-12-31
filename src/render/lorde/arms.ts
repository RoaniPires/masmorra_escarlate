import { type BufferGeometry, CatmullRomCurve3, ConeGeometry, MathUtils, Vector3 } from "three";
import { createLump, hex } from "../creatures/sculpt";
import { bone, chitin, createBlade, createLimb, createPiece } from "./parts";

const { clamp } = MathUtils;

export const sculptArms = (): BufferGeometry[] => [-1, 1].flatMap((side) => [...sculptScytheArm(side), ...sculptScythe(side), ...sculptHand(side)]);

const wristOf = (side: number) => new Vector3(side * 1.45, 3.05, 0.7);

/** Long arm with a high elbow, bone thorns on its back and a spur on the elbow. */
function sculptScytheArm(side: number): BufferGeometry[] {
  const shoulder = new Vector3(side * 0.75, 3.35, 0), elbow = new Vector3(side * 1.35, 3.75, 0.25), wrist = wristOf(side);
  const followAt = (p: Vector3) => clamp((Math.abs(p.x) - 0.7) / 0.8, 0, 1);
  const arm = createLimb([shoulder, elbow, wrist], (t) => 0.1 - 0.04 * t, 8, 20);
  const joint = createLump(elbow, new Vector3(0.11, 0.11, 0.11), 8);
  const path = new CatmullRomCurve3([shoulder, elbow, wrist]);
  const thorns = Array.from({ length: 6 }, (_, k) => {
    const q = path.getPointAt(0.1 + k * 0.15);
    return new ConeGeometry(0.025, 0.16, 5).translate(0, 0.08, 0).rotateZ(-side * 0.6).rotateX(-0.5).translate(q.x, q.y + 0.07, q.z - 0.04);
  });
  const spur = new ConeGeometry(0.05, 0.45, 6).translate(0, 0.22, 0).rotateZ(-side * 0.3).rotateX(-0.6).translate(elbow.x, elbow.y + 0.05, elbow.z - 0.05);
  return [
    ...[arm, joint].map((piece) => createPiece(piece, "chitin", "scythe", chitin, side, followAt)),
    ...[...thorns, spur].map((piece) => createPiece(piece, "bone", "scythe", bone, side, followAt)),
  ];
}

/** The curved blade, serrated, pointing ahead. */
function sculptScythe(side: number): BufferGeometry[] {
  const points = [wristOf(side), new Vector3(side * 1.4, 2.55, 1.15), new Vector3(side * 1.1, 2.0, 1.45), new Vector3(side * 0.7, 1.75, 1.45)];
  const blade = createPiece(createBlade(points, (t) => 0.14 * (1 - t * 0.9), 10, 40, 0.16), "chitin", "scythe", (p, c, i) => {
    chitin(p, c, i);
    c.lerp(hex("#7a1418"), 0.35);
    return 0.05;
  }, side, () => 1);
  const path = new CatmullRomCurve3(points);
  const teeth = Array.from({ length: 6 }, (_, k) => {
    const q = path.getPointAt(0.15 + k * 0.13);
    const tooth = new ConeGeometry(0.02, 0.12, 4).rotateX(Math.PI / 2).translate(q.x - side * 0.05, q.y + 0.02, q.z - 0.08);
    return createPiece(tooth, "bone", "scythe", bone, side, () => 1);
  });
  return [blade, ...teeth];
}

/** Thin hand with long fingers, cradling the hourglass. */
function sculptHand(side: number): BufferGeometry[] {
  const palm = new Vector3(side * 0.32, 2.45, 0.6);
  const arm = createLimb([new Vector3(side * 0.45, 2.95, 0.15), new Vector3(side * 0.62, 2.55, 0.42), palm], (t) => 0.05 - 0.015 * t, 7, 14);
  const fingers = [0, 1, 2].map((k) => {
    const path = [palm, palm.clone().add(new Vector3(-side * 0.1, 0.08 + k * 0.08, 0.05)), palm.clone().add(new Vector3(-side * 0.2, 0.18 + k * 0.12, -0.02))];
    return createPiece(createLimb(path, (t) => 0.018 * (1 - t * 0.7), 5, 8), "bone", "hand", bone, side);
  });
  return [createPiece(arm, "chitin", "hand", chitin, side), ...fingers];
}
