import { AdditiveBlending, type BufferGeometry, ExtrudeGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, type Scene, Shape, type Texture } from "three";
import { softSpot } from "../canvas";
import { weld } from "../creatures/sculpt";

/*
 * The heart that falls from a monster: a chubby, shiny ruby. It is red like the Storm, but warm and rosy, so
 * that it is not mistaken for it.
 */

/** Creates the heart and the rosy light it casts on the floor, both hidden. "beat" makes the core light up. */
export function createRubyHeart(scene: Scene, environment: Texture) {
  const beat = { value: 0 };
  const heart = new Mesh(sculptHeart(), createRuby(environment, beat));
  heart.castShadow = true;
  const light = new Mesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: softSpot(), color: "#ff4a6a", transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false }),
  );
  light.renderOrder = 1;
  heart.visible = light.visible = false;
  scene.add(heart, light);
  return { heart, light, beat };
}

function sculptHeart(): BufferGeometry {
  // The classic drawing of a heart, with the two curves above and the tip below.
  const outline = new Shape();
  outline.moveTo(0, -0.3);
  outline.bezierCurveTo(-0.08, -0.2, -0.34, -0.06, -0.34, 0.1);
  outline.bezierCurveTo(-0.34, 0.26, -0.2, 0.33, -0.1, 0.32);
  outline.bezierCurveTo(-0.04, 0.31, 0, 0.26, 0, 0.21);
  outline.bezierCurveTo(0, 0.26, 0.04, 0.31, 0.1, 0.32);
  outline.bezierCurveTo(0.2, 0.33, 0.34, 0.26, 0.34, 0.1);
  outline.bezierCurveTo(0.34, -0.06, 0.08, -0.2, 0, -0.3);
  // Almost all bevel: it comes out plump like a cushion, not like a cookie.
  const heart = weld(new ExtrudeGeometry(outline, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.075, bevelSegments: 12, curveSegments: 40 }));
  heart.translate(0, 0, -0.01).computeVertexNormals();
  return heart;
}

/** The core lights up at each beat; the edges are deeper, as in a ruby. */
function createRuby(environment: Texture, beat: { value: number }): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: "#a50c24", roughness: 0.12, metalness: 0.1, envMap: environment, envMapIntensity: 1.5, emissive: "#ff1638", emissiveIntensity: 0.3 });
  material.customProgramCacheKey = () => "ruby-heart";
  material.onBeforeCompile = (program) => {
    program.uniforms["uBeat"] = beat;
    program.fragmentShader = "uniform float uBeat;\n" + program.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      float facing_ = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
      totalEmissiveRadiance *= .12 + pow(facing_, 3.) * (1.1 + uBeat * 1.8);`);
  };
  return material;
}
