import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { randomBetween, type Shot, type Particles, type Point } from "./particles";

/*
 * The Torn Eye: the bullet of the Guardian. An eye of the boss itself, in a piece of flesh with tentacles,
 * that stares at the hero while it flies, leaving smoke and embers.
 */

const BULLET_HEIGHT = 0.8;

function eyeTexture() {
  const canvas = document.createElement("canvas"); canvas.width = 1024; canvas.height = 512;
  const g = canvas.getContext("2d");
  const glow = document.createElement("canvas"); glow.width = 1024; glow.height = 512;
  const b = glow.getContext("2d");
  if (!g || !b) return { color: new T.CanvasTexture(canvas), emission: new T.CanvasTexture(glow) };
  // Sickly white, pinker and dirtier towards the back.
  const background = g.createLinearGradient(0, 0, 1024, 0);
  background.addColorStop(0, "#c9a596"); background.addColorStop(0.25, "#f2e2d6"); background.addColorStop(0.5, "#cfa595"); background.addColorStop(0.75, "#8a4a48"); background.addColorStop(1, "#c9a596");
  g.fillStyle = background; g.fillRect(0, 0, 1024, 512);
  // Veins that come from the back and run to the iris.
  const drawVein = (x: number, y: number, a: number, width: number, n: number): void => {
    if (n <= 0 || width < 0.6) return;
    g.strokeStyle = `rgba(${150 + n * 8},${20 + n * 3},${30},${0.35 + n * 0.06})`; g.lineWidth = width; g.beginPath(); g.moveTo(x, y);
    let px = x, py = y;
    for (let i = 0; i < 6; i++) { a += randomBetween(-0.5, 0.5); px += Math.cos(a) * 14; py += Math.sin(a) * 7; g.lineTo(px, py); }
    g.stroke();
    drawVein(px, py, a + randomBetween(-0.6, 0.2), width * 0.72, n - 1);
    if (Math.random() < 0.6) drawVein(px, py, a + randomBetween(0.2, 0.8), width * 0.6, n - 2);
  };
  for (let i = 0; i < 26; i++) drawVein(768 + randomBetween(-120, 120), randomBetween(60, 452), Math.PI + randomBetween(-0.6, 0.6) + (Math.random() < 0.5 ? 0 : Math.PI), randomBetween(3, 6), 6);
  // The red, fiery iris, with a slit pupil; it sits on the front of the ball (u = 0.25).
  const cx = 256, cy = 256;
  const iris = g.createRadialGradient(cx, cy, 4, cx, cy, 92);
  iris.addColorStop(0, "#ffd36a"); iris.addColorStop(0.25, "#ff6a1e"); iris.addColorStop(0.6, "#c8101e"); iris.addColorStop(0.92, "#4a0208"); iris.addColorStop(1, "rgba(60,0,8,0)");
  g.fillStyle = iris; g.beginPath(); g.ellipse(cx, cy, 92, 92, 0, 0, 7); g.fill();
  g.strokeStyle = "rgba(255,190,90,.35)"; g.lineWidth = 2;
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); g.lineTo(cx + Math.cos(a + 0.1) * 80, cy + Math.sin(a + 0.1) * 80); g.stroke(); }
  g.fillStyle = "#070103"; g.beginPath(); g.ellipse(cx, cy, 9, 62, 0, 0, 7); g.fill();
  const color = new T.CanvasTexture(canvas); color.colorSpace = T.SRGBColorSpace;
  // Only the iris glows by itself.
  b.fillStyle = "#000"; b.fillRect(0, 0, 1024, 512);
  const light = b.createRadialGradient(cx, cy, 10, cx, cy, 90); light.addColorStop(0, "#ffb347"); light.addColorStop(0.6, "#d0141f"); light.addColorStop(1, "#000");
  b.fillStyle = light; b.beginPath(); b.ellipse(cx, cy, 90, 90, 0, 0, 7); b.fill(); b.fillStyle = "#000"; b.beginPath(); b.ellipse(cx, cy, 9, 62, 0, 0, 7); b.fill();
  const emission = new T.CanvasTexture(glow); emission.colorSpace = T.SRGBColorSpace;
  return { color, emission };
}

/**
 * The piece of flesh that holds the eye from behind, and the tentacles it drags. aSway says how much each
 * point sways.
 */
function fleshGeometry() {
  const pieces: T.BufferGeometry[] = [];
  const mark = (g: T.BufferGeometry, f: (p: T.Vector3) => number, color: (p: T.Vector3, c: T.Color) => void) => {
    const pos = g.getAttribute("position"), t = new Float32Array(pos.count), colors = new Float32Array(pos.count * 3), p = new T.Vector3(), c = new T.Color();
    for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); t[i] = f(p); color(p, c); c.toArray(colors, i * 3); }
    g.setAttribute("aSway", new T.BufferAttribute(t, 1)); g.setAttribute("color", new T.BufferAttribute(colors, 3)); g.deleteAttribute("uv"); return g;
  };
  // The torn capsule of flesh, open to the front.
  const capsule = new T.SphereGeometry(0.235, 28, 14, 0, Math.PI * 2, Math.PI * 0.38, Math.PI * 0.62);
  const pc = capsule.getAttribute("position");
  for (let i = 0; i < pc.count; i++) {
    const x = pc.getX(i), y = pc.getY(i), z = pc.getZ(i), a = Math.atan2(x, z);
    const outlineWidth = Math.max(0, (y + 0.235 * Math.cos(Math.PI * 0.38) * -1) / 0.08);
    const k = 1 + Math.sin(a * 7) * 0.04 + Math.sin(a * 13 + 1) * 0.03 + (outlineWidth > 0 ? 0 : 0);
    pc.setXYZ(i, x * k, y - Math.max(0, Math.sin(a * 5)) * 0.03 * (y > 0.1 ? 1 : 0), z * k);
  }
  capsule.rotateX(Math.PI / 2); capsule.computeVertexNormals();
  pieces.push(mark(capsule, () => 0, (p, c) => { c.set("#4a0812").lerp(new T.Color("#b0182a"), Math.max(0, Math.sin(p.x * 60) * Math.sin(p.y * 50)) * 0.6); }));
  // Tentacles that come out of the back.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3, r = 0.11;
    const length = 0.32 + (i % 2) * 0.14;
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, -0.15),
      new T.Vector3(Math.cos(a) * r * 1.4, Math.sin(a) * r * 1.3, -0.15 - length * 0.35),
      new T.Vector3(Math.cos(a + 0.4) * r * 1.1, Math.sin(a + 0.4) * r, -0.15 - length * 0.7),
      new T.Vector3(Math.cos(a + 0.9) * r * 0.6, Math.sin(a + 0.9) * r * 0.6, -0.15 - length),
    ]);
    const sides = 7, segments = 14;
    const createTube = new T.TubeGeometry(curve, segments, 1, sides, false);
    const pt = createTube.getAttribute("position"), center = new T.Vector3(), p = new T.Vector3();
    for (let k = 0; k < pt.count; k++) {
      const t = Math.floor(k / (sides + 1)) / segments; curve.getPointAt(t, center);
      p.fromBufferAttribute(pt, k).sub(center).multiplyScalar(0.034 * (1 - t) ** 0.9 + 0.003).add(center); pt.setXYZ(k, p.x, p.y, p.z);
    }
    createTube.computeVertexNormals();
    pieces.push(mark(createTube, (p) => Math.min(1, Math.max(0, (-p.z - 0.15) / length)), (p, c) => { c.set("#5a0a16").lerp(new T.Color("#1a0306"), Math.min(1, (-p.z - 0.15) / length)); }));
  }
  return mergeGeometries(pieces);
}

export function createEyes(scene: T.Scene, environment: T.Texture | null, glow: Particles, smoke: Particles) {
  // The whirlwind puts dozens of eyes on screen at once.
  const MAX = 160;
  const { color, emission } = eyeTexture();
  const eyes = new T.InstancedMesh(new T.SphereGeometry(0.2, 36, 24), new T.MeshStandardMaterial({ map: color, emissiveMap: emission, emissive: "#ffffff", emissiveIntensity: 2.2, roughness: 0.18, metalness: 0, envMap: environment, envMapIntensity: 0.6 }), MAX);
  const geometry = fleshGeometry();
  const phase = new T.InstancedBufferAttribute(new Float32Array(MAX), 1); geometry.setAttribute("aPhase", phase);
  const clock = { value: 0 };
  const fleshMaterial = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, envMap: environment, envMapIntensity: 0.3, side: T.DoubleSide });
  fleshMaterial.onBeforeCompile = (s) => {
    s.uniforms["uTime"] = clock;
    s.vertexShader = "attribute float aSway; attribute float aPhase; uniform float uTime;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      float wave_ = uTime * 13. + aPhase * 6.283 - aSway * 6.;
      transformed.x += sin(wave_ + position.y * 20.) * aSway * .09;
      transformed.y += cos(wave_ * .9 + position.x * 20.) * aSway * .07;`);
  };
  fleshMaterial.customProgramCacheKey = () => "flesh-of-eye";
  const flesh = new T.InstancedMesh(geometry, fleshMaterial, MAX);
  for (const m of [eyes, flesh]) { m.frustumCulled = false; m.count = 0; m.castShadow = true; scene.add(m); }

  const seen = new Map<object, { x: number; z: number; smokeTimer: number; phase: number }>();
  const m4 = new T.Matrix4(), q = new T.Quaternion(), pos = new T.Vector3(), target = new T.Vector3(), size = new T.Vector3(), look = new T.Matrix4(), up = new T.Vector3(0, 1, 0);
  let t = 0;

  function burst({ x, z }: Point) {
    glow.release({ x, y: BULLET_HEIGHT, z, life: 0.14, size: [1.4, 0.7], color: ["#ffb060", "#ff1a2a"], alpha: [0.9, 0] });
    glow.release({ x, y: BULLET_HEIGHT, z, life: 0.35, size: [0.3, 1.6], color: ["#ff5a3a", "#6a0010"], alpha: [0.9, 0], shape: 2 });
    for (let i = 0; i < 12; i++) {
      const a = randomBetween(0, Math.PI * 2), v = randomBetween(1.2, 3.5);
      smoke.release({ x, y: BULLET_HEIGHT, z, vx: Math.cos(a) * v, vy: randomBetween(1, 3.5), vz: Math.sin(a) * v, gravity: -12, life: randomBetween(0.5, 0.9), size: [randomBetween(0.12, 0.2), 0.08], color: ["#7a0a18", "#2a0306"], alpha: [1, 0.6] });
    }
    for (let i = 0; i < 6; i++) smoke.release({ x: x + randomBetween(-0.2, 0.2), y: BULLET_HEIGHT + randomBetween(-0.1, 0.2), z: z + randomBetween(-0.2, 0.2), vy: randomBetween(0.3, 0.8), life: randomBetween(0.6, 1), size: [0.35, 0.9], color: ["#3a0810", "#0c0305"], alpha: [0.6, 0] });
    for (let i = 0; i < 8; i++) glow.release({ x, y: BULLET_HEIGHT, z, vx: randomBetween(-2, 2), vy: randomBetween(0.5, 3), vz: randomBetween(-2, 2), gravity: -4, life: randomBetween(0.4, 0.8), size: [0.12, 0.02], color: ["#ffb347", "#ff1a1a"], alpha: [1, 0], shape: 1 });
  }

  return (list: Shot[], hero: Point | null, dt: number, silent = false) => {
    t += dt; clock.value = t;
    const gone = new Set(seen.keys());
    let i = 0;
    for (const d of list) {
      if (i >= MAX) break;
      gone.delete(d.id);
      let s = seen.get(d.id);
      if (!s) { s = { x: d.x, z: d.z, smokeTimer: 0, phase: Math.random() }; seen.set(d.id, s); }
      s.x = d.x; s.z = d.z;
      const pulse = 1 + Math.sin(t * 9 + s.phase * 6) * 0.06;
      pos.set(d.x, BULLET_HEIGHT + Math.sin(t * 5 + s.phase * 6) * 0.05, d.z);
      // The flesh follows the flight; the eye stares at the hero, with a small tremble.
      m4.compose(pos, q.setFromUnitVectors(new T.Vector3(0, 0, 1), target.set(d.vx, 0, d.vz).normalize()), size.setScalar(pulse));
      flesh.setMatrixAt(i, m4); phase.setX(i, s.phase);
      target.set(hero ? hero.x : d.x + d.vx, 0.9, hero ? hero.z : d.z + d.vz);
      target.x += Math.sin(t * 31 + s.phase * 40) * 0.25; target.z += Math.cos(t * 27 + s.phase * 30) * 0.25;
      look.lookAt(target, pos, up);
      q.setFromRotationMatrix(look);
      m4.compose(pos, q, size.setScalar(pulse)); eyes.setMatrixAt(i, m4);
      i++;
      glow.showOnce({ x: d.x, y: pos.y, z: d.z, life: 1, size: [1.05 * pulse, 1], color: ["#ff1f2f", "#ff1f2f"], alpha: [0.32, 0.32] });
      s.smokeTimer -= dt;
      if (s.smokeTimer < 0) {
        s.smokeTimer = 0.07;
        smoke.release({ x: d.x + randomBetween(-0.06, 0.06), y: pos.y + randomBetween(-0.05, 0.05), z: d.z + randomBetween(-0.06, 0.06), vy: randomBetween(0.2, 0.6), life: randomBetween(0.5, 0.8), size: [0.22, 0.6], color: ["#4a0a12", "#0d0406"], alpha: [0.5, 0], spin: randomBetween(0, 6), spinSpeed: randomBetween(-1, 1) });
        if (Math.random() < 0.5) glow.release({ x: d.x + randomBetween(-0.15, 0.15), y: pos.y + randomBetween(-0.1, 0.1), z: d.z + randomBetween(-0.15, 0.15), vy: randomBetween(0.4, 1.2), life: randomBetween(0.3, 0.6), size: [0.1, 0.02], color: ["#ffb347", "#ff1a1a"], alpha: [1, 0], shape: 1 });
      }
    }
    for (const id of gone) { const s = seen.get(id); if (s && !silent) burst(s); seen.delete(id); }
    for (const m of [eyes, flesh]) { m.count = i; m.instanceMatrix.needsUpdate = true; }
    phase.needsUpdate = true;
  };
}
