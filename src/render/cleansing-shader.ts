import type { IUniform, Vector3 } from "three";

/**
 * The values that change the scenery: time, how clean it is (before and after the wave) and the wave (x, z
 * and radius).
 */
export type Cleansing = {
  uTime: { value: number };
  uFrom: { value: number };
  uTo: { value: number };
  uWave: { value: Vector3 };
};

/** Shader side of Cleansing: "cleanAt" says how clean a spot of the arena already is, from 0 to 1. */
export const CLEANSING_GLSL = `
uniform float uTime, uFrom, uTo; uniform vec3 uWave;
float cleanAt(vec2 xz) { return mix(uFrom, uTo, 1. - smoothstep(uWave.z - 1.5, uWave.z, length(xz - uWave.xy))); }
`;

/** Smooth random values over a plane. */
export const NOISE_GLSL = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
`;

/** Shares the uniforms with a shader: whoever changes the value changes it everywhere. */
export function bindUniforms(shader: { uniforms: Record<string, IUniform> }, uniforms: Record<string, IUniform>): void {
  for (const [name, uniform] of Object.entries(uniforms)) shader.uniforms[name] = uniform;
}
