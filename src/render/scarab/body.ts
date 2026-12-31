import * as T from "three";
import { createLump, hex, solid } from "../creatures/sculpt";
import { relief } from "../noise";
import { chitin, createLimb, createPiece, flesh, PART, shell } from "./parts";

/** The carapace is crooked: one side larger than the other, full of lumps. */
const CENTER = new T.Vector3(0, 0.62, -0.25);
const sizeOf = (side: number) => new T.Vector3(side < 0 ? 1.04 : 0.94, side < 0 ? 0.66 : 0.58, 1.18);
const lumpiness = (d: T.Vector3, side: number) => relief(d.x * 2.2 + side, d.y * 2.2, d.z * 2.2, 3) * 0.1;

/** The elytra: two domed shells with fine grooves, which open along the seam in the middle. */
function sculptElytra(): T.BufferGeometry[] {
  return [-1, 1].map((side) => {
    const elytron = createLump(CENTER, sizeOf(side), 40,
      (d) => 1 - 0.012 * Math.abs(Math.sin(d.x * 26)) + 0.05 * Math.max(0, -d.z - 0.6) + lumpiness(d, side),
      (d) => d.y > -0.25 && d.x * side >= -0.001);
    return createPiece(elytron, PART.shell, "elytron", shell, side);
  });
}

function sculptTrunk(): T.BufferGeometry[] {
  // The pronotum: the chest shield, smooth and higher in front.
  const pronotum = createLump(new T.Vector3(0, 0.74, 0.78), new T.Vector3(0.78, 0.42, 0.5), 32, (d) => 1 + 0.08 * Math.max(0, d.y) * Math.max(0, d.z), (d) => d.y > -0.3);
  // The belly underneath, of dark segmented flesh.
  const belly = createLump(new T.Vector3(0, 0.5, -0.15), new T.Vector3(0.86, 0.3, 1.15), 28, (d) => 1 - 0.04 * Math.abs(Math.sin(d.z * 14)));
  const chest = createLump(new T.Vector3(0, 0.55, 0.75), new T.Vector3(0.62, 0.28, 0.42), 20);
  // The head, low, behind the shovel, with two glowing eyes.
  const head = createLump(new T.Vector3(0, 0.6, 1.05), new T.Vector3(0.4, 0.24, 0.28), 20);
  const eyes = [-1, 1].map((side) => new T.SphereGeometry(0.07, 14, 10).scale(1, 0.8, 1).translate(side * 0.32, 0.66, 1.12));
  return [
    createPiece(pronotum, PART.shell, "body", shell),
    createPiece(belly, PART.flesh, "body", flesh),
    createPiece(chest, PART.chitin, "body", chitin),
    createPiece(head, PART.chitin, "head", chitin),
    ...eyes.map((eye) => createPiece(eye, PART.glow, "head", solid("#ff4a2a", 2.2))),
  ];
}

/** Always the same value for the same number, from 0 to 1. */
function random(k: number): number {
  const x = Math.sin(k * 91.7 + 13.1) * 43758.5;
  return x - Math.floor(x);
}

/** Lumps of flesh and parasite eyes sprouting from the carapace, looking everywhere. */
function sculptGrowths(): T.BufferGeometry[] {
  return Array.from({ length: 22 }, (_, k) => {
    const direction = new T.Vector3(random(k) * 2 - 1, 0.25 + random(k + 50) * 0.75, random(k + 99) * 2 - 1.2).normalize();
    const side = direction.x < 0 ? -1 : 1;
    const root = direction.clone().multiplyScalar(1 + lumpiness(direction, side)).multiply(sizeOf(side)).add(CENTER);
    return k < 8 ? [sculptWart(root, k)] : sculptParasiteEye(root, direction, k);
  }).flat();
}

function sculptWart(root: T.Vector3, k: number): T.BufferGeometry {
  const r = 0.1 + random(k + 7) * 0.1;
  const wart = createLump(root, new T.Vector3(r, r * 0.8, r), 10, (q) => 1 + relief(q.x * 3 + k, q.y * 3, q.z * 3, 1) * 0.25);
  return createPiece(wart, PART.flesh, "body", flesh);
}

function sculptParasiteEye(root: T.Vector3, direction: T.Vector3, k: number): T.BufferGeometry[] {
  const r = 0.035 + random(k + 3) * 0.05;
  const gaze = direction.clone().add(new T.Vector3(random(k + 5) - 0.5, 0, random(k + 6) - 0.5)).normalize();
  const socket = createLump(root, new T.Vector3(r * 1.5, r * 1.3, r * 1.5), 6);
  const center = root.clone().addScaledVector(direction, r * 0.6);
  const eye = new T.SphereGeometry(r, 12, 8).translate(center.x, center.y, center.z);
  const q = new T.Vector3();
  return [
    createPiece(socket, PART.flesh, "body", flesh),
    createPiece(eye, PART.glow, "body", (p, color) => {
      const facing = q.copy(p).sub(center).normalize().dot(gaze);
      if (facing > 0.85) { color.copy(hex("#050000")); return 0; }
      if (facing > 0.55) { color.copy(hex("#ff3a1a")); return 1.8; }
      color.copy(hex("#c8b090"));
      return 0.08;
    }),
  ];
}

/** Serrated mandibles, crossing under the shovel. */
function sculptMandibles(): T.BufferGeometry[] {
  return [-1, 1].flatMap((side) => {
    const path = [new T.Vector3(side * 0.45, 0.45, 1.2), new T.Vector3(side * 0.95, 0.5, 1.6), new T.Vector3(side * 0.85, 0.48, 2.05), new T.Vector3(side * 0.45, 0.42, 2.25)];
    const mandible = createLimb(path, (t) => 0.13 * (1 - t * 0.85) + 0.02 * Math.sin(t * 9), 8, 20);
    const curve = new T.CatmullRomCurve3(path);
    const teeth = [0, 1, 2, 3].map((k) => {
      const spot = curve.getPointAt(0.35 + k * 0.13);
      return new T.ConeGeometry(0.035, 0.16, 5).rotateZ((side * Math.PI) / 2).translate(spot.x - side * 0.1, spot.y, spot.z);
    });
    return [
      createPiece(mandible, PART.chitin, "head", (p, color, i) => {
        chitin(p, color, i);
        if (p.z > 2) color.lerp(hex("#6a0a0e"), 0.8);
        return 0;
      }),
      ...teeth.map((tooth) => createPiece(tooth, PART.bone, "head", solid("#c8b898"))),
    ];
  });
}

export const sculptBody = (): T.BufferGeometry[] => [...sculptElytra(), ...sculptTrunk(), ...sculptGrowths(), ...sculptMandibles()];
