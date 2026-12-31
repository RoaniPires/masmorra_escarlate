import * as T from "three";
import { createGrid, hex, reshape, solid, tint } from "../creatures/sculpt";
import { createTube } from "../tube";
import { HEIGHT, PART, ripple } from "./parts";

const { clamp } = T.MathUtils;

const COLUMNS = 112;
const ROWS = 34;

/** A point of the bell: u goes around, v goes from the top (0) to the rim (1), which folds a little inwards. */
function bellPoint(u: number, v: number, target: T.Vector3) {
  const theta = v * 1.85, lobe = Math.cos(u * 8);
  const radius = 0.78 * Math.sin(theta) * (1 + 0.07 * lobe * v ** 5);
  return target.set(Math.cos(u) * radius, HEIGHT + 0.55 * Math.cos(theta) - 0.06 * Math.max(0, lobe) * v ** 6, Math.sin(u) * radius);
}

export function sculptBell(): T.BufferGeometry {
  const along = (v: number) => Math.max(0.002, v);
  const rowOf = (i: number) => along(Math.floor(i / (COLUMNS + 1)) / ROWS);
  const bell = createGrid(COLUMNS, ROWS, (u, v, point) => bellPoint(u * Math.PI * 2, along(v), point), true);
  tint(bell, PART.bell, (_point, color, i) => {
    color.lerpColors(hex("#a01434"), hex("#300010"), rowOf(i));
    return 0;
  });
  return ripple(bell, 0, (_point, i) => rowOf(i));
}

/** Twenty thin tentacles leaving the rim, of different lengths. */
export function sculptTentacles(): T.BufferGeometry[] {
  return Array.from({ length: 20 }, (_, k) => {
    const root = bellPoint((k / 20) * Math.PI * 2 + 0.08, 0.98, new T.Vector3());
    const reach = 0.85 + ((k * 7) % 5) * 0.12;
    const line = new T.LineCurve3(new T.Vector3(0, 0, 0), new T.Vector3(0, -reach, 0));
    const tentacle = createTube(line, (t) => 0.014 * (1 - t * 0.7), 28, 4).translate(root.x, root.y, root.z);
    tint(tentacle, PART.tentacle, solid("#7a0a24"));
    return ripple(tentacle, k * 1.7, (p) => clamp((root.y - p.y) / reach, 0, 1));
  });
}

/** Four frilled arms hanging from the center, twisted. */
export function sculptArms(): T.BufferGeometry[] {
  const top = HEIGHT - 0.1;
  return [0, 1, 2, 3].map((k) => {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = reshape(new T.PlaneGeometry(0.16, 1, 4, 56), (p) => {
      const y = p.y - 0.5, edge = Math.abs(p.x) / 0.08, o = -y;
      const z = Math.sin(y * 30 + k) * 0.05 * edge * (0.4 + o), twist = y * 5 + k;
      const x = p.x * (1 - o * 0.5);
      p.set(x * Math.cos(twist) - z * Math.sin(twist), y, x * Math.sin(twist) + z * Math.cos(twist));
    }).translate(Math.cos(a) * 0.07, top, Math.sin(a) * 0.07);
    tint(arm, PART.arm, (p, color) => {
      color.lerpColors(hex("#ff3a50"), hex("#4a0214"), clamp(Math.abs(p.x) * 5, 0, 1));
      return 0.35;
    });
    return ripple(arm, k * 2.1, (p) => clamp(top - p.y, 0, 1));
  });
}
