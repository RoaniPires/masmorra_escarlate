import type { CreatureShader } from "../creatures/material";
import { SEAM } from "./parts";

/*
 * aRegion: 0 body, 1 leg, 2 head and shovel, 3 elytron, 4 antenna. aSide: which elytron or antenna it is, or
 * the phase of the leg. aFollow: how much the point follows the move.
 * aState, one per Scarab: seed, how much it is walking, shove and how wounded it is, all from 0 to 1.
 * aShield, one per Scarab: flash of the shovel, how broken it is, and where the last shot hit.
 */
const BEND = `
attribute float aRegion, aSide, aFollow, aDeath; attribute vec4 aShield;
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
    vec3 q = p - o; float a = -aSide * spread, c = cos(a), s = sin(a);
    q.xy = mat2(c, s, -s, c) * q.xy; q.z -= spread * .2 * (q.z + 1.);
    p = q + o; n.xy = mat2(c, s, -s, c) * n.xy;
  }
  // Tripod step: one trio of legs rises and moves ahead while the other supports.
  if (region == 1.) {
    float f = stride + aSide;
    // In the air the foot goes ahead; on the floor it goes back, pushing the body.
    p.y += max(0., sin(f)) * .22 * walking * aFollow;
    p.z -= cos(f) * .35 * walking * aFollow;
  } else {
    p.y += .025 * abs(sin(stride)) * walking + .008 * sin(t * 2.);
    p.x += .02 * sin(stride) * walking * smoothstep(.3, 1.2, p.y);
  }
  // Antennae: they sway slowly and bristle during the shove.
  if (region == 4.) { p.x += aFollow * aFollow * (.05 * sin(t * 2.3 + aSide) + aSide * .1 * e); p.z += aFollow * .08 * sin(t * 1.7 + aSide); }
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
      p = mix(p, vec3(sign(p.x) * .55, .5, p.z * .6), curl * aFollow * .8);
      p.y += curl * .3 * aFollow;
      p.x += sin(t * 45. + aSide * 3. + p.z * 9.) * .04 * aFollow * tremble;
    }
    if (region == 4.) p.y -= curl * .3 * aFollow;
    float tip = smoothstep(.25, .65, m);
    float a = tip * 2.7, c = cos(a), s = sin(a);
    vec3 q = p - vec3(0., .45, 0.);
    q.xy = mat2(c, s, -s, c) * q.xy;
    p = q + vec3(0., .45 + tip * .4, 0.);
    n.xy = mat2(c, s, -s, c) * n.xy;
  }
}
`;

const HELPERS = `
/* Iridescence: the color changes with the angle, like a thin film. */
vec3 iridescence(float k) {
  // Just an oily sheen over the dark chitin: wine and dirty violet.
  float t = fract(k) * 2.;
  return t < 1. ? mix(vec3(.35, .03, .05), vec3(.22, .05, .25), t) : mix(vec3(.22, .05, .25), vec3(.35, .03, .05), t - 1.);
}
`;

export const BODY_SHADER: CreatureShader = {
  key: "scarab",
  header: "varying float vWounded, vFlash, vBroken, vSpread; varying vec2 vHit;",
  bend: BEND,
  helpers: HELPERS,
  crumble: `
    // The part comes interpolated: round it before comparing.
    float part_ = floor(vPart + .5);
    // After tipping over, it turns to ember and ash.
    float ash_ = noise(vLocal * 10.), fade_ = clamp((vDeath - .6) / .4, 0., 1.);
    if (ash_ < fade_) discard;
    #ifdef SHOVEL_
      if (hash(floor(vLocal * 9.)) < (vBroken - .25) * 1.5) discard;
    #endif`,
  surface: {
    color_fragment: `
      float shiny_ = (part_ == 0. || part_ == 5.) ? 1. : 0.;
      float groove_ = part_ == 0. ? pow(abs(sin(vLocal.x * 26.)), 18.) : 0.;
      if (part_ == 2. || part_ == 6.) diffuseColor.rgb *= .8 + .4 * noise(vLocal * 30.);
      if (shiny_ > .5) {
        // The color changes with the angle and a little with the place, like a beetle wing.
        float look_ = abs(dot(normalize(vNormal), normalize(vViewPosition)));
        diffuseColor.rgb = mix(diffuseColor.rgb, iridescence((1. - look_) * .8 + vLocal.z * .1), pow(1. - look_, 2.) * .35) * (1. - .4 * groove_);
      }`,
    roughnessmap_fragment: `
      roughnessFactor = shiny_ > .5 ? .38 + .25 * noise(vLocal * 14.) + .1 * groove_ : part_ == 1. ? .45 : .35 + .2 * noise(vLocal * 12.);`,
    metalnessmap_fragment: `
      metalnessFactor = shiny_ > .5 ? .25 : part_ == 2. || part_ == 6. ? .3 : 0.;`,
    emissivemap_fragment: `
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
      }`,
  },
};

/** The shovel moves with the head, until it breaks and falls. */
export const SHOVEL_SHADER: CreatureShader = { ...BODY_SHADER, key: "scarab-shovel", header: `#define SHOVEL_\n${BODY_SHADER.header}` };
