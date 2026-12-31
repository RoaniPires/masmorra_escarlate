import * as T from "three";
import { createFleshMaterial, eyeTexture, fleshGeometry } from "./eye-model";
import { type Shot, type Particles, type Point } from "./particles";
import { createTracker } from "../tracker";
import { randomBetween } from "../math";

/*
 * The Torn Eye: the bullet of the Guardian. An eye of the boss itself, in a piece of flesh with tentacles,
 * that stares at the hero while it flies, leaving smoke and embers.
 */

const BULLET_HEIGHT = 0.8;

/** The whirlwind puts dozens of eyes on screen at once. */
const MAX = 160;
const FORWARD = new T.Vector3(0, 0, 1);

interface Bullet { x: number; z: number; smokeTimer: number; phase: number }

export function createEyes(scene: T.Scene, environment: T.Texture | null, glow: Particles, smoke: Particles) {
  const { color, emission } = eyeTexture();
  const eyes = new T.InstancedMesh(new T.SphereGeometry(0.2, 36, 24), new T.MeshStandardMaterial({ map: color, emissiveMap: emission, emissive: "#ffffff", emissiveIntensity: 2.2, roughness: 0.18, metalness: 0, envMap: environment, envMapIntensity: 0.6 }), MAX);
  const geometry = fleshGeometry();
  const phase = new T.InstancedBufferAttribute(new Float32Array(MAX), 1);
  geometry.setAttribute("aPhase", phase);
  const clock = { value: 0 };
  const fleshMaterial = createFleshMaterial(environment, clock);
  const flesh = new T.InstancedMesh(geometry, fleshMaterial, MAX);
  for (const m of [eyes, flesh]) {
    m.frustumCulled = false;
    m.count = 0;
    m.castShadow = true;
    scene.add(m);
  }

  const bullets = createTracker<Bullet>();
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

  /** The red glow around the bullet and the smoke and embers it leaves behind. */
  function leaveSmoke(s: Bullet, y: number, pulse: number, dt: number): void {
    const { x, z } = s;
    glow.showOnce({ x, y, z, life: 1, size: [1.05 * pulse, 1], color: ["#ff1f2f", "#ff1f2f"], alpha: [0.32, 0.32] });
    s.smokeTimer -= dt;
    if (s.smokeTimer < 0) {
      s.smokeTimer = 0.07;
      smoke.release({ x: x + randomBetween(-0.06, 0.06), y: y + randomBetween(-0.05, 0.05), z: z + randomBetween(-0.06, 0.06), vy: randomBetween(0.2, 0.6), life: randomBetween(0.5, 0.8), size: [0.22, 0.6], color: ["#4a0a12", "#0d0406"], alpha: [0.5, 0], spin: randomBetween(0, 6), spinSpeed: randomBetween(-1, 1) });
      if (Math.random() < 0.5) glow.release({ x: x + randomBetween(-0.15, 0.15), y: y + randomBetween(-0.1, 0.1), z: z + randomBetween(-0.15, 0.15), vy: randomBetween(0.4, 1.2), life: randomBetween(0.3, 0.6), size: [0.1, 0.02], color: ["#ffb347", "#ff1a1a"], alpha: [1, 0], shape: 1 });
    }
  }

  return (list: Shot[], hero: Point | null, dt: number, silent = false) => {
    t += dt;
    clock.value = t;
    let i = 0;
    for (const d of list) {
      if (i >= MAX) break;
      const s = bullets.follow(d.id, () => ({ x: d.x, z: d.z, smokeTimer: 0, phase: Math.random() }));
      s.x = d.x;
      s.z = d.z;
      const pulse = 1 + Math.sin(t * 9 + s.phase * 6) * 0.06;
      pos.set(d.x, BULLET_HEIGHT + Math.sin(t * 5 + s.phase * 6) * 0.05, d.z);
      // The flesh follows the flight; the eye stares at the hero, with a small tremble.
      m4.compose(pos, q.setFromUnitVectors(FORWARD, target.set(d.vx, 0, d.vz).normalize()), size.setScalar(pulse));
      flesh.setMatrixAt(i, m4);
      phase.setX(i, s.phase);
      target.set(hero ? hero.x : d.x + d.vx, 0.9, hero ? hero.z : d.z + d.vz);
      target.x += Math.sin(t * 31 + s.phase * 40) * 0.25;
      target.z += Math.cos(t * 27 + s.phase * 30) * 0.25;
      look.lookAt(target, pos, up);
      q.setFromRotationMatrix(look);
      m4.compose(pos, q, size.setScalar(pulse));
      eyes.setMatrixAt(i, m4);
      i++;
      leaveSmoke(s, pos.y, pulse, dt);
    }
    bullets.endFrame((s) => { if (!silent) burst(s); });
    for (const m of [eyes, flesh]) { m.count = i; m.instanceMatrix.needsUpdate = true; }
    phase.needsUpdate = true;
  };
}
