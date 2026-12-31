import { DoubleSide, type Material, MeshDepthMaterial, MeshStandardMaterial, type MeshStandardMaterialParameters, RGBADepthPacking } from "three";
import { BUMP_NORMAL, MOTION, NOISE } from "../glsl";

/*
 * All the motion of the creatures happens on the graphics card, so that many of them fit on the screen.
 * aPart: part number and own glow, from the sculpture. aState, one per creature: what it is doing; each
 * shader says what its four numbers are.
 */

export interface Clock {
  value: number;
}

/** The steps of the three.js shader that a creature can add to. */
type Step = "color_fragment" | "roughnessmap_fragment" | "metalnessmap_fragment" | "normal_fragment_maps" | "lights_fragment_end" | "emissivemap_fragment" | "dithering_fragment";

export interface CreatureShader {
  /** Shaders with the same key are compiled only once. */
  key: string;
  /** Shared by both shaders: #define lines and extra varyings. */
  header?: string;
  /** Extra attributes and the "bend" function, which gives the pose for uTime. */
  bend: string;
  /** Extra functions for the pixels. */
  helpers?: string;
  /** Discards the pixels of whoever is dying; also runs in the shadow. */
  crumble: string;
  /** What goes after each step, in the pixels of the body. */
  surface: Partial<Record<Step, string>>;
}

const VARYINGS = "uniform float uTime; varying float vGlow, vDeath, vPart; varying vec3 vLocal;\n";

const addAfter = (shader: string, chunk: string, code: string): string => shader.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);

function animate(material: Material, { key, header = "", bend, helpers = "", crumble, surface }: CreatureShader, clock: Clock, shadow: boolean): void {
  material.customProgramCacheKey = () => (shadow ? `${key}-shadow` : key);
  material.onBeforeCompile = (program) => {
    program.uniforms["uTime"] = clock;
    const top = `#define SHADOW ${shadow ? "1." : "0."}\n${header}\n${VARYINGS}`;
    let vertex = program.vertexShader;
    if (shadow) vertex = addAfter(vertex, "begin_vertex", "vec3 nD = vec3(0., 1., 0.); bend(transformed, nD);");
    else {
      vertex = addAfter(vertex, "beginnormal_vertex", "vec3 pD = position; bend(pD, objectNormal);");
      vertex = addAfter(vertex, "begin_vertex", "transformed = pD;");
    }
    program.vertexShader = `${top}attribute vec2 aPart; attribute vec4 aState;\n${MOTION}${bend}${vertex}`;
    let fragment = addAfter(program.fragmentShader, "clipping_planes_fragment", crumble);
    if (!shadow) for (const [step, code] of Object.entries(surface)) fragment = addAfter(fragment, step, code);
    program.fragmentShader = `${top}${NOISE}${shadow ? "" : BUMP_NORMAL}${helpers}${fragment}`;
  };
}

/** The material of a creature and the one its shadow is drawn with. */
export function createBodyMaterials(shader: CreatureShader, clock: Clock, look: MeshStandardMaterialParameters): { material: MeshStandardMaterial; shadow: MeshDepthMaterial } {
  const material = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, ...look });
  const shadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  animate(material, shader, clock, false);
  animate(shadow, shader, clock, true);
  return { material, shadow };
}
