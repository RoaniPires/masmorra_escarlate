import { type BufferGeometry, ConeGeometry, MathUtils, Vector3 } from "three";
import { createLump, hex, solid } from "../creatures/sculpt";
import { relief } from "../noise";
import { aim, bone, CHEST, chitin, createLimb, createPath, createPiece, flesh, HOURGLASS_Z } from "./parts";

const { clamp } = MathUtils;

/** The spine of the wasp tail, from the waist to the sting. */
const TAIL = [new Vector3(0, 2.05, -0.05), new Vector3(0, 1.45, -0.2), new Vector3(0, 0.85, -0.55), new Vector3(0, 0.45, -1.1), new Vector3(0, 0.35, -1.6)];
/** Width of the tail along it: a thin waist, a belly and a thin end. */
const tailWidth = (t: number) => 0.3 * Math.sin(Math.min(1, t * 2.2 + 0.15) * Math.PI) * (1 - t * 0.6) + 0.04;

export const sculptTorso = (): BufferGeometry[] => [sculptThorax(), ...sculptHourglass(), ...sculptTail(), ...sculptShoulders(), ...sculptRibs(), ...sculptTeeth(), ...sculptTailThorns(), ...sculptBlisters()];

/** Segmented like that of a wasp, with a deep window in front, where the hourglass is. */
function sculptThorax(): BufferGeometry {
  const thorax = createLump(CHEST, new Vector3(0.58, 0.82, 0.45), 40, (d) => {
    const window = d.z > 0.35 && Math.abs(d.y) < 0.55 && Math.abs(d.x) < 0.5 ? 0.45 : 0;
    return 1 - window * clamp((d.z - 0.35) * 4, 0, 1) - 0.04 * Math.abs(Math.sin(d.y * 9)) + relief(d.x * 2, d.y * 2, d.z * 2, 3) * 0.14 + (d.x > 0.3 && d.y > 0.2 ? 0.12 : 0);
  });
  return createPiece(thorax, "chitin", "body", chitin);
}

/** Two glass cones, tip to tip, held to the chest by tendons of flesh. */
function sculptHourglass(): BufferGeometry[] {
  const top = new ConeGeometry(0.2, 0.42, 24, 6, true).rotateX(Math.PI).translate(CHEST.x, CHEST.y + 0.21, HOURGLASS_Z);
  const bottom = new ConeGeometry(0.2, 0.42, 24, 6, true).translate(CHEST.x, CHEST.y - 0.21, HOURGLASS_Z);
  const pieces = [top, bottom].map((cone) => createPiece(cone, "glass", "body", solid("#ffffff")));
  for (const y of [0.44, -0.44]) {
    const lid = createLump(new Vector3(CHEST.x, CHEST.y + y, HOURGLASS_Z), new Vector3(0.24, 0.06, 0.24), 12, (d) => 1 + relief(d.x * 5, d.y * 5 + y, d.z * 5, 1) * 0.3);
    pieces.push(createPiece(lid, "flesh", "body", flesh));
  }
  for (const a of [0.3, 2.4, 4.4]) for (const y of [0.4, -0.4]) {
    const from = new Vector3(CHEST.x + Math.cos(a) * 0.2, CHEST.y + y, HOURGLASS_Z + Math.sin(a) * 0.2);
    const to = new Vector3(CHEST.x + Math.cos(a) * 0.42, CHEST.y + y * 1.3, CHEST.z + 0.05 + Math.sin(a) * 0.15);
    const middle = from.clone().lerp(to, 0.5).add(new Vector3(0, -0.05, 0.05));
    pieces.push(createPiece(createLimb([from, middle, to], (t) => 0.02 + 0.015 * t, 5, 8), "flesh", "body", flesh));
  }
  return pieces;
}

function sculptTail(): BufferGeometry[] {
  const followAt = (p: Vector3) => clamp((2.05 - p.y) / 1.7 + Math.max(0, -p.z - 0.6) * 0.4, 0, 1);
  const tail = createLimb(TAIL, (t) => tailWidth(t) * (1 - 0.12 * Math.abs(Math.sin(t * 30))), 16, 60);
  const sting = new ConeGeometry(0.05, 0.4, 8).rotateX(-Math.PI / 2 - 0.2).translate(0, 0.32, -1.85);
  return [createPiece(tail, "chitin", "tail", chitin, 0, followAt), createPiece(sting, "bone", "tail", bone, 0, () => 1)];
}

/** Shoulder plates of chitin, with thorns. */
function sculptShoulders(): BufferGeometry[] {
  return [-1, 1].flatMap((side) => {
    const center = new Vector3(side * 0.55, 3.38, -0.02);
    const plate = createLump(center, new Vector3(0.36, 0.22, 0.36), 16, (d) => 1 + relief(d.x * 3 + side, d.y * 3, d.z * 3, 2) * 0.1);
    const thorns = [0, 1, 2].map((k) => {
      const thorn = new ConeGeometry(0.04, 0.35 - k * 0.07, 6).translate(0, 0.17, 0).rotateZ(-side * (0.5 + k * 0.35));
      return createPiece(thorn.translate(center.x + side * 0.1 * k, center.y + 0.12, center.z - 0.1 + k * 0.1), "bone", "body", bone);
    });
    return [createPiece(plate, "chitin", "body", chitin), ...thorns];
  });
}

/** Ribs open around the window of the chest. */
function sculptRibs(): BufferGeometry[] {
  return [-1, 1].flatMap((side) => [0, 1, 2, 3].map((k) => {
    const y = CHEST.y + 0.42 - k * 0.27, spread = 1 - Math.abs(k - 1.5) * 0.12;
    const path = [new Vector3(side * 0.45, y, -0.05), new Vector3(side * 0.52 * spread, y + 0.03, 0.3), new Vector3(side * 0.3, y - 0.04, 0.5), new Vector3(side * 0.12, y - 0.1, 0.48)];
    return createPiece(createLimb(path, (t) => 0.045 * (1 - t * 0.6), 7, 16), "bone", "body", bone);
  }));
}

/** Teeth on the edge of the window: the chest is a mouth. */
function sculptTeeth(): BufferGeometry[] {
  return Array.from({ length: 16 }, (_, k) => {
    const a = (k / 16) * Math.PI * 2;
    const tooth = new ConeGeometry(0.03, 0.12 + (k % 3) * 0.04, 5).translate(0, 0.06, 0);
    aim(tooth, new Vector3(-Math.cos(a), -Math.sin(a) * 0.6, 0.35), CHEST.x + Math.cos(a) * 0.27, CHEST.y + Math.sin(a) * 0.5, CHEST.z + 0.36);
    return createPiece(tooth, "bone", "body", bone);
  });
}

function sculptTailThorns(): BufferGeometry[] {
  const path = createPath(TAIL);
  return Array.from({ length: 11 }, (_, k) => {
    const t = 0.08 + k * 0.08;
    const direction = path.getTangentAt(t);
    const back = new Vector3(0, 1, 0).cross(direction).cross(direction).multiplyScalar(-1).normalize();
    const root = path.getPointAt(t).addScaledVector(back, tailWidth(t));
    const thorn = new ConeGeometry(0.03, 0.18 - k * 0.008, 5).translate(0, 0.09, 0);
    aim(thorn, back.addScaledVector(direction, -0.4), root.x, root.y, root.z);
    return createPiece(thorn, "bone", "tail", bone, 0, () => clamp(t * 1.2, 0, 1));
  });
}

/** Blisters of red matter sprouting from the body, brighter on the outside. */
function sculptBlisters(): BufferGeometry[] {
  const places: [number, number, number, number][] = [[0.42, 3.05, -0.25, 0.11], [0.5, 2.88, -0.12, 0.08], [-0.38, 2.35, -0.3, 0.09], [0.15, 1.6, -0.35, 0.1], [-0.12, 1.25, -0.48, 0.07], [0.62, 3.5, 0.05, 0.07]];
  return places.map(([x, y, z, r]) => {
    const blister = createLump(new Vector3(x, y, z), new Vector3(r, r, r), 10, (d) => 1 + relief(d.x * 4 + x * 9, d.y * 4, d.z * 4, 1) * 0.25);
    const inside = new Vector3(0, y, 0), distance = Math.hypot(x, z);
    return createPiece(blister, "glow", "body", (p, c) => {
      const k = clamp(((p.distanceTo(inside) - distance) / r) * 0.7 + 0.3, 0, 1);
      c.lerpColors(hex("#3a0206"), hex("#ff3a12"), k);
      return 0.2 + 0.9 * k;
    });
  });
}
