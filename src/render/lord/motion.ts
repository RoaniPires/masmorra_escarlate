import type { Vector3 } from "three";
import type { CreatureShader } from "../creatures/material";
import { COMPOUND_EYE, EYE } from "./head";
import { CHEST, HOURGLASS_Z } from "./parts";

/*
 * aRegion: 0 body, 1 tail, 2 scythe, 3 hands, 4 cloak, 5 ring, 6 head. aSide: which side, strip of cloak or ring
 * it is. aFollow: how much the point follows the move.
 * aState: seed (0 to 1), strike (0 to 1: comes down at the middle), death (0 to 1; in the echo, how much it has
 * faded) and haste of the rings (0 to 1).
 */
const vec3 = (x: number, y: number, z: number) => `vec3(${[x, y, z].map((n) => n.toFixed(3)).join(", ")})`;
const place = ({ x, y, z }: Vector3) => vec3(x, y, z);

const BEND = `
attribute float aRegion, aSide, aFollow;
vec3 spinOn(vec3 p, vec3 axis, float a) { float c = cos(a), s = sin(a); return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1. - c); }
void bend(inout vec3 p, inout vec3 n) {
  float region = floor(aRegion + .5), side = aSide, o = aFollow, t = uTime + aState.x * 20., strike = aState.y, m = aState.z, haste = aState.w;
  vPart = floor(aPart.x + .5); vLocal = p; vDeath = m; vSide = side;
  vGlow = aPart.y * (1. + .4 * sin(t * 3.3 + p.y * 2.));
  // The rings: each one spins on its axis, like an armillary sphere; they speed up when it uses time.
  if (region == 5.) {
    float k = floor(side + .5);
    vec3 axis = normalize(k == 0. ? vec3(1., .2, 0.) : k == 1. ? vec3(0., 1., .35) : vec3(.5, .3, 1.));
    vec3 base = normalize(k == 0. ? vec3(0., 0., 1.) : k == 1. ? vec3(1., 0., 0.) : vec3(0., 1., 0.));
    // Lays each ring on its plane, then spins it.
    float tilt = k * 1.1 + .6, spin = t * (.35 + k * .17) * (k == 1. ? -1. : 1.) * (1. + 3. * haste);
    p = spinOn(spinOn(p - ${place(CHEST)}, base, tilt), axis, spin) + ${place(CHEST)};
    n = spinOn(spinOn(n, base, tilt), axis, spin);
  }
  // The cloak ripples like smoke, more at the tip.
  if (region == 4.) { p.x += sin(t * 1.6 + side * 1.3 + o * 4.) * .18 * o * o; p.z += cos(t * 1.3 + side + o * 3.) * .14 * o * o - .1 * o * o; }
  // The tail sways slowly, like that of a scorpion in the air.
  if (region == 1.) { p.x += sin(t * 1.1 + o * 3.) * .2 * o * o; p.y += sin(t * .9) * .08 * o; }
  // The scythes: raised, they breathe; in the strike, they rise and come down cutting ahead.
  if (region == 2.) {
    float rise = smoothstep(0., .35, strike) - smoothstep(.35, .55, strike);
    float cut = smoothstep(.35, .55, strike) - smoothstep(.75, 1., strike);
    vec3 shoulder = vec3(side * .75, 3.35, 0.);
    float a = (.06 * sin(t * 1.4 + side) - .9 * rise + 1.4 * cut) * o;
    p = spinOn(p - shoulder, vec3(1., 0., 0.), -a) + shoulder;
    p.x -= side * cut * .35 * o;
  }
  // The jaws open and close, restless.
  if (region == 6. && o > .5) p.x += side * .03 * (sin(t * 7.) * .5 + .5);
  // The thin hands drum on the hourglass.
  if (region == 3.) p.y += .015 * sin(t * 5. + side * 2. + p.x * 20.);
  // Floats and breathes.
  p.y += .14 * sin(t * 1.2) + .03 * sin(t * 2.7);
  // Dying: it collapses, spreads and turns to ash.
  #ifndef ECHO_
    if (m > 0.) { float fall = smoothstep(0., 1., m); p.y = mix(p.y, p.y * .35, fall); p.xz *= 1. + .25 * fall; }
  #endif
}
`;

const HELPERS = `
/* Relief of the surface, from 0 to 1. Chitin has plates like scales, fine grooves, pores and cracks. */
float reliefAt(vec3 p, float part) {
  if (part == 3. || part == 4.) return .5;
  if (part == 5.) return .6 * noise(p * vec3(6., 2., 6.)) + .4 * noise(p * vec3(30., 6., 30.));
  float scale = 1. - pow(abs(fract(p.y * 7. + .35 * noise(p * 3.)) - .5) * 2., 6.);
  float fine = noise(p * 22.), pore = smoothstep(.72, .8, noise(p * 38.));
  float crack = pow(1. - abs(noise(p * 5.) * 2. - 1.), 18.);
  return clamp(.45 * scale + .3 * fine - .35 * pore - .45 * crack + .2, 0., 1.);
}
/* Hexagonal facets: distance to the edge of the nearest one. */
float facets(vec2 p) {
  vec2 r = vec2(1., 1.732), h = r * .5;
  vec2 a = mod(p, r) - h, b = mod(p - h, r) - h;
  vec2 q = abs(dot(a, a) < dot(b, b) ? a : b);
  return .5 - max(dot(q, normalize(r)), q.x);
}
`;

const BUMP = "if (part_ != 3. && part_ != 4.) normal = bumpNormal(normal, -vViewPosition, relief_ * (part_ == 5. ? .004 : .009));";

export const LORD_SHADER: CreatureShader = {
  key: "lord",
  header: "varying float vSide;",
  bend: BEND,
  helpers: HELPERS,
  crumble: `
    float part_ = floor(vPart + .5);
    float grain_ = noise(vLocal * 10.), fade_ = clamp((vDeath - .3) / .6, 0., 1.);
    if (grain_ < fade_) discard;`,
  surface: {
    color_fragment: `
      float relief_ = reliefAt(vLocal, part_);
      // Dark gaps, worn edges and, between the plates, red flesh showing.
      diffuseColor.rgb *= .45 + .9 * relief_;
      float gap_ = part_ == 0. ? smoothstep(.22, .05, relief_) : 0.;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.45, .02, .04), gap_ * .8);
      if (part_ == 2.) diffuseColor.rgb *= .85 + .3 * noise(vLocal * 40.);
      if (part_ == 5.) diffuseColor.rgb *= .8 + .3 * noise(vLocal * vec3(10., 20., 10.));
      if (part_ == 4.) diffuseColor.rgb = vec3(.06, .02, .03);`,
    normal_fragment_maps: BUMP,
    roughnessmap_fragment: `
      roughnessFactor = part_ == 4. ? .05 : part_ == 3. ? .25 : part_ == 5. ? .9 : part_ == 1. ? .3 : mix(.7, .22, relief_) - gap_ * .25;`,
    metalnessmap_fragment: `
      metalnessFactor = part_ == 4. ? .15 : 0.;`,
    emissivemap_fragment: `
      totalEmissiveRadiance += vec3(1., .2, .07) * vGlow;
      totalEmissiveRadiance += vec3(.9, .08, .04) * gap_ * (.25 + .2 * sin(uTime * 2. + vLocal.y * 5.));
      // Compound eyes: each facet lit from inside, with a dark edge.
      if (part_ == 3. && vSide > ${(COMPOUND_EYE - 0.5).toFixed(1)}) {
        vec3 d_ = normalize(vLocal - vec3(sign(vLocal.x), 1., 1.) * ${place(EYE)});
        vec2 around_ = vec2(atan(d_.z, d_.x), d_.y);
        totalEmissiveRadiance *= smoothstep(.02, .14, facets(around_ * 16.)) * (.45 + .7 * hash(floor(vec3(around_, 0.) * 16.))) * (.6 + .5 * smoothstep(-.2, .8, d_.z));
      }
      // The sand of the hourglass runs from top to bottom.
      if (part_ == 4.) {
        vec3 a_ = vLocal - ${vec3(CHEST.x, CHEST.y, HOURGLASS_Z)};
        float level_ = fract(uTime * .08);
        float sand_ = a_.y > 0. ? step(a_.y, .42 * (1. - level_)) : step(a_.y, -.42 + .42 * level_);
        totalEmissiveRadiance += vec3(1., .16, .05) * sand_ * (.7 + .3 * noise(vec3(a_.xz * 40., a_.y * 40. + uTime * 6.))) * 1.4;
        totalEmissiveRadiance += vec3(1., .5, .4) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.) * .25;
      }
      totalEmissiveRadiance += vec3(1., .3, .1) * 3. * fade_ * step(grain_, fade_ + .08);`,
  },
};

/** The echo of a strike: only the outline, in red, which fades little by little. */
export const ECHO_SHADER: CreatureShader = {
  ...LORD_SHADER,
  key: "lord-echo",
  header: `#define ECHO_\n${LORD_SHADER.header}`,
  crumble: "float part_ = floor(vPart + .5);",
  surface: {
    normal_fragment_maps: `float relief_ = reliefAt(vLocal, part_);\n${BUMP}`,
    dithering_fragment: `
      float rim_ = pow(1. - abs(dot(normal, normalize(vViewPosition))), 1.6);
      gl_FragColor = vec4(vec3(1., .12, .08) * (.25 + 1.4 * rim_), (.12 + .6 * rim_) * (1. - vDeath));`,
  },
};
