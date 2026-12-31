import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { randomBetween, type Particles } from "../disparos/particles";

/*
 * The gem: what remains pure in a Storm monster when it dies. A faceted cyan crystal, with a lit core,
 * that jumps out of the body, floats spinning and, when the hero gets close, flies stretched to them and
 * bursts into sparks.
 */

export interface Gem { id: object; x: number; z: number; vx: number; vz: number }
interface Point { x: number; z: number }

const HEIGHT = 0.38;
/** How long the hop at birth lasts, in seconds. */
const HOP = 0.45;

/** Six-sided crystal and two small crystals stuck to the base. Color by height: light core, deep tips. */
function crystalGeometry() {
  const crystal = (height: number, width: number, spin: T.Euler, offset: T.Vector3) => {
    const profile = [[0, -height * 0.45], [width, -height * 0.08], [width * 0.86, height * 0.18], [0, height * 0.55]].map(([r, y]) => new T.Vector2(r, y));
    const g = new T.LatheGeometry(profile, 6);
    g.rotateX(spin.x); g.rotateZ(spin.z); g.translate(offset.x, offset.y, offset.z);
    return g;
  };
  const g = mergeGeometries([
    crystal(0.42, 0.1, new T.Euler(0, 0, 0), new T.Vector3(0, 0, 0)),
    crystal(0.2, 0.05, new T.Euler(0.2, 0, 0.75), new T.Vector3(0.08, -0.08, 0.02)),
    crystal(0.16, 0.04, new T.Euler(-0.3, 0, -0.9), new T.Vector3(-0.07, -0.1, -0.03)),
  ]);
  g.computeVertexNormals();
  const pos = g.getAttribute("position"), colors = new Float32Array(pos.count * 3), c = new T.Color(), p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    c.set("#0b4f9e").lerp(new T.Color("#8ff0ff"), Math.max(0, 1 - p.length() / 0.24) ** 1.3);
    c.toArray(colors, i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  return g;
}

export function createGemCrystals(scene: T.Scene, environment: T.Texture | null, glow: Particles) {
  const MAX = 400;
  const material = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.22, metalness: 0.1, envMap: environment, envMapIntensity: 1.0, emissive: "#1aa7d8", emissiveIntensity: 0.4 });
  // The core glows more on the faces turned to the camera; the edges darken, as in a thick crystal.
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float front_ = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
      totalEmissiveRadiance *= .15 + front_ * front_ * front_ * 1.3;`);
  };
  material.customProgramCacheKey = () => "gem";
  const mesh = new T.InstancedMesh(crystalGeometry(), material, MAX);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.count = 0;
  // The light it casts on the floor: a flat disc, which vanishes when the gem is pulled.
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 64;
  const g2 = canvas.getContext("2d");
  if (g2) { const r = g2.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.4, "rgba(255,255,255,.35)"); r.addColorStop(1, "rgba(255,255,255,0)"); g2.fillStyle = r; g2.fillRect(0, 0, 64, 64); }
  const disc = new T.PlaneGeometry(1, 1); disc.rotateX(-Math.PI / 2);
  const pool = new T.InstancedMesh(disc, new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), color: "#2a9fe0", transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }), MAX);
  pool.frustumCulled = false; pool.count = 0; pool.renderOrder = 1;
  scene.add(mesh, pool);

  interface GemState { x: number; z: number; age: number; phase: number; size: number; spin: number; pull: number; spark: number; dx: number; dz: number }
  const seen = new Map<object, GemState>();
  const m4 = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), pos = new T.Vector3(), scale = new T.Vector3(), up = new T.Vector3(0, 1, 0), heading = new T.Vector3();
  let t = 0;

  function collect({ x, z }: Point) {
    glow.release({ x, y: HEIGHT + 0.2, z, life: 0.12, size: [0.9, 0.4], color: ["#ffffff", "#7ff6ff"], alpha: [0.9, 0] });
    glow.release({ x, y: HEIGHT + 0.2, z, life: 0.3, size: [0.2, 1.0], color: ["#bffcff", "#3f8cff"], alpha: [0.9, 0], shape: 2 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + randomBetween(0, 1);
      glow.release({ x, y: HEIGHT + 0.2, z, vx: Math.cos(a) * 1.5, vy: randomBetween(1.5, 3), vz: Math.sin(a) * 1.5, life: randomBetween(0.3, 0.45), size: [0.22, 0.03], color: ["#ffffff", "#5ff2ff"], alpha: [1, 0], shape: 1, spinSpeed: randomBetween(-6, 6) });
    }
  }

  /** "silent": the gems that vanish now do not burst (the run restarted). */
  return (list: Gem[], dt: number, silent = false) => {
    t += dt;
    const gone = new Set(seen.keys());
    let i = 0;
    for (const g of list) {
      if (i >= MAX) break;
      gone.delete(g.id);
      let s = seen.get(g.id);
      if (!s) { s = { x: g.x, z: g.z, age: 0, phase: Math.random() * 6.28, size: randomBetween(0.85, 1.1), spin: randomBetween(0, 6.28), pull: 0, spark: randomBetween(0, 1.5), dx: 0, dz: 0 };
        // Several come from the same monster: each one falls slightly to one side, so they do not pile up.
        const a = randomBetween(0, 6.28), r = randomBetween(0.15, 0.45); s.dx = Math.cos(a) * r; s.dz = Math.sin(a) * r; seen.set(g.id, s); }
      s.age += dt;
      const fast = Math.hypot(g.vx, g.vz);
      s.pull += ((fast > 0.5 ? 1 : 0) - s.pull) * Math.min(1, dt * 14);
      s.spin += dt * (1.2 + s.pull * 14);

      // Born in a small hop, out of the body of the monster.
      const k = Math.min(1, s.age / HOP);
      const loose = (1 - s.pull) * (1 - (1 - k) ** 2);
      const x = g.x + s.dx * loose, z = g.z + s.dz * loose;
      s.x = x; s.z = z;
      const hop = Math.sin(k * Math.PI) * 0.9 * (1 - k * 0.3);
      const appear = k < 1 ? 1 - (1 - k) ** 3 : 1;
      const float = Math.sin(t * 2.6 + s.phase) * 0.07;
      pos.set(x, HEIGHT + float * (1 - s.pull) + hop + s.pull * 0.25, g.z);

      q.setFromAxisAngle(up, s.spin);
      if (s.pull > 0.01 && fast > 0.01) {
        // Pulled, it lies down towards the hero and stretches like a streak of light.
        q2.setFromUnitVectors(up, heading.set(g.vx, 0, g.vz).normalize());
        q.premultiply(new T.Quaternion().slerpQuaternions(new T.Quaternion(), q2, s.pull));
      } else {
        q.premultiply(q2.setFromAxisAngle(heading.set(1, 0, 0.4).normalize(), Math.sin(t * 1.7 + s.phase) * 0.18));
      }
      const size = s.size * appear * (1 + Math.sin(t * 5 + s.phase) * 0.04);
      scale.set(size * (1 - s.pull * 0.35), size * (1 + s.pull * 1.1), size * (1 - s.pull * 0.35));
      m4.compose(pos, q, scale); mesh.setMatrixAt(i, m4);

      // Glow around it, the light it casts on the floor and, now and then, a spark.
      glow.showOnce({ x, y: pos.y, z, life: 1, size: [0.75 * appear, 0], color: ["#2fc4ff", "#2fc4ff"], alpha: [0.32, 0] });
      const light = Math.max(0.001, 1.1 * appear * (1 - s.pull) * (1 - float));
      m4.compose(scale.set(x, 0.025, z), q.identity(), heading.set(light, 1, light)); pool.setMatrixAt(i, m4);
      i++;
      if (s.pull > 0.3) glow.release({ x, y: pos.y, z, life: 0.16, size: [0.3, 0.04], color: ["#bffcff", "#3f8cff"], alpha: [0.9, 0] });
      s.spark -= dt;
      if (s.spark < 0) {
        s.spark = randomBetween(0.8, 2.2);
        glow.release({ x: x + randomBetween(-0.1, 0.1), y: pos.y + randomBetween(0, 0.2), z: z + randomBetween(-0.1, 0.1), vy: 0.5, life: 0.5, size: [0.28, 0], color: ["#ffffff", "#7ff6ff"], alpha: [1, 0], shape: 1, spin: randomBetween(0, 3), spinSpeed: 3 });
      }
    }
    for (const id of gone) { const s = seen.get(id); if (s && !silent) collect(s); seen.delete(id); }
    for (const m of [mesh, pool]) { m.count = i; m.instanceMatrix.needsUpdate = true; }
  };
}
