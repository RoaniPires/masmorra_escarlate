/* Shader functions used by more than one drawing. */

/** "hash" gives a random value for each point in space; "noise", a value that changes without jumps. */
export const NOISE = `
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;

/** The same two, on a plane. */
export const FLAT_NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
`;

/** Tilts the normal as if the surface had the given height at each pixel. "view" is the point seen by the camera. */
export const BUMP_NORMAL = `
vec3 bumpNormal(vec3 normal, vec3 view, float height) {
  vec3 sx = dFdx(view), sy = dFdy(view), row1 = cross(sy, normal), row2 = cross(normal, sx);
  float det = dot(sx, row1);
  return normalize(abs(det) * normal - sign(det) * (dFdx(height) * row1 + dFdy(height) * row2));
}
`;

/**
 * "turn" rotates a pair of coordinates around a pivot, along with the same pair of the normal; "pulse" rises
 * from a to b and falls from c to d.
 */
export const MOTION = `
void turn(inout vec2 a, inout vec2 b, vec2 pivot, float g) { mat2 m = mat2(cos(g), sin(g), -sin(g), cos(g)); a = m * (a - pivot) + pivot; b = m * b; }
float pulse(float x, float a, float b, float c, float d) { return smoothstep(a, b, x) - smoothstep(c, d, x); }
`;
