import * as T from "three";
import { createGrid, createLump, hex } from "../creatures/sculpt";
import { relief } from "../noise";
import { chitin, createLimb, createPiece, flesh, PART, shell } from "./parts";

const { clamp } = T.MathUtils;

/** The shovel: a curved fan in front of the head, leaning back, with a serrated rim. */
const CENTER = new T.Vector3(0, 0.62, 1.55);
const WIDTH = 1.8;
const HEIGHT = 1.1;

/** A point of the fan: u goes from -1 to 1 around it; v from 0 (base) to 1 (rim). */
function fanPoint(u: number, v: number, point: T.Vector3, slack = 0): T.Vector3 {
  const a = u * 1.25;
  // The rim is gnawed and uneven.
  const tooth = v > 0.999 ? 0.07 * Math.max(0, Math.sin(u * 22 * Math.PI)) - 0.12 * Math.max(0, relief(u * 4, 1, 0, 2) * 3 - 0.3) : 0;
  const r = v * (1 + tooth) + slack;
  const x = (Math.sin(a) * r * WIDTH) / 2, y = Math.cos(a) * r * HEIGHT - 0.1;
  // Concave like a spoon, leaning back, with grooves leaving the middle.
  const z = -0.25 * (x * x + (y * 0.6) ** 2) - y * 0.35 + 0.03 * Math.sin(u * 14) * v + relief(x * 3, y * 3, 0, 2) * 0.05;
  return point.set(x, y + CENTER.y - 0.35, z + CENTER.z);
}

function sculptFan(): T.BufferGeometry[] {
  const front = createGrid(64, 20, (u, v, point) => fanPoint(u * 2 - 1, v, point));
  const back = createGrid(64, 20, (u, v, point) => {
    fanPoint(u * 2 - 1, v, point).z -= 0.05;
  }, true);
  return [front, back].map((face) => createPiece(face, PART.shovel, "head", (p, color, i) => {
    shell(p, color, i);
    color.lerp(hex("#5a1a12"), clamp(relief(p.x * 6, p.y * 6, 1, 2) * 2, 0, 0.5));
    return 0;
  }));
}

/** The huge eye in the middle of the shovel, lidless and wet, with flesh around it. */
function sculptEye(): T.BufferGeometry[] {
  const middle = fanPoint(0, 0.42, new T.Vector3()).add(new T.Vector3(0, 0, 0.06));
  const front = new T.Vector3(0, -0.25, 1).normalize();
  const socket = createLump(middle.clone().add(new T.Vector3(0, 0, -0.04)), new T.Vector3(0.3, 0.22, 0.12), 14, (q) => 1 + relief(q.x * 4, q.y * 4, q.z * 4, 1) * 0.2);
  const eye = new T.SphereGeometry(0.19, 36, 24).scale(1, 0.85, 0.75).translate(middle.x, middle.y, middle.z + 0.04);
  const q = new T.Vector3();
  return [
    createPiece(socket, PART.flesh, "head", flesh),
    createPiece(eye, PART.glow, "head", (p, color) => {
      const facing = q.copy(p).sub(middle).normalize().dot(front), x = Math.abs(q.x);
      if (facing > 0.8 && x < 0.08 + (facing - 0.8) * 0.3) { color.copy(hex("#050000")); return 0; }
      if (facing > 0.6) {
        color.lerpColors(hex("#ff6a1a"), hex("#8a0808"), 1 - clamp((facing - 0.6) / 0.35, 0, 1));
        return 1.1;
      }
      color.lerpColors(hex("#a88a78"), hex("#5a1010"), clamp(-facing + 0.5 + relief(p.x * 20, p.y * 20, p.z * 20, 1), 0, 1));
      return 0;
    }),
  ];
}

/** The thick rim of dark chitin, following the serration. */
function sculptRim(): T.BufferGeometry {
  const path = Array.from({ length: 97 }, (_, i) => fanPoint((i / 96) * 2 - 1, 1, new T.Vector3(), 0.005));
  return createPiece(createLimb(path, () => 0.04, 6, 192), PART.rim, "head", chitin);
}

export const sculptShovel = (): T.BufferGeometry[] => [...sculptFan(), ...sculptEye(), sculptRim()];
