import { Mesh, MeshStandardMaterial, PlaneGeometry, type Texture, Vector3, type WebGLRenderer } from "three";
import { bakeFloor, FLOOR_TILE } from "./floor-texture";

/*
 * The arena floor, with the Storm receding. The stone comes ready from floor-texture.ts; only the colors
 * of the Storm and of the ruin, the large stains, the puddles and the cleansing wave are added here.
 */
const FLOOR_HEADER = `
uniform float uTime, uFrom, uTo; uniform vec3 uWave; uniform sampler2D uSurface, uRelief;
varying vec2 vFloor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .53 + noise(p * 2.03 + 7.1) * .27 + .07; }
`;
const FLOOR_COLOR = `
  float waveDistance_ = length(vFloor - uWave.xy);
  float clean_ = mix(uFrom, uTo, 1. - smoothstep(uWave.z - 1.5, uWave.z, waveDistance_));
  float front_ = (1. - smoothstep(0., 1.2, abs(waveDistance_ - uWave.z))) * step(.001, uWave.z) * step(uWave.z, 200.);
  vec4 surface_ = texture2D(uSurface, vFloor / ${FLOOR_TILE}.), relief_ = texture2D(uRelief, vFloor / ${FLOOR_TILE}.);
  // Large stains: where the Storm took over, where the stone sank into dirt.
  float corrupted_ = smoothstep(.42, .66, fbm(vFloor * .11 + 3.)), dirt_ = fbm(vFloor * .23 + 19.);
  vec3 cold_ = mix(vec3(.15, .14, .165), vec3(.42, .385, .40), surface_.r);
  vec3 crimson_ = mix(vec3(.13, .06, .075), vec3(.36, .20, .21), surface_.r);
  vec3 pale_ = mix(vec3(.36, .32, .26), vec3(.70, .64, .53), surface_.r);
  vec3 base_ = mix(mix(cold_, crimson_, corrupted_ * .85), pale_, clean_) * (.7 + .55 * dirt_);
  base_ *= mix(mix(.3, .5, clean_), 1., surface_.g);
  base_ = mix(base_, mix(vec3(.17, .035, .045), vec3(.29, .33, .17) * (.7 + .6 * surface_.r), clean_), surface_.b * mix(.35 + .5 * corrupted_, .75, clean_));
  // In the clean ruin, tiny white and yellow flowers in the cracks.
  vec2 flower_ = floor(vFloor * 14.);
  base_ = mix(base_, mix(vec3(.95, .9, .8), vec3(.95, .8, .2), hash(flower_ + 1.)), clean_ * step(.35, surface_.b) * step(.975, hash(flower_)));
  float vein_ = surface_.a * corrupted_ * (1. - clean_);
  base_ = mix(base_, vec3(.25, .02, .035), clamp(vein_ * 1.3, 0., .9));
  // Puddles fill the joints and holes first, so their edge follows the stone.
  float level_ = fbm(vFloor * .3 + 11.) - .06 * (relief_.a - .5);
  float puddle_ = smoothstep(.60, .625, level_), damp_ = smoothstep(.53, .61, level_);
  base_ *= 1. - .45 * damp_;
  base_ = mix(base_, mix(vec3(.24, .014, .028), vec3(.09, .12, .13), clean_), puddle_ * .92);
  diffuseColor.rgb = pow(base_, vec3(2.2));
`;

/**
 * The values that change the scenery: time, how clean it is (before and after the wave) and the wave (x, z
 * and radius).
 */
export interface Cleansing {
  uTime: { value: number };
  uFrom: { value: number };
  uTo: { value: number };
  uWave: { value: Vector3 };
}

/**
 * The slab floor in a single piece, as large as the arena. "lights" is where the torches light the floor;
 * "resolution", the sharpness of the floor texture.
 */
export function createFloor(size: number, environment: Texture, lights: { x: number; z: number }[], renderer: WebGLRenderer, resolution: number): { floor: Mesh; cleansing: Cleansing } {
  const n = Math.max(1, lights.length);
  const torchList = (lights.length > 0 ? lights : [{ x: 999, z: 999 }]).map((l) => `vec2(${l.x.toFixed(2)}, ${l.z.toFixed(2)})`).join(", ");
  const { surface, relief } = bakeFloor(renderer, resolution);
  const geometry = new PlaneGeometry(size, size).rotateX(-Math.PI / 2);
  const material = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.95, envMap: environment, envMapIntensity: 1 });
  const cleansing: Cleansing = { uTime: { value: 0 }, uFrom: { value: 0 }, uTo: { value: 0 }, uWave: { value: new Vector3() } };
  material.onBeforeCompile = (s) => {
    s.uniforms["uTime"] = cleansing.uTime;
    s.uniforms["uFrom"] = cleansing.uFrom;
    s.uniforms["uTo"] = cleansing.uTo;
    s.uniforms["uWave"] = cleansing.uWave;
    s.uniforms["uSurface"] = { value: surface };
    s.uniforms["uRelief"] = { value: relief };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vFloor;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFloor = (modelMatrix * vec4(position, 1.)).xz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\n" + FLOOR_HEADER + `\nconst vec2 TORCHES_[${n}] = vec2[](${torchList});`)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + FLOOR_COLOR)
      .replace("#include <normal_fragment_maps>", `
        vec2 slope_ = (relief_.xy * 2. - 1.) * (1. - .97 * puddle_) * 1.5;
        // Water and blood ripple very slowly.
        if (puddle_ > .01) slope_ += puddle_ * .035 * vec2(noise(vFloor * 2.2 + uTime * .35) - .5, noise(vFloor * 2.2 - uTime * .3 + 9.) - .5);
        normal = normalize((viewMatrix * vec4(normalize(vec3(-slope_.x, 1., -slope_.y)), 0.)).xyz);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(.98 - .22 * relief_.b * surface_.g, .55, damp_), .14, puddle_) - vein_ * .35;`)
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= .35 + .65 * surface_.g; reflectedLight.indirectSpecular *= surface_.g;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(.75, .03, .03) * vein_ * vein_ * (.2 + .12 * sin(uTime * 1.6 + vFloor.x * .7 + vFloor.y * .4)) * (1. - puddle_);
        totalEmissiveRadiance += vec3(.7, 1., .6) * front_ * .6;
        float torch_ = 0.;
        for (int k = 0; k < ${n}; k++) {
          vec2 d_ = vFloor - TORCHES_[k];
          torch_ += exp(-dot(d_, d_) / 5.) * (.85 + .15 * sin(uTime * 13. + float(k) * 7.) * sin(uTime * 7.3 + float(k)));
        }
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .5, .2) * torch_ * 3.4;`);
  };
  material.customProgramCacheKey = () => "storm-floor";
  const floor = new Mesh(geometry, material);
  floor.receiveShadow = true;
  return { floor, cleansing };
}
