import * as T from "three";

/*
 * Particles: small squares that always face the camera, all drawn at once. Shape 0 = round glow, 1 =
 * four-pointed star, 2 = ring.
 */

export interface Particle {
  x: number; y: number; z: number;
  vx?: number; vy?: number; vz?: number;
  gravity?: number;
  life: number;
  size: [number, number];
  color: [string, string];
  alpha: [number, number];
  shape?: number;
  spin?: number; spinSpeed?: number;
}
interface LiveParticle { p: Particle; t: number; c0: T.Color; c1: T.Color; spin: number }

export type Particles = ReturnType<typeof createParticles>;

/** Where the ones that fall stop, just above the floor. */
const FLOOR = 0.03;

const VERTEX = `
  attribute vec3 aCenter; attribute vec3 aSize; attribute vec4 aColor;
  varying vec2 vUv; varying vec4 vColor; varying float vShape;
  void main() {
    vUv = uv; vColor = aColor; vShape = aSize.z;
    vec4 mv = modelViewMatrix * vec4(aCenter, 1.);
    float c = cos(aSize.y), s = sin(aSize.y);
    mv.xy += mat2(c, s, -s, c) * position.xy * aSize.x;
    gl_Position = projectionMatrix * mv;
  }`;
const FRAGMENT = `
  varying vec2 vUv; varying vec4 vColor; varying float vShape;
  void main() {
    vec2 q = (vUv - .5) * 2.; float d = length(q), a;
    if (vShape < .5) a = pow(clamp(1. - d, 0., 1.), 1.6);
    else if (vShape < 1.5) {
      vec2 k = abs(q);
      a = clamp(1. - (sqrt(k.x) + sqrt(k.y)), 0., 1.) * 2.2 + exp(-d * d * 18.) * .8;
    } else a = exp(-pow((d - .78) / .09, 2.)) + exp(-pow((d - .78) / .3, 2.)) * .25;
    a *= vColor.a;
    if (a < .004) discard;
    gl_FragColor = vec4(vColor.rgb, min(a, 1.));
    #include <colorspace_fragment>
  }`;

/** Colors already converted. The effects use only a few, always the same: converting on each release would cost more. */
const known = new Map<string, T.Color>();
function colorOf(name: string): T.Color {
  let color = known.get(name);
  if (!color) {
    color = new T.Color(name);
    known.set(name, color);
  }
  return color;
}

/** A batch of particles: "additive" for glow, normal for smoke and blood. */
export function createParticles(scene: T.Scene, max: number, additive: boolean) {
  const base = new T.PlaneGeometry(1, 1);
  const g = new T.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute("position", base.getAttribute("position"));
  g.setAttribute("uv", base.getAttribute("uv"));
  const center = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage);
  const size = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage);
  const color = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage);
  g.setAttribute("aCenter", center);
  g.setAttribute("aSize", size);
  g.setAttribute("aColor", color);
  g.instanceCount = 0;
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
  });
  const mesh = new T.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = additive ? 3 : 2;
  scene.add(mesh);

  const live: LiveParticle[] = [];
  const momentary: LiveParticle[] = [];
  const tmp = new T.Color();

  function prepare(p: Particle): LiveParticle {
    return { p, t: 0, c0: colorOf(p.color[0]), c1: colorOf(p.color[1]), spin: p.spin ?? 0 };
  }
  function write(i: number, v: LiveParticle, k: number) {
    const { p } = v;
    center.setXYZ(i, p.x, p.y, p.z);
    size.setXYZ(i, p.size[0] + (p.size[1] - p.size[0]) * k, v.spin, p.shape ?? 0);
    tmp.copy(v.c0).lerp(v.c1, k);
    color.setXYZW(i, tmp.r, tmp.g, tmp.b, p.alpha[0] + (p.alpha[1] - p.alpha[0]) * k);
  }
  /** Advances one particle. Returns false when its life is over. */
  function advance(v: LiveParticle, dt: number): boolean {
    const { p } = v;
    v.t += dt;
    if (v.t >= p.life) return false;
    p.vy = (p.vy ?? 0) + (p.gravity ?? 0) * dt;
    p.x += (p.vx ?? 0) * dt;
    p.y += p.vy * dt;
    p.z += (p.vz ?? 0) * dt;
    if (p.gravity && p.y < FLOOR) {
      p.y = FLOOR;
      p.vx = (p.vx ?? 0) * 0.5;
      p.vz = (p.vz ?? 0) * 0.5;
      p.vy = 0;
    }
    v.spin += (p.spinSpeed ?? 0) * dt;
    return true;
  }
  return {
    release(p: Particle) { if (live.length < max) live.push(prepare(p)); },
    /** A particle that only lasts for this frame (a glow that follows something). */
    showOnce(p: Particle) { momentary.push(prepare(p)); },
    draw(dt: number) {
      for (let i = live.length - 1; i >= 0; i--) {
        const v = live[i];
        if (!v || advance(v, dt)) continue;
        // Removes by swapping with the last one of the list, without shifting the others.
        const last = live.pop();
        if (last && last !== v) live[i] = last;
      }
      let n = 0;
      for (const v of live) { if (n >= max) break; write(n++, v, v.t / v.p.life); }
      for (const v of momentary) { if (n >= max) break; write(n++, v, 0); }
      momentary.length = 0;
      g.instanceCount = n;
      center.needsUpdate = size.needsUpdate = color.needsUpdate = true;
    },
  };
}

/** What the shots receive every frame. */
export interface Shot {
  id: object; x: number; z: number; vx: number; vz: number;
  /** How many Heavy Strike cards the shot carries, up to STRENGTH_LEVELS: changes its color and shape. */
  strength: number;
}
/** After this level the damage keeps rising, but the drawing of the shot stops changing. */
export const STRENGTH_LEVELS = 4;
/** With many shots in the air, each one gives off less glow, so they do not hide each other. */
export const dimming = (count: number) => Math.min(1, Math.max(0.35, 6 / Math.max(1, count)));
export interface Point { x: number; z: number }
export const randomBetween = (a: number, b: number) => a + Math.random() * (b - a);
