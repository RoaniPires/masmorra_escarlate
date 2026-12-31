import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/*
 * The Scarlet Jellyfish (the model): it floats over the arena as if the rain of the Storm had come to
 * life. The bell is translucent, with glowing canals; inside, a single eye surrounded by six young. Below,
 * frilled arms and twenty tentacles with lights that run to the tip. When it dies, it goes through
 * mitosis: it stretches, narrows in the middle and becomes two smaller ones.
 */

const { clamp, smoothstep } = T.MathUtils;
const hex = (h: string) => new T.Color(h);

/**
 * aPart.x: 0 bell, 1 tentacle, 2 arm, 3 eye, 4 young. aPart.y: own glow. aWave: 0 at the root, 1 at the
 * tip (on the bell: 0 at the top, 1 at the rim). aSide: phase.
 */
const PART = { bell: 0, tentacle: 1, arm: 2, eye: 3, young: 4 };
type Paint = (p: T.Vector3, c: T.Color, i: number) => number;

function tint(g: T.BufferGeometry, part: number, paint: Paint, wave?: (p: T.Vector3, i: number) => number, side = 0) {
  g.deleteAttribute("uv");
  const pos = g.getAttribute("position"), n = pos.count, colors = new Float32Array(n * 3), data = new Float32Array(n * 2), waves = new Float32Array(n), sides = new Float32Array(n);
  const p = new T.Vector3(), c = new T.Color();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i);
    waves[i] = wave ? wave(p, i) : 0;
    data.set([part, paint(p, c, i)], i * 2); c.toArray(colors, i * 3); sides[i] = side;
  }
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.setAttribute("aPart", new T.BufferAttribute(data, 2));
  g.setAttribute("aWave", new T.BufferAttribute(waves, 1));
  g.setAttribute("aSide", new T.BufferAttribute(sides, 1));
  return g;
}

const HEIGHT = 1.3;

/** A point of the bell: u goes around, v goes from the top (0) to the rim (1), which folds a little inwards. */
function bellPoint(u: number, v: number, target: T.Vector3) {
  const theta = v * 1.85, lobe = Math.cos(u * 8);
  const radius = 0.78 * Math.sin(theta) * (1 + 0.07 * lobe * v ** 5);
  return target.set(Math.cos(u) * radius, HEIGHT + 0.55 * Math.cos(theta) - 0.06 * Math.max(0, lobe) * v ** 6, Math.sin(u) * radius);
}

function bell() {
  const U = 112, V = 34, pos: number[] = [], alongs: number[] = [], indices: number[] = [], p = new T.Vector3();
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const u = (i / U) * Math.PI * 2, v = Math.max(0.002, j / V);
    bellPoint(u, v, p); pos.push(p.x, p.y, p.z); alongs.push(v);
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
    const a = j * (U + 1) + i, b = a + U + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(indices); g.computeVertexNormals();
  return tint(g, PART.bell, (_p, c, i) => { c.lerpColors(hex("#a01434"), hex("#300010"), alongs[i] ?? 0); return 0; }, (_p, i) => alongs[i] ?? 0);
}

/** Twenty thin tentacles leaving the rim, of different lengths. */
function tentacles() {
  const pieces: T.BufferGeometry[] = [], root = new T.Vector3();
  for (let k = 0; k < 20; k++) {
    const u = (k / 20) * Math.PI * 2 + 0.08, reach = 0.85 + ((k * 7) % 5) * 0.12;
    bellPoint(u, 0.98, root);
    const g = new T.TubeGeometry(new T.LineCurve3(new T.Vector3(0, 0, 0), new T.Vector3(0, -reach, 0)), 28, 0.014, 4, false);
    const pos = g.getAttribute("position"), v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const o = -v.y / reach; pos.setXYZ(i, v.x * (1 - o * 0.7), v.y, v.z * (1 - o * 0.7)); }
    g.translate(root.x, root.y, root.z); g.computeVertexNormals();
    const top = root.y;
    pieces.push(tint(g, PART.tentacle, (_p, c) => { c.set("#7a0a24"); return 0; }, (q) => clamp((top - q.y) / reach, 0, 1), k * 1.7));
  }
  return pieces;
}

/** Four frilled arms hanging from the center, twisted. */
function arms() {
  return [0, 1, 2, 3].map((k) => {
    const reach = 1.0, g = new T.PlaneGeometry(0.16, reach, 4, 56);
    const pos = g.getAttribute("position"), v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const y = v.y - reach / 2, edge = Math.abs(v.x) / 0.08, o = -y / reach;
      const z = Math.sin(y * 30 + k) * 0.05 * edge * (0.4 + o), twist = y * 5 + k;
      const narrowing = 1 - o * 0.5;
      pos.setXYZ(i, (v.x * narrowing) * Math.cos(twist) - z * Math.sin(twist), y, (v.x * narrowing) * Math.sin(twist) + z * Math.cos(twist));
    }
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    g.translate(Math.cos(a) * 0.07, HEIGHT - 0.1, Math.sin(a) * 0.07); g.computeVertexNormals();
    return tint(g, PART.arm, (q, c) => { c.lerpColors(hex("#ff3a50"), hex("#4a0214"), clamp(Math.abs(q.x) * 5, 0, 1)); return 0.35; }, (q) => clamp((HEIGHT - 0.1 - q.y) / reach, 0, 1), k * 2.1);
  });
}

/** The eye in the middle of the bell, looking ahead and down: glowing iris and slit pupil. */
function eye() {
  const g = new T.SphereGeometry(0.2, 48, 32), front = new T.Vector3(0, -0.5, 1).normalize(), side = new T.Vector3(1, 0, 0);
  const center = new T.Vector3(0, HEIGHT - 0.02, 0.04), d = new T.Vector3();
  g.translate(center.x, center.y, center.z);
  return tint(g, PART.eye, (p, c) => {
    d.copy(p).sub(center).normalize();
    const f = d.dot(front), x = Math.abs(d.dot(side));
    if (f > 0.86 && x < 0.045 + (f - 0.86) * 0.25) { c.set("#050002"); return 0; }
    if (f > 0.74) { c.lerpColors(hex("#ff9a2a"), hex("#c8102a"), 1 - smoothstep(f, 0.78, 0.97)); return 1.6; }
    c.lerpColors(hex("#c8a890"), hex("#6a1424"), smoothstep(-f, -0.3, 0.6)); return 0.12;
  });
}

/** Six young circling the eye: miniature jellyfish, the next ones to be born from it. */
function youngOnes() {
  const pieces: T.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, r = 0.095 + (k % 2) * 0.02;
    const center = new T.Vector3(Math.cos(a) * 0.42, HEIGHT + 0.02 + (k % 2) * 0.12, Math.sin(a) * 0.42);
    const tilt = new T.Quaternion().setFromEuler(new T.Euler(0.5 * Math.sin(k * 2.3), a, 0.4 * Math.cos(k * 1.7)));
    // The little bell, open below and with a folded rim.
    const bell = new T.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, 1.7).scale(1, 1.25, 1);
    bell.applyQuaternion(tilt).translate(center.x, center.y, center.z);
    pieces.push(tint(bell, PART.young, (p, c) => {
      const top = clamp((p.y - center.y) / (r * 0.75) + 0.3, 0, 1);
      c.lerpColors(hex("#ffb6c0"), hex("#a0103a"), top); return 0.25 + (1 - top) * 0.5;
    }));
    // Five wisps of tentacle hanging.
    for (let f = 0; f < 5; f++) {
      const b = (f / 5) * Math.PI * 2 + k;
      const wisp = new T.CylinderGeometry(0.007, 0.002, r * 3, 4, 14).translate(Math.cos(b) * r * 0.7, -r * 1.6, Math.sin(b) * r * 0.7);
      wisp.applyQuaternion(tilt).translate(center.x, center.y, center.z);
      const down = new T.Vector3(0, -1, 0).applyQuaternion(tilt), q = new T.Vector3();
      pieces.push(tint(wisp, PART.young, (_p, c) => { c.set("#ff8a9a"); return 0.5; }, (p) => clamp((q.copy(p).sub(center).dot(down) - r * 0.1) / (r * 3), 0, 1), k * 1.3 + f * 2.1));
    }
  }
  return pieces;
}

const BEND = `
attribute vec2 aPart; attribute float aWave, aSide; attribute vec4 aState; uniform float uTime;
varying float vGlow, vDeath, vPart, vSplit, vWave, vCut, vPulse; varying vec3 vLocal;
void bend(inout vec3 p, inout vec3 n) {
  float id = floor(aPart.x + .5), t = uTime + aState.x * 20., split = aState.y, m = aState.z, walking = aState.w;
  vPart = id; vLocal = p; vDeath = m; vSplit = split; vWave = aWave; vGlow = aPart.y;
  // The young circle the eye.
  if (id == 4.) {
    // The wisps of the young ripple, each at its own time, and shrink at each pulse.
    float o = aWave, phase = t * 4.5 - o * 5. + aSide;
    p.x += sin(phase) * .05 * o; p.z += cos(phase * .9) * .05 * o; p.y += o * o * .03 * sin(t * 3. + aSide);
    float g = t * .7; p.xz = mat2(cos(g), -sin(g), sin(g), cos(g)) * p.xz;
  }
  // Swimming: the bell contracts fast and relaxes slowly.
  float f = fract(t * .8), k = smoothstep(0., .16, f) - smoothstep(.16, 1., f);
  vPulse = k;
  float weight = id == 0. ? smoothstep(.2, 1., aWave) : id == 1. ? 1. : .3;
  p.xz *= 1. - .16 * k * weight;
  if (id == 0.) p.y += .07 * k * aWave;
  // Tentacles and arms ripple and trail behind when it moves ahead.
  if (id == 1. || id == 2.) {
    float o = aWave, wave = t * 3.2 - o * 7. + aSide;
    p.x += sin(wave) * (id == 1. ? .11 : .05) * o;
    p.z += cos(wave * .8) * .07 * o - o * o * (.15 + .45 * walking);
    p.y += o * o * (.18 * k + .2 * walking);
  }
  p.y += .1 * sin(t * 1.6) + .05 * k;
  p.y = max(p.y, .03);
  // Mitosis: stretches sideways, narrows in the middle and the two halves drift apart.
  vCut = 0.;
  if (split > 0.) {
    float s = smoothstep(0., 1., split);
    p.x *= 1. + .8 * s;
    float waist = exp(-pow(p.x / (.2 + .25 * s), 2.));
    p.yz = mix(p.yz, vec2(${HEIGHT}, 0.), .55 * s * waist);
    p.x += sign(p.x) * smoothstep(.55, 1., split) * .5;
    vCut = waist * smoothstep(.5, .9, split);
  }
  // Dying: withers, sinks and spreads.
  if (m > 0.) { float e = smoothstep(0., 1., m); p.y = mix(p.y, .04 + p.y * .12, e); p.xz *= 1. + .6 * e; }
}
`;

const FINISH = `
uniform float uTime;
varying float vGlow, vDeath, vPart, vSplit, vWave, vCut, vPulse; varying vec3 vLocal;
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;

export interface Clock { value: number }

function animate(m: T.Material, clock: Clock, shadow: boolean, key: string): void {
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s) => {
    s.uniforms["uTime"] = clock;
    s.vertexShader = BEND + s.vertexShader
      .replace("#include <beginnormal_vertex>", shadow ? "#include <beginnormal_vertex>" : "#include <beginnormal_vertex>\nvec3 pD = position; bend(pD, objectNormal);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (shadow ? "vec3 nD = vec3(0., 1., 0.); bend(transformed, nD);" : "transformed = pD;"));
    s.fragmentShader = FINISH + s.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      float grain_ = noise(vLocal * 9.);
      float fade_ = clamp((vDeath - .25) / .6, 0., 1.);
      if (grain_ < fade_ || vCut > .45 + .5 * grain_) discard;`);
    if (shadow) return;
    s.fragmentShader = s.fragmentShader
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float fresnel_ = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.);
        float angle_ = atan(vLocal.z, vLocal.x);
        if (vPart < .5) {
          // Bell: radial canals, the glowing rim and spots that shine at the top.
          float canal_ = pow(abs(cos(angle_ * 8.)), 60.) * smoothstep(.15, .8, vWave);
          float edge_ = smoothstep(.88, 1., vWave);
          float spot_ = smoothstep(.72, .8, noise(vLocal * 16.)) * (1. - smoothstep(.3, .7, vWave));
          totalEmissiveRadiance += vec3(1., .05, .14) * (.12 + fresnel_ * .9 + canal_ * 1.4 + edge_ * 1.5 + spot_ * .9) * (1. + .5 * vPulse);
          diffuseColor.a = clamp(.16 + fresnel_ * .55 + canal_ * .35 + edge_ * .4 + spot_ * .3, 0., .92);
        } else if (vPart < 1.5) {
          // Tentacle: lights that run from the root to the tip.
          float light_ = pow(max(0., sin(vWave * 34. - uTime * 7.)), 8.);
          totalEmissiveRadiance += vec3(1., .12, .22) * (.2 + light_ * 2.4);
          diffuseColor.a = (.45 + light_ * .5) * (1. - vWave * .45);
        } else if (vPart < 2.5) {
          totalEmissiveRadiance += vec3(1., .08, .18) * (.25 + fresnel_ * .8);
          diffuseColor.a = .3 + fresnel_ * .45;
        } else {
          totalEmissiveRadiance += diffuseColor.rgb * vGlow * (1. + .3 * vPulse);
        }
        totalEmissiveRadiance += vec3(1., .2, .3) * 2. * fade_ * step(grain_, fade_ + .1);
        diffuseColor.a *= 1. - fade_ * .7;`);
  };
}

export function buildJellyfish(count: number, clock: Clock, environment: T.Texture) {
  const state = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const jelly = mergeGeometries([bell(), ...tentacles(), ...arms()]), inside = mergeGeometries([eye(), ...youngOnes()]);
  const meshes = [jelly, inside].map((g, i) => {
    g.setAttribute("aState", state);
    const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, envMap: environment, envMapIntensity: 0.8, roughness: 0.15, transparent: i === 0, depthWrite: i !== 0 });
    const shadow = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    animate(material, clock, false, "jellyfish" + i); animate(shadow, clock, true, "jellyfish-shadow" + i);
    const mesh = new T.InstancedMesh(g, material, count);
    mesh.customDepthMaterial = shadow; mesh.castShadow = true; mesh.frustumCulled = false; mesh.renderOrder = i === 0 ? 1 : 0;
    return mesh;
  });
  const triangleCount = (g: T.BufferGeometry) => (g.index ? g.index.count : g.getAttribute("position").count) / 3;
  return { meshes, state, triangles: triangleCount(jelly) + triangleCount(inside) };
}
