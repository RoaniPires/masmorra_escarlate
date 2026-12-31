import * as T from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { relief } from "../noise";

/*
 * The Scarlet Scarab: a beetle the size of a cart, with the iridescent carapace of the Storm. In front of
 * the head, the polished shovel it pushes with: it reflects shots. When it shoves, it half opens its wings
 * and shows the glow inside. Without the shovel it is wounded: the carapace cracks and lights up, and it
 * starts to bite.
 */

const { clamp } = T.MathUtils;
const hex = (h: string) => new T.Color(h);

/** aPart.x: 0 carapace, 1 flesh, 2 dark chitin, 3 glow, 4 bone, 5 shovel, 6 shovel rim. */
const PART = { shell: 0, flesh: 1, chitin: 2, glow: 3, bone: 4, shovel: 5, rim: 6 };
/** aRegion: 0 body, 1 leg, 2 head and shovel, 3 elytron (aSide says which), 4 antenna. */
const REGION = { body: 0, leg: 1, head: 2, elytron: 3, antenna: 4 };
type Paint = (p: T.Vector3, c: T.Color) => number;

function tint(g: T.BufferGeometry, part: number, region: number, paint: Paint, side = 0, wave?: (p: T.Vector3) => number) {
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  if (!g.index) { g.deleteAttribute("normal"); g = mergeVertices(g, 1e-5); g.computeVertexNormals(); }
  const pos = g.getAttribute("position"), n = pos.count, colors = new Float32Array(n * 3), data = new Float32Array(n * 2), regions = new Float32Array(n), sides = new Float32Array(n * 2);
  const p = new T.Vector3(), c = new T.Color();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i);
    data.set([part, paint(p, c)], i * 2); c.toArray(colors, i * 3); regions[i] = region; sides.set([side, wave ? wave(p) : 0], i * 2);
  }
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.setAttribute("aPart", new T.BufferAttribute(data, 2));
  g.setAttribute("aRegion", new T.BufferAttribute(regions, 1));
  g.setAttribute("aSide", new T.BufferAttribute(sides, 2));
  return g;
}

function blob(center: T.Vector3, scale: T.Vector3, detail: number, radius: (d: T.Vector3) => number, filter?: (d: T.Vector3) => boolean) {
  const smoothGeometry = new T.SphereGeometry(1, detail * 2, detail);
  smoothGeometry.deleteAttribute("uv"); smoothGeometry.deleteAttribute("normal");
  const g = mergeVertices(smoothGeometry, 1e-4);
  if (filter && g.index) {
    // Keeps only the triangles whose three corners pass the filter.
    const indices = g.index, pos = g.getAttribute("position"), d = new T.Vector3(), kept: number[] = [];
    for (let k = 0; k < indices.count; k += 3) {
      const a = indices.getX(k), b = indices.getX(k + 1), c = indices.getX(k + 2);
      if ([a, b, c].every((i) => filter(d.fromBufferAttribute(pos, i).clone().normalize()))) kept.push(a, b, c);
    }
    g.setIndex(kept);
  }
  const pos = g.getAttribute("position"), d = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    const r = radius(d);
    pos.setXYZ(i, center.x + d.x * r * scale.x, center.y + d.y * r * scale.y, center.z + d.z * r * scale.z);
  }
  g.computeVertexNormals();
  return g;
}

function limb(path: T.Vector3[], radius: (t: number) => number, sides = 8, segments = 12) {
  const curve = new T.CatmullRomCurve3(path, false, "catmullrom", 0.2);
  const g = new T.TubeGeometry(curve, segments, 1, sides, false), pos = g.getAttribute("position"), c = new T.Vector3(), p = new T.Vector3();
  for (let k = 0; k < pos.count; k++) {
    const t = Math.floor(k / (sides + 1)) / segments; curve.getPointAt(t, c);
    p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(radius(t)).add(c); pos.setXYZ(k, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

const shell: Paint = (p, c) => {
  c.lerpColors(hex("#0a0506"), hex("#2e1612"), clamp(0.5 + relief(p.x * 5, p.y * 5, p.z * 5, 3) * 1.6, 0, 1));
  c.lerp(hex("#4a0a10"), clamp(relief(p.x * 9 + 2, p.y * 9, p.z * 9, 2) * 2.5 - 0.3, 0, 0.6));
  return 0;
};
const chitin: Paint = (p, c) => { c.lerpColors(hex("#0c0608"), hex("#2a1418"), clamp(0.5 + relief(p.x * 8, p.y * 8, p.z * 8, 2) * 1.5, 0, 1)); return 0; };
const flesh: Paint = (p, c) => { c.lerpColors(hex("#2a0408"), hex("#7a1018"), clamp(0.5 + relief(p.x * 7, p.y * 7, p.z * 7, 2) * 1.5, 0, 1)); return 0.1; };

/** The top of the back, where the two hard wings meet. */
const SEAM = new T.Vector3(0, 1.18, -0.25);

function body() {
  const pieces: T.BufferGeometry[] = [];
  // The elytra: two domed shells with fine grooves, which open along the seam in the middle.
  for (const side of [-1, 1]) {
    // Crooked: one side larger than the other, full of lumps.
    const g = blob(new T.Vector3(0, 0.62, -0.25), new T.Vector3(side < 0 ? 1.04 : 0.94, side < 0 ? 0.66 : 0.58, 1.18), 40,
      (d) => 1 - 0.012 * Math.abs(Math.sin(d.x * 26)) + 0.05 * Math.max(0, -d.z - 0.6) + relief(d.x * 2.2 + side, d.y * 2.2, d.z * 2.2, 3) * 0.1,
      (d) => d.y > -0.25 && d.x * side >= -0.001);
    pieces.push(tint(g, PART.shell, REGION.elytron, shell, side));
  }
  // The pronotum: the chest shield, smooth and higher in front.
  pieces.push(tint(blob(new T.Vector3(0, 0.74, 0.78), new T.Vector3(0.78, 0.42, 0.5), 32, (d) => 1 + 0.08 * Math.max(0, d.y) * Math.max(0, d.z), (d) => d.y > -0.3), PART.shell, REGION.body, shell));
  // The belly underneath, of dark segmented flesh.
  pieces.push(tint(blob(new T.Vector3(0, 0.5, -0.15), new T.Vector3(0.86, 0.3, 1.15), 28, (d) => 1 - 0.04 * Math.abs(Math.sin(d.z * 14))), PART.flesh, REGION.body, flesh));
  pieces.push(tint(blob(new T.Vector3(0, 0.55, 0.75), new T.Vector3(0.62, 0.28, 0.42), 20, () => 1), PART.chitin, REGION.body, chitin));
  // The head, low, behind the shovel, with two glowing eyes.
  pieces.push(tint(blob(new T.Vector3(0, 0.6, 1.05), new T.Vector3(0.4, 0.24, 0.28), 20, () => 1), PART.chitin, REGION.head, chitin));
  for (const side of [-1, 1]) {
    pieces.push(tint(new T.SphereGeometry(0.07, 14, 10).scale(1, 0.8, 1).translate(side * 0.32, 0.66, 1.12), PART.glow, REGION.head, (_p, c) => { c.set("#ff4a2a"); return 2.2; }));
  }
  // Lumps of flesh and parasite eyes sprouting from the carapace, looking everywhere.
  const center = new T.Vector3(0, 0.62, -0.25), d = new T.Vector3(), random = (k: number) => { const x = Math.sin(k * 91.7 + 13.1) * 43758.5; return x - Math.floor(x); };
  for (let k = 0; k < 22; k++) {
    d.set(random(k) * 2 - 1, 0.25 + random(k + 50) * 0.75, random(k + 99) * 2 - 1.2).normalize();
    const side = d.x < 0 ? -1 : 1;
    const radius = 1 + relief(d.x * 2.2 + side, d.y * 2.2, d.z * 2.2, 3) * 0.1;
    const point = new T.Vector3(d.x * radius * (side < 0 ? 1.04 : 0.94), d.y * radius * (side < 0 ? 0.66 : 0.58), d.z * radius * 1.18).add(center);
    if (k < 8) {
      const r = 0.1 + random(k + 7) * 0.1;
      pieces.push(tint(blob(point, new T.Vector3(r, r * 0.8, r), 10, (q) => 1 + relief(q.x * 3 + k, q.y * 3, q.z * 3, 1) * 0.25), PART.flesh, REGION.body, flesh));
    } else {
      const r = 0.035 + random(k + 3) * 0.05, gaze = d.clone().add(new T.Vector3(random(k + 5) - 0.5, 0, random(k + 6) - 0.5)).normalize();
      pieces.push(tint(blob(point, new T.Vector3(r * 1.5, r * 1.3, r * 1.5), 6, () => 1), PART.flesh, REGION.body, flesh));
      const eyeCenter = point.clone().addScaledVector(d, r * 0.6);
      pieces.push(tint(new T.SphereGeometry(r, 12, 8).translate(eyeCenter.x, eyeCenter.y, eyeCenter.z), PART.glow, REGION.body, (p, c) => {
        const f = p.clone().sub(eyeCenter).normalize().dot(gaze);
        if (f > 0.85) { c.set("#050000"); return 0; }
        if (f > 0.55) { c.set("#ff3a1a"); return 1.8; }
        c.set("#c8b090"); return 0.08;
      }));
    }
  }
  // Serrated mandibles, crossing under the shovel.
  for (const s of [-1, 1]) {
    const path = [new T.Vector3(s * 0.45, 0.45, 1.2), new T.Vector3(s * 0.95, 0.5, 1.6), new T.Vector3(s * 0.85, 0.48, 2.05), new T.Vector3(s * 0.45, 0.42, 2.25)];
    pieces.push(tint(limb(path, (t) => 0.13 * (1 - t * 0.85) + 0.02 * Math.sin(t * 9), 8, 20), PART.chitin, REGION.head, (p, c) => { chitin(p, c); if (p.z > 2.0) c.lerp(hex("#6a0a0e"), 0.8); return 0; }));
    for (let k = 0; k < 4; k++) {
      const q = new T.CatmullRomCurve3(path).getPointAt(0.35 + k * 0.13);
      pieces.push(tint(new T.ConeGeometry(0.035, 0.16, 5).rotateZ(s * Math.PI / 2).translate(q.x - s * 0.1, q.y, q.z), PART.bone, REGION.head, (_p, c) => { c.set("#c8b898"); return 0; }));
    }
  }
  return pieces;
}

/** Six spiny legs of three segments, planted on the floor. Tripod: 0, 3 and 4 together. */
function legs() {
  const pieces: T.BufferGeometry[] = [];
  const roots: [number, number][] = [[0.75, 0.62], [0.1, 0.7], [-0.6, 0.66]];
  roots.forEach(([z, rootX], k) => {
    for (const s of [-1, 1]) {
      const i = k * 2 + (s > 0 ? 0 : 1), phase = [0, 3, 4].includes(i) ? 0 : Math.PI;
      const spread = z > 0.5 ? 0.5 : z < -0.3 ? -0.45 : 0;
      // Uneven legs: some longer, others crooked.
      const crooked = 0.85 + ((i * 37) % 7) / 7 * 0.35;
      const root = new T.Vector3(s * rootX, 0.48, z);
      const knee = new T.Vector3(s * (rootX + 0.42 * crooked), 0.72 * crooked, z + spread * 0.4 + (crooked - 1) * 0.3);
      const ankle = new T.Vector3(s * (rootX + 0.72 * crooked), 0.28, z + spread * 0.8 - (crooked - 1) * 0.4);
      const foot = new T.Vector3(s * (rootX + 0.86 * crooked), 0.02, z + spread);
      const lift = (p: T.Vector3) => clamp(1 - p.y / 0.9, 0, 1) * clamp(Math.abs(p.x) - rootX, 0, 1.2);
      pieces.push(tint(limb([root, knee], (t) => 0.13 - 0.03 * t * t + 0.03 * Math.sin(t * Math.PI)), PART.chitin, REGION.leg, chitin, phase, lift));
      pieces.push(tint(limb([knee, ankle, foot], (t) => 0.095 - 0.07 * t), PART.chitin, REGION.leg, chitin, phase, lift));
      pieces.push(tint(blob(knee, new T.Vector3(0.12, 0.12, 0.12), 8, () => 1), PART.chitin, REGION.leg, chitin, phase, lift));
      for (let e = 0; e < 3; e++) {
        const t = 0.25 + e * 0.2, point = knee.clone().lerp(ankle, t);
        const thorn = new T.ConeGeometry(0.03, 0.14, 5).translate(0, 0.05, 0).rotateZ(-s * 1.2).translate(point.x, point.y, point.z);
        pieces.push(tint(thorn, PART.chitin, REGION.leg, chitin, phase, lift));
      }
    }
  });
  return pieces;
}

/** Antennae like whips: long, crooked and full of knots. */
function antennae() {
  const pieces: T.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const path = [new T.Vector3(s * 0.22, 0.7, 1.15), new T.Vector3(s * 0.5, 1.1, 1.3), new T.Vector3(s * 0.85, 1.25, 1.1), new T.Vector3(s * 1.15, 1.05, 0.7)];
    const wave = (p: T.Vector3) => clamp(Math.abs(p.x) / 1.15, 0, 1);
    pieces.push(tint(limb(path, (t) => (0.028 - 0.02 * t) * (1 + 0.35 * Math.abs(Math.sin(t * 40))), 6, 40), PART.chitin, REGION.antenna, chitin, s, wave));
  }
  return pieces;
}

export function sculptBody() {
  return mergeGeometries([...body(), ...legs(), ...antennae()]);
}

/** The shovel: a curved fan in front of the head, leaning back, with a serrated rim. */
export const SHOVEL = { center: new T.Vector3(0, 0.62, 1.55), width: 1.8, height: 1.1 };

export function sculptShovel() {
  const { center, width, height } = SHOVEL, pieces: T.BufferGeometry[] = [];
  const U = 64, V = 20, pos: number[] = [], indices: number[] = [];
  const point = (u: number, v: number, slack: number) => {
    // u goes from -1 to 1 around the fan; v from 0 (base) to 1 (rim).
    const a = u * 1.25, tooth = v > 0.999 ? 0.07 * Math.max(0, Math.sin(u * 22 * Math.PI)) - 0.12 * Math.max(0, relief(u * 4, 1, 0, 2) * 3 - 0.3) : 0;
    const r = v * (1 + tooth) + slack;
    const x = Math.sin(a) * r * width / 2, y = (Math.cos(a) * r) * height - 0.1;
    // Concave like a spoon, and leaning back.
    // Grooves leaving the middle, and the rim gnawed and uneven.
    const z = -0.25 * (x * x + (y * 0.6) ** 2) - y * 0.35 + 0.03 * Math.sin(u * 14) * v + relief(x * 3, y * 3, 0, 2) * 0.05;
    return new T.Vector3(x, y + center.y - 0.35, z + center.z);
  };
  for (const face of [0, 1]) {
    const base = pos.length / 3, thickness = face ? -0.05 : 0;
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const p = point(i / U * 2 - 1, j / V, 0); pos.push(p.x, p.y, p.z + thickness);
    }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
      const a = base + j * (U + 1) + i, b = a + U + 1;
      if (face) indices.push(a, b, a + 1, b, b + 1, a + 1); else indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(indices); g.computeVertexNormals();
  pieces.push(tint(g, PART.shovel, REGION.head, (p, c) => { shell(p, c); c.lerp(hex("#5a1a12"), clamp(relief(p.x * 6, p.y * 6, 1, 2) * 2, 0, 0.5)); return 0; }));
  // The huge eye in the middle of the shovel, lidless and wet, with flesh around it.
  const middle = point(0, 0.42, 0).add(new T.Vector3(0, 0, 0.06)), front = new T.Vector3(0, -0.25, 1).normalize();
  pieces.push(tint(blob(middle.clone().add(new T.Vector3(0, 0, -0.04)), new T.Vector3(0.3, 0.22, 0.12), 14, (q) => 1 + relief(q.x * 4, q.y * 4, q.z * 4, 1) * 0.2), PART.flesh, REGION.head, flesh));
  pieces.push(tint(new T.SphereGeometry(0.19, 36, 24).scale(1, 0.85, 0.75).translate(middle.x, middle.y, middle.z + 0.04), PART.glow, REGION.head, (p, c) => {
    const q = p.clone().sub(middle).normalize(), f = q.dot(front), x = Math.abs(q.x);
    if (f > 0.8 && x < 0.08 + (f - 0.8) * 0.3) { c.set("#050000"); return 0; }
    if (f > 0.6) { c.lerpColors(hex("#ff6a1a"), hex("#8a0808"), 1 - clamp((f - 0.6) / 0.35, 0, 1)); return 1.1; }
    c.lerpColors(hex("#a88a78"), hex("#5a1010"), clamp(-f + 0.5 + relief(p.x * 20, p.y * 20, p.z * 20, 1), 0, 1)); return 0;
  }));
  // The thick rim of dark chitin, following the serration.
  const hoop: T.Vector3[] = [];
  for (let i = 0; i <= 96; i++) hoop.push(point(i / 96 * 2 - 1, 1, 0.005));
  pieces.push(tint(limb(hoop, () => 0.04, 6, 192), PART.rim, REGION.head, chitin));

  return mergeGeometries(pieces);
}

const BEND = `
attribute vec2 aPart, aSide; attribute float aRegion, aDeath; attribute vec4 aState, aShield; uniform float uTime;
varying float vGlow, vPart, vWounded, vFlash, vBroken, vSpread, vDeath; varying vec3 vLocal; varying vec2 vHit;
void bend(inout vec3 p, inout vec3 n) {
  float region = floor(aRegion + .5), t = uTime + aState.x * 20., walking = aState.y, shove = aState.z, wounded = aState.w;
  vPart = floor(aPart.x + .5); vLocal = p; vWounded = wounded; vFlash = aShield.x; vBroken = aShield.y; vHit = aShield.zw;
  vGlow = aPart.y * (1. + .35 * sin(t * 3. + p.x * 5.));
  float e = sin(clamp(shove, 0., 1.) * 3.1416);
  // The step follows the speed: each cycle moves 0.7 tile (1.8 tiles/s healthy, 1 wounded).
  float stride = t * (16.2 - 7.2 * wounded);
  // The elytra half open when it shoves, and tremble.
  vSpread = 0.;
  if (region == 3.) {
    float spread = e * (.35 + .05 * sin(t * 60.)) + .04 * wounded;
    vSpread = spread;
    vec3 o = vec3(0., ${SEAM.y.toFixed(3)}, ${SEAM.z.toFixed(3)});
    vec3 q = p - o; float a = -aSide.x * spread, c = cos(a), s = sin(a);
    q.xy = mat2(c, s, -s, c) * q.xy; q.z -= spread * .2 * (q.z + 1.);
    p = q + o; n.xy = mat2(c, s, -s, c) * n.xy;
  }
  // Tripod step: one trio of legs rises and moves ahead while the other supports.
  if (region == 1.) {
    float f = stride + aSide.x;
    // In the air the foot goes ahead; on the floor it goes back, pushing the body.
    p.y += max(0., sin(f)) * .22 * walking * aSide.y;
    p.z -= cos(f) * .35 * walking * aSide.y;
  } else {
    p.y += .025 * abs(sin(stride)) * walking + .008 * sin(t * 2.);
    p.x += .02 * sin(stride) * walking * smoothstep(.3, 1.2, p.y);
  }
  // Antennae: they sway slowly and bristle during the shove.
  if (region == 4.) { p.x += aSide.y * aSide.y * (.05 * sin(t * 2.3 + aSide.x) + aSide.x * .1 * e); p.z += aSide.y * .08 * sin(t * 1.7 + aSide.x); }
  // The shove: lowers the head and charges with the shovel.
  if (region == 2. || region == 4.) { p.z += e * .45; p.y -= e * .08; }
  else if (region != 1.) p.z += e * .2;
  // Wounded: drags the body, and the head hangs.
  if (region != 1.) p.y -= wounded * .08;
  #ifdef SHOVEL_
    float q = vBroken; p.y -= q * q * 1.2; p.z += q * .8; p.x *= 1. + q * .2;
  #endif
  // Dying: the legs curl up trembling, the antennae fall and it tips onto its back.
  float m = aDeath; vDeath = m;
  if (m > 0.) {
    float curl = smoothstep(0., .45, m), tremble = 1. - smoothstep(.35, .7, m);
    if (region == 1.) {
      p = mix(p, vec3(sign(p.x) * .55, .5, p.z * .6), curl * aSide.y * .8);
      p.y += curl * .3 * aSide.y;
      p.x += sin(t * 45. + aSide.x * 3. + p.z * 9.) * .04 * aSide.y * tremble;
    }
    if (region == 4.) p.y -= curl * .3 * aSide.y;
    float tip = smoothstep(.25, .65, m);
    float a = tip * 2.7, c = cos(a), s = sin(a);
    vec3 q = p - vec3(0., .45, 0.);
    q.xy = mat2(c, s, -s, c) * q.xy;
    p = q + vec3(0., .45 + tip * .4, 0.);
    n.xy = mat2(c, s, -s, c) * n.xy;
  }
}
`;

const FINISH = `
varying float vGlow, vPart, vWounded, vFlash, vBroken, vSpread, vDeath; varying vec3 vLocal; varying vec2 vHit;
uniform float uTime;
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
/* Iridescence: the color changes with the angle, like a thin film. */
vec3 iridescence(float k) {
  // Just an oily sheen over the dark chitin: wine and dirty violet.
  float t = fract(k) * 2.;
  return t < 1. ? mix(vec3(.35, .03, .05), vec3(.22, .05, .25), t) : mix(vec3(.22, .05, .25), vec3(.35, .03, .05), t - 1.);
}
`;

export interface Clock { value: number }

function animate(m: T.Material, clock: Clock, shadow: boolean, key: string, shield: boolean): void {
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s) => {
    s.uniforms["uTime"] = clock;
    const define = shield ? "#define SHOVEL_\n" : "";
    s.vertexShader = define + BEND + s.vertexShader
      .replace("#include <beginnormal_vertex>", shadow ? "#include <beginnormal_vertex>" : "#include <beginnormal_vertex>\nvec3 pD = position; bend(pD, objectNormal);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (shadow ? "vec3 nD = vec3(0., 1., 0.); bend(transformed, nD);" : "transformed = pD;"));
    s.fragmentShader = define + FINISH + s.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      // The part comes interpolated: round it before comparing.
      float part_ = floor(vPart + .5);
      // After tipping over, it turns to ember and ash.
      float ash_ = noise(vLocal * 10.), fade_ = clamp((vDeath - .6) / .4, 0., 1.);
      if (ash_ < fade_) discard;
      #ifdef SHOVEL_
        if (hash(floor(vLocal * 9.)) < (vBroken - .25) * 1.5) discard;
      #endif`);
    if (shadow) return;
    s.fragmentShader = s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        float shiny_ = (part_ == 0. || part_ == 5.) ? 1. : 0.;
        float groove_ = part_ == 0. ? pow(abs(sin(vLocal.x * 26.)), 18.) : 0.;
        if (part_ == 2. || part_ == 6.) diffuseColor.rgb *= .8 + .4 * noise(vLocal * 30.);
        if (shiny_ > .5) {
          // The color changes with the angle and a little with the place, like a beetle wing.
          float look_ = abs(dot(normalize(vNormal), normalize(vViewPosition)));
          diffuseColor.rgb = mix(diffuseColor.rgb, iridescence((1. - look_) * .8 + vLocal.z * .1), pow(1. - look_, 2.) * .35) * (1. - .4 * groove_);
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = shiny_ > .5 ? .38 + .25 * noise(vLocal * 14.) + .1 * groove_ : part_ == 1. ? .45 : .35 + .2 * noise(vLocal * 12.);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = shiny_ > .5 ? .25 : part_ == 2. || part_ == 6. ? .3 : 0.;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1., .25, .1) * vGlow;
        totalEmissiveRadiance += vec3(1., .3, .08) * 3. * fade_ * step(ash_, fade_ + .08);
        if (shiny_ > .5) {
          float edge_ = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
          totalEmissiveRadiance += vec3(.4, .03, .06) * edge_ * .3;
        }
        if (part_ == 0.) {
          // The seam between the elytra glows; more when they open.
          float seam_ = 1. - smoothstep(.0, .025 + vSpread * .1, abs(vLocal.x));
          totalEmissiveRadiance += vec3(1., .2, .08) * seam_ * (.5 + 4. * vSpread);
          // Wounded: the carapace cracks and the cracks burn.
          float crack_ = pow(1. - abs(noise(vLocal * 4.5) * 2. - 1.), 22.);
          totalEmissiveRadiance += vec3(1., .18, .04) * crack_ * (.12 + vWounded * 2.) * (.8 + .2 * sin(uTime * 3. + vLocal.z * 4.));
        }
        if (part_ == 5.) {
          float shovelCrack_ = pow(1. - abs(noise(vLocal * 5.) * 2. - 1.), 26.);
          totalEmissiveRadiance += vec3(1., .18, .04) * shovelCrack_ * .15;
          float d_ = length(vLocal.xy - vHit);
          totalEmissiveRadiance += vec3(1., .9, .7) * vFlash * (exp(-d_ * d_ * 25.) * 3. + (1. - smoothstep(.0, .05, abs(d_ - (1. - vFlash) * .7))) * 1.2);
        }`);
  };
}

/** Body and shovel in separate meshes: the shovel can break and fall by itself. */
export function createScarabs(count: number, clock: Clock, environment: T.Texture) {
  const state = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const shield = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const death = new T.InstancedBufferAttribute(new Float32Array(count), 1);
  const meshes = [sculptBody(), sculptShovel()].map((g, i) => {
    g.setAttribute("aState", state); g.setAttribute("aShield", shield); g.setAttribute("aDeath", death);
    const material = new T.MeshStandardMaterial({ vertexColors: true, envMap: environment, envMapIntensity: 1.1, side: T.DoubleSide });
    const shadow = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    animate(material, clock, false, "scarab" + i, i === 1); animate(shadow, clock, true, "scarab-shadow" + i, i === 1);
    const mesh = new T.InstancedMesh(g, material, count);
    mesh.customDepthMaterial = shadow; mesh.castShadow = true; mesh.receiveShadow = i === 0; mesh.frustumCulled = false;
    return mesh;
  });
  return { meshes, state, shield, death };
}
