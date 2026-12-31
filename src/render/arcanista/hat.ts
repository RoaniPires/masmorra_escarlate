import * as T from "three";
import { paintBrim, paintHatTip } from "./cloth-art";
import { at, createCloth, createPart, V, type Kit } from "./kit";
import type { Motion } from "./motion";
import { smooth } from "../math";

const BRIM_RADIUS = 0.47;

/** The brim: short in front, wide in the back and slightly wavy. */
function buildBrim({ createMaterial }: Kit, hat: T.Group): void {
  const brimArt = paintBrim();
  const brimGeometry = new T.RingGeometry(0.15, BRIM_RADIUS, 72, 8);
  brimGeometry.rotateX(-Math.PI / 2);
  const pa = brimGeometry.getAttribute("position");
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), z = pa.getZ(i), r = Math.hypot(x, z), a = Math.atan2(x, z), k = Math.max(0, r - 0.15) / (BRIM_RADIUS - 0.15), front = Math.max(0, Math.cos(a)) ** 2;
    const f = 1 - 0.27 * front * k + 0.05 * k * Math.sin(a * 7 + 1);
    pa.setXYZ(i, x * f, 0.02 - 0.07 * k ** 1.5 + 0.1 * front * k * k + 0.05 * Math.abs(Math.sin(a)) ** 3 * k * k + 0.022 * Math.sin(a * 5 + 0.7) * k, z * f);
  }
  brimGeometry.computeVertexNormals();
  hat.add(createPart(brimGeometry, createMaterial("cloth", "#ffffff", { map: brimArt.color, emissive: "#ffffff", emissiveMap: brimArt.light, emissiveIntensity: 0.8, side: T.DoubleSide }, "#2c3b92")));
}

/** The hat tip, in a single piece, recomputed to sway without seams. */
function createTip({ createMaterial }: Kit, motion: Motion, hat: T.Group) {
  const spine = [V(0, 0, 0), V(0, 0.17, -0.01), V(0.01, 0.33, -0.07), V(0.03, 0.43, -0.2), V(0.07, 0.42, -0.35), V(0.1, 0.34, -0.45)];
  const liveSpine = spine.map((p) => p.clone()), curve = new T.CatmullRomCurve3(liveSpine), center = V(0, 0, 0), heading = V(0, 0, 0), sideX = V(1, 0, 0), sideZ = V(0, 0, 1);
  const line = Array.from({ length: 25 }, () => ({ c: V(0, 0, 0), x: V(0, 0, 0), z: V(0, 0, 0) }));
  const measure = () => {
    const { time: t, stride, walk, capeLift, sideLag } = motion;
    liveSpine.forEach((p, i) => {
      const e = spine[i];
      if (!e) return;
      const k = i / 5;
      p.set(e.x + (Math.sin(t * 1.6 - k * 2) * 0.03 + sideLag * 0.2) * k * k, e.y + Math.sin(t * 2 + stride - k * 3) * 0.03 * k * k * (0.5 + 1.8 * walk), e.z - 0.09 * capeLift * k * k);
    });
    curve.updateArcLengths();
    line.forEach((q, i) => {
      curve.getPoint(i / 24, center);
      curve.getTangent(i / 24, heading);
      q.c.copy(center);
      q.x.crossVectors(sideZ, heading).negate().normalize();
      if (q.x.lengthSq() < 0.1) q.x.copy(sideX);
      q.z.crossVectors(q.x, heading).normalize();
    });
  };
  measure();
  const cone = createCloth(28, 24, (u, v, p) => {
    const q = line[Math.round((1 - v) * 24)] ?? line[0];
    if (!q) return;
    const h = 1 - v, a = u * Math.PI * 2;
    const r = (0.2 * (1 - h) ** 0.8 + 0.012) * (1 + 0.09 * Math.sin(h * 38 + Math.sin(a * 2) * 1.6) * smooth(0.1, 0.4, h) + 0.04 * Math.sin(a * 5 + h * 9));
    p.copy(q.c).addScaledVector(q.x, Math.cos(a) * r).addScaledVector(q.z, Math.sin(a) * r);
  });
  const coneMesh = createPart(cone.g, createMaterial("cloth", "#ffffff", { map: paintHatTip(), side: T.DoubleSide }));
  coneMesh.frustumCulled = false;
  hat.add(coneMesh);
  return {
    end: () => line[24]?.c,
    move() {
      measure();
      cone.move();
    },
  };
}

/** The hat: tilted back, brim short in front and wide in the back, long drooping tip. */
export function buildHat(kit: Kit, motion: Motion, head: T.Group, crystalMaterial: T.Material) {
  const { gold, leather } = kit;
  const hat = at(new T.Group(), 0, 0.436, -0.03);
  hat.rotation.x = -0.34;
  head.add(hat);
  buildBrim(kit, hat);
  const tip = createTip(kit, motion, hat);
  const band = at(createPart(new T.CylinderGeometry(0.215, 0.232, 0.055, 40, 1, true), leather), 0, 0.04, 0);
  hat.add(band);
  for (const y of [0.014, 0.067]) {
    const f = at(createPart(new T.TorusGeometry(y < 0.03 ? 0.232 : 0.215, 0.009, 6, 36), gold), 0, y, 0);
    f.rotation.x = Math.PI / 2;
    hat.add(f);
  }
  const jewel = at(new T.Mesh(new T.OctahedronGeometry(0.036, 0), crystalMaterial), 0, 0.045, 0.232);
  jewel.scale.set(1, 1.25, 0.6);
  hat.add(jewel);
  const pendant = new T.Group();
  pendant.add(at(createPart(new T.OctahedronGeometry(0.032, 0), gold), 0, -0.05, 0));
  hat.add(pendant);
  return { hat, tip, pendant };
}
