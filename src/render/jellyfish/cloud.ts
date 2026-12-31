import * as T from "three";
import { FLAT_NOISE } from "../glsl";
import { randomBetween } from "../math";
import { createLightning } from "./lightning";

/*
 * The cloud of the Storm that the jellyfish releases: puffs of scarlet smoke, low and thin, that roll
 * slowly around it. The puffs gather more at the edge, which shows how far the poison reaches. From time
 * to time it bursts and spreads again. Thin lightning crackles inside.
 */

const PUFF_COUNT = 28;
/** Seconds from one burst to the next. */
const BURST_INTERVAL = 4.2;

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
${FLAT_NOISE}float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 1.7; a *= .5; } return s; }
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

interface Puff { angle: number; radius: number; y: number; size: number; phase: number; spin: number }
interface Cloud { puffs: Puff[]; lightning: ReturnType<typeof createLightning>; age: number; nextBurst: number }

function createPuff(k: number): Puff {
  return {
    angle: randomBetween(0, 6.28),
    // More puffs near the edge, so that the reach is readable.
    radius: k < 16 ? randomBetween(0.75, 0.92) : randomBetween(0.15, 0.65),
    y: randomBetween(0.15, 0.4),
    size: randomBetween(0.75, 1.05),
    phase: randomBetween(0, 6.28),
    spin: randomBetween(0.05, 0.15) * (Math.random() < 0.5 ? -1 : 1),
  };
}

export function createClouds(scene: T.Scene, count: number, clock: { value: number }) {
  const total = count * PUFF_COUNT, data = new T.InstancedBufferAttribute(new Float32Array(total * 2), 2);
  const g = new T.PlaneGeometry(1, 1);
  g.setAttribute("aPuff", data);
  const material = new T.ShaderMaterial({ vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER, transparent: true, depthWrite: false, uniforms: { uTime: clock } });
  const mesh = new T.InstancedMesh(g, material, total);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.count = 0;
  scene.add(mesh);
  const clouds = Array.from({ length: count }, (): Cloud => ({
    puffs: Array.from({ length: PUFF_COUNT }, (_, k) => createPuff(k)),
    lightning: createLightning(scene),
    age: 1,
    nextBurst: randomBetween(0, 1.5),
  }));

  const matrix = new T.Matrix4(), rotation = new T.Quaternion(), spot = new T.Vector3(), scale = new T.Vector3();
  function drawPuff(index: number, puff: Puff, x: number, z: number, range: number, spread: number, alpha: number) {
    const t = clock.value, r = puff.radius * range * spread;
    spot.set(x + Math.cos(puff.angle) * r, puff.y * (0.6 + (0.4 * range) / 2.2) + 0.04 * Math.sin(t * 0.8 + puff.phase), z + Math.sin(puff.angle) * r);
    scale.setScalar(puff.size * range * 0.62 * (0.9 + 0.1 * Math.sin(t * 0.6 + puff.phase)) * (0.5 + 0.5 * spread));
    mesh.setMatrixAt(index, matrix.compose(spot, rotation, scale));
    data.setXY(index, alpha, puff.phase / 6.28);
  }

  return {
    /** Draws cloud i around the jellyfish; a "strength" of 0 turns it off. Returns true on the frame it bursts. */
    draw(i: number, x: number, z: number, range: number, strength: number, dt: number): boolean {
      const cloud = clouds[i];
      if (!cloud) return false;
      cloud.age = Math.min(1, cloud.age + dt / BURST_INTERVAL);
      cloud.nextBurst -= dt;
      const bursts = cloud.nextBurst <= 0;
      if (bursts) {
        cloud.age = 0;
        cloud.nextBurst = BURST_INTERVAL;
      }
      const spread = 0.35 + 0.65 * Math.min(1, cloud.age / 0.15) ** 0.5;
      // Denser right after the burst; then thin, without vanishing.
      const density = 0.3 + 0.18 * (1 - Math.min(1, cloud.age / 0.5));
      cloud.puffs.forEach((puff, k) => {
        puff.angle += puff.spin * dt;
        drawPuff(i * PUFF_COUNT + k, puff, x, z, range, spread, density * strength);
      });
      cloud.lightning.update(x, z, range, strength, cloud.age < 0.25, dt);
      return bursts;
    },
    /** Ends the frame, in which only the first clouds were drawn. */
    finish(drawn: number): void {
      for (const { lightning } of clouds.slice(drawn)) lightning.hide();
      mesh.count = drawn * PUFF_COUNT;
      if (drawn === 0) return;
      mesh.instanceMatrix.needsUpdate = true;
      data.needsUpdate = true;
    },
  };
}
