import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { colorTexture, createSheet, fillOval, withStops } from "../canvas";
import { createTube } from "../tube";
import { randomBetween } from "./particles";

/** A vein that wanders and splits into thinner ones; "n" is how many times it still splits. */
function drawVein(g: CanvasRenderingContext2D, x: number, y: number, a: number, width: number, n: number): void {
  if (n <= 0 || width < 0.6) return;
  g.strokeStyle = `rgba(${150 + n * 8},${20 + n * 3},${30},${0.35 + n * 0.06})`;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, y);
  let px = x, py = y;
  for (let i = 0; i < 6; i++) {
    a += randomBetween(-0.5, 0.5);
    px += Math.cos(a) * 14;
    py += Math.sin(a) * 7;
    g.lineTo(px, py);
  }
  g.stroke();
  drawVein(g, px, py, a + randomBetween(-0.6, 0.2), width * 0.72, n - 1);
  if (Math.random() < 0.6) drawVein(g, px, py, a + randomBetween(0.2, 0.8), width * 0.6, n - 2);
}

export function eyeTexture() {
  const { canvas, g } = createSheet(1024, 512), { canvas: glow, g: b } = createSheet(1024, 512);
  // Sickly white, pinker and dirtier towards the back.
  g.fillStyle = withStops(g.createLinearGradient(0, 0, 1024, 0), [[0, "#c9a596"], [0.25, "#f2e2d6"], [0.5, "#cfa595"], [0.75, "#8a4a48"], [1, "#c9a596"]]);
  g.fillRect(0, 0, 1024, 512);
  // Veins that come from the back and run to the iris.
  for (let i = 0; i < 26; i++) drawVein(g, 768 + randomBetween(-120, 120), randomBetween(60, 452), Math.PI + randomBetween(-0.6, 0.6) + (Math.random() < 0.5 ? 0 : Math.PI), randomBetween(3, 6), 6);
  // The red, fiery iris, with a slit pupil; it sits on the front of the ball (u = 0.25).
  const cx = 256, cy = 256;
  const iris = withStops(g.createRadialGradient(cx, cy, 4, cx, cy, 92), [[0, "#ffd36a"], [0.25, "#ff6a1e"], [0.6, "#c8101e"], [0.92, "#4a0208"], [1, "rgba(60,0,8,0)"]]);
  fillOval(g, iris, cx, cy, 92, 92);
  g.strokeStyle = "rgba(255,190,90,.35)";
  g.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
    g.lineTo(cx + Math.cos(a + 0.1) * 80, cy + Math.sin(a + 0.1) * 80);
    g.stroke();
  }
  fillOval(g, "#070103", cx, cy, 9, 62);
  // Only the iris glows by itself.
  b.fillStyle = "#000";
  b.fillRect(0, 0, 1024, 512);
  fillOval(b, withStops(b.createRadialGradient(cx, cy, 10, cx, cy, 90), [[0, "#ffb347"], [0.6, "#d0141f"], [1, "#000"]]), cx, cy, 90, 90);
  fillOval(b, "#000", cx, cy, 9, 62);
  return { color: colorTexture(canvas), emission: colorTexture(glow) };
}

/**
 * The piece of flesh that holds the eye from behind, and the tentacles it drags. aSway says how much each
 * point sways.
 */
export function fleshGeometry() {
  const pieces: T.BufferGeometry[] = [];
  const mark = (g: T.BufferGeometry, f: (p: T.Vector3) => number, color: (p: T.Vector3, c: T.Color) => void) => {
    const pos = g.getAttribute("position"), t = new Float32Array(pos.count), colors = new Float32Array(pos.count * 3), p = new T.Vector3(), c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      t[i] = f(p);
      color(p, c);
      c.toArray(colors, i * 3);
    }
    g.setAttribute("aSway", new T.BufferAttribute(t, 1));
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    g.deleteAttribute("uv");
    return g;
  };
  // The torn capsule of flesh, open to the front.
  const capsule = new T.SphereGeometry(0.235, 28, 14, 0, Math.PI * 2, Math.PI * 0.38, Math.PI * 0.62);
  const pc = capsule.getAttribute("position");
  for (let i = 0; i < pc.count; i++) {
    const x = pc.getX(i), y = pc.getY(i), z = pc.getZ(i), a = Math.atan2(x, z);
    const k = 1 + Math.sin(a * 7) * 0.04 + Math.sin(a * 13 + 1) * 0.03;
    pc.setXYZ(i, x * k, y - Math.max(0, Math.sin(a * 5)) * 0.03 * (y > 0.1 ? 1 : 0), z * k);
  }
  capsule.rotateX(Math.PI / 2);
  capsule.computeVertexNormals();
  pieces.push(mark(capsule, () => 0, (p, c) => {
    c.set("#4a0812").lerp(new T.Color("#b0182a"), Math.max(0, Math.sin(p.x * 60) * Math.sin(p.y * 50)) * 0.6);
  }));
  // Tentacles that come out of the back.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3, r = 0.11;
    const length = 0.32 + (i % 2) * 0.14;
    const path = [
      new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, -0.15),
      new T.Vector3(Math.cos(a) * r * 1.4, Math.sin(a) * r * 1.3, -0.15 - length * 0.35),
      new T.Vector3(Math.cos(a + 0.4) * r * 1.1, Math.sin(a + 0.4) * r, -0.15 - length * 0.7),
      new T.Vector3(Math.cos(a + 0.9) * r * 0.6, Math.sin(a + 0.9) * r * 0.6, -0.15 - length),
    ];
    const tentacle = createTube(path, (t) => 0.034 * (1 - t) ** 0.9 + 0.003, 14, 7);
    pieces.push(mark(tentacle, (p) => Math.min(1, Math.max(0, (-p.z - 0.15) / length)), (p, c) => {
      c.set("#5a0a16").lerp(new T.Color("#1a0306"), Math.min(1, (-p.z - 0.15) / length));
    }));
  }
  return mergeGeometries(pieces);
}

/** Wet flesh that sways more towards the tip of each tentacle. */
export function createFleshMaterial(environment: T.Texture | null, clock: { value: number }) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, envMap: environment, envMapIntensity: 0.3, side: T.DoubleSide });
  material.onBeforeCompile = (s) => {
    s.uniforms["uTime"] = clock;
    s.vertexShader = "attribute float aSway; attribute float aPhase; uniform float uTime;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      float wave_ = uTime * 13. + aPhase * 6.283 - aSway * 6.;
      transformed.x += sin(wave_ + position.y * 20.) * aSway * .09;
      transformed.y += cos(wave_ * .9 + position.x * 20.) * aSway * .07;`);
  };
  material.customProgramCacheKey = () => "flesh-of-eye";
  return material;
}
