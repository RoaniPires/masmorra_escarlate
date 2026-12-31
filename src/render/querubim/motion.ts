import type { CreatureShader } from "../creatures/material";
import { MOUTH } from "./parts";

/*
 * aState, one per Cherub: seed (0 to 1), dive (0 to 1), death (0 to 1) and an unused value.
 * aFlash, one per Cherub: 1 right after being shot.
 */
const BEND = `
attribute float aFlash;
void bend(inout vec3 p, inout vec3 n) {
  float id = floor(aPart.x + .5), t = uTime + aState.x * 20., attack = aState.y, m = aState.z;
  vPart = id; vLocal = p; vDeath = m; vFlash = aFlash; vGlow = aPart.y * (1. + .35 * sin(t * 5.));
  // The dive: draws back, opens the mouth wider than normal and lunges.
  float recoil = smoothstep(0., .18, attack) - smoothstep(.18, .3, attack), lunge = smoothstep(.15, .32, attack) - smoothstep(.6, 1., attack);
  if (id < 2.5) vGlow *= 1. + (recoil + lunge) * 2.5;
  if (id == 1.) { vec2 a = p.yz, b = n.yz; turn(a, b, vec2(${MOUTH.toFixed(3)}, -.24), .08 + .05 * sin(t * 3.) + recoil * .5 + lunge * 1.15); p.yz = a; n.yz = b; }
  if (id > 2.5 && id < 6.5) {
    float side = id == 3. || id == 5. ? -1. : 1., hind = id > 4.5 ? 1. : 0.;
    float flap = (sin(t * (44. + hind * 5.) + hind * 1.9) * .7 + .15) * (1. - step(.001, m)) + m * .6;
    vec2 a = p.xy, b = n.xy; turn(a, b, vec2(side * .16, .1), side * flap); p.xy = a; n.xy = b;
  }
  if (id == 7.) { float along = clamp(-(p.z + .14) / 1.15, 0., 1.); p.y += sin(t * 9. - along * 7.) * .13 * along + lunge * along * .3; p.x += sin(t * 6.3 - along * 5.) * .11 * along; }
  vec2 a = p.yz, b = n.yz; turn(a, b, vec2(0.), .1 * sin(t * 2.3) + lunge * .8 - recoil * .4); p.yz = a; n.yz = b;
  a = p.xy; b = n.xy; turn(a, b, vec2(0.), .22 * sin(t * 1.6 + 1.)); p.xy = a; n.xy = b;
  a = p.zx; b = n.zx; turn(a, b, vec2(0.), .18 * sin(t * 2.7)); p.zx = a; n.zx = b;
  p.z += lunge * .6 - recoil * .28;
  p.y += 1. + .1 * sin(t * 3.3) - lunge * .42;
  if (m > 0.) { float c = m * m; p.y = max(.03 + abs(p.x - .1) * .04, p.y - 4. * c); p.xz *= 1. + m * .5; }
}
`;

/** The fine lines of the face, drawn pixel by pixel: eyelids, nostrils, tears, hairline cracks and the big crack. */
const HELPERS = `
float bump(float d, float l) { return exp(-(d / l) * (d / l)); }
vec4 lines(vec3 q) {
  vec3 d = normalize(q); float sideX = abs(d.x), eyeX = sideX - .3, eyeY = d.y - .055, front = smoothstep(.15, .7, d.z);
  float almond = max(0., 1. - pow(eyeX / .105, 2.));
  float slit = bump(eyeY - .012 * almond + .004, .0075) * step(.001, almond) * smoothstep(0., .25, almond);
  float fold = bump(eyeY - .052 * almond - .006, .008) * smoothstep(0., .3, almond) * .7 + bump(eyeY + .045 * almond, .009) * smoothstep(0., .4, almond) * .3;
  float nostril = bump(sideX - .043, .013) * bump(d.y + .192, .01);
  float mouth = bump(sideX - .115, .018) * bump(d.y + .36, .03) * .7;
  float tear = bump(sideX - .3 - sin(d.y * 16.) * .012, .007) * step(d.y, .045) * step(-.34, d.y);
  float vein = abs(noise(q * 14. + noise(q * 5.) * 2.5) - .5), hairline = smoothstep(.016, 0., vein) * smoothstep(.55, .75, noise(q * 4. + 7.));
  float crackX = d.x - (.1 + .06 * sin(d.y * 9.) + .02 * sin(d.y * 23.)), crack = bump(crackX, .009) * smoothstep(-.3, .2, d.z);
  return vec4((slit + fold * .6 + nostril + mouth) * front + crack, tear * front, hairline, slit * front + crack * 1.3);
}
float cellRandom(vec3 p) { return fract(sin(dot(floor(p * 40.), vec3(12.9, 78.2, 37.7))) * 43758.5); }
`;

/** The body and the wings move together; each one has its own key. */
export const CHERUB_SHADER: CreatureShader = {
  key: "cherub",
  header: "varying float vFlash;",
  bend: BEND,
  helpers: HELPERS,
  crumble: "if (vDeath > 0. && (vPart < 2.5 || cellRandom(vLocal) < (vDeath - .6) / .35)) discard;",
  surface: {
    color_fragment: `
      vec4 lines_ = vPart < 1.5 ? lines(vLocal) : vec4(0.);
      if (vPart < 1.5) {
        float pore = noise(vLocal * 140.), stain = noise(vLocal * 22.);
        diffuseColor.rgb *= (1. - .75 * min(1., lines_.x)) * (1. - .55 * lines_.z) * (.82 + .16 * pore) * (.86 + .22 * stain);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .02, .05), lines_.y * .9);
      }
      if (!gl_FrontFacing && vPart < 1.5) diffuseColor.rgb = vec3(.1, .01, .02);`,
    normal_fragment_maps: `
      if (vPart < 1.5 && gl_FrontFacing) {
        float bump_ = -.006 * min(1., lines_.x) - .004 * lines_.z + .0012 * noise(vLocal * 140.) + .002 * noise(vLocal * 40.);
        normal = bumpNormal(normal, -vViewPosition, bump_);
      }`,
    roughnessmap_fragment: `
      roughnessFactor = vPart == 2. ? .2 : vPart > 2.5 && vPart < 6.5 ? .3 : .78 - .25 * lines_.y;`,
    emissivemap_fragment: `
      totalEmissiveRadiance += vec3(1., .12, .05) * (vGlow * 1.4 + lines_.w * 2.2 + lines_.y * .5) + vec3(.7) * vFlash;`,
  },
};
