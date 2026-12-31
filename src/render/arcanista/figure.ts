import * as T from "three";
import { animeHair, fringePath, drawFace, sculptHead, type Expression, FRINGE, fringeWidth, animeSkin } from "./head";

/*
 * The Arcanist, heroine of the game. Drawn for the camera above: what shows the most is the cape, the long
 * hair and the hat brim, so that is where the embroidery and the runes are. The materials are the same as
 * the monsters' (cloth, leather, metal), so she belongs to the same world.
 */

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const direction = (az: number, el: number) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);

/** A tube that narrows along a curve; with "outward", it is flattened like a lock of hair. */
function createTube(pts: T.Vector3[], width: (t: number) => number, segments = 14, sides = 8, outward?: (c: T.Vector3) => T.Vector3, flatten = 1, paint?: (t: number, c: T.Color) => void) {
  const curve = new T.CatmullRomCurve3(pts); const g = new T.TubeGeometry(curve, segments, 1, sides, false);
  const pos = g.getAttribute("position"), colors = new Float32Array(pos.count * 3), c = V(0, 0, 0), o = V(0, 0, 0), color = new T.Color();
  for (let k = 0; k < pos.count; k++) {
    const t = Math.floor(k / (sides + 1)) / segments; curve.getPointAt(t, c); o.fromBufferAttribute(pos, k).sub(c);
    if (outward) { const f = outward(c).normalize(); o.addScaledVector(f, o.dot(f) * (flatten - 1)); }
    o.multiplyScalar(width(t)).add(c); pos.setXYZ(k, o.x, o.y, o.z);
    if (paint) { paint(t, color); color.toArray(colors, k * 3); }
  }
  if (paint) g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.computeVertexNormals(); return g;
}
function at<O extends T.Object3D>(o: O, x: number, y: number, z: number): O {
  o.position.set(x, y, z);
  return o;
}

const BLUE = "#2445ad", DEEP_BLUE = "#131f5a", GOLD = "#e0a640", IVORY = "#e9dcc3", LEATHER = "#54331f", LINING = "#2a93ad", CRYSTAL = "#5ff2ff";

/** The rune circle that lights up on the floor with each cast. */
function drawRunes(): T.CanvasTexture {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
  const g2 = canvas.getContext("2d");
  if (g2) {
  g2.strokeStyle = "#fff"; g2.lineCap = "round";
  g2.lineWidth = 6; g2.beginPath(); g2.arc(128, 128, 120, 0, 7); g2.stroke(); g2.lineWidth = 3; g2.beginPath(); g2.arc(128, 128, 96, 0, 7); g2.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g2.save(); g2.translate(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108); g2.rotate(a); g2.beginPath(); g2.moveTo(-5, -6); g2.lineTo(0, 6); g2.lineTo(5, -6); if (i % 3 === 0) { g2.moveTo(-6, 0); g2.lineTo(6, 0); } g2.stroke(); g2.restore(); }
  g2.beginPath(); for (let i = 0; i <= 5; i++) { const a = (i * 2 / 5) * Math.PI * 2 - Math.PI / 2; g2.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); } g2.stroke();
  }
  return new T.CanvasTexture(canvas);
}

/** Cloth brush strokes: long stains and threads, so no fabric looks flat. */
function brush(g: CanvasRenderingContext2D, side: number, n: number, random: () => number) {
  for (let i = 0; i < n; i++) {
    const x = random() * side, y = random() * side, c = 30 + random() * 120;
    g.strokeStyle = random() > 0.5 ? `rgba(120,160,255,${0.03 + random() * 0.07})` : `rgba(4,8,40,${0.04 + random() * 0.1})`;
    g.lineWidth = 1 + random() * 7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (random() - 0.5) * 20, y + c / 2, x + (random() - 0.5) * 12, y + c); g.stroke();
  }
}
function createRandom(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function createSheet(side: number) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = side;
  const g = canvas.getContext("2d"); if (!g) throw new Error("O navegador não desenha em canvas.");
  g.lineCap = g.lineJoin = "round"; return { canvas, g };
}
function createTexture(canvas: HTMLCanvasElement) { const t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
function drawStar(g: CanvasRenderingContext2D, x: number, y: number, r: number, spots: number, inner = 0.3, rotation = 0) {
  g.beginPath(); for (let i = 0; i < spots * 2; i++) { const a = rotation + (i / (spots * 2)) * Math.PI * 2 - Math.PI / 2, k = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.closePath();
}
function drawRune(g: CanvasRenderingContext2D, x: number, y: number, r: number, rotation: number, kind: number) {
  g.save(); g.translate(x, y); g.rotate(rotation); g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r);
  if (kind % 3 === 0) { g.moveTo(-r * 0.6, -r * 0.4); g.lineTo(0, 0); g.lineTo(r * 0.6, -r * 0.4); }
  if (kind % 3 === 1) { g.moveTo(0, -r); g.lineTo(r * 0.7, -r * 0.3); g.lineTo(0, r * 0.3); }
  if (kind % 3 === 2) { g.moveTo(-r * 0.6, r * 0.5); g.lineTo(r * 0.6, -r * 0.5); }
  g.stroke(); g.restore();
}

/**
 * The cape: night blue, hem embroidered in gold and the arcane star on the back. Returns the color and
 * what glows.
 */
function paintCape() {
  const L = 768, random = createRandom(9), { canvas, g } = createSheet(L), { canvas: light, g: l } = createSheet(L);
  const sky = g.createLinearGradient(0, 0, 0, L); sky.addColorStop(0, "#3159c8"); sky.addColorStop(0.45, BLUE); sky.addColorStop(1, DEEP_BLUE);
  g.fillStyle = sky; g.fillRect(0, 0, L, L); brush(g, L, 420, random);
  l.fillStyle = "#000"; l.fillRect(0, 0, L, L);
  // Embroidered hem: two gold lines and diamonds between them.
  g.strokeStyle = GOLD; g.lineWidth = 34; g.strokeRect(26, -60, L - 52, L - 14); g.lineWidth = 7; g.strokeRect(74, -60, L - 148, L - 64);
  g.fillStyle = "#1a2c7c"; for (let k = 0; k <= 16; k++) { g.save(); g.translate(48 + (k / 16) * (L - 96), L - 74); g.rotate(Math.PI / 4); g.fillRect(-8, -8, 16, 16); g.restore(); }
  // Tiny scattered stars.
  for (let i = 0; i < 26; i++) { const x = 100 + random() * (L - 200), y = random() * (L - 150), r = 5 + random() * 8; for (const c of [g, l]) { c.fillStyle = c === g ? "#dfeaff" : "#4d86a8"; drawStar(c, x, y, r, 4, 0.25); c.fill(); } }
  // The arcane star, in gold, with the glowing ring of runes.
  const x = L / 2, y = L * 0.56;
  g.strokeStyle = GOLD; g.lineWidth = 10; g.beginPath(); g.arc(x, y, 150, 0, 7); g.stroke();
  g.fillStyle = GOLD; drawStar(g, x, y, 132, 8, 0.34); g.fill(); g.fillStyle = "#fbe3a0"; drawStar(g, x, y, 122, 4, 0.2); g.fill();
  for (const c of [g, l]) {
    c.strokeStyle = c === g ? "#8ff4ff" : "#35c8e6"; c.lineWidth = 8;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; drawRune(c, x + Math.cos(a) * 184, y + Math.sin(a) * 184, 19, a + Math.PI / 2, i); }
    c.fillStyle = c === g ? "#d8fdff" : "#4fe6ff"; c.beginPath(); c.arc(x, y, 26, 0, 7); c.fill();
  }
  // The hem in wide waves, like lace.
  g.globalCompositeOperation = "destination-out"; g.beginPath(); g.moveTo(0, L); for (let i = 0; i <= 120; i++) g.lineTo((i / 120) * L, L - 6 - 20 * (1 - Math.abs(Math.sin((i / 120) * Math.PI * 12)))); g.lineTo(L, L); g.fill();
  return { color: createTexture(canvas), light: createTexture(light) };
}

/** The brim seen from above: lit ring of runes, stitching and gold trim. */
function paintBrim() {
  const L = 512, M = L / 2, random = createRandom(21), { canvas, g } = createSheet(L), { canvas: light, g: l } = createSheet(L);
  const f = g.createRadialGradient(M, M, 60, M, M, M); f.addColorStop(0, "#132260"); f.addColorStop(0.55, BLUE); f.addColorStop(1, "#335bc9");
  g.fillStyle = f; g.fillRect(0, 0, L, L); l.fillStyle = "#000"; l.fillRect(0, 0, L, L);
  for (let i = 0; i < 260; i++) { const a = random() * 7, r = 80 + random() * 170; g.strokeStyle = random() > 0.5 ? "rgba(130,170,255,.09)" : "rgba(4,8,40,.13)"; g.lineWidth = 1 + random() * 5; g.beginPath(); g.arc(M, M, r, a, a + 0.2 + random() * 0.5); g.stroke(); }
  g.strokeStyle = GOLD; g.lineWidth = 32; g.beginPath(); g.arc(M, M, M - 16, 0, 7); g.stroke();
  g.strokeStyle = "#f7d27a"; g.lineWidth = 4; g.setLineDash([9, 9]); g.beginPath(); g.arc(M, M, M - 44, 0, 7); g.stroke(); g.setLineDash([]);
  for (const c of [g, l]) { c.strokeStyle = c === g ? "#9df6ff" : "#2fb4d2"; c.lineWidth = 9; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; drawRune(c, M + Math.cos(a) * 178, M + Math.sin(a) * 178, 22, a + Math.PI / 2, i); } }
  return { color: createTexture(canvas), light: createTexture(light) };
}

/** The cloth of the hat tip: gold stars, a spiral seam and a patch. */
function paintHatTip() {
  const L = 512, random = createRandom(33), { canvas, g } = createSheet(L);
  const f = g.createLinearGradient(0, 0, 0, L); f.addColorStop(0, "#3c66d6"); f.addColorStop(0.5, BLUE); f.addColorStop(1, DEEP_BLUE); g.fillStyle = f; g.fillRect(0, 0, L, L); brush(g, L, 300, random);
  g.strokeStyle = GOLD; g.lineWidth = 7; for (const k of [-1, 0, 1, 2]) { g.beginPath(); g.moveTo(0, L * (0.5 + k * 0.42)); g.lineTo(L, L * (0.08 + k * 0.42)); g.stroke(); }
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 3 ? "#f3cf78" : "#dff6ff"; drawStar(g, random() * L, 60 + random() * (L - 90), 12 + random() * 16, i % 3 ? 5 : 4, i % 3 ? 0.42 : 0.2); g.fill(); }
  return createTexture(canvas);
}

const NOISE = `varying vec3 vLocal;
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;

/**
 * A cloth that moves: "placeAt" says where each point goes (u and v from 0 to 1), and "floorY" is the
 * height it never goes below.
 */
function createCloth(width: number, rows: number, placeAt: (u: number, v: number, p: T.Vector3) => void, floorY = () => -9) {
  const g = new T.PlaneGeometry(1, 1, width, rows), pos = g.getAttribute("position") as T.BufferAttribute, uv = g.getAttribute("uv"), p = V(0, 0, 0);
  pos.setUsage(T.DynamicDrawUsage);
  const move = () => { const minY = floorY(); for (let i = 0; i < pos.count; i++) { placeAt(uv.getX(i), 1 - uv.getY(i), p); p.y = Math.max(p.y, minY); pos.setXYZ(i, p.x, p.y, p.z); } pos.needsUpdate = true; g.computeVertexNormals(); };
  move(); return { g, move };
}

/** Builds the Arcanist. "animate" advances the animations according to "state". */
export function buildFigure(environment: T.Texture) {
  const materials: { m: T.MeshStandardMaterial; base: T.Color; strength: number }[] = [];
  type Fabric = "cloth" | "leather" | "metal";
  const ROUGHNESS: Record<Fabric, number> = { cloth: 0.88, leather: 0.6, metal: 0.34 };
  function createMaterial(fabric: Fabric, color: string, extra: T.MeshStandardMaterialParameters = {}, lining?: string) {
    const m = new T.MeshStandardMaterial({ color, roughness: ROUGHNESS[fabric], metalness: fabric === "metal" ? 0.75 : 0, envMap: environment, envMapIntensity: fabric === "metal" ? 2.4 : 0.7, ...extra });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLocal;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocal = position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + NOISE)
        .replace("#include <color_fragment>", `#include <color_fragment>
          float grain_ = ${fabric === "cloth" ? "noise(vLocal * vec3(38., 14., 38.)) * .6 + noise(vLocal * 95.) * .4" : "noise(vLocal * 42.)"};
          diffuseColor.rgb *= .72 + .5 * grain_;
          ${lining ? `if (!gl_FrontFacing) diffuseColor.rgb = vec3(${new T.Color(lining).toArray().map((x) => x.toFixed(3)).join(",")}) * (.7 + .5 * grain_);` : ""}`)
        .replace("#include <opaque_fragment>", `
          // A little light of its own and a bluish rim on the outline: she never vanishes in the dark.
          float rim_ = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 3.);
          outgoingLight *= ${fabric === "metal" ? ".9" : ".78"};
          outgoingLight += diffuseColor.rgb * .08 + vec3(.35, .6, 1.) * rim_ * .28;
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `arcanist-${fabric}-${lining ?? ""}`;
    materials.push({ m, base: m.emissive.clone(), strength: m.emissiveIntensity }); return m;
  }
  const liso = (color: string, extra: T.MeshBasicMaterialParameters = {}) => new T.MeshBasicMaterial({ color, ...extra });
  const createPart = (g: T.BufferGeometry, m: T.Material) => { const mesh = new T.Mesh(g, m); mesh.castShadow = true; return mesh; };
  const gold = createMaterial("metal", GOLD), leather = createMaterial("leather", LEATHER), blue = createMaterial("cloth", BLUE), deepBlue = createMaterial("cloth", DEEP_BLUE), ivory = createMaterial("cloth", IVORY), flash = { value: 0 }, skin = animeSkin(flash);
  const ember = liso(CRYSTAL);

  const root = new T.Group();
  // Everything that leaves the floor when she flies: tilts and rises around the hips.
  const wholeBody = new T.Group(); root.add(wholeBody);
  const body = at(new T.Group(), 0, 0.5, 0); wholeBody.add(body);
  // The torso turns at the waist, free from the hips: in a step, shoulders and hips turn to opposite
  // sides.
  const waist = at(new T.Group(), 0, 0.09, 0), torso = at(new T.Group(), 0, -0.09, 0); waist.add(torso); body.add(waist);

  // Legs: thigh, shin and foot, to bend at the knee and at the ankle. Leather boots with a gold toe cap.
  const THIGH = 0.3, SHIN = 0.3, SOLE = 0.055;
  const legs = [-1, 1].map((l) => {
    const thigh = at(new T.Group(), 0.07 * l, 0.5, 0), shin = at(new T.Group(), 0, -THIGH, 0), foot = at(new T.Group(), 0, -SHIN, 0); thigh.add(shin); shin.add(foot); wholeBody.add(thigh);
    thigh.add(at(createPart(new T.CylinderGeometry(0.064, 0.05, THIGH, 14), ivory), 0, -THIGH / 2, 0));
    shin.add(createPart(new T.SphereGeometry(0.052, 14, 10), leather));
    const bootProfile = [[0.034, -SHIN], [0.035, -0.24], [0.05, -0.13], [0.054, -0.06], [0.064, 0.015], [0.066, 0.03]].map(([x = 0, y = 0]) => new T.Vector2(x, y));
    shin.add(createPart(new T.LatheGeometry(bootProfile, 18), leather));
    const rim = at(createPart(new T.TorusGeometry(0.065, 0.009, 6, 20), gold), 0, 0.03, 0); rim.rotation.x = Math.PI / 2; shin.add(rim);
    const kneecap = at(createPart(new T.SphereGeometry(0.036, 12, 8), gold), 0, 0.0, 0.043); kneecap.scale.set(0.9, 1.2, 0.5); shin.add(kneecap);
    const chest = at(createPart(new T.SphereGeometry(0.05, 16, 10), leather), 0, -0.018, 0.045); chest.scale.set(0.86, 0.72, 1.7); foot.add(chest);
    const heel = at(createPart(new T.CylinderGeometry(0.03, 0.026, 0.045, 10), leather), 0, -0.033, -0.022); foot.add(heel);
    const toeCap = at(createPart(new T.SphereGeometry(0.03, 12, 8), gold), 0, -0.024, 0.108); toeCap.scale.set(1, 0.8, 1); foot.add(toeCap);
    return { thigh, shin, foot, side: l };
  });

  // Tight bodice, with an ivory front and gold laces.
  const profile = [[0.13, 0], [0.118, 0.06], [0.105, 0.12], [0.125, 0.22], [0.135, 0.29], [0.1, 0.36], [0.05, 0.4]].map(([r = 0, y = 0]) => new T.Vector2(r, y));
  const bodice = createPart(new T.LatheGeometry(profile, 28), deepBlue); bodice.scale.z = 0.82; torso.add(bodice);
  const chest = createPart(new T.LatheGeometry(profile.slice(1, 6).map((p) => new T.Vector2(p.x + 0.006, p.y)), 10, -0.42, 0.84), ivory); chest.scale.z = 0.84; torso.add(chest);
  const onChest = (x: number, y: number) => { const r = 0.013 + T.MathUtils.lerp(y < 0.12 ? 0.118 : 0.105, y < 0.12 ? 0.105 : 0.125, y < 0.12 ? (y - 0.06) / 0.06 : (y - 0.12) / 0.1); return V(x, y, Math.sqrt(Math.max(0, r * r - x * x)) * 0.84); };
  for (let i = 0; i < 4; i++) for (const l of [-1, 1]) { const y = 0.075 + i * 0.045; torso.add(createPart(createTube([onChest(-0.034 * l, y), onChest(0, y + 0.0225), onChest(0.034 * l, y + 0.045)], () => 0.0052, 8, 6), gold)); }
  const belt = at(createPart(new T.TorusGeometry(0.128, 0.021, 8, 28), leather), 0, 0.045, 0); belt.rotation.x = Math.PI / 2; belt.scale.y = 0.84; body.add(belt);
  const buckle = at(createPart(new T.TorusGeometry(0.03, 0.009, 6, 4), gold), 0, 0.045, 0.125); buckle.rotation.z = Math.PI / 4; body.add(buckle);
  const pouch = at(createPart(new T.SphereGeometry(0.05, 12, 10), leather), 0.14, -0.01, 0.03); pouch.scale.set(0.8, 1, 0.9); body.add(pouch);
  const flask = at(new T.Mesh(new T.SphereGeometry(0.028, 12, 10), liso("#c46bff")), -0.14, 0, 0.06); body.add(flask);
  body.add(at(createPart(new T.CylinderGeometry(0.011, 0.013, 0.035, 8), ivory), -0.14, 0.035, 0.06));

  let t = 0, stride = 0, blinkTimer = 2, walk = 0, lean = 0, run = 0, previousTurn = 0, gust = 0, tread = 0, flight = 0;

  /**
   * A spring: chases the target, overshoots a little and comes back. It makes hair and cloth arrive after
   * the body.
   */
  const createSpring = (strength: number, damping: number) => { let x = 0, v = 0; return (target: number, dt: number) => { v += ((target - x) * strength - v * damping) * dt; x += v * dt; return x; }; };
  const capeSpring = createSpring(70, 7), hairSpring = createSpring(85, 7), sideSpring = createSpring(75, 6.5), headSpring = createSpring(140, 13), torsoSpring = createSpring(110, 13), flightSpring = createSpring(55, 11);
  let capeLift = 0, hairLift = 0, sideLag = 0;

  /** How far the thigh on that side is in front (positive) or behind: it pushes the skirt. */
  const push = (side: number) => { const f = Math.sin(stride) * tread; return Math.max(0, side > 0 ? -f : f) * Math.min(1, Math.abs(side) * 2 + 0.3); };

  // The skirt: open in front, pleated, longer in the back.
  const capeArt = paintCape();
  const skirtMaterial = createMaterial("cloth", "#ffffff", { map: capeArt.color, side: T.DoubleSide, alphaTest: 0.5 }, "#8c7f9e");
  const skirt = createCloth(48, 9, (u, v, p) => {
    const a = 0.42 + u * (Math.PI * 2 - 0.84), back = (1 - Math.cos(a)) / 2, pleat = Math.sin(u * 58) * 0.055 * v;
    const r = (0.125 + 0.17 * v ** 0.8) * (1 + pleat) + Math.sin(t * 3 + u * 9 + stride) * (0.012 + 0.02 * walk) * v;
    p.set(Math.sin(a) * r + sideLag * v * 0.09, 0.05 - v * (0.36 + 0.15 * back), Math.cos(a) * r * 0.92 - v * v * (0.05 * capeLift + 0.035 * Math.sin(stride * 2 - v * 2.5) * walk + 0.1 * flight) + push(Math.sin(a)) * v * (Math.cos(a) > 0 ? 0.24 : 0.1));
    // Sitting on the staff, the front of the skirt follows the thighs.
    const lap = flight * Math.max(0, Math.cos(a) + 0.35) * v; p.z += lap * 0.3; p.y += lap * 0.26;
  }, () => 0.03 - body.position.y - 0.4 * flight);
  const skirtMesh = createPart(skirt.g, skirtMaterial); skirtMesh.frustumCulled = false; body.add(skirtMesh);

  // The cape: attached to the shoulders, with the arcane star on the back. It is what shows the most from
  // above.
  const capeMaterial = createMaterial("cloth", "#ffffff", { map: capeArt.color, emissive: "#ffffff", emissiveMap: capeArt.light, emissiveIntensity: 0.9, side: T.DoubleSide, alphaTest: 0.5 }, LINING);
  const cape = createCloth(44, 20, (u, v, p) => {
    const w = u * 2 - 1, a = Math.PI + w * (1.5 - 0.25 * v), loose = v * v;
    const r = 0.155 + 0.05 * smooth(0, 0.12, v) + 0.24 * v + 0.05 * v * Math.sin(w * 11 + Math.sin(w * 4)) + 0.03 * v * Math.sin(t * 2.2 - v * 4 + w * 3);
    // The wave starts at the shoulders and travels to the hem; the flight comes from the spring, so the
    // cape rises and falls late.
    const wave = (Math.sin(stride * 2 - v * 5) * 0.045 + Math.sin(stride - v * 3.5 + w * 2.5) * 0.055) * v * walk, side = Math.sin(stride - v * 4) * 0.07 * v * walk;
    p.set(Math.sin(a) * r * (1 + (0.12 * walk + 0.1 * flight) * v) + sideLag * loose * 0.42 + side, 0.375 - 0.03 * Math.abs(w) - v * 0.94 + loose * 0.3 * Math.max(0, capeLift) + wave, Math.cos(a) * r * 0.9 - loose * (0.06 + 0.4 * capeLift + 0.12 * gust));
  }, () => 0.03 - body.position.y - 0.4 * flight);
  const capeMesh = createPart(cape.g, capeMaterial); capeMesh.frustumCulled = false; torso.add(capeMesh);

  // High collar, brooch and the gold shoulder guard in three plates, on one side only.
  const collar = createPart(new T.LatheGeometry([[0.085, 0.36], [0.115, 0.41], [0.15, 0.47], [0.158, 0.475]].map(([r = 0, y = 0]) => new T.Vector2(r, y)), 24, 0.75, Math.PI * 2 - 1.5), createMaterial("cloth", BLUE, { side: T.DoubleSide }, LINING)); torso.add(collar);
  const trim = createPart(new T.TorusGeometry(0.157, 0.009, 6, 28, Math.PI * 2 - 1.5), gold); trim.rotation.set(Math.PI / 2, 0, Math.PI / 2 + 0.75); trim.position.y = 0.475; torso.add(trim);
  torso.add(at(createPart(new T.TorusGeometry(0.03, 0.01, 6, 16), gold), 0, 0.345, 0.125)); torso.add(at(new T.Mesh(new T.OctahedronGeometry(0.026, 0), ember), 0, 0.345, 0.13));
  const silver = createMaterial("metal", "#aebbdc");
  for (let i = 0; i < 3; i++) {
    const plate = new T.Group(), r = 0.1 - i * 0.012, shell = createPart(new T.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), silver), rim = createPart(new T.TorusGeometry(r * 0.955, 0.0075, 6, 26), gold);
    rim.rotation.x = Math.PI / 2; rim.position.y = r * 0.3; plate.add(shell, rim); plate.scale.set(1, 0.7, 1.15); plate.position.set(0.145 + i * 0.032, 0.315 - i * 0.05, 0); plate.rotation.z = -0.5 - i * 0.28; torso.add(plate);
  }

  // Arms: tight sleeve that opens like a bell, with a light lining, and a leather glove.
  const createArm = (l: number) => {
    const shoulder = at(new T.Group(), 0.14 * l, 0.32, 0);
    shoulder.add(at(createPart(new T.SphereGeometry(0.055, 12, 10), blue), 0, 0, 0));
    shoulder.add(at(createPart(new T.CylinderGeometry(0.046, 0.038, 0.16, 12), blue), 0, -0.08, 0));
    const elbow = at(new T.Group(), 0, -0.15, 0); shoulder.add(elbow); elbow.add(createPart(new T.SphereGeometry(0.04, 12, 8), blue));
    const bell = new T.CylinderGeometry(0.04, 0.09, 0.15, 24, 4, true), ps = bell.getAttribute("position");
    for (let k = 0; k < ps.count; k++) { const x = ps.getX(k), y = ps.getY(k), z = ps.getZ(k), a = Math.atan2(x, z), b = 0.5 - y / 0.15; ps.setXYZ(k, x * (1 + 0.1 * b * Math.sin(a * 6)), y - 0.05 * b * Math.max(0, -Math.cos(a)), z * (1 + 0.1 * b * Math.sin(a * 6)) - 0.03 * b); }
    bell.computeVertexNormals(); elbow.add(at(createPart(bell, createMaterial("cloth", BLUE, { side: T.DoubleSide }, LINING)), 0, -0.065, 0));
    const cuff = at(createPart(new T.TorusGeometry(0.043, 0.01, 6, 18), gold), 0, 0.012, 0); cuff.rotation.x = Math.PI / 2; elbow.add(cuff);
    elbow.add(at(createPart(new T.CylinderGeometry(0.027, 0.021, 0.12, 12), leather), 0, -0.084, 0));
    const hand = at(new T.Group(), 0, -0.158, 0); elbow.add(hand);
    const palm = createPart(new T.SphereGeometry(0.03, 14, 10), skin); palm.scale.set(0.62, 1.05, 0.95); hand.add(palm);
    for (let k = 0; k < 4; k++) { const z = 0.019 - k * 0.0125, c = k === 0 || k === 3 ? 0.9 : 1; hand.add(createPart(createTube([V(0, -0.02, z), V(-0.003 * l, -0.042 * c, z), V(-0.013 * l, -0.06 * c, z), V(-0.024 * l, -0.068 * c, z)], (t2) => 0.0078 - 0.002 * t2, 8, 7), skin)); }
    hand.add(createPart(createTube([V(-0.004 * l, 0.004, 0.022), V(-0.012 * l, -0.014, 0.036), V(-0.02 * l, -0.034, 0.036)], (t2) => 0.0088 - 0.002 * t2, 8, 7), skin));
    const cuffBand = at(createPart(new T.TorusGeometry(0.0225, 0.005, 6, 16), gold), 0, -0.14, 0); cuffBand.rotation.x = Math.PI / 2; elbow.add(cuffBand);
    torso.add(shoulder); return { shoulder, elbow };
  };
  const { shoulder: leftArm, elbow: leftElbow } = createArm(1), { shoulder: rightArm, elbow: rightElbow } = createArm(-1);

  // The staff: twisted wood, a gold moon and the crystal floating in the middle of it.
  const staff = at(new T.Group(), 0, -0.16, 0); rightElbow.add(staff);
  staff.add(createPart(createTube([V(0, -0.45, 0), V(0.012, -0.2, 0.008), V(-0.01, 0.1, -0.008), V(0.012, 0.35, 0.006), V(0, 0.58, 0)], (k) => 0.019 - 0.004 * k + 0.003 * Math.sin(k * 40), 40, 9), leather));
  const ribbon: T.Vector3[] = []; for (let i = 0; i <= 50; i++) ribbon.push(V(Math.sin(i * 0.6) * 0.023, 0.02 + i * 0.0035, Math.cos(i * 0.6) * 0.023));
  staff.add(createPart(createTube(ribbon, () => 0.006, 90, 5), blue));
  const claw = at(new T.Group(), 0, 0.72, 0); staff.add(claw);
  const moon = createPart(new T.TorusGeometry(0.125, 0.02, 8, 36, Math.PI * 1.5), gold); const pl = moon.geometry.getAttribute("position");
  for (let k = 0; k < pl.count; k++) { const x = pl.getX(k), y = pl.getY(k), a = (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2), f = Math.sin((a / (Math.PI * 1.5)) * Math.PI) ** 0.6, r = Math.hypot(x, y); const n = 0.125 + (r - 0.125) * (0.2 + 1.5 * f); pl.setXYZ(k, Math.cos(a) * n, Math.sin(a) * n, pl.getZ(k) * (0.3 + 0.9 * f)); }
  moon.geometry.computeVertexNormals(); moon.rotation.z = Math.PI * 0.75; claw.add(moon);
  claw.add(at(createPart(new T.CylinderGeometry(0.026, 0.02, 0.05, 10), gold), 0, -0.14, 0));
  const crystalMaterial = new T.MeshStandardMaterial({ color: "#7fefff", emissive: "#25b8d8", emissiveIntensity: 1.5, roughness: 0.12, envMap: environment, envMapIntensity: 1.6, flatShading: true });
  const crystal = new T.Mesh(new T.OctahedronGeometry(0.058, 0), crystalMaterial); crystal.scale.y = 1.65; claw.add(crystal);
  const splinters = [0, 1, 2].map((i) => { const c = new T.Mesh(new T.OctahedronGeometry(0.014, 0), crystalMaterial); c.scale.y = 1.8; c.userData["fase"] = (i / 3) * Math.PI * 2; claw.add(c); return c; });
  const halo = createSheet(64); const haloGradient = halo.g.createRadialGradient(32, 32, 0, 32, 32, 32); haloGradient.addColorStop(0, "rgba(150,245,255,.6)"); haloGradient.addColorStop(0.3, "rgba(70,200,240,.2)"); haloGradient.addColorStop(1, "rgba(30,120,200,0)"); halo.g.fillStyle = haloGradient; halo.g.fillRect(0, 0, 64, 64);
  const aura = new T.Sprite(new T.SpriteMaterial({ map: createTexture(halo.canvas), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); claw.add(aura);
  // The lantern is not part of the figure: whoever draws it puts it straight in the scene (see
  // arcanist.ts).
  const light = new T.PointLight("#bfe6ff", 0, 13, 1.6);

  // The head, raised so the camera above sees the face.
  const neck = at(new T.Group(), 0, 0.4, 0.01); torso.add(neck);
  neck.add(at(createPart(new T.CylinderGeometry(0.029, 0.037, 0.08, 14), animeSkin(flash, undefined, 0.75)), 0, 0.01, 0));
  const head = at(new T.Group(), 0, 0.012, 0.005); head.scale.setScalar(0.66); neck.add(head);
  const C = V(0, 0.235, 0), R = 0.265;
  const faces = { open: drawFace("open"), blinking: drawFace("blinking"), pain: drawFace("pain"), dizzy: drawFace("dizzy") };
  const features: { value: T.Texture } = { value: faces.open };
  const face = createPart(sculptHead(), animeSkin(flash, features)); head.add(face);
  const express = (e: Expression) => { features.value = faces[e]; };

  // Long silver hair: fringe, locks that frame the face and the cascade down the back.
  const tintHair = (k: number, c: T.Color) => { c.set("#b4a9dc").lerp(new T.Color("#e9e6f8"), smooth(0, 0.35, k)); if (k > 0.6) c.lerp(new T.Color("#a9cdf0"), (k - 0.6) * 1.6); };
  const wind = { value: new T.Vector4() }, hairMaterial = animeHair(flash, wind, 0.12), looseHairMaterial = animeHair(flash, wind, 1);
  const napeGeometry = new T.SphereGeometry(R, 28, 20, Math.PI - 0.5, Math.PI + 1, 1.25, Math.PI * 0.74 - 1.25), napeColor = new T.Color("#b0a5d8"); napeGeometry.setAttribute("color", new T.Float32BufferAttribute(Array.from({ length: napeGeometry.getAttribute("position").count }, () => napeColor.toArray()).flat(), 3));
  const nape = createPart(napeGeometry, hairMaterial); nape.position.copy(C).add(V(0, 0.01, -0.015)); nape.scale.set(0.9, 1, 0.94); head.add(nape);
  const outward = (c: T.Vector3) => c.clone().sub(C).setY(0.02);
  const onShell = (az: number, el: number, r: number) => C.clone().addScaledVector(direction(az, el), R + r);
  const lock = (pts: T.Vector3[], width: number, tip = 0.85) => createPart(createTube(pts, (k) => width * ((1 - k) ** tip + 0.008) * (0.75 + 0.45 * Math.sin(Math.PI * Math.min(1, k * 1.5))), 26, 8, outward, 0.42, tintHair), looseHairMaterial);
  // Anime fringe: thin locks that start together, open to the sides and let one fall between the eyes.
  const shine = (k: number, c: T.Color) => { c.set("#c3b9e6").lerp(new T.Color("#eceaf9"), smooth(0, 0.25, k)); c.lerp(new T.Color("#ffffff"), Math.exp(-(((k - 0.42) / 0.07) ** 2))); c.lerp(new T.Color("#b9aee2"), smooth(0.5, 1, k) * 0.7); };
  for (const m of FRINGE) head.add(createPart(createTube(fringePath(m), (k) => fringeWidth(m, k), 30, 12, outward, 0.5, shine), hairMaterial));
  const swaying: { g: T.Group; weight: number; phase: number }[] = [];
  const loose = (pts: T.Vector3[], width: number, weight: number, phase: number) => { const g = new T.Group(); g.position.copy(C); const m = lock(pts, width, 0.72); m.position.copy(C).negate(); g.add(m); head.add(g); swaying.push({ g, weight, phase }); };
  for (const l of [-1, 1]) {
    loose([onShell(0.95 * l, 0.85, 0.015), onShell(1.12 * l, 0.35, 0.035), V(0.265 * l, 0.1, 0.15), V(0.24 * l, -0.12, 0.2), V(0.2 * l, -0.3, 0.2)], 0.075, 0.5, l);
    loose([onShell(1.35 * l, 0.7, 0.01), onShell(1.5 * l, 0.3, 0.04), V(0.31 * l, 0.02, 0.0), V(0.33 * l, -0.2, 0.03), V(0.29 * l, -0.42, 0.06)], 0.08, 0.6, l + 2);
  }
  // Two layers in the back: the lower one wide and long, the upper one thin, in the gaps. The roots stay
  // under the brim.
  for (let i = 0; i < 9; i++) {
    const a = 1.75 + (i / 8) * (2 * Math.PI - 3.5), s = Math.sin(a), c = Math.cos(a), f = i % 2 ? 1 : 0.88, zig = i % 2 ? 0.035 : -0.035;
    loose([onShell(a, 0.04, -0.02), onShell(a, -0.08, 0.02), V(s * 0.32, 0.03, c * 0.34), V(s * 0.35 + zig, -0.32, c * 0.42 - 0.02), V(s * 0.31 - zig, -0.58 * f, c * 0.46 - 0.04), V(s * 0.25 + zig, -0.86 * f, c * 0.5 - 0.03)], 0.125, 1, i);
  }
  for (let i = 0; i < 8; i++) {
    const a = 1.95 + (i / 7) * (2 * Math.PI - 3.9), s = Math.sin(a), c = Math.cos(a), f = i % 2 ? 0.72 : 0.92, zig = i % 2 ? -0.05 : 0.05;
    loose([onShell(a, 0.0, -0.01), onShell(a, -0.12, 0.035), V(s * 0.36, -0.12, c * 0.38), V(s * 0.38 + zig, -0.36 * f, c * 0.46 - 0.02), V(s * 0.35 - zig, -0.6 * f, c * 0.5 - 0.04), V(s * 0.3 + zig, -0.84 * f, c * 0.55 - 0.02)], 0.062, 1, i + 0.5);
  }


  // The hat: tilted back, brim short in front and wide in the back, long drooping tip.
  const hat = at(new T.Group(), 0, 0.436, -0.03); hat.rotation.x = -0.34; head.add(hat);
  const brimArt = paintBrim(), BRIM_RADIUS = 0.47;
  const brimGeometry = new T.RingGeometry(0.15, BRIM_RADIUS, 72, 8); brimGeometry.rotateX(-Math.PI / 2); const pa = brimGeometry.getAttribute("position");
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), z = pa.getZ(i), r = Math.hypot(x, z), a = Math.atan2(x, z), k = Math.max(0, r - 0.15) / (BRIM_RADIUS - 0.15), front = Math.max(0, Math.cos(a)) ** 2;
    const f = 1 - 0.27 * front * k + 0.05 * k * Math.sin(a * 7 + 1);
    pa.setXYZ(i, x * f, 0.02 - 0.07 * k ** 1.5 + 0.1 * front * k * k + 0.05 * Math.abs(Math.sin(a)) ** 3 * k * k + 0.022 * Math.sin(a * 5 + 0.7) * k, z * f);
  }
  brimGeometry.computeVertexNormals();
  hat.add(createPart(brimGeometry, createMaterial("cloth", "#ffffff", { map: brimArt.color, emissive: "#ffffff", emissiveMap: brimArt.light, emissiveIntensity: 0.8, side: T.DoubleSide }, "#2c3b92")));
  // The hat tip, in a single piece, recomputed to sway without seams.
  const spine = [V(0, 0, 0), V(0, 0.17, -0.01), V(0.01, 0.33, -0.07), V(0.03, 0.43, -0.2), V(0.07, 0.42, -0.35), V(0.1, 0.34, -0.45)], liveSpine = spine.map((p) => p.clone()), curve = new T.CatmullRomCurve3(liveSpine), center = V(0, 0, 0), heading = V(0, 0, 0), sideX = V(1, 0, 0), sideZ = V(0, 0, 1);
  const line = Array.from({ length: 25 }, () => ({ c: V(0, 0, 0), x: V(0, 0, 0), z: V(0, 0, 0) }));
  const measure = () => { liveSpine.forEach((p, i) => { const e = spine[i]; if (!e) return; const k = i / 5; p.set(e.x + (Math.sin(t * 1.6 - k * 2) * 0.03 + sideLag * 0.2) * k * k, e.y + Math.sin(t * 2 + stride - k * 3) * 0.03 * k * k * (0.5 + 1.8 * walk), e.z - 0.09 * capeLift * k * k); }); curve.updateArcLengths();
    line.forEach((q, i) => { curve.getPoint(i / 24, center); curve.getTangent(i / 24, heading); q.c.copy(center); q.x.crossVectors(sideZ, heading).negate().normalize(); if (q.x.lengthSq() < 0.1) q.x.copy(sideX); q.z.crossVectors(q.x, heading).normalize(); }); };
  measure();
  const cone = createCloth(28, 24, (u, v, p) => {
    const q = line[Math.round((1 - v) * 24)] ?? line[0]; if (!q) return; const h = 1 - v, a = u * Math.PI * 2;
    const r = (0.2 * (1 - h) ** 0.8 + 0.012) * (1 + 0.09 * Math.sin(h * 38 + Math.sin(a * 2) * 1.6) * smooth(0.1, 0.4, h) + 0.04 * Math.sin(a * 5 + h * 9));
    p.copy(q.c).addScaledVector(q.x, Math.cos(a) * r).addScaledVector(q.z, Math.sin(a) * r);
  });
  const coneMesh = createPart(cone.g, createMaterial("cloth", "#ffffff", { map: paintHatTip(), side: T.DoubleSide })); coneMesh.frustumCulled = false; hat.add(coneMesh);
  const band = at(createPart(new T.CylinderGeometry(0.215, 0.232, 0.055, 40, 1, true), leather), 0, 0.04, 0); hat.add(band);
  for (const y of [0.014, 0.067]) { const f = at(createPart(new T.TorusGeometry(y < 0.03 ? 0.232 : 0.215, 0.009, 6, 36), gold), 0, y, 0); f.rotation.x = Math.PI / 2; hat.add(f); }
  const jewel = at(new T.Mesh(new T.OctahedronGeometry(0.036, 0), crystalMaterial), 0, 0.045, 0.232); jewel.scale.set(1, 1.25, 0.6); hat.add(jewel);
  const pendant = new T.Group(); pendant.add(at(createPart(new T.OctahedronGeometry(0.032, 0), gold), 0, -0.05, 0)); hat.add(pendant);

  // The grimoire that floats beside her, with lit pages.
  const book = at(new T.Group(), 0.42, 0.95, 0.12); root.add(book);
  const coverMaterial = createMaterial("leather", "#7a2350"), page = createSheet(128); page.g.fillStyle = "#e9dcc3"; page.g.fillRect(0, 0, 128, 128); page.g.strokeStyle = "#3aa6c4"; page.g.lineWidth = 5; for (let i = 0; i < 12; i++) drawRune(page.g, 24 + (i % 4) * 27, 28 + Math.floor(i / 4) * 34, 10, 0, i);
  const pageMaterial = new T.MeshStandardMaterial({ map: createTexture(page.canvas), roughness: 0.9 });
  const createCover = (l: number) => {
    const g = new T.Group(); g.add(at(createPart(new T.BoxGeometry(0.115, 0.15, 0.012), coverMaterial), 0.0575 * l, 0, 0));
    for (const y of [-0.062, 0.062]) g.add(at(createPart(new T.BoxGeometry(0.026, 0.026, 0.017), gold), 0.102 * l, y, 0));
    g.add(at(new T.Mesh(new T.BoxGeometry(0.1, 0.135, 0.018), pageMaterial), 0.051 * l, 0, 0.011)); book.add(g); return g;
  };
  const leftCover = createCover(-1), rightCover = createCover(1);

  const runes = new T.Mesh(new T.PlaneGeometry(1, 1), liso(CRYSTAL, { map: drawRunes(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }));
  runes.rotation.x = -Math.PI / 2; runes.position.y = 0.03; root.add(runes);
  const dizzyStars = at(new T.Group(), 0, 0.62, 0); head.add(dizzyStars); dizzyStars.visible = false;
  for (let i = 0; i < 3; i++) { const s = new T.Mesh(new T.OctahedronGeometry(0.03, 0), liso("#ffe066")); s.scale.z = 0.4; const a = (i / 3) * Math.PI * 2; s.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25); dizzyStars.add(s); }

  const state = { walking: false, aiming: false, cast: -1, hurt: -1, fall: -1, pace: 6, flying: false };
  let raise = 0;

  /** The flight: sitting sideways on the staff, as on a broom, legs bent together and the face turned forward. */
  function fly(): void {
    const v = flight, wave = (lag: number) => Math.sin(t * 1.8 - lag * 0.7);
    wholeBody.rotation.set((0.05 + 0.04 * Math.sin(t * 1.8 - 0.9)) * v, 1.1 * v, (lean * 0.3 + 0.05 * Math.sin(t * 0.9)) * v);
    wholeBody.position.set(0, 0.6, 0).applyEuler(wholeBody.rotation).multiplyScalar(-1); wholeBody.position.y += 0.6 + (0.3 + 0.055 * wave(0)) * v;
    staff.position.copy(IN_HAND);
    if (v < 0.001) return;
    const add = (g: T.Object3D, x: number, y = 0, z = 0) => { g.rotation.x += x * v; g.rotation.y += y * v; g.rotation.z += z * v; };
    for (const { thigh, shin, foot, side } of legs) { add(thigh, side > 0 ? -1.38 : -1.28, 0.06 * side, -0.05 * side); add(shin, side > 0 ? 0.98 + 0.12 * wave(1) : 1.2 + 0.12 * wave(2)); add(foot, 0.75); }
    add(waist, 0.02, -0.4, 0.2 + 0.04 * wave(0.5)); add(neck, 0.02, -0.52, -0.1);
    add(leftArm, 0.3, 0, 0.42 + 0.1 * wave(0)); add(leftElbow, 0.1);
  }

  const IN_HAND = V(0, -0.16, 0), ONE = V(1, 1, 1), DOWN = V(0, -1, 0), LYING = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2 - 0.3, 0, 0));
  const staffMatrix = new T.Matrix4(), toHand = new T.Matrix4(), spot = V(0, 0, 0), size = V(1, 1, 1), turnRotation = new T.Quaternion();
  /** Lays the staff under her, with the crystal forward, and the right hand holding it. */
  function rideStaff(): void {
    const v = Math.min(1, flight); wholeBody.updateMatrix();
    spot.set(0, body.position.y - 0.055, 0.03).applyMatrix4(wholeBody.matrix); spot.z -= 0.02; staffMatrix.compose(spot, LYING, ONE);
    root.updateMatrixWorld(true);
    // The whole arm points to the staff, just in front of the hips.
    spot.set(0.012, 0.23, 0).applyMatrix4(staffMatrix); torso.worldToLocal(root.localToWorld(spot)).sub(rightArm.position).normalize();
    rightArm.quaternion.slerp(turnRotation.setFromUnitVectors(DOWN, spot), v); rightElbow.rotation.x *= 1 - v; root.updateMatrixWorld(true);
    toHand.copy(rightElbow.matrixWorld).invert().multiply(root.matrixWorld).multiply(staffMatrix).decompose(spot, turnRotation, size);
    staff.position.lerpVectors(IN_HAND, spot, v); staff.quaternion.slerp(turnRotation, v);
  }

  /** Advances the animation. */
  function animate(dt: number): void {
    t += dt; walk += ((state.walking && state.fall < 0 ? 1 : 0) - walk) * Math.min(1, dt * 7);
    // Too fast to walk gracefully, she flies: the legs stop stepping and the body glides.
    flight = Math.max(0, flightSpring(state.flying && state.fall < 0 ? 1 : 0, dt)); tread = walk * Math.max(0, 1 - flight);
    // The stride follows her pace, so the standing foot does not slide on the floor.
    stride += dt * T.MathUtils.lerp(T.MathUtils.clamp(state.pace * 1.7, 6, 18) * walk, 3, Math.min(1, flight));
    // How much she turned in this frame: the cape, the hair and the hat stay behind and then catch up.
    const rotation = root.rotation.y, turned = Math.atan2(Math.sin(rotation - previousTurn), Math.cos(rotation - previousTurn)) / Math.max(dt, 0.001); previousTurn = rotation;
    lean += (T.MathUtils.clamp(-turned * 0.15, -1, 1) - lean) * Math.min(1, dt * 7);
    const s = Math.sin(stride), breath = Math.sin(t * 2.2);

    // The stride is made only of smooth curves: any corner here becomes a jolt in the whole body.
    let sum = 0;
    for (const { thigh, shin, foot, side } of legs) {
      const f = stride + (side > 0 ? Math.PI : 0), front = Math.sin(f), coming = (0.5 + 0.5 * Math.cos(f + 0.5)) ** 2, leaving = (0.5 - 0.5 * front) ** 3, loose = side > 0 ? 1 - walk : 0;
      const q = -(0.08 + 0.6 * front) * tread - 0.16 * loose, j = (0.1 + 1.2 * coming) * tread + 0.3 * loose, p = (0.75 * leaving - 0.12 * (0.5 + 0.5 * front) ** 2 - (q + j) * (1 - coming) * 0.85) * tread - 0.1 * loose;
      // The feet land almost on a single line, one in front of the other.
      thigh.rotation.set(q, (1 - walk) * 0.18 * side, (0.03 * (1 - walk) - 0.065 * tread) * side); shin.rotation.x = j; foot.rotation.x = p;
      const footTilt = q + j + p, solePoint = SOLE * Math.cos(footTilt) + 0.11 * Math.sin(footTilt) * smooth(-0.1, 0.5, footTilt);
      sum += Math.exp(28 * (THIGH * Math.cos(q) + SHIN * Math.cos(q + j) + solePoint));
    }
    // The hips rest on the lowest foot; the change from one foot to the other is gradual.
    const hip = Math.log(sum) / 28 - 0.012 + 0.04 * tread * s * s, swing = Math.sin(stride * 2 - 0.9), slow = Math.sin(t * 0.8) * (1 - walk);
    run = Math.max(0, walk - 0.02); capeLift = capeSpring(run * (0.85 - 0.15 * flight), dt); hairLift = hairSpring(run * (0.8 - 0.1 * flight) + swing * 0.09 * tread, dt); sideLag = sideSpring(lean + s * 0.2 * tread + slow * 0.08, dt);
    for (const { thigh, side } of legs) thigh.position.set(0.06 * side - 0.03 * s * tread + slow * 0.012, hip - 0.012 * s * side * tread, -0.02 * s * side * tread);
    // Hips: sway sideways and follow the leg that advances.
    body.position.set(-0.03 * s * tread + slow * 0.012, hip + breath * 0.003, 0);
    body.rotation.set(0.05 * tread, s * 0.2 * tread, -0.1 * s * tread + 0.06 * (1 - walk) + slow * 0.04 + lean * 0.12 * walk); body.scale.set(1, 1, 1);
    // Torso: upright and open, makes up for the hips with little turning and a moment of delay.
    const counter = Math.sin(stride - 0.35);
    waist.rotation.set(0.01 + torsoSpring(swing * 0.025 * tread, dt) + breath * 0.01, -counter * 0.32 * tread - slow * 0.05, 0.12 * counter * tread - 0.07 * (1 - walk) - slow * 0.06 + lean * 0.06 * walk);
    // The head makes up for the torso: the gaze stays steady while the body turns.
    neck.rotation.set(-0.3 - 0.05 * tread + headSpring(-swing * 0.03 * tread, dt) + Math.sin(t * 1.1) * 0.015, Math.sin(t * 0.7) * 0.1 * (1 - walk) + (counter * 0.32 - s * 0.2) * 0.9 * tread, -0.03 * counter * tread - lean * 0.06 + 0.04 * (1 - walk) + slow * 0.05);
    // Each arm advances with the leg on the opposite side, long and loose; the forearm arrives slightly
    // later.
    const lag = Math.sin(stride - 0.8);
    leftArm.rotation.set((-counter * 0.55 + 0.02) * tread - 0.12 * (1 - walk), -0.15 * counter * tread, 0.34 - 0.08 * tread + Math.sin(t * 1.8) * 0.02);
    leftElbow.rotation.set(-0.32 - (0.12 + 0.24 * lag) * tread, 0, -0.12);
    rightArm.rotation.set((-0.12 + counter * 0.2) * tread - 0.35 * (1 - walk), 0, -0.44 - 0.03 * lag * tread); rightElbow.rotation.x = -(0.55 - 0.1 * lag) * tread;
    staff.rotation.set(-rightArm.rotation.x - rightElbow.rotation.x + 0.1 + (0.14 + 0.05 * Math.sin(stride - 1.1)) * tread, 0, 0.6 + 0.3 * tread);
    fly();
    swaying.forEach(({ g, weight, phase }) => { g.rotation.set((0.05 + 0.24 * hairLift + Math.sin(stride * 2 - 1.2 + phase * 0.3) * 0.05 * walk) * (weight > 0.9 ? 1 : 0.35), 0, (sideLag * 0.3 + Math.sin(t * 1.9 + phase * 0.8) * 0.02) * weight); });
    wind.value.set(sideLag * 0.3, 0.34 * hairLift, stride, 0.25 + walk);
    book.position.set(0.42 + Math.sin(t * 0.9) * 0.02, 0.95 + 0.3 * flight + Math.sin(t * 1.7) * 0.04, 0.12 - 0.12 * walk - 0.2 * flight);
    leftCover.rotation.y = 0.45; rightCover.rotation.y = -0.45 - Math.max(0, Math.sin(t * 0.8)) ** 20 * 0.4; book.rotation.set(-0.85, -0.25, 0);
    crystal.rotation.y = t * 1.4; crystal.position.y = Math.sin(t * 2.3) * 0.012;
    splinters.forEach((c) => { const a = t * 1.8 + (c.userData["fase"] as number); c.position.set(Math.cos(a) * 0.1, Math.sin(a * 2) * 0.03, Math.sin(a) * 0.1); });
    for (const { m, base, strength } of materials) { m.emissive.copy(base); m.emissiveIntensity = strength; }

    flash.value = 0;
    blinkTimer -= dt; const closed = blinkTimer < 0.11 && state.fall < 0;
    if (blinkTimer < 0) blinkTimer = 2 + Math.random() * 2.5;
    express(closed ? "blinking" : "open");

    // Aiming: she points the staff; the free hand opens to the side and the cape blows back with each
    // shot.
    raise += ((state.aiming && state.fall < 0 ? 1 : 0) - raise) * Math.min(1, dt * 12);
    let jolt = 0, flare = 0;
    if (state.cast >= 0) {
      state.cast += dt / 0.3; const c = state.cast;
      jolt = Math.sin(Math.min(1, c) * Math.PI); flare = Math.max(0, 1 - c * 1.6);
      runes.material.opacity = 0.55 * (c < 0.15 ? c / 0.15 : Math.max(0, 1 - (c - 0.15) / 0.85)); runes.scale.setScalar(0.8 + c * 0.7); runes.rotation.z += dt * 2;
      if (c >= 1) { state.cast = -1; runes.material.opacity = 0; }
    }
    gust += (jolt - gust) * Math.min(1, dt * 14);
    // Sitting on the staff, she does not raise it: she shoots from where it is.
    const aim = raise * Math.max(0, 1 - flight);
    if (aim > 0.001) {
      rightArm.rotation.x = T.MathUtils.lerp(rightArm.rotation.x, -1.35 + jolt * 0.18, aim); rightArm.rotation.z = -0.5 + 0.2 * aim; rightElbow.rotation.x *= 1 - aim;
      staff.rotation.x = -rightArm.rotation.x - rightElbow.rotation.x + 0.1 + 0.62 * aim - jolt * 0.25; staff.rotation.z = -rightArm.rotation.z + 0.1;
      leftArm.rotation.z += 0.45 * aim * (1 - walk * 0.6); body.rotation.x -= 0.05 * aim + 0.05 * jolt;
    }
    aura.scale.setScalar(0.42 + flare * 0.5 + Math.sin(t * 4) * 0.03); crystalMaterial.emissiveIntensity = 1.5 + flare * 2.5;

    if (state.hurt >= 0) {
      state.hurt += dt / 0.4; const d = state.hurt, k = Math.sin(Math.min(1, d) * Math.PI);
      body.scale.set(1 + k * 0.07, 1 - k * 0.08, 1 + k * 0.07); body.rotation.x -= k * 0.3; neck.rotation.x -= k * 0.15;
      if (d < 0.35) flash.value = 0.6;
      if (d < 0.35) for (const { m } of materials) { m.emissive.setScalar(0.9); m.emissiveIntensity = 1; }
      if (d < 0.7) express("pain");
      if (d >= 1) state.hurt = -1;
    }

    // Falling: kneels and sits, the head hangs and the little stars spin.
    const q = state.fall; if (q >= 0.35) express("dizzy"); dizzyStars.visible = q >= 0.5;
    if (q >= 0) {
      state.fall = Math.min(state.fall + dt / 0.9, 3); const k = Math.min(1, q / 0.35), bounce = q > 0.35 && q < 0.6 ? Math.sin(((q - 0.35) / 0.25) * Math.PI) * 0.04 : 0;
      body.position.y = T.MathUtils.lerp(hip, 0.1, k) + bounce; body.rotation.set(-0.25 * k, 0, 0); waist.rotation.set(0, 0, 0); neck.rotation.x = 0.1 * k - 0.3 * (1 - k); neck.rotation.y = 0; neck.rotation.z = Math.sin(t * 3) * 0.07 * k;
      for (const { thigh, shin, foot, side } of legs) { thigh.position.set(0.08 * side, T.MathUtils.lerp(hip, 0.08, k), 0.04 * k); thigh.rotation.set(-1.5 * k, 0.14 * side * k, 0); shin.rotation.x = (side > 0 ? 0.1 : 0.35) * k; foot.rotation.x = -0.15 * k; if (side < 0) thigh.rotation.x -= 0.2 * k; }
      leftElbow.rotation.x = -0.2; rightElbow.rotation.x = 0;
      rightArm.rotation.set(-0.3 * k, 0, -0.5 - 0.6 * k); staff.rotation.set(0.3 * k, 0, 0.62 + 1.1 * k); leftArm.rotation.set(-0.3 * k, 0, 0.42 + 0.5 * k);
      book.position.set(0.45, 0.95 - 0.87 * k, 0.15); book.rotation.set((-Math.PI / 2) * k - 0.85 * (1 - k), -0.25, 0); dizzyStars.rotation.y = t * 4;
    }
    if (flight > 0.001) rideStaff();
    measure(); cone.move(); skirt.move(); cape.move(); const end = line[24]; if (end) pendant.position.copy(end.c); pendant.rotation.x = -hat.rotation.x - neck.rotation.x;
  }
  return { root, state, animate, light, faces: Object.values(faces) };
}
