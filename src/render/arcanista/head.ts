import * as T from "three";

/*
 * The head of the Arcanist, in 3D anime style: sculpted from profiles (forehead, eye socket, nose, chin),
 * with the features projected from the front and a soft shade that follows a smooth shape, not the relief.
 * Measured in head heights: 0 is the chin and 1 is the top of the skull.
 */
export const HEIGHT = 0.5;
const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);
/** The lower face is short: from the eyes to the chin everything shrinks a little. */
const shorten = (v: number) => (v < 0.44 ? 0.44 + (v - 0.44) * 0.83 : v);
const bump = (x: number, s: number) => Math.exp(-((x / s) ** 2));

/** Smooth curve through the points [height, value]. */
function profile(points: readonly (readonly [number, number])[]) {
  const curve = new T.CubicInterpolant(Float32Array.from(points, (p) => p[0]), Float32Array.from(points, (p) => p[1]), 1, new Float32Array(1));
  return (v: number) => Number(curve.evaluate(T.MathUtils.clamp(v, 0, 1))[0]);
}
const widthAt = profile([[0, 0.002], [0.012, 0.055], [0.035, 0.092], [0.09, 0.176], [0.17, 0.27], [0.26, 0.338], [0.36, 0.377], [0.47, 0.392], [0.6, 0.41], [0.72, 0.4], [0.83, 0.345], [0.93, 0.225], [1, 0.004]]);
const frontAt = profile([[0, 0.31], [0.012, 0.34], [0.035, 0.358], [0.09, 0.372], [0.17, 0.376], [0.26, 0.386], [0.36, 0.386], [0.47, 0.384], [0.6, 0.4], [0.72, 0.392], [0.83, 0.34], [0.93, 0.22], [1, 0.004]]);
const backAt = profile([[0, 0.306], [0.012, 0.26], [0.035, 0.22], [0.09, 0.12], [0.17, -0.04], [0.26, -0.21], [0.36, -0.33], [0.47, -0.4], [0.6, -0.43], [0.72, -0.37], [0.83, -0.25], [0.93, -0.12], [1, -0.004]]);

/**
 * A point of the head: "a" goes around (0 is the front), "v" is the height and "loose" moves away from the
 * skin.
 */
export function onSkull(a: number, v: number, loose = 0): T.Vector3 {
  const f = frontAt(v), t = backAt(v), center = (f + t) / 2, depth = (f - t) / 2, s = Math.sin(a), c = Math.cos(a), n = 0.9;
  const x = Math.sign(s) * Math.abs(s) ** n * widthAt(v); let z = center + Math.sign(c) * Math.abs(c) ** n * depth;
  if (c > 0 && loose === 0) {
    // Small nose: rises gently from the eyes and closes fast under the tip.
    const dv = v - 0.262; z += 0.036 * bump(x, 0.024 + 0.02 * smooth(0, 0.12, dv)) * (dv > 0 ? bump(dv, 0.085) : bump(dv, 0.022));
    z -= 0.016 * bump(Math.abs(x) - 0.17, 0.085) * bump(v - 0.45, 0.075); // eye socket
    z += 0.007 * bump(x, 0.05) * (bump(v - 0.182, 0.014) + bump(v - 0.148, 0.014)); // lips
    z += 0.01 * bump(Math.abs(x) - 0.2, 0.09) * bump(v - 0.3, 0.09); // cheekbone
  }
  return new T.Vector3(x * HEIGHT + s * loose, shorten(v) * HEIGHT + (v > 0.7 ? ((v - 0.7) / 0.3) * loose : 0), z * HEIGHT + c * loose);
}

export function sculptHead(): T.BufferGeometry {
  const A = 112, L = 96, pos: number[] = [], indices: number[] = [];
  for (let j = 0; j <= L; j++) for (let i = 0; i <= A; i++) {
    const u = (i / A) * 2 - 1, a = Math.PI * (0.62 * u + 0.38 * u ** 3); // denser mesh in front
    onSkull(a, j / L).toArray(pos, pos.length);
  }
  for (let j = 0; j < L; j++) for (let i = 0; i < A; i++) { const p = j * (A + 1) + i, q = p + A + 1; indices.push(p, p + 1, q, p + 1, q + 1, q); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(indices); g.computeVertexNormals();
  // The shade follows a stretched ball; only a little of the true relief remains, for the nose and the
  // chin.
  const p = g.getAttribute("position"), n = g.getAttribute("normal"), b = new T.Vector3(), r = new T.Vector3();
  for (let i = 0; i < p.count; i++) { b.set(p.getX(i) / 0.05, (p.getY(i) - 0.5 * HEIGHT) / 0.09, (p.getZ(i) + 0.02) / 0.05).normalize(); r.fromBufferAttribute(n, i); b.lerp(r, 0.3).normalize(); n.setXYZ(i, b.x, b.y, b.z); }
  return g;
}

/**
 * A lock of the fringe: goes from "from" to "to", ends at the height "end"; "curl" above 1 makes the tip
 * bend inwards.
 */
type Lock = { from: number; to: number; end: number; width: number; loose: number; curl: number };
const m = (from: number, to: number, end: number, width: number, loose: number, curl = 0.74): Lock => ({ from, to, end, width, loose, curl });
export const FRINGE: readonly Lock[] = [
  m(-0.8, -1.02, -0.06, 0.044, 0.03, 1.75), m(0.8, 1.04, -0.1, 0.044, 0.03, 1.75), m(-0.68, -0.96, 0.17, 0.05, 0.026, 1.3), m(0.68, 0.98, 0.14, 0.05, 0.026, 1.3),
  m(-0.52, -0.86, 0.36, 0.046, 0.032, 0.95), m(0.54, 0.9, 0.34, 0.046, 0.032, 0.95), m(-0.4, -0.7, 0.49, 0.044, 0.024), m(0.42, 0.72, 0.48, 0.044, 0.024),
  m(-0.29, -0.52, 0.555, 0.042, 0.034), m(0.3, 0.55, 0.56, 0.042, 0.034), m(-0.18, -0.36, 0.53, 0.04, 0.025), m(0.2, 0.36, 0.56, 0.038, 0.025), m(-0.08, -0.17, 0.57, 0.038, 0.036), m(0.1, 0.2, 0.52, 0.04, 0.034),
  m(0.0, -0.03, 0.41, 0.036, 0.028), m(0.04, 0.07, 0.47, 0.022, 0.042), m(-0.2, -0.44, 0.47, 0.017, 0.046), m(0.24, 0.62, 0.43, 0.017, 0.046), m(-0.46, -0.8, 0.26, 0.018, 0.044, 1),
];
export function fringePath({ from, to, end, loose, curl }: Lock): T.Vector3[] {
  const g = (k: number) => from + (to - from) * k;
  return [onSkull(g(0), 0.91, 0.008), onSkull(g(0.32), 0.81, loose + 0.014), onSkull(g(curl), 0.81 + (end - 0.81) * 0.52, loose + 0.014), onSkull(to, end, loose)];
}
export const fringeWidth = ({ width }: Lock, k: number) => width * (0.45 + 0.55 * smooth(0, 0.4, k)) * (1 - smooth(0.42, 1.03, k)) ** 0.8 + 0.0008;

export const ANIME_LIGHT = "normalize(vec3(-.36, .56, .75))";
type Uniform = { value: number };
/**
 * Skin with anime light: two tones, soft transition and a pinkish shade. With "face", it receives the
 * drawn features.
 */
export function animeSkin(flash: Uniform, face?: { value: T.Texture }, shade = 0) {
  const m = new T.MeshBasicMaterial({ color: "#fddfce", toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.uniforms["uFlash"] = flash; if (face) s.uniforms["uFace"] = face;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vNormal_, vView_, vPosition_;").replace("#include <project_vertex>", "#include <project_vertex>\nvNormal_ = normalMatrix * normal; vView_ = -mvPosition.xyz; vPosition_ = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vNormal_, vView_, vPosition_; uniform float uFlash; ${face ? "uniform sampler2D uFace;" : ""}`)
      .replace("#include <opaque_fragment>", `
        vec3 normal_ = normalize(vNormal_); float light_ = smoothstep(-.12, .42, dot(normal_, ${ANIME_LIGHT})) * ${(1 - shade).toFixed(2)};
        outgoingLight = diffuseColor.rgb * mix(vec3(.92, .68, .68), vec3(1.), light_);
        float rim_ = pow(1. - clamp(dot(normal_, normalize(vView_)), 0., 1.), 4.); outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(.72, .36, .34), rim_ * .45);
        ${face ? `if (vPosition_.z > 0.) { vec4 features_ = texture2D(uFace, vec2(vPosition_.x / ${(HEIGHT * 0.84).toFixed(3)} + .5, (vPosition_.y / ${HEIGHT.toFixed(3)} + .02) / .84)); outgoingLight = mix(outgoingLight, features_.rgb, features_.a); }` : ""}
        ${face ? `outgoingLight = mix(outgoingLight, vec3(.5, .44, .74) * mix(.75, 1., light_), smoothstep(.76, .8, vPosition_.y / ${HEIGHT.toFixed(3)}));` : ""} // Scalp in the color of the hair.
        outgoingLight = mix(outgoingLight, vec3(1.), uFlash);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `skin-anime-${face ? "face" : ""}-${shade}`;
  return m;
}
/**
 * Hair with the same light: lilac shade, shine band and a darker edge on each lock. "wind" holds side,
 * back, stride and strength: the lock bends more and more from root to tip, with the wave running along
 * it.
 */
export function animeHair(flash: Uniform, wind: { value: T.Vector4 }, looseness: number) {
  const m = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.uniforms["uFlash"] = flash; s.uniforms["uWind"] = wind;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vNormal_, vView_; varying vec2 vUv_; uniform vec4 uWind;").replace("#include <begin_vertex>", `#include <begin_vertex>
        float bend_ = uv.x * uv.x * ${looseness.toFixed(2)}, phase_ = position.x * 9. + position.z * 5.;
        float back_ = uWind.y + sin(uWind.z * 2. - uv.x * 4.5 + phase_) * .085 * uWind.w, side_ = uWind.x + sin(uWind.z - uv.x * 3.8 + phase_ * .6) * .1 * uWind.w;
        transformed += vec3(side_, .5 * abs(back_) + .25 * abs(side_), -back_) * bend_;`).replace("#include <project_vertex>", "#include <project_vertex>\nvNormal_ = normalMatrix * normal; vView_ = -mvPosition.xyz; vUv_ = uv;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vNormal_, vView_; varying vec2 vUv_; uniform float uFlash;")
      .replace("#include <opaque_fragment>", `
        vec3 normal_ = normalize(vNormal_), view_ = normalize(vView_); float light_ = smoothstep(-.15, .55, dot(normal_, ${ANIME_LIGHT}));
        float strand_ = sin(vUv_.y * 44. + sin(vUv_.x * 5.) * .8) * .5 + sin(vUv_.y * 101. + 1.7) * .5; // Strands drawn along the lock.
        light_ = clamp(light_ - .3 * smoothstep(.15, .8, strand_) * (1. - .5 * light_), 0., 1.);
        outgoingLight = .9 * diffuseColor.rgb * mix(vec3(.55, .5, .76), vec3(1.), light_);
        float rim_ = pow(1. - clamp(dot(normal_, view_), 0., 1.), 2.6); outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(.4, .36, .66), rim_ * .7);
        outgoingLight = mix(outgoingLight, vec3(1.), uFlash);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `hair-anime-${looseness}`; return m;
}

export type Expression = "open" | "blinking" | "pain" | "dizzy";
const FACE_SIZE = 1024, PIXELS = FACE_SIZE / 0.84;
const px = (x: number) => FACE_SIZE / 2 + x * PIXELS, py = (v: number) => FACE_SIZE - (shorten(v) + 0.02) * PIXELS;

/** The features, seen from the front: eyes halfway down the head, one eye apart from each other. */
export function drawFace(expr: Expression): T.CanvasTexture {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = FACE_SIZE; const g = canvas.getContext("2d");
  const tex = new T.CanvasTexture(canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; tex.premultiplyAlpha = false;
  if (!g) return tex;
  g.lineCap = g.lineJoin = "round";
  const lash = "#2b2342", brow = "#776ba6";
  const line = (color: string, width: number, d: string) => { g.strokeStyle = color; g.lineWidth = width; g.stroke(new Path2D(d)); };
  const fill = (color: string | CanvasGradient, d: string) => { g.fillStyle = color; g.fill(new Path2D(d)); };
  const ball = (color: string | CanvasGradient, x: number, y: number, rx: number, ry: number) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  // Shade of the fringe: a haze on the forehead and the cutout of each lock, slightly down and to the
  // side.
  const haze = g.createLinearGradient(0, py(0.74), 0, py(0.52)); haze.addColorStop(0, "rgba(222,150,142,.85)"); haze.addColorStop(0.6, "rgba(226,156,146,.42)"); haze.addColorStop(1, "rgba(230,160,150,0)"); g.fillStyle = haze; g.fillRect(0, py(0.82), FACE_SIZE, py(0.52) - py(0.82));
  const cutout = document.createElement("canvas"); cutout.width = cutout.height = FACE_SIZE; const h = cutout.getContext("2d");
  if (h) { h.fillStyle = "#e79d93"; for (const lock of FRINGE) { const c = new T.CatmullRomCurve3(fringePath(lock)); for (let i = 0; i <= 90; i++) { const q = c.getPointAt(i / 90); h.beginPath(); h.arc(px(q.x / HEIGHT) + 9, FACE_SIZE - (q.y / HEIGHT + 0.02) * PIXELS + 17, (fringeWidth(lock, i / 90) / HEIGHT) * PIXELS * 0.95 + 1, 0, 7); h.fill(); } } g.globalAlpha = 0.72; g.filter = "blur(3px)"; g.drawImage(cutout, 0, 0); g.filter = "none"; g.globalAlpha = 1; }
  for (const l of [-1, 1]) {
    g.save(); g.translate(px(0.205 * l), py(0.3)); g.scale(82, 40); const blush = g.createRadialGradient(0, 0, 0, 0, 0, 1); blush.addColorStop(0, "rgba(255,120,124,.46)"); blush.addColorStop(1, "rgba(255,135,130,0)"); g.fillStyle = blush; g.fillRect(-1, -1, 2, 2); g.restore();
    g.save(); g.translate(px(0.18 * l), py(0.43)); g.scale(1.4 * l, 1.3); g.rotate(-0.045);
    if (expr === "open") {
      const eye = "M-90 22 C-80 -34 -46 -70 2 -76 C48 -80 86 -56 100 -12 C94 38 62 70 14 73 C-36 74 -72 56 -90 22 Z";
      fill("#fbf7fb", eye); g.save(); g.clip(new Path2D(eye));
      const iris = g.createLinearGradient(0, -78, 0, 80); iris.addColorStop(0, "#1d2466"); iris.addColorStop(0.36, "#2a52b8"); iris.addColorStop(0.68, "#3d9be8"); iris.addColorStop(1, "#9beefb");
      ball("#1a1d52", 5, -2, 73, 86); ball(iris, 5, -1, 67, 80);
      // Thin rays of the iris and the light arc at the bottom.
      for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; g.strokeStyle = i % 2 ? "rgba(190,240,255,.2)" : "rgba(16,24,90,.2)"; g.lineWidth = 3; g.beginPath(); g.moveTo(6 + Math.cos(a) * 28, 4 + Math.sin(a) * 36); g.lineTo(6 + Math.cos(a) * 61, 5 + Math.sin(a) * 73); g.stroke(); }
      const arc = g.createRadialGradient(6, 52, 2, 6, 44, 46); arc.addColorStop(0, "rgba(214,255,255,.9)"); arc.addColorStop(1, "rgba(130,235,255,0)"); ball(arc, 6, 44, 44, 30);
      ball("#12163f", 6, 0, 24, 34); line("rgba(120,190,255,.55)", 3, "M-14 8 Q6 40 26 8");
      const eyelid = g.createLinearGradient(0, -82, 0, -14); eyelid.addColorStop(0, "rgba(30,20,78,.85)"); eyelid.addColorStop(1, "rgba(38,26,84,0)"); g.fillStyle = eyelid; g.fillRect(-110, -90, 230, 80);
      g.restore();
      g.save(); g.translate(6, 0); g.scale(l, 1); ball("#ffffff", -23, -34, 15, 19); g.translate(24, 34); fill("#ffffff", "M0 -15 Q2 -2 11 0 Q2 2 0 15 Q-2 2 -11 0 Q-2 -2 0 -15 Z"); g.restore();
      // Upper lash: starts thin at the inner corner and thickens up to the outer tip.
      fill(lash, "M-98 30 C-92 -36 -52 -90 4 -97 C54 -101 92 -76 108 -36 C113 -32 121 -39 126 -47 C126 -30 119 -16 108 -10 C112 -9 117 -10 121 -13 C117 0 108 8 97 8 C94 -38 54 -64 4 -61 C-42 -57 -78 -26 -88 24 C-90 33 -97 38 -98 32 Z");
      line("rgba(96,60,92,.8)", 5, "M94 22 C84 52 58 74 22 78"); line("rgba(150,90,100,.35)", 4, "M22 78 C-16 80 -50 70 -70 52");
      line("rgba(176,98,100,.7)", 5, "M-60 -90 C-34 -114 28 -126 82 -92");
    } else if (expr === "blinking") {
      fill(lash, "M-92 22 C-50 54 44 60 96 16 C104 14 114 8 120 0 C120 14 112 26 100 32 C48 74 -54 70 -92 30 Z"); line("rgba(176,98,100,.6)", 5, "M-60 -20 C-20 -40 44 -40 82 -20");
    } else if (expr === "pain") { line(lash, 15, "M84 -40 L-46 8 L80 44"); }
    else { fill(lash, "M-84 8 C-46 44 44 48 90 6 C98 6 106 2 112 -4 C110 12 102 20 92 24 C44 62 -48 58 -84 18 Z"); }
    const raised = expr === "pain" || expr === "dizzy";
    fill(brow, raised ? "M-74 -172 C-30 -170 30 -150 92 -118 C36 -140 -26 -156 -76 -160 Z" : "M-66 -112 C-26 -138 36 -158 102 -138 C40 -141 -20 -121 -62 -96 C-71 -92 -74 -106 -66 -112 Z");
    g.restore();
  }
  // Nose: the tip is relief; here only the small shade on one side. Small mouth, with a raised corner.
  const y = py(0.166);
  fill("rgba(214,132,122,.75)", `M512 ${py(0.243)} q9 -1 13 -9 q0 12 -13 9 Z`);
  if (expr === "pain") { fill("#9a4450", `M480 ${y + 10} Q512 ${y - 24} 544 ${y + 10} Q512 ${y + 20} 480 ${y + 10} Z`); }
  else if (expr === "dizzy") ball("#9a4450", 512, y, 13, 15);
  else {
    line("#b4585c", 7, `M458 ${y - 11} Q484 ${y + 7} 512 ${y + 4} Q540 ${y + 7} 566 ${y - 11}`); line("#8e3f48", 8, `M494 ${y + 4} Q512 ${y + 6} 530 ${y + 4}`);
    line("rgba(226,140,130,.6)", 6, `M496 ${y + 23} Q512 ${y + 28} 528 ${y + 23}`);
  }
  return tex;
}
