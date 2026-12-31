import * as T from "three";
import { createTube } from "../tube";
import { at, BLUE, createPart, LINING, plain, turned, V, type Kit } from "./kit";

/** Lengths of the leg, from the hip to the sole. */
export const THIGH = 0.3, SHIN = 0.3, SOLE = 0.055;

/** One leg: thigh, shin and foot, to bend at the knee and at the ankle. Leather boots with a gold toe cap. */
export function buildLeg({ gold, leather, ivory }: Kit, wholeBody: T.Group, l: number) {
  const thigh = at(new T.Group(), 0.07 * l, 0.5, 0), shin = at(new T.Group(), 0, -THIGH, 0), foot = at(new T.Group(), 0, -SHIN, 0);
  thigh.add(shin);
  shin.add(foot);
  wholeBody.add(thigh);
  thigh.add(at(createPart(new T.CylinderGeometry(0.064, 0.05, THIGH, 14), ivory), 0, -THIGH / 2, 0));
  shin.add(createPart(new T.SphereGeometry(0.052, 14, 10), leather));
  const bootProfile = turned([[0.034, -SHIN], [0.035, -0.24], [0.05, -0.13], [0.054, -0.06], [0.064, 0.015], [0.066, 0.03]]);
  shin.add(createPart(new T.LatheGeometry(bootProfile, 18), leather));
  const rim = at(createPart(new T.TorusGeometry(0.065, 0.009, 6, 20), gold), 0, 0.03, 0);
  rim.rotation.x = Math.PI / 2;
  shin.add(rim);
  const kneecap = at(createPart(new T.SphereGeometry(0.036, 12, 8), gold), 0, 0.0, 0.043);
  kneecap.scale.set(0.9, 1.2, 0.5);
  shin.add(kneecap);
  const chest = at(createPart(new T.SphereGeometry(0.05, 16, 10), leather), 0, -0.018, 0.045);
  chest.scale.set(0.86, 0.72, 1.7);
  foot.add(chest);
  const heel = at(createPart(new T.CylinderGeometry(0.03, 0.026, 0.045, 10), leather), 0, -0.033, -0.022);
  foot.add(heel);
  const toeCap = at(createPart(new T.SphereGeometry(0.03, 12, 8), gold), 0, -0.024, 0.108);
  toeCap.scale.set(1, 0.8, 1);
  foot.add(toeCap);
  return { thigh, shin, foot, side: l };
}

/** Tight bodice, with an ivory front and gold laces. */
export function buildBodice({ gold, deepBlue, ivory }: Kit, torso: T.Group): void {
  const profile = turned([[0.13, 0], [0.118, 0.06], [0.105, 0.12], [0.125, 0.22], [0.135, 0.29], [0.1, 0.36], [0.05, 0.4]]);
  const bodice = createPart(new T.LatheGeometry(profile, 28), deepBlue);
  bodice.scale.z = 0.82;
  torso.add(bodice);
  const chest = createPart(new T.LatheGeometry(profile.slice(1, 6).map((p) => new T.Vector2(p.x + 0.006, p.y)), 10, -0.42, 0.84), ivory);
  chest.scale.z = 0.84;
  torso.add(chest);
  const onChest = (x: number, y: number) => {
    const r = 0.013 + T.MathUtils.lerp(y < 0.12 ? 0.118 : 0.105, y < 0.12 ? 0.105 : 0.125, y < 0.12 ? (y - 0.06) / 0.06 : (y - 0.12) / 0.1);
    return V(x, y, Math.sqrt(Math.max(0, r * r - x * x)) * 0.84);
  };
  for (let i = 0; i < 4; i++) for (const l of [-1, 1]) {
    const y = 0.075 + i * 0.045;
    torso.add(createPart(createTube([onChest(-0.034 * l, y), onChest(0, y + 0.0225), onChest(0.034 * l, y + 0.045)], () => 0.0052, 8, 6), gold));
  }
}

/** The belt, with its buckle, a pouch and a flask. */
export function buildBelt({ gold, leather, ivory }: Kit, body: T.Group): void {
  const belt = at(createPart(new T.TorusGeometry(0.128, 0.021, 8, 28), leather), 0, 0.045, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.y = 0.84;
  body.add(belt);
  const buckle = at(createPart(new T.TorusGeometry(0.03, 0.009, 6, 4), gold), 0, 0.045, 0.125);
  buckle.rotation.z = Math.PI / 4;
  body.add(buckle);
  const pouch = at(createPart(new T.SphereGeometry(0.05, 12, 10), leather), 0.14, -0.01, 0.03);
  pouch.scale.set(0.8, 1, 0.9);
  body.add(pouch);
  const flask = at(new T.Mesh(new T.SphereGeometry(0.028, 12, 10), plain("#c46bff")), -0.14, 0, 0.06);
  body.add(flask);
  body.add(at(createPart(new T.CylinderGeometry(0.011, 0.013, 0.035, 8), ivory), -0.14, 0.035, 0.06));
}

/** High collar, brooch and the gold shoulder guard in three plates, on one side only. */
export function buildCollar({ createMaterial, gold, ember }: Kit, torso: T.Group): void {
  const collar = createPart(new T.LatheGeometry(turned([[0.085, 0.36], [0.115, 0.41], [0.15, 0.47], [0.158, 0.475]]), 24, 0.75, Math.PI * 2 - 1.5), createMaterial("cloth", BLUE, { side: T.DoubleSide }, LINING));
  torso.add(collar);
  const trim = createPart(new T.TorusGeometry(0.157, 0.009, 6, 28, Math.PI * 2 - 1.5), gold);
  trim.rotation.set(Math.PI / 2, 0, Math.PI / 2 + 0.75);
  trim.position.y = 0.475;
  torso.add(trim);
  torso.add(at(createPart(new T.TorusGeometry(0.03, 0.01, 6, 16), gold), 0, 0.345, 0.125));
  torso.add(at(new T.Mesh(new T.OctahedronGeometry(0.026, 0), ember), 0, 0.345, 0.13));
  const silver = createMaterial("metal", "#aebbdc");
  for (let i = 0; i < 3; i++) {
    const plate = new T.Group(), r = 0.1 - i * 0.012, shell = createPart(new T.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), silver), rim = createPart(new T.TorusGeometry(r * 0.955, 0.0075, 6, 26), gold);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = r * 0.3;
    plate.add(shell, rim);
    plate.scale.set(1, 0.7, 1.15);
    plate.position.set(0.145 + i * 0.032, 0.315 - i * 0.05, 0);
    plate.rotation.z = -0.5 - i * 0.28;
    torso.add(plate);
  }
}

/** One arm: tight sleeve that opens like a bell, with a light lining, and a leather glove. */
export function buildArm({ createMaterial, gold, leather, blue, skin }: Kit, torso: T.Group, l: number) {
  const shoulder = at(new T.Group(), 0.14 * l, 0.32, 0);
  shoulder.add(at(createPart(new T.SphereGeometry(0.055, 12, 10), blue), 0, 0, 0));
  shoulder.add(at(createPart(new T.CylinderGeometry(0.046, 0.038, 0.16, 12), blue), 0, -0.08, 0));
  const elbow = at(new T.Group(), 0, -0.15, 0);
  shoulder.add(elbow);
  elbow.add(createPart(new T.SphereGeometry(0.04, 12, 8), blue));
  const bell = new T.CylinderGeometry(0.04, 0.09, 0.15, 24, 4, true), ps = bell.getAttribute("position");
  for (let k = 0; k < ps.count; k++) {
    const x = ps.getX(k), y = ps.getY(k), z = ps.getZ(k), a = Math.atan2(x, z), b = 0.5 - y / 0.15;
    ps.setXYZ(k, x * (1 + 0.1 * b * Math.sin(a * 6)), y - 0.05 * b * Math.max(0, -Math.cos(a)), z * (1 + 0.1 * b * Math.sin(a * 6)) - 0.03 * b);
  }
  bell.computeVertexNormals();
  elbow.add(at(createPart(bell, createMaterial("cloth", BLUE, { side: T.DoubleSide }, LINING)), 0, -0.065, 0));
  const cuff = at(createPart(new T.TorusGeometry(0.043, 0.01, 6, 18), gold), 0, 0.012, 0);
  cuff.rotation.x = Math.PI / 2;
  elbow.add(cuff);
  elbow.add(at(createPart(new T.CylinderGeometry(0.027, 0.021, 0.12, 12), leather), 0, -0.084, 0));
  const hand = at(new T.Group(), 0, -0.158, 0);
  elbow.add(hand);
  const palm = createPart(new T.SphereGeometry(0.03, 14, 10), skin);
  palm.scale.set(0.62, 1.05, 0.95);
  hand.add(palm);
  for (let k = 0; k < 4; k++) {
    const z = 0.019 - k * 0.0125, c = k === 0 || k === 3 ? 0.9 : 1;
    hand.add(createPart(createTube([V(0, -0.02, z), V(-0.003 * l, -0.042 * c, z), V(-0.013 * l, -0.06 * c, z), V(-0.024 * l, -0.068 * c, z)], (t2) => 0.0078 - 0.002 * t2, 8, 7), skin));
  }
  hand.add(createPart(createTube([V(-0.004 * l, 0.004, 0.022), V(-0.012 * l, -0.014, 0.036), V(-0.02 * l, -0.034, 0.036)], (t2) => 0.0088 - 0.002 * t2, 8, 7), skin));
  const cuffBand = at(createPart(new T.TorusGeometry(0.0225, 0.005, 6, 16), gold), 0, -0.14, 0);
  cuffBand.rotation.x = Math.PI / 2;
  elbow.add(cuffBand);
  torso.add(shoulder);
  return { shoulder, elbow };
}
