import { type BufferGeometry, type Color, ConeGeometry, MathUtils, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from "three";
import { bump, hex, sculpt, solid, tint } from "../creatures/sculpt";
import { noise, relief } from "../noise";
import { DARK_STONE, LIGHT_STONE, MOUTH, PART, RADIUS } from "./parts";

const { clamp, smoothstep: smooth } = MathUtils;

/** The crack runs crooked down the forehead. Returns the distance from a point to it. */
const crack = (d: Vector3) => d.x - (0.1 + 0.06 * Math.sin(d.y * 9) + 0.02 * Math.sin(d.y * 23));

interface Relief {
  hair: number;
  eye: number;
  height: number;
}

/** The child's face: the medium shapes. The fine lines are in the motion file, drawn pixel by pixel. */
function faceRelief(d: Vector3): Relief {
  const front = smooth(d.z, 0.1, 0.8);
  const sideX = Math.abs(d.x);
  const hair = clamp(smooth(d.y, 0.38, 0.62) + smooth(-d.z, 0.15, 0.6) * smooth(d.y, -0.35, 0.15), 0, 1) * (1 - smooth(d.z, 0.3, 0.7) * (1 - smooth(d.y, 0.5, 0.75)));
  const eye = bump(sideX - 0.3, 0.12) * bump(d.y - 0.06, 0.09);
  const nose = 0.07 * bump(d.x, 0.05) * bump(d.y + 0.04, 0.1) + 0.11 * bump(d.x, 0.06) * bump(d.y + 0.15, 0.055) + 0.035 * bump(sideX - 0.05, 0.03) * bump(d.y + 0.19, 0.035);
  const eyes = -0.09 * eye + 0.05 * bump(sideX - 0.3, 0.085) * bump(d.y - 0.07, 0.035) - 0.03 * bump(sideX - 0.3, 0.09) * bump(d.y + 0.02, 0.03) + 0.06 * bump(sideX - 0.27, 0.15) * bump(d.y - 0.2, 0.045);
  const mouth = 0.045 * bump(d.x, 0.11) * bump(d.y + 0.315, 0.028) - 0.02 * bump(d.x, 0.02) * bump(d.y + 0.27, 0.035) + 0.045 * bump(d.x, 0.1) * bump(d.y + 0.44, 0.03) - 0.025 * bump(d.x, 0.13) * bump(d.y + 0.5, 0.025);
  const face = (0.15 * bump(sideX - 0.4, 0.19) * bump(d.y + 0.21, 0.16) + nose + eyes + mouth + 0.09 * bump(d.x, 0.17) * bump(d.y + 0.64, 0.11)) * front;
  const groove = -0.06 * bump(crack(d), 0.028) * smooth(d.z, -0.3, 0.2);
  return { hair, eye, height: face + groove + 0.035 * hair + relief(d.x * 5, d.y * 5, d.z * 5, 2) * 0.012 };
}

function paintStone(d: Vector3, color: Color, { height, hair, eye }: Relief): number {
  color.lerpColors(DARK_STONE, LIGHT_STONE, clamp(0.72 + height * 3 + relief(d.x * 7, d.y * 7, d.z * 7, 3) * 0.5 - hair * 0.15 - eye * 0.3, 0, 1));
  color.lerp(hex("#2a1614"), clamp(eye * 0.9, 0, 0.85));
  const vein = (1 - Math.abs(noise(d.x * 6, d.y * 6, d.z * 6))) ** 18 * bump(crack(d), 0.12);
  const cut = bump(crack(d), 0.026) * smooth(d.z, -0.3, 0.2);
  color.lerp(hex("#5a0710"), clamp(vein * 0.9, 0, 1)).lerp(hex("#3a0608"), clamp(cut * 0.8, 0, 1));
  return vein * 0.3;
}

/** A slice of the head: the skull goes down to the mouth, and the jaw from the mouth down. */
export function sculptHead(start: number, size: number, part: number, rings: number): BufferGeometry {
  const d = new Vector3();
  const reliefs: Relief[] = [];
  const geometry = sculpt(new SphereGeometry(1, 40, rings, 0, Math.PI * 2, start, size), (p, i) => {
    d.copy(p).normalize();
    const r = faceRelief(d);
    reliefs[i] = r;
    const radius = RADIUS * (1 + r.height);
    // The neck, broken where the head came off the statue.
    const y = Math.max(-0.235 + relief(d.x * 9, 0, d.z * 9, 2) * 0.035, d.y * radius);
    p.set(d.x * radius, y, d.z * radius * 0.96);
  });
  return tint(geometry, part, (p, color, i) => {
    if (p.y < -0.21) {
      color.lerpColors(hex("#3a0508"), hex("#c41a28"), clamp(0.6 + relief(p.x * 20, 0, p.z * 20, 2) * 2, 0, 1));
      return 0.9;
    }
    return paintStone(d.copy(p).normalize(), color, reliefs[i] ?? { height: 0, hair: 0, eye: 0 });
  });
}

/** A row of thin teeth in the mouth. The direction is 1 for the upper ones and -1 for the lower ones. */
export function sculptTeeth(part: number, direction: 1 | -1): BufferGeometry[] {
  return Array.from({ length: 15 }, (_, i) => {
    const angle = -1.15 + i * (2.3 / 14);
    const height = 0.05 + 0.05 * bump(angle, 0.6) + (i % 2) * 0.015;
    const tooth = new ConeGeometry(0.012, height, 4, 1);
    tooth.translate(0, (-direction * height) / 2, 0).rotateX(direction * 0.25).translate(0, MOUTH + direction * 0.005, 0.275).rotateY(angle);
    return tint(tooth, part, solid("#ded0b4"));
  });
}

/** Spiral stone curls, spread over the head. */
export function sculptCurls(): BufferGeometry[] {
  const curls: BufferGeometry[] = [];
  const count = 110;
  const turn = new Quaternion();
  const front = new Vector3(0, 0, 1);
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const angle = i * 2.39996;
    const d = new Vector3(Math.cos(angle) * Math.sqrt(1 - y * y), y, Math.sin(angle) * Math.sqrt(1 - y * y));
    const r = faceRelief(d);
    if (r.hair < 0.6) continue;
    const size = 0.028 + (i % 3) * 0.005;
    const curl = new TorusGeometry(size, size * 0.55, 4, 7, Math.PI * 1.6);
    curl.rotateZ(i).applyQuaternion(turn.setFromUnitVectors(front, d));
    const spot = d.multiplyScalar(RADIUS * (1 + r.height) - size * 0.05);
    curl.translate(spot.x, spot.y, spot.z * 0.96);
    curls.push(
      tint(curl, PART.skull, (p, color) => {
        color.lerpColors(DARK_STONE, LIGHT_STONE, clamp(0.55 + (p.length() - RADIUS * 1.05) * 6 + relief(p.x * 20, p.y * 20, p.z * 20, 2), 0, 1));
        return 0;
      }),
    );
  }
  return curls;
}
