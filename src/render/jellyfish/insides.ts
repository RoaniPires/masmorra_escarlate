import * as T from "three";
import { hex, solid, tint } from "../creatures/sculpt";
import { HEIGHT, PART, ripple } from "./parts";

const { clamp, smoothstep } = T.MathUtils;

/** The eye in the middle of the bell, looking ahead and down: glowing iris and slit pupil. */
export function sculptEye() {
  const g = new T.SphereGeometry(0.2, 48, 32), front = new T.Vector3(0, -0.5, 1).normalize(), side = new T.Vector3(1, 0, 0);
  const center = new T.Vector3(0, HEIGHT - 0.02, 0.04), d = new T.Vector3();
  g.translate(center.x, center.y, center.z);
  tint(g, PART.eye, (p, c) => {
    d.copy(p).sub(center).normalize();
    const f = d.dot(front), x = Math.abs(d.dot(side));
    if (f > 0.86 && x < 0.045 + (f - 0.86) * 0.25) { c.copy(hex("#050002")); return 0; }
    if (f > 0.74) { c.lerpColors(hex("#ff9a2a"), hex("#c8102a"), 1 - smoothstep(f, 0.78, 0.97)); return 1.6; }
    c.lerpColors(hex("#c8a890"), hex("#6a1424"), smoothstep(-f, -0.3, 0.6));
    return 0.12;
  });
  return ripple(g, 0, () => 0);
}

/** Six young circling the eye: miniature jellyfish, the next ones to be born from it. */
export function sculptYoung() {
  const pieces: T.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, r = 0.095 + (k % 2) * 0.02;
    const center = new T.Vector3(Math.cos(a) * 0.42, HEIGHT + 0.02 + (k % 2) * 0.12, Math.sin(a) * 0.42);
    const tilt = new T.Quaternion().setFromEuler(new T.Euler(0.5 * Math.sin(k * 2.3), a, 0.4 * Math.cos(k * 1.7)));
    // The little bell, open below and with a folded rim.
    const bell = new T.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, 1.7).scale(1, 1.25, 1);
    bell.applyQuaternion(tilt).translate(center.x, center.y, center.z);
    tint(bell, PART.young, (p, c) => {
      const top = clamp((p.y - center.y) / (r * 0.75) + 0.3, 0, 1);
      c.lerpColors(hex("#ffb6c0"), hex("#a0103a"), top);
      return 0.25 + (1 - top) * 0.5;
    });
    pieces.push(ripple(bell, 0, () => 0));
    // Five wisps of tentacle hanging.
    for (let f = 0; f < 5; f++) {
      const b = (f / 5) * Math.PI * 2 + k;
      const wisp = new T.CylinderGeometry(0.007, 0.002, r * 3, 4, 14).translate(Math.cos(b) * r * 0.7, -r * 1.6, Math.sin(b) * r * 0.7);
      wisp.applyQuaternion(tilt).translate(center.x, center.y, center.z);
      const down = new T.Vector3(0, -1, 0).applyQuaternion(tilt), q = new T.Vector3();
      tint(wisp, PART.young, solid("#ff8a9a", 0.5));
      pieces.push(ripple(wisp, k * 1.3 + f * 2.1, (p) => clamp((q.copy(p).sub(center).dot(down) - r * 0.1) / (r * 3), 0, 1)));
    }
  }
  return pieces;
}
