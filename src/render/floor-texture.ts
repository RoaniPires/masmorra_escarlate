import { LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, type Texture, WebGLRenderTarget, type WebGLRenderer } from "three";

/*
 * The stone floor, drawn only once into a texture that repeats every FLOOR_TILE units. It comes out as two
 * sheets: "surface" (tone, joint shade, growth, Storm veins) and "relief" (stone slope in x and z,
 * roughness, height). Drawing it once is cheaper per frame, and the texture shrinks in the distance
 * without aliasing.
 */
export const FLOOR_TILE = 16;
const COMMON = `
varying vec2 vUv;
const float P = ${FLOOR_TILE}.;
float hash(vec2 p) { p = mod(p, 512.); vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/* Noise that tiles: "k" samples per unit. */
float noise(vec2 p, float k, float s) { p *= k; vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float m = P * k;
  #define H(o) hash(mod(i + o, m) + s)
  return mix(mix(H(vec2(0)), H(vec2(1,0)), f.x), mix(H(vec2(0,1)), H(vec2(1,1)), f.x), f.y); }
float fbm(vec2 p, float k, float s) { return noise(p, k, s) * .5 + noise(p, k * 2., s + 11.) * .27 + noise(p, k * 4., s + 23.) * .15 + noise(p, k * 8., s + 37.) * .08; }
/* Slab: each 2x2 block is a single stone, two or four. Returns the distance to the edge and two random values of its own. */
vec3 slab(vec2 p) {
  p += (vec2(fbm(p, 1., 3.), fbm(p, 1., 71.)) - .5) * .22;
  float row = floor(p.y / 2.); p.x += mod(row, 2.) * 1.;
  vec2 c = floor(p / 2.), f = p - c * 2.; vec2 cm = mod(c, P / 2.);
  float s = hash(cm + 5.), cx = .8 + .4 * hash(cm + 9.), cy = .8 + .4 * hash(cm + 19.);
  vec2 a = vec2(0.), b = vec2(2.);
  if (s > .22) { bool wide = hash(cm + 31.) > .5;
    if (wide || s > .7) { if (f.y < cy) b.y = cy; else a.y = cy; }
    if (!wide || s > .7) { if (a.y > 0. && s > .7) cx = 2. - cx; if (f.x < cx) b.x = cx; else a.x = cx; } }
  vec2 d = min(f - a, b - f);
  float r = .16; vec2 q = max(r - d, 0.);
  float edge = min(min(d.x, d.y), r - length(q) + max(0., min(d.x, d.y) - r));
  return vec3(edge, hash(cm * 7. + a * 13. + 2.), hash(cm * 3. + a * 29. + 8.));
}
float veins(vec2 p) {
  p += (vec2(fbm(p, 1., 101.), fbm(p, 1., 131.)) - .5) * 1.6;
  float a = abs(noise(p, .5, 151.) - .5), b = abs(noise(p, 1., 171.) - .5);
  return max(smoothstep(.034, .0, a), smoothstep(.04, .0, b) * .6);
}
float crack(vec2 p, float s) {
  float t = (p.x * 2. + p.y * (s > .8 ? 1. : -1.)) / 8. + (fbm(p, 1., 211.) - .5) * .3 + (noise(p, 4., 5.) - .5) * .05 + (noise(p, 8., 7.) - .5) * .02;
  float a = abs(fract(t) - .5); return smoothstep(.009, .001, a) * step(.6, s) * smoothstep(.25, .5, noise(p, 2., 9.)); }
float height(vec2 p) {
  vec3 l = slab(p); float wear = noise(p, 2., 41.);
  float rim = smoothstep(.015, .09 + .1 * wear, l.x - .03 * noise(p, 8., 61.));
  float h = rim * (.75 + .25 * l.y);
  h -= .2 * smoothstep(.62, .8, fbm(p, 2., 81.)) * rim;
  h += (noise(p, 8., 91.) - .5) * .07 + (noise(p, 16., 95.) - .5) * .05;
  h -= crack(p, l.z) * .4 * rim;
  h += veins(p) * .07;
  return h;
}`;
const VERTEX_SHADER = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";

export function bakeFloor(renderer: WebGLRenderer, resolution: number): { surface: Texture; relief: Texture } {
  const scene = new Scene(), camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1), geometry = new PlaneGeometry(2, 2);
  const sheet = (body: string) => {
    const target = new WebGLRenderTarget(resolution, resolution, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping });
    target.texture.anisotropy = 4;
    const quad = new Mesh(geometry, new ShaderMaterial({ vertexShader: VERTEX_SHADER, fragmentShader: COMMON + `void main() { vec2 p = vUv * P; ${body} }`, depthTest: false }));
    quad.frustumCulled = false;
    return { target, quad };
  };
  const surface = sheet(`vec3 l = slab(p); float r = crack(p, l.z);
    float tone = l.y * .5 + fbm(p, 2., 45.) * .5; tone *= .82 + .36 * noise(p, 16., 55.);
    float hollow = smoothstep(.0, .16, l.x) * (1. - .7 * r);
    float growth = smoothstep(.17, .02, l.x - .1 * noise(p, 4., 65.)) * smoothstep(.3, .7, fbm(p, 1., 75.));
    gl_FragColor = vec4(tone, hollow, growth, veins(p));`);
  const relief = sheet(`float e = P / ${resolution}. * 1.5; float h = height(p);
    vec2 g = vec2(height(p + vec2(e, 0.)) - height(p - vec2(e, 0.)), height(p + vec2(0., e)) - height(p - vec2(0., e))) / (2. * e) * .085;
    gl_FragColor = vec4(clamp(g * .5 + .5, 0., 1.), .5 + .5 * noise(p, 8., 85.), h);`);
  const bake = () => {
    for (const { target, quad } of [surface, relief]) {
      scene.add(quad);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      scene.remove(quad);
    }
    renderer.setRenderTarget(null);
  };
  bake();
  // A phone may take the GPU away while the game is in the background: on return, the floor is baked
  // again.
  renderer.domElement.addEventListener("webglcontextrestored", bake);
  return { surface: surface.target.texture, relief: relief.target.texture };
}
