import { type BufferGeometry, ConeGeometry, MathUtils, PlaneGeometry, SphereGeometry } from "three";
import { bump, hex, sculpt, tint } from "../creatures/sculpt";
import { PART, tintBone } from "./parts";

const { clamp, lerp } = MathUtils;

const PORCELAIN = hex("#cdbba6");
const DIRTY_PORCELAIN = hex("#7d6658");
const BLOOD = hex("#7a0c18");
const SOCKET = hex("#14040a");

/** The eye of the Guardian, hidden behind the mask. */
export function sculptEye(): BufferGeometry {
  const eye = new SphereGeometry(0.17, 16, 10);
  eye.rotateX(Math.PI / 2);
  eye.scale(0.95, 1.25, 0.8);
  eye.translate(0, 1.75, 0.15);
  return tint(eye, PART.eye, (p, color) => {
    const x = p.x / 0.16;
    const y = (p.y - 1.75) / 0.21;
    const distance = Math.hypot(x, y * 1.25);
    if ((x / 0.16) ** 2 + (y / 0.62) ** 2 < 1) {
      color.copy(hex("#050102"));
      return 0;
    }
    if (distance > 0.72) {
      color.copy(hex("#5a0f16"));
      return 0;
    }
    color.lerpColors(hex("#ffb02e"), hex("#a81420"), clamp(distance * 1.35, 0, 1)).multiplyScalar(0.75 + 0.4 * Math.sin(Math.atan2(y, x) * 22));
    return 0.55 * (1 - distance);
  });
}

/** Half of a porcelain face, broken in the middle, with teeth hidden in the crack. */
export function sculptMask(side: 1 | -1): BufferGeometry[] {
  const part = side < 0 ? PART.leftMask : PART.rightMask;
  const face = sculpt(new PlaneGeometry(1, 2, 6, 12), (p) => {
    const y = p.y;
    const cut = 0.014 + 0.03 * Math.abs(((y * 3.5 + 10) % 1) - 0.5) * 2;
    const chin = y < 0 ? 1 - 0.34 * y * y : 1;
    const half = 0.25 * Math.sqrt(Math.max(0.002, 1 - Math.abs(y) ** 2.4)) * chin;
    const x = lerp(Math.min(cut, half * 0.7), half, p.x + 0.5);
    const nose = 0.055 * bump(x, 0.045) * bump(y - 0.02, 0.22);
    const socket = -0.05 * bump(x - 0.115, 0.062) * bump(y - 0.2, 0.1);
    const cheek = 0.026 * bump(x - 0.16, 0.07) * bump(y + 0.1, 0.16);
    const curve = Math.sqrt(Math.max(0, 1 - (x / 0.27) ** 2)) * Math.sqrt(Math.max(0, 1 - y * y * 0.85));
    p.set(x * side, 1.75 + y * 0.36, 0.15 + 0.17 * curve + nose + socket + cheek);
  });
  tint(face, part, (p, color) => {
    const x = Math.abs(p.x);
    const y = (p.y - 1.75) / 0.36;
    color.lerpColors(PORCELAIN, DIRTY_PORCELAIN, clamp((x / 0.26) ** 3 * 0.8 + Math.max(0, -y - 0.3) * 0.3, 0, 1));
    color.lerp(SOCKET, clamp(bump(x - 0.115, 0.055) * bump(y - 0.2, 0.1) * 1.5, 0, 1));
    const tears = y < 0.18 && y > -0.62 ? bump(x - 0.112, 0.014) : 0;
    const mouth = bump(x, 0.075) * bump(y + 0.525, 0.022);
    color.lerp(BLOOD, clamp(tears * 0.95 + mouth * 0.9 + bump(x, 0.032) * 0.8, 0, 1));
    return bump(y - 0.2, 0.035) * bump(x - 0.115, 0.018) * 2.2 + bump(x, 0.018) * 0.2;
  });

  const teeth = Array.from({ length: 6 }, (_, i) => {
    const y = -0.55 + i * 0.21 + (side > 0 ? 0.1 : 0);
    const tooth = new ConeGeometry(0.02, 0.15 - Math.abs(y) * 0.06, 4, 1);
    tooth.rotateZ((side * Math.PI) / 2).rotateY(side * -0.25).translate(side * 0.075, 1.75 + y * 0.36, 0.25);
    return tintBone(tooth, part);
  });
  return [face, ...teeth];
}
