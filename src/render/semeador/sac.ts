import * as T from "three";
import { bump, hex, mark, reshape, sculpt, solid, tint } from "../creatures/sculpt";
import { interpolate, type Keyframe } from "../keyframes";
import { relief } from "../noise";
import { createTube } from "../tube";
import { PART } from "./parts";

const { clamp } = T.MathUtils;

/** Radius of the sac at each height: narrow below, wide belly, shoulder and the top closing. */
const PROFILE: Keyframe[] = [[0.5, 0.17], [0.56, 0.27], [0.62, 0.25], [0.72, 0.42], [0.9, 0.62], [1.08, 0.7], [1.28, 0.66], [1.48, 0.52], [1.66, 0.36], [1.82, 0.26], [1.95, 0.2], [2.02, 0.05]];
/** The neck curves back, up to the chimney. */
const lean = (y: number) => -(Math.max(0, y - 1.3) ** 2) * 0.55;

export function sculptSac() {
  const profile: T.Vector2[] = [];
  for (let i = 0; i <= 70; i++) {
    const y = 0.5 + (i / 70) * 1.52;
    profile.push(new T.Vector2(Math.max(0.005, interpolate(y, PROFILE)), y));
  }
  const g = sculpt(new T.LatheGeometry(profile, 96), (p) => {
    const a = Math.atan2(p.x, p.z), s = Math.sin(a), c = Math.cos(a);
    // Ribs like those of a gourd, lumps and a deep seam in front; the lower lip folds outwards.
    const rib = Math.abs(Math.sin(a * 3 + 0.3 * Math.sin(p.y * 3))) ** 0.6;
    const k = 1 + relief(s * 1.4, p.y * 1.4, c * 1.4, 3) * 0.12 + (rib - 0.6) * 0.08 * clamp((p.y - 0.7) * 2, 0, 1) - 0.06 * bump(a, 0.07) * bump(p.y - 1.1, 0.35);
    p.set(p.x * k, p.y + relief(s * 3, p.y * 3, c * 3, 2) * 0.025, p.z * k + lean(p.y));
  });
  return tint(g, PART.sac, (q, color) => {
    const a = Math.atan2(q.x, q.z), s = Math.sin(a), c = Math.cos(a);
    // The veins come in the shader, pixel by pixel; here only the base color, dark flesh and a lighter
    // belly.
    const belly = bump(q.y - 1.05, 0.3) * clamp(c, 0, 1);
    color.lerpColors(hex("#120204"), hex("#3a0810"), clamp(0.5 + relief(s * 3, q.y * 3, c * 3, 3) * 1.3, 0, 1));
    color.lerp(hex("#6a1822"), belly * 0.5);
    if (q.y < 0.64) color.lerp(hex("#0c0103"), 0.75);
    return 0;
  });
}

/** A row of vertebrae sticking out of the back, going down from the chimney. */
export function sculptPlates() {
  return Array.from({ length: 7 }, (_, i) => {
    const y = 1.72 - i * 0.14, t = 1 - i * 0.11;
    const r = interpolate(y, PROFILE) * 0.97;
    const g = new T.SphereGeometry(1, 16, 10);
    g.scale(0.11 * t, 0.06 * t, 0.09 * t);
    reshape(g, (p) => {
      if (p.z < 0) p.z *= 1.8 + Math.abs(p.x) * 4;
    });
    g.rotateX(-0.4 - i * 0.05).translate(0, y, -r + lean(y));
    return tint(g, PART.plate, (p, color) => {
      color.lerpColors(hex("#5a4a38"), hex("#d2c3a8"), clamp(0.6 + relief(p.x * 12, p.y * 12, p.z * 12, 2) * 1.5, 0, 1));
      return 0;
    });
  });
}

/** 0 at the root of a filament, 1 at the tip. */
const alongFilament = (p: T.Vector3) => clamp((0.6 - p.y) / 0.56, 0, 1);

/** The curtain of filaments that hangs from the lower mouth and drags along. */
export function sculptFilaments() {
  return Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.13, r = 0.16 + (i % 2) * 0.06;
    const end = 0.04 + (i % 4) * 0.06, spread = 0.1 + (i % 3) * 0.06;
    const at = (turn: number, reach: number, y: number) => new T.Vector3(Math.sin(a + turn) * reach, y, Math.cos(a + turn) * reach);
    const path = [at(0, r, 0.6), at(0, r + spread * 0.5, 0.4), at(0.15, r + spread, 0.22), at(0.25, r + spread * 1.3, end)];
    const filament = createTube(path, (t) => 0.03 * (1 - t) ** 0.8 + 0.005, 12, 6);
    tint(filament, PART.filament, (p, color) => {
      const t = alongFilament(p);
      color.lerpColors(hex("#6a0e18"), hex("#0e0204"), t);
      return t > 0.85 ? 0.6 : 0;
    });
    return mark(filament, "aWave", alongFilament);
  });
}

/** A handful of eyes sunk in the belly, with eyelids of flesh and slit pupils. */
export function sculptEyes() {
  const places: [number, number, number][] = [[0.0, 1.12, 0.085], [0.34, 1.24, 0.055], [-0.32, 1.0, 0.06], [0.24, 0.94, 0.04], [-0.2, 1.34, 0.045], [0.5, 1.04, 0.035], [-0.52, 1.22, 0.035]];
  return places.flatMap(([a, y, r]) => {
    const radius = interpolate(y, PROFILE);
    const front = new T.Vector3(Math.sin(a), 0.12, Math.cos(a)).normalize();
    const center = new T.Vector3(Math.sin(a) * radius, y, Math.cos(a) * radius + lean(y)).addScaledVector(front, -r * 0.35);
    const side = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), front).normalize(), up = new T.Vector3().crossVectors(front, side);
    const g = new T.SphereGeometry(r, 24, 18).translate(center.x, center.y, center.z);
    const d = new T.Vector3();
    const eye = tint(g, PART.eye, (p, color) => {
      d.copy(p).sub(center).normalize();
      const facing = d.dot(front), x = d.dot(side), upY = d.dot(up);
      if (facing > 0.55 && Math.abs(x) < 0.09 && Math.abs(upY) < 0.5) { color.copy(hex("#060102")); return 0; }
      if (facing > 0.55) {
        color.lerpColors(hex("#ffcf5a"), hex("#b00c1c"), clamp((0.95 - facing) * 2.5, 0, 1));
        return 1.3;
      }
      color.copy(hex("#c8a090")).lerp(hex("#5a0a14"), clamp(0.9 - facing, 0, 1) * 0.8);
      return 0;
    });
    const lidCenter = center.clone().addScaledVector(front, r * 0.35);
    const eyelid = new T.TorusGeometry(r * 1.02, r * 0.38, 8, 20);
    eyelid.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), front)).translate(lidCenter.x, lidCenter.y, lidCenter.z);
    return [eye, tint(eyelid, PART.sac, solid("#3a0810"))];
  });
}
