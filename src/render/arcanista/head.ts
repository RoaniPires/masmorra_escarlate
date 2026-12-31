import * as T from "three";

/*
 * The head of the Arcanist, in 3D anime style: sculpted from profiles (forehead, eye socket, nose, chin),
 * with the features projected from the front and a soft shade that follows a smooth shape, not the relief.
 * Measured in head heights: 0 is the chin and 1 is the top of the skull.
 */
export const HEIGHT = 0.5;
const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);
/** The lower face is short: from the eyes to the chin everything shrinks a little. */
export const shorten = (v: number) => (v < 0.44 ? 0.44 + (v - 0.44) * 0.83 : v);
const bump = (x: number, s: number) => Math.exp(-((x / s) ** 2));

/** Smooth curve through the points [height, value]. */
function profile(points: readonly (readonly [number, number])[]) {
  const curve = new T.CubicInterpolant(Float32Array.from(points, (p) => p[0]), Float32Array.from(points, (p) => p[1]), 1, new Float32Array(1));
  return (v: number) => Number(curve.evaluate(T.MathUtils.clamp(v, 0, 1))[0]);
}
const widthAt = profile([[0, 0.002], [0.012, 0.055], [0.035, 0.092], [0.09, 0.176], [0.17, 0.27], [0.26, 0.338], [0.36, 0.377], [0.47, 0.392], [0.6, 0.41], [0.72, 0.4], [0.83, 0.345], [0.93, 0.225], [1, 0.004]]);
const frontAt = profile([[0, 0.31], [0.012, 0.34], [0.035, 0.358], [0.09, 0.372], [0.17, 0.376], [0.26, 0.386], [0.36, 0.386], [0.47, 0.384], [0.6, 0.4], [0.72, 0.392], [0.83, 0.34], [0.93, 0.22], [1, 0.004]]);
const backAt = profile([[0, 0.306], [0.012, 0.26], [0.035, 0.22], [0.09, 0.12], [0.17, -0.04], [0.26, -0.21], [0.36, -0.33], [0.47, -0.4], [0.6, -0.43], [0.72, -0.37], [0.83, -0.25], [0.93, -0.12], [1, -0.004]]);

/**
 * A point of the head: "a" goes around (0 is the front), "v" is the height and "loose" moves away from the
 * skin.
 */
export function onSkull(a: number, v: number, loose = 0): T.Vector3 {
  const f = frontAt(v), t = backAt(v), center = (f + t) / 2, depth = (f - t) / 2, s = Math.sin(a), c = Math.cos(a), n = 0.9;
  const x = Math.sign(s) * Math.abs(s) ** n * widthAt(v);
  let z = center + Math.sign(c) * Math.abs(c) ** n * depth;
  if (c > 0 && loose === 0) {
    // Small nose: rises gently from the eyes and closes fast under the tip.
    const dv = v - 0.262;
    z += 0.036 * bump(x, 0.024 + 0.02 * smooth(0, 0.12, dv)) * (dv > 0 ? bump(dv, 0.085) : bump(dv, 0.022));
    z -= 0.016 * bump(Math.abs(x) - 0.17, 0.085) * bump(v - 0.45, 0.075); // eye socket
    z += 0.007 * bump(x, 0.05) * (bump(v - 0.182, 0.014) + bump(v - 0.148, 0.014)); // lips
    z += 0.01 * bump(Math.abs(x) - 0.2, 0.09) * bump(v - 0.3, 0.09); // cheekbone
  }
  return new T.Vector3(x * HEIGHT + s * loose, shorten(v) * HEIGHT + (v > 0.7 ? ((v - 0.7) / 0.3) * loose : 0), z * HEIGHT + c * loose);
}

export function sculptHead(): T.BufferGeometry {
  const A = 112, L = 96, pos: number[] = [], indices: number[] = [];
  for (let j = 0; j <= L; j++) for (let i = 0; i <= A; i++) {
    const u = (i / A) * 2 - 1, a = Math.PI * (0.62 * u + 0.38 * u ** 3); // denser mesh in front
    onSkull(a, j / L).toArray(pos, pos.length);
  }
  for (let j = 0; j < L; j++) for (let i = 0; i < A; i++) {
    const p = j * (A + 1) + i, q = p + A + 1;
    indices.push(p, p + 1, q, p + 1, q + 1, q);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  // The shade follows a stretched ball; only a little of the true relief remains, for the nose and the
  // chin.
  const p = g.getAttribute("position"), n = g.getAttribute("normal"), b = new T.Vector3(), r = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    b.set(p.getX(i) / 0.05, (p.getY(i) - 0.5 * HEIGHT) / 0.09, (p.getZ(i) + 0.02) / 0.05).normalize();
    r.fromBufferAttribute(n, i);
    b.lerp(r, 0.3).normalize();
    n.setXYZ(i, b.x, b.y, b.z);
  }
  return g;
}

/**
 * A lock of the fringe: goes from "from" to "to", ends at the height "end"; "curl" above 1 makes the tip
 * bend inwards.
 */
type Lock = { from: number; to: number; end: number; width: number; loose: number; curl: number };
const m = (from: number, to: number, end: number, width: number, loose: number, curl = 0.74): Lock => ({ from, to, end, width, loose, curl });
export const FRINGE: readonly Lock[] = [
  m(-0.8, -1.02, -0.06, 0.044, 0.03, 1.75), m(0.8, 1.04, -0.1, 0.044, 0.03, 1.75), m(-0.68, -0.96, 0.17, 0.05, 0.026, 1.3), m(0.68, 0.98, 0.14, 0.05, 0.026, 1.3),
  m(-0.52, -0.86, 0.36, 0.046, 0.032, 0.95), m(0.54, 0.9, 0.34, 0.046, 0.032, 0.95), m(-0.4, -0.7, 0.49, 0.044, 0.024), m(0.42, 0.72, 0.48, 0.044, 0.024),
  m(-0.29, -0.52, 0.555, 0.042, 0.034), m(0.3, 0.55, 0.56, 0.042, 0.034), m(-0.18, -0.36, 0.53, 0.04, 0.025), m(0.2, 0.36, 0.56, 0.038, 0.025), m(-0.08, -0.17, 0.57, 0.038, 0.036), m(0.1, 0.2, 0.52, 0.04, 0.034),
  m(0.0, -0.03, 0.41, 0.036, 0.028), m(0.04, 0.07, 0.47, 0.022, 0.042), m(-0.2, -0.44, 0.47, 0.017, 0.046), m(0.24, 0.62, 0.43, 0.017, 0.046), m(-0.46, -0.8, 0.26, 0.018, 0.044, 1),
];
export function fringePath({ from, to, end, loose, curl }: Lock): T.Vector3[] {
  const g = (k: number) => from + (to - from) * k;
  return [onSkull(g(0), 0.91, 0.008), onSkull(g(0.32), 0.81, loose + 0.014), onSkull(g(curl), 0.81 + (end - 0.81) * 0.52, loose + 0.014), onSkull(to, end, loose)];
}
export const fringeWidth = ({ width }: Lock, k: number) => width * (0.45 + 0.55 * smooth(0, 0.4, k)) * (1 - smooth(0.42, 1.03, k)) ** 0.8 + 0.0008;
