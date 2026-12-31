import * as T from "three";
import { createTube } from "../tube";
import { animeHair } from "./anime-materials";
import { FRINGE, fringePath, fringeWidth } from "./head";
import { createPart, direction, V, type Kit } from "./kit";
import { smooth } from "../math";

/** Center and radius of the skull, where the locks start. */
const C = V(0, 0.235, 0), R = 0.265;
const outward = (c: T.Vector3) => c.clone().sub(C).setY(0.02);
const onShell = (az: number, el: number, r: number) => C.clone().addScaledVector(direction(az, el), R + r);

/** Silver, lilac at the root and bluish at the tips. */
function tintHair(k: number, c: T.Color): void {
  c.set("#b4a9dc").lerp(new T.Color("#e9e6f8"), smooth(0, 0.35, k));
  if (k > 0.6) c.lerp(new T.Color("#a9cdf0"), (k - 0.6) * 1.6);
}
/** The fringe, with a band of shine across it. */
function shine(k: number, c: T.Color): void {
  c.set("#c3b9e6").lerp(new T.Color("#eceaf9"), smooth(0, 0.25, k));
  c.lerp(new T.Color("#ffffff"), Math.exp(-(((k - 0.42) / 0.07) ** 2)));
  c.lerp(new T.Color("#b9aee2"), smooth(0.5, 1, k) * 0.7);
}

/** Long silver hair: fringe, locks that frame the face and the cascade down the back. */
export function buildHair({ flash }: Kit, head: T.Group) {
  const wind = { value: new T.Vector4() }, hairMaterial = animeHair(flash, wind, 0.12), looseHairMaterial = animeHair(flash, wind, 1);
  const napeGeometry = new T.SphereGeometry(R, 28, 20, Math.PI - 0.5, Math.PI + 1, 1.25, Math.PI * 0.74 - 1.25), napeColor = new T.Color("#b0a5d8");
  napeGeometry.setAttribute("color", new T.Float32BufferAttribute(Array.from({ length: napeGeometry.getAttribute("position").count }, () => napeColor.toArray()).flat(), 3));
  const nape = createPart(napeGeometry, hairMaterial);
  nape.position.copy(C).add(V(0, 0.01, -0.015));
  nape.scale.set(0.9, 1, 0.94);
  head.add(nape);
  // Anime fringe: thin locks that start together, open to the sides and let one fall between the eyes.
  for (const m of FRINGE) head.add(createPart(createTube(fringePath(m), (k) => fringeWidth(m, k), 30, 12, outward, 0.5, shine), hairMaterial));
  const swaying: { g: T.Group; weight: number; phase: number }[] = [];
  const loose = (pts: T.Vector3[], width: number, weight: number, phase: number) => {
    const g = new T.Group();
    g.position.copy(C);
    const m = createPart(createTube(pts, (k) => width * ((1 - k) ** 0.72 + 0.008) * (0.75 + 0.45 * Math.sin(Math.PI * Math.min(1, k * 1.5))), 26, 8, outward, 0.42, tintHair), looseHairMaterial);
    m.position.copy(C).negate();
    g.add(m);
    head.add(g);
    swaying.push({ g, weight, phase });
  };
  for (const l of [-1, 1]) {
    loose([onShell(0.95 * l, 0.85, 0.015), onShell(1.12 * l, 0.35, 0.035), V(0.265 * l, 0.1, 0.15), V(0.24 * l, -0.12, 0.2), V(0.2 * l, -0.3, 0.2)], 0.075, 0.5, l);
    loose([onShell(1.35 * l, 0.7, 0.01), onShell(1.5 * l, 0.3, 0.04), V(0.31 * l, 0.02, 0.0), V(0.33 * l, -0.2, 0.03), V(0.29 * l, -0.42, 0.06)], 0.08, 0.6, l + 2);
  }
  // Two layers in the back: the lower one wide and long, the upper one thin, in the gaps. The roots stay
  // under the brim.
  for (let i = 0; i < 9; i++) {
    const a = 1.75 + (i / 8) * (2 * Math.PI - 3.5), s = Math.sin(a), c = Math.cos(a), f = i % 2 ? 1 : 0.88, zig = i % 2 ? 0.035 : -0.035;
    loose([onShell(a, 0.04, -0.02), onShell(a, -0.08, 0.02), V(s * 0.32, 0.03, c * 0.34), V(s * 0.35 + zig, -0.32, c * 0.42 - 0.02), V(s * 0.31 - zig, -0.58 * f, c * 0.46 - 0.04), V(s * 0.25 + zig, -0.86 * f, c * 0.5 - 0.03)], 0.125, 1, i);
  }
  for (let i = 0; i < 8; i++) {
    const a = 1.95 + (i / 7) * (2 * Math.PI - 3.9), s = Math.sin(a), c = Math.cos(a), f = i % 2 ? 0.72 : 0.92, zig = i % 2 ? -0.05 : 0.05;
    loose([onShell(a, 0.0, -0.01), onShell(a, -0.12, 0.035), V(s * 0.36, -0.12, c * 0.38), V(s * 0.38 + zig, -0.36 * f, c * 0.46 - 0.02), V(s * 0.35 - zig, -0.6 * f, c * 0.5 - 0.04), V(s * 0.3 + zig, -0.84 * f, c * 0.55 - 0.02)], 0.062, 1, i + 0.5);
  }
  return { swaying, wind };
}
