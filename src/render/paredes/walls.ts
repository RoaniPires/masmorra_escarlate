import { AdditiveBlending, BoxGeometry, BufferAttribute, type BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, type Texture, TorusGeometry, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Cleansing } from "../floor";
import { WALL_HEIGHT, type WallPlan } from "./plan";

/*
 * The living walls, drawn from the plan. In the Storm, the stone is crimson, with pulsing veins and
 * dripping blood, and crystals sprout from the base; with each defeated boss the cleansing wave passes,
 * the crystals shrink until they vanish and the arena becomes an open-air ruin: pale stone, ivy hanging
 * from the top and grass at the foot of the walls. The light of the lit torches is painted on the floor
 * (floor.ts).
 */

const SHARED = `
uniform float uTime, uFrom, uTo; uniform vec3 uWave, uFocus;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float cleanAt(vec2 xz) { return mix(uFrom, uTo, 1. - smoothstep(uWave.z - 1.5, uWave.z, length(xz - uWave.xy))); }
// Dissolves the wall in a dot pattern where it stands between the camera and the hero.
void cutAway(vec3 p) {
  vec3 a = uFocus + vec3(0., .9, 0.), ab = cameraPosition - a;
  float t = clamp(dot(p - a, ab) / dot(ab, ab), 0., 1.);
  float d = length(p - a - ab * t);
  float fade = (1. - smoothstep(1.3, 2.4, d)) * smoothstep(.0, .06, t);
  if (fade > 0. && hash(floor(gl_FragCoord.xy)) < fade * .85) discard;
}
`;

type WallUniforms = Cleansing & { uFocus: { value: Vector3 } };
function bindUniforms(s: { uniforms: Record<string, unknown> }, u: WallUniforms) {
  s.uniforms["uTime"] = u.uTime; s.uniforms["uFrom"] = u.uFrom; s.uniforms["uTo"] = u.uTo; s.uniforms["uWave"] = u.uWave; s.uniforms["uFocus"] = u.uFocus;
}
const WORLD_VERTEX = `#include <begin_vertex>
  #ifdef USE_INSTANCING
  vWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
  #else
  vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;
  #endif`;

/** A regular material that only gains the camera cutaway and the world position. */
function withCutaway(m: MeshStandardMaterial, u: WallUniforms, key: string) {
  m.onBeforeCompile = (s) => {
    bindUniforms(s, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWorld;").replace("#include <begin_vertex>", WORLD_VERTEX);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWorld;\n" + SHARED).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\ncutAway(vWorld);");
  };
  m.customProgramCacheKey = () => key;
  return m;
}

/** The stone: each block with its own tone, worn corners, veins and blood in the Storm and moss afterwards. */
function stoneMaterial(u: WallUniforms, environment: Texture) {
  const m = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.92, envMap: environment, envMapIntensity: 0.45 });
  m.onBeforeCompile = (s) => {
    bindUniforms(s, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aTone; varying float vTone; varying vec3 vWorld; varying vec3 vLocal; varying vec3 vWorldNormal;")
      .replace("#include <begin_vertex>", WORLD_VERTEX + "\nvTone = aTone; vLocal = position; vWorldNormal = normalize(mat3(modelMatrix * instanceMatrix) * normal);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vTone; varying vec3 vWorld; varying vec3 vLocal; varying vec3 vWorldNormal;\n" + SHARED)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\ncutAway(vWorld);")
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 axis_ = abs(vWorldNormal);
        vec2 q_ = axis_.y > .6 ? vWorld.xz : axis_.x > axis_.z ? vWorld.zy : vWorld.xy;
        float clean_ = cleanAt(vWorld.xz);
        // Tone of the block, grain and large stains that cross several stones.
        float grain_ = noise(q_ * 11.) * .6 + noise(q_ * 31.) * .4, stain_ = noise(q_ * .7 + 3.);
        vec3 storm_ = mix(vec3(.20, .15, .18), vec3(.40, .33, .35), vTone) * (.75 + .5 * stain_);
        vec3 ruin_ = mix(vec3(.5, .44, .34), vec3(.72, .64, .5), vTone) * (.8 + .4 * stain_);
        vec3 color_ = mix(storm_, ruin_, clean_) * (.8 + .35 * grain_);
        // Worn, chipped corners: dark near the edges of the block.
        vec3 border_ = .5 - abs(vLocal);
        float corner_ = smoothstep(.06, 0., min(min(axis_.x > .6 ? 1. : border_.x, axis_.y > .6 ? 1. : border_.y), axis_.z > .6 ? 1. : border_.z) - noise(q_ * 18.) * .05);
        color_ *= 1. - corner_ * .45;
        // In the Storm: crimson veins that pulse and blood dripping from where the stone cracks.
        float vein_ = smoothstep(.035, 0., abs(noise(q_ * 2.3 + 7.) - .5)) * smoothstep(.45, .75, noise(q_ * .5));
        float drip_ = smoothstep(.7, .85, noise(vec2(q_.x * 4.1, 1.))) * smoothstep(-.4, .9, noise(vec2(q_.x * 4.1, q_.y * .8)) + (vWorld.y - 1.) * .4);
        color_ = mix(color_, vec3(.14, .0, .02), drip_ * (1. - clean_) * .85);
        color_ = mix(color_, vec3(.35, .02, .04), vein_ * (1. - clean_));
        // Once clean: moss on the lower courses and on top of the stones.
        float moss_ = smoothstep(.55, .75, noise(q_ * 3.)) * (smoothstep(1.2, .1, vWorld.y) + step(.7, vWorldNormal.y)) * clean_;
        color_ = mix(color_, vec3(.24, .38, .1) * (.7 + .5 * grain_), clamp(moss_, 0., 1.) * .85);
        // When clean, ivy hangs from the top of the wall in curtains of different lengths.
        float curtain_ = smoothstep(.35, .8, noise(vec2(q_.x * .7, 5.)));
        float leaf_ = smoothstep(.42, .6, noise(q_ * 9.) * .7 + noise(q_ * 23.) * .3);
        float ivy_ = step(${WALL_HEIGHT.toFixed(2)} - curtain_ * 2.2 - noise(q_ * vec2(3., 1.)) * .4, vWorld.y) * leaf_ * clean_;
        color_ = mix(color_, mix(vec3(.1, .22, .06), vec3(.3, .48, .12), noise(q_ * 31.)), ivy_);
        diffuseColor.rgb = pow(color_, vec3(2.2));`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float relief_ = grain_ * .5 - corner_ * .6 + ivy_ * noise(q_ * 40.) * 1.2;
        normal = normalize(normal + (dFdx(relief_) * cross(normal, dFdy(-vViewPosition)) + dFdy(relief_) * cross(dFdx(-vViewPosition), normal)) * 3.);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(.9, .05, .05) * vein_ * (1. - clean_) * (.25 + .2 * sin(uTime * 2. + vWorld.x * .5));`);
  };
  m.customProgramCacheKey = () => "stone-wall";
  return m;
}

function tint(g: BufferGeometry, color: string) {
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  const c = new Color(color), n = g.getAttribute("position").count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute("color", new BufferAttribute(a, 3));
  return g.index ? g.toNonIndexed() : g;
}

function createBracket(lit: boolean) {
  return mergeGeometries([
    tint(new BoxGeometry(0.07, 0.07, 0.38).translate(0, 0, 0.19), "#1a1414"),
    tint(new BoxGeometry(0.05, 0.3, 0.05).rotateX(0.7).translate(0, -0.1, 0.12), "#1a1414"),
    tint(new CylinderGeometry(0.15, 0.08, 0.17, 8, 1, true).translate(0, 0.08, 0.38), "#231a18"),
    tint(new SphereGeometry(0.11, 8, 6).scale(1, 0.55, 1).translate(0, 0.14, 0.38), lit ? "#ff6a1a" : "#1c1514"),
  ]);
}

function instantiate(g: BufferGeometry, mat: MeshStandardMaterial | ShaderMaterial, ms: Matrix4[]) {
  const im = new InstancedMesh(g, mat, Math.max(1, ms.length));
  ms.forEach((m, i) => im.setMatrixAt(i, m));
  im.count = ms.length;
  return im;
}

/**
 * The walls, torches, chains, crystals, grass and banners. "focus" is where the hero is: the wall opens
 * between them and the camera.
 */
export function createWalls(plan: WallPlan, cleansing: Cleansing, environment: Texture): { group: Group; focus: Vector3 } {
  const u: WallUniforms = { ...cleansing, uFocus: { value: new Vector3() } };
  const group = new Group();

  const blocks = instantiate(new RoundedBoxGeometry(1, 1, 1, 2, 0.06), stoneMaterial(u, environment), plan.blocks.map((b) => b.m));
  blocks.geometry.setAttribute("aTone", new InstancedBufferAttribute(new Float32Array(plan.blocks.map((b) => b.tone)), 1));
  blocks.castShadow = blocks.receiveShadow = true;
  group.add(blocks);

  // Torches, lit and unlit, and the flame of each lit one, always facing the camera.
  const q = new Quaternion(), y = new Vector3(0, 1, 0), one = new Vector3(1, 1, 1), m = new Matrix4();
  const iron = withCutaway(new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.5, envMap: environment }), u, "iron");
  for (const lit of [true, false]) {
    const t = plan.torches.filter((x) => x.lit === lit);
    group.add(instantiate(createBracket(lit), iron, t.map((x) => m.clone().compose(x.pos, q.setFromAxisAngle(y, x.heading), one))));
  }
  const burning = plan.torches.filter((x) => x.lit);
  const flames = instantiate(new PlaneGeometry(0.7, 1.1).translate(0, 0.45, 0), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: cleansing.uTime },
    vertexShader: `
      uniform float uTime; varying vec2 vUv; varying float vSeed;
      void main() {
        vUv = uv; vSeed = fract(instanceMatrix[3].x * .37 + instanceMatrix[3].z * .71);
        vec4 c = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        float flicker = 1. + .12 * sin(uTime * 17. + vSeed * 40.) + .08 * sin(uTime * 31. + vSeed * 9.);
        c.xy += position.xy * vec2(1., flicker) * (.8 + .4 * vSeed);
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: `
      uniform float uTime; varying vec2 vUv; varying float vSeed;
      void main() {
        vec2 p = vUv * 2. - 1.; p.x *= 1.6;
        float rise = vUv.y, sway = sin(rise * 9. - uTime * 12. + vSeed * 20.) * .12 * rise;
        float flame = smoothstep(1., .2, length(vec2(p.x + sway, (p.y + .5) * .7)) + rise * .45);
        gl_FragColor = vec4(mix(vec3(1., .3, .05), vec3(1., .85, .5), smoothstep(.3, .9, flame)) * flame * 1.6, 1.);
      }`,
  }), burning.map((x) => m.clone().compose(x.pos.clone().add(new Vector3(0, 0.18, 0.38).applyAxisAngle(y, x.heading)), q.identity(), one)));
  flames.renderOrder = 5;
  group.add(flames);

  // Chains and shackles.
  const link = tint(new TorusGeometry(0.06, 0.017, 5, 10).scale(1, 1.25, 1), "#2a2524");
  group.add(instantiate(link, withCutaway(new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.8, envMap: environment }), u, "link"), plan.chains));

  // Storm crystals: they pulse, and shrink until they vanish when the arena is clean.
  const crystal = new MeshStandardMaterial({ color: "#3a0810", roughness: 0.25, metalness: 0.1, envMap: environment, envMapIntensity: 1.2, flatShading: true });
  crystal.onBeforeCompile = (s) => {
    bindUniforms(s, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorld; varying float vHeight;\n" + SHARED.replace(/void cutAway[\s\S]*$/, ""))
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float fade_ = cleanAt(instanceMatrix[3].xz);
        transformed *= 1. - smoothstep(0., .6, fade_);
        vHeight = position.y + .5;
        ${WORLD_VERTEX.replace("#include <begin_vertex>", "")}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorld; varying float vHeight;\n" + SHARED)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\ncutAway(vWorld);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float pulse_ = .55 + .45 * sin(uTime * 2.4 + vWorld.x * 1.3 + vWorld.z * .9);
        totalEmissiveRadiance += vec3(1., .08, .1) * (pow(vHeight, 2.) * 1.3 + .1) * pulse_;`);
  };
  crystal.customProgramCacheKey = () => "crystal-wall";
  const crystals = instantiate(new OctahedronGeometry(0.5, 0).scale(1, 1, 1).translate(0, 0.5, 0), crystal, plan.crystals);
  crystals.castShadow = true;
  group.add(crystals);

  // Grass at the foot of the walls: grows where the cleansing wave has passed.
  const grass = new ShaderMaterial({
    side: DoubleSide, alphaTest: 0.5,
    uniforms: { uTime: u.uTime, uFrom: u.uFrom, uTo: u.uTo, uWave: u.uWave, uFocus: u.uFocus },
    vertexShader: SHARED.replace(/void cutAway[\s\S]*$/, "") + `
      varying vec2 vUv; varying float vSeed;
      void main() {
        vUv = uv; vSeed = fract(instanceMatrix[3].x * .41 + instanceMatrix[3].z * .23);
        float growth = smoothstep(.3, .9, cleanAt(instanceMatrix[3].xz));
        vec3 p = position * vec3(1., growth, 1.);
        p.x += sin(uTime * 1.8 + vSeed * 20.) * .06 * uv.y * growth;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      varying vec2 vUv; varying float vSeed;
      float bladeHash(float x) { return fract(sin(x * 91.7) * 43758.5); }
      void main() {
        // Thin blades: each column of the texture is a blade with its own height.
        float blade = floor(vUv.x * 9.), offset = abs(fract(vUv.x * 9.) - .5);
        float top = .45 + .55 * bladeHash(blade + vSeed * 13.);
        if (vUv.y > top || offset > .45 * (1. - vUv.y / top)) discard;
        vec3 color = mix(vec3(.12, .2, .05), mix(vec3(.4, .55, .16), vec3(.55, .6, .25), bladeHash(blade * 3.)), vUv.y / top);
        // A tiny flower on some tips.
        if (bladeHash(blade + vSeed * 7.) > .88 && vUv.y > top - .07) color = mix(vec3(.95, .85, .3), vec3(.85, .4, .6), step(.5, bladeHash(blade * 5. + vSeed)));
        gl_FragColor = vec4(color * 1.25, 1.);
      }`,
  });
  const tuft = mergeGeometries([0, 1, 2].map((k) => new PlaneGeometry(0.5, 0.5).translate(0, 0.25, 0).rotateY((k * Math.PI) / 3)));
  group.add(instantiate(tuft, grass, plan.tufts));

  // Banners: each with its own size and tears, swaying slowly.
  const cloth = new MeshStandardMaterial({ side: DoubleSide, roughness: 0.95, color: "#ffffff" });
  cloth.onBeforeCompile = (s) => {
    bindUniforms(s, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime; varying vec2 vCloth; varying vec3 vWorld; varying float vSeed;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vCloth = uv; vSeed = fract(instanceMatrix[3].x * .31 + instanceMatrix[3].z * .53);
        float loose_ = 1. - uv.y;
        transformed.z += sin(uTime * 1.3 + vSeed * 30. + loose_ * 3.) * .06 * loose_ + .03 * loose_;
        ${WORLD_VERTEX.replace("#include <begin_vertex>", "")}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vCloth; varying vec3 vWorld; varying float vSeed;\n" + SHARED)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        cutAway(vWorld);
        // The torn bottom and the holes: each banner has its own.
        vec2 u_ = vCloth;
        float tear_ = .12 + .35 * vSeed + .25 * noise(vec2(u_.x * (5. + vSeed * 8.), vSeed * 9.)) - .1 * abs(sin(u_.x * 23. + vSeed * 40.));
        if (u_.y < tear_) discard;
        if (noise(u_ * vec2(6., 9.) + vSeed * 17.) > .82 - (1. - u_.y) * .06) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float clean_ = cleanAt(vWorld.xz);
        float trim_ = step(u_.x, .09) + step(.91, u_.x) + step(.9, u_.y);
        vec2 c_ = abs(u_ - vec2(.5, .66)); float diamond_ = step(c_.x * 1.4 + c_.y, .17) - step(c_.x * 1.4 + c_.y, .11);
        vec3 color_ = mix(vec3(.4, .04, .07), vec3(.3, .06, .09), clean_) * (.75 + .35 * noise(u_ * 25.));
        color_ = mix(color_, vec3(.62, .46, .18) * (.7 + .4 * noise(u_ * 40.)), clamp(trim_ + diamond_, 0., 1.));
        color_ *= .55 + .45 * smoothstep(tear_, tear_ + .2, u_.y);
        color_ = mix(color_, vec3(.1, .0, .02), smoothstep(.5, .75, noise(u_ * 4. + vSeed * 11.)) * (1. - clean_) * .8);
        diffuseColor.rgb = pow(color_, vec3(2.2));`);
  };
  cloth.customProgramCacheKey = () => "banner";
  const clothGeometry = new PlaneGeometry(1, 1, 6, 16).translate(0, -0.5, 0);
  group.add(instantiate(clothGeometry, cloth, plan.banners), instantiate(tint(new CylinderGeometry(0.025, 0.025, 1.15, 6).rotateZ(Math.PI / 2), "#2a1c14"), iron, plan.banners.map((p) => { const pos = new Vector3(), r = new Quaternion(), s = new Vector3(); p.decompose(pos, r, s); return new Matrix4().compose(pos.setY(pos.y + 0.02), r, new Vector3(s.x, 1, 1)); })));

  return { group, focus: u.uFocus.value };
}
