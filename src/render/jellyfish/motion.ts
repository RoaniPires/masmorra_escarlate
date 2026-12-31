import type { CreatureShader } from "../creatures/material";
import { HEIGHT } from "./parts";

/*
 * aWave: 0 at the root, 1 at the tip (on the bell: 0 at the top, 1 at the rim). aSide: phase.
 * aState, one per jellyfish: seed (0 to 1), mitosis (0 to 1), death (0 to 1) and how much it is moving (0 to 1).
 */
const BEND = `
attribute float aWave, aSide;
void bend(inout vec3 p, inout vec3 n) {
  float id = floor(aPart.x + .5), t = uTime + aState.x * 20., split = aState.y, m = aState.z, walking = aState.w;
  vPart = id; vLocal = p; vDeath = m; vWave = aWave; vGlow = aPart.y;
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

/** The jelly and what is inside it move together; each one has its own key. */
export const JELLYFISH_SHADER: CreatureShader = {
  key: "jellyfish",
  header: "varying float vWave, vCut, vPulse;",
  bend: BEND,
  crumble: `
    float grain_ = noise(vLocal * 9.);
    float fade_ = clamp((vDeath - .25) / .6, 0., 1.);
    if (grain_ < fade_ || vCut > .45 + .5 * grain_) discard;`,
  surface: {
    emissivemap_fragment: `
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
      diffuseColor.a *= 1. - fade_ * .7;`,
  },
};
