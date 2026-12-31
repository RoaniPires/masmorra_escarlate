import { type BufferGeometry, LatheGeometry, MathUtils, TorusGeometry, Vector2 } from "three";
import { bump, hex, sculpt, solid, tint } from "../creatures/sculpt";
import { interpolate, type Keyframe } from "../keyframes";
import { noise, relief } from "../noise";
import { BASE, PART } from "./parts";

const { clamp, smoothstep: smooth } = MathUtils;

/** Radius of the bell at each height, from the mouth to the top, with the bands in relief. */
const PROFILE: Keyframe[] = [[0, 0.8], [0.06, 0.82], [0.12, 0.75], [0.25, 0.66], [0.45, 0.6], [0.65, 0.56], [0.85, 0.53], [1.02, 0.5], [1.15, 0.45], [1.27, 0.34], [1.35, 0.18], [1.38, 0.001]];
const bellRadius = (y: number) => interpolate(y, PROFILE) + 0.018 * (bump(y - 0.16, 0.018) + bump(y - 0.2, 0.018) + bump(y - 0.98, 0.02) + bump(y - 1.14, 0.02));

/** The bell, with a thick wall: goes up outside and down inside. Dented, because it fell from the tower. */
export function sculptBronze(): BufferGeometry {
  const rows = 30;
  const profile: Vector2[] = [];
  for (let i = rows; i >= 0; i--) {
    const y = (i / rows) * 1.3;
    profile.push(new Vector2(Math.max(0.001, bellRadius(y) - 0.06), y));
  }
  for (let i = 0; i <= rows; i++) {
    const y = (i / rows) * 1.38;
    profile.push(new Vector2(bellRadius(y), y));
  }
  const bell = sculpt(new LatheGeometry(profile, 40), (p) => {
    const angle = Math.atan2(p.x, p.z);
    const dent = 1 - 0.07 * bump(angle - 0.9, 0.3) * bump(p.y - 0.35, 0.25) + relief(Math.sin(angle) * 2, p.y * 2, Math.cos(angle) * 2, 2) * 0.03;
    const warp = p.y < 0.05 ? 0.03 * Math.sin(angle) : 0;
    p.set(p.x * dent, p.y + BASE + warp, p.z * dent);
  });

  return tint(bell, PART.bronze, (point, color) => {
    const angle = Math.atan2(point.x, point.z);
    const y = point.y - BASE;
    if (Math.hypot(point.x, point.z) < bellRadius(y) - 0.03) {
      color.copy(hex("#1a0a08"));
      return 0;
    }
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    // The red corrosion of the Storm climbs from the mouth.
    const rust = smooth(relief(s * 2.5, y * 2.5, c * 2.5, 4) + (0.75 - y) * 0.35, 0.05, 0.35);
    color.lerpColors(hex("#3a2612"), hex("#8a6232"), clamp(0.4 + relief(s * 6, y * 6, c * 6, 3) * 1.4, 0, 1));
    color.lerp(hex("#2a2a1c"), clamp(bump(y - 0.16, 0.05) + bump(y - 0.98, 0.06), 0, 0.5));
    color.lerp(hex("#22040a"), rust * 0.95);
    const vein = (1 - Math.abs(noise(s * 5, y * 5, c * 5))) ** 26 * rust;
    color.lerp(hex("#8a0e1c"), vein * 0.8);
    return vein * 0.35;
  });
}

/** The broken handles on top and a piece of chain dragging behind. */
export function sculptHandles(): BufferGeometry[] {
  const handles = ([[0, 0, true], [Math.PI / 2, 0.35, false], [Math.PI / 2, -0.35, true]] as const).map(([turn, tilt, intact]) => {
    const handle = new TorusGeometry(0.17, 0.045, 6, 14, Math.PI * (intact ? 1 : 0.6));
    handle.rotateY(turn).rotateZ(tilt * 0.3).translate(0, BASE + 1.36, 0);
    return tint(handle, PART.handle, (p, color) => {
      color.lerpColors(hex("#3a2410"), hex("#9a6a34"), clamp(0.5 + relief(p.x * 12, p.y * 12, p.z * 12, 2) * 1.5, 0, 1));
      return 0;
    });
  });
  const links = Array.from({ length: 6 }, (_, i) => {
    const link = new TorusGeometry(0.06, 0.017, 4, 8).scale(1, 1.5, 1);
    if (i % 2) link.rotateY(Math.PI / 2);
    link.rotateX(Math.PI / 2 - 0.35).translate(0.12, BASE + 1.2 - i * 0.2, -0.3 - i * 0.14);
    return tint(link, PART.chain, solid("#4a3a2a"));
  });
  return [...handles, ...links];
}
