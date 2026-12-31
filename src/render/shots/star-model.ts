import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** How the star looks for each Heavy Strike card: larger, with more blades and a darker core. */
export interface Level {
  tip: number; thickness: number;
  /** Diagonal blades, between the six tips: how many and how large. */
  blades: number; blade: number;
  core: string; edge: string; outline: string; outlineWidth: number;
  halo: string; cross: string; tail: [string, string]; burstColors: [string, string];
}
export const LEVELS: readonly Level[] = [
  { tip: 0.2, thickness: 0.075, blades: 0, blade: 0, core: "#ffffff", edge: "#38d8ff", outline: "#16306e", outlineWidth: 0.022, halo: "#3fd8ff", cross: "#e9fdff", tail: ["#7ff6ff", "#7a5cff"], burstColors: ["#c9fbff", "#7a5cff"] },
  { tip: 0.28, thickness: 0.075, blades: 0, blade: 0, core: "#ffffff", edge: "#4a6cff", outline: "#120f5c", outlineWidth: 0.026, halo: "#4a6cff", cross: "#dfe6ff", tail: ["#8fa6ff", "#5a2cff"], burstColors: ["#c4d0ff", "#5a2cff"] },
  { tip: 0.32, thickness: 0.08, blades: 4, blade: 0.24, core: "#f3d9ff", edge: "#8a2cff", outline: "#22064f", outlineWidth: 0.028, halo: "#7a2cff", cross: "#e6c9ff", tail: ["#b67aff", "#4a10c0"], burstColors: ["#e0c0ff", "#6a1cff"] },
  { tip: 0.38, thickness: 0.085, blades: 6, blade: 0.32, core: "#5a0a8a", edge: "#e04bff", outline: "#1a0030", outlineWidth: 0.032, halo: "#a01cff", cross: "#f0a8ff", tail: ["#d86aff", "#5a08a0"], burstColors: ["#f3b0ff", "#8a14e0"] },
  { tip: 0.46, thickness: 0.09, blades: 8, blade: 0.42, core: "#05000a", edge: "#2c0058", outline: "#ff4fe6", outlineWidth: 0.036, halo: "#4a0890", cross: "#ffc4fa", tail: ["#f07aff", "#3a0070"], burstColors: ["#ffd0fb", "#a01cff"] },
];

/** Crystal star that is readable from any angle; with the blades, it becomes a wheel of tips. */
export function starGeometry({ tip, thickness, blades, blade, core, edge }: Level) {
  const arms: T.BufferGeometry[] = [new T.Euler(0, 0, 0), new T.Euler(0, 0, Math.PI / 2), new T.Euler(Math.PI / 2, 0, 0)].map((spin) => {
    const g = new T.OctahedronGeometry(1, 0);
    g.scale(thickness, tip, thickness);
    g.rotateX(spin.x);
    g.rotateZ(spin.z);
    return g;
  });
  for (let k = 0; k < blades; k++) {
    // Each blade is bent to the side of the spin, like a saw tooth.
    const g = new T.ConeGeometry(thickness * 0.62, blade, 3).toNonIndexed();
    g.deleteAttribute("uv");
    g.translate(0, blade * 0.5, 0);
    g.rotateZ(-0.45);
    g.translate(0, tip * 0.22, 0);
    g.rotateZ(((k + 0.5) / blades) * Math.PI * 2);
    arms.push(g);
  }
  const g = mergeGeometries(arms.map((b) => {
    const s = b.index ? b.toNonIndexed() : b;
    s.deleteAttribute("uv");
    return s;
  }));
  const pos = g.getAttribute("position"), colors = new Float32Array(pos.count * 3), c = new T.Color(), v = new T.Vector3(), edgeColor = new T.Color(edge);
  for (let i = 0; i < pos.count; i++) {
    c.set(core).lerp(edgeColor, Math.min(1, v.fromBufferAttribute(pos, i).length() / tip) ** 1.5);
    c.toArray(colors, i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
export function outlineMaterial(color: string, thickness: number) {
  const m = new T.MeshBasicMaterial({ color, side: T.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normalize(position) * ${thickness.toFixed(3)};`);
  };
  m.customProgramCacheKey = () => `outline-star-${thickness}`;
  return m;
}
