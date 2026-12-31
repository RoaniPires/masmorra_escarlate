import {
  CanvasTexture, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial,
  type Scene,
} from "three";
import { GLACIAL_PULSE } from "../calculo/glacial-pulse";
import type { ReadonlyWorld } from "../mundo/world";
import type { Particles } from "./disparos/particles";
import { hasBlizzard } from "./ice-shader";

const randomBetween = (a: number, b: number): number => a + Math.random() * (b - a);

const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= .5; } return s; }`;

/** How many puffs make the cloud and how many flakes fly at once. */
const PUFF_COUNT = 190;
const FLAKE_COUNT = 900;

interface Puff { a: number; r: number; y: number; w: number; size: number; alpha: number; spin: number; spinSpeed: number; lift: number }
interface Flake { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; life: number; age: number; size: number; spin: number; spinSpeed: number }
interface FlakeSpawn { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; gravity?: number; life: number; size: number }

/** One square for each instance, with its own attributes. */
function instanced(n: number, attributes: Record<string, InstancedBufferAttribute>): InstancedBufferGeometry {
  const square = new PlaneGeometry(1, 1);
  const g = new InstancedBufferGeometry();
  g.index = square.index;
  g.setAttribute("position", square.getAttribute("position"));
  g.setAttribute("uv", square.getAttribute("uv"));
  for (const [name, a] of Object.entries(attributes)) g.setAttribute(name, a);
  g.instanceCount = n;
  return g;
}

/** The cloud: soft puffs, stretched along the wind so the swirl shows. */
function createCloud() {
  const puffCenters = new InstancedBufferAttribute(new Float32Array(PUFF_COUNT * 3), 3);
  const puffHeadings = new InstancedBufferAttribute(new Float32Array(PUFF_COUNT * 3), 3);
  const puffInfo = new InstancedBufferAttribute(new Float32Array(PUFF_COUNT * 4), 4);
  const puffGeometry = instanced(PUFF_COUNT, { aCenter: puffCenters, aHeading: puffHeadings, aInfo: puffInfo });
  const puffMaterial = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: NormalBlending,
    uniforms: { uTexture: { value: createCloudTexture() } },
    vertexShader: `attribute vec3 aCenter, aHeading; attribute vec4 aInfo; varying vec2 vUv; varying vec2 vInfo;
      void main() { vUv = uv; vInfo = aInfo.yw; vec4 mv = modelViewMatrix * vec4(aCenter, 1.);
        vec2 d = (modelViewMatrix * vec4(aCenter + aHeading, 1.)).xy - mv.xy; d = length(d) > 0. ? normalize(d) : vec2(1., 0.);
        vec2 n = vec2(-d.y, d.x);
        mv.xy += (d * position.x * 1.9 + n * position.y * .8) * aInfo.x; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uTexture; varying vec2 vUv; varying vec2 vInfo;
      void main() { float d = texture2D(uTexture, vUv).a;
        // Light from above: the top of the puff is white, the base leans to a cold blue.
        float light = smoothstep(.0, .9, vUv.y) * .6 + vInfo.y * .4;
        vec3 color = mix(vec3(.46, .58, .72), vec3(1.), light);
        gl_FragColor = vec4(color, smoothstep(.05, .6, d) * vInfo.x); }`,
  });
  const cloud = new Mesh(puffGeometry, puffMaterial);
  cloud.frustumCulled = false;
  cloud.renderOrder = 3;
  const puffs: Puff[] = Array.from({ length: PUFF_COUNT }, () => ({
    a: Math.random() * 6.28, r: Math.sqrt(Math.random()) * 0.95 + 0.12, y: randomBetween(0.1, 1.9), w: randomBetween(0.9, 1.5),
    size: randomBetween(0.8, 1.7), alpha: randomBetween(0.35, 0.7), spin: Math.random() * 6, spinSpeed: randomBetween(-0.8, 0.8), lift: Math.random(),
  }));

  /** Swirls the cloud around the point (px, pz), out to radius R. */
  const swirl = (px: number, pz: number, R: number, dt: number): void => {
    puffs.forEach((f, i) => {
      f.a += (dt * f.w) / Math.max(0.45, f.r);
      f.spin += dt * f.spinSpeed;
      const r = f.r * R;
      const x = Math.cos(f.a) * r, z = Math.sin(f.a) * r;
      // Calm eye in the middle, to keep the arcanist visible, and an edge that dissolves.
      const eye = Math.min(1, Math.max(0, (Math.hypot(x, z) - 0.7) / 0.9));
      const edge = Math.min(1, Math.max(0, (1.12 - f.r) * 3));
      puffCenters.setXYZ(i, px + x, f.y, pz + z);
      puffHeadings.setXYZ(i, -Math.sin(f.a), 0, Math.cos(f.a));
      puffInfo.setXYZW(i, f.size, 0.22 * f.alpha * eye * edge, f.spin, f.lift);
    });
    puffCenters.needsUpdate = true;
    puffHeadings.needsUpdate = true;
    puffInfo.needsUpdate = true;
  };
  return { cloud, swirl };
}

/** Frost on the floor, with an irregular edge: no visible ring. */
function createFrost(): Mesh {
  const frostMaterial = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uRadius: { value: GLACIAL_PULSE.radius } },
    vertexShader: `varying vec2 vPoint; void main() { vPoint = position.xy * 7.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: NOISE + `varying vec2 vPoint; uniform float uRadius;
      void main() {
        float r = length(vPoint) / uRadius;
        float n = fbm(vPoint * .9 + 5.), m = fbm(vPoint * 3.1);
        float edge = 1. - smoothstep(.72, 1.05, r + (n - .5) * .5);
        float snow = smoothstep(.35, .7, fbm(vPoint * 1.6 + 2.)) * .6 + .25;
        float crystal = smoothstep(.62, .8, m) * .25;
        vec3 color = mix(vec3(.70, .82, .90), vec3(.97, .99, 1.), snow + crystal);
        gl_FragColor = vec4(color, edge * (.35 + snow * .5) * .25);
      }`,
  });
  const frost = new Mesh(new PlaneGeometry(14, 14), frostMaterial);
  frost.rotation.x = -Math.PI / 2;
  frost.renderOrder = 1;
  return frost;
}

/** Six-armed flakes, thin and small, spinning in the wind. */
function createFlakes() {
  const flakePositions = new InstancedBufferAttribute(new Float32Array(FLAKE_COUNT * 3), 3);
  const flakeInfo = new InstancedBufferAttribute(new Float32Array(FLAKE_COUNT * 3), 3);
  const flakeGeometry = instanced(0, { aPos: flakePositions, aInfo: flakeInfo });
  const flakeMaterial = new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aPos, aInfo; varying vec2 vUv; varying float vAlpha;
      void main() { vUv = uv; vAlpha = aInfo.y;
        vec4 mv = modelViewMatrix * vec4(aPos, 1.);
        float c = cos(aInfo.z), s = sin(aInfo.z); mv.xy += mat2(c, s, -s, c) * position.xy * aInfo.x;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying float vAlpha;
      float segment(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
      void main() { vec2 q = (vUv - .5) * 2.; float r = length(q);
        float angle = atan(q.y, q.x), sector = 1.0471976;
        float folded = mod(angle + sector * .5, sector) - sector * .5;
        vec2 p = vec2(cos(folded), abs(sin(folded))) * r;
        float d = segment(p, vec2(0.), vec2(.85, 0.)) - .035;
        d = min(d, segment(p, vec2(.45, 0.), vec2(.62, .14)) - .025);
        d = min(d, r - .08);
        float body = smoothstep(.02, -.02, d), halo = exp(-max(d, 0.) * 14.) * .15;
        float a = clamp(body * .95 + halo, 0., 1.) * vAlpha;
        if (a < .01) discard;
        vec3 color = mix(vec3(.55, .85, 1.), vec3(1.), body * (1. - r * .45));
        gl_FragColor = vec4(color, a); }`,
  });
  const flakes = new Mesh(flakeGeometry, flakeMaterial);
  flakes.frustumCulled = false;
  flakes.renderOrder = 5;
  const live: Flake[] = [];
  const release = (f: FlakeSpawn): void => {
    if (live.length >= FLAKE_COUNT) return;
    live.push({
      x: f.x, y: f.y, z: f.z, vx: f.vx ?? 0, vy: f.vy ?? 0, vz: f.vz ?? 0, g: f.gravity ?? 0,
      life: f.life, age: 0, size: f.size * 2.4, spin: Math.random() * 6, spinSpeed: randomBetween(-3, 3),
    });
  };
  const moveFlakes = (dt: number): void => {
    let k = 0;
    for (const f of live) {
      f.age += dt;
      if (f.age >= f.life) continue;
      live[k] = f;
      f.vy += f.g * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      f.spin += f.spinSpeed * dt;
      const u = f.age / f.life;
      flakePositions.setXYZ(k, f.x, f.y, f.z);
      flakeInfo.setXYZ(k, f.size, Math.min(1, u * 6) * (1 - u * u), f.spin);
      k += 1;
    }
    live.length = k;
    flakeGeometry.instanceCount = k;
    flakePositions.needsUpdate = true;
    flakeInfo.needsUpdate = true;
  };
  return { flakes, release, moveFlakes };
}

/**
 * The Glacial Pulse blizzard around the arcanist: a transparent, swirling snow cloud, wind-blown flakes
 * and frost on the floor. Whoever thaws shakes the snow off.
 */
export function createBlizzard(scene: Scene, smoke: Particles): (world: ReadonlyWorld, dt: number) => void {
  const { cloud, swirl } = createCloud();
  const frost = createFrost();
  const { flakes, release, moveFlakes } = createFlakes();
  scene.add(cloud, frost, flakes);

  /** Who was frozen in the previous frame, and where: on release, they shake the snow off. */
  const frozen = new Map<object, { x: number; z: number; radius: number }>();

  function shakeOff(x: number, z: number, radius: number): void {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, v = randomBetween(1, 2.5);
      release({ x, y: randomBetween(0.3, 1) * radius * 2, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: randomBetween(0.5, 2.5), gravity: -5, life: randomBetween(0.4, 0.8), size: randomBetween(0.08, 0.14) });
    }
    for (let i = 0; i < 3; i++) {
      smoke.release({
        x: x + randomBetween(-0.2, 0.2), y: radius * randomBetween(0.8, 1.8), z: z + randomBetween(-0.2, 0.2), vx: randomBetween(-0.6, 0.6), vz: randomBetween(-0.6, 0.6), vy: 0.4,
        life: randomBetween(0.7, 1.1), size: [radius * 1.8, radius * 3.4], color: ["#f0fbff", "#a9d6e2"], alpha: [0.45, 0],
      });
    }
  }

  return (world, dt) => {
    moveFlakes(dt);
    const active = hasBlizzard(world);
    const [player] = world.with("player", "position");
    cloud.visible = active && player !== undefined;
    frost.visible = cloud.visible;
    if (!player || !active) {
      frozen.clear();
      return;
    }
    const { x: px, z: pz } = player.position;
    const [caster] = world.with("player", "weapon");
    const R = caster?.weapon.pulseRadius ?? GLACIAL_PULSE.radius;
    // The frost grows along: its drawing is made for the base radius.
    frost.scale.setScalar(R / GLACIAL_PULSE.radius);

    // Loose snow all the time, swirling.
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * 6.28, d = randomBetween(0.5, R * 1.05), v = 2.5;
      release({ x: px + Math.cos(a) * d, y: randomBetween(0.1, 2), z: pz + Math.sin(a) * d, vx: -Math.sin(a) * v, vz: Math.cos(a) * v, vy: -0.3, life: randomBetween(0.5, 0.8), size: randomBetween(0.05, 0.09) });
    }

    frost.position.set(px, 0.02, pz);
    swirl(px, pz, R, dt);

    const now = new Set<object>();
    for (const entity of world.with("paralyzed", "position", "radius")) {
      now.add(entity);
      frozen.set(entity, { x: entity.position.x, z: entity.position.z, radius: entity.radius });
    }
    for (const [who, { x, z, radius }] of frozen) {
      if (now.has(who)) continue;
      frozen.delete(who);
      shakeOff(x, z, radius);
    }
  };
}

/** A soft blot of snow, drawn once, that becomes each puff of the cloud. */
function createCloudTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  if (g) {
    for (let i = 0; i < 26; i++) {
      const x = 64 + randomBetween(-26, 26), y = 64 + randomBetween(-26, 26), r = randomBetween(16, 38);
      const gradient = g.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, "rgba(255,255,255,.35)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gradient;
      g.fillRect(0, 0, 128, 128);
    }
  }
  return new CanvasTexture(canvas);
}
