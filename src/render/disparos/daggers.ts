import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { dimming, STRENGTH_LEVELS, randomBetween, type Shot, type Particles } from "./particles";

/*
 * The Mind Dagger: the shot of the arcanist who took the card. An immaterial dagger, of violet glass, that
 * flies with echoes of itself and a brain wave in its trail, and stays stuck in the target for a moment
 * before it dissolves into ripples.
 */

const HEIGHT = 0.85;
/** The middle of the dagger, between the pommel and the tip: it spins around it. */
const MIDDLE = 0.07;
/** From the tip to the middle of the dagger. */
const TIP = 0.24;
/** Spins per second in the air. */
const SPINS_PER_SECOND = 4.5;
/** How many echoes follow the dagger, and the distance between them. */
const ECHOES = 2;
const ECHO_STEP = 0.16;
/** How long the dagger stays stuck in the target. */
const STUCK_TIME = 0.55;
/** Size of the dagger: large, to be readable from the game camera. */
const SIZE = 1.6;

/** Each Heavy Strike card makes the dagger longer and opens the hooks; this is how much larger it gets at most. */
const GROWTH = 0.45;
/** The parts grow in the shader: the hooks come out of the blade according to the strength, from 0 to 1. */
const STRENGTH_SHAPE = `
  attribute float aStrength;
  vec3 withStrength(vec3 p, float part) {
    if (part > 3.5) { vec3 root = vec3(clamp(p.x, -.02, .14), 0., 0.); return mix(root, p, smoothstep(.2, 1., aStrength)); }
    if (part < .5 && p.x > 0.) p.x *= 1. + .35 * aStrength;
    return p;
  }`;

/** The parts of the dagger, for the shader to paint each one. 0 blade, 1 guard, 2 grip, 3 pommel, 4 hooks. */
function daggerGeometry() {
  const createPart = (g: T.BufferGeometry, n: number) => {
    const ng = g.index ? g.toNonIndexed() : g;
    ng.deleteAttribute("uv");
    ng.setAttribute("aPart", new T.BufferAttribute(new Float32Array(ng.getAttribute("position").count).fill(n), 1));
    return ng;
  };
  // Short, wide, leaf-shaped dagger blade: wide next to the guard, narrowing to the tip (towards +x).
  const geometry = new T.Shape([new T.Vector2(0, -0.06), new T.Vector2(0.09, -0.068), new T.Vector2(0.2, -0.045), new T.Vector2(0.31, 0), new T.Vector2(0.2, 0.045), new T.Vector2(0.09, 0.068), new T.Vector2(0, 0.06)]);
  const blade = new T.ExtrudeGeometry(geometry, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.01, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -0.002);
  // Short guard bent forward, wrapped grip and a gem pommel.
  const guard = mergeGeometries([-1, 1].map((l) => new T.BoxGeometry(0.03, 0.06, 0.04).rotateZ(l * 0.5).translate(-0.006, l * 0.062, 0)).concat([new T.BoxGeometry(0.035, 0.08, 0.045).translate(-0.01, 0, 0)]));
  const grip = new T.CylinderGeometry(0.022, 0.026, 0.12, 6).rotateZ(Math.PI / 2).translate(-0.09, 0, 0);
  const pommel = new T.OctahedronGeometry(0.036, 0).translate(-0.17, 0, 0);
  // Hooks facing back, on the guard and in the middle of the blade: they only show with Heavy Strike.
  const hook = (x: number, y: number, size: number) => [-1, 1].map((l) => new T.ConeGeometry(0.026, size, 4).toNonIndexed().rotateZ(l > 0 ? 0.85 : Math.PI - 0.85).translate(x - size * 0.3, l * (y + size * 0.3), 0));
  const hooks = mergeGeometries([...hook(0, 0.05, 0.27), ...hook(0.15, 0.035, 0.19)]);
  // Centered halfway along its length, to spin around itself like a thrown knife.
  const g = mergeGeometries([createPart(blade, 0), createPart(guard, 1), createPart(grip, 2), createPart(pommel, 3), createPart(hooks, 4)]).translate(-MIDDLE, 0, 0);
  g.computeVertexNormals();
  return g;
}

/** Spectral glass: light in the core, violet and pink at the edges, glowing sideways (fresnel). */
function spectralMaterial(clock: { value: number }) {
  return new T.ShaderMaterial({
    // Without strength, it adds light like glass; with Heavy Strike, alpha rises and the blade becomes a
    // dark body.
    transparent: true, depthWrite: false, side: T.DoubleSide,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { uTime: clock },
    vertexShader: `
      attribute float aPart; attribute float aAlpha;
      ${STRENGTH_SHAPE}
      varying float vPart; varying float vAlpha; varying float vStrength; varying vec3 vNormal; varying vec3 vView; varying vec3 vLocal;
      void main() {
        vPart = aPart; vAlpha = aAlpha; vLocal = position; vStrength = aStrength;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(withStrength(position, aPart), 1.);
        vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal); vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime;
      varying float vPart; varying float vAlpha; varying float vStrength; varying vec3 vNormal; varying vec3 vView; varying vec3 vLocal;
      void main() {
        float p = floor(vPart + .5);
        float fresnel = pow(1. - abs(dot(normalize(vNormal), vView)), 2.);
        vec3 color;
        if (p < .5) {
          // Blade: a white streak in the middle, running from base to tip, and a pink edge.
          float middle = exp(-pow(vLocal.y / .012, 2.));
          float flow = .6 + .4 * sin(vLocal.x * 30. - uTime * 25.);
          color = mix(vec3(.55, .3, 1.), vec3(1., .45, .85), smoothstep(.02, .05, abs(vLocal.y))) * (.5 + fresnel * 1.6) + vec3(1.) * middle * flow;
        } else if (p > 3.5) color = vec3(1., .3, .85) * (.7 + fresnel * 1.4);
        else if (p < 1.5) color = vec3(.7, .45, 1.) * (.6 + fresnel);
        else if (p < 2.5) color = vec3(.35, .2, .8) * (.5 + fresnel);
        else color = vec3(1., .6, .95) * (1.2 + fresnel);
        // With Heavy Strike, the blade darkens inside and the edge lights up in magenta.
        float along = vLocal.x + ${MIDDLE.toFixed(2)};
        float halfWidth = along < .09 ? .07 : along < .2 ? mix(.07, .048, (along - .09) / .11) : mix(.048, .004, (along - .2) / .11);
        float edge = p < .5 ? smoothstep(.5, .72, abs(vLocal.y) / halfWidth) : p > 3.5 ? .8 : .15;
        vec3 dark = mix(vec3(.05, 0., .11), vec3(1., .12, .78), edge);
        color = mix(color, dark, smoothstep(.1, 1., vStrength));
        gl_FragColor = vec4(color * vAlpha, smoothstep(.2, 1., vStrength) * .92 * vAlpha);
      }`,
  });
}

/** The dark outline, so the dagger is readable on any floor. */
function outlineMaterial() {
  const m = new T.MeshBasicMaterial({ color: "#1a0838", side: T.BackSide, transparent: true, opacity: 0.95, depthWrite: false });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute float aPart;${STRENGTH_SHAPE}`).replace("#include <begin_vertex>", "vec3 transformed = withStrength(position, aPart) + normal * (.014 + .012 * aStrength);"); };
  m.customProgramCacheKey = () => "outline-dagger";
  return m;
}

interface Flight { spin: number; side: number; trail: number; x: number; z: number; vx: number; vz: number; t: number; wave: number; strength: number }
interface StuckDagger { x: number; z: number; heading: number; t: number; spin: number; pulse: number; strength: number }

export function createDaggers(scene: T.Scene, glow: Particles) {
  const MAX = 96 * (ECHOES + 1) + 64;
  const geometry = daggerGeometry();
  const alpha = new T.InstancedBufferAttribute(new Float32Array(MAX), 1);
  geometry.setAttribute("aAlpha", alpha);
  const bodyStrength = new T.InstancedBufferAttribute(new Float32Array(MAX), 1);
  geometry.setAttribute("aStrength", bodyStrength);
  const outlineGeometry = geometry.clone();
  const outlineStrength = new T.InstancedBufferAttribute(new Float32Array(128), 1);
  outlineGeometry.setAttribute("aStrength", outlineStrength);
  outlineGeometry.deleteAttribute("aAlpha");
  const clock = { value: 0 };
  const spectral = spectralMaterial(clock);
  const body = new T.InstancedMesh(geometry, spectral, MAX);
  const outline = new T.InstancedMesh(outlineGeometry, outlineMaterial(), 128);
  for (const m of [outline, body]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
  body.renderOrder = 4;

  // The ripple that runs along the floor on a hit: a flat ring that opens and vanishes.
  const MAX_RIPPLES = 24;
  const rippleAlpha = new T.InstancedBufferAttribute(new Float32Array(MAX_RIPPLES), 1);
  const rippleGeometry = new T.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2);
  rippleGeometry.setAttribute("aAlpha", rippleAlpha);
  const ring = new T.InstancedMesh(rippleGeometry, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: "attribute float aAlpha; varying float vFade; varying vec2 vUv; void main() { vFade = aAlpha; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: "varying float vFade; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(vec3(.55, .25, 1.), vec3(1., .55, .9), vUv.x) * vFade, 1.); }",
  }), MAX_RIPPLES);
  ring.frustumCulled = false; ring.count = 0; scene.add(ring);
  let ripples: { x: number; z: number; t: number }[] = [];

  const flying = new Map<object, Flight>();
  let stuck: StuckDagger[] = [];
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), pos = new T.Vector3(), scale = new T.Vector3();
  let t = 0;

  /** The launch: only a small flash in front of the arcanist, so the dagger shows cleanly. */
  function launch(x: number, z: number, vx: number, vz: number) {
    const n = Math.hypot(vx, vz) || 1;
    glow.release({ x: x + (vx / n) * 0.45, y: HEIGHT + 0.1, z: z + (vz / n) * 0.45, life: 0.1, size: [0.6, 0.2], color: ["#ffe6ff", "#a86bff"], alpha: [0.7, 0], shape: 1 });
  }

  /**
   * Hit: the dagger stays stuck and the mind of the target cracks: flash, ripples, an eye that opens and
   * closes above the head, a ripple on the floor and shards of light.
   */
  function hit(v: Flight, dim: number) {
    const heading = Math.atan2(v.vz, v.vx), n = Math.hypot(v.vx, v.vz) || 1;
    stuck.push({ x: v.x - (v.vx / n) * (TIP * SIZE - 0.22), z: v.z - (v.vz / n) * (TIP * SIZE - 0.22), heading, t: 0, spin: 0, pulse: 0, strength: v.strength });
    const { x, z } = v, y = HEIGHT + 0.1;
    glow.release({ x, y, z, life: 0.14, size: [2.4, 0.8], color: ["#ffffff", "#ff8ae6"], alpha: [dim, 0] });
    glow.release({ x, y, z, life: 0.2, size: [0.4, 2.2], color: ["#ffffff", "#c06bff"], alpha: [dim, 0], shape: 1, spin: heading });
    for (let k = 0; k < 4; k++) glow.release({ x, y: y + 0.05, z, life: 0.3 + k * 0.12, size: [0.2 + k * 0.15, 1.8 + k * 0.6], color: [k % 2 ? "#ff8ae6" : "#e0c4ff", "#5a2acc"], alpha: [(1 - k * 0.18) * dim, 0], shape: 2 });
    // The eye of the mind, above the head of the target.
    glow.release({ x, y: 2.1, z, life: 0.5, size: [0.4, 1.1], color: ["#ffd6ff", "#8a4cff"], alpha: [dim, 0], shape: 2 });
    glow.release({ x, y: 2.1, z, life: 0.45, size: [0.9, 0.2], color: ["#ffffff", "#ff8ae6"], alpha: [dim, 0], shape: 1, spinSpeed: 6 });
    // Shards that fly back and to the sides, and fragments that rise slowly.
    for (let i = 0; i < 16 * dim; i++) {
      const a = heading + Math.PI + randomBetween(-1.6, 1.6), s = randomBetween(2.5, 6);
      glow.release({ x, y, z, vx: Math.cos(a) * s, vy: randomBetween(0.5, 3), vz: Math.sin(a) * s, gravity: -6, life: randomBetween(0.3, 0.6), size: [randomBetween(0.18, 0.3), 0.03], color: ["#ffffff", i % 3 ? "#a86bff" : "#ff8ae6"], alpha: [dim, 0], shape: 1, spinSpeed: randomBetween(-10, 10) });
    }
    for (let i = 0; i < 8 * dim; i++) glow.release({ x: x + randomBetween(-0.3, 0.3), y: y + randomBetween(-0.2, 0.3), z: z + randomBetween(-0.3, 0.3), vx: randomBetween(-0.4, 0.4), vy: randomBetween(0.8, 1.8), vz: randomBetween(-0.4, 0.4), life: randomBetween(0.5, 0.8), size: [0.22, 0.04], color: ["#f0d8ff", "#6a2cff"], alpha: [0.9, 0] });
    if (dim === 1 || ripples.length < 4) ripples.push({ x, z, t: 0 });
  }

  return (list: Shot[], dt: number, silent = false) => {
    t += dt; clock.value = t;
    const gone = new Set(flying.keys());
    const dim = dimming(list.length);
    let i = 0, c = 0;
    const draw = (x: number, y: number, z: number, heading: number, spin: number, tilt: number, size: number, a: number, withOutline: boolean, strength: number) => {
      m4.compose(pos.set(x, y, z), q.setFromEuler(e.set(spin, -heading, tilt, "YZX")), scale.setScalar(size * (1 + GROWTH * strength)));
      if (i < MAX) { body.setMatrixAt(i, m4); alpha.setX(i, a); bodyStrength.setX(i, strength); i++; }
      if (withOutline && c < 128) { outline.setMatrixAt(c, m4); outlineStrength.setX(c, strength); c++; }
    };

    for (const d of list) {
      gone.delete(d.id);
      let v = flying.get(d.id);
      if (!v) { v = { spin: randomBetween(0, 6), side: 1, trail: 0, x: d.x, z: d.z, vx: d.vx, vz: d.vz, t: 0, wave: randomBetween(0, 6), strength: d.strength / STRENGTH_LEVELS }; flying.set(d.id, v); if (!silent) launch(d.x, d.z, d.vx, d.vz); }
      v.x = d.x; v.z = d.z; v.vx = d.vx; v.vz = d.vz; v.t += dt; v.spin += dt * SPINS_PER_SECOND * Math.PI * 2 * v.side;
      const heading = Math.atan2(d.vz, d.vx), n = Math.hypot(d.vx, d.vz) || 1, ux = d.vx / n, uz = d.vz / n;
      // Born growing: in the first 0.08 s the blade takes shape.
      const formed = Math.min(1, v.t / 0.08);
      const y = HEIGHT + 0.1 + Math.sin(t * 9 + v.wave) * 0.03;
      // Spins upright, end over end, like a thrown knife; the echoes are the positions of a moment ago.
      draw(d.x, y, d.z, heading, 0, -v.spin, SIZE * formed, 1, true, v.strength);
      for (let k = 1; k <= ECHOES; k++) {
        const behind = ECHO_STEP * k * Math.min(1, v.t / (0.03 * k + 0.02));
        draw(d.x - ux * behind, y, d.z - uz * behind, heading, 0, -(v.spin - k * 0.6), SIZE * (1 - k * 0.1) * formed, (0.28 / k) * dim, false, v.strength);
      }
      // Only a faint halo and a discreet trail, so the dagger shows.
      glow.showOnce({ x: d.x, y, z: d.z, life: 1, size: [0.9, 0.9], color: [v.strength > 0.6 ? "#c01cff" : "#7a3cff", "#7a3cff"], alpha: [(0.22 - v.strength * 0.1) * dim, 0.22] });
      v.trail -= dt;
      if (v.trail < 0) {
        v.trail = 0.03 / dim;
        glow.release({ x: d.x - ux * 0.2, y, z: d.z - uz * 0.2, life: 0.18, size: [0.12, 0.03], color: ["#e8c8ff", "#6a2cff"], alpha: [0.6, 0] });
      }
    }
    for (const id of gone) { const v = flying.get(id); if (v && !silent) hit(v, dim); flying.delete(id); }

    // The stuck ones: fixed to the target, slightly tilted, they tremble and dissolve.
    stuck = stuck.filter((f) => (f.t += dt) < STUCK_TIME);
    for (const f of stuck) {
      const k = f.t / STUCK_TIME, tremble = Math.sin(f.t * 70) * 0.04 * (1 - k);
      draw(f.x, HEIGHT + 0.05, f.z, f.heading + tremble, 0, -0.3, SIZE * (1 - k * 0.35), (1 - k) ** 1.5, k < 0.5, f.strength);
      f.pulse -= dt;
      if (f.pulse < 0) { f.pulse = 0.12; glow.release({ x: f.x, y: HEIGHT + 0.15, z: f.z, life: 0.25, size: [0.3, 1.1], color: ["#ff8ae6", "#5a2acc"], alpha: [0.7 * (1 - k), 0], shape: 2 }); }
      if (Math.random() < 0.7) glow.release({ x: f.x + randomBetween(-0.15, 0.15), y: HEIGHT + randomBetween(0, 0.3), z: f.z + randomBetween(-0.15, 0.15), vy: randomBetween(0.6, 1.4), life: 0.35, size: [0.12, 0.02], color: ["#e8c8ff", "#7a3cff"], alpha: [0.9, 0], shape: 1 });
    }
    ripples = ripples.filter((o) => (o.t += dt) < 0.5);
    ripples.forEach((o, j) => {
      const k = o.t / 0.5;
      ring.setMatrixAt(j, m4.compose(pos.set(o.x, 0.04, o.z), q.identity(), scale.set(0.4 + k * 2.6, 1, 0.4 + k * 2.6)));
      rippleAlpha.setX(j, (1 - k) ** 2 * 1.2);
    });
    ring.count = Math.min(ripples.length, MAX_RIPPLES); ring.instanceMatrix.needsUpdate = rippleAlpha.needsUpdate = true;
    body.count = i; outline.count = c;
    body.instanceMatrix.needsUpdate = outline.instanceMatrix.needsUpdate = alpha.needsUpdate = bodyStrength.needsUpdate = outlineStrength.needsUpdate = true;
  };
}
