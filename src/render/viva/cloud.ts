import * as T from "three";

/*
 * The cloud of the Storm that the jellyfish releases: puffs of scarlet smoke, low and thin, that roll
 * slowly around it. The puffs gather more at the edge, which shows how far the poison reaches. From time
 * to time it bursts and spreads again. Thin lightning crackles inside.
 */

const PUFF_COUNT = 28;

const VERTEX_SHADER = `
attribute vec2 aPuff; varying vec2 vUv; varying vec2 vPuff;
void main() {
  vUv = uv; vPuff = aPuff;
  vec4 c = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
  c.xy += position.xy * length(instanceMatrix[0].xyz);
  gl_Position = projectionMatrix * c;
}`;

const FRAGMENT_SHADER = `
uniform float uTime; varying vec2 vUv; varying vec2 vPuff;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 1.7; a *= .5; } return s; }
void main() {
  vec2 p = vUv * 2. - 1.; float seed = vPuff.y * 37.;
  // A puff of smoke: round inside, with a cauliflower edge that moves slowly.
  float d = fbm(p * 2.2 + seed + vec2(uTime * .12, -uTime * .08));
  float r = length(p) + (d - .5) * .7;
  float puff = 1. - smoothstep(.35, 1., r);
  if (puff <= .01) discard;
  // Lighter above (light from the sky) and dark below.
  vec3 color = mix(vec3(.16, .01, .04), vec3(.55, .07, .12), clamp(.5 + p.y * .6 + (d - .5), 0., 1.));
  gl_FragColor = vec4(color, puff * vPuff.x);
}`;

interface Puff { a: number; r: number; y: number; size: number; phase: number; spin: number }
interface Cloud { puffs: Puff[]; bolts: T.LineSegments; age: number; nextBurst: number; nextCrackle: number }

const randomBetween = (a: number, b: number) => a + Math.random() * (b - a);

export function createClouds(scene: T.Scene, count: number, clock: { value: number }) {
  const total = count * PUFF_COUNT, data = new T.InstancedBufferAttribute(new Float32Array(total * 2), 2);
  const g = new T.PlaneGeometry(1, 1); g.setAttribute("aPuff", data);
  const mesh = new T.InstancedMesh(g, new T.ShaderMaterial({ vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER, transparent: true, depthWrite: false, uniforms: { uTime: clock } }), total);
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.count = 0; scene.add(mesh);

  const clouds: Cloud[] = [];
  for (let i = 0; i < count; i++) {
    // More puffs near the edge, so that the reach is readable.
    const puffs = Array.from({ length: PUFF_COUNT }, (_item, k) => ({
      a: randomBetween(0, 6.28), r: k < 16 ? randomBetween(0.75, 0.92) : randomBetween(0.15, 0.65), y: randomBetween(0.15, 0.4),
      size: randomBetween(0.75, 1.05), phase: randomBetween(0, 6.28), spin: randomBetween(0.05, 0.15) * (Math.random() < 0.5 ? -1 : 1),
    }));
    const boltGeometry = new T.BufferGeometry(); boltGeometry.setAttribute("position", new T.BufferAttribute(new Float32Array(2 * 5 * 2 * 3), 3));
    const bolts = new T.LineSegments(boltGeometry, new T.LineBasicMaterial({ color: "#ff4a5a", transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    bolts.visible = false; bolts.renderOrder = 3; scene.add(bolts);
    clouds.push({ puffs, bolts, age: 1, nextBurst: randomBetween(0, 1.5), nextCrackle: 0 });
  }

  /** Short, thin lightning inside the smoke. */
  function strike(n: Cloud, range: number) {
    const pos = n.bolts.geometry.getAttribute("position") as T.BufferAttribute;
    let k = 0;
    for (let b = 0; b < 2; b++) {
      const visible = Math.random() < 0.6;
      let a = randomBetween(0, 6.28), r = randomBetween(0.2, 0.8) * range, y = randomBetween(0.15, 0.45);
      let x = Math.cos(a) * r, z = Math.sin(a) * r;
      for (let s = 0; s < 5; s++) {
        a += randomBetween(-0.35, 0.35) / Math.max(0.3, r); r = Math.min(range * 0.9, Math.max(0.1, r + randomBetween(-0.1, 0.1)));
        const nextX = Math.cos(a) * r, nextZ = Math.sin(a) * r, nextY = Math.max(0.05, y + randomBetween(-0.07, 0.07));
        pos.setXYZ(k++, visible ? x : 0, visible ? y : -9, visible ? z : 0); pos.setXYZ(k++, visible ? nextX : 0, visible ? nextY : -9, visible ? nextZ : 0);
        x = nextX; z = nextZ; y = nextY;
      }
    }
    pos.needsUpdate = true; n.bolts.geometry.computeBoundingSphere();
  }

  const matrix = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), s = new T.Vector3();
  let used = 0;
  return {
    begin() { used = 0; },
    /** Draws cloud i around the jellyfish; a `strength` of 0 turns it off. Returns true on the frame it bursts. */
    draw(i: number, x: number, z: number, range: number, strength: number, dt: number) {
      const n = clouds[i]; if (!n) return false;
      n.age = Math.min(1, n.age + dt / 4.2); n.nextBurst -= dt;
      let burst = false;
      if (n.nextBurst <= 0) { n.age = 0; n.nextBurst = 4.2; burst = true; }
      const t = clock.value, spread = 0.35 + 0.65 * Math.min(1, n.age / 0.15) ** 0.5;
      // Denser right after the burst; then thin, without vanishing.
      const density = 0.3 + 0.18 * (1 - Math.min(1, n.age / 0.5));
      for (const puff of n.puffs) {
        puff.a += puff.spin * dt;
        const r = puff.r * range * spread;
        v.set(x + Math.cos(puff.a) * r, puff.y * (0.6 + 0.4 * range / 2.2) + 0.04 * Math.sin(t * 0.8 + puff.phase), z + Math.sin(puff.a) * r);
        s.setScalar(puff.size * range * 0.62 * (0.9 + 0.1 * Math.sin(t * 0.6 + puff.phase)) * (0.5 + 0.5 * spread));
        mesh.setMatrixAt(used, matrix.compose(v, q, s));
        data.setXY(used, density * strength, puff.phase / 6.28);
        used++;
      }
      n.nextCrackle -= dt;
      if (n.nextCrackle <= 0) { n.nextCrackle = randomBetween(0.07, 0.18); strike(n, range); n.bolts.visible = strength > 0.3 && Math.random() < (n.age < 0.25 ? 0.8 : 0.2); }
      (n.bolts.material as T.LineBasicMaterial).opacity = 0.45 * strength * randomBetween(0.5, 1);
      n.bolts.position.set(x, 0, z);
      return burst;
    },
    finish() { mesh.count = used; mesh.instanceMatrix.needsUpdate = true; data.needsUpdate = true; },
    hide(i: number) { const n = clouds[i]; if (n) n.bolts.visible = false; },
  };
}
