import * as T from "three";
import { bump, hex, solid, tint } from "../creatures/sculpt";
import { relief } from "../noise";
import { PART } from "./parts";

const { clamp } = T.MathUtils;

/** The bone chimney on the back: ringed, like vertebrae, with the mouth glowing inside. */
const CHIMNEY_BASE = new T.Vector3(0, 1.84, -0.4);
const CHIMNEY_TILT = -0.62;

export function sculptChimney() {
  const outward: T.Vector2[] = [], inside: T.Vector2[] = [];
  for (let i = 0; i <= 30; i++) {
    const y = (i / 30) * 0.72;
    const r = 0.2 - y * 0.1 + 0.02 * Math.max(0, Math.sin(y * 34)) + 0.06 * bump(y - 0.7, 0.05);
    outward.push(new T.Vector2(r, y));
  }
  for (let i = 30; i >= 0; i--) { const y = (i / 30) * 0.7; inside.push(new T.Vector2(0.11 - y * 0.03, y)); }
  const place = (g: T.BufferGeometry) => {
    g.rotateX(CHIMNEY_TILT);
    g.translate(CHIMNEY_BASE.x, CHIMNEY_BASE.y, CHIMNEY_BASE.z);
    return g;
  };
  const bone = tint(place(new T.LatheGeometry(outward, 28)), PART.chimney, (p, color) => {
    const rib = Math.max(0, Math.sin((p.y - 1.7) * 34));
    color.lerpColors(hex("#3a2c20"), hex("#bfae8e"), clamp(0.35 + rib * 0.55 + relief(p.x * 10, p.y * 10, p.z * 10, 2), 0, 1));
    return 0;
  });
  const mouth = tint(place(new T.LatheGeometry(inside, 20)), PART.mouth, (p, color) => {
    const depth = clamp(1 - (p.y - 1.7) / 0.6, 0, 1);
    color.lerpColors(hex("#ff8a2a"), hex("#5a0408"), 1 - depth);
    return 0.4 + depth * 1.6;
  });
  // Bone thorns around the mouth.
  const thorns = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2, g = new T.ConeGeometry(0.03, 0.16 + (i % 2) * 0.08, 6);
    g.rotateX(0.5).rotateY(-a).translate(Math.sin(a) * 0.17, 0.74, Math.cos(a) * 0.17);
    return tint(place(g), PART.chimney, solid("#d8c9ad"));
  });
  const collar = new T.TorusGeometry(0.23, 0.06, 8, 20);
  collar.rotateX(Math.PI / 2).translate(0, 0.04, 0);
  const ring = tint(place(collar), PART.chimney, (p, color) => {
    color.lerpColors(hex("#3a2a1e"), hex("#a8967a"), clamp(0.5 + relief(p.x * 14, p.y * 14, p.z * 14, 2) * 1.5, 0, 1));
    return 0;
  });
  return [bone, mouth, ring, ...thorns];
}

/** Where the blob comes out, on the body at rest, before the animation. */
export const MOUTH = CHIMNEY_BASE.clone().add(new T.Vector3(0, 0.72, 0).applyAxisAngle(new T.Vector3(1, 0, 0), CHIMNEY_TILT));
