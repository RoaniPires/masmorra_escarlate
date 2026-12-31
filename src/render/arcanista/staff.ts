import * as T from "three";
import { createTube } from "../tube";
import { paintHalo } from "./cloth-art";
import { at, createPart, V, type Kit } from "./kit";

/** The staff: twisted wood, a gold moon and the crystal floating in the middle of it. */
export function buildStaff({ gold, leather, blue, environment }: Kit, elbow: T.Group) {
  const staff = at(new T.Group(), 0, -0.16, 0);
  elbow.add(staff);
  staff.add(createPart(createTube([V(0, -0.45, 0), V(0.012, -0.2, 0.008), V(-0.01, 0.1, -0.008), V(0.012, 0.35, 0.006), V(0, 0.58, 0)], (k) => 0.019 - 0.004 * k + 0.003 * Math.sin(k * 40), 40, 9), leather));
  const ribbon: T.Vector3[] = [];
  for (let i = 0; i <= 50; i++) ribbon.push(V(Math.sin(i * 0.6) * 0.023, 0.02 + i * 0.0035, Math.cos(i * 0.6) * 0.023));
  staff.add(createPart(createTube(ribbon, () => 0.006, 90, 5), blue));
  const claw = at(new T.Group(), 0, 0.72, 0);
  staff.add(claw);
  const moon = createPart(new T.TorusGeometry(0.125, 0.02, 8, 36, Math.PI * 1.5), gold);
  const pl = moon.geometry.getAttribute("position");
  for (let k = 0; k < pl.count; k++) {
    const x = pl.getX(k), y = pl.getY(k), a = (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2), f = Math.sin((a / (Math.PI * 1.5)) * Math.PI) ** 0.6, r = Math.hypot(x, y);
    const n = 0.125 + (r - 0.125) * (0.2 + 1.5 * f);
    pl.setXYZ(k, Math.cos(a) * n, Math.sin(a) * n, pl.getZ(k) * (0.3 + 0.9 * f));
  }
  moon.geometry.computeVertexNormals();
  moon.rotation.z = Math.PI * 0.75;
  claw.add(moon);
  claw.add(at(createPart(new T.CylinderGeometry(0.026, 0.02, 0.05, 10), gold), 0, -0.14, 0));
  const crystalMaterial = new T.MeshStandardMaterial({ color: "#7fefff", emissive: "#25b8d8", emissiveIntensity: 1.5, roughness: 0.12, envMap: environment, envMapIntensity: 1.6, flatShading: true });
  const crystal = new T.Mesh(new T.OctahedronGeometry(0.058, 0), crystalMaterial);
  crystal.scale.y = 1.65;
  claw.add(crystal);
  const splinters = [0, 1, 2].map((i) => {
    const c = new T.Mesh(new T.OctahedronGeometry(0.014, 0), crystalMaterial);
    c.scale.y = 1.8;
    claw.add(c);
    return { piece: c, phase: (i / 3) * Math.PI * 2 };
  });
  const aura = new T.Sprite(new T.SpriteMaterial({ map: paintHalo(), blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
  claw.add(aura);
  return { staff, crystal, crystalMaterial, splinters, aura };
}
