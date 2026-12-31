import { type BufferGeometry, MathUtils, SphereGeometry, Vector3 } from "three";
import { createLump, hex, solid } from "../creatures/sculpt";
import { bone, chitin, createLimb, createPiece } from "./parts";

/** The number, instead of a side, that tells the compound eyes apart: only they have facets. */
export const COMPOUND_EYE = 2;
/** Center of the compound eyes; each one is on a side. */
export const EYE = new Vector3(0.2, 3.86, 0.3);

export const sculptHead = (): BufferGeometry[] => [sculptSkull(), ...sculptEyes(), ...sculptJaws(), ...sculptCrown()];

/** Insect head, long, hanging forward. */
function sculptSkull(): BufferGeometry {
  const skull = createLump(new Vector3(0, 3.78, 0.18), new Vector3(0.28, 0.36, 0.3), 24, (d) => 1 + Math.max(0, -d.y) * Math.max(0, d.z) * 0.5);
  return createPiece(skull, "chitin", "head", chitin);
}

/** Two huge globes of lit facets and, below them, a cluster of small eyes, each of a size. */
function sculptEyes(): BufferGeometry[] {
  const big = [-1, 1].map((side) => createPiece(new SphereGeometry(0.17, 32, 24).scale(0.9, 1.15, 1).translate(side * EYE.x, EYE.y, EYE.z), "glow", "head", solid("#5a0404", 0.75), COMPOUND_EYE));
  const places: [number, number, number, number][] = [[-0.1, 3.68, 0.42, 0.035], [0.11, 3.66, 0.43, 0.04], [-0.17, 3.62, 0.38, 0.025], [0.19, 3.61, 0.37, 0.03], [0, 3.62, 0.45, 0.028], [0.05, 3.95, 0.38, 0.03]];
  const small = places.map(([x, y, z, r]) => createPiece(new SphereGeometry(r, 10, 8).translate(x, y, z), "glow", "head", solid("#d01a0a", 1.4)));
  return [...big, ...small];
}

/** Hooked jaws, which open and close. */
function sculptJaws(): BufferGeometry[] {
  return [-1, 1].map((side) => {
    const path = [new Vector3(side * 0.1, 3.55, 0.36), new Vector3(side * 0.22, 3.38, 0.5), new Vector3(side * 0.08, 3.22, 0.58)];
    return createPiece(createLimb(path, (t) => 0.05 * (1 - t * 0.8), 7, 12), "bone", "head", bone, side, () => 1);
  });
}

/** Long horns sweeping back, like the hands of a stopped clock. */
function sculptCrown(): BufferGeometry[] {
  return Array.from({ length: 5 }, (_, k) => {
    const a = (k / 4 - 0.5) * 1.9, length = 0.9 + (1 - Math.abs(a)) * 0.8;
    const tip = new Vector3(Math.sin(a) * (0.7 + length * 0.25), 4.25 + length * 0.3, -0.35 - length * 0.5);
    const path = [new Vector3(Math.sin(a) * 0.2, 3.98, 0.06), new Vector3(Math.sin(a) * 0.5, 4.3, -0.2), tip];
    return createPiece(createLimb(path, (t) => 0.085 * (1 - t * 0.92), 8, 16), "chitin", "head", (p, c, i) => {
      chitin(p, c, i);
      c.lerp(hex("#c8b490"), MathUtils.clamp(1 - p.distanceTo(tip) / 0.45, 0, 1));
      return 0;
    });
  });
}
