import { type BufferGeometry, ConeGeometry, MathUtils, SphereGeometry, TorusGeometry, Vector3 } from "three";
import { createLump, hex, type Paint } from "../creatures/sculpt";
import { relief } from "../noise";
import { aim, bone, CHEST, createPiece } from "./parts";

const { clamp } = MathUtils;

const RADII = [1.55, 1.88, 2.2];

/**
 * Three rings of vertebrae, like torn out spines, spinning around the chest like an armillary sphere. A string
 * of flesh holds them; in place of the hours, eyes that follow everything.
 */
export const sculptRings = (): BufferGeometry[] => RADII.flatMap(sculptRing);

const skin: Paint = (p, c) => {
  c.lerpColors(hex("#1a0204"), hex("#5a0a12"), clamp(0.5 + relief(p.x * 9, p.y * 9, p.z * 9, 1), 0, 1));
  return 0.25;
};

function sculptRing(radius: number, ring: number): BufferGeometry[] {
  const count = 28 + ring * 6;
  const string = new TorusGeometry(radius, 0.022, 6, 120).translate(CHEST.x, CHEST.y, CHEST.z);
  const links = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    const outward = new Vector3(Math.cos(a), Math.sin(a), 0);
    const base = outward.clone().multiplyScalar(radius).add(CHEST);
    return i % 7 === 3 ? sculptEye(base, outward, ring, i) : sculptVertebra(base, outward, new Vector3(-Math.sin(a), Math.cos(a), 0), ring, i);
  });
  return [createPiece(string, "flesh", "ring", skin, ring), ...links.flat()];
}

/** An eye in a cocoon of flesh. */
function sculptEye(base: Vector3, outward: Vector3, ring: number, i: number): BufferGeometry[] {
  const cocoon = createLump(base, new Vector3(0.13, 0.13, 0.13), 8, (d) => 1 + relief(d.x * 4 + i, d.y * 4, d.z * 4, 1) * 0.25);
  const center = new Vector3(base.x, base.y, base.z + 0.06), gaze = new Vector3(outward.x * 0.4, outward.y * 0.4, 1).normalize();
  const d = new Vector3();
  const eye = createPiece(new SphereGeometry(0.09, 14, 10).translate(center.x, center.y, center.z), "glow", "ring", (p, c) => {
    const facing = d.copy(p).sub(center).normalize().dot(gaze);
    if (facing > 0.85) { c.copy(hex("#050000")); return 0; }
    if (facing > 0.6) { c.copy(hex("#ff3a14")); return 1.6; }
    c.lerpColors(hex("#d8c4a8"), hex("#8a2020"), clamp(0.4 - facing, 0, 1));
    return 0.05;
  }, ring);
  return [createPiece(cocoon, "flesh", "ring", skin, ring), eye];
}

/** A body stretched along the ring, a spike to each side and a thorn outwards. */
function sculptVertebra(base: Vector3, outward: Vector3, along: Vector3, ring: number, i: number): BufferGeometry[] {
  const body = aim(new SphereGeometry(0.07, 10, 8).scale(1, 1.25, 0.9), along.clone(), base.x, base.y, base.z);
  const spikes = [-1, 1].map((side) => aim(new ConeGeometry(0.022, 0.15, 4).translate(0, 0.075, 0), new Vector3(0, 0, side).addScaledVector(outward, 0.3), base.x, base.y, base.z));
  const thorn = new ConeGeometry(0.028, 0.12 + (i % 3) * 0.06, 5).translate(0, 0.06, 0);
  aim(thorn, outward.clone().addScaledVector(along, -0.3), base.x + outward.x * 0.06, base.y + outward.y * 0.06, base.z);
  return [body, ...spikes, thorn].map((piece) => createPiece(piece, "bone", "ring", bone, ring));
}
