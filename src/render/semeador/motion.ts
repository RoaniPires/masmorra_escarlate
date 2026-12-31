import type { CreatureShader } from "../creatures/material";

/*
 * aWave: 0 at the root of a filament, 1 at the tip.
 * aState, one per Sower: seed (0 to 1), attack (0 to 1: fills up to 0.65, then spits), death (0 to 1) and
 * whether it is walking (0 or 1).
 * aFlash, one per Sower: 1 right after being shot.
 */
const BEND = `
attribute float aWave, aFlash;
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

export const SOWER_SHADER: CreatureShader = {
  key: "sower",
  header: "varying float vCharge, vFlash;",
  bend: BEND,
  crumble: `
    float fade_ = clamp((vDeath - .45) / .4, 0., 1.), grain_ = noise(vLocal * 12.);
    if (grain_ < fade_) discard;`,
  surface: {
    color_fragment: `
      diffuseColor.rgb *= .85 + .3 * noise(vLocal * (vPart == 1. || vPart == 2. ? 40. : 18.));
      float vein_ = 0.;
      if (vPart < .5) {
        float v1 = pow(1. - abs(noise(vLocal * 3.2) * 2. - 1.), 34.), v2 = pow(1. - abs(noise(vLocal * 8. + 7.) * 2. - 1.), 40.);
        vein_ = v1 + v2 * .6;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35, .02, .03), clamp(vein_, 0., 1.));
      }`,
    roughnessmap_fragment: `
      roughnessFactor = vPart == 1. || vPart == 2. ? .7 : vPart == 5. ? .12 : vPart == 3. ? .5 : .28 + .25 * noise(vLocal * 9.);`,
    normal_fragment_maps: `
      if ((vPart < .5 || vPart == 1.) && gl_FrontFacing) {
        float bump_ = vPart < .5 ? .004 * noise(vLocal * 30.) + .003 * noise(vLocal * 9.) : .004 * noise(vLocal * 55.);
        normal = bumpNormal(normal, -vViewPosition, bump_);
      }`,
    emissivemap_fragment: `
      float rim_ = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
      totalEmissiveRadiance += vec3(1., .16, .06) * vGlow * (vPart == 3. ? 1.4 + vCharge * 2.5 : .9)
        + vec3(1., .12, .04) * vein_ * (.45 + .25 * sin(vLocal.y * 6. - vCharge * 20.)) * (1. + vCharge * 2.2)
        + (vPart < .5 ? vec3(.12, .005, .01) * pow(rim_, 4.) * (1. + vCharge * 2.) : vec3(0.))
        + vec3(.7) * vFlash + vec3(1., .3, .06) * 2. * fade_ * step(grain_, fade_ + .1);`,
  },
};
