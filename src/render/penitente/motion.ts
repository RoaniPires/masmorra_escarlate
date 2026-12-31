import { makeFreezable } from "../ice-shader";
import { MeshDepthMaterial, MeshStandardMaterial, DoubleSide, type Material, RGBADepthPacking, type Texture } from "three";
import { STRETCH } from "./sculpture";

/*
 * All the motion happens on the graphics card, so that many Penitents fit on the screen. aPart: part
 * number and own glow. The numbers are in the sculpture file. aState, one per Penitent: seed (0 to 1),
 * open mask (0 to 1), attack (0 to 1) and death (0 to 1). aFlash, one per Penitent: 1 right after being
 * shot.
 */
const BEND = `
attribute vec2 aPart; attribute vec4 aState; attribute float aFlash; uniform float uTime;
varying float vGlow, vDeath, vPart, vFlash; varying vec3 vLocal;
float pulse(float x, float a, float b, float c, float d) { return smoothstep(a, b, x) - smoothstep(c, d, x); }
float random(float n) { return fract(sin(n * 127.1) * 43758.5); }
float jolt(float t) { float i = floor(t); return mix(random(i), random(i + 1.), smoothstep(0., .18, fract(t))) - .5; }
void turn(inout vec2 a, inout vec2 b, vec2 pivot, float g) { mat2 m = mat2(cos(g), sin(g), -sin(g), cos(g)); a = m * (a - pivot) + pivot; b = m * b; }
void bend(inout vec3 p, inout vec3 n) {
  p.y /= ${STRETCH};
  float id = floor(aPart.x + .5), t = uTime + aState.x * 20., open = aState.y, attack = aState.z, m = aState.w;
  vGlow = aPart.y * (1. + .35 * sin(t * 3.)) ; vDeath = m; vFlash = aFlash; vLocal = p; vPart = id;
  // The pounce: crouches, tears with the big arm, tears with the two thin ones and bites.
  float crouch = pulse(attack, 0., .13, .17, .22), slash1 = pulse(attack, .17, .22, .28, .4), ready2 = pulse(attack, .24, .34, .36, .4), slash2 = pulse(attack, .36, .41, .47, .56);
  float ready3 = pulse(attack, .44, .55, .58, .61), bite = pulse(attack, .57, .62, .72, 1.), fierce = pulse(attack, .02, .1, .8, 1.);
  open = max(open, fierce);
  if (id > 10.5) {
    float start = id == 11. ? .18 : id == 12. ? .37 : .58, progress = (attack - start) / .2;
    if (SHADOW > .5 || progress < 0. || progress > 1.) { p = vec3(0.); return; }
    vDeath = .68 + .3 * progress; vGlow = .75; p.xz *= .85 + .35 * progress;
    if (id == 13.) { p.y = 1. + p.x * 1.1; p.x = sin(p.y * 3.) * .06; }
  }
  bool head = id == 1. || id == 2. || id == 3. || id == 5., cloth = id == 0. || id == 8.;
  if (id == 5.) vGlow *= .4 + open * 1.3;
  if (id == 2. || id == 3.) { // the two halves open like doors
    float side = id == 3. ? 1. : -1.; vec2 a = p.zx, b = n.zx;
    turn(a, b, vec2(.12, side * .25), side * (open * 1.25 + .035 * jolt(t * 7. + id)));
    p.zx = a; n.zx = b; p.x += side * open * .05;
  }
  if (head) {
    vec2 a = p.yz, b = n.yz; turn(a, b, vec2(1.5, 0.), -.16 + .3 * jolt(t * 1.9 + 4.) - open * .16); p.yz = a; n.yz = b;
    a = p.xy; b = n.xy; turn(a, b, vec2(0., 1.5), .62 * jolt(t * 1.15)); p.xy = a; n.xy = b;
    a = p.zx; b = n.zx; turn(a, b, vec2(0.), .75 * jolt(t * 1.55 + 2.) * (1. - open)); p.zx = a; n.zx = b;
  }
  if (id == 6.) { vec2 a = p.xy, b = n.xy; turn(a, b, vec2(0., 1.84), t * .25 + 1.4 * jolt(t * .9)); p.xy = a; n.xy = b; p.y += .04 * sin(t * 2.7); }
  if (id == 4. || id == 7.) {
    float side = id == 4. ? -1. : 1., blow = (id == 4. ? slash1 : slash2) + bite, windup = (id == 4. ? crouch : ready2 + crouch * .4) + ready3;
    vec3 o = vec3(side * .2, 1.35, .08); p = o + (p - o) * (1. + blow * vec3(.05, 0., .5));
    vec2 a = p.yz, b = n.yz; turn(a, b, o.yz, .22 * jolt(t * 3.3 + id) * (1. - fierce) - 1.5 * windup + .75 * blow); p.yz = a; n.yz = b;
    a = p.zx; b = n.zx; turn(a, b, o.zx, side * (.6 * windup - .8 * blow)); p.zx = a; n.zx = b;
  }
  if (head) { p.z += .2 * bite; p.x += .014 * sin(uTime * 78. + p.y * 9.) * fierce; }
  if (cloth) {
    float loose = pow(clamp(1. - p.y / 1.45, 0., 1.), 1.4), v = atan(p.x, p.z);
    p.x += sin(t * 2.3 + p.y * 4.5 + v * 2.) * .11 * loose; p.z += cos(t * 1.9 + p.y * 4. + v * 2.) * .1 * loose - .16 * loose;
  }
  { // the whole body takes part in the pounce
    vec2 a = p.zx, b = n.zx; turn(a, b, vec2(0.), -.45 * crouch + .6 * slash1 - .65 * slash2); p.zx = a; n.zx = b;
    p.y *= 1. - .22 * crouch - .08 * bite;
    if (cloth) p.xz *= 1. + (.3 * bite + .16 * (slash1 + slash2)) * clamp(1. - p.y, 0., 1.);
    p.z += p.y * (-.2 * crouch + .2 * slash1 + .22 * slash2 + .42 * bite) - .12 * crouch + .22 * slash1 + .28 * slash2 + .55 * bite;
  }
  p.x += sin(t * 1.3) * .04 * p.y; p.y = p.y * ${STRETCH} + .12 + .07 * sin(t * 2.1);
  if (m > 0.) { // the robe falls empty
    float fall = smoothstep(.22, .62, m); fall *= fall;
    p.y *= 1. + .16 * sin(clamp(m / .22, 0., 1.) * 3.14);
    if (cloth || id == 1.) { p.xz *= 1. + fall * .45; p.y = mix(p.y, .05 + .09 * sin(p.x * 9.) * sin(p.z * 8.) + .06 * vLocal.y, fall); }
    else if (id == 5.) p *= 1. - fall;
    else { p.xz *= 1. + fall * .8; p.y = max(.06, p.y - 3. * fall * p.y); }
  }
}
`;

/** Colors and glows computed pixel by pixel. */
const FINISH = `
varying float vGlow, vDeath, vPart, vFlash; varying vec3 vLocal;
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
bool isCloth() { return vPart < 1.5 || abs(vPart - 8.) < .5; }
bool isPorcelain() { return vPart > 1.5 && vPart < 3.5; }
bool isStole() { return abs(vPart - 9.) < .5; }
`;

/** Whoever is dying crumbles into grains; the claw trails, into wisps. */
const CRUMBLE = `
  float fade_ = clamp((vDeath - .68) / .3, 0., 1.), grain = 1.;
  if (fade_ > 0.) {
    grain = vPart > 10.5 ? noise(vec3(length(vLocal.xz) * 34., vLocal.y * 3., atan(vLocal.x, vLocal.z) * 5.)) : noise(vLocal * 17.);
    if (grain < fade_) discard;
  }
`;

export interface Clock {
  value: number;
}

function animate(material: Material, clock: Clock, shadow: boolean): void {
  material.customProgramCacheKey = () => `penitent-${shadow}`;
  material.onBeforeCompile = (program) => {
    program.uniforms["uTime"] = clock;
    const header = `#define SHADOW ${shadow ? "1." : "0."}\n${BEND}`;
    program.vertexShader =
      header +
      program.vertexShader
        .replace("#include <beginnormal_vertex>", shadow ? "#include <beginnormal_vertex>" : "#include <beginnormal_vertex>\nvec3 pD = position; bend(pD, objectNormal);")
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${shadow ? "vec3 nD = vec3(0., 1., 0.); bend(transformed, nD);" : "transformed = pD;"}`);
    program.fragmentShader =
      FINISH +
      program.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${CRUMBLE}`);
    if (shadow) return;

    program.fragmentShader = program.fragmentShader
      .replace("#include <color_fragment>", "#include <color_fragment>\nif (!gl_FrontFacing && isCloth()) diffuseColor.rgb *= .25;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = isPorcelain() ? .28 : isStole() ? .55 : isCloth() ? .92 : vPart > 4.5 && vPart < 5.5 ? .15 : .34;")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nif (isCloth()) { reflectedLight.indirectSpecular *= .15; reflectedLight.directSpecular *= .4; }")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float outline = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.6);
        totalEmissiveRadiance += vec3(1., .1, .05) * vGlow * 1.5;
        totalEmissiveRadiance += vec3(1., .25, .05) * 2. * fade_ * step(grain, fade_ + .1) * step(vPart, 10.5);
        totalEmissiveRadiance += vec3(.6, .06, .07) * outline * (isCloth() ? .3 : .22) + vec3(.7) * vFlash;`);
  };
}

export function createMaterials(clock: Clock, environment: Texture): { body: MeshStandardMaterial; shadow: MeshDepthMaterial } {
  const body = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, envMap: environment, envMapIntensity: 0.3 });
  const shadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  animate(body, clock, false);
  makeFreezable(body, true);
  animate(shadow, clock, true);
  makeFreezable(shadow, true);
  return { body, shadow };
}
