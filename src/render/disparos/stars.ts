import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { dimming, randomBetween, type Shot, type Particles } from "./particles";

/*
 * The Arcane Star: the shot of the arcanist. A small crystal star that spins, with a comet tail and
 * sparks. Dark outline and clean colors.
 */

const SHOT_HEIGHT = 0.85;

/** How the star looks for each Heavy Strike card: larger, with more blades and a darker core. */
interface Level {
  tip: number; thickness: number;
  /** Diagonal blades, between the six tips: how many and how large. */
  blades: number; blade: number;
  core: string; edge: string; outline: string; outlineWidth: number;
  halo: string; cross: string; tail: [string, string]; burstColors: [string, string];
}
const LEVELS: readonly Level[] = [
  { tip: 0.2, thickness: 0.075, blades: 0, blade: 0, core: "#ffffff", edge: "#38d8ff", outline: "#16306e", outlineWidth: 0.022, halo: "#3fd8ff", cross: "#e9fdff", tail: ["#7ff6ff", "#7a5cff"], burstColors: ["#c9fbff", "#7a5cff"] },
  { tip: 0.28, thickness: 0.075, blades: 0, blade: 0, core: "#ffffff", edge: "#4a6cff", outline: "#120f5c", outlineWidth: 0.026, halo: "#4a6cff", cross: "#dfe6ff", tail: ["#8fa6ff", "#5a2cff"], burstColors: ["#c4d0ff", "#5a2cff"] },
  { tip: 0.32, thickness: 0.08, blades: 4, blade: 0.24, core: "#f3d9ff", edge: "#8a2cff", outline: "#22064f", outlineWidth: 0.028, halo: "#7a2cff", cross: "#e6c9ff", tail: ["#b67aff", "#4a10c0"], burstColors: ["#e0c0ff", "#6a1cff"] },
  { tip: 0.38, thickness: 0.085, blades: 6, blade: 0.32, core: "#5a0a8a", edge: "#e04bff", outline: "#1a0030", outlineWidth: 0.032, halo: "#a01cff", cross: "#f0a8ff", tail: ["#d86aff", "#5a08a0"], burstColors: ["#f3b0ff", "#8a14e0"] },
  { tip: 0.46, thickness: 0.09, blades: 8, blade: 0.42, core: "#05000a", edge: "#2c0058", outline: "#ff4fe6", outlineWidth: 0.036, halo: "#4a0890", cross: "#ffc4fa", tail: ["#f07aff", "#3a0070"], burstColors: ["#ffd0fb", "#a01cff"] },
];
const PLAIN_STAR = LEVELS[0] as Level;

/** Crystal star that is readable from any angle; with the blades, it becomes a wheel of tips. */
function starGeometry({ tip, thickness, blades, blade, core, edge }: Level) {
  const arms: T.BufferGeometry[] = [new T.Euler(0, 0, 0), new T.Euler(0, 0, Math.PI / 2), new T.Euler(Math.PI / 2, 0, 0)].map((spin) => {
    const g = new T.OctahedronGeometry(1, 0); g.scale(thickness, tip, thickness); g.rotateX(spin.x); g.rotateZ(spin.z); return g;
  });
  for (let k = 0; k < blades; k++) {
    // Each blade is bent to the side of the spin, like a saw tooth.
    const g = new T.ConeGeometry(thickness * 0.62, blade, 3).toNonIndexed();
    g.deleteAttribute("uv"); g.translate(0, blade * 0.5, 0); g.rotateZ(-0.45); g.translate(0, tip * 0.22, 0);
    g.rotateZ(((k + 0.5) / blades) * Math.PI * 2);
    arms.push(g);
  }
  const g = mergeGeometries(arms.map((b) => { const s = b.index ? b.toNonIndexed() : b; s.deleteAttribute("uv"); return s; }));
  const pos = g.getAttribute("position"), colors = new Float32Array(pos.count * 3), c = new T.Color(), v = new T.Vector3(), outlineWidth = new T.Color(edge);
  for (let i = 0; i < pos.count; i++) { c.set(core).lerp(outlineWidth, Math.min(1, v.fromBufferAttribute(pos, i).length() / tip) ** 1.5); c.toArray(colors, i * 3); }
  g.setAttribute("color", new T.BufferAttribute(colors, 3)); g.computeVertexNormals();
  return g;
}
function outlineMaterial(color: string, thickness: number) {
  const m = new T.MeshBasicMaterial({ color, side: T.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normalize(position) * ${thickness.toFixed(3)};`); };
  m.customProgramCacheKey = () => `outline-star-${thickness}`;
  return m;
}

interface SeenStar { spin: number; spark: number; x: number; z: number; level: Level }

export function createStars(scene: T.Scene, glow: Particles) {
  const MAX = 128;
  const batches = LEVELS.map((level) => {
    const geometry = starGeometry(level);
    const core = new T.InstancedMesh(geometry, new T.MeshBasicMaterial({ vertexColors: true }), MAX);
    const outline = new T.InstancedMesh(geometry, outlineMaterial(level.outline, level.outlineWidth), MAX);
    for (const m of [outline, core]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
    return { level, core, outline, used: 0 };
  });

  const seen = new Map<object, SeenStar>();
  const m4 = new T.Matrix4(), q = new T.Quaternion(), one = new T.Vector3(1, 1, 1), pos = new T.Vector3(), spin = new T.Euler();
  let t = 0;

  function burst({ x, z, level }: SeenStar, dim: number) {
    const growth = level.tip / PLAIN_STAR.tip, scale = 1 + (growth - 1) * 0.45;
    glow.release({ x, y: SHOT_HEIGHT, z, life: 0.12, size: [1.3 * scale, 0.6], color: ["#ffffff", level.tail[0]], alpha: [0.9 * dim, 0] });
    glow.release({ x, y: SHOT_HEIGHT, z, life: 0.3, size: [0.3, 1.5 * scale], color: level.burstColors, alpha: [dim, 0], shape: 2 });
    const splinters = Math.round(7 * dim);
    for (let i = 0; i < splinters; i++) {
      const a = (i / splinters) * Math.PI * 2 + randomBetween(0, 0.6), v = randomBetween(2.5, 4.5) * scale;
      glow.release({ x, y: SHOT_HEIGHT, z, vx: Math.cos(a) * v, vy: randomBetween(0.5, 2.5), vz: Math.sin(a) * v, gravity: -6, life: randomBetween(0.3, 0.5), size: [0.32 * scale, 0.05], color: ["#ffffff", level.tail[0]], alpha: [1, 0], shape: 1, spin: randomBetween(0, 3), spinSpeed: randomBetween(-8, 8) });
    }
  }

  return (list: Shot[], dt: number, silent = false) => {
    t += dt;
    const gone = new Set(seen.keys());
    const dim = dimming(list.length);
    for (const batch of batches) batch.used = 0;
    for (const d of list) {
      const batch = batches[d.strength];
      if (!batch || batch.used >= MAX) continue;
      const { level } = batch;
      gone.delete(d.id);
      let s = seen.get(d.id);
      if (!s) { s = { spin: randomBetween(0, 6), spark: 0, x: d.x, z: d.z, level }; seen.set(d.id, s); }
      s.spin += dt * 14; s.x = d.x; s.z = d.z;
      const y = SHOT_HEIGHT + Math.sin(t * 20 + s.spin) * 0.03;
      // The plain star rolls in the air; with blades, it spins flat to the camera, like a saw.
      if (level.blades === 0) spin.set(s.spin * 0.7, s.spin, s.spin * 0.4);
      else spin.set(-0.95, 0, s.spin * 1.3);
      m4.compose(pos.set(d.x, y, d.z), q.setFromEuler(spin), one);
      batch.outline.setMatrixAt(batch.used, m4); batch.core.setMatrixAt(batch.used, m4);
      batch.used++;
      const scale = level.tip / PLAIN_STAR.tip;
      // Halo and the cross-shaped glow that follow the star.
      glow.showOnce({ x: d.x, y, z: d.z, life: 1, size: [0.8 * scale, 0.8], color: [level.halo, level.halo], alpha: [0.4 * dim, 0.4] });
      if (level.blades === 0) glow.showOnce({ x: d.x, y: y + 0.01, z: d.z, life: 1, size: [0.6 * scale, 0.6], color: [level.cross, level.cross], alpha: [0.45 * dim, 0.45], shape: 1, spin: t * 3 });
      // The comet tail: one glow per frame, which shrinks and darkens.
      glow.release({ x: d.x, y, z: d.z, life: 0.24 * (0.5 + dim * 0.5), size: [0.42 * (0.6 + scale * 0.4), 0.05], color: level.tail, alpha: [0.95 * dim, 0] });
      s.spark -= dt;
      if (s.spark < 0) {
        s.spark = 0.035 / dim ** 2;
        glow.release({ x: d.x + randomBetween(-0.1, 0.1), y: y + randomBetween(-0.1, 0.1), z: d.z + randomBetween(-0.1, 0.1), vx: randomBetween(-0.8, 0.8), vy: randomBetween(-0.3, 0.9), vz: randomBetween(-0.8, 0.8), life: randomBetween(0.3, 0.5), size: [0.2, 0.02], color: ["#ffffff", level.tail[1]], alpha: [1, 0], shape: 1, spinSpeed: randomBetween(-5, 5) });
      }
    }
    for (const id of gone) { const s = seen.get(id); if (s && !silent) burst(s, dim); seen.delete(id); }
    for (const { core, outline, used } of batches) for (const m of [outline, core]) { m.count = used; m.instanceMatrix.needsUpdate = true; }
  };
}
