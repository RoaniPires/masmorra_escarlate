import { makeFreezable } from "../ice-shader";
import { DoubleSide, type Material, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, type Texture } from "three";
import { BASE } from "./sculpture";

/*
 * All the motion happens on the graphics card. aPart: part number and own glow. The numbers are in the
 * sculpture file. aState, one per Bell: seed (0 to 1), attack (0 to 1), death (0 to 1) and whether it is
 * walking (0 or 1). aFlash, one per Bell: 1 right after being shot.
 */
const BEND = `
attribute vec2 aPart; attribute vec4 aState; attribute float aFlash; uniform float uTime;
varying float vGlow, vDeath, vPart, vFlash; varying vec3 vLocal;
void turn(inout vec2 a, inout vec2 b, vec2 pivot, float g) { mat2 m = mat2(cos(g), sin(g), -sin(g), cos(g)); a = m * (a - pivot) + pivot; b = m * b; }
float pulse(float x, float a, float b, float c, float d) { return smoothstep(a, b, x) - smoothstep(c, d, x); }
void bend(inout vec3 p, inout vec3 n) {
  float id = floor(aPart.x + .5), t = uTime + aState.x * 20., attack = aState.y, m = aState.z, walking = aState.w;
  vPart = id; vLocal = p; vDeath = m; vFlash = aFlash; vGlow = aPart.y * (1. + .3 * sin(t * 4. + p.x * 3.));
  bool bronze = id < 1.5 || id == 5., living = !bronze;
  // Attack: raises the bell, holds it up trembling and strikes the floor.
  float lift = smoothstep(0., .42, attack) * (1. - smoothstep(.44, .5, attack)), strike = pulse(attack, .48, .52, .56, .85);
  float tremble = pulse(attack, .25, .4, .42, .46) * sin(uTime * 70.) * .03;
  // Step: jolts forward and settles heavily.
  float phase = fract(t * .55), jolt = walking * pulse(phase, .0, .25, .3, .6);
  float rise = .75 * lift + .14 * jolt;
  if (living) {
    float breath = .035 * sin(t * 1.7), loose = smoothstep(.75, .2, p.y);
    p.xz *= 1. + breath + .28 * strike * loose - .12 * lift * loose;
    p.y *= 1. - .3 * strike;
    if (id == 2. || id == 3.) p.y += rise * smoothstep(.15, .62, p.y) * 1.1; // the flesh stretches after the bell
    if (id == 4.) { float distance = length(p.xz); p.y += .05 * sin(t * 3. - distance * 5.) * smoothstep(.8, 1.4, distance); p.xz *= 1. + .03 * sin(t * 2. - distance * 3.); }
    if (id == 3.) vGlow *= 1. + lift * 2.5;
  }
  if (bronze) {
    vec2 a = p.zy, b = n.zy; turn(a, b, vec2(.8, ${BASE.toFixed(2)}), -.25 * jolt + .08 * lift); p.zy = a; n.zy = b;
    p.y += rise + tremble; p.x += tremble;
    if (id == 5.) { float d = max(0., .3 - p.z); p.y -= rise * smoothstep(0., .6, d); p.x += sin(t * 2. + p.y * 3.) * .04 * d; }
  }
  { vec2 a = p.xy, b = n.xy; turn(a, b, vec2(0., .2), .03 * sin(t * .9) * walking); p.xy = a; n.xy = b; }
  p.z += .12 * jolt;
  if (m > 0.) { // the bell tips over and the flesh deflates
    if (bronze) { float fall = smoothstep(.05, .4, m); fall *= fall; vec2 a = p.xy, b = n.xy; turn(a, b, vec2(.8, .3), -.32 * fall); p.xy = a; n.xy = b; p.y -= .3 * fall; p.y = max(p.y, .0); }
    else { float wither = smoothstep(.0, .45, m); p.y *= 1. - .85 * wither; p.xz *= 1. + .3 * wither; }
  }
}
`;

/** The inscription around the bell and the glowing crack in front, drawn pixel by pixel. */
const FINISH = `
varying float vGlow, vDeath, vPart, vFlash; varying vec3 vLocal;
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
// Inscription around the bell and a glowing crack in front.
vec3 marks(vec3 q) {
  float a = atan(q.x, q.z), y = q.y - ${BASE.toFixed(2)};
  float band = step(abs(y - 1.06), .045), u = fract(a * 7.), c = floor(a * 7.), h = hash(vec3(c, 3., 1.));
  vec2 l = vec2(u - .5, (y - 1.06) / .045);
  float letter = band * (h < .33 ? smoothstep(.12, .05, abs(l.x)) : h < .66 ? smoothstep(.15, .06, abs(abs(l.y) - .5)) * step(abs(l.x), .3) : smoothstep(.12, .05, abs(l.x + l.y * .3)));
  float crackX = a - (.35 + .08 * sin(y * 11.) + .03 * sin(y * 31.)), crack = exp(-pow(crackX / .012, 2.)) * smoothstep(1.05, .7, y) * step(.02, y);
  return vec3(letter, crack, band);
}
`;

export interface Clock {
  value: number;
}

function animate(material: Material, clock: Clock, shadow: boolean, key: string): void {
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (program) => {
    program.uniforms["uTime"] = clock;
    program.vertexShader = BEND + program.vertexShader
      .replace("#include <beginnormal_vertex>", shadow ? "#include <beginnormal_vertex>" : "#include <beginnormal_vertex>\nvec3 pD = position; bend(pD, objectNormal);")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${shadow ? "vec3 nD = vec3(0., 1., 0.); bend(transformed, nD);" : "transformed = pD;"}`);
    program.fragmentShader = FINISH + program.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      float fade_ = clamp((vDeath - (vPart < 1.5 || vPart == 5. ? .7 : .4)) / .28, 0., 1.), grain_ = noise(vLocal * 14.);
      if (grain_ < fade_) discard;`);
    if (shadow) return;
    program.fragmentShader = program.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 marks_ = vPart < .5 ? marks(vLocal) : vec3(0.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.08, .03, .02), marks_.x * .85) * (vPart < .5 ? .85 + .25 * noise(vLocal * 30.) : 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .03, .05), marks_.y);`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = vPart < 1.5 || vPart == 5. ? .75 * (1. - rust_) : 0.;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        float rust_ = 1. - smoothstep(.0, .05, length(diffuseColor.rgb - vec3(.016, .002, .004)));
        roughnessFactor = vPart < 1.5 || vPart == 5. ? .5 + .4 * rust_ + .2 * noise(vLocal * 22.) : vPart == 3. ? .15 : .35;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if (vPart < .5 && gl_FrontFacing) {
          float bump_ = .003 * noise(vLocal * 45.) + .0035 * marks_.x - .004 * marks_.y + .002 * noise(vLocal * 12.);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), row1 = cross(sy, normal), row2 = cross(normal, sx);
          float det = dot(sx, row1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(bump_) * row1 + dFdy(bump_) * row2));
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1., .14, .05) * ((vPart < .5 ? vGlow * .5 : vGlow * 1.3) + marks_.y * 2.4) + vec3(1., .3, .06) * 2. * fade_ * step(grain_, fade_ + .1) + vec3(.7) * vFlash;`);
  };
}

export function createMaterials(clock: Clock, environment: Texture): { body: MeshStandardMaterial; shadow: MeshDepthMaterial } {
  const body = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, envMap: environment, envMapIntensity: 0.45 });
  const shadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  animate(body, clock, false, "bell");
  makeFreezable(body);
  animate(shadow, clock, true, "bell-shadow");
  makeFreezable(shadow);
  return { body, shadow };
}
