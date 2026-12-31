import * as T from "three";

/*
 * All the motion happens on the graphics card. aPart: part number and own glow (the numbers are in the
 * sculpture file); aWave: 0 at the root of the filament, 1 at the tip. aState, one per Sower: seed (0 to
 * 1), attack (0 to 1: fills up to 0.65, then spits), death (0 to 1) and whether it is walking (0 or 1).
 * aFlash, one per Sower: 1 right after being shot.
 */
const BEND = `
attribute vec2 aPart; attribute float aWave; attribute vec4 aState; attribute float aFlash; uniform float uTime;
varying float vGlow, vDeath, vPart, vCharge, vFlash; varying vec3 vLocal;
void turn(inout vec2 a, inout vec2 b, vec2 pivot, float g) { mat2 m = mat2(cos(g), sin(g), -sin(g), cos(g)); a = m * (a - pivot) + pivot; b = m * b; }
float pulse(float x, float a, float b, float c, float d) { return smoothstep(a, b, x) - smoothstep(c, d, x); }
void bend(inout vec3 p, inout vec3 n) {
  float id = floor(aPart.x + .5), t = uTime + aState.x * 20., attack = aState.y, m = aState.z, walking = aState.w;
  vPart = id; vLocal = p; vDeath = m; vFlash = aFlash;
  // Charge: the sac swells slowly. Shot: it squeezes at once and the chimney recoils.
  float charge = smoothstep(.0, .62, attack) * (1. - smoothstep(.62, .7, attack));
  float squeeze = pulse(attack, .62, .67, .72, 1.);
  vCharge = charge;
  vGlow = aPart.y * (1. + .35 * sin(t * 3. + p.y * 4.)) * (1. + charge * 1.8);
  bool body = id < 1.5 || id == 5.;
  if (body) {
    float belly = smoothstep(.55, 1., p.y) * (1. - smoothstep(1.5, 1.9, p.y));
    float breath = .025 * sin(t * 1.9);
    p.xz *= 1. + breath + belly * (.24 * charge - .14 * squeeze) + belly * .02 * sin(uTime * 40.) * charge;
    p.y += (p.y - 1.2) * (.08 * charge - .05 * squeeze);
  }
  if (id == 2. || id == 3.) {
    // Recoil: the chimney sinks and tips back; while charging, it trembles.
    vec2 a = p.zy, b = n.zy; turn(a, b, vec2(-.4, 1.84), .22 * squeeze - .05 * charge * sin(uTime * 30.)); p.zy = a; n.zy = b;
    p.y -= .08 * squeeze;
  }
  if (id == 4.) {
    float o = aWave;
    p.x += sin(t * 2.4 + o * 4. + p.z * 6.) * o * .1;
    p.z += cos(t * 2.1 + o * 3.5 + p.x * 6.) * o * .08 - o * o * .38 * walking;
    p.y += o * o * .1 * walking + o * .08 * squeeze;
  }
  // Floats, sways and, when walking, leans forward.
  p.y += .09 * sin(t * 1.5) + .05 * squeeze;
  { vec2 a = p.zy, b = n.zy; turn(a, b, vec2(0., 1.2), .16 * walking + .03 * sin(t * 1.1)); p.zy = a; n.zy = b; }
  { vec2 a = p.xy, b = n.xy; turn(a, b, vec2(0., 1.2), .04 * sin(t * .8)); p.xy = a; n.xy = b; }
  if (m > 0.) {
    // The sac bursts and deflates; everything collapses on the floor.
    float wither = smoothstep(.0, .5, m), fall = wither * wither;
    if (id == 2. || id == 3.) { vec2 a = p.zy, b = n.zy; turn(a, b, vec2(-.3, 1.7), .9 * fall); p.zy = a; n.zy = b; }
    p.y = mix(p.y, .06 + p.y * .28, fall);
    p.xz *= 1. + .35 * fall * (body ? 1. : .5);
  }
}
`;

const FINISH = `
varying float vGlow, vDeath, vPart, vCharge, vFlash; varying vec3 vLocal;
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
      float fade_ = clamp((vDeath - .45) / .4, 0., 1.), grain_ = noise(vLocal * 12.);
      if (grain_ < fade_) discard;`);
    if (shadow) return;
    s.fragmentShader = s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb *= .85 + .3 * noise(vLocal * (vPart == 1. || vPart == 2. ? 40. : 18.));
        float vein_ = 0.;
        if (vPart < .5) {
          float v1 = pow(1. - abs(noise(vLocal * 3.2) * 2. - 1.), 34.), v2 = pow(1. - abs(noise(vLocal * 8. + 7.) * 2. - 1.), 40.);
          vein_ = v1 + v2 * .6;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35, .02, .03), clamp(vein_, 0., 1.));
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = vPart == 1. || vPart == 2. ? .7 : vPart == 5. ? .12 : vPart == 3. ? .5 : .28 + .25 * noise(vLocal * 9.);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if ((vPart < .5 || vPart == 1.) && gl_FrontFacing) {
          float bump_ = vPart < .5 ? .004 * noise(vLocal * 30.) + .003 * noise(vLocal * 9.) : .004 * noise(vLocal * 55.);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), row1 = cross(sy, normal), row2 = cross(normal, sx);
          float det = dot(sx, row1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(bump_) * row1 + dFdy(bump_) * row2));
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float rim_ = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
        totalEmissiveRadiance += vec3(1., .16, .06) * vGlow * (vPart == 3. ? 1.4 + vCharge * 2.5 : .9)
          + vec3(1., .12, .04) * vein_ * (.45 + .25 * sin(vLocal.y * 6. - vCharge * 20.)) * (1. + vCharge * 2.2)
          + (vPart < .5 ? vec3(.12, .005, .01) * pow(rim_, 4.) * (1. + vCharge * 2.) : vec3(0.))
          + vec3(.7) * vFlash + vec3(1., .3, .06) * 2. * fade_ * step(grain_, fade_ + .1);`);
  };
}

export function createMaterials(clock: Clock, environment: T.Texture): { body: T.MeshStandardMaterial; shadow: T.MeshDepthMaterial } {
  const body = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, envMap: environment, envMapIntensity: 0.5 });
  const shadow = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  animate(body, clock, false, "sower");
  animate(shadow, clock, true, "sower-shadow");
  return { body, shadow };
}
