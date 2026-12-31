import * as T from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { relief } from "../noise";
import { interpolate, type Keyframe } from "../keyframes";

/*
 * The Sower: a floating sac of flesh, full of the red matter of the Storm. A bone chimney comes out of its
 * back, from which it spits blobs that fall in an arc and rot the floor. Below, it drags a curtain of
 * filaments. It has no legs.
 */

const { clamp } = T.MathUtils;
const hex = (h: string) => new T.Color(h);
const bump = (d: number, l: number) => Math.exp(-((d / l) ** 2));

/**
 * aPart.x: 0 sac, 1 bone plates, 2 chimney, 3 glowing mouth of the chimney, 4 filaments, 5 eyes. aPart.y:
 * own glow.
 */
const PART = { sac: 0, plate: 1, chimney: 2, mouth: 3, filament: 4, eye: 5 };
type Paint = (p: T.Vector3, c: T.Color, i: number) => number;

function tint(g: T.BufferGeometry, part: number, paint: Paint, waveAt?: (p: T.Vector3) => number) {
  const pos = g.getAttribute("position"), colors = new Float32Array(pos.count * 3), data = new Float32Array(pos.count * 2), wave = new Float32Array(pos.count);
  const p = new T.Vector3(), c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const b = paint(p, c, i);
    c.toArray(colors, i * 3); data.set([part, b], i * 2); wave[i] = waveAt ? waveAt(p) : 0;
  }
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.setAttribute("aPart", new T.BufferAttribute(data, 2));
  g.setAttribute("aWave", new T.BufferAttribute(wave, 1));
  g.deleteAttribute("uv");
  return g;
}

/** Radius of the sac at each height: narrow below, wide belly, shoulder and the top closing. */
const PROFILE: Keyframe[] = [[0.5, 0.17], [0.56, 0.27], [0.62, 0.25], [0.72, 0.42], [0.9, 0.62], [1.08, 0.7], [1.28, 0.66], [1.48, 0.52], [1.66, 0.36], [1.82, 0.26], [1.95, 0.2], [2.02, 0.05]];
/** The neck curves back, up to the chimney. */
const lean = (y: number) => -(Math.max(0, y - 1.3) ** 2) * 0.55;

function sac() {
  const profile: T.Vector2[] = [];
  for (let i = 0; i <= 70; i++) { const y = 0.5 + (i / 70) * 1.52; profile.push(new T.Vector2(Math.max(0.005, interpolate(y, PROFILE)), y)); }
  const smoothGeometry = new T.LatheGeometry(profile, 96);
  smoothGeometry.deleteAttribute("uv"); smoothGeometry.deleteAttribute("normal");
  const g = mergeVertices(smoothGeometry, 1e-4);
  const pos = g.getAttribute("position"), p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const a = Math.atan2(p.x, p.z), s = Math.sin(a), c = Math.cos(a);
    // Ribs like those of a gourd, lumps and a deep seam in front; the lower lip folds outwards.
    const rib = Math.abs(Math.sin(a * 3 + 0.3 * Math.sin(p.y * 3))) ** 0.6;
    const k = 1 + relief(s * 1.4, p.y * 1.4, c * 1.4, 3) * 0.12 + (rib - 0.6) * 0.08 * clamp((p.y - 0.7) * 2, 0, 1) - 0.06 * bump(a, 0.07) * bump(p.y - 1.1, 0.35);
    pos.setXYZ(i, p.x * k, p.y + relief(s * 3, p.y * 3, c * 3, 2) * 0.025, p.z * k + lean(p.y));
  }
  g.computeVertexNormals();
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
function plates() {
  return Array.from({ length: 7 }, (_, i) => {
    const y = 1.72 - i * 0.14, t = 1 - i * 0.11;
    const r = interpolate(y, PROFILE) * 0.97;
    const g = new T.SphereGeometry(1, 16, 10);
    g.scale(0.11 * t, 0.06 * t, 0.09 * t);
    const pos = g.getAttribute("position");
    for (let k = 0; k < pos.count; k++) if (pos.getZ(k) < 0) pos.setZ(k, pos.getZ(k) * (1.8 + Math.abs(pos.getX(k)) * 4));
    g.computeVertexNormals();
    g.rotateX(-0.4 - i * 0.05).translate(0, y, -r + lean(y));
    return tint(g, PART.plate, (p, color) => {
      color.lerpColors(hex("#5a4a38"), hex("#d2c3a8"), clamp(0.6 + relief(p.x * 12, p.y * 12, p.z * 12, 2) * 1.5, 0, 1));
      return 0;
    });
  });
}

/** The bone chimney on the back: ringed, like vertebrae, with the mouth glowing inside. */
const CHIMNEY_BASE = new T.Vector3(0, 1.84, -0.4);
const CHIMNEY_TILT = -0.62;
function chimney() {
  const outward: T.Vector2[] = [], inside: T.Vector2[] = [];
  for (let i = 0; i <= 30; i++) {
    const y = (i / 30) * 0.72;
    const r = 0.2 - y * 0.1 + 0.02 * Math.max(0, Math.sin(y * 34)) + 0.06 * bump(y - 0.7, 0.05);
    outward.push(new T.Vector2(r, y));
  }
  for (let i = 30; i >= 0; i--) { const y = (i / 30) * 0.7; inside.push(new T.Vector2(0.11 - y * 0.03, y)); }
  const place = (g: T.BufferGeometry) => { g.rotateX(CHIMNEY_TILT); g.translate(CHIMNEY_BASE.x, CHIMNEY_BASE.y, CHIMNEY_BASE.z); return g; };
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
    return tint(place(g), PART.chimney, (_p, color) => { color.set("#d8c9ad"); return 0; });
  });
  const collar = new T.TorusGeometry(0.23, 0.06, 8, 20); collar.rotateX(Math.PI / 2).translate(0, 0.04, 0);
  const ring = tint(place(collar), PART.chimney, (p, color) => { color.lerpColors(hex("#3a2a1e"), hex("#a8967a"), clamp(0.5 + relief(p.x * 14, p.y * 14, p.z * 14, 2) * 1.5, 0, 1)); return 0; });
  return [bone, mouth, ring, ...thorns];
}

/** The curtain of filaments that hangs from the lower mouth and drags along. aWave: 0 at the root, 1 at the tip. */
function filaments() {
  return Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.13, r = 0.16 + (i % 2) * 0.06;
    const end = 0.04 + (i % 4) * 0.06, spread = 0.1 + (i % 3) * 0.06;
    const lean = new T.CatmullRomCurve3([
      new T.Vector3(Math.sin(a) * r, 0.6, Math.cos(a) * r),
      new T.Vector3(Math.sin(a) * (r + spread * 0.5), 0.4, Math.cos(a) * (r + spread * 0.5)),
      new T.Vector3(Math.sin(a + 0.15) * (r + spread), 0.22, Math.cos(a + 0.15) * (r + spread)),
      new T.Vector3(Math.sin(a + 0.25) * (r + spread * 1.3), end, Math.cos(a + 0.25) * (r + spread * 1.3)),
    ]);
    const sides = 6, segments = 12, g = new T.TubeGeometry(lean, segments, 1, sides, false);
    const pos = g.getAttribute("position"), center = new T.Vector3(), p = new T.Vector3();
    for (let k = 0; k < pos.count; k++) {
      const t = Math.floor(k / (sides + 1)) / segments; lean.getPointAt(t, center);
      p.fromBufferAttribute(pos, k).sub(center).multiplyScalar(0.03 * (1 - t) ** 0.8 + 0.005).add(center); pos.setXYZ(k, p.x, p.y, p.z);
    }
    g.computeVertexNormals();
    return tint(g, PART.filament, (q, color) => { const t = clamp((0.6 - q.y) / 0.56, 0, 1); color.lerpColors(hex("#6a0e18"), hex("#0e0204"), t); return t > 0.85 ? 0.6 : 0; }, (q) => clamp((0.6 - q.y) / 0.56, 0, 1));
  });
}

/** A handful of eyes sunk in the belly, with eyelids of flesh and slit pupils. */
function eyes() {
  const pieces: [number, number, number][] = [[0.0, 1.12, 0.085], [0.34, 1.24, 0.055], [-0.32, 1.0, 0.06], [0.24, 0.94, 0.04], [-0.2, 1.34, 0.045], [0.5, 1.04, 0.035], [-0.52, 1.22, 0.035]];
  return pieces.flatMap(([a, y, r]) => {
    const radius = interpolate(y, PROFILE);
    const front = new T.Vector3(Math.sin(a), 0.12, Math.cos(a)).normalize();
    const center = new T.Vector3(Math.sin(a) * radius, y, Math.cos(a) * radius + lean(y)).addScaledVector(front, -r * 0.35);
    const side = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), front).normalize(), up = new T.Vector3().crossVectors(front, side);
    const g = new T.SphereGeometry(r, 24, 18).translate(center.x, center.y, center.z);
    const d = new T.Vector3();
    const eye = tint(g, PART.eye, (p, color) => {
      d.copy(p).sub(center).normalize();
      const facing = d.dot(front), x = d.dot(side), upY = d.dot(up);
      if (facing > 0.55 && Math.abs(x) < 0.09 && Math.abs(upY) < 0.5) { color.set("#060102"); return 0; }
      if (facing > 0.55) { color.lerpColors(hex("#ffcf5a"), hex("#b00c1c"), clamp((0.95 - facing) * 2.5, 0, 1)); return 1.3; }
      color.set("#c8a090").lerp(hex("#5a0a14"), clamp(0.9 - facing, 0, 1) * 0.8);
      return 0;
    });
    const eyelid = new T.TorusGeometry(r * 1.02, r * 0.38, 8, 20);
    eyelid.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), front)).translate(center.x, center.y, center.z).translate(front.x * r * 0.35, front.y * r * 0.35, front.z * r * 0.35);
    return [eye, tint(eyelid, PART.sac, (_p, color) => { color.set("#3a0810"); return 0; })];
  });
}

export function sculptSower() {
  return mergeGeometries([sac(), ...plates(), ...chimney(), ...filaments(), ...eyes()]);
}

/** Where the blob comes out, on the body at rest, before the animation. */
export const MOUTH = CHIMNEY_BASE.clone().add(new T.Vector3(0, 0.72, 0).applyAxisAngle(new T.Vector3(1, 0, 0), CHIMNEY_TILT));
