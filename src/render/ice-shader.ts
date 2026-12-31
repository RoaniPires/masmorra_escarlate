import type { Material } from "three";
import type { ReadonlyWorld } from "../mundo/world";

/** Ice only shows with the Glacial Pulse: the paralysis of the Mind Dagger does not freeze. */
export function hasBlizzard(world: ReadonlyWorld): boolean {
  for (const { weapon } of world.with("player", "weapon")) if (weapon.pulse) return true;
  return false;
}

/**
 * Whoever the blizzard chills gains ice color and detail as the cold rises (0 to 1). Fully frozen, the
 * pose stops where it was.
 */
export function chill(q: { ice?: number; frozenAt?: number }, cold: number, now: number, dt: number): void {
  const previous = q.ice ?? 0;
  if (previous < FROZEN) q.frozenAt = now;
  q.ice = previous < cold ? Math.min(cold, previous + dt / 0.12) : Math.max(cold, previous - dt / 0.35);
}

/** From this much ice on, the pose stops. */
const FROZEN = 0.97;

const NOISE = `
float iceHash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float iceNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(iceHash(i), iceHash(i + vec3(1,0,0)), f.x), mix(iceHash(i + vec3(0,1,0)), iceHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(iceHash(i + vec3(0,0,1)), iceHash(i + vec3(1,0,1)), f.x), mix(iceHash(i + vec3(0,1,1)), iceHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;

export function makeFreezable(material: Material): void {
  const previous = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "-ice";
  material.onBeforeCompile = (program, renderer) => {
    previous(program, renderer);
    let v = program.vertexShader;
    v = v.replace(/void bend\(inout vec3 p, inout vec3 n\) \{/, (m) => `${m}\n  ownTime = aIce.x > .97 ? aIce.y : uTime; vIce = aIce.x;`);
    // Inside bend, the clock becomes the clock of each one (stopped while frozen).
    const start = v.indexOf("void bend(");
    v = v.slice(0, start) + v.slice(start).replace(/\buTime\b(?! [*]? ?=)/g, "ownTime").replace("ownTime = aIce.x > .97 ? aIce.y : ownTime;", "ownTime = aIce.x > .97 ? aIce.y : uTime;");
    if (v.includes("claw trails")) v = v.replace("ownTime = aIce.x > .97 ? aIce.y : uTime; vIce = aIce.x;", "ownTime = aIce.x > .97 ? aIce.y : uTime; vIce = aIce.x;\n  if (aIce.x > .97 && aPart.x > 10.5) { p = vec3(0.); return; }");
    program.vertexShader = "attribute vec2 aIce; varying float vIce; float ownTime;\n" + v;
    if (!program.fragmentShader.includes("#include <lights_physical_fragment>")) {
      program.fragmentShader = "varying float vIce;\n" + program.fragmentShader;
      return;
    }
    program.fragmentShader = "varying float vIce;\n" + NOISE + program.fragmentShader
      .replace("#include <lights_physical_fragment>", `
        float frost_ = 0.;
        if (vIce > .001) {
          vec3 icePoint = vLocal * 6.;
          frost_ = smoothstep(.6, .78, iceNoise(icePoint) * .65 + iceNoise(icePoint * 3.3 + 7.) * .35);
          float luminance = dot(diffuseColor.rgb, vec3(.3, .59, .11));
          vec3 frozen = mix(vec3(.05, .14, .26), vec3(.55, .80, .95), clamp(luminance * 1.8, 0., 1.));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(frozen, vec3(.92, .97, 1.), frost_ * .85), vIce);
          roughnessFactor = mix(roughnessFactor, mix(.12, .55, frost_), vIce);
        }
        #include <lights_physical_fragment>`)
      .replace("#include <lights_fragment_begin>", `
        if (vIce > .001) {
          float rim_ = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.4);
          float sparkle_ = smoothstep(.9, 1., iceNoise(vLocal * 38.)) * (1. - frost_ * .5);
          vec3 cold_ = vec3(.25, .7, 1.) * rim_ * .45 + vec3(.85, .97, 1.) * sparkle_ * 1.2;
          totalEmissiveRadiance = mix(totalEmissiveRadiance, cold_, vIce * .9);
        }
        #include <lights_fragment_begin>`);
  };
}
