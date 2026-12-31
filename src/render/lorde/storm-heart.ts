import { type BufferGeometry, FrontSide, MathUtils, Mesh, type Scene, type Texture, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { ReadonlyWorld } from "../../mundo/world";
import { hasDied } from "../creatures/herd";
import { createBodyMaterials, type CreatureShader } from "../creatures/material";
import { createLump, hex, type Paint, tint } from "../creatures/sculpt";
import type { Particles } from "../disparos/particles";
import { randomBetween } from "../math";
import { relief } from "../noise";
import { createLimb } from "./parts";

const { clamp } = MathUtils;

/** Seconds it takes to sprout from the floor, and to wither. */
const GROW_TIME = 1.5;
const DEATH_TIME = 1.2;

const vein = (dark: string, light: string, scale: number, octaves: number, contrast: number, glow: number): Paint => (p, c) => {
  c.lerpColors(hex(dark), hex(light), clamp(0.5 + relief(p.x * scale, p.y * scale, p.z * scale, octaves) * contrast, 0, 1));
  return glow;
};

/** What is left after a boss falls: a heart half buried, with arteries on the floor. */
export function sculptStormHeart(): BufferGeometry {
  // Two lobes above and the tip below, slightly, like a real heart, crooked.
  const heart = createLump(new Vector3(0, 0.55, 0), new Vector3(0.85, 0.75, 0.75), 36, (d) => {
    const lobes = 0.12 * Math.max(0, d.y) * Math.abs(Math.sin(Math.atan2(d.z, d.x)));
    return 1 + lobes + relief(d.x * 3, d.y * 3, d.z * 3, 3) * 0.12 - Math.max(0, -d.y - 0.5) * 0.3;
  });
  // The aortas: thick tubes coming out of the top, cut.
  const roots: [number, number, number][] = [[-0.25, 0.1, -0.4], [0.2, -0.05, 0.3], [0.05, 0.3, 0.1]];
  const aortas = roots.map(([x, z, lean]) => {
    const path = [new Vector3(x, 1.1, z), new Vector3(x + lean * 0.4, 1.55, z), new Vector3(x + lean, 1.8, z - 0.15)];
    return tint(createLimb(path, (t) => 0.16 - 0.04 * t, 12, 12), 0, vein("#2a0206", "#8a1a20", 6, 2, 1, 0.05));
  });
  const arteries = Array.from({ length: 5 }, (_, k) => {
    const a = (k / 5) * Math.PI * 2 + 0.3, reach = 1.4 + (k % 3) * 0.35;
    const path = [new Vector3(Math.cos(a) * 0.5, 0.75 + (k % 2) * 0.25, Math.sin(a) * 0.45), new Vector3(Math.cos(a), 0.35, Math.sin(a) * 0.95), new Vector3(Math.cos(a + 0.2) * reach, 0.04, Math.sin(a + 0.2) * reach)];
    return tint(createLimb(path, (t) => 0.2 * (1 - t * 0.6), 10, 18), 0, vein("#1a0204", "#701018", 6, 2, 1, 0.3));
  });
  return mergeGeometries([tint(heart, 0, vein("#140103", "#6a0a14", 5, 3, 1.8, 0.05)), ...aortas, ...arteries]);
}

/** It does not move by itself: the mesh grows and beats as a whole. */
const HEART_SHADER: CreatureShader = {
  key: "storm-heart",
  bend: `
void bend(inout vec3 p, inout vec3 n) {
  vLocal = p;
  vGlow = aPart.y * (1. + .4 * sin((uTime + 10.) * 3.3 + p.y * 2.));
}
`,
  crumble: "",
  surface: {
    color_fragment: `
      float relief_ = .55 * noise(vLocal * 6.) + .3 * noise(vLocal * 18.) + .15 * noise(vLocal * 45.);
      diffuseColor.rgb *= .45 + .9 * relief_;`,
    normal_fragment_maps: "normal = bumpNormal(normal, -vViewPosition, relief_ * .009);",
    roughnessmap_fragment: "roughnessFactor = .25;",
    metalnessmap_fragment: "metalnessFactor = 0.;",
    emissivemap_fragment: `
      // The veins light up at each beat.
      float beat_ = pow(max(0., sin(uTime * 5.)), 10.) + .6 * pow(max(0., sin(uTime * 5. - .9)), 10.);
      float vein_ = pow(1. - abs(noise(vLocal * 3.5) * 2. - 1.), 14.);
      totalEmissiveRadiance += vec3(1., .2, .07) * vGlow + vec3(1., .12, .04) * (vein_ * (.15 + 1.4 * beat_) + .08 * beat_);`,
  },
};

/** The same double beat of the shader. */
const beatAt = (t: number) => Math.max(0, Math.sin(t * 5)) ** 10 + 0.6 * Math.max(0, Math.sin(t * 5 - 0.9)) ** 10;

/** Draws the Storm Heart: it sprouts from the floor, beats and, destroyed, withers. */
export function createStormHeart(scene: Scene, environment: Texture, glow: Particles): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const { material } = createBodyMaterials(HEART_SHADER, clock, { envMap: environment, envMapIntensity: 0.6, side: FrontSide });
  const mesh = new Mesh(sculptStormHeart(), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  scene.add(mesh);
  /** From 0 (under the floor) to 1 (whole). */
  let size = 0;
  let beating = false;

  return (world, dt) => {
    clock.value += dt;
    const [heart] = world.with("stormHeart", "position");
    if (heart) {
      if (!beating) size = 0;
      beating = true;
      const { x, z } = heart.position;
      mesh.position.set(x, 0, z);
      size = Math.min(1, size + dt / GROW_TIME);
      if (Math.random() < 0.3) glow.release({ x: x + randomBetween(-1.5, 1.5), y: 0.05, z: z + randomBetween(-1.5, 1.5), vy: randomBetween(0.5, 2), life: randomBetween(0.6, 1.2), size: [0.08, 0.02], color: ["#ff6a3a", "#c0101a"], alpha: [1, 0] });
    } else {
      // Destroyed, it withers; if the match restarted, it vanishes at once.
      if (beating) size = hasDied(world, "stormHeart") ? 0.999 : 0;
      beating = false;
      size = Math.max(0, size - dt / DEATH_TIME);
    }
    mesh.visible = size > 0;
    mesh.position.y = -0.9 + 0.9 * Math.min(1, size * 1.3);
    mesh.scale.setScalar(Math.max(0.001, size) * (1 + 0.07 * beatAt(clock.value)));
  };
}
